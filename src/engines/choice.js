// Choice Engine — 그림/숫자 선택. 터치와 음성이 같은 pick()을 사용합니다.
// 정답이면 칭찬 후 resolve, 아니면 부드러운 힌트(오답 표현 없음). 피드백 중 입력 잠금으로 연속 터치 건너뛰기 방지.
KX.createChoice = (ctx, cfg) => {
  const { h } = KX.util;
  let locked = false, resolveFn = null;
  const wrap = h('div', { class: `kx-choices ${cfg.className || ''}`, data: { answer: String(cfg.answer) } }); // data-answer: 자동 테스트용
  const opts = cfg.options.map((o) => {
    const b = h('div', { class: 'kx-choice kx-touch', role: 'button', tabindex: '0', data: { value: String(o.value) }, 'aria-label': o.label || String(o.value) });
    if (o.html) b.innerHTML = o.html; else b.textContent = o.text ?? String(o.value);
    wrap.append(b);
    return { o, b };
  });
  const hints = KX.createHints(ctx, {
    highlight: () => opts.forEach(({ b }) => b.classList.add('kx-glow')),
    clear: () => opts.forEach(({ b }) => b.classList.remove('kx-glow', 'kx-glow-strong')),
    hint: () => { const c = opts.find(({ o }) => o.value === cfg.answer); if (c) c.b.classList.add('kx-glow-strong'); if (cfg.hintLine) ctx.say(cfg.hintLine); },
    demo: () => { const c = opts.find(({ o }) => o.value === cfg.answer); if (c) ctx.anim.demoHand(ctx.sc, c.b); },
  });
  async function pick(value) {
    if (locked || !resolveFn) return false;
    ctx.activity();
    const item = opts.find(({ o }) => String(o.value) === String(value));
    if (!item) return false;
    locked = true;
    if (String(value) === String(cfg.answer)) {
      hints.pause();
      item.b.classList.add('kx-correct');
      await ctx.praise(item.b, cfg.praiseLine);
      const r = resolveFn; resolveFn = null; r(true);
    } else {
      ctx.audio.play('soft');
      ctx.anim.wiggle(ctx.sc, item.b);
      hints.miss();
      await ctx.say(cfg.retryLine || ctx.line('try_again_soft'));
      locked = false;
    }
    return true;
  }
  ctx.sc.listen(wrap, 'click', (e) => { const b = e.target.closest('.kx-choice'); if (b) { ctx.audio.play('tap'); pick(b.dataset.value); } });
  return {
    el: wrap, pick, hints,
    wait() { hints.reset(); return new Promise((r) => { resolveFn = r; }); },
    get active() { return !!resolveFn && !locked; },
  };
};
