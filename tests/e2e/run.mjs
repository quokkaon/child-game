// E2E 시나리오 (TEST_PLAN.md의 필수 테스트). 음성 API는 mocks.js 대역을 사용합니다.
import fs from 'node:fs';
import path from 'node:path';
import { setup, open, wake, shot, sleep, waitSpoken, say, tap, SHOTS } from './helpers.mjs';

const only = process.argv[2];
const env = await setup();
const results = [];
const MIC = { micEnabled: true, micConsent: true, autoListen: false, dailyMinutes: 0 };
const NOLIMIT = { dailyMinutes: 0 };
async function test(name, fn) {
  if (only && !name.includes(only)) return;
  const t0 = Date.now();
  let session = null;
  try {
    await fn((s) => (session = s));
    const errs = session ? session.errors.filter((e) => !/favicon/.test(e)) : [];
    if (errs.length) throw new Error('console errors: ' + errs.join(' | '));
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`PASS  ${name} (${Date.now() - t0}ms)`);
  } catch (e) {
    results.push({ name, ok: false, error: String(e.message || e).split('\n')[0] });
    console.log(`FAIL  ${name}\n      ${String(e.message || e).split('\n').slice(0, 3).join('\n      ')}`);
    if (session) {
      const dbg = await session.page.evaluate(() => ({ spoken: (window.__spoken || []).slice(-12), round: document.querySelector('.kx-nm-field')?.dataset.round, state: document.querySelector('.kx-app')?.dataset.state, caption: document.querySelector('.kx-caption')?.textContent })).catch((x) => String(x));
      console.log('      debug:', JSON.stringify(dbg));
    }
    if (session) await shot(session.page, `FAIL-${name.replace(/[^a-z0-9가-힣]+/gi, '_')}`).catch(() => {});
  } finally {
    if (session) await session.context.close().catch(() => {});
  }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const gameOf = (page) => page.evaluate(() => { const a = window.__harness && document.querySelector('.kx-app'); const s = document.querySelector('.kx-scene'); return { screen: a.dataset.screen, cls: s.className }; });
async function waitGame(page, cls, timeout = 10000) { await page.waitForFunction((c) => document.querySelector('.kx-scene').classList.contains(c), cls, { timeout }); }

