# DESIGN_SYSTEM

## 1. 원칙
1. **읽지 않아도 안다** — 모든 행동은 그림 + 캐릭터 음성 + 자막(보호자용). 아이용 텍스트 버튼 없음.
2. **틀려도 괜찮다** — 빨간 X·경고음·점수 없음. 부드러운 소리(`soft`)와 다시 해 볼 단서.
3. **크게, 멀리** — 터치 대상 72–96px(태블릿 기준), 휴대폰 하한 56px. 대상 간 간격 ≥ 2cqmin.
4. **한 번에 하나** — 화면당 행동 1개, 정답 후 입력 잠금 → 반응 → 자동 진행.

## 2. 토큰 (`src/block/style.css` `.kx-host`)
| 토큰 | 값 | 비고 |
|---|---|---|
| `--kx-primary` | 블록 `primaryColor` (기본 #4F7CFF) | 주요 강조, 마이크 버튼 |
| `--kx-secondary` | 블록 `secondaryColor` (기본 #FFB547) | 보조 강조 |
| `--kx-ink` | #23264A | 글자 |
| `--kx-sky1/2/3` | #1B2A6B / #5B4BB7 / #F6A8C8 | 홈 하늘 그라데이션 |
| `--kx-ground`, `--kx-ground2` | #7ED6B0 / #3FAE8C | 홈 땅 |
| `--kx-radius` | 28px | 카드·버튼 |
| `--kx-shadow` | 바닥 그림자 + 확산 그림자 | 누를 수 있는 물체 표시 |
| `--kx-font`, `--kx-font-head` | 식스샵 전역 `--font-family-body/heading` → Pretendard → 시스템 | `fontMode=pretendard`면 Pretendard 우선 |

## 3. 레이아웃
- 무대 `.kx-stage`: `container-type: size; container-name: kxstage`. 크기는 `cqmin/cqw/cqh` + `clamp(px)`로 정의.
- 표시 모드(`displayMode`): `fullscreen`(뷰포트 고정, 사이트 헤더/푸터 위) / `inline`(페이지 섹션 안).
- 컨테이너 쿼리:
  - `(aspect-ratio < 1)` 세로: 캐릭터 상단 축소, 작업 영역 세로 배치, 선택지 가로 줄.
  - `(max-height: 520px)` 낮은 가로(휴대폰 가로): 장보기 진열대 2열, 과일 `clamp(58px, 13cqmin, 80px)`.
- HUD: 좌상 홈, 우상 다시 듣기 + 마이크, 우하 보호자(흐리게, 52px — 아이 대상 아님).
- 블록 여백 RANGE 8개(PC/모바일 상하좌우), 브레이크포인트 768/1024(디자인 가이드).

## 4. 컴포넌트
| 컴포넌트 | 클래스 | 크기 |
|---|---|---|
| HUD 버튼 | `.kx-hud-btn` | `clamp(64px, 12cqmin, 96px)` 원형 |
| 선택 카드 | `.kx-choice` | 최소 `clamp(96px, 18cqmin, 180px)` |
| 장소(홈 건물) | `.kx-place` | `clamp(180px, 46cqmin, 420px)` 폭(대형) |
| 제안 그림 | `.kx-suggest .kx-sg-art` | 원형 흰 배경 |
| 말풍선 | `.kx-bubble` | `clamp(16px, 3.4cqmin, 30px)` 굵게 |
| 드래그 물체 | `[data-drag]` | `touch-action: none`, 들면 확대 + 그림자 |
| 계획 영역 | `.kx-place.kx-planned` | 회색 + 공사 콘 |

상태 표현: `.kx-glow`(힌트 강조), `.kx-selected`(탭 선택), `.kx-drop-hover`, `.kx-counted`, `.kx-used`, `.kx-correct`(초록 배경).

## 5. 모션
- 기본 지속 300ms 내외, 튕김 `cubic-bezier(.3,1.5,.5,1)`.
- `animationLevel`: `low` / `normal` / `rich`. OS `prefers-reduced-motion`이 켜져 있으면 자동으로 `low`.
- 손가락 시범(`demoHand`)은 힌트 2단계에서만.

## 6. 소리
WebAudio 합성: tap, pop, snap, success, soft, whoosh, count, fuel, launch, sparkle. 날카로운 경고음 없음. BGM 기본 꺼짐.

## 7. 캐릭터
상태별 표정/입 모양은 SVG + `data-state` CSS로 전환. 사용자 이미지 사용 시 상태별 이미지 → 기본 이미지 → 내장 SVG 순으로 대체.
