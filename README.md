# G2 양방향 통역 (Even G2 · Soniox two_way)

Even Realities **G2 스마트 안경**용 **한국어 ⇄ 18개 언어 양방향 실시간 통역 앱**입니다.
Soniox 실시간 WebSocket(`two_way`)으로 대화를 듣고, 내가 한국어로 말하면 안경 렌즈에
**한국어 원문 + 외국어 번역문 + 바로 아래 줄 `▶ 한글 발음`**을 띄워 그대로 읽을 수 있게 합니다.
상대가 한 말은 렌즈에 **상대 언어 원문 + `→ 한국어 번역`**을 함께 표시합니다(v0.1.3).

지원 언어(상대 언어 선택): **영어 · 베트남어 · 일본어 · 중국어 · 러시아어 · 우크라이나어 · 필리핀어(Tagalog) ·
태국어 · 인도네시아어 · 말레이어 · 스페인어 · 프랑스어 · 독일어 · 이탈리아어 · 포르투갈어 · 아랍어 · 힌디어 · 튀르키예어**.
18개 언어 모두 실제 Soniox `two_way`(ko ⇄ 각 언어) 세션과 TTS REST 호출이 수락되는 것을 확인했습니다(2026-12-18, `npm run smoke` 계열 스크립트).

**v0.1.1 `듣기 자동 감지`**: 켜면(기본값) 듣는 동안에는 상대가 **영어·베트남어·일본어 등 어떤 언어로 말해도**
자동으로 알아듣고 한국어 자막으로 보여줍니다(`one_way → ko`). 안경을 탭해 말할 때만 설정한 상대 언어로
번역하고 `▶ 한글 발음`을 붙입니다(`two_way ko ⇄ X`). 끄면 예전처럼 단일 `two_way` 세션 하나로 동작합니다.
한글 발음은 선택 입력인 무료 **Gemini API 키**가 있으면 자연스럽게, 없어도 기본 규칙(일본어 가나→한글, 베트남어, 영어 주요 단어)으로 동작합니다.

**v0.1.5 무음 자동 차단 (요금 절약) + 남자 목소리 4종 선택**

- **무음 자동 차단 (VAD)**: 설정에 `무음 자동 차단 (요금 절약)` 토글을 추가했고 **기본값은 켜짐**입니다.
  안경 마이크의 `pcm_s16le` 16 kHz 모노 소리를 32 ms/ms 기준 RMS dBFS로 재어, 주변에 말소리가 없으면
  Soniox 스트림으로 보내지 않습니다. 말이 시작되면 **직전 0.7초 프리롤(ring buffer)**을 함께 보내
  첫 음절이 잘리지 않게 하고, 목소리가 작아진 뒤 **1.8초 행오버**까지는 이어서 보내 말 사이의 자연스러운 쉼이 끊기지 않습니다.
  소음 바닥(noise floor)을 적응적으로 추적해 조용한 방·주머니 속 무음뿐 아니라 카페·거리의 꾸준한 소음도
  깊이에 따라 문턱이 올라가 차단됩니다(기본 문턱 −46 dBFS, 최대 −30 dBFS, 소음 바닥 +9 dB).
  무음 차단 중에는 휴대폰 상태가 `대기 중(무음 차단) · …`로 바뀌고 말이 시작되면 `듣는 중 · …`로 돌아옵니다.
  `일시정지/다시 시작`, 듣기⇄말하기 전환, 설정 저장 때 VAD 버퍼를 깨끗이 비웁니다. 기존 5초 ping은 계속 나가
  소켓이 유휴로 끊기지 않습니다(오디오 없이 ping만 32초 유지 실측 확인).
- **남자 목소리 여러 가지**: v0.1.4의 남자 목소리는 전부 중년 내레이터 톤(기본 영어 `Daniel`은 Soniox에서
  “Low British baritone … documentaries”로 소개)이라 “너무 나이 든 목소리”라는 피드백을 받아, Soniox `tts-rt-v2`
  목록(200개 음성: 남 119 · 여 81, 2026-12-29 실조회)의 **age: young** 음성을 중심으로 **남자 1~4 + 여자** 프로필을 만들었습니다.
  - 기본값은 **남자 1 (젊고 밝음 · 기본)** — 영어 `Bryce`(young American, bright), 베트남어 `Rizky`(young Indonesian, energetic/bright),
    일본어 `Haruto`(young Japanese, friendly/energetic/bright) 등 젊은 남자 목소리로 매핑했습니다.
  - **남자 2 (차분하고 부드러움)** `Shane`·`Sota`·`Bayu`…, **남자 3 (경쾌하고 활기찬)** `Rohan`·`Aiman`·`Kirill`…,
    **남자 4 (깊고 안정적)** `Freddie`·`Riku`·`Guillermo`…, **여자 목소리 (밝고 친근함)** 는 v0.1.4 `FEMALE_TTS_VOICE` 그대로입니다.
  - 설정의 `목소리` 선택 오른쪽 **`🔊 미리 듣기`** 버튼으로 현재 상대 언어의 짧은 예문을 고른 Soniox 목소리로 들어볼 수 있습니다
    (같은 목소리·문장은 캐시되어 다시 과금되지 않음). 선택한 언어에서 실제 어떤 음성이 쓰이는지 `#voice-hint`에 표시됩니다.
  - 기존 저장 설정은 자동 이전됩니다: v0.1.4 `voiceGender: 'female'` → 여자 목소리, `'male'`/미설정 → 기본 남자 1. 고급 설정의
    `읽어주기 목소리` 직접 지정(`ttsVoice`)은 여전히 모든 프로필보다 우선합니다.
  - 18개 언어 × 5개 프로필 = **90개 조합 전부** 실제 TTS 요청으로 HTTP 200 + `audio/mpeg` + mp3 + CORS `*` 확인,
    모든 음성 ID가 `tts-rt-v2` 목록에 해당 성별로 존재함을 확인했습니다(`npm run smoke:tts`, 2026-12-29).

