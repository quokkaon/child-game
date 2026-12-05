// Intent Engine — 발화 정규화 → 부정/대조 처리 → 사전 기반 점수 매칭 → 슬롯 추출.
// 단순 키워드 포함만으로 실행하지 않도록 부정 표현, '말고' 대조, 문맥 가중치, 모호성 판정을 적용합니다.
KX.createIntent = (dict) => {
  const compile = (s) => new RegExp(s);
  const NEG = compile(dict.negation);
  const YES = compile(dict.yes);
  const NO = compile(dict.no);
  const CMDS = dict.commands.map((c) => ({ ...c, res: c.patterns.map(compile) }));
  const SLOTS = {};
  for (const [k, list] of Object.entries(dict.slots)) SLOTS[k] = list.map(([v, p]) => [v, compile(p)]);

  function normalize(text) {
    const spaced = String(text || '').toLowerCase()
      .replace(/[.,!?~…"'“”‘’()\[\]{}:;·-]/g, ' ')
      .replace(/\s+/g, ' ').trim();
    const compact = spaced.replace(/\s/g, '').replace(/(요|용)$/, '');
    return { spaced, compact };
  }

  // ---------- 수 파싱 ----------
  const NATIVE_FULL = { 하나: 1, 둘: 2, 셋: 3, 넷: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 여덜: 8, 아홉: 9 };
  const NATIVE_ADJ = { 한: 1, 두: 2, 세: 3, 석: 3, 서: 3, 네: 4, 넉: 4, 너: 4 };
  const UNIT = '(개|마리|명|번|대|송이|알|조각|층)';
  function parseNumber(text) {
    const { spaced, compact } = normalize(text);
    const dm = compact.match(/\d+/);
    if (dm) return parseInt(dm[0], 10);
    // 열/스물 + 일의 자리 (열하나, 열두 개, 스물)
    const tens = compact.match(/(열|스물|스무)(하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|한|두|세|네)?/);
    if (tens && (tens.index === 0 || /^(\s|개)/.test(compact.slice(tens.index - 1)))) {
      const t = tens[1] === '열' ? 10 : 20;
      const u = tens[2] ? (NATIVE_FULL[tens[2]] || NATIVE_ADJ[tens[2]] || 0) : 0;
      // '열어'처럼 동사인 경우 제외
      const after = compact.slice(tens.index + tens[0].length);
      if (!/^[어었]/.test(after) || tens[2]) return t + u;
    }
    for (const [w, n] of Object.entries(NATIVE_FULL)) if (new RegExp(`(^|[^가-힣])${w}|${w}(${UNIT.slice(1, -1)}|$)`).test(spaced) || compact === w) return n;
    // 관형형(한/두/세/네)은 단위가 붙거나 단독 발화일 때만 (예: '세 개', '두마리')
    for (const [w, n] of Object.entries(NATIVE_ADJ)) {
      if (new RegExp(`(^|\\s)${w}\\s?${UNIT}`).test(spaced)) return n;
      if (compact === w && w !== '네') return n; // '네'만 단독이면 '예'로 처리
    }
    // 한자어 수: 발화 전체가 수일 때만 (예: '삼', '십이')
    const SINO = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
    const sm = compact.match(/^(이)?(십)?(일|이|삼|사|오|육|칠|팔|구)?(개)?$/);
    if (sm && (sm[2] || sm[3]) && compact !== '이') {
      let n = 0;
      if (sm[2]) n += (sm[1] ? 2 : 1) * 10; else if (sm[1]) n += 2;
      if (sm[3]) n += SINO[sm[3]];
      return n || null;
    }
    return null;
  }

  function slotsOf(compact) {
    const out = {};
    for (const [k, list] of Object.entries(SLOTS)) for (const [v, re] of list) if (re.test(compact)) { out[k] = v; break; }
    return out;
  }

  function scoreAll(compact, ctx) {
    const found = [];
    for (const c of CMDS) {
      let best = 0;
      for (const re of c.res) {
        const m = compact.match(re);
        if (m) best = Math.max(best, c.weight + Math.min(m[0].length, 6) / 30);
      }
      if (!best) continue;
      if (ctx && ctx.gameId && c.game === ctx.gameId) best += 0.05;
      found.push({ cmd: c, score: best });
    }
    found.sort((a, b) => b.score - a.score);
    // 같은 intent 중복 제거
    const seen = new Set();
    return found.filter((f) => (seen.has(f.cmd.intent) ? false : seen.add(f.cmd.intent)));
  }

  /**
   * 발화 하나(또는 STT 후보 여러 개)를 분석합니다.
   * @returns { intent, game, action, slots, number, confidence, negated, yes, no, text, alternatives }
   */
  function parse(input, ctx = {}) {
    const cands = Array.isArray(input) ? input : [{ text: String(input), confidence: 0.9 }];
    let best = null;
    for (const cand of cands.slice(0, 3)) {
      const r = parseOne(cand.text, ctx);
      const sttConf = cand.confidence > 0 ? cand.confidence : 0.6;
      r.confidence = Math.round(Math.min(1, r.matchScore * (0.5 + sttConf / 2)) * 100) / 100;
      if (!best || r.confidence > best.confidence + 0.05) best = r;
    }
    return best;
  }

  function parseOne(text, ctx) {
    const { compact } = normalize(text);
    const base = { text, compact, slots: slotsOf(compact), number: parseNumber(text), matchScore: 0, alternatives: [] };
    if (!compact) return { ...base, intent: 'none' };
    if (YES.test(compact)) base.yes = true;
    if (NO.test(compact)) base.no = true;

    // 'A 말고 B' → B가 진짜 요청, A는 부정
    let positive = compact, negativePart = '';
    const mal = compact.indexOf('말고');
    if (mal >= 0) { negativePart = compact.slice(0, mal); positive = compact.slice(mal + 2); }

    let scored = scoreAll(positive, ctx);
    const stopHit = scored.find((s) => s.cmd.intent === 'stop');
    const hasNeg = NEG.test(positive);
    if (hasNeg && !stopHit) {
      // "숫자놀이 하기 싫어" → 실행하지 않고 negated로 반환
      const top = scored[0];
      return { ...base, intent: 'negated', negated: top ? top.cmd.intent : null, negatedGame: top ? top.cmd.game : null, matchScore: 0.9 };
    }
    if (!scored.length && negativePart) {
      return { ...base, intent: 'negated', negated: (scoreAll(negativePart, ctx)[0] || {}).cmd?.intent || null, matchScore: 0.6 };
    }
    if (!scored.length) {
      if (base.yes) return { ...base, intent: 'yes', matchScore: 0.9 };
      if (base.no) return { ...base, intent: 'no', matchScore: 0.9 };
      if (base.number !== null) return { ...base, intent: 'number', matchScore: 0.9 };
      if (Object.keys(base.slots).length) return { ...base, intent: 'slot', matchScore: 0.8 };
      return { ...base, intent: 'unknown', matchScore: 0 };
    }
    const top = scored[0];
    const second = scored[1];
    const res = {
      ...base,
      intent: top.cmd.intent,
      game: top.cmd.game,
      action: top.cmd.action,
      slots: { ...base.slots, ...(top.cmd.slots || {}) },
      matchScore: Math.min(1, top.score / 1.2),
      alternatives: scored.slice(1, 3).map((s) => s.cmd.intent),
    };
    // 서로 다른 게임으로 가는 후보가 비슷하면 모호함 (짧게 되묻기)
    if (second && top.cmd.game && second.cmd.game && top.cmd.game !== second.cmd.game && top.score - second.score < 0.06) {
      res.ambiguous = [top.cmd, second.cmd].map((c) => ({ intent: c.intent, game: c.game }));
    }
    return res;
  }

  return { parse, normalize, parseNumber, slotsOf };
};
