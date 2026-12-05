// 로봇 조립하기 — Assembly + DragDrop + Counting. 다음 버튼 없이 단계가 자동으로 이어집니다.
KX.games.register({
  id: 'robot_build',
  create(ctx) {
    const { h, pick } = KX.util;
    const d = ctx.data;
    const COLOR_NAMES = { red: ['#FF6B6B', '빨간'], orange: ['#FF9F1C', '주황'], yellow: ['#FFD166', '노란'], green: ['#38B000', '초록'], blue: ['#4F7CFF', '파란'], purple: ['#B57BFF', '보라'], pink: ['#FF8FAB', '분홍'] };
    let color = pick(d.colors);
    const PART_ART = { arm: () => KX.art.parts.arm(color), leg: () => KX.art.parts.leg(color), head: () => KX.art.parts.head(color), battery: () => KX.art.parts.battery(), wheel: () => KX.art.parts.wheel() };

    const root = ctx.root;
    root.classList.add('kx-g-robot');
    const work = h('div', { class: 'kx-work' });
    const robot = h('div', { class: 'kx-rb-robot' });
    const body = h('div', { class: 'kx-rb-body', html: KX.art.parts.body(color) });
    const slot = (type, cls) => h('div', { class: `kx-slot kx-rb-slot ${cls}`, data: { drop: '', type }, 'aria-label': d.labels[type] }, h('div', { class: 'kx-ghost', html: PART_ART[type]() }), h('div', { class: 'kx-fill' }));
    const slots = {
      arm: [slot('arm', 'kx-rb-arm-l'), slot('arm', 'kx-rb-arm-r')],
      leg: [slot('leg', 'kx-rb-leg-l'), slot('leg', 'kx-rb-leg-r')],
      head: [slot('head', 'kx-rb-head')],
      battery: [slot('battery', 'kx-rb-batt')],
    };
    robot.append(...slots.leg, body, ...slots.arm, ...slots.head, ...slots.battery);
    const paints = h('div', { class: 'kx-paints' }, ...['red', 'yellow', 'green', 'blue', 'purple'].map((c) => h('div', { class: 'kx-paint kx-touch', role: 'button', 'aria-label': COLOR_NAMES[c][1], data: { color: c }, style: { background: COLOR_NAMES[c][0] } })));
    work.append(paints, robot);
    const tray = h('div', { class: 'kx-tray' });
    root.append(work, tray);

    function repaint(c) {
      color = c;
      body.innerHTML = KX.art.parts.body(c);
      for (const [type, list] of Object.entries(slots)) for (const s of list) {
        s.querySelector('.kx-ghost').innerHTML = PART_ART[type]();
        if (s.classList.contains('kx-filled')) s.querySelector('.kx-fill').innerHTML = PART_ART[type]();
      }
      tray.querySelectorAll('[data-drag]').forEach((p) => { p.innerHTML = PART_ART[p.dataset.type](); });
    }
    // 색 바꾸기는 언제든 가능한 자유 놀이 요소 (진행에 영향 없음)
    ctx.sc.listen(paints, 'click', (e) => {
      const p = e.target.closest('.kx-paint'); if (!p) return;
      ctx.audio.play('pop'); ctx.activity();
      repaint(COLOR_NAMES[p.dataset.color][0]);
      ctx.anim.bounce(ctx.sc, robot, 1.05);
    });

    const lv = ctx.level;
    const distractorPool = ['wheel', 'battery', 'arm', 'leg'];
    const steps = d.steps.map((s) => ({
      ...s,
      countLine: (n) => s.count_lines[n - 1] || KX.util.countWord(n),
      doneLine: s.done,
      distractors: distractorPool.filter((t) => t !== s.type).slice(0, lv.distractors || 0),
    }));
    const asm = KX.createAssembly(ctx, {
      root, tray, slots, steps, labels: d.labels,
      wrongLine: d.wrong,
      makePart: (t) => PART_ART[t](),
      onAttach: (type, s) => { s.querySelector('.kx-fill').innerHTML = PART_ART[type](); },
    });

    async function start() {
      ctx.setGuide(d.intro);
      ctx.sc.animate(robot, [{ transform: 'translateY(-40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: ctx.anim.dur(600), easing: 'ease-out' });
      await ctx.say(d.intro);
      await asm.run();
      // 완성: 로봇이 작동하며 움직임
      robot.classList.add('kx-alive');
      ctx.audio.play('sparkle');
      ctx.anim.sparkle(ctx.sc, robot);
      ctx.react('cheer', 2500);
      for (const l of d.finale) await ctx.say(l);
      await ctx.complete();
    }
    return {
      start,
      onVoice(r) {
        if (r.slots.color && COLOR_NAMES[r.slots.color]) { repaint(COLOR_NAMES[r.slots.color][0]); ctx.say(KX.util.fmt(d.paint_line, { color: COLOR_NAMES[r.slots.color][1] })); return true; }
        const words = { 팔: 'arm', 다리: 'leg', 머리: 'head', 배터리: 'battery', 건전지: 'battery' };
        for (const [w, t] of Object.entries(words)) if (r.compact.includes(w) && asm.sendType(t)) return true;
        return false;
      },
      hint() { asm.hints.now(); },
    };
  },
});