**v0.1.4 목소리 성별 선택 + 발화 블록 사이 한 줄 띄움**

- 설정의 `읽기 속도` 바로 아래에 **`목소리`** 선택(`남자 목소리` / `여자 목소리`)을 추가했습니다.
  기본값은 **남자 목소리**이고, 고르는 즉시 저장·반영되며 다음 읽어주기부터 바뀝니다(스트림 재연결 없음).
  18개 언어 각각에 **남성 목소리(`MALE_TTS_VOICE`)와 여성 목소리(`FEMALE_TTS_VOICE`)** 를 매핑했고,
  실제 Soniox TTS REST 호출 36개(18개 언어 × 남/여) 전부 **HTTP 200 + mp3 + CORS `*`** 를 확인했습니다(2026-12-18).
  고급 설정의 직접 목소리 이름(`ttsVoice`)을 채우면 그 이름이 성별 선택보다 우선합니다.
  기본 목소리 매핑은 아래 표 참고 — 언어별로 그 언어에 맞는 액센트의 목소리를 고르고, 해당 성별의 현지 액센트 목소리가
  없는 언어는 가장 가까운 지역의 같은 성별 목소리로 대체합니다(아래 “남자/여자 목소리 매핑” 참고).
- 안경 렌즈 듣기 화면에서 **발화 블록 사이에 빈 줄 한 줄**을 넣어 문장(블록)마다 한 칸씩 띄어 보이게 했습니다.
  빈 줄도 9줄 본문에 포함해 계산하고, 화면 맨 위·맨 아래에 빈 줄이 남지 않게 정리합니다.

**v0.1.3 상대 말 원문 + 번역 동시 표시**

- 렌즈 듣기 화면에서 상대가 한 말을 **상대 언어 원문 + `→ 한국어 번역`** 한 블록으로 표시합니다.
  원문이 길면 최대 3줄까지만 위에 보여 주고 번역은 줄 제한 없이 아래에 붙습니다.
- 번역이 아직 도착하지 않은 중간 인식 순간에는 원문만 먼저 표시하고, 원문 없이 번역만 온 경우에는
  `→ 번역`만 표시합니다. 둘 다 비어 있는 대기 중에는 `…`로 표시합니다.

**v0.1.2 실기 피드백 수정**

1. **일시정지/재개가 즉시 반응**: 버튼·상태는 누른 순간 바뀌고, 소켓은 그 자리에서 닫힙니다.
   안경 BLE 마이크 끄기(최대 4초)는 화면 뒤에서 마무리하고, 연타해도 늦게 끝난 이전 동작이
   새 상태를 덮어쓰지 않습니다(세대 카운터로 오래된 콜백 무시).
2. **폰으로 읽어주기가 실제로 소리 남**: Even 앱 안드로이드 WebView에는 `window.speechSynthesis`가
   없습니다. 그래서 폰 내장 음성이 없는 화면에서는 **Soniox TTS**(`POST https://tts-rt.soniox.com/tts`,
   `tts-rt-v2`, mp3)로 만들어 `<audio>`로 재생합니다. 내장 음성이 있는 기기에서는 무료 내장 음성을 먼저 쓰고,
   내장 음성이 없거나 시작하지 못할 때만 Soniox로 넘어갑니다. 첫 터치에서 공용 `<audio>`를 미리 깨워
   자동 읽어주기도 자동 재생 정책에 막히지 않게 했습니다. Soniox TTS는 **생성 음성 약 $0.70/시간**이
   본인 Soniox 계정에 청구되며, 앱 화면에도 그렇게 표시합니다.
3. **내 말(한국어)이 화면에서 빨리 사라지지 않음**: 렌즈에서 내 말은 `한국어 원문 → 외국어 번역 → ▶ 한글 발음`
   세 부분이 한 블록으로 유지되고, 번역이 도착해도 한국어를 덮어쓰지 않습니다. 말하기가 자동으로
   듣기로 돌아가도 블록은 그대로 남아 다음 말이 쌓여 위로 밀릴 때까지 사라지지 않습니다.
   Soniox 응답에 원문 중간 토큰이 빠진 메시지가 와도 한국어 줄이 깜빡이지 않도록 했습니다.
4. **상대 언어 18개로 확장**: 중국어 `zh`·러시아어 `ru`·우크라이나어 `uk`·필리핀어 `tl`을 포함해
   주요 국가 언어를 한 드롭다운에 담았습니다. 중국어는 사전 기반, 러시아어·우크라이나어는 키릴 문자 규칙,
   스페인어·이탈리아어·포르투갈어·독일어·프랑스어·튀르키예어·필리핀어·인도네시아어·말레이어는 라틴 문자 규칙으로
   **기본 `▶ 한글 발음`**을 만들고, Gemini 키를 넣으면 모든 언어에서 더 자연스러운 발음을 받습니다.

```
안경 마이크 (PCM 16 kHz) ─▶ Even 앱 WebView (이 앱) ─▶ Soniox WS (two_way, ko⇄X)
                                   ▲                              │ 토큰(원문+번역)
                                   └───────────────◀──────────────┘
                              번역문 + 한글 발음(선택: Gemini / 기본 규칙)
                                   ├─▶ 안경 렌즈 576×288 (textContainerUpgrade, 2 컨테이너)
                                   └─▶ 휴대폰 화면 (대화 기록 · 상대에게 크게 보여주기 · 읽어주기)
```

## 사용법

