// 장보기 — "사과 세 개를 바구니에 담아 줄래?" 터치/드래그로 담을 때마다 수를 세고, 다 담으면 칭찬 후 다음 주문 자동 시작
KX.games.register({
  id: 'shopping',
  create(ctx) {
    const { h, rand, shuffle, fmt, josa, countWord, pick } = KX.util;
    const d = ctx.data;
    const fruitName = Object.fromEntries(d.fruits.map((f) => [f.id, f.name]));
    const root = ctx.root;
    root.classList.add('kx-g-shop');
    const shelf = h('div', { class: 'kx-sh-shelf' });
    const basket = h('div', { class: 'kx-sh-basket', data: { drop: '' }, 'aria-label': '바구니' }, h('div', { class: 'kx-sh-basket-art', html: KX.art.items.basket() }), h('div', { class: 'kx-sh-in' }));
    const order = h('div', { class: 'kx-sh-order', 'aria-label': '주문서' });
    const side = h('div', { class: 'kx-sh-side' }, order, basket);
    root.append(shelf, side);
    const inBasket = basket.querySelector('.kx-sh-in');

    let want = null;  // { apple: 3, ... }
    let got = {};
    let resolveOrder = null;
    let busyLine = false;

    const fruitEl = (f) => h('div', { class: 'kx-sh-fruit kx-touch', role: 'button', 'aria-label': f.name, data: { drag: '', fruit: f.id }, html: KX.art.items[f.id]() });
    function stock() {
      shelf.innerHTML = '';
      for (const f of d.fruits) {
        const bin = h('div', { class: 'kx-sh-bin', data: { fruit: f.id } });
        for (let i = 0; i < 3; i++) bin.append(fruitEl(f));
        shelf.append(bin);
      }
    }
    // 진열대는 비지 않습니다: 하나를 가져가면 같은 칸에 새 과일이 채워집니다.
    function restock(fid) {
      const bin = shelf.querySelector(`.kx-sh-bin[data-fruit="${fid}"]`);
      const f = d.fruits.find((x) => x.id === fid);
      if (!bin || !f) return;
      const el = fruitEl(f);
      bin.append(el);
      ctx.sc.animate(el, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: ctx.anim.dur(300), easing: 'ease-out' });
    }
    function renderOrder() {
      order.innerHTML = '';
      for (const [fid, n] of Object.entries(want)) {
        const line = h('div', { class: 'kx-sh-oline', data: { fruit: fid, n: String(n) } });
        for (let i = 0; i < n; i++) line.append(h('div', { class: `kx-sh-oicon ${i < (got[fid] || 0) ? 'kx-on' : ''}`, html: KX.art.items[fid]() }));
        order.append(line);
      }
    }
    const remaining = (fid) => (want[fid] || 0) - (got[fid] || 0);
    const dd = KX.createDragDrop(ctx, {
      root,
      targets: () => [basket],
      accepts: (el) => !!want && remaining(el.dataset.fruit) > 0,
      bestTarget: (el) => (want && remaining(el.dataset.fruit) > 0 ? basket : null),
      snapTo: () => inBasket,
      onTapNoTarget: (el) => gentle(el.dataset.fruit),
      onWrong: (el) => gentle(el.dataset.fruit),
      onDrop: async (el) => {
        const fid = el.dataset.fruit;
        got[fid] = (got[fid] || 0) + 1;
        el.classList.add('kx-used');
        el.style.transform = '';
        inBasket.append(el); // 바구니로 옮김 (같은 요소 재사용)
        el.removeAttribute('data-drag');
        restock(fid);
        renderOrder();
        hints.reset();
        const total = Object.values(want).reduce((a, b) => a + b, 0);
        const sum = Object.values(got).reduce((a, b) => a + b, 0);
        const finished = sum >= total;
        if (finished) dd.locked = true;
        ctx.audio.play('count');
        await ctx.say(KX.util.nativeNum(got[fid]));
        if (finished) { const r = resolveOrder; resolveOrder = null; r && r(); }
        else if (remaining(fid) === 0 && Object.keys(want).length > 1) {
          const next = Object.keys(want).find((k) => remaining(k) > 0);
          await ctx.say(fmt(d.enough, { name: fruitName[fid], next: fruitName[next] }).replace(`${fruitName[fid]}는`, josa(fruitName[fid], '은/는')));
        }
      },
    });
    async function gentle(fid) {
      if (busyLine || !want) return;
      busyLine = true;
      hints.miss();
      const next = Object.keys(want).find((k) => remaining(k) > 0);
      if (want[fid]) await ctx.say(fmt(d.enough, { name: fruitName[fid], next: fruitName[next] }).replace(`${fruitName[fid]}는`, josa(fruitName[fid], '은/는')));
      else await ctx.say(fmt(d.wrong, { got: fruitName[fid], want: fruitName[next] }).replace(`${fruitName[fid]}야`, josa(fruitName[fid], '이야/야')).replace(`${fruitName[next]}를`, josa(fruitName[next], '을/를')));
      busyLine = false;
    }
    const hints = KX.createHints(ctx, {
      highlight: () => { const fid = want && Object.keys(want).find((k) => remaining(k) > 0); shelf.querySelectorAll(`[data-fruit="${fid}"] .kx-sh-fruit`).forEach((x) => x.classList.add('kx-glow')); },
      clear: () => shelf.querySelectorAll('.kx-glow').forEach((x) => x.classList.remove('kx-glow')),
      hint: () => ctx.say(ctx.guide()),
      demo: () => { const fid = want && Object.keys(want).find((k) => remaining(k) > 0); const x = shelf.querySelector(`.kx-sh-fruit[data-fruit="${fid}"]:not(.kx-used)`); if (x) ctx.anim.demoHand(ctx.sc, x, basket); },
    });

    function makeOrder(prevKey) {
      const lv = ctx.level;
      const kinds = shuffle(d.fruits.map((f) => f.id)).slice(0, lv.kinds || 1);
      const o = {};
      for (const k of kinds) o[k] = rand(1, lv.maxCount || 3);
      const key = JSON.stringify(o);
      return key === prevKey ? makeOrder(prevKey) : o;
    }
    function orderSentence(o) {
      const parts = Object.entries(o).map(([fid, n]) => `${fruitName[fid]} ${countWord(n)}`);
      const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')}${parts.length > 1 ? '랑 ' : ''}${parts.at(-1)}` : parts[0];
      return fmt(d.order, { list: josa(list, '을/를') });
    }
    async function runOrder(prevKey) {
      want = makeOrder(prevKey); got = {};
      inBasket.innerHTML = '';
      stock(); renderOrder();
      dd.locked = false;
      const sentence = orderSentence(want);
      ctx.setGuide(sentence);
      const done = new Promise((r) => { resolveOrder = r; });
      await ctx.say(sentence);
      hints.reset();
      ctx.autoListen();
      await ctx.sc.guard(done);
      hints.pause();
      await ctx.praise(basket, pick(d.order_done));
      return JSON.stringify(want);
    }
    async function start() {
      ctx.setGuide(d.intro);
      stock();
      await ctx.say(d.intro);
      let prev = '';
      const n = ctx.level.orders || 4;
      for (let i = 0; i < n; i++) {
        if (i > 0) await ctx.say(d.next_order);
        prev = await runOrder(prev);
      }
      want = null;
      await ctx.complete();
    }
    return {
      start,
      onVoice(r) {
        const fid = r.slots.fruit;
        if (!fid || !want) return false;
        const el = shelf.querySelector(`.kx-sh-fruit[data-fruit="${fid}"]:not(.kx-used)`);
        if (el) dd.send(el);
        return true;
      },
      hint() { hints.now(); },
    };
  },
});
