# 💳 토스페이먼츠 정기결제(빌링) 런칭 체크리스트

ZONE 코칭 멤버십(모임·코칭·프라이빗)을 **카드 한 번 등록 → 매달 자동결제** 로 받기 위한 순서.
코드 뼈대는 이미 다 올라가 있고(`claude/social-login-step2`), 아래는 **형이 직접 해야 하는 가입·설정**과
**키가 들어온 뒤 내가/우리가 마무리할 부분**을 나눠놨어요.

> ⚠️ 비밀값 규칙: **시크릿키(test_sk_… / live_sk_…)** 와 **CRON_SECRET** 은
> 소스코드·config.js·이 파일에 절대 넣지 마세요. Supabase Edge Function의 **Secrets** 에만 넣어요.
> config.js 에는 공개키인 **클라이언트키(test_ck_… / live_ck_…)** 만 들어가요.

---

## 📌 진행 상황 (2026-12-22 업데이트)

- **결제 수단 확정**: ZONE 유료상품은 **코칭·오프라인 모임(실물 서비스)** → 애플 IAP 대상 아님.
  **외부결제(토스)가 맞고 필수** (가이드라인 3.1.3). → IAP는 안 씀. (앱 자체는 무료라 토스 승인 없이도 출시 가능.)
- **코드 교차검증 완료 ✅**: 프런트(billing.js) ↔ 서버(toss-billing issue/cancel/charge-due) ↔ 복귀페이지(billing-return.html)
  ↔ DB(billing_keys·billing_payments·my_billing) 전부 일치. 금액(79k/99k/199k)도 서버·billing.js·invite.js 3곳 동일.
  **→ 코드는 완성. 남은 건 아래 A(토스 가입·키)와 E6(앱 복귀 테스트)뿐.**
- **E6(앱 웹뷰 복귀)만 미검증**: 네이티브 앱에서 토스 카드창 → billing-return.html 복귀는 **키 받고 기기에서 같이 테스트** 예정.

## 📌 진행 상황 (2026-12-21 기준) — 여기부터 다시 시작

- **토스 가입**: 자동심사에서 **반려됨** (사업자등록 2주 → 신규라 신용기록 없음). → **수기(사람) 심사**로 재신청해야 함 (토스 ☎ 1544-7772).
- **통신판매업 신고**: 정부24에서 작성까지 다 했으나, **등록면허세 중복 방지**를 위해 **1월 초로 보류**(취소함).
  - 지금 신고 = 면허세 2번(지금+1/1), 1월 신고 = 1번. → **1월 초에 다시 신고.**
  - 구비서류는 **소명서**(아래, 2026-12-24 새로 씀 — 송금으로도 받으니 "신용카드로만 받는다"고 쓴 예전 `소명서2.jpg`는 쓰지 말 것) → `zone_somyeongseo.jpg`로 첨부. (파일은 jpg만 됨, png 안 됨!)
- **판매 페이지**: `store.html` 작성 완료, 아직 **작업 브랜치에만** 있음. main에 올려야 github.io로 공개됨(토스 수기심사 때 보여줄 주소).

### ▶ 1월 초에 할 일 (통신판매업 신고, 5분)
1. <https://www.gov.kr> → `통신판매업신고` 검색 → 맨 위 **"통신판매업신고-시.군.구"** 발급하기 → 간편인증
2. 입력값:
   - 상호 **존(ZONE)** / 사업자등록번호 **192-47-01133** / 연락처·주소(충효길 88, 1동 1110호)
   - 이메일 **cksdnr990605@naver.com**
   - 인터넷 도메인: `https://2wwkmv8ffm-bot.github.io/training-schedule/` · 호스트서버 소재지: **비움**
   - 판매방식 ☑ **인터넷** / 취급품목 ☑ **레저/여행/공연**
   - 구비서류 제출방법 **파일첨부** → `zone_somyeongseo.jpg` / 열람동의 **전체선택** / 수령 **온라인발급**
3. 신청 → 등록면허세(김천시 ~2.2만원) 납부 → 1~3일 심사 → **통신판매업 신고번호** 발급
4. 신고번호 나오면 → `store.html`·`terms.html`에 번호 기입 + 토스 **수기심사** 재신청

### 📄 구매안전서비스 비적용 소명서 (파일 잃어버리면 이 내용으로 다시 만들기)
```
구매안전서비스(결제대금예치) 이용 관련 소명서

상호: 존(ZONE)
대표자: 박찬욱
사업자등록번호: 192-47-01133
사업장 소재지: 경상북도 김천시 충효길 88, 1동 1110호 (성내동, 항도아파트)

본 사업자의 거래는 「전자상거래 등에서의 소비자보호에 관한 법률」 제24조제3항에 해당하여
구매안전서비스(결제대금예치) 적용 대상이 아님을 아래와 같이 소명합니다.

1. 일정 기간에 걸쳐 나누어 제공하는 서비스입니다. (제4호)
   결제 후 30일 동안 운동 모임, 메신저 피드백, 전화 상담을 나누어 제공합니다.
2. 제3자가 배송을 확인할 수 없는 상품입니다. (제3호)
   코치가 직접 제공하는 서비스로, 택배 등으로 보내는 물건이 없습니다.

위 내용은 사실과 다름이 없음을 확인합니다.

(신고일)
신고인(대표자): 박찬욱 (서명 또는 인)
```
> 한글/워드에 붙여넣고 저장하거나, 메모장에 넣고 화면 캡처 → **그림판에서 "JPEG 그림"으로 저장**(png 아님!).

