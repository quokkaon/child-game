// Storage Manager — 기기 내부 저장소(bm.localStorage)만 사용합니다.
// 음성 원본, 대화 내용, 실명, 생년월일 등은 저장하지 않습니다.
KX.createStorage = (bm) => {
  const KEY_SETTINGS = 'kx.parentSettings.v1';
  const KEY_LOG = 'kx.activity.v1';
  const KEY_PLAY = 'kx.playtime.v1';
  // bm.localStorage가 없는 환경(구형 미리보기 등)을 위한 메모리 대체
  const mem = new Map();
  const ls = bm && bm.localStorage ? bm.localStorage : { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const safeGet = (k, d) => { try { const v = ls.getItem(k); return v === null || v === undefined ? d : v; } catch (e) { return d; } };
  const safeSet = (k, v) => { try { ls.setItem(k, v); return true; } catch (e) { console.warn('[KX] storage write failed', e); return false; } };

  return {
    getParentSettings: () => safeGet(KEY_SETTINGS, {}),
    setParentSettings: (s) => safeSet(KEY_SETTINGS, s),

    // 활동 기록: 날짜별 게임 완료 횟수만 (발달 평가 아님)
    logActivity(gameId, kind) {
      const log = safeGet(KEY_LOG, { days: {} });
      const day = KX.util.today();
      const d = (log.days[day] = log.days[day] || {});
      const g = (d[gameId] = d[gameId] || { played: 0, done: 0 });
      if (kind === 'play') g.played++; else if (kind === 'done') g.done++;
      // 최근 30일만 보관
      const keys = Object.keys(log.days).sort();
      while (keys.length > 30) delete log.days[keys.shift()];
      safeSet(KEY_LOG, log);
    },
    getActivity: () => safeGet(KEY_LOG, { days: {} }),

    // 하루 놀이 시간 (초 단위)
    addPlaySeconds(sec) {
      const p = safeGet(KEY_PLAY, {});
      const day = KX.util.today();
      const next = { [day]: (p[day] || 0) + sec };
      safeSet(KEY_PLAY, next);
      return next[day];
    },
    getPlaySeconds: () => safeGet(KEY_PLAY, {})[KX.util.today()] || 0,
    resetPlaySecondsToday() { safeSet(KEY_PLAY, {}); },

    resetRecords() { ls.removeItem(KEY_LOG); ls.removeItem(KEY_PLAY); },
  };
};
