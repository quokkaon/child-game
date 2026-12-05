// Util — DOM helper, 이벤트 버스, 한국어 조사/수사 등 공용 함수
KX.util = (() => {
  // h('div', { class: 'a', onClick: fn, style: {...}, data: {...} }, children)
  function h(tag, attrs, ...children) {
    const ns = attrs && attrs.ns;
    const el = ns ? document.createElementNS(ns, tag) : document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false || k === 'ns') continue;
        if (k === 'class') el.setAttribute('class', v);
        else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
        else if (k === 'data') for (const [dk, dv] of Object.entries(v)) el.dataset[dk] = dv;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function emitter() {
    const map = new Map();
    return {
      on(ev, fn) { if (!map.has(ev)) map.set(ev, new Set()); map.get(ev).add(fn); return () => map.get(ev)?.delete(fn); },
      emit(ev, ...args) { for (const fn of [...(map.get(ev) || [])]) { try { fn(...args); } catch (e) { console.error('[KX]', ev, e); } } },
      clear() { map.clear(); },
    };
  }

  // 받침 유무에 따른 조사 선택: josa('사과', '을/를') -> '사과를'
  function josa(word, pair) {
    const [a, b] = pair.split('/');
    const ch = String(word).trim().slice(-1);
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return word + ((code - 0xac00) % 28 ? a : b);
    if (/[0-9]/.test(ch)) return word + ('013678'.includes(ch) ? a : b);
    return word + b;
  }

  // 고유어 수사 (수량 읽기): 1 -> '하나', 관형형 1 -> '한'
  const NATIVE = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
  const NATIVE_ADJ = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
  function nativeNum(n, adj) {
    if (n === 20) return adj ? '스무' : '스물';
    if (n > 10 && n < 20) return '열' + (adj ? NATIVE_ADJ : NATIVE)[n - 10];
    return (adj ? NATIVE_ADJ : NATIVE)[n] || String(n);
  }
  const countWord = (n, unit = '개') => `${nativeNum(n, true)} ${unit}`;

  const fmt = (str, vars) => String(str).replace(/\$\{(\w+)\}/g, (_, k) => (vars && vars[k] !== undefined ? vars[k] : ''));

  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  return { h, clamp, rand, pick, shuffle, emitter, josa, nativeNum, countWord, fmt, reducedMotion, today };
})();