---

## A. 토스페이먼츠 가입 (형이 직접 — 심사 포함 1~2주)

- [ ] **A1. 사업자등록 확인** — 이미 되어 있음 ✅ (개인사업자면 정산계좌는 **대표자 본인 명의** 여야 함)
- [ ] **A2. 토스페이먼츠 가입 신청** → <https://www.tosspayments.com> 에서 신청
- [ ] **A3. 서류 제출**
  - 개인사업자: 사업자등록증 + 대표자 신분증 사본
  - 법인: 법인등기부등본 + 주주명부 + 실소유자 신분증/인감증명서
- [ ] **A4. ⭐ "정기결제(자동결제/빌링)" 사용 신청** — 일반결제와 **별도 계약·심사**가 필요할 수 있음.
      신청 시 "정기결제 쓸 거다"라고 명시하고, 안 보이면 고객센터에 **빌링 계약** 문의.
- [ ] **A5. billing-return.html 먼저 배포** (아래 B 참고) — 카드사 심사에서 **결제창이 실제로 뜨는지** 보기 때문에
      복귀 페이지가 라이브여야 반려가 안 남
- [ ] **A6. 입점 심사(1~3영업일) → 계약 → 카드사 심사(최대 10~14영업일)** 통과 대기
- [ ] **A7. 개발자센터에서 키 4개 확보**
  - 테스트: `test_ck_...`(클라이언트) / `test_sk_...`(시크릿)
  - 라이브: `live_ck_...`(클라이언트) / `live_sk_...`(시크릿)