// ---------- 음성 명령 ----------
await test('음성: "숫자놀이 할래" → 숫자 놀이', async (use) => {
  const s = use(await open(env, { parent: MIC })); await wake(s.page);
  await say(s.page, '숫자놀이 할래'); await waitGame(s.page, 'kx-g-numbers');
  await waitSpoken(s.page, /숫자 놀이 하러 가자|숫자 놀이! 신난다/);
});
await test('음성: "장보기 할래" → 장보기', async (use) => {
  const s = use(await open(env, { parent: MIC })); await wake(s.page);
  await say(s.page, '장보기 할래'); await waitGame(s.page, 'kx-g-shop');
});
await test('음성: 게임 도중 다른 놀이 말하면 전환 ("로켓 타고 싶어")', async (use) => {
  const s = use(await open(env, { parent: MIC })); await wake(s.page);
  await say(s.page, '마트 가자'); await waitGame(s.page, 'kx-g-shop');
  await sleep(400); // 캐릭터가 장보기 안내를 말하는 도중에 마이크를 누름
  await say(s.page, '로켓 타고 싶어'); await waitGame(s.page, 'kx-g-rocket');
  await say(s.page, '토성 보고 싶어'); await waitGame(s.page, 'kx-g-solar');
  await s.page.waitForFunction(() => document.querySelector('.kx-ss-big')?.dataset.planet === 'saturn');
});
await test('음성: "숫자놀이 하기 싫어"는 실행하지 않음', async (use) => {
  const s = use(await open(env, { parent: MIC })); await wake(s.page);
  await say(s.page, '숫자놀이 하기 싫어');
  await s.page.waitForFunction(() => document.querySelector('.kx-app').dataset.lastIntent === 'negated');
  await sleep(600);
  const g = await gameOf(s.page); assert(g.screen === 'home', 'should stay home, got ' + g.screen);
  await waitSpoken(s.page, /안 할게|다른 걸 하자/);
});
await test('음성: 게임 내부 정답 "세 개"/숫자 말하기로 진행', async (use) => {
  const s = use(await open(env, { parent: { ...MIC, difficulty: { numbers: 'easy' } } })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="numbers"]'); await waitGame(s.page, 'kx-g-numbers');
  await s.page.waitForSelector('.kx-nm-item'); await sleep(800); // 등장 애니메이션(약 0.3초+) 이후
  const n = await s.page.locator('.kx-nm-item').count();
  for (let i = 0; i < n; i++) await tap(s.page, `.kx-nm-item[data-key="${i}"]`);
  await s.page.waitForSelector('.kx-choices-numbers');
  const words = ['', '한 개', '두 개', '세 개', '네 개', '다섯 개'];
  await say(s.page, words[n]);
  await s.page.waitForFunction(() => document.querySelector('.kx-nm-field').dataset.round === '2', null, { timeout: 15000 });
});
await test('음성: "도와줘"/"다시 말해줘"/"집에 갈래"', async (use) => {
  const s = use(await open(env, { parent: MIC })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="shopping"]'); await waitGame(s.page, 'kx-g-shop');
  await waitSpoken(s.page, /바구니에 담아 줄래/);
  const before = await s.page.evaluate(() => window.__spoken.length);
  await say(s.page, '다시 말해줘');
  await s.page.waitForFunction((b) => window.__spoken.length > b && /바구니에 담아 줄래/.test(window.__spoken.at(-1)), before);
  await say(s.page, '도와줘');
  await s.page.waitForSelector('.kx-sh-fruit.kx-glow, .kx-hand', { timeout: 5000 });
  await say(s.page, '집에 갈래');
  await s.page.waitForSelector('.kx-app[data-screen="home"]');
});
await test('음성: 캐릭터가 말하는 동안 인식하지 않음 (자동 듣기 포함)', async (use) => {
  const s = use(await open(env, { parent: { ...MIC, autoListen: true }, init: 'window.__ttsDelay = 150;' })); await wake(s.page);
  await sleep(2500);
  await say(s.page, '로봇 만들고 싶어'); await waitGame(s.page, 'kx-g-robot');
  await sleep(4000);
  const r = await s.page.evaluate(() => ({ during: window.__ttsSpeakingDuringStt, starts: window.__sttStarts }));
  assert(r.during === 0, `TTS spoke while recognizing ${r.during} times`);
  assert(r.starts >= 2, 'auto listen should have started at least once after prompts (starts=' + r.starts + ')');
});
await test('음성: 자동 듣기 무응답 시 무한 재시작하지 않음', async (use) => {
  const s = use(await open(env, { parent: { ...MIC, autoListen: true } })); await wake(s.page);
  await sleep(3000);
  await tap(s.page, '.kx-place[data-game="earth_layers"]'); await waitGame(s.page, 'kx-g-earth');
  await sleep(6000);
  const starts = await s.page.evaluate(() => window.__sttStarts);
  assert(starts <= 2, 'auto listen restarted too many times: ' + starts);
});
await test('마이크 권한 거부 시에도 터치로 이용', async (use) => {
  const s = use(await open(env, { parent: MIC, init: 'window.__sttDeny = true;' })); await wake(s.page);
  await s.page.locator('.kx-hud-mic').click({ force: true });
  await waitSpoken(s.page, /마이크를 쓸 수 없대/);
  assert(await s.page.locator('.kx-hud-mic').isHidden(), 'mic button should hide after denial');
  await tap(s.page, '.kx-place[data-game="numbers"]'); await waitGame(s.page, 'kx-g-numbers');
});
await test('음성인식 미지원: 마이크 숨김, 터치로 진입', async (use) => {
  const s = use(await open(env, { parent: MIC, noSTT: true })); await wake(s.page);
  assert(await s.page.locator('.kx-hud-mic').isHidden(), 'mic must be hidden');
  await waitSpoken(s.page, /눌러/);
});
await test('백그라운드 이동 시 음성인식/음성 중지', async (use) => {
  const s = use(await open(env, { parent: MIC, init: 'window.__ttsDelay = 50;' })); await wake(s.page);
  await sleep(800);
  await s.page.evaluate(() => { window.__sttQueue.length = 0; });
  // 듣는 중에 화면 숨김 → 인식이 중단되어야 함
  await s.page.locator('.kx-hud-mic').click({ force: true });
  await s.page.waitForFunction(() => window.__sttActive);
  await s.page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(100);
  const r = await s.page.evaluate(() => ({ active: window.__sttActive, paused: document.querySelector('.kx-app').classList.contains('kx-paused'), speech: document.querySelector('.kx-app').dataset.speech }));
  assert(!r.active, 'recognition should stop'); assert(r.paused, 'app should pause'); assert(r.speech === 'paused', 'speech state ' + r.speech);
});

