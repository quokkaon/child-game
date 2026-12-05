// App Core — 초기화, 전체 상태, 설정 병합, 공통 UI(HUD/말풍선/제안/오버레이), 음성 명령 라우팅, 놀이 시간, 생명주기.
KX.createApp = (bm, mountEl) => {
  const { h } = KX.util;
  const prop = () => (bm.context && bm.context.property) || {};
  const app = { bm, screen: 'boot', homeScroll: 0 };
  const sc = KX.createScope('app'); // 앱 전체 수명
  app.sc = sc;
  app.storage = KX.createStorage(bm);

  // ---------- 설정 병합: 기본값 < 블록 설정 < 보호자 설정 ----------
  let cached = null;
  function computeSettings() {
    const d = { ...KX.content.app_settings };
    const p = prop();
    const fromBlock = {
      voiceGuide: p.voiceGuide, sfx: p.sfx, bgm: p.bgm,
      speechRate: typeof p.speechRate === 'number' ? p.speechRate / 100 : undefined,
      speechPitch: typeof p.speechPitch === 'number' ? p.speechPitch / 100 : undefined,
      animationLevel: p.animationLevel, dailyMinutes: p.playMinutes,
      autoListen: p.autoListenDefault,
      primary: p.primaryColor, secondary: p.secondaryColor,
    };
    for (const [k, v] of Object.entries(fromBlock)) if (v !== undefined && v !== null && v !== '') d[k] = v;
    const parent = app.storage.getParentSettings();
    const s = { ...d, ...parent };
    if (p.micAllowed === false) { s.micEnabled = false; s.autoListen = false; }
    s.disabledGames = parent.disabledGames || [];
    s.difficulty = parent.difficulty || {};
    return s;
  }
  app.settings = () => cached || (cached = computeSettings());
  app.micAllowedByBlock = () => prop().micAllowed !== false;

  // ---------- 영역/게임 노출 ----------
  app.isAreaVisible = (areaId, ignoreParent) => prop()[`area_${areaId}`] !== false;
  app.isGameEnabled = (id) => {
    const meta = KX.games.meta(id); if (!meta) return false;
    if (!app.isAreaVisible(meta.area)) return false;
    if (prop()[`game_${id}`] === false) return false;
    return !(app.settings().disabledGames || []).includes(id);
  };
  app.isGameVisible = (id) => KX.games.isReady(id) && app.isGameEnabled(id);
  app.difficultyOf = (id) => (app.settings().difficulty || {})[id] || (session.difficulty[id]) || (KX.games.meta(id)?.difficulty?.default) || 'normal';
  const session = { difficulty: {} };

  // ---------- 캐릭터 ----------
  app.characterId = () => app.storage.getParentSettings().characterId || prop().characterPreset || KX.content.characters.default;
  app.character = () => {
    const id = app.characterId();
    const p = prop();
    let base = KX.content.characters.list.find((c) => c.id === id);
    if (id === 'custom' || !base) base = { ...KX.content.characters.list[0], id: 'custom', placeholder: false };
    const def = JSON.parse(JSON.stringify(base));
    if (id === 'custom') {
      const map = { default: p.characterImage, talk: p.characterImageTalk, listen: p.characterImageListen, happy: p.characterImageHappy, think: p.characterImageThink, rest: p.characterImageRest };
      def.images = {}; for (const [k, v] of Object.entries(map)) if (v) def.images[k] = v;
    }
    const s = app.settings();
    def.theme = { ...(def.theme || {}) };
    def.name = (app.storage.getParentSettings().characterName || p.characterName || def.name || '로보').trim();
    if (s.primary && id === 'custom') def.theme.primary = s.primary;
    return def;
  };

  // ---------- DOM 셸 ----------
  const root = h('div', { class: 'kx-app', data: { screen: 'boot', mode: prop().displayMode || 'fullscreen' }, lang: 'ko' });
  const stage = h('div', { class: 'kx-stage' });
  const scene = h('div', { class: 'kx-scene' });
  const fx = h('div', { class: 'kx-fx', 'aria-hidden': 'true' });
  const charWrap = h('div', { class: 'kx-char-wrap' });
  const suggest = h('div', { class: 'kx-suggest' });
  const hud = h('div', { class: 'kx-hud' });
  const homeBtn = h('button', { class: 'kx-hud-btn kx-hud-home', type: 'button', 'aria-label': '기지로 돌아가기', html: KX.art.icons.home });
  const repeatBtn = h('button', { class: 'kx-hud-btn kx-hud-repeat', type: 'button', 'aria-label': '다시 듣기', html: KX.art.icons.speaker });
  const micBtn = h('button', { class: 'kx-hud-btn kx-hud-mic', type: 'button', 'aria-label': '말하기', html: KX.art.icons.mic });
  const gearBtn = h('button', { class: 'kx-hud-btn kx-hud-gear', type: 'button', 'aria-label': '보호자 설정', html: KX.art.icons.gear });
  hud.append(homeBtn, h('div', { class: 'kx-hud-right' }, repeatBtn, micBtn), gearBtn);
  const overlay = h('div', { class: 'kx-overlay' });
  app.char = KX.createCharacter(app);
  charWrap.append(app.char.bubble, app.char.el);
  stage.append(scene, charWrap, suggest, fx, hud, overlay);
  root.append(stage);
  mountEl.append(root);
  Object.assign(app, { root, stage, scene, fxLayer: fx, overlayEl: overlay });

  app.audio = KX.createAudio(app.settings);
  app.speech = KX.createSpeech(app.settings);
  app.intent = KX.createIntent(KX.content.voice_commands);
  app.dialogue = KX.createDialogue(() => app.char.def || app.character());
  app.anim = KX.createAnim(app);
  app.home = KX.createHome(app);
  app.parent = KX.createParent(app);
  app.nav = KX.createNav(app);

  // ---------- 테마/설정 적용 ----------
  app.applySettings = () => {
    cached = null;
    const s = app.settings();
    const ch = app.character();
    app.char.setCharacter(ch);
    root.style.setProperty('--kx-char-primary', ch.theme.primary || '#4F7CFF');
    root.dataset.anim = KX.util.reducedMotion() ? 'low' : s.animationLevel;
    root.dataset.parentIcon = prop().showParentIcon === false ? 'off' : 'on';
    const micOn = app.speech.sttAllowed();
    micBtn.hidden = !micOn;
    repeatBtn.hidden = false;
    app.audio.bgm(!!s.bgm && app.screen !== 'wake');
  };

  // ---------- 말하기 / 자막 ----------
  let guide = '';
  app.setGuide = (t) => { guide = t || ''; };
  app.say = (text, opts = {}) => {
    const ch = app.char.def || app.character();
    const v = ch.voice || {};
    return app.speech.say(text, { rate: (opts.rate || 1) * (v.rate || 1), pitch: (opts.pitch || 1) * (v.pitch || 1), lang: opts.lang });
  };
  let bubbleTimer = 0;
  sc.onDispose(app.speech.on('caption', ({ text }) => { clearTimeout(bubbleTimer); app.char.showBubble(text); if (!['happy', 'cheer', 'praise'].includes(app.char.state)) app.char.setState('talk'); }));
  sc.onDispose(app.speech.on('caption-end', () => { clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => app.char.hideBubble(), 1600); if (app.char.state === 'talk') app.char.setState('default'); }));
  sc.onDispose(app.speech.on('state', (st) => {
    root.dataset.speech = st;
    micBtn.classList.toggle('kx-listening', st === 'listening' || st === 'processing');
    if (st === 'listening') app.char.setState('listen');
    else if (st === 'processing') app.char.setState('think');
    else if (app.char.state === 'listen' || app.char.state === 'think') app.char.setState('default');
  }));
  sc.onDispose(app.speech.on('mic-denied', () => { micBtn.hidden = true; }));

  // ---------- 제안(그림 선택) ----------
  app.showSuggestions = (ids, opts = {}) => {
    suggest.innerHTML = '';
    const seen = new Set();
    const items = [];
    for (const id of ids) {
      if (seen.has(id) || !app.isGameVisible(id)) continue; seen.add(id);
      const meta = KX.games.meta(id);
      const area = KX.content.categories.list.find((a) => a.id === meta.area);
      const art = id === 'solar_system' ? KX.art.planet(KX.content.science_contents.planets.find((p) => p.id === 'saturn')) : KX.art.places[area.art]();
      items.push(h('div', { class: 'kx-sg kx-touch', role: 'button', data: { game: id }, 'aria-label': meta.title }, h('div', { class: 'kx-sg-art', html: art }), h('div', { class: 'kx-sg-label' }, meta.title)));
      if (items.length >= 3) break;
    }
    if (opts.includeHome && app.screen === 'game') items.push(h('div', { class: 'kx-sg kx-sg-home kx-touch', role: 'button', data: { act: 'home' }, 'aria-label': '기지로' }, h('div', { class: 'kx-sg-art', html: KX.art.icons.home }), h('div', { class: 'kx-sg-label' }, '기지로')));
    suggest.append(...items);
    suggest.classList.toggle('kx-show', items.length > 0);
  };
  app.hideSuggestions = () => { suggest.classList.remove('kx-show'); suggest.innerHTML = ''; };
  sc.listen(suggest, 'click', (e) => {
    const b = e.target.closest('.kx-sg'); if (!b) return;
    app.audio.play('tap');
    if (b.dataset.act === 'home') { app.hideSuggestions(); app.nav.home(); return; }
    app.hideSuggestions();
    app.requestGame(b.dataset.game, {}, { via: 'touch' });
  });
  const suggestFor = (exclude) => {
    const pool = KX.games.all().filter((g) => g.id !== exclude && app.isGameVisible(g.id)).map((g) => g.id);
    return KX.util.shuffle(pool).slice(0, 2);
  };

  // ---------- 놀이 요청 (터치/음성 공통) ----------
  app.requestGame = async (id, params = {}, opts = {}) => {
    app.activity();
    const meta = KX.games.meta(id);
    if (!meta) return;
    if (app.restDue()) { app.rest(); return; }
    const titleOf = (gid) => KX.games.meta(gid).title;
    if (!KX.games.isReady(id) || !app.isGameEnabled(id)) {
      const alts = (meta.next || []).filter((g) => app.isGameVisible(g));
      const alt = alts[0] || suggestFor(id)[0];
      const key = KX.games.isReady(id) ? 'disabled' : 'planned';
      app.showSuggestions([alt, ...suggestFor(id)]);
      await app.say(app.dialogue.line(key, { title: meta.title, suggest: alt ? titleOf(alt) : '다른 놀이' }));
      app.autoListen();
      return;
    }
    if (app.nav.gameId === id) {
      const g = app.nav.current.game;
      if (params.planet && g.onVoice) g.onVoice({ slots: { planet: params.planet }, compact: '' });
      return;
    }
    app.hideSuggestions();
    if (opts.via === 'voice') {
      app.speech.stopAll();
      const go = app.say(app.dialogue.line('go_game', { title: meta.title }));
      app.char.react('happy', 1500);
      await go;
    }
    app.nav.go(id, params);
  };

  // ---------- 음성 명령 라우팅 ----------
  let autoMisses = 0;
  app.handleVoice = async (result) => {
    const r = result;
    if (!r || r.intent === 'none') return;
    const game = app.nav.current && app.nav.current.kind === 'game' ? app.nav.current.game : null;
    // 1) 게임 내부 명령 (정답 숫자, 색, 행성 등) — 단, 다른 게임으로 가자는 말은 제외
    const otherGame = r.game && r.game !== app.nav.gameId && !(r.slots.planet && app.nav.gameId === 'solar_system');
    if (game && game.onVoice && !otherGame && !r.action && r.intent !== 'negated') {
      try { if (game.onVoice(r)) return; } catch (e) { console.error('[KX] onVoice', e); }
    }
    // 2) 공통 동작
    switch (r.action) {
      case 'hint': if (game && game.hint) { game.hint(); } else app.say(app.dialogue.line('home_prompt')); return;
      case 'easier': return app.easier();
      case 'repeat': return app.repeat();
      case 'replay': if (app.nav.gameId) { const id = app.nav.gameId; app.nav.go(id, {}); } return;
      case 'suggest': { const ids = suggestFor(app.nav.gameId); app.showSuggestions(ids); return app.say(app.dialogue.line('suggest', { a: KX.games.meta(ids[0])?.title || '', b: KX.games.meta(ids[1])?.title || '' })); }
      case 'home': return app.nav.home();
      case 'stop': app.nav.home({ silent: true }); await app.say(app.dialogue.line('stop')); app.sleep(); return;
      case 'greet': return app.say(app.dialogue.line('greeting_reply'));
      default: break;
    }
    if (r.intent === 'negated') { app.say(app.dialogue.line('negated')); return; }
    if (r.ambiguous && r.confidence < 0.9) {
      const [a, b] = r.ambiguous.map((x) => KX.games.meta(x.game)?.title || '');
      app.showSuggestions(r.ambiguous.map((x) => x.game));
      return app.say(app.dialogue.line('ambiguous', { a, b }));
    }
    if (r.game && r.confidence >= 0.35) return app.requestGame(r.game, r.slots.planet ? { planet: r.slots.planet } : {}, { via: 'voice' });
    // 이해하지 못함: 짧게 되묻고 그림 보여 주기
    app.showSuggestions(app.screen === 'game' ? [app.nav.gameId, ...suggestFor(app.nav.gameId)] : suggestFor());
    app.say(app.dialogue.line('unknown'));
  };

  app.listenOnce = async (mode) => {
    if (!app.speech.sttAllowed() || app.screen === 'rest' || app.screen === 'sleep') return;
    const ctxGame = app.nav.gameId;
    const res = await app.speech.listen({});
    if (!app.alive) return;
    if (res.reason === 'result' && res.transcripts.length) {
      autoMisses = 0;
      const parsed = app.intent.parse(res.transcripts, { gameId: ctxGame, screen: app.screen });
      // 원문 발화는 저장하지 않으며 콘솔에도 남기지 않습니다.
      root.dataset.lastIntent = parsed.intent; // 테스트/디버그용 (의도 이름만)
      await app.handleVoice(parsed);
    } else if (res.reason === 'denied') {
      app.say(app.dialogue.line('mic_denied'));
    } else if (mode === 'manual' && (res.reason === 'no-speech' || res.reason === 'timeout')) {
      app.say(app.dialogue.line('no_speech'));
    } else if (mode === 'auto') {
      autoMisses++;
    }
  };
  // 캐릭터 질문 뒤 자동 듣기: 보호자가 켠 경우에만, 연속 무응답이면 중단(무한 재시작 없음)
  app.autoListen = () => {
    const s = app.settings();
    if (!s.autoListen || !app.speech.sttAllowed() || autoMisses >= (s.maxAutoListenMisses || 2)) return;
    if (document.hidden || !['home', 'game'].includes(app.screen)) return;
    sc.timeout(() => { if (!app.speech.isSpeaking && !app.speech.isListening) app.listenOnce('auto'); }, 350);
  };

  app.repeat = () => { const t = guide || app.dialogue.line(app.screen === 'home' ? 'home_prompt' : 'hint_generic'); return app.say(t); };
  app.easier = async () => {
    const id = app.nav.gameId; if (!id) return app.say(app.dialogue.line('home_prompt'));
    const order = ['easy', 'normal', 'hard'];
    const cur = app.difficultyOf(id);
    const i = order.indexOf(cur);
    if (i <= 0) { const g = app.nav.current.game; if (g.hint) g.hint(); return app.say(app.dialogue.line('already_easiest')); }
    session.difficulty[id] = order[i - 1];
    // 보호자가 고정한 난이도가 있으면 이번 놀이 동안만 낮춥니다.
    const ps = app.storage.getParentSettings();
    if (ps.difficulty && ps.difficulty[id]) { cached = null; const s = app.settings(); s.difficulty = { ...s.difficulty, [id]: order[i - 1] }; }
    await app.say(app.dialogue.line('easier'));
    const g = app.nav.current?.game; if (g && g.hint) g.hint();
  };

  // ---------- 홈 인사 ----------
  let greeted = false;
  app.greetHome = async (scope) => {
    const line = greeted ? app.dialogue.line('greet_again') : (prop().greeting ? KX.util.fmt(prop().greeting, { name: app.character().name }) : app.dialogue.line('greet'));
    greeted = true;
    app.char.react('greet', 1800);
    app.setGuide(line);
    await scope.guard(app.say(line));
    const follow = app.speech.sttAllowed() ? app.dialogue.line('home_prompt_voice') : app.dialogue.line('home_prompt');
    await scope.guard(app.say(follow));
    app.autoListen();
  };

  // ---------- 오버레이 ----------
  app.openOverlay = (content, kind) => {
    const o = h('div', { class: `kx-ov kx-ov-${kind}` }, content);
    overlay.append(o); root.classList.add('kx-has-overlay');
    return o;
  };
  app.closeOverlay = (o) => { o.remove(); if (!overlay.children.length) root.classList.remove('kx-has-overlay'); };

  // 처음 화면: 잠든 캐릭터를 눌러 깨우기 (오디오/음성 자동재생 정책 대응)
  function wake() {
    app.screen = 'wake'; root.dataset.screen = 'wake';
    const name = prop().appName || '탐험 기지';
    const ch = h('div', { class: 'kx-wake-char kx-touch', role: 'button', 'aria-label': `${app.character().name} 깨우기` });
    const box = h('div', { class: 'kx-wake' }, h('div', { class: 'kx-wake-title' }, name), ch, h('div', { class: 'kx-zzz', 'aria-hidden': 'true' }, 'Z z z'));
    // 캐릭터 레이어를 잠시 깨우기 화면 가운데로 옮깁니다
    ch.append(app.char.el);
    app.char.setState('rest');
    const o = app.openOverlay(box, 'wake');
    const onWake = () => {
      app.audio.unlock();
      // iOS 등에서 사용자 제스처 안에서 한 번 말해야 이후 음성이 나오는 경우 대비
      try { if (window.speechSynthesis && app.settings().voiceGuide) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } } catch (e) {}
      if (prop().tryFullscreen && root.requestFullscreen) root.requestFullscreen().catch(() => {});
      charWrap.append(app.char.el);
      app.closeOverlay(o);
      app.char.setState('default');
      app.applySettings();
      app.nav.home({ force: true });
    };
    ch.addEventListener('click', onWake, { once: true });
    app.setGuide(app.dialogue.line('wake'));
  }

  // ---------- 쉬는 시간 / 잠들기 ----------
  let restShown = null, restSoonSaid = false;
  app.restDue = () => { const lim = Number(app.settings().dailyMinutes) || 0; return lim > 0 && app.storage.getPlaySeconds() >= lim * 60; };
  app.rest = () => {
    if (restShown) return;
    app.nav.teardown();
    app.screen = 'rest'; root.dataset.screen = 'rest';
    const box = h('div', { class: 'kx-rest' }, h('div', { class: 'kx-moon', 'aria-hidden': 'true' }), h('div', { class: 'kx-rest-char' }));
    box.querySelector('.kx-rest-char').append(app.char.el);
    app.char.setState('rest');
    restShown = app.openOverlay(box, 'rest');
    app.say(app.dialogue.line('rest'));
  };
  app.clearRest = () => { if (!restShown) return; charWrap.append(app.char.el); app.closeOverlay(restShown); restShown = null; restSoonSaid = false; };
  let sleepOv = null;
  app.sleep = () => {
    if (sleepOv || app.screen === 'wake' || restShown) return;
    app.speech.stopAll();
    const prev = app.screen;
    app.screen = 'sleep'; root.classList.add('kx-paused');
    app.char.setState('rest');
    const box = h('div', { class: 'kx-sleep kx-touch', role: 'button', 'aria-label': '다시 놀기' }, h('div', { class: 'kx-zzz' }, 'Z z z'));
    sleepOv = app.openOverlay(box, 'sleep');
    box.addEventListener('click', () => { app.closeOverlay(sleepOv); sleepOv = null; root.classList.remove('kx-paused'); app.screen = prev === 'sleep' ? 'home' : prev; app.char.setState('happy'); app.char.react('happy', 1200); app.activity(); autoMisses = 0; if (app.screen === 'home') app.nav.home({ force: true }); }, { once: true });
  };
  app.afterParent = () => { app.applySettings(); if (restShown && !app.restDue()) { app.clearRest(); app.nav.home({ force: true }); } else if (app.screen === 'home') app.nav.home({ force: true }); };

  // ---------- 활동/유휴 감지 ----------
  let idleCancel = null;
  app.activity = () => {
    if (idleCancel) idleCancel();
    idleCancel = sc.timeout(() => { if (['home', 'game'].includes(app.screen)) { app.say(app.dialogue.line('idle_sleep')).then(() => app.sleep()); } }, app.settings().idleSleepMs || 180000);
  };
  sc.listen(root, 'pointerdown', () => { app.audio.unlock(); app.activity(); autoMisses = Math.min(autoMisses, 1); }, { passive: true });

  // 놀이 시간 측정 (화면이 보이고 놀이 중일 때만)
  sc.interval(() => {
    if (document.hidden || !['home', 'game'].includes(app.screen)) return;
    const secs = app.storage.addPlaySeconds(15);
    const lim = (Number(app.settings().dailyMinutes) || 0) * 60;
    if (!lim) return;
    if (!restSoonSaid && secs >= lim - 120 && secs < lim) { restSoonSaid = true; if (!app.speech.isSpeaking) app.say(app.dialogue.line('rest_soon')); }
    if (secs >= lim && (app.screen === 'home' || secs >= lim + 180)) app.rest();
  }, 15000);

  // ---------- HUD ----------
  sc.listen(homeBtn, 'click', () => { app.audio.play('tap'); app.nav.home(); });
  sc.listen(repeatBtn, 'click', () => { app.audio.play('tap'); app.repeat(); });
  sc.listen(micBtn, 'click', () => {
    app.audio.unlock();
    if (app.speech.isListening) { app.speech.abortListen(); return; }
    app.listenOnce('manual');
  });
  sc.listen(gearBtn, 'click', () => { app.speech.stopAll(); app.parent.open(); });

  // ---------- 백그라운드 / 종료 ----------
  const onVis = () => {
    if (document.hidden) { app.speech.pause(); app.audio.suspend(); root.classList.add('kx-paused'); }
    else { app.speech.resume(); app.audio.resume(); if (!sleepOv) root.classList.remove('kx-paused'); app.audio.bgm(!!app.settings().bgm); }
  };
  sc.listen(document, 'visibilitychange', onVis);
  sc.listen(window, 'pagehide', () => { app.speech.pause(); app.audio.suspend(); });
  sc.listen(window, 'pageshow', (e) => { if (e.persisted) onVis(); });

  // 전체 화면 모드에서는 게임 중 페이지 스크롤 방지 (종료 시 원상 복구)
  if ((prop().displayMode || 'fullscreen') === 'fullscreen') {
    const html = document.documentElement, body = document.body;
    const prev = [html.style.overflow, body.style.overflow, body.style.overscrollBehavior];
    html.style.overflow = 'hidden'; body.style.overflow = 'hidden'; body.style.overscrollBehavior = 'none';
    sc.onDispose(() => { html.style.overflow = prev[0]; body.style.overflow = prev[1]; body.style.overscrollBehavior = prev[2]; });
  }

  app.alive = true;
  app.destroy = () => {
    if (!app.alive) return;
    app.alive = false;
    app.nav.teardown();
    sc.dispose();
    app.speech.destroy();
    app.audio.destroy();
    app.char.destroy();
    clearTimeout(bubbleTimer);
    root.remove();
  };
  app.start = () => { app.applySettings(); wake(); };
  return app;
};

