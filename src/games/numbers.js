// 숫자 놀이 — 하나씩 눌러 세기(중복 방지) → "모두 몇 개야?" → 숫자 터치 또는 음성 → 자동으로 다음 문제
KX.games.register({
  id: 'numbers',
  create(ctx) {
    const { h, rand, pick, shuffle, fmt, josa } = KX.util;
    const d = ctx.data;
    const root = ctx.root;
    root.classList.add('kx-g-numbers');
    const field = h('div', { class: 'kx-nm-field' });
    const answerBox = h('div', { class: 'kx-nm-answer' });
    root.append(field, answerBox);
    let current = null; // { n, counter, choice, theme }
    let lastN = 0;

    function layout(n) {
      // 겹치지 않는 격자 배치 + 약간의 흔들림
      const cols = n <= 4 ? n : n <= 6 ? 3 : n <= 10 ? 5 : n <= 15 ? 5 : 5;
      const rows = Math.ceil(n / cols);
      field.style.setProperty('--cols', cols);
      field.style.setProperty('--rows', rows);
    }
    async function round() {
      const lv = ctx.level;
      let n; do { n = rand(lv.min, lv.max); } while (n === lastN && lv.max > lv.min);
      lastN = n;
      const theme = pick(d.themes);
      field.innerHTML = ''; answerBox.innerHTML = '';
      field.dataset.round = String((Number(field.dataset.round) || 0) + 1);
      layout(n);
      const items = [];
      for (let i = 0; i < n; i++) {
        const it = h('div', { class: 'kx-nm-item kx-touch', role: 'button', data: { key: String(i) }, 'aria-label': theme.name, html: KX.art.items[theme.item] ? KX.art.items[theme.item]() : KX.art.icons.star() });
        it.style.setProperty('--jx', `${rand(-12, 12)}%`); it.style.setProperty('--jy', `${rand(-12, 12)}%`);
        field.append(it); items.push(it);
        ctx.sc.animate(it, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: ctx.anim.dur(300), delay: i * 40, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
      }
      let solved = null;
      const solvedP = new Promise((r) => { solved = r; });
      let asked = false;
      const ask = async () => {
        if (asked) return; asked = true;
        const opts = new Set([n]);
        const cand = shuffle([n - 2, n - 1, n + 1, n + 2].filter((x) => x >= 1 && x <= Math.max(lv.max, 5)));
        while (opts.size < 3 && cand.length) opts.add(cand.shift());
        const choice = KX.createChoice(ctx, {
          className: 'kx-choices-numbers', answer: n,
          praiseLine: fmt(d.praise, { name: theme.name, count: KX.util.countWord(n, theme.unit) }),
          retryLine: d.retry,
          options: shuffle([...opts]).map((v) => ({ value: v, text: String(v), label: `${v}` })),
        });
        current.choice = choice;
        answerBox.append(choice.el);
        const w = choice.wait();
        ctx.setGuide(d.ask);
        await ctx.say(d.ask);
        ctx.autoListen();
        await ctx.sc.guard(w);
        solved();
      };
      const counter = KX.createCounter(ctx, { target: n, onComplete: ask });
      current = { n, counter, theme, items, ask, choice: null, solved: () => solved() };
      const hints = KX.createHints(ctx, {
        highlight: () => items.filter((x) => !x.classList.contains('kx-counted')).forEach((x) => x.classList.add('kx-glow')),
        clear: () => items.forEach((x) => x.classList.remove('kx-glow')),
        demo: () => { const x = items.find((y) => !y.classList.contains('kx-counted')); if (x) ctx.anim.demoHand(ctx.sc, x); },
      });
      current.hints = hints;
      const prompt = fmt(d.count_prompt, { name: theme.name }).replace(`${theme.name}을`, josa(theme.name, '을/를'));
      ctx.setGuide(prompt);
      await ctx.say(prompt);
      hints.reset();
      await ctx.sc.guard(solvedP);
      hints.pause();
    }
    ctx.sc.listen(field, 'click', (e) => {
      const it = e.target.closest('.kx-nm-item');
      if (!it || !current) return;
      ctx.activity(); current.hints && current.hints.activity();
      if (current.counter.count(it.dataset.key, it)) ctx.anim.bounce(ctx.sc, it, 1.2);
    });
    // 쉬운 단계로 바꾸면 다음 문제부터 반영
    async function start() {
      ctx.setGuide(d.intro);
      await ctx.say(d.intro);
      const rounds = ctx.level.rounds || 5;
      for (let i = 0; i < rounds; i++) await round();
      await ctx.complete();
    }
    return {
      start,
      onVoice(r) {
        if (!current || r.number === null || r.number === undefined) return false;
        if (current.choice) { current.choice.pick(r.number); return true; }
        // 세기 전에 바로 답을 말해도 맞으면 인정
        if (r.number === current.n) { current.ask().then(() => {}); setTimeout(() => current && current.choice && current.choice.pick(r.number), 50); return true; }
        ctx.say(d.recount);
        return true;
      },
      hint() { if (current?.choice) current.choice.hints.now(); else current?.hints?.now(); },
    };
  },
});