**근거/참고:**
- [PG 가입 절차 총정리 (2026)](https://webdot.co.kr/guide/pg-%EA%B0%80%EC%9E%85-%EC%A0%88%EC%B0%A8-%ED%86%A0%EC%8A%A4%ED%8E%98%EC%9D%B4%EB%A8%BC%EC%B8%A0-%EC%8B%AC%EC%82%AC)
- [토스페이먼츠 수수료·가입·심사 안내](https://www.toktokhan.dev/insight/%ED%86%A0%EC%8A%A4%ED%8E%98%EC%9D%B4%EB%A8%BC%EC%B8%A0-%EC%88%98%EC%88%98%EB%A3%8C-%EA%B0%80%EC%9E%85%EB%B0%A9%EB%B2%95)
- [토스페이먼츠 연동 기간과 심사 순서](https://modumvp.com/guide/toss-payments-integration/)
- [토스페이먼츠 상세 계약절차](https://help.portone.io/content/tosspayments-contract)

---

## B. 복귀 페이지 배포 (billing-return.html)

카드 등록이 끝나면 토스가 이 주소로 돌아오고, 여기서 서버 함수가 빌링키를 발급받아요.

- [ ] **B1. `billing-return.html` 을 아래 주소에 배포** (config.js의 `returnUrl` 과 **정확히 일치**해야 함)
  - 현재 설정값: `https://2wwkmv8ffm-bot.github.io/training-schedule/billing-return.html`
  - GitHub Pages를 쓰면 리포의 해당 파일이 그 경로로 열리는지 확인. 주소가 다르면 **config.js의 returnUrl 을 실제 주소로 수정**.
- [ ] **B2. 브라우저로 그 주소 직접 열어보기** → "결제 정보를 확인하고 있어요…" 화면이 뜨면 OK (빈 화면/404면 배포 문제)

---

## C. Supabase 서버 설정 (키 들어온 뒤)

- [ ] **C1. SQL 실행** — Supabase 대시보드 → SQL Editor 에서 **`schema_billing.sql`** 실행
      (`billing_keys`, `billing_payments` 테이블 + `my_billing()` 함수 생성)
- [ ] **C2. `zone_add_days_plan` 함수 존재 확인** — 멤버십 연장 RPC. `schema_base.sql` 에 정의돼 있음
      (운영 DB면 이미 있을 가능성 높음). toss-billing 함수가 결제 성공 시 이걸 호출해 30일 연장함.
      없으면 `schema_base.sql` 먼저 실행.
- [ ] **C3. Edge Function 배포** — `supabase/functions/toss-billing` 배포
      ```bash
      supabase functions deploy toss-billing
      ```
- [ ] **C4. Edge Function Secrets 입력** (대시보드 → Edge Functions → Secrets, **여기에만** 시크릿 넣기)
  - `TOSS_SECRET_KEY` = `test_sk_...` (테스트) → 나중에 `live_sk_...`
  - `CRON_SECRET` = 아무 긴 랜덤 문자열 (매달 자동청구 호출용, D3와 같은 값)
  - (`SUPABASE_URL`, 서비스키는 Supabase가 자동 제공)

---

## D. config.js 에 클라이언트키 넣기 (← 여기서 앱에 💳 버튼이 켜짐)

- [ ] **D1. `config.js` 의 `TOSS_CONFIG.clientKey`** 를 `test_ck_REPLACE_ME` → **`test_ck_...`** 로 교체
  - 이 순간 `ready()` 가 true가 되어 멤버십 창에 **💳 카드로 바로 시작** 버튼이 나타남
- [ ] **D2. 캐시 버전 올리기** — `index.html` 의 `config.js?v=...` 숫자 올림 (안 올리면 폰에 반영 안 됨)
- [ ] **D3. 커밋 → TestFlight 새 빌드** 로 테스트

---

## E. 테스트 (테스트키로)

- [ ] **E1.** 멤버십 창 열기 → 💳 버튼 보이는지
- [ ] **E2.** 버튼 → 토스 카드 등록창 뜨는지 ([토스 테스트 카드번호](https://docs.tosspayments.com/reference/using-api/test-card)로 등록)
- [ ] **E3.** 등록 후 billing-return.html 로 돌아와 "완료" 뜨는지 → 앱에서 멤버십 **30일** 들어갔는지
- [ ] **E4.** '나 → 멤버십' 에서 **상태(다음 결제일·카드 끝 4자리)** 보이는지 (`my_billing()`)
- [ ] **E5. 해지** 버튼 → 다음 달 청구 안 되게 status=canceled 되는지 (남은 기간은 유지)
- [ ] **⚠️ E6. 네이티브(앱) 복귀 확인** — 토스 카드창 → billing-return.html 로의 복귀가 **아이폰/안드 앱 웹뷰 안에서** 잘 되는지.
      안 되면 복귀 방식(앱스킴/인앱브라우저) 손봐야 함 → 이건 테스트 때 같이 보자.

---

## F. 매달 자동청구 (정기결제 핵심)

toss-billing 함수의 `charge-due` 액션이 "오늘 결제일인 사람들"을 돌면서 billingKey로 청구해요.
누군가 **매일 한 번** 이 액션을 호출해줘야 자동결제가 돌아감.

- [ ] **F1. 스케줄 등록** — 아래 중 하나
  - (a) Supabase **pg_cron** — `schema_billing.sql` 하단 주석 처리된 블록 참고 (매일 1회 `charge-due` 호출)
  - (b) 외부 크론(예: cron-job.org) 으로 함수 URL 에 매일 POST
- [ ] **F2. 호출 시 헤더** `x-cron-secret: <CRON_SECRET 과 동일값>` 필수 (없으면 403)
- [ ] **F3. 하루 돌려보고** `billing_payments` 에 기록 쌓이는지, 멤버십 연장되는지 확인

---

## G. 라이브 전환 (테스트 다 통과 후)

- [ ] **G1.** `config.js` clientKey → **`live_ck_...`** + 캐시버전 올림 + 커밋
- [ ] **G2.** Edge Function Secret `TOSS_SECRET_KEY` → **`live_sk_...`** 로 교체
- [ ] **G3.** 실제 카드로 소액/정상가 1건 결제 → 정산 들어오는지 확인
- [ ] **G4.** 앱스토어 심사 메모: "오프라인 코칭·모임(실물 서비스) 결제라 외부 PG 사용" 근거 준비
      (디지털 콘텐츠가 아니므로 Apple IAP 대상 아님)

---

## 현재 플랜·금액 (코드 기준, 바꾸려면 말해줘)

| plan | 이름 | 금액(월) |
|------|------|---------|
| `meet` | 모임 멤버십 | 79,000원 |
| `coach` | 코칭 멤버십 | 99,000원 |
| `private` | 프라이빗 코칭 | 199,000원 |

- 1회 결제 = **30일** 연장 (`DAYS = 30`)
- 금액은 `supabase/functions/toss-billing/index.ts` 의 `PLANS` 와 `invite.js` 의 `TIERS` 양쪽에 있음

---

## 코드 위치 빠른 참조

| 무엇 | 파일 |
|------|------|
| 클라이언트키·returnUrl | `config.js` (`TOSS_CONFIG`) |
| 프런트 결제 로직 | `billing.js` (`start`/`finish`/`status`/`cancel`/`ready`) |
| 결제 버튼 UI | `invite.js` (`openMembership`, `#msPay`/`#msCancel`) |
| 복귀 페이지 | `billing-return.html` |
| 서버(빌링키·청구·해지·자동청구) | `supabase/functions/toss-billing/index.ts` |
| DB 스키마 | `schema_billing.sql` |

---

### 지금 상태 (2026-12-21)
- 코드 뼈대·버튼 연결 **완료**, `ready()` 가 키를 막고 있어 **지금 라이브엔 아무 변화 없음** (버튼 숨김).
- 막힌 건 전부 위 **A(토스 가입·빌링 심사)** 부터. 거기 통과하고 키 나오면 C~G는 금방이야.
