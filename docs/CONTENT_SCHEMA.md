# CONTENT_SCHEMA

모든 콘텐츠는 `src/content/*.json` — 로직과 분리. 빌드 시 `KX.content.<파일명>`으로 주입된다.
문자열 변수는 `${name}` 형식(`KX.util.fmt`). Handlebars 충돌 때문에 `{{ }}` 사용 금지.
각 파일의 `_doc` 필드는 설명용이며 로직이 무시한다.
**향후 커스텀 DB 이전**: 같은 스키마의 레코드를 `bm.call`로 받아 `KX.content`를 덮어쓰면 된다(로더는 미구현). 아이 개인정보 필드는 두지 않는다.

## app_settings.json
앱 기본값(가장 낮은 우선순위).
```jsonc
{ "voiceGuide": true, "speechRate": 1.0, "speechPitch": 1.0, "voiceURI": "",
  "micEnabled": false, "micConsent": false, "autoListen": false, "onDeviceOnly": false,
  "listenTimeoutMs": 7000, "maxAutoListenMisses": 2,
  "sfx": true, "bgm": false, "animationLevel": "normal",
  "dailyMinutes": 30, "hintIdleMs": 9000, "idleSleepMs": 180000,
  "difficulty": { "<gameId>": "easy|normal|hard" }, "disabledGames": [], "characterId": "", "characterName": "" }
```

## characters.json
```jsonc
{ "default": "robo",
  "list": [{
    "id": "robo", "name": "로보", "aliases": ["로보", "로봇"],
    "renderer": "robot",            // 내장 SVG: robot | alien
    "images": { "default": "", "talk": "", "listen": "", "think": "", "happy": "", "rest": "" }, // URL, 비면 SVG
    "voice": { "rate": 1.0, "pitch": 1.15 },
    "tone": "친근한 반말, 짧은 문장", "personality": "…",
    "theme": { "primary": "#4F7CFF", "secondary": "#FFB547" },
    "motion": { "idle": "float", "happy": "bounce" },
    "placeholder": true              // 임시 캐릭터 표시
  }] }
```
캐릭터 추가 = 항목 추가(코드 수정 없음). 블록 `characterPreset=custom`이면 블록 이미지 설정(상태별 6종)을 사용.

## categories.json (탐험기지 영역)
```jsonc
{ "list": [{ "id": "robot_lab", "title": "로봇 연구소", "art": "robot_lab", "primary": "robot_build",
             "games": ["robot_build", "robot_repair"], "size": "l" }] }
```
`art`는 `KX.art.places`의 키. 블록 `area_<id>` 체크박스로 노출 제어.

## games.json
```jsonc
{ "list": [{
  "id": "numbers", "area": "numbers", "status": "ready|planned", "title": "숫자 놀이",
  "engines": ["counting", "choice"], "goals": ["…"],
  "difficulty": { "default": "normal", "levels": { "easy": { … }, "normal": { … }, "hard": { … } } },
  "data": { /* 게임별 대사·문제. 게임 모듈이 ctx.data로 읽음 */ },
  "voice": ["…"],          // 문서용 예시
  "next": ["shopping"]      // 끝난 뒤 제안 순서
}] }
```
`status: planned`는 실행되지 않고 "짓는 중" 안내. 게임별 `data`와 `levels` 필드는 GAME_SPEC.md 참고.

## dialogues.json
키 → 문자열 배열(무작위, 직전과 같은 문장 회피).
키: wake, greet, greet_again, home_prompt, home_prompt_voice, go_game, planned, disabled, negated, unknown, ambiguous, no_speech, mic_denied, suggest, hint_generic, easier, already_easiest, praise, try_again_soft, bundle_done, stop, rest, rest_soon, idle_sleep, parent_enter, greeting_reply.
변수 예: `${name}`(캐릭터 이름), `${title}`(놀이 이름). 받침에 따라 `이야/야` 등 조사 자동 보정.

## voice_commands.json
```jsonc
{ "negation": "(싫어|안할래|…)",          // 공백 제거 문자열에 대한 정규식
  "stopPhrases": "(그만할래|…)",
  "yes": "^(응|네|…)$", "no": "^(아니|…)$",
  "commands": [
    { "intent": "math", "game": "numbers", "weight": 1.0, "patterns": ["숫자", "세고", "…"] },
    { "intent": "home", "action": "home", "weight": 1.35, "patterns": ["집에", "…"] }
  ],
  "slots": { "color": [["red", "빨간|빨강"]], "fruit": [...], "direction": [...], "layer": [...] } }
```
`game`(놀이 이동) 또는 `action`(hint/easier/repeat/replay/suggest/home/stop/greet) 중 하나. 행성 의도는 `planet` 슬롯도 채운다. 자세한 처리는 VOICE_SYSTEM.md.

## science_contents.json
```jsonc
{ "planets": [{ "id": "earth", "name": "지구", "kind": "rocky", "color": "#3A86FF", "dark": "#1D4E89",
                "diameterKm": 12756, "landable": true,
                "facts": ["아이용 짧은 문장"], "parent_note": "보호자용 정확한 설명",
                "sources": ["https://science.nasa.gov/earth/"] }],
  "planet_parent_note": "크기는 제곱근 비율, 거리는 비례하지 않음 …",
  "earth_layers": [{ "id": "crust", "name": "지각", "facts": [...], … }],
  "earth_parent_note": "…", "earth_sources": ["…"] }
```
과학 사실은 출처(NASA, National Geographic)를 함께 둔다. 아이용 단순화는 `*_parent_note`에 밝힌다.
