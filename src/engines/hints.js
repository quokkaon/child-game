// Hint system — 입력이 없으면 ① 부드럽게 강조 → ② 손가락 시범. 여러 번 어려워하면 힌트 음성 → 시범 → 쉬운 단계 제안.
KX.createHints = (ctx, cfg) => {
  const s = ctx.settings();
  const idle1 = cfg.idle1 || s.hintIdleMs || 9000;
  const idle2 = cfg.idle2 || idle1 * 2;
  let misses = 0, cancelIdle = null, stage = 0, paused = false;
  function arm() {
    if (cancelIdle) cancelIdle();
    if (paused) return;
    stage = 0;
    cancelIdle = ctx.sc.timeout(() => {
      stage = 1; cfg.highlight && cfg.highlight();
      cancelIdle = ctx.sc.timeout(() => { stage = 2; cfg.demo && cfg.demo(); }, idle2 - idle1);
    }, idle1);
  }
  return {
    activity() { cfg.clear && cfg.clear(); arm(); },
    miss() {
      misses++;
      arm();
      if (misses === 2) cfg.hint && cfg.hint(misses);
      else if (misses >= 3) { cfg.demo && cfg.demo(); if (misses === 4 && cfg.easier) cfg.easier(); }
      return misses;
    },
    reset() { misses = 0; cfg.clear && cfg.clear(); arm(); },
    pause() { paused = true; if (cancelIdle) cancelIdle(); cfg.clear && cfg.clear(); },
    resume() { paused = false; arm(); },
    // "도와줘" 음성/요청 시 즉시 힌트
    now() { cfg.highlight && cfg.highlight(); cfg.hint ? cfg.hint(misses) : cfg.demo && cfg.demo(); },
    get misses() { return misses; },
  };
};
