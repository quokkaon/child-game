// Content Manager / Game Registry — games.json(콘텐츠 데이터)과 게임 코드 모듈을 합칩니다.
// 새 게임 추가: ① games.json에 항목 추가 ② KX.games.register({ id, create }) 모듈 작성 ③ tools/build.mjs MODULES에 등록
KX.games = (() => {
  const modules = new Map();
  const meta = new Map(KX.content.games.list.map((g) => [g.id, g]));
  return {
    register(mod) { modules.set(mod.id, mod); },
    meta: (id) => meta.get(id) || null,
    module: (id) => modules.get(id) || null,
    // 실제로 실행 가능한지: 데이터 status=ready && 코드 모듈 존재
    isReady: (id) => !!(meta.get(id) && meta.get(id).status === 'ready' && modules.has(id)),
    all: () => [...meta.values()],
  };
})();
