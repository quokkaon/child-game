# ARCHITECTURE

## 1. 배포 형태
식스샵프로 블록 메이커 규칙에 따라 **블록 1개**로 배포한다.

```
blocks/kids-play-world.sbm   <style>(Handlebars, 자동 범위 지정) + <template> + <script>(IIFE 하나)
blocks/kids-play-world.sbmc  { settings(TAB 2개: 데이터/디자인), property(기본값) }
pages/kids.yaml              body: - block: kids-play-world
```
`tools/build.mjs`가 `src/`의 모듈 27개와 콘텐츠 JSON 7개를 순서대로 이어 붙여
`(function(bm){ const KX = {}; KX.content = {...}; ...모듈...; KX.boot(bm); })(bm)` 형태로 만든다.
빌드 시 검사: 스크립트 내 `{{`·`</script` 금지, 설정 ID 형식/예약어/중복, RADIO ≤ 5, RANGE 필드, property 기본값 존재, TAB 최상위 규칙.

## 2. 모듈 (요청 모듈 ↔ 파일)
| 요청 모듈 | 파일 | 책임 |
|---|---|---|
| App Core | `core/app.js` | 설정 병합, DOM 셸(HUD·자막·제안·오버레이), 음성 라우팅, 시간/휴식/잠자기, 가시성·생명주기, `KX.boot` |
| Navigation | `core/nav.js` | 홈↔게임 전환, `teardown()`(scope 해제·음성 중지·DOM 정리), 게임 ctx 생성, 동일 게임 중복 진입 잠금(800ms) |
| Character | `core/character.js`, `art/svg.js` | 상태(default/talk/listen/think/happy/cheer/rest/sleep), 말풍선, 이미지 → 기본 이미지 → 내장 SVG 대체 |
| Speech | `core/speech.js` | TTS/STT 상태 기계, 한 번 듣기, 대사 큐·취소(epoch) |
| Intent | `core/intent.js` + `content/voice_commands.json` | 정규화 → 부정/중지/예·아니오/숫자/슬롯/명령 점수 |
| Dialogue | `core/dialogue.js` + `content/dialogues.json` | 상황별 대사, 직전 반복 회피, 조사 보정 |
| Game | `games/registry.js` + `games/*.js` | 게임 등록·메타(콘텐츠 games.json과 연결) |
| Content Manager | `KX.content`(빌드 시 주입) | JSON 콘텐츠. 향후 `bm.call`로 커스텀 DB 교체 지점 |
| Animation | `core/anim.js` | bounce/wiggle/flyTo/sparkle/demoHand, 애니메이션 수준·reduced-motion |
| Audio | `core/audio.js` | WebAudio 합성 효과음(파일 없음), BGM 토글 |
| Storage | `core/storage.js` | `bm.localStorage` 래퍼(보호자 설정·활동·놀이 시간) |
| Parent Settings | `core/parent.js` | 덧셈 확인 → 설정 패널 |
| (Home) | `core/home.js` | 탐험기지 가로 스크롤 월드 |

공통 엔진(`src/engines/`): `scope`(수명 관리), `hints`, `drag`(Drag&Drop·탭으로 보내기), `choice`, `counting`, `assembly`, `exploration`.
Touch는 각 엔진의 pointer/click 처리로 포함. **Matching·Drawing·Sound(연주) 엔진은 아직 없음**(해당 게임이 계획 단계). Sequence는 로켓 카운트다운/조립 단계 순서로 게임 내부 구현.

## 3. 데이터 흐름
```
입력(터치/드래그/음성)
  ├ 터치 → 엔진(choice/drag/counting…) → 게임 로직 → ctx.say/praise → 자동 진행
  └ 음성 → speech.listen() → intent.parse() → app.handleVoice()
           1) 현재 게임 onVoice(r)가 처리하면 끝
           2) 행동 의도(hint/easier/repeat/replay/suggest/home/stop/greet)
           3) negated → "알겠어, 다른 거 할까?" + 제안
           4) ambiguous → 되묻기 + 그림 제안
           5) 게임 의도(confidence ≥ 0.35) → nav.go()
           6) unknown → 짧은 재질문 + 그림 제안
```

## 4. 수명 관리 (누수 방지)
- 화면마다 `KX.createScope()` 하나. 타이머·인터벌·리스너·rAF·애니메이션을 scope에 등록.
- `scope.guard(promise)`: scope가 해제되면 절대 resolve하지 않음 → 전환 후 이전 게임 코드가 이어 실행되지 않음.
- `nav.teardown()`: scope 해제 → `speech.stopAll()`(epoch 증가로 밀린 대사 취소) → fx/scene DOM 비움.
- 블록 생명주기: `bm.onContextChange` → 앱 unmount 후 재생성, `bm.onDestroy` → unmount. 페이지에 블록이 2개면 두 번째는 안내만 표시(`window.__kxPlayWorld`).
- `visibilitychange`/`pagehide` → 일시정지(음성 중지, 듣기 중단, 오디오 suspend).

## 5. 설정 우선순위
`content/app_settings.json` 기본값 < 블록 property(운영자) < 보호자 설정(기기 `bm.localStorage`).
마이크는 블록 `micAllowed` **그리고** 보호자 동의(`micConsent`) 둘 다 필요.

## 6. 저장 키 (`bm.localStorage`, 블록 인스턴스 범위)
| 키 | 내용 |
|---|---|
| `kx.parentSettings.v1` | 보호자 설정(캐릭터·이름·음성·마이크 동의·난이도·비활성 놀이·시간) |
| `kx.activity.v1` | `{ "YYYY-MM-DD": { gameId: { played, done } } }` 최근 30일 |
| `kx.playtime.v1` | `{ date, seconds }` 오늘 놀이 시간 |
음성·대화 내용은 저장하지 않는다. `root.dataset.lastIntent`에는 의도 이름만(테스트용) 남긴다.

## 7. 커스텀 DB 이전 계획
콘텐츠는 이미 JSON 스키마(CONTENT_SCHEMA.md)로 분리. 이전 시 `KX.content`를 부팅 시 `bm.call`로 받아 덮어쓰는 로더만 추가(실패 시 내장 JSON 사용).
아이 개인정보는 DB에 저장하지 않는다. 식스샵 커스텀 DB의 구체 API는 공식 문서 확인 후 구현(현재 가정하지 않음).

## 8. 로컬 하니스
`dev/bm-shim.js`가 `.sbm`을 파싱해 Handlebars로 template/style 렌더, `bm`(container/context/localStorage/onContextChange/onDestroy/apply)을 흉내낸다.
실제 식스샵 에디터/미리보기와 차이가 있을 수 있음 → TEST_PLAN의 미검증 항목.