// ---------- 게임 6종 (터치만) ----------
async function playNumbers(s, from, rounds) {
  for (let r = from; r <= rounds; r++) {
    await s.page.waitForFunction((x) => document.querySelector('.kx-nm-field')?.dataset.round === String(x), r, { timeout: 20000 });
    await s.page.waitForSelector('.kx-nm-item'); await sleep(800);
    const n = await s.page.locator('.kx-nm-item').count();
    for (let i = 0; i < n; i++) await tap(s.page, `.kx-nm-item[data-key="${i}"]`);
    await s.page.waitForSelector('.kx-choices-numbers', { timeout: 15000 });
    const ans = await s.page.getAttribute('.kx-choices-numbers', 'data-answer');
    await tap(s.page, `.kx-choices-numbers .kx-choice[data-value="${ans}"]`);
  }
}
await test('게임: 숫자 놀이 — 다음 버튼 없이 자동 진행, 연속 터치로 건너뛰기 없음', async (use) => {
  const s = use(await open(env, { parent: { ...NOLIMIT, difficulty: { numbers: 'easy' } } })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="numbers"]'); await waitGame(s.page, 'kx-g-numbers');
  await s.page.waitForSelector('.kx-nm-item'); await sleep(800); // 등장 애니메이션(약 0.3초+) 이후
  const n = await s.page.locator('.kx-nm-item').count();
  // 같은 물건 여러 번 → 한 번만 셈
  for (let k = 0; k < 4; k++) await tap(s.page, '.kx-nm-item[data-key="0"]');
  const counted = await s.page.locator('.kx-nm-item.kx-counted').count();
  assert(counted === 1, 'duplicate counting: ' + counted);
  for (let i = 1; i < n; i++) await tap(s.page, `.kx-nm-item[data-key="${i}"]`);
  await s.page.waitForSelector('.kx-choices-numbers');
  await shot(s.page, '10-numbers-ask');
  const ans = await s.page.getAttribute('.kx-choices-numbers', 'data-answer');
  // 정답을 매우 빠르게 5번 연타
  const btn = s.page.locator(`.kx-choices-numbers .kx-choice[data-value="${ans}"]`);
  await Promise.all([1, 2, 3, 4, 5].map(() => btn.click({ force: true, noWaitAfter: true }).catch(() => {})));
  await s.page.waitForFunction(() => document.querySelector('.kx-nm-field').dataset.round === '2', null, { timeout: 15000 });
  await sleep(2500);
  const round = await s.page.getAttribute('.kx-nm-field', 'data-round');
  assert(round === '2', 'rapid taps skipped rounds: round=' + round);
  // 버튼 문구 검사: 시작/다음/확인/제출/다시하기 버튼 없음
  const banned = await s.page.evaluate(() => [...document.querySelectorAll('.kx-app button, .kx-app [role="button"]')].map((b) => (b.textContent + ' ' + (b.getAttribute('aria-label') || '')).trim()).filter((t) => /시작|다음|확인|제출|다시 ?하기|완료|건너뛰기/.test(t)));
  assert(banned.length === 0, 'banned buttons: ' + banned.join(','));
  await playNumbers(s, 2, 4); // 나머지 라운드 (easy=4)
  await waitSpoken(s.page, /다른 놀이도 해 볼까/, 20000);
  await s.page.waitForSelector('.kx-suggest.kx-show');
  await shot(s.page, '11-numbers-done');
});
await test('게임: 장보기 — 수량만큼 담기, 엉성한 드래그도 자동 보정', async (use) => {
  const s = use(await open(env, { parent: { ...NOLIMIT, difficulty: { shopping: 'easy' } } })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="shopping"]'); await waitGame(s.page, 'kx-g-shop');
  for (let o = 0; o < 3; o++) {
    await waitSpoken(s.page, /바구니에 담아 줄래/);
    await s.page.evaluate(() => { window.__spoken.length = 0; });
    const lines = await s.page.$$eval('.kx-sh-oline', (ls) => ls.map((l) => [l.dataset.fruit, Number(l.dataset.n)]));
    let first = true;
    for (const [fruit, n] of lines) {
      // 다른 과일을 먼저 눌러 보기 (부드러운 힌트, 담기지 않아야 함)
      if (o === 0 && first) {
        const other = ['apple', 'banana', 'orange', 'grape', 'strawberry'].find((f) => f !== fruit);
        await tap(s.page, `.kx-sh-fruit[data-fruit="${other}"]`);
        await sleep(700);
        assert((await s.page.locator('.kx-sh-in .kx-sh-fruit').count()) === 0, 'wrong fruit added');
      }
      for (let i = 0; i < n; i++) {
        const fr = s.page.locator(`.kx-sh-shelf .kx-sh-fruit[data-fruit="${fruit}"]:not(.kx-used)`).first();
        if (o === 0 && first) {
          // 바구니 가장자리 바깥 근처로 드래그 (정확하지 않게)
          const a = await fr.boundingBox(); const b = await s.page.locator('.kx-sh-basket').boundingBox();
          await s.page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await s.page.mouse.down();
          await s.page.mouse.move(b.x - 40, b.y + 20, { steps: 8 }); await s.page.mouse.up();
          first = false;
        } else await fr.click({ force: true });
        await sleep(650);
      }
    }
    await shot(s.page, `12-shop-order${o + 1}`);
    if (o < 2) await waitSpoken(s.page, /다음 손님/, 15000);
  }
  await waitSpoken(s.page, /다른 놀이도 해 볼까/, 20000);
});
await test('말하는 도중 끼어들어도 진행이 멈추지 않음 (끊긴 대사 Promise 해제)', async (use) => {
  // 회귀: 주문 문장을 말하는 중에 다른 과일을 누르면 문장이 끊기고, 이전에는 게임 흐름이 영원히 대기했음
  const s = use(await open(env, { parent: { ...NOLIMIT, difficulty: { shopping: 'easy' } } })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="shopping"]'); await waitGame(s.page, 'kx-g-shop');
  await s.page.evaluate(() => { window.__ttsDelay = 5000; });
  await waitSpoken(s.page, /바구니에 담아 줄래/);
  const [fruit, n] = await s.page.$eval('.kx-sh-oline', (l) => [l.dataset.fruit, Number(l.dataset.n)]);
  const other = ['apple', 'banana'].find((f) => f !== fruit);
  await tap(s.page, `.kx-sh-fruit[data-fruit="${other}"]`); // 주문 문장을 끊음
  await s.page.evaluate(() => { window.__ttsDelay = 20; });
  await sleep(300);
  for (let i = 0; i < n; i++) { await s.page.locator(`.kx-sh-shelf .kx-sh-fruit[data-fruit="${fruit}"]:not(.kx-used)`).first().click({ force: true }); await sleep(700); }
  await waitSpoken(s.page, /다음 손님/, 15000);
});
async function assembleAll(s, doneSel) {
  for (let guard = 0; guard < 40; guard++) {
    if (await s.page.locator(doneSel).count()) return;
    const parts = await s.page.$$eval('.kx-tray [data-drag]:not(.kx-used)', (ps) => ps.map((p) => p.dataset.type));
    // 현재 단계 부품만 반응하므로 차례로 눌러 봅니다
    let attached = false;
    for (const t of [...new Set(parts)]) {
      const before = await s.page.locator('.kx-slot.kx-filled').count();
      await tap(s.page, `.kx-tray [data-drag][data-type="${t}"]:not(.kx-used)`);
      await sleep(900);
      if ((await s.page.locator('.kx-slot.kx-filled').count()) > before) { attached = true; break; }
    }
    if (!attached) await sleep(800);
  }
}
await test('게임: 로봇 만들기 — 팔→다리→머리→배터리 자동 진행 후 작동', async (use) => {
  const s = use(await open(env, { parent: NOLIMIT })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="robot_build"]'); await waitGame(s.page, 'kx-g-robot');
  await s.page.waitForSelector('.kx-tray [data-drag]');
  await shot(s.page, '20-robot-start');
  await assembleAll(s, '.kx-rb-robot.kx-alive');
  await s.page.waitForSelector('.kx-rb-robot.kx-alive', { timeout: 10000 });
  await shot(s.page, '21-robot-alive');
  const spoken = await s.page.evaluate(() => window.__spoken.join('|'));
  assert(/팔 하나/.test(spoken) && /팔 두 개/.test(spoken), 'count voice for arms missing');
  await waitSpoken(s.page, /다른 놀이도 해 볼까/, 20000);
});
await test('게임: 로켓 발사 → 연료 → 카운트다운 → 태양계 자동 전환', async (use) => {
  const s = use(await open(env, { parent: NOLIMIT })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="rocket_launch"]'); await waitGame(s.page, 'kx-g-rocket');
  await s.page.waitForSelector('.kx-tray [data-drag]');
  await assembleAll(s, '.kx-pump');
  await s.page.waitForSelector('.kx-pump', { timeout: 10000 });
  await shot(s.page, '22-rocket-fuel');
  for (let i = 0; i < 12 && (await s.page.locator('.kx-pump').count()); i++) { await tap(s.page, '.kx-pump'); await sleep(120); }
  await waitSpoken(s.page, /^5$/, 15000);
  await shot(s.page, '23-rocket-countdown');
  await waitGame(s.page, 'kx-g-solar', 25000);
  await waitSpoken(s.page, /우주에 도착했어/);
});
await test('게임: 태양계 — 행성 탐험, 퀴즈, 자동 종료 없음', async (use) => {
  const s = use(await open(env, { parent: NOLIMIT })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="solar_system"]'); await waitGame(s.page, 'kx-g-solar');
  await shot(s.page, '24-solar-overview');
  for (const p of ['saturn', 'jupiter', 'mars']) {
    await tap(s.page, `.kx-ss-item[data-planet="${p}"]`);
    await s.page.waitForFunction((x) => document.querySelector('.kx-ss-big').dataset.planet === x, p);
    await sleep(500);
  }
  await waitSpoken(s.page, /내려앉을 땅이 없어/);
  await shot(s.page, '25-solar-focus');
  await s.page.waitForSelector('.kx-quiz .kx-choices', { timeout: 15000 });
  await shot(s.page, '26-solar-quiz');
  const ans = await s.page.getAttribute('.kx-quiz .kx-choices', 'data-answer');
  await tap(s.page, `.kx-quiz .kx-choice[data-value="${ans}"]`);
  await s.page.waitForSelector('.kx-quiz', { state: 'detached', timeout: 10000 });
  await sleep(3000);
  assert((await gameOf(s.page)).cls.includes('kx-g-solar'), 'free exploration should not auto-exit');
});
await test('게임: 지구 속 — 단면 열기, 4개 층, 문제, 자동 마무리', async (use) => {
  const s = use(await open(env, { parent: NOLIMIT })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="earth_layers"]'); await waitGame(s.page, 'kx-g-earth');
  await tap(s.page, '.kx-el-globe');
  await s.page.waitForSelector('.kx-opened');
  for (const l of ['crust', 'mantle', 'outer_core', 'inner_core']) {
    const c = await s.page.locator(`.kx-layer[data-layer="${l}"] circle`).boundingBox();
    // 각 층의 고리 부분을 누름 (원 가장자리 안쪽)
    const r = { crust: 0.985, mantle: 0.8, outer_core: 0.8, inner_core: 0.3 }[l];
    await s.page.mouse.click(c.x + c.width / 2, c.y + c.height / 2 - (c.height / 2) * r);
    await waitSpoken(s.page, new RegExp(({ crust: '지각!', mantle: '맨틀!', outer_core: '외핵!', inner_core: '내핵!' })[l]));
    await sleep(300);
  }
  await shot(s.page, '27-earth-layers');
  for (let q = 0; q < 2; q++) {
    await s.page.waitForFunction(() => document.querySelector('.kx-work').dataset.answer, null, { timeout: 20000 });
    const ans = await s.page.getAttribute('.kx-g-earth .kx-work', 'data-answer');
    await waitSpoken(s.page, /어디일까/);
    const c = await s.page.locator(`.kx-layer[data-layer="${ans}"] circle`).boundingBox();
    const r = { crust: 0.985, mantle: 0.8, outer_core: 0.8, inner_core: 0.3 }[ans];
    await s.page.mouse.click(c.x + c.width / 2, c.y + c.height / 2 - (c.height / 2) * r);
    await waitSpoken(s.page, /맞아!/);
    await s.page.evaluate(() => { delete document.querySelector('.kx-g-earth .kx-work').dataset.answer; window.__spoken.length = 0; });
  }
  await waitSpoken(s.page, /다른 놀이도 해 볼까/, 20000);
});

