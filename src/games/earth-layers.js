// 지구 내부 탐험 — 지구를 눌러 단면 보기 → 층을 눌러 이름/설명 듣기 → 모두 보면 짧은 문제 → 자동 마무리
KX.games.register({
  id: 'earth_layers',
  create(ctx) {
    const { h } = KX.util;
    const d = ctx.data, lv = ctx.level;
    const layers = KX.content.science_contents.earth_layers;
    const byId = Object.fromEntries(layers.map((l) => [l.id, l]));
    const root = ctx.root;
    root.classList.add('kx-g-earth');
    const work = h('div', { class: 'kx-work' });
    const globe = h('div', { class: 'kx-el-globe kx-touch kx-glow', role: 'button', 'aria-label': '지구', html: KX.art.earthWhole() });
    const cut = h('div', { class: 'kx-el-cut', html: KX.art.earthCut(layers) });
    const tag = h('div', { class: 'kx-el-tag' });
    const dots = h('div', { class: 'kx-el-dots' }, ...layers.map((l) => h('div', { class: 'kx-el-dot', data: { layer: l.id }, style: { background: l.color } })));
    work.append(globe, cut, tag, dots);
    root.append(work);

    let opened = false, mode = 'explore', answer = null, answerResolve = null, busy = false;
    const visited = new Set();
    const hints = KX.createHints(ctx, {
      highlight: () => (opened ? cut.classList.add('kx-glow') : globe.classList.add('kx-glow')),
      clear: () => cut.classList.remove('kx-glow'),
      hint: () => { if (answer) { cut.querySelector(`[data-layer="${answer}"]`)?.classList.add('kx-glow-strong'); } },
      demo: () => { const target = answer ? cut.querySelector(`[data-layer="${answer}"] circle`) : (opened ? cut.querySelector(`[data-layer="${layers.find((l) => !visited.has(l.id))?.id || 'crust'}"] circle`) : globe); if (target) ctx.anim.demoHand(ctx.sc, target); },
    });

    async function open() {
      if (opened) return;
      opened = true; globe.classList.remove('kx-glow');
      ctx.audio.play('whoosh');
      await ctx.sc.animate(globe, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.15) rotate(20deg)', opacity: 0 }], { duration: ctx.anim.dur(600), fill: 'forwards' });
      globe.style.display = 'none';
      work.classList.add('kx-opened');
      ctx.setGuide(d.open);
      await ctx.say(d.open);
      hints.reset();
      ctx.autoListen();
    }
    function mark(id) {
      cut.querySelectorAll('.kx-layer').forEach((g) => g.classList.toggle('kx-dim', g.dataset.layer !== id));
      tag.textContent = byId[id].name; tag.style.setProperty('--c', byId[id].color); tag.classList.add('kx-show');
    }
    async function explain(id) {
      if (busy) return; busy = true;
      hints.activity();
      visited.add(id);
      dots.querySelector(`[data-layer="${id}"]`).classList.add('kx-on');
      mark(id);
      ctx.audio.play('pop');
      const l = byId[id];
      ctx.setGuide(`${l.name}! ${l.facts.join(' ')}`);
      await ctx.say(`${l.name}!`);
      for (const f of l.facts) await ctx.say(f);
      busy = false;
      if (mode === 'explore' && visited.size === layers.length) quiz();
    }
    async function quiz() {
      mode = 'quiz';
      hints.pause();
      await ctx.say(d.all_seen);
      for (const q of d.quiz.slice(0, lv.quiz || 2)) {
        answer = q.answer; work.dataset.answer = q.answer; // 자동 테스트용
        cut.querySelectorAll('.kx-layer').forEach((g) => g.classList.remove('kx-dim'));
        tag.classList.remove('kx-show');
        const got = new Promise((r) => { answerResolve = r; });
        ctx.setGuide(q.q);
        await ctx.say(q.q);
        hints.reset();
        ctx.autoListen();
        await ctx.sc.guard(got);
        hints.pause();
        mark(answer);
        await ctx.praise(tag, q.praise);
        answer = null;
      }
      await ctx.complete();
    }
    async function choose(id) {
      ctx.activity();
      if (!opened) return;
      if (mode === 'explore') return explain(id);
      if (!answer || busy) return;
      if (id === answer) { const r = answerResolve; answerResolve = null; r && r(); return; }
      busy = true;
      ctx.audio.play('soft');
      hints.miss();
      mark(id);
      await ctx.say(`이건 ${byId[id].name}야. ${ctx.line('try_again_soft')}`);
      busy = false;
    }
    ctx.sc.listen(globe, 'click', () => { ctx.audio.play('tap'); ctx.activity(); open(); });
    ctx.sc.listen(cut, 'click', (e) => { const g = e.target.closest('.kx-layer'); if (g) choose(g.dataset.layer); });

    async function start() {
      ctx.setGuide(d.intro);
      await ctx.say(d.intro);
      hints.reset();
      ctx.autoListen();
    }
    return {
      start,
      onVoice(r) {
        if (!opened && /(잘라|열어|보여|궁금|속)/.test(r.compact)) { open(); return true; }
        if (r.slots.layer) { if (!opened) open(); else choose(r.slots.layer); return true; }
        return false;
      },
      hint() { hints.now(); },
    };
  },
});
