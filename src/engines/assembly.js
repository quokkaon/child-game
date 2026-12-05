// Assembly Engine — 순차 조립(로봇·로켓 공용). 단계마다 안내 → 부품 부착(드래그/터치/음성) → 수량 안내 → 다음 단계 자동 진행.
KX.createAssembly = (ctx, cfg) => {
  const { h, shuffle } = KX.util;
  let step = null;           // 현재 단계
  let attached = 0;          // 현재 단계에서 붙인 수
  let stepResolve = null;
  const partsByType = () => [...cfg.tray.querySelectorAll('[data-drag]:not(.kx-used)')];
  const freeSlot = (type) => (cfg.slots[type] || []).find((s) => !s.classList.contains('kx-filled'));

  const hints = KX.createHints(ctx, {
    highlight: () => partsByType().filter((p) => p.dataset.type === step?.type).forEach((p) => p.classList.add('kx-glow')),
    clear: () => cfg.tray.querySelectorAll('.kx-glow').forEach((p) => p.classList.remove('kx-glow')),
    hint: () => { ctx.say(step.hint || step.prompt); },
    demo: () => { const p = partsByType().find((x) => x.dataset.type === step?.type); const s = step && freeSlot(step.type); if (p && s) ctx.anim.demoHand(ctx.sc, p, s); },
  });

  const dd = KX.createDragDrop(ctx, {
    root: cfg.root,
    targets: () => Object.values(cfg.slots).flat().filter((s) => !s.classList.contains('kx-filled')),
    accepts: (part, slot) => !!step && part.dataset.type === step.type && slot.dataset.type === part.dataset.type,
    bestTarget: (part) => (step && part.dataset.type === step.type ? freeSlot(part.dataset.type) : null),
    isLocked: () => !step,
    onTapNoTarget: (part) => wrongPart(part),
    onWrong: (part) => wrongPart(part),
    onDrop: async (part, slot) => {
      part.classList.add('kx-used');
      part.style.visibility = 'hidden';
      slot.classList.add('kx-filled');
      cfg.onAttach && cfg.onAttach(part.dataset.type, slot);
      attached++;
      hints.reset();
      ctx.anim.bounce(ctx.sc, slot);
      const done = attached >= step.count;
      if (done) dd.locked = true;
      if (step.countLine) await ctx.say(step.countLine(attached));
      if (done) { const r = stepResolve; stepResolve = null; r && r(); }
    },
  });
  let wrongBusy = false;
  async function wrongPart(part) {
    if (wrongBusy) return;
    wrongBusy = true;
    hints.miss();
    ctx.anim.wiggle(ctx.sc, part);
    await ctx.say(KX.util.fmt(cfg.wrongLine || '지금은 ${want}를 찾고 있어!', { want: step.label, got: cfg.labels?.[part.dataset.type] || '' }));
    wrongBusy = false;
  }
  function fillTray() {
    cfg.tray.innerHTML = '';
    const types = [];
    for (let i = 0; i < step.count; i++) types.push(step.type);
    for (const d of step.distractors || []) types.push(d);
    for (const t of shuffle(types)) {
      const p = h('div', { class: `kx-part kx-touch kx-part-${t}`, data: { drag: '', type: t }, role: 'button', 'aria-label': cfg.labels?.[t] || t, html: cfg.makePart(t) });
      cfg.tray.append(p);
      ctx.sc.animate(p, [{ transform: 'scale(0.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: ctx.anim.dur(380), easing: 'cubic-bezier(.3,1.5,.5,1)' });
    }
  }

  async function run() {
    for (const s of cfg.steps) {
      step = null;
      attached = 0;
      cfg.onStepStart && cfg.onStepStart(s);
      const stepDone = new Promise((r) => { stepResolve = r; });
      step = s;
      fillTray();
      dd.locked = false;
      hints.reset();
      ctx.setGuide(s.prompt);
      await ctx.say(s.prompt);
      ctx.autoListen();
      await ctx.sc.guard(stepDone);
      hints.pause();
      step = null;
      if (s.doneLine) await ctx.say(s.doneLine);
    }
    cfg.tray.innerHTML = '';
  }
  return {
    run, hints,
    // 음성: "팔" 등 부품 이름 → 해당 부품 자동 부착
    sendType(type) { if (!step) return false; const p = partsByType().find((x) => x.dataset.type === type); if (!p) return false; dd.send(p); return true; },
    get step() { return step; },
  };
};