// ---------- 공통 ----------
await test('홈으로 이동 시 기존 게임 음성/타이머 종료', async (use) => {
  const s = use(await open(env, { parent: NOLIMIT, init: 'window.__ttsDelay = 400;' })); await wake(s.page);
  await tap(s.page, '.kx-place[data-game="shopping"]'); await waitGame(s.page, 'kx-g-shop');
  await sleep(300);
  await tap(s.page, '.kx-hud-home');
  await s.page.waitForSelector('.kx-app[data-screen="home"]');
  await sleep(1500);
  await s.page.evaluate(() => { window.__spoken.length = 0; });
  await sleep(12000); // 게임 힌트 타이머(9초)가 남아 있다면 소리가 나거나 강조됨
  const r = await s.page.evaluate(() => ({ spoken: window.__spoken.slice(), glow: document.querySelectorAll('.kx-sh-fruit').length }));
  assert(r.spoken.length === 0, 'leftover speech: ' + r.spoken.join('|'));
  assert(r.glow === 0, 'game DOM remains');
});
await test('캐릭터 변경(지비) 후 모든 게임 시작 + 숫자 놀이 완주', async (use) => {
  const s = use(await open(env, { parent: { ...NOLIMIT, characterId: 'zibi', difficulty: { numbers: 'easy' } } })); await wake(s.page);
  await waitSpoken(s.page, /나는 지비야/);
  for (const [g, cls] of [['robot_build', 'kx-g-robot'], ['rocket_launch', 'kx-g-rocket'], ['solar_system', 'kx-g-solar'], ['earth_layers', 'kx-g-earth'], ['numbers', 'kx-g-numbers'], ['shopping', 'kx-g-shop']]) {
    await tap(s.page, '.kx-hud-home').catch(() => {});
    await s.page.waitForSelector('.kx-app[data-screen="home"]');
    await sleep(600);
    await tap(s.page, `.kx-place[data-game="${g}"]`);
    await waitGame(s.page, cls);
    await sleep(700);
  }
  await shot(s.page, '30-zibi-game');
  // 지비로 숫자 놀이 끝까지 (쉬움 4문제)
  await tap(s.page, '.kx-hud-home'); await s.page.waitForSelector('.kx-app[data-screen="home"]'); await sleep(600);
  await tap(s.page, '.kx-place[data-game="numbers"]'); await waitGame(s.page, 'kx-g-numbers');
  await playNumbers(s, 1, 4);
  await waitSpoken(s.page, /다른 놀이도 해 볼까/, 20000);
});
await test('놀이 시간 종료 시 휴식 안내', async (use) => {
  const today = new Date(); const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const s = use(await open(env, { parent: { dailyMinutes: 15 }, init: `localStorage.setItem('bm:harness-block-1:kx.playtime.v1', JSON.stringify({ '${key}': 900 }));` }));
  await s.page.locator('.kx-wake-char').click({ force: true });
  await s.page.waitForSelector('.kx-ov-rest');
  await waitSpoken(s.page, /쉬자|많이 놀았어/);
  await tap(s.page, '.kx-place[data-game="numbers"]').catch(() => {});
  await sleep(500);
  assert((await gameOf(s.page)).screen === 'rest', 'should stay resting');
  await shot(s.page, '31-rest');
});
await test('보호자 확인 후 설정 진입, 마이크 동의 저장', async (use) => {
  const s = use(await open(env, { parent: NOLIMIT })); await wake(s.page);
  await tap(s.page, '.kx-hud-gear');
  const q = await s.page.textContent('.kx-pg-q');
  const [a, b] = q.match(/\d+/g).map(Number);
  for (const ch of String(a + b)) await tap(s.page, `.kx-pg-key[data-n="${ch}"]`);
  await s.page.waitForSelector('.kx-parent');
  await shot(s.page, '32-parent');
  await s.page.check('.kx-parent input[data-key="micEnabled"]');
  await tap(s.page, '.kx-parent [data-act="close"]');
  const saved = await s.page.evaluate(() => JSON.parse(localStorage.getItem('bm:harness-block-1:kx.parentSettings.v1')));
  assert(saved.micEnabled && saved.micConsent, 'mic consent not saved');
  assert(await s.page.locator('.kx-hud-mic').isVisible(), 'mic should show');
});
await test('블록 생명주기: 설정 변경 재시작 / 제거 시 정리', async (use) => {
  const s = use(await open(env, { parent: NOLIMIT })); await wake(s.page);
  await s.page.evaluate(() => window.__harness.setProperty({ characterPreset: 'zibi', appName: '새 이름' }));
  await s.page.waitForSelector('.kx-wake-title');
  assert((await s.page.textContent('.kx-wake-title')) === '새 이름', 'remount with new props');
  assert((await s.page.locator('.kx-app').count()) === 1, 'duplicate app instances');
  await s.page.evaluate(() => window.__harness.destroy());
  const r = await s.page.evaluate(() => ({ app: document.querySelectorAll('.kx-app').length, ov: document.documentElement.style.overflow, inst: !!window.__kxPlayWorld }));
  assert(r.app === 0 && r.ov === '' && !r.inst, 'cleanup failed ' + JSON.stringify(r));
});