| 조작 | 동작 |
| --- | --- |
| 안경 한 번 탭 (또는 폰의 모드 버튼) | `듣는 중 · 탭: 말하기` → `● 말하세요 · 탭: 끝` 전환 (듣기 자동 감지가 켜져 있으면 세션 설정이 `one_way → ko` ⇄ `two_way ko ⇄ X`로 바뀌며, 그 사이 마이크 소리는 버퍼에 담았다가 새 세션이 열리면 바로 보내 말 첫머리가 잘리지 않음) |
| 말하기 모드에서 한국어로 말함 | 내가 한 한국어가 위에 남고, 외국어 번역문이 실시간으로 흐르며, 문장이 끝나면 아래 `▶ 한글 발음`이 붙음 (세 줄이 한 블록으로 유지) |
| 말을 멈춤 | 문장이 끝나고 번역·발음이 준비되면 약 2초 뒤 **자동으로 듣기 모드 복귀** (다시 탭하면 즉시 복귀) |
| 안경 두 번 탭 | 앱 종료 (시스템 종료 확인 창, `shutDownPageContainer(1)`) |
| 상대가 말함 | 렌즈에 상대 **원문 + `→ 한국어 번역`**이 한 블록으로 최근 9줄까지 쌓임 (원문은 최대 3줄, 번역이 아직 없으면 원문만 표시, 블록 사이에 빈 줄 한 줄. 말하기 모드 중 상대가 말을 시작해도 자동으로 듣기로 복귀) |
| 폰 `🔊 읽어주기` | 내 마지막 외국어 번역을 소리로 읽음. 폰 내장 음성이 있으면 무료로, 없으면(Even 앱 Android WebView) Soniox 음성을 설정한 **남자 1~4 / 여자 목소리**로 읽음 (약 $0.70/시간 과금) |
| 설정 `🔊 미리 듣기` | 고른 목소리로 현재 상대 언어의 짧은 예문을 읽어 목소리를 미리 들어 봄 (같은 목소리는 캐시) |
| 폰 `크게 보기` | 외국어 문장 + 한글 발음을 화면 가득 크게 표시 (상대에게 보여주기) |
| 폰 `일시정지` | 누른 즉시 버튼이 `다시 시작`으로 바뀌고 Soniox 스트림이 닫혀 과금 중단(마이크 끄기는 백그라운드). `다시 시작`/안경 탭으로 바로 재연결 |

### 안경 렌즈 화면

- 상태줄(맨 윗줄): `듣는 중 · 탭: 말하기` / `● 말하세요 · 탭: 끝` / `일시정지 · 탭: 다시 시작` / `연결 중…` / `오류 · 휴대폰 화면 확인`
- 본문(9줄):
  - 듣기: 상대 말은 **원문 + `→ 한국어 번역`** 한 블록으로 누적(원문이 길면 최대 3줄, 번역이 아직 없으면 원문만). 내 말 블록(**한국어 원문 + 외국어 + `▶ 한글 발음`**)도 대화 순서대로 남음. **블록 사이에는 빈 줄 한 줄**이 들어가 문장마다 한 칸씩 띄어 보임(빈 줄도 9줄 안에 포함, 맨 앞/뒤 빈 줄은 제외)
  - 말하기: 내 말 한 블록만 **한국어 원문 → 외국어 문장 → `▶ 한글 발음`** 순서로 표시. 문장이 끝나고 듣기로 돌아가도 블록은 지워지지 않음
  - 줄이 모자라면 읽기에 필요한 외국어·발음 줄이 우선이고, 한국어는 남는 줄만큼만 위에 붙습니다(최대 3줄)

예시 (상대가 "Where is the station?"이라고 말한 경우):

```
Where is the station?
→ 역이 어디예요?
```

예시 (두 사람의 말이 이어질 때 — 블록 사이 빈 줄 한 줄):

```
Where is the station?
→ 역이 어디예요?

저는 한 시간 정도 걸을 거예요.
I'll walk for about 1 hour.
▶ 아일 워크 포 어바웃 1 아워.
```

예시 (한국어 "저는 한 시간 정도 걸을 거예요."):

```
저는 한 시간 정도 걸을 거예요.
I'll walk for about 1 hour.
▶ 아일 워크 포 어바웃 1 아워.
```

## 설정 (휴대폰 화면 → 설정)

