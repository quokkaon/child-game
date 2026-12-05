# CLAUDE.md — 키즈 플레이 월드 (식스샵프로 블록)

5세 유아용 음성 대화형 종합교육 웹앱. 식스샵프로 **블록 메이커 커스텀 블록 1개**(`blocks/kids-play-world.sbm` + `.sbmc`)로 배포되는 SPA.
상세 문서는 `docs/` 참고 (PRD, ARCHITECTURE, DESIGN_SYSTEM, GAME_SPEC, CONTENT_SCHEMA, VOICE_SYSTEM, ASSET_LIST, ROADMAP, TEST_PLAN, CHANGELOG).

## 명령어
```bash
npm run build      # src/ → blocks/kids-play-world.sbm(.sbmc) 단일 블록 생성 + 정적 검증
npm run dev        # 빌드 후 http://localhost:5173 로컬 하니스(dev/) 실행 — bm API 흉내
npm run dev:phone  # 같은 와이파이의 휴대폰/태블릿에서 접속 가능(0.0.0.0), 접속 주소 출력. http라 휴대폰 마이크는 막힐 수 있음
npm run preview    # 식스샵 없이 여는 단일 HTML 미리보기 preview/index.html 생성(커밋 안 함, 테스트 링크용)
npm run test:unit  # 의도 분석 단위 테스트 (node:test)
npm run test:e2e   # Playwright 시나리오 28종 (음성 API는 mock) → test-results/
npm run validate   # 공식 @sixshop/mcp-block-dev-kit 연결 확인 (검증 전용 도구는 키트에 없음)
```
e2e 일부만: `node tests/e2e/run.mjs "장보기"` (이름 부분 일치).

## 절대 규칙
- **`blocks/*.sbm`은 생성물** — 직접 수정 금지. `src/`를 고치고 `npm run build`.
- 블록 `<script>` 안에 `{{` 금지(Handlebars가 먼저 해석). 주석 포함. 빌드가 막음.
- 네트워크는 `fetch` 대신 `bm.call`만. 식스샵 공식 문서에 없는 API/기능을 가정하지 않는다.
- `bm.apply`를 `onContextChange` 안에서 호출하지 않는다. 저장은 `bm.localStorage`(자동 JSON).
- CSS 셀렉터는 모두 `.kx-` 접두사(블록 범위 지정 + 테마 충돌 방지). 크기는 컨테이너 단위(`cq*`) 우선.
- 설정 ID `[A-Za-z0-9_.]`, RADIO ≤ 5개, RANGE는 min/max/step/unit 필수, TAB 사용 시 최상위는 TAB만. (빌드가 검사)
- 콘텐츠(대사·문제·과학 사실·음성 명령)는 `src/content/*.json`에만. 로직 파일에 하드코딩 금지.
- 캐릭터는 `characters.json` 데이터로 교체. 코드에 캐릭터 이름 하드코딩 금지(`${name}` 사용).

## 아동 UX 규칙 (위반 = 버그)
- 아이 화면에 시작/다음/확인/제출/다시하기/완료/건너뛰기 버튼 없음 (e2e가 문구 검사).
- "오답/실패/틀렸어" 문구·점수·타이머 없음. 틀리면 부드러운 안내 → 힌트 단계 상승.
- 정답 후 캐릭터 반응 → 자동 진행. 자유 탐색(태양계)은 자동 종료하지 않음.
- 터치 대상 최소 72px(태블릿) / 56px(소형 휴대폰 하한). 피드백 중 입력 잠금으로 연타 건너뛰기 방지.

## 음성 규칙
- 상시 녹음 금지: 한 번만 듣기(`continuous=false`), 시간 초과 시 종료, 실패 후 자동 재시작 무한 반복 금지.
- 캐릭터가 말하는 동안 인식하지 않음. 듣는 중에 생긴 대사는 듣기가 끝난 뒤 재생.
- 화면 전환·백그라운드 시 `speech.stopAll()` — 밀린 대사 취소(epoch).
- 끊긴 대사의 Promise도 반드시 resolve (끊기면 게임 흐름이 멈추는 회귀 테스트 있음).
- 음성 원문·대화 내용·실명·생년월일을 저장/전송하지 않는다. 마이크는 보호자 동의 후에만.

## 승인 없이 하지 않는 일
기존 작업 삭제, 유료 서비스 가입, API 비용 발생, 개인정보 외부 전송, 운영 사이트 공개 배포(식스샵 MCP 배포 포함).
AI API 키는 클라이언트에 절대 노출하지 않는다(향후 서버 프록시 필요).

## 구조 요약
`src/core`(앱·내비·음성·의도·대화·캐릭터·저장·오디오·홈·보호자) → `src/engines`(scope·hints·drag·choice·counting·assembly·exploration) → `src/games`(6종, `KX.games.register`) → `tools/build.mjs`가 IIFE 하나로 합쳐 블록 생성.
게임 계약: `create(ctx) → { start(), onVoice(r) → boolean, hint() }`. 모든 타이머·리스너·애니메이션은 `ctx.sc`(scope)로 등록 → 화면 전환 시 일괄 정리.