// 블록 진입점 — 블록 생명주기(onContextChange/onDestroy)에 맞춰 앱을 생성/정리합니다.
KX.boot = (bm) => {
  const G = window;
  const instKey = '__kxPlayWorld';
  const ctxId = (bm.context && bm.context.id) || 'local';
  let app = null;
  function hostEl() { return bm.container.querySelector('.kx-host') || bm.container; }
  function mount() {
    const other = G[instKey];
    if (other && other.id !== ctxId && other.alive()) {
      // 한 페이지에 두 개를 넣으면 마이크/음성이 겹치므로 두 번째 블록은 안내만 표시
      hostEl().innerHTML = '<div class="kx-dup">이 놀이 앱 블록은 한 페이지에 하나만 넣어 주세요.</div>';
      return;
    }
    try {
      app = KX.createApp(bm, hostEl());
      G[instKey] = { id: ctxId, alive: () => !!(app && app.alive && app.root.isConnected), destroy: () => app && app.destroy() };
      app.start();
    } catch (e) {
      console.error('[KX] boot failed', e);
      hostEl().innerHTML = '<div class="kx-dup">앱을 시작하지 못했어요. 페이지를 새로고침해 주세요.</div>';
    }
  }
  function unmount() {
    if (app) { app.destroy(); app = null; }
    if (G[instKey] && G[instKey].id === ctxId) delete G[instKey];
  }
  mount();
  // 에디터에서 블록 설정을 바꾸면 템플릿이 다시 그려지므로 새 설정으로 다시 시작합니다.
  bm.onContextChange = () => { unmount(); mount(); };
  bm.onDestroy = () => { unmount(); };
  KX.instance = () => app; // 테스트용
  if (G.__kxTestHook) G.__kxTestHook(KX);
};