| 항목 | 기본값 | 설명 |
| --- | --- | --- |
| 상대 언어 | 영어 | 18개 언어: 영어·베트남어·일본어·중국어·러시아어·우크라이나어·필리핀어·태국어·인도네시아어·말레이어·스페인어·프랑스어·독일어·이탈리아어·포르투갈어·아랍어·힌디어·튀르키예어 (Soniox `language_b`, 한국어는 항상 `language_a`) |
| 듣기 자동 감지 | 켜짐 | 켜면 듣는 동안 모든 언어(영어·현지어 등)를 자동 감지해 **한국어로** 번역(`one_way → ko`, `language_hints ["ko", 상대 언어, "en"]`). 탭해서 말할 때는 상대 언어로 번역(`two_way`). 끄면 항상 `two_way ko ⇄ 상대 언어` 하나로 동작 |
| Soniox API 키 (필수) | — | `console.soniox.com`에서 발급. 이 기기의 Even 앱 저장소에만 저장. 코드·빌드물에 절대 포함하지 않음 |
| Gemini API 키 (선택·무료) | — | `aistudio.google.com/apikey`에서 무료 발급. 내 말의 번역문마다 자연스러운 `▶ 한글 발음`을 생성. 번역문 텍스트만 Google로 보내며 **음성은 보내지 않음** |
| 안경에 내 말 표시 | 켜짐 | 끄면 안경에는 상대 자막만, 내 말은 폰 화면에만 표시 |
| 자동으로 읽어주기 | 꺼짐 | 내 문장이 끝나면 외국어 번역을 자동으로 읽음 (내장 음성 → 없으면 Soniox) |
| 읽기 속도 | 0.9 | 0.5 ~ 1.5 (Soniox 음성은 0.7 ~ 1.3으로 맞춰 전달) |
| 목소리 | 남자 1 (젊고 밝음 · 기본) | `남자 1 (젊고 밝음 · 기본)` / `남자 2 (차분하고 부드러움)` / `남자 3 (경쾌하고 활기찬)` / `남자 4 (깊고 안정적)` / `여자 목소리 (밝고 친근함)`. 읽어주기(Soniox 음성)의 목소리. 고르는 즉시 반영·저장, 옆의 `🔊 미리 듣기`로 확인. 휴대폰 내장 음성이 있는 기기에서는 기기 음성을 씁니다 |
| 무음 자동 차단 (요금 절약) | 켜짐 | 켜면 무음(0.7초 프리롤 + 1.8초 행오버, 적응형 RMS 문턱)을 Soniox로 보내지 않아 대기 시간 과금을 줄임. 상태 표시 `대기 중(무음 차단)`. 끄면 모든 소리를 계속 보냄 |
| 고급: 읽어주기 목소리 | 비움(성별 설정 따름) | Soniox 음성 이름 직접 지정. 비우면 위 `목소리` 선택에 맞는 언어별 기본 음성(아래 매핑표). 이름을 넣으면 성별 선택보다 우선. 다른 목소리는 Soniox 콘솔의 Voices 목록 참고 |
| 마이크 | 안경 마이크 | 안경 마이크 / 휴대폰 마이크 |
| 고급: Soniox 모델 | `stt-rt-v6` | 보통 변경 불필요 |
| 고급: Gemini 모델 | `gemini-flash-lite-latest` | 보통 변경 불필요 |

### 목소리 프로필 매핑 (Soniox `tts-rt-v2`, v0.1.5 · 2026-12-29 실호출 확인)

Soniox 목소리 목록(`GET https://api.soniox.com/v1/shared-voices?model=tts-rt-v2`)은 200개(남 119 · 여 81)이고,
모든 목소리가 60여 개 지원 언어를 말할 수 있습니다. v0.1.5는 5개 프로필(남자 1~4 + 여자) × 18개 언어 = 90개 조합 전부를
`POST https://tts-rt.soniox.com/tts`에 넣어 200 + `audio/mpeg` + mp3 + CORS `*`로 응답하는 것을 확인했습니다(`npm run smoke:tts`).
같은 스크립트가 90개 음성 ID 모두 `tts-rt-v2` 공유 목록에 해당 성별(`gender`)로 존재하는지도 확인합니다(0개 누락).

프로필 라벨은 Soniox 메타데이터(`age`, `style`)를 바탕으로 한 것입니다:

| 프로필 | Soniox 메타데이터 요약 |
| --- | --- |
| **남자 1 (젊고 밝음 · 기본)** | young 위주 · bright/energetic/friendly (영어 `Bryce`: young American, confident/soft/bright) |
| **남자 2 (차분하고 부드러움)** | calm/soft/friendly (영어 `Shane`: young American, friendly/calm/soft) |
| **남자 3 (경쾌하고 활기찬)** | energetic/expressive/bright (영어 `Rohan`: young Indian-English, energetic/playful/bright) |
| **남자 4 (깊고 안정적)** | deep/steady/calm (영어 `Freddie`: young British, deep/friendly/smooth/calm) |
| **여자 목소리 (밝고 친근함)** | v0.1.4 여성 매핑 그대로 (영어 `Emma`: young British, bright/friendly/energetic) |

| 언어 | 남자 1 (젊고 밝음·기본) | 남자 2 (차분) | 남자 3 (활기) | 남자 4 (깊고 안정) | 여자 |
| --- | --- | --- | --- | --- | --- |
| 영어 `en` | `Bryce` | `Shane` | `Rohan` | `Freddie` | `Emma` |
| 베트남어 `vi` | `Rizky` | `Bayu` | `Aiman` | `Gilang` | `Huong` |
| 일본어 `ja` | `Haruto` | `Sota` | `Yuto` | `Riku` | `Aoi` |
| 중국어 `zh` | `Wei` | `Haoran` | `Zihan` | `Haoran` | `Meilin` |
| 러시아어 `ru` | `Vadim` | `Andrei` | `Kirill` | `Vadim` | `Yana` |
| 우크라이나어 `uk` | `Bohdan` | `Taras` | `Bohdan` | `Taras` | `Yana` |
| 필리핀어 `tl` | `Rizky` | `Bayu` | `Aiman` | `Gilang` | `Reyna` |
| 태국어 `th` | `Rizky` | `Bayu` | `Aiman` | `Gilang` | `Sari` |
| 인도네시아어 `id` | `Rizky` | `Bayu` | `Aiman` | `Gilang` | `Sari` |
| 말레이어 `ms` | `Aiman` | `Bayu` | `Rizky` | `Gilang` | `Nurul` |
| 스페인어 `es` | `Emilio` | `Sergio` | `Damian` | `Guillermo` | `Lucia` |
| 프랑스어 `fr` | `Julien` | `Mathieu` | `Baptiste` | `Antoine` | `Celine` |
| 독일어 `de` | `Stefan` | `Jonas` | `Matthias` | `Tobias` | `Annika` |
| 이탈리아어 `it` | `Marco` | `Riccardo` | `Alessandro` | `Massimo` | `Giulia` |
| 포르투갈어 `pt` | `Diogo` | `Bernardo` | `Thiago` | `Rui` | `Juliana` |
| 아랍어 `ar` | `Yousef` | `Faisal` | `Karim` | `Faisal` | `Rania` |
| 힌디어 `hi` | `Nikhil` | `Aman` | `Kabir` | `Aarav` | `Priya` |
| 튀르키예어 `tr` | `Bryce` | `Shane` | `Rohan` | `Freddie` | `Emma` |

