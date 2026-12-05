# VOICE_SYSTEM

## 1. 구성
| 단계 | 구현 |
|---|---|
| 음성 출력 | `SpeechSynthesis`(ko-KR 기기 음성, 로컬 음성 우선). 끄거나 미지원이면 자막만 표시하고 예상 시간 뒤 진행 |
| 음성 인식 | Web Speech API `SpeechRecognition`/`webkitSpeechRecognition`, `lang=ko-KR`, `continuous=false`, `interimResults=false`, `maxAlternatives=3` |
| 정규화 | 소문자, 문장부호 제거, 공백 제거(compact), 끝의 `요/용` 제거 |
| 의도 분석 | `core/intent.js` + `content/voice_commands.json` |
| 검증·응답 | `app.handleVoice()` — 신뢰도·문맥·부정 확인 후 실행 또는 되묻기 |

사전 녹음 음성 파일은 아직 없음(ASSET_LIST 참고). 음성 파일이 생기면 `speech.say` 앞단에 "파일 있으면 재생, 없으면 TTS"를 추가한다.

## 2. 상태 기계
```
idle ──listen()──▶ listening ──onresult──▶ processing ──done──▶ idle
  │                    │ timeout/no-speech/error ─────────────▶ idle
  │                    └ not-allowed ──────────────────────────▶ error (이번 세션 마이크 숨김)
  ├──say()──▶ speaking ──onend/cancel/안전 타이머──▶ idle
  └──pause()(백그라운드)──▶ paused ──resume()──▶ idle
playing: 게임 진행 중 표시(app 수준), 음성 엔진 상태와 별개
```
규칙:
1. **말하는 동안 듣지 않는다.** `listen()`은 먼저 대사를 취소한다. 마이크 버튼은 말하는 중에도 누를 수 있지만, 듣는 동안 생긴 대사는 듣기가 끝난 뒤 재생된다.
2. **한 번만 듣는다.** 결과 1회 또는 `listenTimeoutMs`(7초) 후 종료. 실패 시 자동 재시작하지 않는다.
3. **자동 듣기**(보호자가 켠 경우만): 캐릭터 질문 직후 350ms 뒤 1회. 연속 무응답 `maxAutoListenMisses`(2)회면 다음 성공 전까지 중단.
4. **취소 규칙**: 새 대사가 이전 대사를 끊으면 이전 대사의 Promise도 즉시 resolve한다(게임 흐름이 멈추지 않음). 화면 전환·일시정지는 `epoch`를 올려 밀린 대사를 버린다.
5. **안전 타이머**: TTS `onend`가 오지 않는 브라우저 버그 대비 `예상 시간 × 1.8 + 2.5초` 후 강제 종료.
6. **백그라운드**(`visibilitychange`, `pagehide`): 듣기 중단, 대사 취소, 오디오 suspend → `paused`.

## 3. 사용 조건
- 블록 설정 `micAllowed` = 켬 **그리고** 보호자 설정에서 마이크 동의(`micConsent`) 필요. 기본값은 모두 꺼짐 → 처음엔 터치 전용.
- 미지원 브라우저: 마이크 버튼 숨김, 모든 놀이 터치로 이용.
- 권한 거부: 안내 대사 1회, 마이크 버튼 숨김, 터치로 계속.
- `onDeviceOnly`: `processLocally` 속성을 지원하는 브라우저에서만 기기 내 인식 요청(지원 여부 미검증).

## 4. 의도 분석
`parse(text | [{text, confidence}], { gameId, screen })` → `{ intent, game, action, slots, number, confidence, negated, ambiguous, yes, no }`
1. STT 후보 최대 3개를 각각 분석, 최고 신뢰도 선택. `confidence = matchScore × (0.5 + sttConf/2)`.
2. **"A 말고 B"**: B만 긍정으로 분석, B가 없으면 A를 부정 처리.
3. **부정**(`싫어/안 할래/하지 마…`)이 있으면 실행하지 않고 `negated` (예: "숫자놀이 하기 싫어"). 단 "그만할래"는 stop.
4. 명령 패턴 점수 = weight + 일치 길이 보너스, 현재 게임과 같은 명령 +0.05.
5. 서로 다른 게임 후보 점수 차 < 0.06 → `ambiguous` → 두 놀이 그림을 보여 주고 되묻기.
6. 명령이 없으면 예/아니오 → 숫자 → 슬롯 → `unknown`.
- 숫자: 아라비아 숫자, 고유어(하나~아홉, 열/스물 조합), 관형형(한/두/세/네 + 단위), 한자어(발화 전체가 수일 때). 단독 "네"는 "예".
- 슬롯: color, fruit, direction, layer, planet(행성 명령).

## 5. 처리 순서 (`app.handleVoice`)
1. 현재 게임 `onVoice(r)` (다른 게임 이동·공통 동작·부정이 아닐 때) — 숫자 정답, 색, 행성, 과일, 부품, 지구 층.
2. 공통 동작: 도와줘(hint), 어려워(easier — 난이도 한 단계 낮춰 다시 시작), 다시 말해줘(repeat), 또 할래(replay), 다른 거 할래(suggest), 집에 갈래(home), 그만할래(stop → 인사 후 잠자기), 인사.
3. `negated` → "알겠어" + 다른 놀이 제안.
4. `ambiguous` → 짧게 되묻기 + 그림 2개.
5. 게임 명령, 신뢰도 ≥ 0.35 → 이동(계획 놀이면 "짓는 중" 안내 + 준비된 놀이 제안).
6. 그 외 → 짧게 되묻기 + 그림 제안.

## 6. 명세 예시 지원 현황
"숫자놀이 할래/숫자 세고 싶어/숫자 공부할래"→math, "장보기 할래/마트 가자/사과 사고 싶어"→shopping, "로봇 만들고 싶어"→robot_build, "로봇 고쳐줘"→robot_repair(계획), "우주 가고 싶어"→space_explore, "로켓 타고 싶어"→rocket_launch, "토성 보고 싶어"→planet_saturn, "지구 속이 궁금해"→earth_layers, "화산 보고 싶어"→volcano(계획), "그림 그리고 싶어"→drawing(계획), "색칠할래"→coloring(계획), "피아노 칠래"→piano(계획), 도와줘/어려워/또 할래/다른 거 할래/집에 갈래/그만할래 — **모두 단위 테스트로 확인**(`tests/unit/intent.test.mjs`).
게임 내부: "세 개"(숫자), "목성"(행성), "빨간색"(로봇 색), "다시 말해줘", "도와줘" 지원. "오른쪽으로 가"는 방향 슬롯만 인식하고 쓰는 게임이 아직 없음.

## 7. 개인정보
인식 원문은 의도 분석 후 버린다(저장·콘솔 출력·전송 없음). `data-last-intent`에 의도 이름만 남긴다.
브라우저에 따라 음성 인식이 브라우저 제조사 서버에서 처리될 수 있으며, 이는 보호자 동의 화면에 안내한다. 앱은 별도 서버로 음성을 보내지 않는다.

## 8. 미검증
실제 기기 한국어 인식 정확도, iPad Safari `webkitSpeechRecognition` 동작, 한국어 TTS 음성 품질/목록, `processLocally` 지원 — 모두 실제 기기 확인 필요(테스트는 mock 사용).
