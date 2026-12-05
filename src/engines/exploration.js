// Exploration Engine — 자유 탐색: 대상을 누르면 확대/설명. 정답이 없으므로 자동 종료하지 않습니다.
KX.createExplorer = (ctx, cfg) => {
  const visited = new Set();
  let busy = false, current = null, token = 0;
  async function visit(id) {
    if (busy && current === id) return;
    const my = ++token;
    busy = true; current = id; visited.add(id);
    ctx.activity();
    try { await cfg.onVisit(id, visited.size, () => my === token); } finally { if (my === token) busy = false; }
    if (my === token && cfg.onVisited) cfg.onVisited(id, visited.size);
  }
  return { visit, visited, get current() { return current; } };
};