- 남성 현지 액센트 목소리가 없는 언어는 가까운 지역의 남성 목소리로 대체합니다: 베트남어·필리핀어·태국어 남성 → 인도네시아/말레이 남성
  (`Rizky`·`Bayu`·`Aiman`·`Gilang`), 튀르키예어 남성 → 영어 남성, 러시아어·우크라이나어 여성 → `Yana`.
- 목록이 작은 언어는 프로필 간 음성이 일부 겹칩니다: 중국어 남성 3종(`Wei`·`Haoran`·`Zihan`), 러시아어 남성 3종(`Vadim`·`Andrei`·`Kirill`),
  우크라이나어 남성 2종(`Bohdan`·`Taras`), 아랍어 남성 3종(`Yousef`·`Faisal`·`Karim`). 그래도 해당 언어에서 고를 수 있는 서로 다른 목소리는 모두 담았습니다.
- v0.1.5 기본 남자 목소리(영어 `Bryce`, 베트남어 `Rizky`, 일본어 `Haruto`)로 만든 음성을 Soniox STT로 되받아 적어
  원어 발음을 확인했습니다: `I'll walk for about an hour.` → 그대로 인식·한국어 번역, `Tôi sẽ đi bộ khoảng một giờ.` → 그대로 인식,
  `一時間ほど歩きます。` → 그대로 인식.
- 대체 목소리도 원어 발음이 통하는지는 v0.1.4에서 TTS→STT 왕복으로 확인했습니다(베트남어·필리핀어·태국어·러시아어·우크라이나어·튀르키예어).

### `▶ 한글 발음` 동작 방식

1. **Gemini 키가 있으면**: 문장이 끝나고 번역문이 안정되면(약 0.7초) 번역문 텍스트만 Gemini에 보내
   `{"pronunciation": "..."}` JSON으로 한글 발음을 받아 로컬 기본 발음 위에 덮어씁니다(문장별 캐시).
   - 요청: `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`
     헤더 `x-goog-api-key`, `generationConfig.responseMimeType = application/json` + `responseSchema`.
   - 429(무료 한도)·네트워크 오류 시에는 기본 발음으로 유지하고 폰 화면 하단에 안내를 띄웁니다.
2. **Gemini 키가 없어도** 기본 규칙으로 동작 (참고용):
   - **일본어**: 가나 → 한글 음차 (`こんにちは` → 콘니치와, `ありがとうございます` → 아리가토-고자이마스, `コーヒー` → 코-히-, `がっこう` → 갓코-, は/へ 조사 → 와/에). 한자는 읽을 수 없어 `?`로 표시.
   - **베트남어**: 음절(초성+모음군+종성) → 한글 (`Xin chào` → 신 짜오, `Cảm ơn` → 깜 언, `Bao nhiêu tiền?` → 바오 니에우 띠엔?). 성조 부호는 한글로 표기하지 않음.
   - **영어**: 주요 여행 단어 사전(~200단어) + 글자 규칙 (`I'll take a taxi.` → 아일 테이크 어 택시.).
   - **중국어**: 여행·생활 단어 사전(약 180항목)을 긴 단어 우선으로 맞춰 읽음 (`你好` → 니하오, `多少钱？` → 둬사오치엔?). 사전에 없는 글자는 `?`.
   - **러시아어·우크라이나어**: 키릴 문자 규칙 (`Привет` → 프리벳, `Спасибо` → 스파시보, `Добрий день` → 도브르이 덴). 연음 기호는 생략.
   - **스페인어·이탈리아어·포르투갈어·독일어·프랑스어·튀르키예어·필리핀어·인도네시아어·말레이어**: 라틴 문자 규칙 + 한국어 음절 조합 (`꽌토`, `봉주르`, `사라맛`, `콴투`).
   - **태국어·아랍어·힌디어**는 글자→소리 규칙을 두지 않아 기본 발음이 비어 있고, Gemini 키가 있을 때만 `▶` 줄이 나옵니다.

### G2 글꼴 확인 결과 (`@evenrealities/pretext` 0.1.4 기준)

- 베트남어 성조 문자 134자 전부 폭 > 0 → **베트남어 성조 부호 표시 가능**
- 히라가나/가타카나 182/192 (일부 고어·희귀 기호만 없음), 한자 표본 492/500 → **일본어 표시 가능**
- 한글·영어·기호(`▶`, `●`, `…`, `→`) 표시 가능. 태국 문자는 0(이 앱 대상 언어 아님)
- 다만 안경 실물 펌웨어 글꼴은 `pretext` 예측과 미세 차이가 있을 수 있어 최종 확인은 실안경 권장
  (정확한 원문은 항상 폰 화면 카드에도 함께 표시됨)

## 프로젝트 구조

