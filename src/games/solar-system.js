// 태양계 탐험 — 자유 탐색(자동 종료 없음). 행성을 누르거나 이름을 말하면 가까이 가서 특징을 들려줍니다.
// 가스 행성은 '착륙'이 아니라 '가까이 가서 구경'으로 표현합니다.
KX.games.register({
  id: 'solar_system',
  create(ctx) {
    const { h } = KX.util;
    const d = ctx.data, lv = ctx.level;
    const SC = KX.content.science_contents;
    const planets = SC.planets;
    const byId = Object.fromEntries(planets.map((p) => [p.id, p]));
    const root = ctx.root;
    root.classList.add('kx-g-solar', 'kx-space-bg');
    const earthD = byId.earth.diameterKm;
    // 화면 표시 크기: 지름의 제곱근 비율 (보호자 설명에 명시)
    const sizeOf = (p) => (p.id === 'sun' ? 0 : Math.sqrt(p.diameterKm / earthD));

    const focus = h('div', { class: 'kx-ss-focus' });
    const bigPlanet = h('div', { class: 'kx-ss-big' });
    const facts = h('div', { class: 'kx-ss-facts' });
    focus.append(bigPlanet, facts);
    const row = h('div', { class: 'kx-ss-row' });
    const sun = h('div', { class: 'kx-ss-item kx-ss-sun kx-touch', role: 'button', data: { planet: 'sun' }, 'aria-label': '태양', html: KX.art.planet(byId.sun) });
    row.append(sun);
    for (const p of planets.filter((x) => x.id !== 'sun')) {
      const s = sizeOf(p);
      const item = h('div', { class: 'kx-ss-item kx-touch', role: 'button', data: { planet: p.id }, 'aria-label': p.name, style: { '--s': String(s) } },
        h('div', { class: 'kx-ss-orb', html: KX.art.planet(p) }), h('div', { class: 'kx-ss-name' }, p.name));
      row.append(item);
    }
    root.append(focus, row);

    let quizIdx = 0, quizActive = false, sinceQuiz = 0, introDone = false;
    const explorer = KX.createExplorer(ctx, {
      async onVisit(id, n, still) {
        const p = byId[id];
        root.classList.add('kx-focused');
        row.querySelectorAll('.kx-ss-item').forEach((x) => x.classList.toggle('kx-on', x.dataset.planet === id));
        bigPlanet.innerHTML = KX.art.planet(p);
        bigPlanet.dataset.planet = id;
        facts.innerHTML = '';
        ctx.sc.animate(bigPlanet, [{ transform: 'scale(0.3) translateX(-40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: ctx.anim.dur(700), easing: 'cubic-bezier(.3,.8,.4,1)' });
        ctx.audio.play('whoosh');
        const go = p.kind === 'star' ? `${p.name}에 가까이 왔어! 너무 가까이 가면 뜨거워!` : (p.landable ? `${KX.util.josa(p.name, '으로/로')} 가까이 가 보자!` : `${p.name}에 가까이 왔어! ${p.name}에는 내려앉을 땅이 없어서 우주선에서 구경하자!`);
        ctx.setGuide([go, ...p.facts].join(' '));
        await ctx.say(go);
        for (const f of p.facts) {
          if (!still()) return;
          facts.append(h('div', { class: 'kx-fact' }, f));
          await ctx.say(f);
        }
      },
      onVisited() {
        sinceQuiz++;
        if (!quizActive && sinceQuiz >= (lv.quizAfter || 3) && quizIdx < d.quiz.length) runQuiz();
        else ctx.autoListen();
      },
    });

    let choice = null;
    async function runQuiz() {
      quizActive = true; sinceQuiz = 0;
      const q = d.quiz[quizIdx++];
      const overlay = h('div', { class: 'kx-quiz' });
      choice = KX.createChoice(ctx, {
        className: 'kx-choices-planets',
        answer: q.answer,
        praiseLine: q.praise,
        options: KX.util.shuffle(q.options).map((id) => ({ value: id, label: byId[id].name, html: `<div class="kx-ss-orb" style="--s:1">${KX.art.planet(byId[id])}</div><div class="kx-ss-name">${byId[id].name}</div>` })),
      });
      overlay.append(choice.el);
      root.append(overlay);
      ctx.setGuide(q.q);
      const answered = choice.wait();
      await ctx.say(q.q);
      ctx.autoListen();
      await ctx.sc.guard(answered);
      overlay.remove(); choice = null; quizActive = false;
      if (quizIdx >= d.quiz.length) { await ctx.complete({ stay: true }); }
      else { ctx.setGuide(d.overview_prompt); await ctx.say(d.overview_prompt); }
    }

    ctx.sc.listen(row, 'click', (e) => {
      const it = e.target.closest('.kx-ss-item'); if (!it || quizActive) return;
      ctx.audio.play('tap');
      explorer.visit(it.dataset.planet);
    });

    async function start() {
      const intro = ctx.params.arrival ? `${ctx.gameData('rocket_launch').after} ${d.intro}` : d.intro;
      ctx.setGuide(intro);
      if (ctx.params.planet && byId[ctx.params.planet]) { introDone = true; explorer.visit(ctx.params.planet); return; }
      ctx.sc.animate(row, [{ opacity: 0, transform: 'translateX(10%)' }, { opacity: 1, transform: 'none' }], { duration: ctx.anim.dur(900), easing: 'ease-out' });
      await ctx.say(intro);
      introDone = true;
      ctx.autoListen();
    }
    return {
      start,
      onVoice(r) {
        if (quizActive && choice && r.slots.planet === undefined) return false;
        const pid = r.slots.planet;
        if (!pid) return false;
        if (quizActive && choice) { choice.pick(pid); return true; }
        explorer.visit(pid);
        return true;
      },
      hint() { if (choice) choice.hints.now(); else { const first = row.querySelector('.kx-ss-item:not(.kx-on)'); if (first) ctx.anim.demoHand(ctx.sc, first); } },
    };
  },
});
