// Counting Engine — 물건을 하나씩 셀 때마다 수를 말하고, 같은 물건은 두 번 세지 않습니다.
KX.createCounter = (ctx, cfg) => {
  const counted = new Set();
  let busy = Promise.resolve();
  return {
    // 반환: 이번 탭으로 센 수 (중복이면 0)
    count(key, el) {
      if (counted.has(key) || counted.size >= cfg.target) return 0;
      counted.add(key);
      const n = counted.size;
      ctx.audio.play('count');
      if (el) { el.classList.add('kx-counted'); el.dataset.n = n; }
      const word = cfg.say ? cfg.say(n) : KX.util.nativeNum(n);
      busy = busy.then(() => ctx.say(word, { rate: 1.05 }));
      if (n === cfg.target && cfg.onComplete) busy = busy.then(() => cfg.onComplete());
      return n;
    },
    get n() { return counted.size; },
    get done() { return counted.size >= cfg.target; },
    settled: () => busy,
  };
};