```
g2-translator/
├── index.html              휴대폰 화면 (상태·모드·보여주기 카드·대화·설정·렌즈 미리보기)
├── app.json                Even Hub 매니페스트 (SDK 0.0.16, g2-microphone/phone-microphone/network)
├── package.json            dev/build/typecheck/test/preview/qr/pack/simulate 스크립트
├── vite.config.ts          base: './' (어느 호스팅 하위 경로에서도 동작)
├── tsconfig.json
├── public/icon.png         24×24 그레이스케일 아이콘
├── scripts/
│   ├── soniox-smoke.mjs    실키로 Soniox 실시간 통역 프로토콜만 확인 (키는 환경변수로만)
│   └── tts-smoke.mjs       실키로 Soniox TTS(tts-rt-v2, mp3) 18개 언어 × 남/여 목소리 36개 실제 생성·CORS 확인
├── src/
│   ├── main.ts             진입점: 듣기⇄말하기 모드, 자동 종료, 스트림·마이크·발음 연결
│   ├── glasses.ts          Even Hub SDK 브리지 래퍼(직렬 큐) + 브라우저 미리보기 대체 구현
│   ├── lens.ts             렌즈 본문 렌더링(줄바꿈, 상대 원문+→ 번역, ▶ 한글 발음, 블록 사이 빈 줄, 최근 9줄)
│   ├── soniox.ts           Soniox WS 클라이언트(서브프로토콜 인증, two_way, 5초 ping, 재연결)
│   ├── transcript.ts       Soniox 토큰 → 발화(나/상대) 정리
│   ├── pronounce/
│   │   ├── index.ts        로컬 발음 라우팅 + Gemini 요청·캐시 관리(Pronouncer)
│   │   ├── ja.ts           일본어 가나 → 한글
│   │   ├── vi.ts           베트남어 → 한글
│   │   ├── zh.ts           중국어(간체) 단어 사전 → 한글
│   │   ├── cyrillic.ts     러시아어·우크라이나어 → 한글
│   │   ├── latin.ts        스페인어·이탈리아어·포르투갈어·독일어·프랑스어·튀르키예어·필리핀어·인도네시아어·말레이어 → 한글
│   │   ├── jamo.ts         음소 → 한글 음절 조합(공용)
│   │   └── en.ts           영어 → 한글
│   ├── gemini.ts           Gemini generateContent 요청/파싱/오류 처리
│   ├── speech.ts           읽어주기: 폰 내장 음성 → 없으면 Soniox TTS(REST→<audio>), 남자 1~4·여자 목소리 프로필 매핑, 미리 듣기 예문, 자동 재생 unlock
│   ├── vad.ts              무음 자동 차단(SilenceGate): RMS dBFS 적응형 문턱, 0.7초 프리롤, 1.8초 행오버
│   ├── settings.ts         설정 모델·검증·기본값 (voiceProfile·silenceGate, v0.1.4 voiceGender 이전)
│   ├── languages.ts        지원 언어 정의(en/vi/ja)
│   ├── hangul.ts           한글 음절 조합 유틸
│   ├── ui.ts               휴대폰 UI 렌더링/이벤트
│   └── styles.css
├── tests/
│   ├── transcript.test.ts  토큰→발화(양방향)
│   ├── soniox.test.ts      설정/인증/핑/재연결/치명 오류
│   ├── lens.test.ts        렌즈 렌더링·줄바꿈·표시 옵션
│   ├── settings.test.ts    설정 검증
│   ├── pronounce.test.ts   가나/베트남어/영어 변환 + Gemini 요청·캐시
│   ├── app.flow.test.ts    happy-dom으로 듣기⇄말하기·자동 종료·일시정지 전체 흐름
│   ├── app.pause.test.ts   일시정지/재개 즉시 반영·연타 레이스
│   ├── app.tts.test.ts     speechSynthesis 없는 WebView에서 읽어주기(버튼·자동)
│   ├── speech.test.ts      Soniox TTS 폴백·캐시·오류 문구·audio unlock·목소리 프로필 매핑
│   ├── vad.test.ts         무음 차단: 무음 버림·프리롤·행오버·재차단·소음 적응·토글 끔 통과·reset
│   ├── app.gemini.test.ts  Gemini 키가 있을 때 ▶ 줄 업그레이드
│   └── live.soniox.test.ts (선택) 실제 Soniox 키로 두 방향 통역 end-to-end
└── .github/workflows/deploy.yml   GitHub Pages 자동 배포 (main 푸시 시)
```

## 빌드 · 검증

```bash
npm install
npm run typecheck      # tsc --noEmit
npm test               # vitest (93개 테스트 + 2 skip; live 테스트는 키 없으면 skip)
npm run build          # tsc --noEmit && vite build → dist/
npm run pack           # dist + app.json → g2-translator.ehpk (min_app_version 2.2.10 스탬프)
```

선택: 실제 키로 Soniox 프로토콜/통역 확인 (`SONIOX_API_KEY`는 환경변수로만 읽고 출력하지 않음)

```bash
SONIOX_API_KEY="$SONIOX_API_KEY" node scripts/soniox-smoke.mjs
SONIOX_API_KEY="$SONIOX_API_KEY" npm run smoke:tts   # TTS 18개 언어 × 5개 목소리 프로필 90개 200·mp3·CORS + 음성 ID 존재 확인
# 16kHz s16le 모노 PCM 파일(en.pcm/ko.pcm/ja.pcm/vi.pcm)을 준비한 뒤 전체 파이프라인 확인:
SONIOX_API_KEY="$SONIOX_API_KEY" SONIOX_SMOKE_DIR=/abs/dir npx vitest run tests/live.soniox.test.ts
```

## 실제 폰·안경에서 실행하기

### 방법 A — 정적 HTTPS 호스팅 + QR 스캔 (컴퓨터 없이, 개인용으로 가장 간단)

1. `npm run build`로 만든 `dist/` 폴더를 그대로 정적 호스팅에 올립니다.
   - **Cloudflare Pages**: 저장소 연결(Build command `npm run build`, Output `dist`) 또는 `dist/` 직접 업로드
   - **GitHub Pages**: 저장소에 푸시하면 `.github/workflows/deploy.yml`이 빌드·배포. (또는 `dist/` 내용을 `gh-pages` 브랜치에 올림)
