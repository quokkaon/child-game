// Audio Manager — 효과음/배경음악. 리소스 파일 없이 WebAudio로 합성합니다(임시 리소스).
// 추후 실제 효과음 파일로 교체할 때는 play(name)의 구현만 바꾸면 됩니다.
KX.createAudio = (getSettings) => {
  let ctx = null, master = null, bgmNodes = null;
  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination); } catch (e) { ctx = null; }
    return ctx;
  }
  // 최초 사용자 터치에서 호출 (자동재생 정책 대응)
  function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); }

  function tone(freq, start, dur, type = 'sine', vol = 0.5, slideTo) {
    const c = ctx; const t0 = c.currentTime + start;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  const SFX = {
    tap: () => tone(660, 0, 0.12, 'triangle', 0.4),
    pop: () => tone(520, 0, 0.15, 'sine', 0.5, 900),
    snap: () => { tone(440, 0, 0.08, 'square', 0.2); tone(880, 0.06, 0.12, 'triangle', 0.35); },
    success: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.4)); },
    soft: () => tone(330, 0, 0.25, 'sine', 0.3, 290), // 부드러운 힌트음 (실패음 아님)
    whoosh: () => tone(200, 0, 0.6, 'sawtooth', 0.15, 1200),
    count: () => tone(784, 0, 0.1, 'triangle', 0.35),
    fuel: () => tone(300 + Math.random() * 60, 0, 0.08, 'sine', 0.25),
    launch: () => { tone(80, 0, 2.2, 'sawtooth', 0.35, 40); tone(160, 0.1, 2, 'triangle', 0.2, 600); },
    sparkle: () => { [1200, 1500, 1800].forEach((f, i) => tone(f, i * 0.07, 0.15, 'sine', 0.2)); },
  };
  function play(name) {
    const s = getSettings();
    if (!s.sfx) return;
    if (!ensure() || ctx.state !== 'running') return;
    try { (SFX[name] || SFX.tap)(); } catch (e) { /* ignore */ }
  }
  // 아주 작은 볼륨의 잔잔한 배경음 (기본 꺼짐)
  function bgm(on) {
    if (!on) { if (bgmNodes) { bgmNodes.forEach((n) => { try { n.stop(); } catch (e) {} }); bgmNodes = null; } return; }
    if (bgmNodes || !ensure() || ctx.state !== 'running') return;
    const g = ctx.createGain(); g.gain.value = 0.04; g.connect(master);
    bgmNodes = [196, 247, 294].map((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const lfo = ctx.createOscillator(); const lg = ctx.createGain(); lfo.frequency.value = 0.1 + i * 0.05; lg.gain.value = 3;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(); o.connect(g); o.start();
      return { stop() { o.stop(); lfo.stop(); } };
    });
  }
  function suspend() { bgm(false); if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); }
  function destroy() { bgm(false); if (ctx) { ctx.close().catch(() => {}); ctx = null; } }
  return { unlock, play, bgm, suspend, resume, destroy };
};
