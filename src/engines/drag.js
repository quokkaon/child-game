// Drag & Drop Engine — 정밀한 조작 없이도 되도록:
//  · 목적지 근처(넉넉한 반경)에 놓으면 자동 위치 보정(스냅)
//  · 맞지 않는 곳에 놓으면 원래 자리로 부드럽게 복귀
//  · 터치 대체: 물건을 톡 누르면 알맞은 목적지로 날아감 / 또는 물건 → 목적지 차례로 터치
//  · 멀티터치 안전: 첫 번째 포인터만 추적, 나머지는 무시
KX.createDragDrop = (ctx, cfg) => {
  const root = cfg.root || ctx.root;
  const anim = ctx.anim;
  let active = null;      // { id, el, x0, y0, t0, moved }
  let selected = null;    // 차례 터치 방식에서 선택된 물건
  let locked = false;
  const snapPx = () => cfg.snap || Math.max(110, Math.min(root.clientWidth, root.clientHeight) * 0.18);

  const targets = () => (cfg.targets ? cfg.targets() : [...root.querySelectorAll('[data-drop]')]).filter((t) => t.isConnected);
  function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function distToRect(p, r) { const dx = Math.max(r.left - p.x, 0, p.x - r.right); const dy = Math.max(r.top - p.y, 0, p.y - r.bottom); return Math.hypot(dx, dy); }
  function nearest(el) {
    const c = center(el.getBoundingClientRect());
    let best = null, bd = Infinity;
    for (const t of targets()) { const d = distToRect(c, t.getBoundingClientRect()); if (d < bd) { bd = d; best = t; } }
    return bd <= snapPx() ? best : null;
  }
  function clearHover() { root.querySelectorAll('.kx-drop-hover').forEach((t) => t.classList.remove('kx-drop-hover')); }
  function back(el) {
    el.classList.remove('kx-dragging');
    return ctx.sc.animate(el, [{ transform: el.style.transform || 'none' }, { transform: 'translate(0px, 0px)' }], { duration: anim.dur(320), easing: 'ease-out' }).then(() => { el.style.transform = ''; });
  }
  async function attempt(el, target, viaTap) {
    if (!target) { if (viaTap && cfg.onTapNoTarget) cfg.onTapNoTarget(el); return back(el); }
    if (cfg.accepts(el, target)) {
      locked = true;
      ctx.audio.play('snap');
      await anim.flyTo(ctx.sc, el, cfg.snapTo ? cfg.snapTo(el, target) : target, { duration: viaTap ? 520 : 220 });
      el.classList.remove('kx-dragging');
      locked = false;
      await cfg.onDrop(el, target);
    } else {
      ctx.audio.play('soft');
      await back(el);
      cfg.onWrong && cfg.onWrong(el, target);
    }
  }
  function select(el) {
    if (selected) selected.classList.remove('kx-selected');
    selected = el; if (el) el.classList.add('kx-selected');
  }

  ctx.sc.listen(root, 'pointerdown', (e) => {
    if (locked || active || cfg.isLocked?.()) return;
    const el = e.target.closest('[data-drag]');
    if (el && root.contains(el) && !el.classList.contains('kx-used')) {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      active = { id: e.pointerId, el, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: false };
      ctx.activity();
      return;
    }
    // 차례 터치: 물건 선택 후 목적지 터치
    const t = e.target.closest('[data-drop]');
    if (t && selected && root.contains(t)) {
      const el2 = selected; select(null);
      attempt(el2, t, true);
    }
  });
  ctx.sc.listen(root, 'pointermove', (e) => {
    if (!active || e.pointerId !== active.id) return;
    const dx = e.clientX - active.x0, dy = e.clientY - active.y0;
    if (!active.moved && Math.hypot(dx, dy) < 10) return;
    if (!active.moved) { active.moved = true; active.el.classList.add('kx-dragging'); select(null); }
    active.el.style.transform = `translate(${dx}px, ${dy}px)`;
    clearHover();
    const n = nearest(active.el); if (n) n.classList.add('kx-drop-hover');
  });
  const end = (e) => {
    if (!active || e.pointerId !== active.id) return;
    const { el, moved } = active; active = null;
    clearHover();
    if (e.type === 'pointercancel') { back(el); return; }
    if (moved) { attempt(el, nearest(el), false); return; }
    // 탭
    ctx.audio.play('tap');
    const auto = cfg.autoSendOnTap !== false && cfg.bestTarget ? cfg.bestTarget(el) : null;
    if (auto) attempt(el, auto, true);
    else if (cfg.autoSendOnTap !== false && cfg.bestTarget) { cfg.onTapNoTarget ? cfg.onTapNoTarget(el) : null; anim.wiggle(ctx.sc, el); }
    else select(el);
  };
  ctx.sc.listen(root, 'pointerup', end);
  ctx.sc.listen(root, 'pointercancel', end);
  ctx.sc.onDispose(() => { active = null; selected = null; });

  return {
    // 음성 명령 등 코드에서 물건을 보낼 때
    send(el) { if (locked || !el) return; const t = cfg.bestTarget && cfg.bestTarget(el); attempt(el, t, true); },
    set locked(v) { locked = v; }, get locked() { return locked; },
  };
};