2. 호스팅된 **HTTPS 주소**의 QR을 만듭니다: `npx evenhub qr --url https://<주소>/ --https --external` (또는 아무 QR 생성기)
3. Even 앱 **개발자 모드 활성화** (공식 문서: Hardware → Enable Developer Mode)
   - 휴대폰 Even 앱을 설치·회원가입한 **같은 계정**으로 `hub.evenrealities.com/login`에 로그인
   - Even 앱을 **강제 종료(최근 앱에서 밀어 지우기)** 후 다시 실행
   - **Even Hub 탭 우측 상단**에 개발자 섹션(개발 허브)이 나타나고, 그 안에 **Scan(QR 스캔)** 버튼이 생김
4. Even 앱에서 **Even Hub 탭 → 개발자 섹션 → Scan**으로 QR을 찍으면 WebView가 그 URL을 열고 SDK 브리지가 주입되어 안경에 바로 뜹니다.
5. 앱이 열리면 폰 화면의 **설정**에 Soniox API 키(와 선택적으로 Gemini 키)를 넣고 **저장하고 다시 연결**.
6. Android: 마이크 권한 요청을 허용. 읽어주기는 폰 내장 음성이 있으면 그 음성으로, 없으면 Soniox 음성으로 읽습니다(키 필요).

> 공식 문서 기준으로 **QR 스캔(개발자 모드)에는 `evenhub pack`이나 개발자 포털 등록이 필요 없습니다.**
> "PWA as an alternative" 문서에서도 호스팅된 URL을 그대로 쓰는 방식을 안내합니다.
> 다만 QR 실행은 개발 미리보기 경로라 `app.json` 권한·네트워크 화이트리스트 검증이 일부 생략됩니다.
> 정식 설치형(`.ehpk`)로 배포하거나 권한 검증까지 확인하려면 방법 C를 쓰세요.

### 방법 B — 로컬 개발 서버 + QR (핫 리로드)

```bash
npm run dev -- --host 0.0.0.0 --port 5173 --strictPort   # 터미널 1
npx evenhub qr --url "http://<PC LAN IP>:5173"           # 터미널 2 → Even 앱 Scan
```

폰과 PC가 같은 네트워크(AP 격리 없음)여야 합니다. 브라우저 미리보기는 `http://localhost:5173`으로도 됩니다(렌즈 미리보기 클릭 = 한 번 탭).

### 방법 C — `.ehpk` 패키지 (개인 빌드/베타 배포)

```bash
npm run pack                              # g2-translator.ehpk (min_app_version 2.2.10)
npx evenhub login                         # Even 계정 로그인(대화형)
npx evenhub create g2-translator.ehpk --name "G2 양방향 통역" --tagline "한국어⇄외국어 실시간 통역" --icon public/icon.png
# 다음 버전:  npx evenhub upload g2-translator.ehpk -m "변경 내용"  →  npx evenhub promote 0.1.1 --to beta
```

패키지 빌드는 개발자 포털 계정이 필요하며, **Private(`Me → Apps → Private builds`)** 또는 베타 테스터로 설치합니다.
`app.json`의 `network.whitelist`가 패키지 빌드에서 실제로 적용됩니다.

## Soniox 연동 메모 (2026-12-18 문서 확인)

- 엔드포인트: `wss://stt-rt.soniox.com/transcribe-websocket`
- **인증**: 브라우저는 헤더를 못 붙이므로 **서브프로토콜** `new WebSocket(url, ['soniox-api-key', apiKey])` 사용.
  시작 메시지의 `api_key` 필드는 deprecated이며 **2027-01-15부터 거부**되므로 보내지 않습니다.
- 시작 메시지: `model: stt-rt-v6`, `audio_format: pcm_s16le`, `sample_rate: 16000`, `num_channels: 1`,
  `language_hints: ['ko', lang]`, `enable_language_identification: true`, `enable_endpoint_detection: true`,
  `translation: { type: 'two_way', language_a: 'ko', language_b: lang }`
- 5초마다 `{"type":"ping","id":n}` → `pong` 확인(12초 무응답이면 끊긴 연결로 보고 재연결), 20초 유휴 타임아웃 방지
- 종료 시 `""`(빈 텍스트 프레임) 전송 후 소켓 닫기. 치명 오류(400/401/402/403)는 재시도하지 않고,
  그 외 끊김은 0.5초→최대 15초 지수 백오프로 재연결
- 일시정지 시 스트림을 완전히 닫아 유휴 시간 과금을 피함. 한 스트림은 최대 300분 오디오
- **언어 지원 검증(2026-12-18)**: 18개 언어 모두 `two_way ko ⇄ X` 설정이 오류 없이 수락됨
  (`node scripts/soniox-smoke.mjs`), TTS도 18개 언어 모두 200 + mp3 (`npm run smoke:tts`).
  두 스크립트 모두 키는 환경변수로만 읽고 출력하지 않음.
- 실키 라이브 검증 결과(2026-12-18): en/vi/ja `two_way` 설정 모두 수락, 영↔한 실제 음성 양방향 번역,
  일↔한(`駅はどこですか？`→`역은 어디인가요?`), 베↔한(`Xin chào, tôi muốn đi sân bay.`→`안녕하세요, 공항에 가고 싶습니다.`) 확인,
  잘못된 키는 `401 unauthenticated` 프레임으로 와서 "API 키가 올바르지 않습니다" 안내 후 재시도하지 않음

### Soniox TTS (읽어주기 폴백, 2026-12-18 문서·실호출 확인)

- 엔드포인트: `POST https://tts-rt.soniox.com/tts` (REST, 요청→응답 한 번에 오디오)
- **인증**: 브라우저 fetch는 헤더를 쓸 수 있으므로 `Authorization: Bearer <SONIOX_API_KEY>`
  (WebSocket TTS는 `wss://tts-rt.soniox.com/tts-websocket` + 서브프로토콜 인증이나, 이 앱은 문장 하나를 읽는 용도라 REST가 단순함)