// ---------- 화면 크기 ----------
const VIEWS = [['tablet-landscape-1024x768', 1024, 768], ['tablet-landscape-1366x1024', 1366, 1024], ['tablet-portrait-768x1024', 768, 1024], ['phone-portrait-390x844', 390, 844], ['phone-landscape-844x390', 844, 390]];
for (const [name, w, hgt] of VIEWS) {
  await test(`레이아웃: ${name} 잘림/넘침 없음`, async (use) => {
    const s = use(await open(env, { parent: NOLIMIT, viewport: { width: w, height: hgt } })); await wake(s.page);
    await sleep(500); await shot(s.page, `40-${name}-home`);
    const problems = [];
    for (const [g, cls] of [['robot_build', 'kx-g-robot'], ['numbers', 'kx-g-numbers'], ['shopping', 'kx-g-shop'], ['solar_system', 'kx-g-solar'], ['earth_layers', 'kx-g-earth'], ['rocket_launch', 'kx-g-rocket']]) {
      await tap(s.page, '.kx-hud-home').catch(() => {});
      await s.page.waitForSelector('.kx-app[data-screen="home"]'); await sleep(300);
      await s.page.evaluate((gid) => document.querySelector(`.kx-place[data-game="${gid}"]`).scrollIntoView({ inline: 'center' }), g);
      await tap(s.page, `.kx-place[data-game="${g}"]`); await waitGame(s.page, cls);
      await sleep(1600);
      if (g === 'earth_layers') { await tap(s.page, '.kx-el-globe'); await sleep(900); }
      if (g === 'solar_system') { await tap(s.page, '.kx-ss-item[data-planet="jupiter"]'); await sleep(900); }
      await shot(s.page, `41-${name}-${g}`);
      const bad = await s.page.evaluate(() => {
        const st = document.querySelector('.kx-stage').getBoundingClientRect();
        const sel = '.kx-scene [data-drag], .kx-scene [data-drop], .kx-choice, .kx-hud-btn:not([hidden]), .kx-ss-item, .kx-nm-item, .kx-el-cut, .kx-el-globe, .kx-sh-basket, .kx-pump';
        const out = [];
        for (const el of document.querySelectorAll(sel)) {
          const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).visibility === 'hidden' || el.closest('.kx-sh-in')) continue;
          if (r.left < st.left - 2 || r.top < st.top - 2 || r.right > st.right + 2 || r.bottom > st.bottom + 2) out.push(`${el.className.baseVal ?? el.className}`.slice(0, 40) + ` @${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
        }
        // 주요 터치 대상 크기 (게임 오브젝트 64px 이상 목표 — 72~96px 권장)
        const small = [...document.querySelectorAll('.kx-scene [data-drag], .kx-choice, .kx-hud-btn:not([hidden]), .kx-ss-item, .kx-nm-item')].filter((el) => { const r = el.getBoundingClientRect(); return r.width && (r.width < 56 || r.height < 56); }).map((el) => `${el.className}`.slice(0, 30) + ` ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
        return { out, small };
      });
      if (bad.out.length) problems.push(`${g} overflow: ${bad.out.slice(0, 4).join('; ')}`);
      if (bad.small.length) problems.push(`${g} small: ${bad.small.slice(0, 4).join('; ')}`);
    }
    assert(!problems.length, problems.join(' || '));
  });
}

fs.writeFileSync(path.join(SHOTS, 'report.json'), JSON.stringify({ date: new Date().toISOString(), results }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
await env.browser.close(); env.server.close();
process.exit(failed.length ? 1 : 0);
