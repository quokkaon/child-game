/*
 * 식스샵 블록 메이커 런타임 흉내(shim) — 로컬 테스트 전용.
 * 공식 문서에 기술된 동작만 흉내 냅니다: bm.container / bm.context / bm.apply /
 * bm.onContextChange / bm.onDestroy / bm.localStorage / bm.sessionStorage / bm.call / bm.do.
 * 실제 식스샵 동작과 다를 수 있으므로 최종 검증은 식스샵 미리보기에서 해야 합니다.
 */
(async function () {
  const qs = new URLSearchParams(location.search);
  const block = qs.get('block') || 'kids-play-world';
  const [sbm, sbmc] = await Promise.all([
    fetch(`/blocks/${block}.sbm`).then((r) => r.text()),
    fetch(`/blocks/${block}.sbmc`).then((r) => r.json()),
  ]);
  const pick = (tag) => { const m = sbm.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>\\s*(?=<|$)`)); return m ? m[1] : ''; };
  const styleSrc = pick('style');
  const tplSrc = pick('template');
  const scriptSrc = sbm.slice(sbm.lastIndexOf('<script>') + 8, sbm.lastIndexOf('</script>'));

  const property = JSON.parse(JSON.stringify(sbmc.property));
  if (qs.get('props')) Object.assign(property, JSON.parse(qs.get('props')));
  const context = { id: 'harness-block-1', property };

  // 블록 메이커 헬퍼 중 이 블록이 사용하는 것만 등록
  const H = window.Handlebars;
  H.registerHelper('eq', (a, b) => a === b);
  H.registerHelper('defaultTo', (v, d) => (v === null || v === undefined ? d : v));
  const tpl = H.compile(tplSrc);
  const sty = H.compile(styleSrc);

  const host = document.getElementById('block-host');
  const container = document.createElement('div');
  container.className = 'bm-block-container';
  container.dataset.blockId = context.id;
  host.appendChild(container);
  const styleEl = document.createElement('style');
  document.head.appendChild(styleEl);

  const mkStorage = (store, prefix) => ({
    getItem: (k) => { const v = store.getItem(prefix + k); return v === null ? null : JSON.parse(v); },
    setItem: (k, v) => store.setItem(prefix + k, JSON.stringify(v)),
    removeItem: (k) => store.removeItem(prefix + k),
  });

  function render() {
    // 하네스 단순화: 블록 CSS를 컨테이너 선택자로 감싸지 않고 그대로 넣습니다 (블록 CSS는 .kx- 접두사만 사용).
    styleEl.textContent = sty(context);
    container.innerHTML = tpl(context);
  }

  const bm = {
    container, context,
    onContextChange: null, onDestroy: null,
    apply() { render(); if (typeof bm.onContextChange === 'function') bm.onContextChange(); },
    config(key, value) {
      const pathParts = key.replace(/^property:/, '').split('.');
      let o = context.property;
      if (value === undefined) { for (const p of pathParts) o = o?.[p]; return o; }
      for (const p of pathParts.slice(0, -1)) o = o[p] = o[p] || {};
      o[pathParts.at(-1)] = value;
    },
    localStorage: mkStorage(window.localStorage, `bm:${context.id}:`),
    sessionStorage: mkStorage(window.sessionStorage, `bm:${context.id}:`),
    call() { return Promise.reject(new Error('bm.call is not available in the local harness')); },
    do(action, data) { console.info('[bm.do]', action, data); return Promise.resolve(); },
  };

  // 테스트 훅: 에디터에서 설정을 바꾼 상황 / 블록 제거 상황 흉내
  window.__harness = {
    bm,
    setProperty(patch) { Object.assign(context.property, patch); render(); if (typeof bm.onContextChange === 'function') bm.onContextChange(); },
    destroy() { if (typeof bm.onDestroy === 'function') bm.onDestroy(); container.remove(); styleEl.remove(); },
  };

  render();
  new Function('bm', scriptSrc)(bm);
  window.__harnessReady = true;
})().catch((e) => { console.error('[harness]', e); window.__harnessError = String(e); });
