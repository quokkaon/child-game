// Animation Engine — WAAPI 기반 공용 연출. 애니메이션 강도 설정(약하게/보통/풍부하게)과 '동작 줄이기' 설정을 따릅니다.
KX.createAnim = (app) => {
  const { h } = KX.util;
  const level = () => (KX.util.reducedMotion() ? 'low' : app.settings().animationLevel || 'normal');
  const dur = (ms) => (level() === 'low' ? Math.round(ms * 0.5) : ms);

  function bounce(sc, el, scale = 1.12) {
    if (level() === 'low') return Promise.resolve();
    return sc.animate(el, [{ transform: 'scale(1)' }, { transform: `scale(${scale})` }, { transform: 'scale(0.96)' }, { transform: 'scale(1)' }], { duration: dur(520), easing: 'ease-out' });
  }
  function wiggle(sc, el) {
    return sc.animate(el, [{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(0)' }], { duration: dur(500) });
  }
  // el을 to 요소(또는 좌표)의 위치로 날려 보냅니다. 끝나면 transform 초기화는 호출 측에서 결정.
  function flyTo(sc, el, toEl, opts = {}) {
    const a = el.getBoundingClientRect();
    const b = toEl.getBoundingClientRect ? toEl.getBoundingClientRect() : toEl;
    const dx = b.left + b.width / 2 - (a.left + a.width / 2) + (opts.dx || 0);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2) + (opts.dy || 0);
    const cur = el.style.transform || 'translate(0px, 0px)';
    return sc.animate(el, [{ transform: cur }, { transform: `translate(${dx}px, ${dy}px) scale(${opts.scale || 1})` }], { duration: dur(opts.duration || 420), easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' });
  }
  // 성공 시 짧은 반짝이 효과 (1~1.5초, 깜빡임 없음)
  function sparkle(sc, nearEl) {
    const fx = app.fxLayer;
    if (!fx || level() === 'low') return;
    const r = nearEl ? nearEl.getBoundingClientRect() : fx.getBoundingClientRect();
    const base = fx.getBoundingClientRect();
    const cx = r.left - base.left + r.width / 2, cy = r.top - base.top + r.height / 2;
    const n = level() === 'rich' ? 14 : 9;
    const colors = ['#FFD166', '#4F7CFF', '#FF6B6B', '#38B000', '#B57BFF'];
    for (let i = 0; i < n; i++) {
      const s = h('div', { class: 'kx-spark', html: KX.art.icons.star(colors[i % colors.length]) });
      s.style.left = `${cx}px`; s.style.top = `${cy}px`;
      fx.append(s);
      const ang = (Math.PI * 2 * i) / n, dist = 90 + Math.random() * 80;
      const a = s.animate([{ transform: 'translate(-50%,-50%) scale(0.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(1) rotate(90deg)`, opacity: 0 }], { duration: 1100, easing: 'ease-out' });
      const rm = () => s.remove();
      a.finished.then(rm, rm);
      sc.onDispose(rm);
    }
  }
  // 손가락 시범: from 요소에서 to 요소로 손이 움직입니다 (to가 없으면 탭 시범)
  function demoHand(sc, fromEl, toEl) {
    const fx = app.fxLayer;
    if (!fx || !fromEl || !fromEl.isConnected) return Promise.resolve();
    const base = fx.getBoundingClientRect();
    const a = fromEl.getBoundingClientRect();
    const hand = h('div', { class: 'kx-hand', html: KX.art.icons.hand });
    fx.append(hand);
    const remove = () => hand.remove();
    sc.onDispose(remove);
    const x0 = a.left - base.left + a.width / 2, y0 = a.top - base.top + a.height / 2;
    hand.style.left = `${x0}px`; hand.style.top = `${y0}px`;
    const frames = [{ transform: 'translate(0,0) scale(1)', opacity: 0 }, { transform: 'translate(0,0) scale(0.85)', opacity: 1, offset: 0.2 }];
    if (toEl && toEl.isConnected) {
      const b = toEl.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      frames.push({ transform: `translate(${dx}px, ${dy}px) scale(0.85)`, opacity: 1, offset: 0.8 }, { transform: `translate(${dx}px, ${dy}px) scale(1)`, opacity: 0 });
    } else {
      frames.push({ transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0.5 }, { transform: 'translate(0,0) scale(0.85)', opacity: 1, offset: 0.7 }, { transform: 'translate(0,0) scale(1)', opacity: 0 });
    }
    return sc.animate(hand, frames, { duration: 2000, easing: 'ease-in-out' }).then(remove);
  }
  return { bounce, wiggle, flyTo, sparkle, demoHand, dur, level };
};
