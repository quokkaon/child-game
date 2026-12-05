// 메인 탐험기지 — 하나의 넓은 세계를 좌우로 밀어서 탐험합니다. 건물/행성을 누르면 바로 놀이가 시작됩니다.
KX.createHome = (app) => {
  const { h } = KX.util;
  function mount(sc, scene) {
    scene.classList.add('kx-home');
    const s = app.settings();
    const world = h('div', { class: 'kx-world', role: 'list' });
    const inner = h('div', { class: 'kx-world-inner' });
    // 하늘 장식 (터치 불가 배경 레이어)
    const sky = h('div', { class: 'kx-sky', 'aria-hidden': 'true' });
    for (let i = 0; i < 26; i++) { const st = h('div', { class: 'kx-twinkle', html: KX.art.icons.star('#FFF6C9') }); st.style.left = `${(i * 37) % 100}%`; st.style.top = `${(i * 53) % 45}%`; st.style.animationDelay = `${(i % 7) * 0.6}s`; sky.append(st); }
    inner.append(sky, h('div', { class: 'kx-ground', 'aria-hidden': 'true' }));

    // 떠 있는 토성 → 태양계 탐험 바로가기
    const saturn = KX.content.science_contents.planets.find((p) => p.id === 'saturn');
    if (app.isGameVisible('solar_system')) {
      inner.append(h('div', { class: 'kx-place kx-place-planet kx-touch', role: 'button', data: { game: 'solar_system' }, 'aria-label': '태양계 탐험' }, h('div', { class: 'kx-place-art', html: KX.art.planet(saturn) })));
    }
    for (const area of KX.content.categories.list) {
      if (!app.isAreaVisible(area.id)) continue;
      const ready = KX.games.isReady(area.primary) && app.isGameEnabled(area.primary);
      const el = h('div', { class: `kx-place kx-place-${area.size} kx-touch ${ready ? '' : 'kx-planned'}`, role: 'button', data: { game: area.primary, area: area.id }, 'aria-label': area.title },
        h('div', { class: 'kx-place-art', html: KX.art.places[area.art](s.primary) }),
        ready ? null : h('div', { class: 'kx-cone', html: KX.art.icons.cone }),
        h('div', { class: 'kx-place-label' }, area.title));
      inner.append(el);
    }
    world.append(inner);
    const left = h('div', { class: 'kx-edge kx-edge-l kx-touch', role: 'button', 'aria-label': '왼쪽 보기' }, '‹');
    const right = h('div', { class: 'kx-edge kx-edge-r kx-touch', role: 'button', 'aria-label': '오른쪽 보기' }, '›');
    scene.append(world, left, right);

    const updEdges = () => {
      left.classList.toggle('kx-hide', world.scrollLeft < 8);
      right.classList.toggle('kx-hide', world.scrollLeft + world.clientWidth > world.scrollWidth - 8);
    };
    sc.listen(world, 'scroll', () => { updEdges(); app.activity(); }, { passive: true });
    sc.timeout(updEdges, 50);
    const page = (dir) => { world.scrollBy({ left: dir * world.clientWidth * 0.6, behavior: KX.util.reducedMotion() ? 'auto' : 'smooth' }); app.audio.play('whoosh'); };
    sc.listen(left, 'click', () => page(-1));
    sc.listen(right, 'click', () => page(1));
    sc.listen(inner, 'click', (e) => {
      const p = e.target.closest('.kx-place'); if (!p) return;
      app.audio.play('tap');
      app.anim.bounce(sc, p, 1.06);
      app.requestGame(p.dataset.game, {}, { via: 'touch' });
    });
    // 이전에 보던 위치 유지
    if (app.homeScroll) sc.timeout(() => { world.scrollLeft = app.homeScroll; updEdges(); }, 0);
    sc.onDispose(() => { app.homeScroll = world.scrollLeft; });
    return { world };
  }
  return { mount };
};
