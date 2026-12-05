// Speech Engine — 음성 출력(SpeechSynthesis)과 음성인식(Web Speech API) 상태 관리.
// 상태: idle | listening | processing | speaking | playing | paused | error
// 원칙: 말하는 동안 인식 금지 / 상시 녹음 금지 / 오류 시 자동 재시작 금지 / 결과 텍스트 저장 금지
KX.createSpeech = (getSettings) => {
  const bus = KX.util.emitter();
  const synth = window.speechSynthesis || null;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let state = 'idle';
  let speakToken = 0;           // 현재 발화 식별자 (취소 판별)
  let pendingSay = null;        // { resolve, timer, token }
  let rec = null;               // 현재 SpeechRecognition 인스턴스
  let pendingListen = null;     // { resolve, timer }
  let micBlocked = false;       // 권한 거부 등으로 이번 세션에서 사용 불가
  let paused = false;
  let epoch = 0;               // stopAll/pause 시 증가 → 밀린 대사 취소

  function setState(s) { if (state !== s) { state = s; bus.emit('state', s); } }
  const settled = () => (paused ? 'paused' : 'idle');

  // ---------- 음성 출력 ----------
  let voices = [];
  function loadVoices() { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } }
  if (synth) { loadVoices(); try { synth.addEventListener('voiceschanged', loadVoices); } catch (e) {} }
  function pickVoice(lang) {
    const s = getSettings();
    if (s.voiceURI && lang.startsWith('ko')) { const v = voices.find((x) => x.voiceURI === s.voiceURI); if (v) return v; }
    const base = lang.slice(0, 2);
    const list = voices.filter((v) => (v.lang || '').replace('_', '-').toLowerCase().startsWith(base));
    return list.find((v) => v.localService) || list[0] || null;
  }
  const ttsAvailable = () => !!synth && typeof window.SpeechSynthesisUtterance === 'function';

  /**
   * 캐릭터 대사 출력. 항상 Promise를 반환하며 끝나거나 취소되면 resolve 됩니다.
   * 음성 안내가 꺼져 있거나 TTS를 쓸 수 없으면 자막만 보여 주고 예상 시간 후 resolve 합니다.
   */
  function say(text, opts = {}) {
    if (!text) return Promise.resolve({ done: true });
    // 아이가 말하는 중(인식 중)이면 끊지 않고, 듣기가 끝난 뒤에 말합니다 (마이크 음성과 캐릭터 음성이 겹치지 않음).
    // 그 사이 시작된 응답 대사가 있으면 끝난 뒤 차례로 말하고, 화면 전환(stopAll)되면 밀린 대사는 취소합니다.
    if (pendingListen) { const e = epoch; return pendingListen.ended.then(waitIdle).then(() => (e === epoch ? say(text, opts) : { canceled: true })); }
    cancelSpeak();
    const s = getSettings();
    const lang = opts.lang || 'ko-KR';
    const rate = (opts.rate || 1) * (s.speechRate || 1);
    const token = ++speakToken;
    bus.emit('caption', { text, lang, token });
    setState('speaking');
    const estimate = 500 + [...text].length * (lang.startsWith('ko') ? 190 : 85) / rate;
    return new Promise((resolve) => {
      const finish = (info) => {
        if (!pendingSay || pendingSay.token !== token) return;
        clearTimeout(pendingSay.timer);
        const er = pendingSay.endedResolve;
        pendingSay = null;
        er && er();
        if (token === speakToken) { setState(settled()); bus.emit('caption-end', { token }); }
        resolve(info);
      };
      // 다른 대사로 끊긴 경우(cancelSpeak)에도 기다리던 흐름이 멈추지 않도록 Promise를 직접 resolve 합니다.
      pendingSay = { token, resolve: (info) => resolve(info), timer: 0, ended: null };
      pendingSay.ended = new Promise((r) => { pendingSay.endedResolve = r; });
      const useTTS = s.voiceGuide && ttsAvailable() && !paused;
      // onend가 오지 않는 브라우저 버그 대비 안전 타이머
      pendingSay.timer = setTimeout(() => finish({ done: true, fallback: true }), useTTS ? estimate * 1.8 + 2500 : estimate);
      if (!useTTS) return;
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        const v = pickVoice(lang); if (v) u.voice = v;
        u.rate = KX.util.clamp(rate, 0.5, 1.6);
        u.pitch = KX.util.clamp((opts.pitch || 1) * (s.speechPitch || 1), 0.5, 2);
        u.volume = 1;
        u.onend = () => finish({ done: true });
        u.onerror = () => finish({ done: true, error: true });
        synth.speak(u);
      } catch (e) { finish({ done: true, error: true }); }
    });
  }
  // 지금 말하는 대사가 끝날 때까지 대기
  function waitIdle() { return pendingSay ? pendingSay.ended.then(waitIdle) : Promise.resolve(); }
  function cancelSpeak() {
    if (pendingSay) { const p = pendingSay; pendingSay = null; clearTimeout(p.timer); p.endedResolve && p.endedResolve(); p.resolve && p.resolve({ canceled: true }); }
    speakToken++;
    try { if (synth && (synth.speaking || synth.pending)) synth.cancel(); } catch (e) {}
    bus.emit('caption-end', {});
    if (state === 'speaking') setState(settled());
  }

  // ---------- 음성 인식 ----------
  const sttSupported = () => !!SR;
  function sttAllowed() {
    const s = getSettings();
    return sttSupported() && s.micEnabled && s.micConsent && !micBlocked && !paused;
  }
  /**
   * 한 번만 듣습니다(continuous=false). 결과: { transcripts: [{text, confidence}], reason }
   * reason: 'result' | 'no-speech' | 'timeout' | 'denied' | 'error' | 'aborted' | 'unavailable'
   */
  function listen(opts = {}) {
    if (!sttAllowed()) return Promise.resolve({ transcripts: [], reason: 'unavailable' });
    cancelSpeak();
    abortListen('restart');
    const timeoutMs = opts.timeoutMs || getSettings().listenTimeoutMs || 7000;
    return new Promise((resolve) => {
      let r;
      try {
        r = new SR();
        r.lang = opts.lang || 'ko-KR';
        r.interimResults = false;
        r.continuous = false;
        r.maxAlternatives = 3;
        if (getSettings().onDeviceOnly && 'processLocally' in r) r.processLocally = true;
      } catch (e) { resolve({ transcripts: [], reason: 'error' }); return; }
      rec = r;
      let results = [];
      let reason = 'no-speech';
      const done = () => {
        if (!pendingListen || pendingListen.rec !== r) return;
        clearTimeout(pendingListen.timer);
        const endedResolve = pendingListen.endedResolve;
        pendingListen = null; rec = null;
        r.onresult = r.onerror = r.onend = r.onstart = null;
        if (reason === 'denied') setState('error'); else setState(settled());
        bus.emit('listen-end', { reason });
        resolve({ transcripts: results, reason });
        // 인식 결과 처리(의도 분석·응답)가 먼저 시작되도록 대기 중인 대사는 다음 틱에 재개
        setTimeout(endedResolve, 0);
      };
      let endedResolve;
      const ended = new Promise((res) => { endedResolve = res; });
      pendingListen = { rec: r, resolve, done, ended, endedResolve, timer: setTimeout(() => { reason = results.length ? 'result' : 'timeout'; try { r.abort(); } catch (e) {} done(); }, timeoutMs) };
      r.onstart = () => setState('listening');
      r.onresult = (ev) => {
        setState('processing');
        const res = ev.results[ev.results.length - 1];
        results = [];
        for (let i = 0; i < res.length; i++) results.push({ text: res[i].transcript, confidence: typeof res[i].confidence === 'number' ? res[i].confidence : 0.5 });
        reason = 'result';
      };
      r.onerror = (ev) => {
        const e = ev && ev.error;
        if (e === 'not-allowed' || e === 'service-not-allowed') { micBlocked = true; reason = 'denied'; bus.emit('mic-denied', e); }
        else if (e === 'no-speech') reason = 'no-speech';
        else if (e === 'aborted') reason = reason === 'result' ? 'result' : 'aborted';
        else reason = 'error';
      };
      r.onend = done;
      try { r.start(); setState('listening'); } catch (e) { reason = 'error'; done(); }
    });
  }
  function abortListen(why) {
    if (!pendingListen) return;
    const p = pendingListen;
    try { p.rec.abort(); } catch (e) {}
    p.done && p.done();
  }

  // 백그라운드 이동 / 블록 제거 시 모두 중지
  function pause() { paused = true; epoch++; cancelSpeak(); abortListen('pause'); setState('paused'); }
  function resume() { paused = false; setState('idle'); }
  function stopAll() { epoch++; cancelSpeak(); abortListen('stop'); if (!paused) setState('idle'); }
  function destroy() { stopAll(); bus.clear(); if (synth) try { synth.removeEventListener('voiceschanged', loadVoices); } catch (e) {} }

  return {
    on: bus.on, say, cancelSpeak, listen, abortListen, pause, resume, stopAll, destroy,
    get state() { return state; }, get isListening() { return !!pendingListen; }, get isSpeaking() { return !!pendingSay; },
    sttSupported, sttAllowed, ttsAvailable, get micBlocked() { return micBlocked; },
    koreanVoices: () => { loadVoices(); return voices.filter((v) => (v.lang || '').toLowerCase().startsWith('ko')); },
  };
};