- 요청 본문: `{ model: 'tts-rt-v2', language: 'en|vi|ja|ko', voice, audio_format: 'mp3', sample_rate: 24000, speed, text }`
  (`speed` 0.7~1.3, `voice`는 모든 언어에 공통으로 쓸 수 있는 내장 목소리 이름)
- 응답: `audio/mpeg` MP3 24 kHz 모노. 헤더에 `access-control-allow-origin: *`,
  `access-control-allow-headers: Content-Type, Authorization` → WebView fetch → `Blob` → `<audio>` 재생 가능
- 실호출 검증(2026-12-18): en/ko/vi/ja 모두 **200 + audio/mpeg**, 영어 29,612 B 등 실제 오디오 바이트,
  잘못된 키는 **401**. (`npm run smoke:tts`)
- 남/여 목소리 매핑 검증(2026-12-18): `scripts/tts-smoke.mjs`가 `src/speech.ts`의 `MALE_TTS_VOICE`·`FEMALE_TTS_VOICE`를
  직접 읽어 18개 언어 × 남/여 36개 요청을 보내 전부 **200 + audio/mpeg + mp3 + CORS `*`** 확인.
- 목소리 목록 API: `GET https://api.soniox.com/v1/shared-voices?model=tts-rt-v2` (200개 — 남 119 · 여 81).
  같은 목소리가 60여 개 언어를 모두 말하며, 언어별 현지 액센트 태그가 붙어 있음(한국어·일본어·중국어·스페인어·프랑스어·독일어·이탈리아어·포르투갈어·브라질·아랍어·인도·슬라브·동남아 등).
- 과금: 토큰 기반, **생성 음성 약 $0.70/시간** (입력 $4.00/1M 토큰, 출력 오디오 $21.50/1M 토큰).
  같은 문장은 앱이 캐시해 다시 만들지 않음. 내장 음성이 되는 기기에서는 무료 내장 음성만 사용

## 알려진 한계 · 주의

- 기본 발음 규칙은 참고용입니다. 특히 **일본어는 한자가 섞이면 `?`**로 표시되고, **중국어는 사전에 없는 글자가 `?`**,
  러시아어·우크라이나어 연음, 프랑스어 어말 묵음 등은 근사적입니다. **태국어·아랍어·힌디어는 기본 발음이 없습니다.**
  자연스러운 발음은 무료 Gemini 키를 넣으면 모든 18개 언어에서 해결됩니다.
- Soniox `two_way`는 한국어와 선택한 언어 2개만 번역합니다. 제3의 언어는 원문만 인식됩니다(상대 말로 표시).
- 휴대폰 내장 TTS 음성은 기기에 설치된 음성에 따라 달라집니다. Even 앱의 Android WebView에는
  `speechSynthesis`가 없어서, 그 화면에서는 Soniox TTS(유료, 약 $0.70/시간)가 읽어줍니다.
  `목소리`(남자/여자) 선택은 Soniox 음성에만 적용되고, 휴대폰 내장 음성의 성별은 기기 설정을 따릅니다.
- Soniox 목소리 목록에 해당 성별의 현지 액센트 목소리가 없는 언어(베트남어·필리핀어·태국어 남성, 러시아어·우크라이나어 여성,
  튀르키예어 남/여)는 가장 가까운 같은 성별 목소리로 대체했습니다. 모두 200으로 재생되고 STT 왕복에서 원어로 인식되지만,
  액센트가 현지 발음과 다를 수 있습니다. 중국어·러시아어·우크라이나어·아랍어 남성은 목록이 작아 남자 프로필 간 음성이 일부 겹칩니다.
  고급 설정의 `읽어주기 목소리`에 다른 Soniox 목소리 이름을 넣어 바꿀 수 있습니다.
- 무음 자동 차단은 에너지(RMS) 기반이라 아주 작은 속삭임이나 아주 시끄러운 거리의 원거리 대화는 문턱에 따라 놓칠 수 있습니다.
  그런 상황에서는 설정에서 무음 자동 차단을 끄거나 말소리를 가까이 하면 됩니다. 무음으로 막는 동안에도 5초 ping은 계속 가
  연결이 유휴로 끊기지 않습니다.
- Even 앱이 백그라운드로 가면 WebView가 중단될 수 있습니다. 앱으로 돌아오면 `FOREGROUND_ENTER`에서 마이크를 다시 요청하고,
  스트림은 ping 타임아웃·재연결로 복구합니다.
- `app.json`의 `network` 화이트리스트는 `wss://stt-rt.soniox.com`, `https://generativelanguage.googleapis.com`,
  `https://tts-rt.soniox.com` 세 곳만 허용합니다.
- 안드로이드 WebView의 자동 재생 정책 때문에, 앱을 연 뒤 버튼(또는 화면)을 한 번 누르면 공용 `<audio>`를
  미리 깨워 둡니다. 그 전에는 자동 읽어주기가 첫 문장에서 막힐 수 있고, 그때는 폰에 안내가 뜨고
  `🔊 읽어주기`를 누르면 바로 읽습니다.

## 개인정보

- Soniox API 키·Gemini API 키는 **기기의 Even 앱 저장소에만** 저장되며 소스·`dist/`·`.ehpk`에 포함되지 않습니다.
- 마이크 음성은 앱이 열려 있고 마이크가 켜진 동안에만 Soniox로 전송됩니다.
- Gemini 키를 넣은 경우에도 **번역된 텍스트만** Google로 보내며 음성은 보내지 않습니다.
- 읽어주기에 Soniox 음성을 쓰는 경우에도 **번역문 텍스트만** Soniox TTS로 보내며, 마이크 음성은 보내지 않습니다.
