// 🎁 친구 초대(추천인 코드 · 카톡 공유) + 💎 ZONE 코칭 멤버십(신청 · 운영자 승인)
// 서버 규칙: schema_referral.sql (추천은 서버 함수 set_referrer 로만 기록돼요)
(function () {
  const TS = window.TS;
  const { db } = TS;
  const esc = (s) => TS.escapeHtml(s == null ? "" : s);
  const $ = (id) => document.getElementById(id);
  const me = () => (TS.auth && TS.auth.user && TS.auth.user.id) || null;
  const isAdmin = () => !!(TS.isOwner && me() && TS.isOwner(me()));
  const toast = (t) => TS.toast(t, 3500);

  const KAKAO_KEY = "ee9e0b82806e798dec6b0f27abe7ae45"; // 카카오 JavaScript 키 (공개 키 · 등록한 주소에서만 작동)
  const KAKAO_SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js";
  const SALE_END = "2027-12-30"; // 🔥 출시 기념 할인 마지막 날 (🎟️ 가입 선물 기간은 운영자가 앱에서 따로 정해요)
  // 💛 간편 결제(무료 · 송금): 카카오페이 송금 링크 + 입금 계좌. 값이 있으면 멤버십 신청 창에 결제 버튼이 떠요. 비우면 기존(이메일 상담) 방식.
  const PAY = {
    kakaoLink: "https://qr.kakaopay.com/Ej7zZn2Lu", // 카카오페이 송금받기 링크
    tossLink: "supertoss://send?amount=0&bank=NH%EB%86%8D%ED%98%91%EC%9D%80%ED%96%89&accountNo=3560713935953&origin=qr", // 토스 송금 딥링크(QR에서 추출). 앱 설치 시 토스 열림
    bank: "농협",
    account: "3560713935953",
    holder: "박찬욱",
  };
  const KTALK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5C6.75 3.5 2.5 6.86 2.5 11c0 2.68 1.79 5.03 4.47 6.35-.18.64-.66 2.4-.76 2.77-.12.46.17.45.36.33.15-.1 2.4-1.63 3.37-2.28.53.08 1.09.11 1.66.11 5.25 0 9.5-3.36 9.5-7.5S17.25 3.5 12 3.5"/></svg>'; // 카카오톡 말풍선
  const NEED = 10; // 추천 10명마다 1개월권
  const REF_DAYS = 7; // 추천인 코드는 가입 후 며칠까지 (서버 set_referrer 와 같게)
  // [아이콘, 이름, 설명(멤버십 혜택 창), 한 줄 설명(고르는 카드)]
  const BENEFITS = [
    ["people", "월 1회 오프라인 모임 (2시간)", "코치에게 수영 · 자전거 · 달리기 자세와 훈련법을 직접 배우고, 함께 운동하는 시간이에요.", "수영 · 자전거 · 달리기 자세를 직접 배워요"],
    ["chat", "카카오톡 1:1 자세 피드백", "운동 영상을 보내면 코치가 자세를 하나하나 짚어서 교정 포인트를 알려 드려요.", "운동 영상을 보내면 하나하나 짚어 줘요"],
    ["call", "주 1회 코치 전화 상담", "이번 주 훈련 · 컨디션 · 대회 준비 고민을 매주 전화로 함께 풀어요.", "훈련 · 컨디션 · 대회 고민을 함께 풀어요"],
  ];
  // 👑 프라이빗 코칭: 극소수 정예 (인원은 보여 주지 않아요)
  const PRIV = [
    ["gem", "코칭 멤버십 혜택 전부", "모임 · 카톡 자세 피드백 · 주 1회 통화를 모두 받아요.", "모임 · 카톡 피드백 · 주 1회 통화 모두"],
    ["edit", "나만의 훈련표를 코치가 직접 수정", "앱이 짠 훈련표를 내 몸 상태와 일정에 맞게 코치가 직접 고쳐 드려요.", "내 몸 상태와 일정에 맞게 고쳐 줘요"],
    ["eye", "코치가 가까이서 꾸준히 관리", "훈련 · 컨디션 · 기록을 코치가 계속 지켜보고 챙겨요.", "훈련 · 컨디션 · 기록을 계속 챙겨 줘요"],
    ["flag", "대회 전 레이스 전략 · 대회 후 리뷰", "목표 대회에 맞춘 전략을 함께 짜고, 끝나면 같이 돌아봐요.", "목표 대회에 맞춘 전략을 함께 짜요"],
  ];
  // 💎 멤버십 3단계 — 정가를 먼저 보여 주고(줄 긋기) 출시 기념가를 나중에 · year = 12개월을 한 번에 낼 때 (20% · 20% · 25% 할인, 메일 coupon-mail 의 PLANS 와 같게)
  const TIERS = {
    meet: { name: "모임 멤버십", was: "119,000원", price: "79,000원", year: 758400, sub: "월 1회 모임만 (피드백 · 통화 없음)", items: [BENEFITS[0]] },
    coach: { name: "코칭 멤버십", was: "149,000원", price: "99,000원", year: 950400, sub: "모임 + 카톡 피드백 + 주 1회 통화", items: BENEFITS, badge: "추천" },
    private: { name: "프라이빗 코칭", was: "299,000원", price: "199,000원", year: 1791000, sub: "극소수 정예 · 자리가 차면 신청을 받지 않아요", items: PRIV, badge: "정예" },
  };
  const TIER_ORDER = ["meet", "coach", "private"];
  const onSale = () => today() <= SALE_END;
  const nowPrice = (t) => (onSale() ? t.price : t.was);
  // 🎟️ 가입 선물 기간: 시작일부터 며칠 (마지막 날 = 시작일 + 일수 - 1)
  const addDay = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const tkLast = () => (st.tk && st.tk.ticket_from && st.tk.ticket_days ? addDay(st.tk.ticket_from, st.tk.ticket_days - 1) : null);
  const tkOpen = () => { const l = tkLast(); return !!l && today() >= st.tk.ticket_from && today() <= l; };
  const md = (d) => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
  // 📅 모임 날짜: 12월 5일 (토) 오전 7:00
  const when = (t) => { try { return new Date(t).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" }); } catch (e) { return String(t).slice(0, 16); } };

  // 내 추천 코드 = Z + 계정 번호 앞 8자리 (서버 함수와 같은 규칙)
  const codeOf = (uid) => (uid ? "Z" + uid.replace(/-/g, "").slice(0, 8).toUpperCase() : "");
  const cleanCode = (s) => String(s || "").replace(/[^0-9A-Za-z]/g, "").toUpperCase().replace(/^Z?/, "Z");
  const codeOk = (s) => /^Z[0-9A-F]{8}$/.test(cleanCode(s));
  const inviteUrl = (code) => new URL(`invite.html?c=${encodeURIComponent(code)}`, location.href).href;
  // 초대 문구: 혜택 기간 중/아닐 때 첫 줄부터 통째로 달라져요 (금액·마감일은 실제 설정값 자동, 줄바꿈으로 임팩트)
  const inviteText = (code) => tkOpen()
    ? `🚨 ${TIERS.meet.price} → 0원 🚨\n\n지금 ZONE 들어오면\n${TIERS.meet.price}짜리 멤버십 체험권을\n단돈 0원에 받아요 🎟️\n\n⏰ 딱 ${md(tkLast())}까지!\n수영·자전거·러닝 훈련도\n내 기록에 맞춰 자동으로 짜 줘요 🏃\n\n👇 내 코드로 바로 들어와요\n추천인 코드  ${code}\n${inviteUrl(code)}`
    : `🎁 친구 초대 = ${TIERS.meet.price} 🎁\n\nZONE 가입하고\n친구 초대만 하면\n${TIERS.meet.price} 혜택을 챙겨요.\n\n수영·자전거·러닝 훈련도\n내 기록에 맞춰 자동으로 짜 줘요 🏃\n\n혼자 하지 말고 같이 해요!\n\n👇 내 코드로 바로 시작\n추천인 코드  ${code}\n${inviteUrl(code)}`;

  const st = { loaded: false, left: 0, total: 0, coupons: [], endsOn: null, req: null, reqs: [], ask: null, adminReq: 0, adminCp: 0, adminGift: 0, gifts: null, meetups: null, usedMeets: {}, tk: null };
  const today = () => { const d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().slice(0, 10); }; // 한국 날짜
  const kstDay = (t) => new Date(new Date(t).getTime() + 9 * 3600e3).toISOString().slice(0, 10); // 서버 시각 → 한국 날짜
  const daysLeft = () => (st.endsOn ? Math.round((new Date(st.endsOn + "T00:00:00Z") - new Date(today() + "T00:00:00Z")) / 864e5) : -1);
  const isMember = () => daysLeft() >= 0;

  let launchTried = false; // 🎉 출시 기념 모임 참여권 지급은 세션당 한 번만 시도
  // ⏱️ '나' 탭을 열 때는 1분 안에 받아 둔 게 있으면 그대로 써요 (쿠폰 신청·승인 등 버튼을 누른 뒤에는 load()로 바로 새로 받아요)
  let loadedAt = 0, loadedUid = null;
  async function loadCached() {
    if (st.loaded && loadedUid === me() && Date.now() - loadedAt < 60e3) return;
    await load();
  }
  async function load() {
    const uid = me(); if (!uid) { st.loaded = false; return; }
    let claim = null; if (!launchTried) { launchTried = true; claim = db.rpc("zone_claim_launch_coupon").then((r) => r.data, () => null); } // 가입 선물 받기도 아래와 같이 (서버 설정 전이면 무시)
    const u = TS.auth.user, isNew = u && u.created_at && Date.now() - new Date(u.created_at) < REF_DAYS * 864e5; // 추천인 코드는 가입 후 7일 안에만
    const [r1, r2, r3, r4, r5, r6, r7, cid] = await Promise.all([ // 한꺼번에 물어봐요 (예전엔 2개가 앞의 것을 기다렸다가 따로 갔어요)
      db.from("referrals").select("referee,coupon_id").eq("referrer", uid),
      db.from("coupons").select("*").eq("user_id", uid).order("created_at"),
      db.from("memberships").select("*").eq("user_id", uid).maybeSingle(),
      db.from("membership_requests").select("*").eq("user_id", uid).eq("status", "new").order("created_at", { ascending: false }).limit(10),
      db.from("zone_settings").select("ticket_from,ticket_days").eq("id", 1).maybeSingle(),
      db.rpc("zone_upcoming_meetups"),
      isNew ? db.from("referrals").select("referee").eq("referee", uid).maybeSingle() : null,
      claim,
    ]);
    if (cid) { // 🎟️ 방금 가입 선물을 받았으면 메일을 보내고 쿠폰을 다시 읽어요
      db.functions.invoke(MAIL_FN, { body: { action: "welcome", id: cid } }).catch(() => {});
      const { data } = await db.from("coupons").select("*").eq("user_id", uid).order("created_at"); if (data) r2.data = data;
    }
    if (r1.error) { st.loaded = false; return; } // 서버 설정(SQL) 전
    st.total = (r1.data || []).length;
    st.left = (r1.data || []).filter((r) => !r.coupon_id).length;
    st.canRef = !!r7 && !r7.error && !r7.data; // 아직 추천인을 안 적은 새 회원
    st.coupons = r2.data || [];
    st.endsOn = (r3.data && r3.data.ends_on) || null;
    st.plan = (r3.data && r3.data.plan) || "coach"; // 모임 · 코칭 · 프라이빗 (서버 설정 전이면 코칭)
    // 아직 처리 안 된 신청: 돈을 보냈다고 한 것(이름에 '입금'이 적혀요)만 결제 화면을 막아요. 이메일만 남긴 것 · 자리 문의는 막지 않아요
    st.reqs = r4.data || []; const paid = (r) => / · 입금 /.test(r.name || "");
    st.req = st.reqs.find(paid) || null; st.ask = st.reqs.find((r) => r.plan === "private" && !paid(r)) || null;
    // 🎟️ 가입 선물 기간 (시작일 · 며칠) — 서버 설정 전이면 null
    { const { data: zs, error: ze } = r5; st.tk = ze ? null : zs || {}; }
    // 📅 다음 모임 일정 (서버 설정 schema_meetups.sql 전이면 null)
    { const { data: mu, error: me2 } = r6;
      st.meetups = me2 ? null : mu || [];
      const ids = [...new Set(st.coupons.filter((c) => c.meetup_id).map((c) => c.meetup_id))];
      st.usedMeets = {};
      if (ids.length && !me2) { const { data: um } = await db.from("meetups").select("*").in("id", ids); (um || []).forEach((m) => { st.usedMeets[m.id] = m; }); } }
    if (isAdmin()) {
      const [a1, a2, a3] = await Promise.all([
        db.from("membership_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
        db.from("coupons").select("id", { count: "exact", head: true }).eq("status", "pending"),
        db.from("gift_codes").select("id", { count: "exact", head: true }).eq("status", "new"),
      ]);
      st.adminReq = a1.count || 0; st.adminCp = a2.count || 0; st.adminGift = a3.count || 0;
    }
    st.loaded = true; loadedAt = Date.now(); loadedUid = uid;
    monthlyTick();
  }
  const MAIL_FN = "dynamic-processor"; // 수파베이스에 올린 쿠폰 메일 함수 이름
  // 📧 쿠폰 메일 (서버 함수 coupon-mail 이 쿠폰 상태를 다시 확인하고 한 번만 보내요)
  const mail = (id, action) => db.functions.invoke(MAIL_FN, { body: { id, action } }).catch(() => {});
  // 📅 매달 1일이 지나면 지난달 좋아요 1등 쿠폰 (운영자 승인 · 주간과 팔로워 1등은 혜택 없음) — 하루 한 번만 확인
  async function monthlyTick() {
    const k = "zone.tick." + today();
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); } catch (e) { return; }
    const { data, error } = await db.rpc("zone_monthly_tick");
    if (error || !Array.isArray(data)) return;
    for (const x of data) await mail(x.id, x.action);
  }

  // ---------- 모임 줄 · 신청 (나 탭 카드 + 커뮤니티 공지에서 같이 써요) ----------
  const giftLiveC = (c) => !c.expires_at || new Date(c.expires_at) > Date.now(); // 아직 쓸 수 있는 가입 선물(체험)
  const hasGiftNow = () => (st.coupons || []).some((c) => c.status === "approved" && c.source === "launch" && giftLiveC(c));
  const I = (k) => (TS.ICO && TS.ICO[k]) || ""; // 선 아이콘 (hub.js)
  const meetLines = (m) => `<div class="tk-l">${I("plan")}${esc(when(m.starts_at))}</div><div class="tk-l">${I("pin")}${esc(m.place)}</div>${m.plan ? `<div class="tk-l">${I("flag")}${esc(m.plan)}</div>` : ""}`;
  const kindName = (m) => (m.kind === "private" ? "프라이빗 코칭" : "모임");
  const seatLabel = (m) => (m.kind === "private"
    ? `${(m.free_cnt || 0) + (m.paid_cnt || 0)}/${m.cap}명`
    : `${m.free_cnt || 0}/${m.cap}명${m.paid_cnt ? ` · 유료 ${m.paid_cnt}명` : ""}`);
  const meetFull = (m) => (m.kind === "private" ? (m.free_cnt || 0) + (m.paid_cnt || 0) >= m.cap : (m.free_cnt || 0) >= m.cap);
  function meetRowHtml(m) {
    const member = isMember();
    const go = (t) => `<button type="button" class="primary" data-signmeet="${m.id}">${t}</button>`, full = (t) => `<button type="button" class="pill" disabled>${t}</button>`;
    let act;
    if (m.mine) act = `<div class="tk-my"><b>${I("check")}신청했어요</b><button type="button" class="pill" data-cancelmeet="${m.id}">신청 취소</button></div>`;
    else if (m.kind === "private") act = meetFull(m) ? full(`정원 마감 (${m.cap}명)`) : go("이 프라이빗 신청");
    else if (member) act = go("이 모임 신청");
    else act = meetFull(m) ? full(`정원 마감 (${m.cap}/${m.cap}) · 유료는 참여 가능`) : go("이 모임에 체험 쓰기");
    return `<div class="tk-next"><div class="tk-k"><b>${kindName(m)}</b><span>신청 ${seatLabel(m)}</span></div>${meetLines(m)}${act}</div>`;
  }
  // 모임 신청 · 취소 (버튼 한 곳에서) — refresh() 는 신청 뒤 다시 그리기
  async function doSignupMeet(b, refresh) {
    const m = (st.meetups || []).find((x) => x.id === +b.dataset.signmeet); if (!m) return;
    const label = m.kind === "private" ? "프라이빗" : "모임";
    if (!await TS.ask(`이 ${label}에 신청할까요?\n\n${when(m.starts_at)}\n${m.place}${m.plan ? `\n${m.plan}` : ""}`, "신청하기", "취소")) return;
    b.disabled = true;
    const { data, error } = await db.rpc("zone_signup_meetup", { mid: m.id });
    const MSG = { paid: "신청했어요! 그날 만나요.", free: "모임 멤버십 체험으로 신청했어요! 그날 만나요.", already: "이미 신청했어요.", full: "정원이 찼어요. 유료 멤버십이면 참여할 수 있어요.", noticket: "쓸 수 있는 모임 멤버십 체험이 없어요.", expired: "모임 멤버십 체험 사용 기한(6개월)이 지났어요.", noprivate: "프라이빗 코칭 멤버만 신청할 수 있어요.", closed: "이미 시작했거나 없는 모임이에요.", login: "로그인이 필요해요." };
    if (error) { b.disabled = false; alert("신청하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
    if (data === "paid" || data === "free") {
      toast(MSG[data]);
      if (TS.notifyOwner) TS.notifyOwner("[ZONE] 모임 신청", { 닉네임: (TS.auth.member && TS.auth.member.nickname) || "", 이메일: (TS.auth.user && TS.auth.user.email) || "", 종류: label, 모임: `${when(m.starts_at)} · ${m.place}`, 방식: data === "paid" ? "유료 멤버" : "모임 멤버십 체험", 안내: "앱 → 나 → 멤버십 관리 → 다음 모임 일정에서 신청자 확인" });
      // 📧 이 신청으로 정원이 찼으면, 그 모임 신청자에게만 '정원 마감 · 자리 확정' 메일을 한 번 보내요 (서버가 꽉 찼는지·중복을 확인해요)
      db.functions.invoke(MAIL_FN, { body: { action: "meetupFull", id: m.id } }).catch(() => {});
    } else { b.disabled = false; alert(MSG[data] || "신청하지 못했어요."); return; }
    await load(); if (refresh) refresh();
  }
  async function doCancelMeet(b, refresh) {
    if (!await TS.ask("이 모임 신청을 취소할까요?", "신청 취소", "닫기")) return;
    const { data, error } = await db.rpc("zone_cancel_meetup", { mid: +b.dataset.cancelmeet });
    if (error || !data) { alert("취소하지 못했어요. 이미 시작한 모임은 취소할 수 없어요."); return; }
    toast("신청을 취소했어요.");
    await load(); if (refresh) refresh();
  }
  function bindMeetBtns(root, refresh) {
    root.querySelectorAll("[data-signmeet]").forEach((b) => { b.onclick = () => doSignupMeet(b, refresh); });
    root.querySelectorAll("[data-cancelmeet]").forEach((b) => { b.onclick = () => doCancelMeet(b, refresh); });
  }

  // 📅 모임 신청 패널 — 커뮤니티 📢 공지를 누르면 떠요 (공지 글 + 다음 모임 + 신청 버튼을 한 곳에)
  async function openMeetSignup(noticeText) {
    if (!me()) { toast("로그인이 필요해요."); return; }
    const draw = async () => {
      await load();
      const member = isMember();
      const privateMember = member && st.plan === "private";
      const hasGift = hasGiftNow();
      const vis = (st.meetups || []).filter((m) => (m.kind === "private" ? privateMember : member || hasGift));
      const status = member
        ? `<p class="sh-n">멤버십 이용 중이라 바로 신청할 수 있어요.</p>`
        : hasGift
          ? `<p class="sh-n">모임 멤버십 체험 1장이 있어요 · 선착순 12명 안에 신청하세요.</p>`
          : `<p class="sh-n">모임 멤버십 체험이 있어야 신청할 수 있어요. (가입 선물로 드려요 · 앱 → 나)</p>`;
      const body = (noticeText ? `<div class="ms-notice">${esc(noticeText)}</div>` : "")
        + status
        + (vis.length
          ? `<div class="tk-box">${vis.map(meetRowHtml).join("")}</div>`
          : `<section class="gf-no"><i>${I("plan")}</i><p>지금 신청할 수 있는 모임이 없어요</p></section>`);
      bindMeetBtns(TS.meSheet("meetSignDlg", "모임 신청", body), draw);
    };
    await draw();
  }

  // ---------- "나" 탭 카드 ----------
  const monthKo = (p) => (p ? `${+p.slice(5, 7)}월 ` : "");
  const cpName0 = (c) => (c.source === "launch" ? "모임 멤버십 체험" : c.source === "referral" ? "친구 10명 초대" : c.source === "likes" ? (/W/.test(c.period || "") ? "주간 좋아요 1등" : `${monthKo(c.period)}좋아요 1등`) : c.source === "gift" ? `ZONE 선물${c.note && c.note !== "운영자 선물" ? ` · ${c.note}` : ""}` : `${monthKo(c.period)}팔로워 1등`);
  const cpName = (c) => `${cpName0(c)}${c.days >= 365 ? " · 1년권" : ""}${c.plan === "meet" ? ` · ${TIERS.meet.name} (${TIERS.meet.price} 상당)` : ""}`;
  let invTab = "inv"; // 친구 초대 창에서 보고 있는 칸: 초대하기(inv) · 쿠폰함(cp)
  const usableCp = () => st.coupons.filter((c) => c.status === "approved" && c.source !== "launch");
  const tabs = (attr, list, on) => `<div class="ap-tab" role="tablist">${list.map(([k, t, n]) => `<button type="button" role="tab" aria-selected="${k === on}" class="${k === on ? "on" : ""}" ${attr}="${k}">${t}${n ? `<b>${n}</b>` : ""}</button>`).join("")}</div>`;
  // 칸을 바꿔도 창 높이가 출렁이지 않게, 바꾸기 전 높이보다 작아지지 않게 해요
  const keepH = (id, redraw) => { const h = $(id).querySelector(".sh").offsetHeight; redraw(); $(id).querySelector(".sh").style.minHeight = `min(${h}px, calc(100dvh - var(--safe-top) - 16px))`; };
  // section: hero(멤버십 창 위쪽) · invite(친구 초대 창) · admin(운영자)
  function cardsHtml(section) {
    if (!me() || !st.loaded) return "";
    const code = codeOf(me());
    const recent = (c) => c.used_at && Date.now() - new Date(c.used_at) < 40 * 864e5;
    // ⏳ 가입 선물(모임 멤버십 체험) 사용 기한: 받은 날부터 6개월
    const giftLive = (c) => !c.expires_at || new Date(c.expires_at) > Date.now();
    const giftDue = (c) => { if (!c.expires_at) return null; const dt = new Date(c.expires_at); return { days: Math.ceil((dt - Date.now()) / 864e5), ds: `${dt.getFullYear()}.${dt.getMonth() + 1}.${dt.getDate()}` }; };
    const usable = usableCp();
    const ready = st.coupons.filter((c) => c.status === "pending" && c.source === "referral" && !c.requested_at);
    const pend = st.coupons.filter((c) => c.status === "pending" && !(c.source === "referral" && !c.requested_at));
    const used = st.coupons.filter((c) => c.status === "used" && c.source !== "launch" && recent(c));
    // 🎟️ 가입 선물 모임 멤버십 체험(launch) — 멤버십 쿠폰과 따로, 멤버십 카드 맨 위에 보여 줘요 (기한 지난 건 빼요)
    const launchUsable = st.coupons.filter((c) => c.status === "approved" && c.source === "launch" && giftLive(c));
    const launchExpired = st.coupons.filter((c) => c.status === "approved" && c.source === "launch" && !giftLive(c));
    const launchUsed = st.coupons.filter((c) => c.status === "used" && c.source === "launch" && recent(c));
    const member = isMember();
    const privateMember = member && st.plan === "private";
    const hasGift = launchUsable.length > 0;
    const visMeets = (st.meetups || []).filter((m) => (m.kind === "private" ? privateMember : member || hasGift));
    const giftDueLine = (() => { const c = launchUsable[0]; const d = c && giftDue(c); if (!d) return "받은 날부터 6개월 안에 쓰세요."; return d.days <= 30 ? `${d.ds}까지 (${d.days}일 남음) — 지나면 못 써요.` : `받은 날부터 6개월 안에 · ~${d.ds}까지.`; })();
    const tkHd = (t, sub, tag, off) => `<div class="tk-h${off ? " off" : ""}"><i>${I("ticket")}</i><span><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</span><em>${tag}</em></div>`;
    const giftHdr = hasGift ? `${tkHd("모임 멤버십 체험 1장", "가입 선물", "0원")}<p>아래 모임에서 선착순 12명 안에 신청하세요. ${giftDueLine}</p>` : "";
    const usedHdr = launchUsed.map((c) => `${tkHd("모임 멤버십 체험", "신청했어요", `${I("check")}사용함`)}${st.usedMeets[c.meetup_id] ? `<div class="tk-next">${meetLines(st.usedMeets[c.meetup_id])}</div>` : ""}<p>못 가게 되면 위에서 <b>신청 취소</b>하면 다른 모임에 다시 쓸 수 있어요 (6개월 안).</p>`).join("");
    const expiredHdr = (!hasGift && launchExpired.length) ? `${tkHd("모임 멤버십 체험", "기한 지남", "만료", true)}<p>사용 기한(6개월)이 지나 더 이상 쓸 수 없어요.</p>` : "";
    const ticketHtml = hasGift || launchUsed.length || launchExpired.length || visMeets.length
      ? `<div class="tk-box">${giftHdr}${usedHdr}${expiredHdr}${visMeets.length ? `<p class="tk-n">다음 모임 — 보고 신청하세요</p>${visMeets.map(meetRowHtml).join("")}` : hasGift ? `<p>다음 모임 일정이 정해지면 여기에 떠요. 날짜 · 장소를 보고 신청하시면 돼요.</p>` : ""}</div>`
      : "";
    const inviteCard = `<section class="vc iv-tk"><span class="vc-k">${I("gift")}10명 = 149,000원 혜택</span>
          <b class="iv-main">친구 ${NEED}명 = <em>149,000원</em></b><p>정가 149,000원짜리 코칭 멤버십 한 달을 그냥 드려요</p>
          <div class="iv-g"><span><i>${I("people")}</i>모임</span><u>+</u><span><i>${I("chat")}</i>카톡 피드백</span><u>+</u><span><i>${I("call")}</i>주 1회 코치 통화</span></div></section>
        ${tkOpen() ? `<p class="iv-s3">${I("ticket")}친구도 ${md(tkLast())}까지 가입하면 모임 멤버십 체험 0원</p>` : ""}
        <section class="sh-c iv-c"><div class="iv-n"><span>무료까지<b>${st.left}<small>/${NEED}명</small></b></span><span>지금까지 ${st.total}명 초대</span></div>
          <div class="iv-st" role="img" aria-label="추천 ${st.left}/${NEED}명">${Array.from({ length: NEED }, (_, k) => `<i${k < st.left ? ' class="on"' : ""}></i>`).join("")}<u${st.left >= NEED ? ' class="on"' : ""}>${I("gift")}</u></div>
          <div class="iv-code"><span>내 추천 코드</span><b id="invCode">${esc(code)}</b></div></section>
        <div class="iv-b"><button type="button" class="iv-k" id="invKakao">${KTALK}카카오톡으로 초대</button><button type="button" id="invCopy">${I("copy")}문구 복사</button></div>
        ${st.canRef ? `<div class="sh-g">${`<button type="button" class="sh-r" id="ivRef">${I("people")}<span class="sh-l">추천인 코드 넣기<small>나를 초대한 친구의 코드 · 가입 후 ${REF_DAYS}일 안에</small></span><i class="sh-go">${I("chev")}</i></button>`}</div>` : ""}`;
    const mbK = `<span class="vc-k">${I("gem")}내 멤버십</span>`;
    const msHero = `<section class="vc mb">${member
      ? `${mbK}<b class="mb-t">${esc((TIERS[st.plan] || TIERS.coach).name)} 이용 중</b><div class="mb-d"><b>${daysLeft()}일 <small>남음</small></b><span>${esc(st.endsOn)}까지</span></div>`
      : st.req ? `${mbK}<b class="mb-t">신청 완료</b><p>입금을 확인하면 바로 시작돼요</p>` : `<b class="mb-t lg"><u>앱이 짜 주는 훈련에 </u><em>전 국가대표</em>의 코칭이 더해져요</b>${onSale() ? `<p class="ap-sale">${I("fire")}출시 기념 할인 · ${+SALE_END.slice(0, 4)}년 ${md(SALE_END)}까지</p>` : ""}`}</section>`;
    const row = TS.shRow;
    const go = (attr, t) => `<button type="button" class="primary pill" ${attr}>${t}</button>`;
    const link = (id, ico, t, sub) => `<button type="button" class="sh-r" id="${id}">${I(ico)}<span class="sh-l">${t}${sub ? `<small>${sub}</small>` : ""}</span><i class="sh-go">${I("chev")}</i></button>`;
    const couponCard = (usable.length || ready.length || pend.length || used.length) ? `<h4 class="sh-t">내 쿠폰<span>1장 = 멤버십 30일</span></h4><div class="sh-g">
        ${ready.map((c) => row(I("gift"), "친구 10명 초대 달성!", "[쿠폰 받기]를 누르면 운영자 확인 후 쿠폰함에 들어와요", go(`data-reqcp="${c.id}"`, "쿠폰 받기"))).join("")}
        ${usable.map((c) => row(cpI(c), esc(cpName(c)), `원할 때 사용하세요 · 사용한 날부터 ${c.days >= 365 ? "1년(365일)" : "30일"}${isMember() ? " (지금 멤버 기간 뒤에 이어져요)" : ""}`, go(`data-usecp="${c.id}"`, "사용하기"))).join("")}
        ${pend.map((c) => row(cpI(c), esc(cpName(c)), "운영자 확인 중 · 승인되면 메일로 알려 드려요", '<span class="sh-v">승인 대기</span>')).join("")}
        ${used.map((c) => row(cpI(c), esc(cpName(c)), c.source === "followers" ? "자동으로 사용됐어요 · 멤버십 30일" : "사용했어요 · 멤버십 30일", `<span class="sh-v">${I("check")}사용함</span>`)).join("")}</div>` : `<section class="gf-no"><i>${I("ticket")}</i><p>아직 받은 쿠폰이 없어요</p></section>`;
    const pl = (id, t) => `<button type="button" class="pill" id="${id}">${t}</button>`;
    const adminCard = isAdmin() ? `<h4 class="sh-t">확인할 것</h4><div class="sh-g">
        ${row(I("mail"), `새 멤버십 신청 <b class="hot">${st.adminReq}건</b>`, "", pl("admMsReq", "보기"))}
        ${row(I("gift"), `선물권 입금 확인 <b class="hot">${st.adminGift}건</b>`, "확인하면 코드가 만들어져요", pl("admGifts", "보기"))}
        ${row(I("medal"), `쿠폰 승인 대기 <b class="hot">${st.adminCp}건</b>`, "추천 · 좋아요 1등", pl("admCp", "보기"))}</div>
      <h4 class="sh-t">하는 일</h4><div class="sh-g">
        ${row(I("ticket"), "가입 선물 기간", tkLast() ? `${md(st.tk.ticket_from)} ~ ${md(tkLast())} 가입자 (${st.tk.ticket_days}일)${tkOpen() ? " · 진행 중" : today() > tkLast() ? " · 끝남" : " · 시작 전"}` : "아직 안 정했어요 (아무도 못 받아요)", pl("admTk", "정하기"))}
        ${row(I("plan"), "다음 모임 일정 적기", "체험 가진 회원이 보고 쓸지 정해요", pl("admMeet", "적기"))}
        ${row(I("gift"), "쿠폰 직접 보내기", "내가 고른 회원에게 · 메일 같이 가요", pl("admGift", "보내기"))}</div>` : "";
    if (section === "admin") return adminCard;
    if (section === "invite") return tabs("data-ivt", [["inv", "초대하기"], ["cp", "쿠폰함", usable.length + ready.length]], invTab) + (invTab === "cp" ? `${couponCard}<div class="sh-g">${link("cpCode", "gift", "선물권 코드 등록하기")}</div>` : inviteCard);
    const rq = st.req, rqY = rq && (rq.months === 12 || /^12개월 · /.test(rq.name)), rqK = rq && TIERS[rq.plan] ? rq.plan : "coach"; // 확인을 기다리는 결제
    const reqHtml = rq ? `<div class="sh-g">${row(I(AP_ICO[rqK]), `${TIERS[rqK].name} ${rqY ? "12개월" : "1개월"}`, `${wonT(cost(rqK, rqY))} · ${md(kstDay(rq.created_at))} 신청`, '<span class="sh-v">입금 확인 중</span>')}</div>` : "";
    return msHero + reqHtml + ticketHtml + (member || usable.length ? `<div class="sh-g">${usable.length ? link("msCp", "ticket", "쿠폰함", `쓸 수 있는 쿠폰 ${usable.length}장`) : ""}${member ? link("msOpen", "mail", "멤버십 혜택 · 이메일 남기기") : ""}</div>` : "");
  }
  function bind(rerender) {
    if ($("msOpen")) $("msOpen").onclick = () => openMemberInfo(rerender);
    document.querySelectorAll("[data-ivt]").forEach((b) => { b.onclick = () => { invTab = b.dataset.ivt; keepH("meInvDlg", rerender); }; });
    if ($("msCp")) $("msCp").onclick = () => { invTab = "cp"; $("applyDlg").close(); TS.openInvite("invite"); };
    if ($("ivRef")) $("ivRef").onclick = () => openRef(rerender);
    if ($("cpCode")) $("cpCode").onclick = () => { $("meInvDlg").close(); openRedeem(); };
    if ($("admGifts")) $("admGifts").onclick = () => openAdminGifts(rerender);
    if ($("admMeet")) $("admMeet").onclick = () => openAdminMeetups(rerender);
    if ($("admTk")) $("admTk").onclick = () => openAdminTicket(rerender);
    if ($("invKakao")) {
      $("invKakao").onclick = () => shareKakao(codeOf(me()));
      loadKakao().then((K) => { if (!K.isInitialized()) K.init(KAKAO_KEY); }).catch(() => {}); // 카드가 보이면 카카오를 미리 불러 둬요 → 누르면 바로 열려요
    }
    if ($("invCopy")) $("invCopy").onclick = () => copyText(inviteText(codeOf(me())));
    if ($("admMsReq")) $("admMsReq").onclick = () => openAdminRequests(rerender);
    if ($("admCp")) $("admCp").onclick = () => openAdminCoupons(rerender);
    if ($("admGift")) $("admGift").onclick = () => openGift(rerender);
    document.querySelectorAll("[data-reqcp]").forEach((b) => { b.onclick = async () => {
      b.disabled = true;
      const { data, error } = await db.rpc("request_coupon", { cid: +b.dataset.reqcp });
      if (error || !data) { b.disabled = false; alert("지금은 쿠폰을 받지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      await mail(+b.dataset.reqcp, "request");
      toast("쿠폰을 신청했어요. 운영자가 확인하면 메일로 알려 드려요.");
      await load(); if (rerender) rerender();
    }; });
    document.querySelectorAll("[data-usecp]").forEach((b) => { b.onclick = async () => {
      const c0 = st.coupons.find((x) => x.id === +b.dataset.usecp) || {}; const len = (c0.days || 30) >= 365 ? "1년(365일)" : "30일";
      if (!await TS.ask(isMember() ? `쿠폰을 사용할까요? 지금 멤버 기간이 끝나는 날에서 ${len}이 더해져요.` : `쿠폰을 사용할까요? 오늘부터 ${len} 동안 멤버예요.`, "사용하기", "나중에")) return;
      const { data, error } = await db.rpc("use_coupon", { cid: +b.dataset.usecp });
      if (error || !data) { alert("쿠폰을 사용하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      toast(`멤버십 시작 · ${data}까지`);
      if (TS.notifyOwner) TS.notifyOwner("[ZONE] 쿠폰 사용 · 멤버십 시작", { 닉네임: (TS.auth.member && TS.auth.member.nickname) || "", 끝나는날: data, 안내: "모임 · 피드백 일정을 이메일로 안내해 주세요" });
      await load(); if (rerender) rerender();
    }; });
    // 📅 모임 · 프라이빗 신청 · 취소 (공통 핸들러 — 커뮤니티 공지 패널과 같은 로직)
    bindMeetBtns(document, () => { if (rerender) rerender(); });
  }

  // ---------- 복사 · 카톡 공유 ----------
  async function copyText(t, done) {
    const ok = await TS.copy(t);
    toast(ok ? done || "초대 문구를 복사했어요. 카톡 대화창에 붙여 넣어 보내 주세요." : "복사하지 못했어요. 코드를 길게 눌러 복사해 주세요.");
  }
  let kakaoP = null;
  function loadKakao() {
    if (window.Kakao) return Promise.resolve(window.Kakao);
    if (!kakaoP) kakaoP = new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = KAKAO_SDK; s.crossOrigin = "anonymous";
      s.onload = () => (window.Kakao ? res(window.Kakao) : rej(new Error("no Kakao")));
      s.onerror = () => { kakaoP = null; rej(new Error("load")); };
      document.head.appendChild(s);
    });
    return kakaoP;
  }
  // ⚠️ 카카오 공유 도구는 안드로이드에서 'intent:' 주소로 카톡을 여는데, 앱 화면은 그 주소를 못 열어서 눌러도 아무 일이 없었어요 (카카오 '하이브리드 앱 가이드').
  //    → 이름표 ZoneShell/4(MainActivity.java가 그 주소를 엶)가 없는 안드로이드 앱은 휴대폰 공유창으로 보내요. 거기서 카카오톡을 골라요
  const talkOk = () => TS.OS !== "android" || +((/ZoneShell\/(\d+)/.exec(navigator.userAgent) || [])[1] || 0) >= 4;
  async function talkSheet(text, done) { // 공유창 → 안 되면 복사
    try { await navigator.share({ title: "ZONE", text, dialogTitle: "카카오톡을 골라 주세요" }); } catch (e) { if (!(e && e.name === "AbortError")) copyText(text, done); }
  }
  async function shareKakao(code) {
    const url = inviteUrl(code);
    if (!talkOk()) return talkSheet(inviteText(code));
    try {
      // 미리 불러 둔 카카오가 있으면 기다리지 않고 바로 열어요 (기다리면 휴대폰이 '사용자가 누른 게 아니다'로 보고 막을 수 있어요)
      const K = window.Kakao || await loadKakao();
      if (!K.isInitialized()) K.init(KAKAO_KEY);
      K.Share.sendDefault({
        objectType: "feed",
        content: {
          title: tkOpen() ? `🚨 ${TIERS.meet.price} → 0원 — ${md(tkLast())}까지!` : `🎁 친구 초대 = ${TIERS.meet.price} — ZONE 초대`,
          description: tkOpen()
            ? `지금 들어오면 ${TIERS.meet.price}짜리 멤버십 체험권을 0원에! 훈련 스케줄도 자동으로 짜 줘요. 추천인 코드 ${code} 적어 주세요.`
            : `수영·자전거·러닝 훈련을 내 기록에 맞춰 자동으로 짜 주는 앱. 가입하고 친구 초대하면 ${TIERS.meet.price} 혜택까지. 추천인 코드 ${code} 적어 주세요.`,
          imageUrl: new URL("app-icon-1024.png?v=2", location.href).href,
          link: { mobileWebUrl: url, webUrl: url },
        },
        buttons: [{ title: "초대 받기", link: { mobileWebUrl: url, webUrl: url } }],
      });
    } catch (e) {
      if (await TS.ask("카카오톡을 열지 못했어요. 대신 초대 문구를 복사할까요? 카톡 대화창에 붙여 넣으면 돼요.", "문구 복사", "닫기")) copyText(inviteText(code));
    }
  }

  // 🎁 선물권 보내기: 카톡 카드(코드 + 앱 받는 곳). 카톡이 안 열리면 문구를 복사해요
  async function shareGift(g) {
    const code = codeFmt(g.code), url = new URL(`invite.html?g=${g.code}`, location.href).href, name = TIERS[g.plan].name;
    const text = `ZONE ${name} ${term(g.days)}을 선물했어요\n\n선물권 코드  ${code}\n${dot(g.expires_on)}까지 등록해 주세요\n\n앱 → 나 → 선물권 등록하기\n${url}`;
    if (!talkOk()) return talkSheet(text, "선물 문구를 복사했어요");
    try {
      const K = window.Kakao || await loadKakao();
      if (!K.isInitialized()) K.init(KAKAO_KEY);
      K.Share.sendDefault({ objectType: "feed", content: { title: `ZONE ${name} ${term(g.days)} 선물이 도착했어요`, description: `선물권 코드 ${code}\n${dot(g.expires_on)}까지 등록해 주세요`, imageUrl: new URL("app-icon-1024.png?v=2", location.href).href, link: { mobileWebUrl: url, webUrl: url } }, buttons: [{ title: "선물 받기", link: { mobileWebUrl: url, webUrl: url } }] });
    } catch (e) {
      if (await TS.ask("카카오톡을 열지 못했어요. 대신 선물 문구를 복사할까요? 카톡 대화창에 붙여 넣으면 돼요.", "문구 복사", "닫기")) copyText(text, "선물 문구를 복사했어요");
    }
  }

  // ---------- 멤버십 안내 · 신청 ----------
  const REFUND_ASK = '<li>환불 신청: <b class="sel">cksdnr990605@naver.com</b> 으로 이름과 결제일을 보내 주세요. 영업일 3일 안에 결제하신 방법으로 환불해 드려요.</li>';
  const refund = (items) => `<div class="ms-ft"><a href="terms.html#biz" target="_blank" rel="noopener">사업자 정보</a><details class="ms-refund"><summary>환불 규정</summary><ol>${items}${REFUND_ASK}</ol></details></div>`;
  const REFUND_GIFT = refund(`<li>선물권은 코드를 받은 날부터 <b>1년</b> 동안 등록할 수 있어요.</li>
            <li>아직 등록하지 않은 선물권은 기한 안에 언제든 <b>전액 환불</b>해 드려요. 기한이 지나도 산 날부터 5년 안에는 결제 금액의 <b>95%</b>를 돌려 드려요.</li>
            <li>등록한 뒤에는 이용한 날짜만큼 빼고 남은 날짜만큼 환불해 드려요 (1개월은 30일, 12개월은 365일 기준). 이미 참석한 모임이나 받은 통화 · 피드백은 환불되지 않아요.</li>
            <li>프라이빗 코칭은 자리가 정해져 있어요. 자리가 없으면 코드를 만들지 않고 <b>전액 환불</b>해 드려요.</li>
            <li>환불은 선물을 산 사람에게 해 드리고, 환불한 코드는 쓸 수 없어요.</li>`);
  const REFUND = refund(`<li>결제 후 7일 안에, 아직 혜택(모임 · 피드백 · 통화)을 하나도 받지 않았다면 <b>전액 환불</b>해 드려요.</li>
            <li>혜택을 받기 시작한 뒤에는 이용한 날짜만큼 빼고 남은 날짜만큼 환불해 드려요 (낸 금액을 1개월은 30일, 12개월은 365일로 나눠 계산). 이미 참석한 모임이나 받은 통화 · 피드백은 환불되지 않아요.</li>
            <li>운영자 사정으로 모임이 취소되면 다음 달로 미루거나, 원하시면 그만큼 환불해 드려요.</li>
            <li>무료 쿠폰(친구 초대 · 월간 좋아요 1등 · 운영자 선물)으로 받은 멤버십은 환불 대상이 아니에요.</li>
            <li>쿠폰 · 상담 후 수동 결제로 시작한 멤버십은 <b>자동으로 연장되지 않아요</b> — 계속 이용하려면 다시 신청하시면 돼요. <b>카드 정기결제</b>로 등록한 경우에는 해지하기 전까지 매월 같은 금액이 <b>자동으로 결제 · 연장</b>되고, 앱 <b>멤버십</b> 화면에서 <b>언제든 해지</b>할 수 있어요 (해지하면 다음 결제일부터 청구되지 않고, 이미 결제한 기간은 그대로 이용해요).</li>`);
  // 신청서 넣기 + 코치 연락처(카톡 · 전화) 메일 + 운영자 알림. 메일이 안 가면 운영자에게만 예전 알림
  async function sendApply(plan, contact, name, y) {
    const T = TIERS[plan];
    let { data: rq, error } = await db.from("membership_requests").insert({ user_id: me(), name, contact, plan, ...(y ? { months: 12 } : {}) }).select("id").single();
    if (error && y) ({ data: rq, error } = await db.from("membership_requests").insert({ user_id: me(), name: name.replace(/^(.{0,5}).*?(?= · 입금 |$)/, "12개월 · $1").slice(0, 30), contact, plan }).select("id").single()); // 서버 설정(schema_gift_code.sql) 전에는 이름 앞에 적어 둬요
    if (error && /plan/.test(error.message || "")) ({ data: rq, error } = await db.from("membership_requests").insert({ user_id: me(), name: `[${T.name}] ${name}`.slice(0, 30), contact }).select("id").single()); // 서버 설정 전
    if (error) return { ok: false };
    let sent = false;
    try { const r = await db.functions.invoke(MAIL_FN, { body: { action: "apply", id: rq && rq.id } }); sent = !r.error && r.data && r.data.ok; } catch (e) { /* 아래로 */ }
    if (!sent && TS.notifyOwner) TS.notifyOwner("[ZONE] 새 멤버십 신청", { 닉네임: (TS.auth.member && TS.auth.member.nickname) || "", 멤버십: `${T.name}${y ? " 12개월" : ""}`, 이메일: contact, 안내: "앱 → 나 → 멤버십 관리에서 확인" });
    return { ok: true, sent };
  }

  // ---------- 💳 결제 창 (내 멤버십 · 선물하기 같이 써요) : 고르기 → 결제 앱 열기 → 결제했어요 → 끝 ----------
  // 송금은 앱이 알 수 없어서, 돌아와서 '결제했어요'를 눌러야 운영자에게 신청이 가요. 그 사이 앱이 꺼져도 이어지게 WAIT에 적어 둬요
  const WAIT = "zone.pay.wait", AP_SUB = { meet: "월 1회 모임 2시간", coach: "모임 + 피드백 + 통화", private: "코칭 전부 + 훈련표 수정" };
  const AP_ICO = { meet: "people", coach: "gem", private: "crown" };
  let giftPriv = null; // 서버가 프라이빗 선물을 받을 준비가 됐는지 (schema_gift_private.sql 실행 전에는 프라이빗 카드를 숨겨요 → 결제만 하고 신청이 막히는 일이 없게)
  const num = (t) => +String(t).replace(/\D/g, "");
  const cost = (k, y) => (y ? TIERS[k].year : num(nowPrice(TIERS[k]))), wonT = (n) => `${n.toLocaleString("en-US")}원`;
  const term = (days) => (days === 365 ? "12개월" : days === 30 ? "1개월" : `${days}일`);
  const dot = (d) => String(d || "").slice(0, 10).replace(/-/g, "."); // 2027.12.24
  const codeFmt = (c) => String(c || "").replace(/(.{4})(?=.)/g, "$1-"); // ABCD-EFGH-JKLM
  const wKey = (gift) => WAIT + (gift ? ".gift" : "");
  const waitGet = (gift) => { try { const w = JSON.parse(localStorage.getItem(wKey(gift)) || "null"); return w && TIERS[w.k] && Date.now() - w.at < 864e5 ? w : null; } catch (e) { return null; } };
  const waitSet = (gift, w) => { try { if (w) localStorage.setItem(wKey(gift), JSON.stringify(w)); else localStorage.removeItem(wKey(gift)); } catch (e) { /* 무시 */ } };
  const PM = { card: "카드", kakao: "카카오페이", toss: "토스", bank: "계좌이체" };
  const payWays = (gift) => [!gift && TS.billing && TS.billing.ready() && "card", PAY.kakaoLink && "kakao", PAY.tossLink && "toss", PAY.bank && PAY.account && "bank"].filter(Boolean); // 카드는 매달 자동 결제라 선물엔 안 써요
  const payHref = (m, k, y) => (m === "kakao" ? PAY.kakaoLink : m === "toss" ? PAY.tossLink.replace(/amount=\d+/, "amount=" + cost(k, y)) : ""); // 토스는 금액까지 채워서 열어요
  const okCard = (t, p) => `<section class="ap-ok"><i>${I("check")}</i><b>${t}</b><p>${p}</p></section>`;
  const goBtn = (attr, t) => `<button type="button" class="primary ap-go" ${attr}>${t}</button>`;
  // 직접 그린 선물 상자
  const GIFT_ART = `<svg class="gf-art" viewBox="0 0 120 112" aria-hidden="true"><defs><linearGradient id="gfB" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#4f93ff"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient><linearGradient id="gfL" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8fc2ff"/><stop offset="1" stop-color="#3b82f6"/></linearGradient><linearGradient id="gfR" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#bfdbfe"/></linearGradient></defs>
    <ellipse cx="60" cy="105" rx="42" ry="5" fill="#050b1c" opacity=".45"/><rect x="24" y="54" width="72" height="50" rx="9" fill="url(#gfB)"/><rect x="24" y="54" width="72" height="9" fill="#12308a" opacity=".38"/><rect x="17" y="38" width="86" height="21" rx="7.500" fill="url(#gfL)"/><path d="M53 38h14v66H53z" fill="url(#gfR)"/><path d="M53 59h14v5H53z" fill="#1d4ed8" opacity=".25"/>
    <path d="M59 38C45 40 28 34 31 22c3-11 22-5 28 16Z" fill="url(#gfR)"/><path d="M54 34c-7 0-15-3-14-8.500 1-5 9.500-1.500 14 8.500Z" fill="#3b76e8"/><path d="M61 38c14 2 31-4 28-16-3-11-22-5-28 16Z" fill="url(#gfR)"/><path d="M66 34c7 0 15-3 14-8.500-1-5-9.500-1.500-14 8.500Z" fill="#3b76e8"/><rect x="52.500" y="31" width="15" height="12" rx="5" fill="#fff"/>
    <path d="m101 12 1.700 4.800 4.800 1.700-4.800 1.700L101 25l-1.700-4.800-4.800-1.700 4.800-1.700ZM14 24l1.200 3.300 3.300 1.200-3.300 1.200L14 33l-1.200-3.300-3.300-1.200 3.300-1.200Z" fill="#bfdbfe"/></svg>`;

  // 내가 산 선물권 (서버 설정 schema_gift_code.sql 전이거나 연결이 안 되면 null → 결제 전에 막아요)
  async function loadGifts() {
    const { data, error } = await db.from("gift_codes").select("id,plan,days,code,status,created_at,expires_on").eq("buyer", me()).order("id", { ascending: false }).limit(50);
    st.gifts = error ? null : (data || []).filter((g) => g.status !== "void" && TIERS[g.plan]);
    if (!error && !giftPriv) { const r = await db.rpc("gift_buy", { p: "private", payer_name: "", m: 0 }); giftPriv = /months/.test((r.error && r.error.message) || ""); } // 기간 0 = 아무것도 만들지 않고 받을 수 있는지만 물어봐요
  }
  const giftOver = (g) => g.status === "paid" && g.expires_on < today();
  function giftListHtml() {
    if (!st.gifts.length) return `<section class="gf-no"><i>${I("gift")}</i><p>아직 선물한 멤버십이 없어요</p></section>`;
    return st.gifts.map((g) => {
      const T = TIERS[g.plan], over = giftOver(g), live = g.status === "paid" && !over;
      return `<section class="gf-c${live ? " vc" : ""}"><div class="gf-h"><b>${T.name}<small>${term(g.days)}</small></b><span>${live ? `${dot(g.expires_on)}까지` : g.status === "new" ? "입금 확인 중" : over ? "기한 지남" : `${I("check")}등록함`}</span></div>
        ${live ? `<div class="gf-code">${codeFmt(g.code)}</div><div class="iv-b"><button type="button" class="iv-k" data-gsend="${g.id}">${KTALK}카카오톡으로 보내기</button><button type="button" data-gcopy="${g.id}">${I("copy")}복사</button></div>`
          : g.status === "new" ? `<p>확인이 끝나면 여기에 선물권 코드가 생겨요</p>` : ""}</section>`;
    }).join("");
  }

  async function openPay(gift, tab) {
    if (!me()) { toast("로그인이 필요해요."); return; }
    await Promise.all([st.loaded ? 0 : load(), gift ? loadGifts() : 0]);
    const ways = payWays(gift), order = gift && !giftPriv ? TIER_ORDER.filter((x) => x !== "private") : TIER_ORDER;
    const mail0 = (TS.auth.user && TS.auth.user.email) || "", nick = ((TS.auth.member && TS.auth.member.nickname) || "회원").slice(0, 12);
    let k = !gift && isMember() && TIERS[st.plan] ? st.plan : "coach", m = ways[0], y = false, lv = 0, sent = false, agree = false; // y = 12개월 · lv = 작은 폰에서 위쪽 카드를 줄인 정도
    const w = waitGet(gift); if (w && order.includes(w.k)) { k = w.k; m = ways.includes(w.m) ? w.m : m; y = !!w.y; }
    const show = (title, html, foot, top) => { const d = TS.meSheet(gift ? "giftDlg" : "applyDlg", title, `<div class="ap">${html}</div>`, foot ? `<div class="ap">${foot}</div>` : ""); if (top) d.querySelector(".sh-b").scrollTop = 0; return d; };
    const NAME = gift ? "멤버십 선물하기" : "ZONE 멤버십";
    const copyBank = async () => { toast(await TS.copy(`${PAY.bank} ${PAY.account}`) ? "계좌번호를 복사했어요" : "복사하지 못했어요. 화면의 계좌번호를 적어 주세요."); };
    const opener = (cls, label) => (payHref(m, k, y) ? `<a class="${cls}" data-pay href="${payHref(m, k, y)}"${m === "kakao" ? ' target="_blank"' : ""} rel="noopener">${label}</a>` : `<button type="button" class="${cls}" data-pay>${label}</button>`);
    const done = () => {
      const d = gift ? show(NAME, okCard("선물권을 준비하고 있어요", "입금이 확인되면 관리하기에 코드가 생겨요"), goBtn("data-ok", "관리하기 보기"), true)
        : show(NAME, okCard(k === "private" ? "문의를 보냈어요" : "신청됐어요", k === "private" ? "자리를 확인하고 코치가 연락드려요" : isMember() ? "입금이 확인되면 남은 기간에 " + (y ? 365 : 30) + "일이 더해져요" : "입금이 확인되면 그날부터 " + (y ? 365 : 30) + "일 동안 멤버예요") + (sent ? `<p class="ap-n">코치 연락처를 이메일로 보냈어요</p>` : ""), goBtn("data-ok", "확인"), true);
      d.querySelector("[data-ok]").onclick = async () => { if (!gift) { d.close(); return; } await loadGifts(); tab = "my"; pick(); };
    };
    const submit = async (b, name) => {
      const t = b.textContent; b.disabled = true; b.textContent = "보내는 중…";
      const r = gift ? await sendGift(k, name, y) : await sendApply(k, mail0 || "이메일 없음", `${nick}${name ? ` · 입금 ${name}` : ""}`.slice(0, 30), y);
      if (!r.ok) { b.disabled = false; b.textContent = t; alert(r.full ? "입금 확인을 기다리는 선물이 5개 있어요. 확인이 끝나면 다시 눌러 주세요." : "신청을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      sent = r.sent; waitSet(gift, null); if (TS.haptic) TS.haptic("ok"); load(); done();
    };
    const back = () => { // 결제 앱에 다녀온 뒤
      const d = show("결제 확인", `<section class="ap-amt"><span>${TIERS[k].name} ${y ? "12개월" : "1개월"}${gift ? " 선물권" : ""}</span><b>${wonT(cost(k, y))}</b></section>
        ${m === "bank" ? `<div class="sh-g"><div class="sh-r"><span class="sh-l">${esc(PAY.bank)} ${esc(PAY.account)}<small>${esc(PAY.holder)}</small></span><button type="button" class="pill" data-copy>복사</button></div></div>` : `<p class="ap-n">${PM[m]}에서 위 금액을 보내고 돌아와 주세요</p>`}
        <label class="ap-in">보낸 사람 이름<input id="apName" maxlength="12" autocomplete="name" placeholder="입금 확인에만 써요" /></label>`,
        `${goBtn("data-paid", "결제했어요")}<div class="ap-re">${m === "bank" ? "" : opener("link", `${PM[m]} 다시 열기`)}<button type="button" class="link" data-back>처음으로</button></div>`, true);
      const c = d.querySelector("[data-copy]"); if (c) c.onclick = copyBank;
      d.querySelector("[data-back]").onclick = () => { waitSet(gift, null); pick(); };
      d.querySelector("[data-paid]").onclick = (e) => { const n = d.querySelector("#apName").value.trim(); if (!n) { d.querySelector("#apName").focus(); toast("보낸 사람 이름을 적어 주세요."); return; } submit(e.currentTarget, n); };
    };
    // 고르는 카드: 종류마다 색이 달라요 (모임 = 은색 · 코칭 = 파랑 · 프라이빗 = 금색). 고르면 받는 것이 그 자리에서 펼쳐져요
    const card = (x) => { const t = TIERS[x], on = x === k, now = cost(x, y), was = y ? cost(x) * 12 : num(t.was), cut = now < was;
      return `<button type="button" role="radio" aria-checked="${on}" class="ap-t t-${x}${on ? " on" : ""}" data-k="${x}"><i class="ap-i">${I(AP_ICO[x])}<u>${I("check")}</u></i>
        <span class="ap-w"><b>${t.name.split(" ")[0]}${gift ? ` ${y ? "12개월" : "1개월"}` : t.badge ? `<mark>${t.badge}</mark>` : ""}</b>${y ? "" : `<small>${AP_SUB[x]}</small>`}${y ? `<small>한 달 ${wonT(now / 12)}꼴</small>` : ""}</span>
        <em>${cut ? `<small><s>${wonT(was)}</s> ${Math.round((1 - now / was) * 100)}%</small>` : ""}<b>${wonT(now)}</b></em>
        ${gift ? "" : `<span class="ap-x"><span>${t.items.map(([ic, h, , p]) => `<span class="ap-b">${I(ic)}<span><b>${h}</b><small>${p}</small></span></span>`).join("")}</span></span>`}</button>`; };
    const note = () => (m === "card" ? "매달 자동 결제 · 언제든 해지" : isMember() ? `남은 기간에 ${y ? 365 : 30}일이 더해져요 · 자동 결제 없음` : `${y ? 365 : 30}일 이용 · 자동으로 결제되지 않아요`);
    const terms = () => `<div class="ap-m" role="radiogroup" aria-label="기간">${[[false, "1개월"], [true, `12개월<small>${order.includes("private") ? "최대 25%" : "20%"} 할인</small>`]].map(([v, t]) => `<button type="button" role="radio" aria-checked="${v === y}" class="${v === y ? "on" : ""}" data-y="${v ? 1 : ""}">${t}</button>`).join("")}</div>`;
    const giftHd = () => `${TIERS[k].name.split(" ")[0]} ${y ? "1년을" : "한 달을"} <br>선물하세요`;
    const foot = () => { const priv = !gift && k === "private", gold = gift && k === "private";
      if (priv && st.ask) return `${goBtn("disabled", "문의 확인 중").replace("ap-go", "ap-go t-private")}<p class="ap-n">자리를 확인하고 코치가 연락드려요</p>`;
      return `${priv ? "" : `<div class="ap-m" role="radiogroup" aria-label="결제 방법">${ways.filter((x) => !(y && x === "card")).map((x) => `<button type="button" role="radio" aria-checked="${x === m}" class="${x === m ? "on" : ""}" data-m="${x}">${PM[x]}</button>`).join("")}</div>`}
        <label class="ap-ck"><input type="checkbox"${agree ? " checked" : ""} /><span>이름과 이메일을 운영자에게 보내는 데 동의해요</span></label>
        ${priv ? goBtn("data-ask", "자리 문의하기").replace("ap-go", "ap-go t-private") : opener(`primary ap-go${gold ? " t-private" : ""}`, gift ? `${wonT(cost(k, y))} 선물권 구매하기` : `${wonT(cost(k, y))} 결제하기`)}
        ${priv || gift ? `<p class="ap-n">${priv ? "자리가 차면 신청을 받지 않아요 · 아직 돈이 나가지 않아요" : gold ? "1년 안에 등록 · 자리가 없으면 전액 돌려 드려요" : "받은 사람은 1년 안에 등록하면 돼요"}</p>` : ""}`; };
    const pick = () => {
      const giftTabs = gift ? tabs("data-gt", [["buy", "구매하기"], ["my", "관리하기", st.gifts ? st.gifts.filter((g) => g.status === "new" || (g.status === "paid" && !giftOver(g))).length : 0]], tab === "my" ? "my" : "buy") : "";
      let d;
      if (gift && !st.gifts) d = show(NAME, `<section class="gf-no"><i>${I("gift")}</i><p>지금은 선물하기를 열 수 없어요<br>잠시 뒤 다시 열어 주세요</p></section>`);
      else if (gift && tab === "my") d = show(NAME, giftTabs + giftListHtml());
      else if (!gift && st.req) d = show(NAME, cardsHtml("hero")); // 신청해 둔 게 있으면 확인을 기다려요
      else d = show(NAME, `${gift ? `${giftTabs}<section class="vc gf-top"><div><b>${giftHd()}</b><p>전 국가대표가 직접 봐 줘요</p></div>${GIFT_ART}</section>
        ${terms()}`
        : cardsHtml("hero") + terms()}
        <div class="ap-l" role="radiogroup" aria-label="멤버십 고르기">${order.map(card).join("")}</div>
        ${gift ? REFUND_GIFT : `<p class="ap-n" data-n${k === "private" ? " hidden" : ""}>${note()}</p>${REFUND}`}`, foot());
      if (!gift) bind(() => pick()); // 위쪽 카드의 모임 신청 · 쿠폰함 줄
      d.querySelectorAll("[data-gt]").forEach((b) => { b.onclick = () => { tab = b.dataset.gt; keepH("giftDlg", pick); }; });
      d.querySelectorAll("[data-gsend]").forEach((b) => { b.onclick = () => shareGift(st.gifts.find((g) => g.id === +b.dataset.gsend)); });
      d.querySelectorAll("[data-gcopy]").forEach((b) => { b.onclick = () => copyText(codeFmt(st.gifts.find((g) => g.id === +b.dataset.gcopy).code), "선물권 코드를 복사했어요"); });
      if (d.querySelector("[data-gsend]")) loadKakao().then((K) => { if (!K.isInitialized()) K.init(KAKAO_KEY); }).catch(() => {}); // 누르면 바로 열리게 미리 불러 둬요
      // 고를 때는 창을 다시 그리지 않고 바뀌는 것만 바꿔요 (화면이 튀지 않게)
      const mark = (sel, on) => d.querySelectorAll(sel).forEach((b) => { const o = on(b); b.classList.toggle("on", o); b.setAttribute("aria-checked", o); });
      const again = () => { mark("[data-k]", (b) => b.dataset.k === k); const h = d.querySelector(".gf-top b"); if (h) h.innerHTML = giftHd(); const n = d.querySelector("[data-n]"); if (n) { n.hidden = k === "private"; n.textContent = note(); } d.querySelector(".sh-f .ap").innerHTML = foot(); bindFoot(); };
      d.querySelectorAll("[data-k]").forEach((b) => { b.onclick = () => { if (k === b.dataset.k) return; k = b.dataset.k; again(); if (!gift) setTimeout(() => { fit(); b.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, 290); }; });
      d.querySelectorAll("[data-y]").forEach((b) => { b.onclick = () => { y = !!b.dataset.y; if (y && m === "card") m = ways.find((x) => x !== "card") || m; pick(); }; });
      // 카드 세 장이 아래 버튼에 걸쳐 잘리지 않게, 자리가 모자라면 위쪽 남색 카드부터 줄여요 (한 줄 → 숨김)
      const fit = () => { const l = d.querySelector(".ap-l"), box = d.querySelector(".sh-b"); if (!l) return; const ap = l.parentElement, over = () => l.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom - (gift ? 8 : 0);
        if (gift) { const g = d.querySelector(".gf-top"); if (over()) g.classList.add("s"); if (over()) g.style.display = "none"; } // 선물하기: 선물 상자를 한 줄로 → 그래도 모자라면 숨겨요
        else for (;; lv++) { ap.dataset.lv = lv; if (lv >= 3 || box.scrollTop || !over()) break; }
        if (!box.scrollTop) ap.querySelectorAll("[data-n], .ms-ft").forEach((e) => { e.style.marginTop = ""; const r = e.getBoundingClientRect(), b = box.getBoundingClientRect().bottom; if (r.top < b - 1 && r.bottom > b) e.style.marginTop = `${b - r.top}px`; }); // 반쯤 걸치는 글은 아래로 (밀어 올리면 보여요)
      };
      fit();
      const bindFoot = () => {
        const ck = d.querySelector(".ap-ck input"); if (!ck) return;
        d.querySelectorAll("[data-m]").forEach((b) => { b.onclick = () => { m = b.dataset.m; again(); }; });
        const ok = () => { if (agree) return true; const l = ck.closest("label"); l.classList.remove("no"); void l.offsetWidth; l.classList.add("no"); toast("동의를 먼저 눌러 주세요."); return false; };
        ck.onchange = () => { agree = ck.checked; ck.closest("label").classList.remove("no"); };
        const a = d.querySelector("[data-ask]"); if (a) a.onclick = () => { if (ok()) submit(a, ""); };
        const p = d.querySelector("[data-pay]"); if (p) p.onclick = (e) => {
          if (!ok()) { e.preventDefault(); return; }
          if (m === "card") { d.close(); try { TS.billing.start(k); } catch (e2) { alert("결제를 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요."); } return; }
          waitSet(gift, { k, m, y, at: Date.now() }); if (m === "bank") copyBank();
          setTimeout(back, m === "bank" ? 0 : 400); // 링크가 먼저 열리게
        };
      };
      bindFoot();
    };
    if (w && tab !== "my" && (gift ? st.gifts : !st.req)) back(); else pick();
  }
  // 선물권 신청 + 운영자 알림 (메일 함수가 예전 것이면 간단한 운영자 메일로)
  async function sendGift(plan, payer, y) {
    const { data: id, error } = await db.rpc("gift_buy", { p: plan, payer_name: payer, m: y ? 12 : 1 });
    if (error) return { ok: false };
    if (!id) return { ok: false, full: true };
    if (!await giftMail(id) && TS.notifyOwner) TS.notifyOwner("[ZONE] 멤버십 선물 결제", { 닉네임: (TS.auth.member && TS.auth.member.nickname) || "", 선물: `${TIERS[plan].name} ${y ? "12개월" : "1개월"}`, 금액: wonT(cost(plan, y)), 입금자: payer, 안내: "앱 → 나 → 멤버십 관리 → 선물권 입금 확인" });
    return { ok: true };
  }
  const giftMail = async (id) => { try { const r = await db.functions.invoke(MAIL_FN, { body: { action: "gift", id } }); return !r.error && !!(r.data && r.data.ok); } catch (e) { return false; } };

  // ---------- 🎟️ 선물권 등록하기 ----------
  const RD_MSG = { notfound: "코드를 다시 확인해 주세요", used: "이미 등록된 선물권이에요", expired: "사용 기한이 지난 선물권이에요", many: "여러 번 틀려서 잠시 멈췄어요. 1시간 뒤에 다시 해 주세요", login: "로그인이 필요해요" };
  function openRedeem() {
    if (!me()) { toast("로그인이 필요해요."); return; }
    const d = TS.meSheet("redeemDlg", "선물권 등록하기", `<div class="ap rd"><b>선물받은 코드를<br>입력해 주세요</b><input id="rdCode" type="text" lang="en" inputmode="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="선물권 코드" placeholder="ABCD-EFGH-JKLM" /><p id="rdMsg" role="status"></p></div>`,
      `<div class="ap">${goBtn("data-rd disabled", "선물권 등록하기")}<p class="ap-n">등록하면 바로 멤버십이 시작돼요</p></div>`);
    const inp = d.querySelector("#rdCode"), b = d.querySelector("[data-rd]"), msg = (t) => { d.querySelector("#rdMsg").textContent = t || ""; };
    const letters = () => inp.value.replace(/[^A-Z]/g, "");
    const tidy = () => { // 문구째 붙여 넣어도 코드만 골라내고, 네 글자마다 줄표를 넣어요
      const raw = inp.value; if (codeOk(raw) && /\d/.test(raw)) { msg("친구 추천 코드는 친구 초대 → 추천인 코드 넣기에 적어 주세요"); return; }
      const hit = raw.match(/[A-Za-z]{4}-[A-Za-z]{4}-[A-Za-z]{4}/), v = codeFmt((hit ? hit[0] : raw).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 12));
      if (v !== raw) inp.value = v; msg(""); b.disabled = letters().length !== 12;
    };
    inp.oninput = (e) => { if (!e.isComposing) tidy(); }; inp.addEventListener("compositionend", tidy);
    inp.onkeydown = (e) => { if (e.key === "Enter" && !b.disabled) b.click(); };
    b.onclick = async () => {
      b.disabled = true; b.textContent = "확인하는 중…";
      const { data: r, error } = await db.rpc("gift_redeem", { c: letters() });
      if (error || !r || !r.ok) {
        b.textContent = "선물권 등록하기"; b.disabled = false; if (TS.haptic) TS.haptic("strong");
        msg(error || !r ? "지금은 등록하지 못했어요. 잠시 뒤 다시 해 주세요" : r.reason === "busy" ? `지금 멤버십이 끝나는 ${md(r.ends_on)} 뒤에 등록할 수 있어요` : RD_MSG[r.reason] || RD_MSG.notfound); return;
      }
      if (TS.haptic) TS.haptic("ok"); inp.blur(); load();
      const n = TS.meSheet("redeemDlg", "선물권 등록하기", `<div class="ap">${okCard(`${TIERS[r.plan].name} 시작`, `${+r.ends_on.slice(0, 4)}년 ${md(r.ends_on)}까지 이용할 수 있어요`)}</div>`, `<div class="ap">${goBtn("data-ok", "내 멤버십 보기")}</div>`);
      n.querySelector("[data-ok]").onclick = async () => { await load(); n.close(); openPay(false); };
      if (TS.notifyOwner) TS.notifyOwner("[ZONE] 선물권 등록 · 멤버십 시작", { 닉네임: (TS.auth.member && TS.auth.member.nickname) || "", 멤버십: TIERS[r.plan].name, 끝나는날: r.ends_on, 안내: "모임 · 피드백 일정을 이메일로 안내해 주세요" });
    };
  }

  // 멤버: 혜택 보기 · 안내받을 이메일 남기기
  function openMemberInfo(rerender) {
    const waiting = st.reqs.length > 0, T = TIERS[st.plan] || TIERS.coach, card = TS.billing && TS.billing.ready();
    const d = TS.meSheet("msDlg", "멤버십 혜택", `<div class="sh-g">${T.items.map(([, t, s]) => TS.shRow(I("check"), t, s)).join("")}</div>
      ${waiting ? `<p class="sh-n">이메일을 받았어요. 코치 연락처를 메일로 보내 드렸어요. 안 보이면 스팸함도 확인해 주세요.</p>`
        : `<p class="sh-n">모임 · 피드백 안내를 가입한 이메일로 보내 드려요. 이름과 이메일은 안내에만 써요.</p>`}
      ${card ? `<button type="button" class="pill" id="msCancel">정기결제 해지</button>` : ""}${REFUND}`,
      waiting ? "" : `<div class="ap">${goBtn("data-mail", "동의하고 이메일 남기기")}</div>`);
    const cx = d.querySelector("#msCancel"); if (cx) cx.onclick = async () => { if (await TS.billing.cancel()) { d.close(); await load(); if (rerender) rerender(); } };
    const b = d.querySelector("[data-mail]"); if (b) b.onclick = async () => {
      b.disabled = true; b.textContent = "보내는 중…";
      const r = await sendApply("coach", (TS.auth.user && TS.auth.user.email) || "", ((TS.auth.member && TS.auth.member.nickname) || "회원").slice(0, 30));
      if (!r.ok) { b.disabled = false; b.textContent = "동의하고 이메일 남기기"; alert("보내지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      await load(); openMemberInfo(rerender); if (rerender) rerender();
    };
  }

  // ---------- 운영자: 선물권 입금 확인 → 코드 만들기 ----------
  async function openAdminGifts(rerender) {
    if (!isAdmin()) return;
    const { data, error } = await db.from("gift_codes").select("id,buyer,plan,days,payer,amount,code,status,created_at,expires_on").order("id", { ascending: false }).limit(100);
    const rows = data || [], nm = await names([...new Set(rows.map((r) => r.buyer).filter(Boolean))]);
    const line = (r) => { const T = TIERS[r.plan], wait = r.status === "new";
      return `<section class="gf-c"><div class="gf-h"><b>${T.name}<small>${term(r.days)}</small></b><span>${wait ? dot(r.created_at) : r.status === "used" ? `${I("check")}등록함` : r.status === "void" ? "없앰" : `${dot(r.expires_on)}까지`}</span></div>
        <p>${esc(nm[r.buyer] || "탈퇴한 회원")} · 입금자 <b class="sel">${esc(r.payer)}</b> · ${wait ? wonT(cost(r.plan, r.days === 365)) : r.amount ? wonT(r.amount) : ""}</p>
        ${wait ? `<div class="gf-b"><button type="button" class="primary pill" data-gok="${r.id}">입금 확인 · 코드 만들기</button><button type="button" class="pill" data-gno="${r.id}">없애기</button></div>` : r.status === "paid" ? `<div class="gf-b"><button type="button" class="pill" data-gno="${r.id}">환불하고 코드 없애기</button></div>` : ""}</section>`; };
    const d = TS.meSheet("admGiftsDlg", "선물권 관리", error ? `<p class="sh-n">서버 설정(schema_gift_code.sql)을 먼저 해 주세요.</p>` : rows.length ? rows.map(line).join("") : `<section class="gf-no"><i>${I("gift")}</i><p>아직 산 선물권이 없어요</p></section>`);
    const again = async () => { await load(); openAdminGifts(rerender); if (rerender) rerender(); };
    d.querySelectorAll("[data-gok]").forEach((b) => { b.onclick = async () => {
      const r = rows.find((x) => x.id === +b.dataset.gok), amt = cost(r.plan, r.days === 365);
      if (!await TS.ask(`통장에 ${r.payer} 이름으로 ${wonT(amt)}이 들어왔나요?${r.plan === "private" ? " 프라이빗 자리도 남아 있는지 확인해 주세요." : ""} 확인하면 산 사람에게 선물권 코드가 보여요.`, "입금 확인", "취소")) return;
      const { data: c, error: e } = await db.rpc("admin_gift_confirm", { gid: r.id, won: amt });
      if (e || !c) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      const ok = await giftMail(r.id); toast(ok ? "선물권 코드를 만들고 메일도 보냈어요" : "선물권 코드를 만들었어요"); await again();
    }; });
    d.querySelectorAll("[data-gno]").forEach((b) => { b.onclick = async () => {
      const r = rows.find((x) => x.id === +b.dataset.gno);
      if (!await TS.ask(r.status === "new" ? "이 선물 신청을 없앨까요? 입금이 없을 때만 눌러 주세요." : "이 선물권 코드를 못 쓰게 할까요? 돈은 직접 돌려보내 주셔야 해요.", "없애기", "취소")) return;
      const { data: v, error: e } = await db.rpc("admin_gift_void", { gid: r.id });
      if (e || !v) { alert(e ? "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요." : "이미 등록한 선물권이라 없앨 수 없어요."); return; }
      await again();
    }; });
  }

  // ---------- 운영자: 신청서 · 1개월권 ----------
  async function names(ids) {
    const nm = {}; if (!ids.length) return nm;
    const { data } = await db.from("members").select("id,nickname").in("id", ids);
    (data || []).forEach((m) => { nm[m.id] = m.nickname; }); return nm;
  }
  const tag = (u) => (TS.tagNo ? `<span class="ntag">#${TS.tagNo(u)}</span>` : "");
  // 🧩 운영자 창은 전부 같은 모양: 카드(.gf-c) = 아이콘 · 이름 · 날짜 → 내용(.ad-d) → 버튼(.ad-b), 끝난 것은 접힌 목록(.ad-m)
  const cpI = (c) => I({ launch: "ticket", referral: "people", likes: "like", gift: "gift" }[c.source] || "crown");
  const tierI = (k) => `<i class="ad-i${k ? ` t-${k}` : ""}">${I({ meet: "people", coach: "gem", private: "crown" }[k] || "mail")}</i>`;
  const adH = (ico, name, sub, right) => `<div class="ad-h">${ico}<span><b>${name}</b><small>${sub}</small></span>${right ? `<em>${right}</em>` : ""}</div>`;
  const adD = (list) => { const L = list.filter((x) => x && x[1]); return L.length ? `<dl class="ad-d">${L.map(([k, v, cp]) => `<div><dt>${k}</dt><dd>${v}</dd>${cp ? `<button type="button" data-cptx="${esc(cp)}" aria-label="${k} 복사">${I("copy")}</button>` : ""}</div>`).join("")}</dl>` : ""; };
  const adMore = (t, n, rows, open) => (n ? `<details class="ad-m"${open ? " open" : ""}><summary><b>${t}</b><span>${n}</span><i class="sh-go dn">${I("chev")}</i></summary><div class="sh-g">${rows}</div></details>` : "");
  const adNo = (ico, t) => `<section class="gf-no"><i>${I(ico)}</i><p>${t}</p></section>`;
  const adSql = (f) => `<p class="sh-n">서버 설정이 아직이에요. 수파베이스 SQL Editor에서 <b>${f}</b>을 한 번 실행해 주세요.</p>`;
  const adCopy = (d) => d.querySelectorAll("[data-cptx]").forEach((b) => { b.onclick = () => copyText(b.dataset.cptx, "복사했어요"); });
  const okTx = (t) => `<span class="sh-v ok">${I("check")}${t}</span>`, offTx = (t) => `<span class="sh-v">${t}</span>`;

  async function openAdminRequests(rerender) {
    if (!isAdmin()) return;
    let data; for (const extra of [",plan,months", ",plan", ""]) { const r = await db.from("membership_requests").select("id,user_id,name,contact,status,created_at" + extra).order("created_at", { ascending: false }).limit(100); data = r.data; if (!r.error) break; } // 서버 설정 전이면 칸을 줄여서 읽어요
    const yr = (r) => (r.months ? r.months === 12 : /^12개월 · /.test(r.name || ""));
    const rows = data || [], wait = rows.filter((r) => r.status === "new"), past = rows.filter((r) => r.status !== "new");
    const nm = await names([...new Set(rows.map((r) => r.user_id))]);
    const who = (r) => `${esc(nm[r.user_id] || "탈퇴한 회원")}${tag(r.user_id)}`, day = (r) => md(kstDay(r.created_at));
    const what = (r) => (TIERS[r.plan] ? `${TIERS[r.plan].name} · ${yr(r) ? "12개월" : "1개월"}` : "멤버십 문의"), payer = (r) => (/ · 입금 /.test(r.name || "") ? r.name.split(" · 입금 ")[1] : "");
    const card = (r) => `<section class="gf-c">${adH(tierI(TIERS[r.plan] ? r.plan : ""), who(r), what(r), day(r))}
        ${adD([["금액", TIERS[r.plan] ? `<b>${wonT(cost(r.plan, yr(r)))}</b>` : ""], ["입금자", payer(r) ? `<b class="sel">${esc(payer(r))}</b>` : ""], ["이메일", `<span class="sel">${esc(r.contact)}</span>`, r.contact]])}
        <div class="ad-b"><button type="button" class="primary" data-grant="${esc(r.user_id)}" data-plan="${TIERS[r.plan] ? r.plan : "coach"}" data-m="${yr(r) ? 12 : 1}" data-req="${r.id}">${TIERS[r.plan] ? "입금 확인 · 멤버 시작" : "코칭 1개월 시작"}</button><button type="button" data-done="${r.id}">시작 없이 닫기</button></div></section>`;
    const d = TS.meSheet("admMsDlg", "멤버십 신청", (wait.length ? wait.map(card).join("") : adNo("check", "확인할 신청이 없어요"))
      + adMore("처리한 신청", past.length, past.map((r) => TS.shRow(tierI(TIERS[r.plan] ? r.plan : ""), who(r), `${what(r)} · ${day(r)}<br><span class="sel">${esc(r.contact)}</span>`, okTx("완료"))).join(""), !wait.length));
    adCopy(d);
    d.querySelectorAll("[data-grant]").forEach((b) => { b.onclick = async () => {
      const pl = b.dataset.plan, y = b.dataset.m === "12", r = rows.find((x) => String(x.id) === b.dataset.req) || {}, pn = payer(r); // 회원이 고른 멤버십 · 기간 그대로 시작해요
      if (!await TS.ask(`${pn ? `통장에 ${pn} 이름으로 ${wonT(cost(pl, y))}이 들어왔나요?` : "결제를 확인했나요?"} ${nm[r.user_id] || "이 회원"} 님에게 ${TIERS[pl].name} ${y ? "12개월(365일)" : "30일"}을 줄게요. 이미 멤버면 끝나는 날 뒤에 이어져요.`, "멤버 시작", "취소")) return;
      let { data: ends, error } = await db.rpc("admin_grant_plan", { target: b.dataset.grant, p: pl, ...(y ? { m: 12 } : {}) });
      if (error && y) { alert("12개월로 시작하지 못했어요. 수파베이스에서 schema_gift_code.sql을 실행한 뒤 다시 눌러 주세요."); return; }
      if (error && /function|schema cache/i.test(error.message || "")) { // 서버 설정(schema_grant_plan.sql) 전에는 코칭으로만 시작돼요
        if (pl !== "coach" && !await TS.ask(`서버 설정 전이라 ${TIERS[pl].name} 대신 코칭 멤버십으로 시작돼요. 그래도 시작할까요?`, "코칭으로 시작", "취소")) return;
        ({ data: ends, error } = await db.rpc("admin_grant_month", { target: b.dataset.grant }));
      }
      if (error) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      await db.from("membership_requests").update({ status: "done" }).eq("id", +b.dataset.req);
      toast(`멤버 시작 · ${ends}까지`);
      await load(); openAdminRequests(rerender); if (rerender) rerender();
    }; });
    d.querySelectorAll("[data-done]").forEach((b) => { b.onclick = async () => {
      if (!await TS.ask("멤버십은 시작하지 않고 '처리한 신청'으로만 옮길까요?", "옮기기", "취소")) return;
      await db.from("membership_requests").update({ status: "done" }).eq("id", +b.dataset.done);
      await load(); openAdminRequests(rerender); if (rerender) rerender();
    }; });
  }
  // 운영자: 가입 선물(모임 멤버십 체험) 기간 — 예: 출시일부터 20일
  function openAdminTicket(rerender) {
    if (!isAdmin()) return;
    const t = st.tk || {}, last = tkLast();
    const state = !last ? "꺼져 있어요" : tkOpen() ? "진행 중" : today() > last ? "끝났어요" : "시작 전";
    const d = TS.meSheet("admTkDlg", "가입 선물 기간", st.tk === null ? adSql("schema_meetups.sql") : `<form id="tkForm" class="ap">
        <section class="gf-c">${adH(`<i class="ad-i">${I("ticket")}</i>`, last ? `${md(t.ticket_from)} ~ ${md(last)}` : "기간을 정해 주세요", "이 기간에 가입하면 모임 멤버십 체험 1장", state)}</section>
        <div class="fm-2"><label class="ap-in">시작일<input id="tkFrom" type="date" required value="${esc(t.ticket_from || today())}" /></label>
          <label class="ap-in">며칠 동안<span class="fm-u"><input id="tkDays" type="number" min="1" max="365" required inputmode="numeric" value="${esc(t.ticket_days || 20)}" /><em>일</em></span></label></div></form>`,
      st.tk === null ? "" : `<div class="ap"><p class="ap-n" id="tkPrev"></p><button type="submit" form="tkForm" class="primary ap-go">저장</button>${last ? '<div class="ap-re"><button type="button" class="link" id="tkOff">기간 끄기</button></div>' : ""}</div>`);
    const f = d.querySelector("#tkForm"); if (!f) return;
    const prev = () => { const a = $("tkFrom").value, n = +$("tkDays").value; $("tkPrev").textContent = a && n >= 1 ? `${md(a)} ~ ${md(addDay(a, n - 1))}에 가입한 사람이 받아요` : ""; };
    $("tkFrom").oninput = prev; $("tkDays").oninput = prev; prev();
    const save = async (v) => {
      const { error } = await db.from("zone_settings").update({ ...v, updated_at: new Date().toISOString() }).eq("id", 1);
      if (error) { alert("저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      toast(v.ticket_from ? "가입 선물 기간을 저장했어요" : "가입 선물 기간을 껐어요");
      d.close(); await load(); if (rerender) rerender();
    };
    f.onsubmit = (e) => { e.preventDefault(); const n = Math.round(+$("tkDays").value); if (!$("tkFrom").value || !(n >= 1 && n <= 365)) { alert("시작일과 며칠 동안(1~365)을 확인해 주세요."); return; } save({ ticket_from: $("tkFrom").value, ticket_days: n }); };
    if ($("tkOff")) $("tkOff").onclick = async () => { if (await TS.ask("가입 선물 기간을 끌까요? 이제부터 가입하는 사람은 체험을 받지 않아요.", "끄기", "취소")) save({ ticket_from: null, ticket_days: null }); };
  }
  // 운영자: 다음 모임 일정 (올린 모임 / 새로 올리기) + 누가 신청했는지
  async function openAdminMeetups(rerender, tab) {
    if (!isAdmin()) return;
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const { data, error } = await db.from("meetups").select("*").gt("starts_at", since).order("starts_at", { ascending: false }).limit(30);
    const rows = data || [], past = (r) => new Date(r.starts_at) < new Date(), next = rows.filter((r) => !past(r)).reverse(), old = rows.filter(past);
    const { data: cps } = rows.length ? await db.from("meetup_signups").select("user_id,meetup_id,paid").in("meetup_id", rows.map((r) => r.id)) : { data: [] };
    const nm = await names([...new Set((cps || []).map((c) => c.user_id))]);
    if (!tab) tab = next.length ? "list" : "new";
    const kind = (r) => (r.kind === "private" ? "private" : "meet"), kn = (r) => (r.kind === "private" ? "프라이빗 코칭" : "모임");
    const list = (r) => { const w = (cps || []).filter((c) => c.meetup_id === r.id); return w.length ? `<details class="ad-w"><summary>신청한 ${w.length}명<i class="sh-go dn">${I("chev")}</i></summary><ul>${w.map((c) => `<li>${esc(nm[c.user_id] || "탈퇴한 회원")}${tag(c.user_id)}<span>${c.paid ? "유료" : "체험"}</span></li>`).join("")}</ul></details>` : ""; };
    const count = (r) => { const w = (cps || []).filter((c) => c.meetup_id === r.id), pd = w.filter((c) => c.paid).length, cap = r.cap != null ? r.cap : (r.kind === "private" ? 4 : 12); return `${r.kind === "private" ? w.length : w.length - pd}/${cap}명${pd && r.kind !== "private" ? ` · 유료 ${pd}명` : ""}`; };
    const card = (r) => `<section class="gf-c">${adH(tierI(kind(r)), esc(when(r.starts_at)), kn(r), count(r))}
        ${adD([["장소", esc(r.place)], ["운동", esc(r.plan || "")]])}${list(r)}
        <div class="ad-b"><button type="button" data-delmeet="${r.id}">일정 지우기</button></div></section>`;
    const form = `<form id="meetForm" class="ap">
        <div class="ap-m" role="radiogroup" aria-label="종류">${[["meet", "모임", "체험 · 유료 멤버"], ["private", "프라이빗", "프라이빗 멤버만"]].map(([k, t, s], i) => `<button type="button" role="radio" aria-checked="${!i}" class="ad-k${i ? "" : " on"}" data-mk="${k}">${t}<small>${s}</small></button>`).join("")}</div>
        <label class="ap-in">날짜 · 시간<input id="mtWhen" type="datetime-local" required /></label>
        <label class="ap-in">장소<input id="mtPlace" maxlength="60" required placeholder="예: 수원 탄천종합운동장" /></label>
        <label class="ap-in">할 운동 (선택)<input id="mtPlan" maxlength="120" placeholder="예: 달리기 자세 교정" /></label>
        <label class="ap-in">정원 (선착순)<span class="fm-u"><input id="mtCap" type="number" min="1" max="100" required inputmode="numeric" value="12" /><em>명</em></span></label></form>`;
    const d = TS.meSheet("admMeetDlg", "다음 모임 일정", error ? adSql("schema_meetups.sql") : tabs("data-mtab", [["list", "올린 모임", next.length], ["new", "새로 올리기"]], tab)
      + (tab === "new" ? form : (next.length ? next.map(card).join("") : adNo("plan", "올린 모임이 없어요")) + adMore("지난 모임", old.length, old.map((r) => `<div class="ad-o">${TS.shRow(tierI(kind(r)), esc(when(r.starts_at)), esc(r.place), offTx(count(r)))}${list(r)}</div>`).join(""))),
      !error && tab === "new" ? `<div class="ap"><button type="submit" form="meetForm" class="primary ap-go">모임 올리기</button></div>` : "");
    d.querySelectorAll("[data-mtab]").forEach((b) => { b.onclick = () => openAdminMeetups(rerender, b.dataset.mtab); });
    let mk = "meet";
    d.querySelectorAll("[data-mk]").forEach((b) => { b.onclick = () => { mk = b.dataset.mk; d.querySelectorAll("[data-mk]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", String(x === b)); }); $("mtCap").value = mk === "private" ? 4 : 12; }; });
    const f = d.querySelector("#meetForm");
    if (f) f.onsubmit = async (e) => {
      e.preventDefault();
      const v = $("mtWhen").value, at = new Date(v);
      if (!v || isNaN(at) || at < new Date()) { alert("앞으로 있을 날짜 · 시간을 골라 주세요."); return; }
      const cap = Math.min(100, Math.max(1, Math.round(+$("mtCap").value || (mk === "private" ? 4 : 12))));
      const btn = d.querySelector(".ap-go"); btn.disabled = true;
      const base = { starts_at: at.toISOString(), place: $("mtPlace").value.trim(), plan: $("mtPlan").value.trim() };
      let { data: mt, error: e2 } = await db.from("meetups").insert({ ...base, kind: mk, cap }).select("id").single();
      if (e2 && /kind|cap|column/.test(e2.message || "")) ({ data: mt, error: e2 } = await db.from("meetups").insert(base).select("id").single()); // 서버 설정(SQL) 전
      if (e2 || !mt) { btn.disabled = false; alert("올리지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      toast("모임을 올렸어요");
      // 공고는 메일로 돌리지 않아요 — 앱(커뮤니티)에 공지하고, 정원이 차면 그때 신청자에게만 '자리 확정' 메일이 가요
      await load(); openAdminMeetups(rerender, "list"); if (rerender) rerender();
    };
    d.querySelectorAll("[data-delmeet]").forEach((b) => { b.onclick = async () => {
      if (!await TS.ask("이 모임 일정을 지울까요? 이미 체험을 쓴 회원이 있으면 따로 연락해 주세요.", "지우기", "취소")) return;
      await db.from("meetups").delete().eq("id", +b.dataset.delmeet);
      await load(); openAdminMeetups(rerender); if (rerender) rerender();
    }; });
  }
  async function openAdminCoupons(rerender) {
    if (!isAdmin()) return;
    // 지난달 1등 쿠폰을 (없으면) 만들어 둬요 — 여러 번 열어도 한 번만 생겨요
    { const { data: made } = await db.rpc("zone_monthly_tick"); if (Array.isArray(made)) for (const x of made) await mail(x.id, x.action); }
    const { data } = await db.from("coupons").select("*").order("created_at", { ascending: false }).limit(150);
    const rows = data || [], wait = rows.filter((r) => r.status === "pending"), past = rows.filter((r) => r.status !== "pending");
    const refIds = rows.filter((r) => r.source === "referral").map((r) => r.id);
    const { data: refs } = refIds.length ? await db.from("referrals").select("referee,coupon_id,created_at").in("coupon_id", refIds) : { data: [] };
    const nm = await names([...new Set(rows.map((r) => r.user_id).concat((refs || []).map((x) => x.referee)))]);
    const who = (r) => `${esc(nm[r.user_id] || "탈퇴한 회원")}${tag(r.user_id)}`, day = (r) => md(kstDay(r.created_at));
    const why = (r) => `${esc(cpName(r))}${r.note && r.source !== "referral" && !cpName(r).includes(r.note) ? ` · ${esc(r.note)}` : ""}`;
    const list = (r) => { const L = (refs || []).filter((x) => x.coupon_id === r.id); return r.source === "referral" ? `<details class="ad-w"><summary>초대한 ${L.length}명<i class="sh-go dn">${I("chev")}</i></summary><ul>${L.map((x) => `<li>${esc(nm[x.referee] || "탈퇴한 회원")}${tag(x.referee)}<span>${md(kstDay(x.created_at))}</span></li>`).join("")}</ul></details>` : ""; };
    const stOf = (r) => (r.status === "used" ? okTx("사용함") : offTx(r.status === "approved" ? "아직 안 씀" : r.status === "rejected" ? "거절" : ""));
    const card = (r) => { const early = r.source === "referral" && !r.requested_at; // 회원이 아직 [쿠폰 받기]를 안 누른 추천 쿠폰
      return `<section class="gf-c">${adH(`<i class="ad-i">${cpI(r)}</i>`, who(r), why(r), day(r))}${r.source === "referral" ? `<p class="ad-p">${early ? "회원이 아직 '쿠폰 받기'를 누르지 않았어요" : "초대한 사람이 진짜 회원인지 봐 주세요"}</p>` : ""}${list(r)}
        <div class="ad-b"><button type="button" class="primary" data-ok="${r.id}">승인</button><button type="button" data-no="${r.id}">거절</button></div></section>`; };
    const d = TS.meSheet("admCpDlg", "멤버십 쿠폰", (wait.length ? `<p class="sh-n">승인하면 쿠폰함에 들어가고 메일이 가요</p>${wait.map(card).join("")}` : adNo("ticket", "승인할 쿠폰이 없어요"))
      + adMore("지난 쿠폰", past.length, past.map((r) => `<div class="ad-o">${TS.shRow(`<i class="ad-i">${cpI(r)}</i>`, who(r), `${why(r)} · ${day(r)}`, stOf(r))}${list(r)}</div>`).join(""), !wait.length));
    d.querySelectorAll("[data-ok],[data-no]").forEach((b) => { b.onclick = async () => {
      const ok = !!b.dataset.ok;
      if (!await TS.ask(ok ? "이 쿠폰을 승인할까요? 회원 쿠폰함에 들어가요." : "이 쿠폰을 거절할까요?", ok ? "승인" : "거절", "취소")) return;
      const cid = +(b.dataset.ok || b.dataset.no);
      const { error } = await db.rpc("admin_decide_coupon", { cid, ok });
      if (error) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      if (ok) { await mail(cid, "approved"); toast("승인했어요. 회원에게 메일을 보냈어요."); }
      await load(); openAdminCoupons(rerender); if (rerender) rerender();
    }; });
  }

  // ---------- 운영자: 고른 회원에게 쿠폰 직접 보내기 (누구에게 → 무엇을 → 이유 → 아래 버튼) ----------
  function openGift(rerender) {
    if (!isAdmin()) return;
    const KIND = {
      month: { ico: "ticket", days: 30, name: "1개월권", sub: "코칭 30일", label: "1개월권(30일)" },
      year: { ico: "medal", days: 365, name: "1년권", sub: "코칭 365일", label: "1년권(365일)" },
      launch: { ico: "people", days: 1, name: "모임 체험", sub: "모임 1번", label: "모임 멤버십 체험(1회)" },
    };
    let kind = "month", who = null; // who = 받는 사람 { id, name }
    const mine = { id: me(), name: (TS.auth.member && TS.auth.member.nickname) || "나" };
    const d = TS.meSheet("admGiftDlg", "쿠폰 직접 보내기", `<div class="ap">
        <h4 class="sh-t">누구에게</h4><div id="gfWho"></div>
        <h4 class="sh-t">무엇을</h4><div class="gv-k" role="radiogroup" aria-label="쿠폰 종류">${Object.entries(KIND).map(([k, v]) => `<button type="button" role="radio" data-kind="${k}">${I(v.ico)}<b>${v.name}</b><small>${v.sub}</small></button>`).join("")}</div>
        <h4 class="sh-t">보내는 이유<span>안 적어도 돼요</span></h4><label class="ap-in"><input id="gfWhy" maxlength="40" aria-label="보내는 이유" placeholder="예: 첫 모임 참석 감사" /></label></div>`,
      `<div class="ap"><p class="ap-n" id="gfNote"></p>${goBtn('id="gfGo"', "")}</div>`);
    const box = $("gfWho"), go = $("gfGo");
    const paint = () => {
      d.querySelectorAll("[data-kind]").forEach((b) => { const on = b.dataset.kind === kind; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
      go.disabled = !who; go.textContent = who ? `${who.name.length > 8 ? who.name.slice(0, 8) + "…" : who.name} 님에게 ${KIND[kind].name} 보내기` : "받는 사람을 골라 주세요";
      $("gfNote").textContent = kind === "launch" ? "쿠폰함에 바로 들어가요" : "쿠폰함에 들어가고 메일도 가요";
    };
    const pick = (m) => { who = m; box.innerHTML = `<div class="sh-g">${TS.shRow(`<i class="ad-i">${I("user")}</i>`, `${esc(m.name)}${tag(m.id)}`, m.id === me() ? "시험으로 나에게 보내요" : "", `<button type="button" class="pill" id="gfRe">바꾸기</button>`)}</div>`; $("gfRe").onclick = () => { who = null; find(); paint(); }; paint(); };
    let seq = 0, tm = null;
    const find = () => {
      box.innerHTML = `<form class="gv-q">${I("search")}<input id="gfQ" type="search" maxlength="30" autocomplete="off" enterkeyhint="search" aria-label="닉네임 찾기" placeholder="닉네임으로 찾기" /></form><div class="sh-g" id="gfList"></div>`;
      const list = $("gfList"), q = $("gfQ"), row = (m, sub) => `<button type="button" class="sh-r" data-gf="${esc(m.id)}"><i class="ad-i">${I("user")}</i><span class="sh-l">${esc(m.name)}${tag(m.id)}${sub ? `<small>${sub}</small>` : ""}</span><i class="sh-go">${I("chev")}</i></button>`;
      const show = (ms, sub) => { list.innerHTML = ms.length ? ms.map((m) => row(m, sub)).join("") : `<p class="ad-p">그 닉네임의 회원이 없어요</p>`; list.querySelectorAll("[data-gf]").forEach((b) => { b.onclick = () => { q.blur(); pick(ms.find((m) => m.id === b.dataset.gf)); }; }); };
      show([mine], "시험으로 나에게 보내기");
      const run = async () => {
        const [nick, no] = q.value.trim().split("#").map((x) => (x || "").trim()), key = nick.replace(/[%_,()]/g, ""), my = ++seq;
        if (!key) { show([mine], "시험으로 나에게 보내기"); return; }
        const { data } = await db.from("members").select("id,nickname").ilike("nickname", `%${key}%`).limit(no ? 200 : 20);
        if (my !== seq || !$("gfList")) return; // 그새 다른 글자를 적었으면 옛 결과는 버려요
        show((data || []).filter((m) => !no || (TS.tagNo && TS.tagNo(m.id).startsWith(no.replace(/\D/g, "")))).slice(0, 20).map((m) => ({ id: m.id, name: m.nickname })));
      };
      q.oninput = () => { clearTimeout(tm); tm = setTimeout(run, 250); };
      box.querySelector("form").onsubmit = (e) => { e.preventDefault(); clearTimeout(tm); run(); q.blur(); };
    };
    d.querySelectorAll("[data-kind]").forEach((b) => { b.onclick = () => { kind = b.dataset.kind; paint(); }; });
    go.onclick = async () => {
      if (!who) return;
      const k = KIND[kind], { id: uid, name } = who, why = $("gfWhy").value.trim();
      if (!await TS.ask(`${name} 님에게 ${k.label} 쿠폰 1장을 보낼까요?${kind === "launch" ? " 받는 사람 쿠폰함에 들어가요." : " 메일도 같이 가요."}`, "보내기", "취소")) return;
      go.disabled = true;
      const res = kind === "launch"
        ? await db.rpc("admin_give_launch_coupon", { target: uid, why })
        : await db.rpc("admin_give_coupon", { target: uid, why, n: k.days });
      if (res.error || !res.data) { go.disabled = false; alert("보내지 못했어요. 서버 설정(SQL)을 확인하거나 잠시 뒤 다시 시도해 주세요."); return; }
      if (kind === "launch") toast(`${name} 님 쿠폰함에 ${k.label}을 보냈어요`);
      else { const r = await db.functions.invoke(MAIL_FN, { body: { id: res.data, action: "approved" } }).catch((e) => ({ error: e })); toast(r && !r.error ? `${name} 님에게 ${k.label} 쿠폰과 메일을 보냈어요` : `쿠폰은 보냈어요 (메일은 보내지 못했어요)`); }
      who = null; $("gfWhy").value = ""; find(); paint();
      await load(); if (rerender) rerender();
    };
    find(); paint();
  }

  // ---------- 가입할 때 적은 추천인 코드 → 서버에 기록 (처음 로그인할 때 한 번) ----------
  const MSG = { bad: "추천인 코드 모양이 맞지 않아요.", notfound: "추천인 코드를 찾지 못했어요.", self: "내 코드는 추천인으로 쓸 수 없어요.", late: "추천인 코드는 가입 후 7일 안에만 넣을 수 있어요.", already: "이미 추천인 코드를 등록했어요." };
  // ✍️ 추천인 코드 넣기: 앱스토어 · 플레이스토어에서 받은 친구는 초대 링크의 코드가 앱까지 따라오지 못해요 → 나 → 친구 초대에서 직접 넣어요
  function openRef(rerender) {
    const d = TS.meSheet("refDlg", "추천인 코드 넣기", `<div class="ap rd"><b>친구에게 받은 코드를<br>입력해 주세요</b><input id="rfCode" type="text" lang="en" inputmode="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="추천인 코드" placeholder="Z3F2A9C41" value="${esc(savedRef())}"><p id="rfMsg" role="status"></p></div>`,
      `<div class="ap">${goBtn("data-rf", "추천인 코드 넣기")}<p class="ap-n">친구에게 초대 1명이 더해져요</p></div>`);
    const inp = d.querySelector("#rfCode"), b = d.querySelector("[data-rf]"), msg = (t) => { d.querySelector("#rfMsg").textContent = t || ""; };
    const tidy = () => { // 카톡 문구째 붙여 넣어도 코드만 골라내요
      const hit = inp.value.toUpperCase().match(/Z[0-9A-F]{8}(?![0-9A-Z])/); const v = hit ? hit[0] : inp.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 9);
      if (v !== inp.value) inp.value = v; msg(""); b.disabled = !codeOk(v);
    };
    inp.oninput = (e) => { if (!e.isComposing) tidy(); }; inp.addEventListener("compositionend", tidy); tidy();
    inp.onkeydown = (e) => { if (e.key === "Enter" && !b.disabled) b.click(); };
    b.onclick = async () => {
      b.disabled = true; b.textContent = "확인하는 중…";
      let data = null, error = null; try { ({ data, error } = await db.rpc("set_referrer", { code: inp.value })); } catch (e) { error = e; }
      if (error || (data !== "ok" && data !== "already")) { b.textContent = "추천인 코드 넣기"; b.disabled = false; if (TS.haptic) TS.haptic("strong"); msg(error ? "지금은 등록하지 못했어요. 잠시 뒤 다시 해 주세요" : MSG[data] || MSG.notfound); return; }
      try { localStorage.setItem("zone.refDone." + me(), "1"); localStorage.removeItem("zone.refCode"); } catch (e) { /* 무시 */ }
      if (TS.haptic) TS.haptic("ok"); inp.blur(); st.canRef = false; d.close(); if (rerender) rerender(); toast(data === "ok" ? "추천인 코드가 등록됐어요. 함께 시작해요!" : MSG.already);
    };
  }
  let refBusy = false;
  async function applyPendingRef() {
    const u = TS.auth && TS.auth.user; if (!u || refBusy) return;
    const code = u.user_metadata && u.user_metadata.ref;
    const k = "zone.refDone." + u.id;
    try { if (!code || localStorage.getItem(k)) return; } catch (e) { if (!code) return; }
    refBusy = true;
    let data = null, error = null;
    try { ({ data, error } = await db.rpc("set_referrer", { code })); } catch (e) { error = e; } finally { refBusy = false; }
    if (error) return; // 서버 설정 전이면 다음에 다시
    try { localStorage.setItem(k, "1"); } catch (e) { /* 무시 */ }
    if (data === "ok") toast("추천인 코드가 등록됐어요. 함께 시작해요!");
    else if (MSG[data]) toast(MSG[data]);
  }
  window.addEventListener("ts:auth", () => { applyPendingRef(); });

  // 초대 링크(invite.html?c=코드)로 들어왔으면 가입 화면에 코드를 미리 채워 둬요
  try { const c = new URLSearchParams(location.search).get("c"); if (c && codeOk(c)) localStorage.setItem("zone.refCode", cleanCode(c)); } catch (e) { /* 무시 */ }
  const savedRef = () => { try { return localStorage.getItem("zone.refCode") || ""; } catch (e) { return ""; } };

  // 나 탭 줄에 적을 것
  const info = () => ({ member: st.loaded && isMember(), days: daysLeft(), coupons: st.loaded ? usableCp().length : 0, admin: isAdmin(), todo: st.adminReq + st.adminGift + st.adminCp });
  TS.invite = { savedRef, load: loadCached, reload: load, info, tab: (t) => { invTab = t; }, openGiftShop: (tab) => openPay(true, tab), openRedeem, cardsHtml, bind, codeOf, cleanCode, codeOk, inviteText };
  TS.openApply = () => openPay(false); // 💳 나 탭 · 멤버십 공지의 신청하기
  TS.openMeetSignup = openMeetSignup; // 📅 커뮤니티 공지 → 모임 신청 패널
})();
