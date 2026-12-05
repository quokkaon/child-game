// Character Engine — 캐릭터 외형/표정/행동. 게임 로직은 이 API(setState/react/talk)만 사용하므로
// 캐릭터를 바꿔도 게임·음성·대화 코드는 수정할 필요가 없습니다.
KX.createCharacter = (app) => {
  const { h } = KX.util;
  const STATES = ['default', 'greet', 'talk', 'listen', 'think', 'happy', 'cheer', 'praise', 'rest'];
  const RENDERERS = { robot: KX.art.robot, alien: KX.art.alien };
  let def = null;
  let state = 'default';
  let reactTimer = 0;
  const el = h('div', { class: 'kx-char', data: { state: 'default' }, role: 'img' });
  const figure = h('div', { class: 'kx-char-figure' });
  const bubble = h('div', { class: 'kx-bubble', 'aria-live': 'polite' });
  el.append(figure);

  // 우선순위: 블록 설정 이미지(상태별) → 캐릭터 데이터의 images → default 이미지 → 내장 SVG
  function imageFor(st) {
    const imgs = def.images || {};
    return imgs[st] || (st === 'talk' || st === 'greet' ? imgs.default : null) || imgs.default || null;
  }
  function render() {
    figure.innerHTML = '';
    const url = imageFor(state);
    if (url) {
      const img = h('img', { src: url, alt: '', draggable: 'false', class: 'kx-char-img' });
      img.onerror = () => { img.remove(); figure.innerHTML = (RENDERERS[def.renderer] || KX.art.robot)(def.theme || {}); };
      figure.append(img);
    } else {
      figure.innerHTML = (RENDERERS[def.renderer] || KX.art.robot)(def.theme || {});
    }
    el.setAttribute('aria-label', def.name);
  }
  function setCharacter(d) { def = d; render(); }
  function setState(st) {
    if (!STATES.includes(st)) st = 'default';
    const prevUrl = def && imageFor(state);
    state = st; el.dataset.state = st;
    // 상태별 이미지가 다르면 이미지만 교체
    if (def && imageFor(st) !== prevUrl) render();
  }
  // 짧은 반응(웃기/박수/응원) 후 기본 상태로 복귀
  function react(st, ms = 1400) {
    clearTimeout(reactTimer);
    setState(st);
    reactTimer = setTimeout(() => setState(app.speech.isSpeaking ? 'talk' : 'default'), ms);
  }
  function showBubble(text) { bubble.textContent = text; bubble.classList.add('kx-show'); }
  function hideBubble() { bubble.classList.remove('kx-show'); }
  return {
    el, bubble, setCharacter, setState, react, showBubble, hideBubble,
    get state() { return state; }, get def() { return def; },
    destroy() { clearTimeout(reactTimer); },
  };
};
