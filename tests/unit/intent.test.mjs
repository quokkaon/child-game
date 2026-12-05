import test from 'node:test';
import assert from 'node:assert/strict';
import { loadKX } from './load.mjs';
const KX = loadKX(['core/util.js', 'core/intent.js']);
const I = KX.createIntent(KX.content.voice_commands);
const p = (t, ctx) => I.parse(t, ctx);

test('게임 실행 명령 (명세의 예시 전체)', () => {
  const cases = {
    '숫자놀이 할래': ['math', 'numbers'], '숫자 세고 싶어': ['math', 'numbers'], '숫자 공부할래': ['math', 'numbers'],
    '장보기 할래': ['shopping', 'shopping'], '마트 가자': ['shopping', 'shopping'], '사과 사고 싶어': ['shopping', 'shopping'],
    '로봇 만들고 싶어': ['robot_build', 'robot_build'], '로봇 고쳐줘': ['robot_repair', 'robot_repair'],
    '우주 가고 싶어': ['space_explore', 'solar_system'], '로켓 타고 싶어': ['rocket_launch', 'rocket_launch'],
    '토성 보고 싶어': ['planet_saturn', 'solar_system'], '지구 속이 궁금해': ['earth_layers', 'earth_layers'],
    '화산 보고 싶어': ['volcano', 'volcano'], '그림 그리고 싶어': ['drawing', 'drawing'], '색칠할래': ['coloring', 'coloring'],
    '피아노 칠래': ['piano', 'piano'],
  };
  for (const [t, [intent, game]] of Object.entries(cases)) {
    const r = p(t);
    assert.equal(r.intent, intent, t); assert.equal(r.game, game, t);
  }
});

test('앱 공통 동작', () => {
  const cases = { '도와줘': 'show_hint', '어려워': 'easier', '또 할래': 'replay', '다른 거 할래': 'suggest_game', '집에 갈래': 'home', '그만할래': 'stop', '다시 말해줘': 'repeat' };
  for (const [t, intent] of Object.entries(cases)) assert.equal(p(t).intent, intent, t);
});

test('부정 표현은 실행하지 않음', () => {
  for (const t of ['숫자놀이 하기 싫어', '숫자놀이 안 할래', '장보기 싫어요', '로켓 안 탈래', '마트 안 갈래']) {
    const r = p(t);
    assert.equal(r.intent, 'negated', t);
  }
  assert.equal(p('숫자놀이 하기 싫어').negated, 'math');
});

test("'A 말고 B'는 B를 실행", () => {
  assert.equal(p('숫자놀이 말고 장보기 할래').intent, 'shopping');
  assert.equal(p('로켓 말고 토성').intent, 'planet_saturn');
});

test('띄어쓰기/조사/문장부호 차이', () => {
  assert.equal(p('숫 자 놀 이 할래요!').intent, 'math');
  assert.equal(p('토성에 가보고 싶어요').intent, 'planet_saturn');
  assert.equal(p('지구 안이 궁금해').intent, 'earth_layers');
  assert.equal(p('지구 보여줘').intent, 'planet_earth');
  assert.equal(p('화성').intent, 'planet_mars');
});

test('수 읽기', () => {
  const n = (t) => I.parseNumber(t);
  assert.equal(n('세 개'), 3); assert.equal(n('셋'), 3); assert.equal(n('3개'), 3); assert.equal(n('삼'), 3);
  assert.equal(n('다섯 개'), 5); assert.equal(n('열두 개'), 12); assert.equal(n('열'), 10); assert.equal(n('스물'), 20);
  assert.equal(n('두 마리'), 2); assert.equal(n('하나'), 1); assert.equal(n('십오'), 15);
  assert.equal(n('네'), null); // '네'는 대답
  assert.equal(n('세어 볼래'), null);
  assert.equal(p('세 개').intent, 'number');
  assert.equal(p('네').intent, 'yes');
});

test('슬롯: 색/과일', () => {
  assert.equal(p('빨간색').slots.color, 'red');
  assert.equal(p('파란색으로 해줘').slots.color, 'blue');
  assert.equal(p('바나나').slots.fruit, 'banana');
});

test('알 수 없는 말', () => {
  assert.equal(p('오늘 날씨 좋다').intent, 'unknown');
  assert.equal(p('').intent, 'none');
});

test('STT 후보 여러 개 중 가장 그럴듯한 것 선택', () => {
  const r = p([{ text: '수자 놀이 할래', confidence: 0.4 }, { text: '숫자 놀이 할래', confidence: 0.3 }]);
  assert.equal(r.intent, 'math');
});
