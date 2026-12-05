// Dialogue Engine — 상황 키에 맞는 대사를 고르고 변수(캐릭터 이름 등)를 채웁니다.
// 게임별 대사는 games.json의 각 게임 데이터에 있고, 공통 대사는 dialogues.json에 있습니다.
KX.createDialogue = (getCharacter) => {
  const lines = KX.content.dialogues;
  const recent = new Map(); // 같은 대사가 연달아 나오지 않도록
  function choose(arr, key) {
    if (!Array.isArray(arr)) return arr;
    if (arr.length === 1) return arr[0];
    const last = recent.get(key);
    const pool = arr.filter((x) => x !== last);
    const v = pool[Math.floor(Math.random() * pool.length)];
    recent.set(key, v);
    return v;
  }
  function line(keyOrText, vars = {}) {
    const ch = getCharacter();
    const raw = Object.prototype.hasOwnProperty.call(lines, keyOrText) ? choose(lines[keyOrText], keyOrText) : keyOrText;
    const v = { name: ch.name, ...vars };
    let out = KX.util.fmt(Array.isArray(raw) ? choose(raw, String(raw)) : raw, v);
    // '${name}이야' 처럼 받침에 따라 조사 보정 (이야/야)
    out = out.replace(new RegExp(`${ch.name}이야`, 'g'), KX.util.josa(ch.name, '이야/야'));
    return out;
  }
  return { line, choose };
};
