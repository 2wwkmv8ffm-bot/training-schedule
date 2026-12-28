# ZONE 인스타그램 홍보 키트

ZONE 앱(@pppaaarrrkkk0605)과 유챌린지(@uchallenge_) 인스타 홍보용 자료 모음.

## 아이폰에서 쓰는 법

### 1. 릴스 저장·캡션 복사 (폰용 페이지)
- 링크: https://claude.ai/artifact/L6Nxgv9w18wzi6cu1KV3kQ (본인만 열람 가능)
- 아이폰 **Safari**로 열고 claude.ai에 로그인 → 공유 버튼 → **"홈 화면에 추가"** → 앱처럼 아이콘이 생김
- 또는 **Claude 앱**에서 바로 열기
- 카드마다 ▶ 재생 / 영상 저장 / 캡션 복사 / 올렸어요 체크
- 이 페이지의 원본은 `phone-kit.html`

### 2. 새 릴스 만들기 (Claude 앱 → Code)
1. Claude 앱 → **Code** → 이 저장소(training-schedule)로 새 세션 열기
2. 영상을 5개씩 올리면서 `[수영] 영상`처럼 종목을 적기
3. "이 영상으로 ZONE 릴스 만들어줘" 또는 `/ig-reel 주제` 입력
4. 완성된 MP4를 받아 폰에 저장 → 인스타에서 노래 넣고 캡션 붙여넣기

### 3. 말하는 영상 자동 편집 (`/zone-edit`)
말하는 영상을 올리고 "편집해줘"라고 하면 쉬는 구간을 자르고, 한국어 자막과 제목 박스를 넣어
9:16 릴스로 만든다. 스킬 위치: `.claude/skills/zone-edit/`

## 폴더 구성
| 경로 | 내용 |
|---|---|
| `profile/voice.md` | 계정 선택 규칙 (두 계정 말투 섞지 않기) |
| `profile/voice-zone.md` | ZONE 계정 말투·금지어·앱 기능·콘텐츠 원칙 |
| `profile/voice-uchallenge.md` | 유챌린지 계정 프로필 (가격 언급 금지) |
| `profile/swipe.md` | 잘된 운동 릴스 분석 (형식만 참고) |
| `tools/build_reels.py` | 자막·제목·앱 엔딩을 입혀 9:16 MP4를 만드는 스크립트 |
| `tools/outro.py`, `tools/outro/` | 앱 화면 엔딩(5초) 이미지 생성 |
| `tools/fonts/Jua-Regular.ttf` | 3분할 영상용 둥근 글씨체 (OFL 라이선스) |
| `phone-kit.html` | 폰용 페이지 원본 |

## 새 세션에서 스킬이 이 프로필을 쓰게 하기
인스타 스킬(`.claude/skills/ig-*`)은 `~/.claude/instagram/voice.md`를 읽는다. 새 세션 시작 시:
```bash
mkdir -p ~/.claude/instagram && cp marketing/instagram/profile/*.md ~/.claude/instagram/
```

## 지켜야 할 것
- 호칭은 **"전 국가대표"** ("전 국가대표 코치" 아님)
- 릴스는 앱 홍보 중심, 훅은 세게, 앱 기능은 실제 캡처로 확인된 것만
- 3분할 훈련량 영상(SWIM 12,000m (2h30) / BIKE 250km (6h05) / RUN 36km (2h40))은 앱 광고 없음
- 해시태그는 게시물당 5개
- 원본 영상·사진은 저장소에 올리지 않음 (용량·초상권)
