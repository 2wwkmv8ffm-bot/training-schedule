// 🎁 친구 초대(추천인 코드 · 카톡 공유) + 💎 ZONE 코칭 멤버십(신청 · 운영자 승인)
// 서버 규칙: schema_referral.sql (추천은 서버 함수 set_referrer 로만 기록돼요)
(function () {
  const TS = window.TS;
  const { db } = TS;
  const esc = (s) => TS.escapeHtml(s == null ? "" : s);
  const $ = (id) => document.getElementById(id);
  const me = () => (TS.auth && TS.auth.user && TS.auth.user.id) || null;
  const isAdmin = () => !!(TS.isOwner && me() && TS.isOwner(me()));
  const toast = (t) => { const el = document.createElement("div"); el.className = "toast"; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 3500); };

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
  const payOn = () => !!(PAY.kakaoLink || (PAY.bank && PAY.account));
  const NEED = 10; // 추천 10명마다 1개월권
  const BENEFITS = [
    ["🏊", "월 1회 오프라인 모임 (2시간)", "코치에게 수영 · 자전거 · 달리기 자세와 훈련법을 직접 배우고, 함께 운동하는 시간이에요."],
    ["💬", "카카오톡 1:1 자세 피드백", "운동 영상을 보내면 코치가 자세를 하나하나 짚어서 교정 포인트를 알려드려요."],
    ["📞", "주 1회 코치 전화 상담", "이번 주 훈련 · 컨디션 · 대회 준비 고민을 매주 전화로 함께 풀어요."],
  ];
  // 👑 프라이빗 코칭: 극소수 정예 (인원은 보여 주지 않아요)
  const PRIV = [
    ["✅", "코칭 멤버십 혜택 전부", "모임 · 카톡 자세 피드백 · 주 1회 통화를 모두 받아요."],
    ["📝", "나만의 훈련표를 코치가 직접 수정", "앱이 짠 훈련표를 내 몸 상태와 일정에 맞게 코치가 직접 고쳐 드려요."],
    ["👀", "코치가 가까이서 꾸준히 관리", "훈련 · 컨디션 · 기록을 코치가 계속 지켜보고 챙겨요."],
    ["🏁", "대회 전 레이스 전략 · 대회 후 리뷰", "목표 대회에 맞춘 전략을 함께 짜고, 끝나면 같이 돌아봐요."],
  ];
  // 💎 멤버십 3단계 — 정가를 먼저 보여 주고(줄 긋기) 출시 기념가를 나중에
  const TIERS = {
    meet: { icon: "🤝", name: "모임 멤버십", was: "119,000원", price: "79,000원", sub: "월 1회 모임만 (피드백 · 통화 없음)", items: [BENEFITS[0]] },
    coach: { icon: "💎", name: "코칭 멤버십", was: "149,000원", price: "99,000원", sub: "모임 + 카톡 피드백 + 주 1회 통화", items: BENEFITS, badge: "추천" },
    private: { icon: "👑", name: "프라이빗 코칭", was: "299,000원", price: "199,000원", sub: "극소수 정예 · 자리가 차면 신청을 받지 않아요", items: PRIV, badge: "정예" },
  };
  const TIER_ORDER = ["meet", "coach", "private"];
  const onSale = () => today() <= SALE_END;
  const priceHtml = (t) => onSale()
    ? `<span class="tier-was"><s>정가 ${t.was}</s> <b>${Math.round((1 - parseInt(t.price.replace(/\D/g, "")) / parseInt(t.was.replace(/\D/g, ""))) * 100)}%</b></span><span><b class="tier-num">${t.price}</b><small>/월</small></span>`
    : `<span><b class="tier-num">${t.was}</b><small>/월</small></span>`;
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
    ? `🚨 ${TIERS.meet.price} → 0원 🚨\n\n지금 ZONE 들어오면\n${TIERS.meet.price}짜리 멤버십 체험권을\n단돈 0원에 받아요 🎟️\n\n⏰ 딱 ${md(tkLast())}까지!\n지금 아니면 제값 다 내야 해요.\n\n수영·자전거·러닝 훈련도\n내 기록에 맞춰 자동으로 짜 줘요 🏃\n\n👇 내 코드로 바로 들어와요\n추천인 코드  ${code}\n${inviteUrl(code)}`
    : `🎁 친구 초대 = ${TIERS.meet.price} 🎁\n\nZONE 가입하고\n친구 초대만 하면\n${TIERS.meet.price} 혜택을 챙겨요.\n\n수영·자전거·러닝 훈련도\n내 기록에 맞춰 자동으로 짜 줘요 🏃\n\n혼자 하지 말고 같이 해요!\n\n👇 내 코드로 바로 시작\n추천인 코드  ${code}\n${inviteUrl(code)}`;

  const st = { loaded: false, left: 0, total: 0, coupons: [], endsOn: null, req: null, adminReq: 0, adminCp: 0, meetups: null, usedMeets: {}, tk: null };
  const today = () => { const d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().slice(0, 10); }; // 한국 날짜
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
    if (!launchTried) { launchTried = true; try { const { data: cid } = await db.rpc("zone_claim_launch_coupon"); if (cid) db.functions.invoke(MAIL_FN, { body: { action: "welcome", id: cid } }).catch(() => {}); } catch (e) { /* 서버 설정(SQL) 전이면 무시 */ } }
    const [r1, r2, r3, r4, r5, r6] = await Promise.all([ // 6개를 한꺼번에 물어봐요 (예전엔 2개가 앞의 것을 기다렸다가 따로 갔어요)
      db.from("referrals").select("referee,coupon_id").eq("referrer", uid),
      db.from("coupons").select("*").eq("user_id", uid).order("created_at"),
      db.from("memberships").select("*").eq("user_id", uid).maybeSingle(),
      db.from("membership_requests").select("id,status,created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(1),
      db.from("zone_settings").select("ticket_from,ticket_days").eq("id", 1).maybeSingle(),
      db.rpc("zone_upcoming_meetups"),
    ]);
    if (r1.error) { st.loaded = false; return; } // 서버 설정(SQL) 전
    st.total = (r1.data || []).length;
    st.left = (r1.data || []).filter((r) => !r.coupon_id).length;
    st.coupons = r2.data || [];
    st.endsOn = (r3.data && r3.data.ends_on) || null;
    st.plan = (r3.data && r3.data.plan) || "coach"; // 모임 · 코칭 · 프라이빗 (서버 설정 전이면 코칭)
    st.req = (r4.data && r4.data[0]) || null;
    // 🎟️ 가입 선물 기간 (시작일 · 며칠) — 서버 설정 전이면 null
    { const { data: zs, error: ze } = r5; st.tk = ze ? null : zs || {}; }
    // 📅 다음 모임 일정 (서버 설정 schema_meetups.sql 전이면 null)
    { const { data: mu, error: me2 } = r6;
      st.meetups = me2 ? null : mu || [];
      const ids = [...new Set(st.coupons.filter((c) => c.meetup_id).map((c) => c.meetup_id))];
      st.usedMeets = {};
      if (ids.length && !me2) { const { data: um } = await db.from("meetups").select("*").in("id", ids); (um || []).forEach((m) => { st.usedMeets[m.id] = m; }); } }
    if (isAdmin()) {
      const [a1, a2] = await Promise.all([
        db.from("membership_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
        db.from("coupons").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);
      st.adminReq = a1.count || 0; st.adminCp = a2.count || 0;
    }
    st.loaded = true; loadedAt = Date.now(); loadedUid = uid;
    monthlyTick();
  }
  const MAIL_FN = "dynamic-processor"; // 수파베이스에 올린 쿠폰 메일 함수 이름
  // 📧 쿠폰 메일 (서버 함수 coupon-mail 이 쿠폰 상태를 다시 확인하고 한 번만 보내요)
  const mail = (id, action) => db.functions.invoke(MAIL_FN, { body: { id, action } }).catch(() => {});
  // 📅 매달 1일이 지나면 지난달 1등 쿠폰 (팔로워 1등은 바로 사용) — 하루 한 번만 확인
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
    if (!await TS.ask(`이 ${label}에 신청할까요?\n\n📅 ${when(m.starts_at)}\n📍 ${m.place}${m.plan ? `\n🏃 ${m.plan}` : ""}`, "신청하기", "취소")) return;
    b.disabled = true;
    const { data, error } = await db.rpc("zone_signup_meetup", { mid: m.id });
    const MSG = { paid: "🎉 신청했어요! 그날 만나요.", free: "🎟️ 모임 멤버십 체험으로 신청했어요! 그날 만나요.", already: "이미 신청했어요.", full: "정원이 찼어요. 유료 멤버십이면 참여할 수 있어요.", noticket: "쓸 수 있는 모임 멤버십 체험이 없어요.", expired: "모임 멤버십 체험 사용 기한(6개월)이 지났어요.", noprivate: "프라이빗 코칭 멤버만 신청할 수 있어요.", closed: "이미 시작했거나 없는 모임이에요.", login: "로그인이 필요해요." };
    if (error) { b.disabled = false; alert("신청하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
    if (data === "paid" || data === "free") {
      toast(MSG[data]);
      if (TS.notifyOwner) TS.notifyOwner("[ZONE] 모임 신청", { 닉네임: (TS.auth.member && TS.auth.member.nickname) || "", 이메일: (TS.auth.user && TS.auth.user.email) || "", 종류: label, 모임: `${when(m.starts_at)} · ${m.place}`, 방식: data === "paid" ? "유료 멤버" : "모임 멤버십 체험", 안내: "앱 → 나 → 운영자 · 다음 모임 일정에서 신청자 확인" });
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
    const d = dlg("meetSignDlg");
    const draw = async () => {
      await load();
      const member = isMember();
      const privateMember = member && st.plan === "private";
      const hasGift = hasGiftNow();
      const vis = (st.meetups || []).filter((m) => (m.kind === "private" ? privateMember : member || hasGift));
      const status = member
        ? `<p class="hint" style="margin:0 0 4px">멤버십 이용 중이라 바로 신청할 수 있어요.</p>`
        : hasGift
          ? `<p class="hint" style="margin:0 0 4px">모임 멤버십 체험 1장이 있어요 · 선착순 12명 안에 신청하세요.</p>`
          : `<p class="hint" style="margin:0 0 4px">모임 멤버십 체험이 있어야 신청할 수 있어요. (가입 선물로 드려요 · 앱 → 나)</p>`;
      const body = (noticeText ? `<div class="ms-notice">${esc(noticeText)}</div>` : "")
        + status
        + (vis.length
          ? `<div class="hint" style="margin:8px 0 2px">다음 모임 — 보고 신청하세요</div>${vis.map(meetRowHtml).join("")}`
          : `<div class="note">지금 신청할 수 있는 모임이 없어요. 새 공고가 뜨면 여기에 보여요.</div>`);
      d.innerHTML = `<div class="wide-hd"><b>모임 신청</b><button type="button" class="wide-x" aria-label="닫기">✕</button></div><div class="rep-body">${body}</div>`;
      d.querySelector(".wide-x").onclick = () => d.close();
      bindMeetBtns(d, draw);
    };
    await draw();
    if (!d.open) d.showModal();
  }

  // ---------- "나" 탭 카드 ----------
  const monthKo = (p) => (p ? `${+p.slice(5, 7)}월 ` : "");
  const cpName0 = (c) => (c.source === "launch" ? "🎟️ 모임 멤버십 체험" : c.source === "referral" ? "🎁 친구 10명 초대" : c.source === "likes" ? (/W/.test(c.period || "") ? "❤️ 주간 좋아요 1등" : `❤️ ${monthKo(c.period)}좋아요 1등`) : c.source === "gift" ? `💝 ZONE 선물${c.note && c.note !== "운영자 선물" ? ` · ${c.note}` : ""}` : `👑 ${monthKo(c.period)}팔로워 1등`);
  const cpName = (c) => `${cpName0(c)}${c.days >= 365 ? " · 1년권" : ""}${c.plan === "meet" ? ` · ${TIERS.meet.name} (${TIERS.meet.price} 상당)` : ""}`;
  function cardsHtml(section) {
    if (!me() || !st.loaded) return "";
    const code = codeOf(me());
    const recent = (c) => c.used_at && Date.now() - new Date(c.used_at) < 40 * 864e5;
    // ⏳ 가입 선물(모임 멤버십 체험) 사용 기한: 받은 날부터 6개월
    const giftLive = (c) => !c.expires_at || new Date(c.expires_at) > Date.now();
    const giftDue = (c) => { if (!c.expires_at) return null; const dt = new Date(c.expires_at); return { days: Math.ceil((dt - Date.now()) / 864e5), ds: `${dt.getFullYear()}.${dt.getMonth() + 1}.${dt.getDate()}` }; };
    const usable = st.coupons.filter((c) => c.status === "approved" && c.source !== "launch");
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
    const TI = { meet: "people", coach: "gem", private: "crown" };
    const tierHtml = (k) => { const t = TIERS[k]; return `<div class="tier tier-${k}">
        <div class="tier-top"><i>${I(TI[k])}</i><b class="tier-name">${t.name}${t.badge ? `<span class="tier-badge">${t.badge}</span>` : ""}</b><span class="tier-price">${priceHtml(t)}</span></div>
        <p class="tier-sub">${t.sub}</p>
        <div class="tier-items">${t.items.map(([, n]) => `<div>${I("check")}<span>${n}</span></div>`).join("")}</div>
        <button type="button" class="tier-go" data-tier="${k}">${k === "private" ? "정예 멤버 문의하기" : k === "meet" ? "모임만 신청" : "코칭 멤버십 신청"}</button></div>`; };
    const sale = onSale() ? `<div class="sale-band">${I("fire")}출시 기념 할인 · ${+SALE_END.slice(0, 4)}년 ${+SALE_END.slice(5, 7)}월 ${+SALE_END.slice(8)}일까지</div>` : "";
    const inviteCard = `<section class="vc iv-tk"><span class="vc-k">${I("gift")}10명 = 149,000원 혜택</span>
          <b class="iv-main">친구 ${NEED}명 = <em>149,000원</em></b><p>정가 149,000원짜리 코칭 멤버십 한 달을 그냥 드려요</p>
          <div class="iv-g"><span><i>${I("people")}</i>모임</span><u>+</u><span><i>${I("chat")}</i>카톡 피드백</span><u>+</u><span><i>${I("call")}</i>주 1회 코치 통화</span></div></section>
        ${tkOpen() ? `<p class="iv-s3">${I("ticket")}친구도 ${md(tkLast())}까지 가입하면 모임 멤버십 체험 0원</p>` : ""}
        <section class="sh-c iv-c"><div class="iv-n"><span>무료까지<b>${st.left}<small>/${NEED}명</small></b></span><span>지금까지 ${st.total}명 초대</span></div>
          <div class="iv-st" role="img" aria-label="추천 ${st.left}/${NEED}명">${Array.from({ length: NEED }, (_, k) => `<i${k < st.left ? ' class="on"' : ""}></i>`).join("")}<u${st.left >= NEED ? ' class="on"' : ""}>${I("gift")}</u></div>
          <div class="iv-code"><span>내 추천 코드</span><b id="invCode">${esc(code)}</b></div></section>
        <div class="iv-b"><button type="button" class="iv-k" id="invKakao"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3.5C6.75 3.5 2.5 6.86 2.5 11c0 2.68 1.79 5.03 4.47 6.35-.18.64-.66 2.4-.76 2.77-.12.46.17.45.36.33.15-.1 2.4-1.63 3.37-2.28.53.08 1.09.11 1.66.11 5.25 0 9.5-3.36 9.5-7.5S17.25 3.5 12 3.5"/></svg>카카오톡으로 초대</button><button type="button" id="invCopy">${I("copy")}문구 복사</button></div>`;
    const msHero = `<section class="vc mb"><span class="vc-k">${I("gem")}ZONE 코칭 멤버십</span>${member
      ? `<b class="mb-t">${esc((TIERS[st.plan] || TIERS.coach).name)} 이용 중</b><div class="mb-d"><b>${daysLeft()}일 <small>남음</small></b><span>${esc(st.endsOn)}까지</span></div>`
      : st.req && st.req.status === "new" ? `<b class="mb-t">신청 완료</b><p>이메일로 안내드려요</p>` : `<b class="mb-t lg">앱이 짜 주는 훈련에 <em>전 국가대표</em>의 코칭이 더해져요</b>`}</section>`;
    const msCard = msHero + (member ? "" : sale) + ticketHtml + (member
      ? `<div class="sh-g"><button type="button" class="sh-r" id="msOpen">${I("mail")}<span class="sh-l">멤버십 혜택 · 이메일 남기기</span><i class="sh-go">${I("chev")}</i></button>
          <details class="tier-more"><summary class="sh-r">${I("gem")}<span class="sh-l">멤버십 종류 · 가격 보기</span><i class="sh-go dn">${I("chev")}</i></summary><div>${sale}${TIER_ORDER.map(tierHtml).join("")}</div></details></div>`
      : TIER_ORDER.map(tierHtml).join(""));
    const row = TS.shRow, noE = (t) => String(t).replace(/^[^\wㄱ-힣]+/, ""); // 앞 이모지 대신 선 아이콘
    const cpI = (c) => I({ launch: "ticket", referral: "gift", likes: "like", gift: "gift" }[c.source] || "crown");
    const go = (attr, t) => `<button type="button" class="primary pill" ${attr}>${t}</button>`;
    const couponCard = (usable.length || ready.length || pend.length || used.length) ? `<h4 class="sh-t">내 쿠폰<span>1장 = 멤버십 30일</span></h4><div class="sh-g">
        ${ready.map((c) => row(I("gift"), "친구 10명 초대 달성!", "[쿠폰 받기]를 누르면 운영자 확인 후 쿠폰함에 들어와요", go(`data-reqcp="${c.id}"`, "쿠폰 받기"))).join("")}
        ${usable.map((c) => row(cpI(c), esc(noE(cpName(c))), `원할 때 사용하세요 · 사용한 날부터 ${c.days >= 365 ? "1년(365일)" : "30일"}${isMember() ? " (지금 멤버 기간 뒤에 이어져요)" : ""}`, go(`data-usecp="${c.id}"`, "사용하기"))).join("")}
        ${pend.map((c) => row(cpI(c), esc(noE(cpName(c))), "운영자 확인 중 · 승인되면 메일로 알려 드려요", '<span class="sh-v">승인 대기</span>')).join("")}
        ${used.map((c) => row(cpI(c), esc(noE(cpName(c))), c.source === "followers" ? "자동으로 사용됐어요 · 멤버십 30일" : "사용했어요 · 멤버십 30일", `<span class="sh-v">${I("check")}사용함</span>`)).join("")}</div>` : "";
    const pl = (id, t) => `<button type="button" class="pill" id="${id}">${t}</button>`;
    const adminCard = isAdmin() ? `<h4 class="sh-t">운영자 · 멤버십</h4><div class="sh-g">
        ${row(I("ticket"), "가입 선물 기간", tkLast() ? `${md(st.tk.ticket_from)} ~ ${md(tkLast())} 가입자 (${st.tk.ticket_days}일)${tkOpen() ? " · 진행 중" : today() > tkLast() ? " · 끝남" : " · 시작 전"}` : "아직 안 정했어요 (아무도 못 받아요)", pl("admTk", "정하기"))}
        ${row(I("plan"), "다음 모임 일정 적기", "체험 가진 회원이 보고 쓸지 정해요", pl("admMeet", "적기"))}
        ${row(I("mail"), `새 멤버십 신청 <b class="hot">${st.adminReq}건</b>`, "", pl("admMsReq", "보기"))}
        ${row(I("medal"), `쿠폰 승인 대기 <b class="hot">${st.adminCp}건</b>`, "추천 · 좋아요 1등", pl("admCp", "보기"))}
        ${row(I("gift"), "쿠폰 직접 보내기", "내가 고른 회원에게 · 메일 같이 가요", pl("admGift", "보내기"))}</div>` : "";
    if (section === "invite") return inviteCard;
    if (section === "membership") return msCard + couponCard + adminCard;
    return inviteCard + msCard + couponCard + adminCard;
  }
  // ⚙️ 설정의 "내 요금제" 줄 → 멤버십 줄 (누르면 안내 · 신청)
  function msRowHtml() { return ""; } // 멤버십은 친구 초대 카드 밑으로 옮겼어요
  function bind(rerender) {
    if ($("msOpen")) $("msOpen").onclick = () => openMembership(rerender, "member");
    document.querySelectorAll("[data-tier]").forEach((b) => { b.onclick = () => openMembership(rerender, b.dataset.tier); });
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
      toast("📨 쿠폰을 신청했어요. 운영자가 확인하면 메일로 알려 드려요.");
      await load(); if (rerender) rerender();
    }; });
    document.querySelectorAll("[data-usecp]").forEach((b) => { b.onclick = async () => {
      const c0 = st.coupons.find((x) => x.id === +b.dataset.usecp) || {}; const len = (c0.days || 30) >= 365 ? "1년(365일)" : "30일";
      if (!await TS.ask(isMember() ? `쿠폰을 사용할까요? 지금 멤버 기간이 끝나는 날에서 ${len}이 더해져요.` : `쿠폰을 사용할까요? 오늘부터 ${len} 동안 멤버예요.`, "사용하기", "나중에")) return;
      const { data, error } = await db.rpc("use_coupon", { cid: +b.dataset.usecp });
      if (error || !data) { alert("쿠폰을 사용하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      toast(`✅ 멤버십 시작 · ${data}까지`);
      if (TS.notifyOwner) TS.notifyOwner("[ZONE] 쿠폰 사용 · 멤버십 시작", { 닉네임: (TS.auth.member && TS.auth.member.nickname) || "", 끝나는날: data, 안내: "모임 · 피드백 일정을 이메일로 안내해 주세요" });
      await load(); if (rerender) rerender();
    }; });
    // 📅 모임 · 프라이빗 신청 · 취소 (공통 핸들러 — 커뮤니티 공지 패널과 같은 로직)
    bindMeetBtns(document, () => { if (rerender) rerender(); });
  }

  // ---------- 복사 · 카톡 공유 ----------
  async function copyText(t) {
    let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { /* 아래 방법으로 */ }
    if (!ok) { const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select(); try { ok = document.execCommand("copy"); } catch (e) { /* 무시 */ } ta.remove(); }
    toast(ok ? "📋 초대 문구를 복사했어요. 카톡 대화창에 붙여 넣어 보내 주세요." : "복사하지 못했어요. 추천 코드를 길게 눌러 복사해 주세요.");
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
  async function shareKakao(code) {
    const url = inviteUrl(code);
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
          imageUrl: new URL("app-icon-1024.png", location.href).href,
          link: { mobileWebUrl: url, webUrl: url },
        },
        buttons: [{ title: "초대 받기", link: { mobileWebUrl: url, webUrl: url } }],
      });
    } catch (e) {
      if (await TS.ask("카카오톡을 열지 못했어요. 대신 초대 문구를 복사할까요? 카톡 대화창에 붙여 넣으면 돼요.", "문구 복사", "닫기")) copyText(inviteText(code));
    }
  }

  // ---------- 멤버십 안내 · 신청 ----------
  function dlg(id) {
    let d = $(id);
    if (!d) { d = document.createElement("dialog"); d.id = id; d.className = "wide-dlg"; document.body.appendChild(d); }
    return d;
  }
  const REFUND = `<div class="ms-ft"><a href="terms.html#biz" target="_blank" rel="noopener">사업자 정보</a><details class="ms-refund"><summary>환불 규정</summary>
          <ol>
            <li>결제 후 7일 안에, 아직 혜택(모임 · 피드백 · 통화)을 하나도 받지 않았다면 <b>전액 환불</b>해 드려요.</li>
            <li>혜택을 받기 시작한 뒤에는 이용한 날짜만큼 빼고 남은 날짜만큼 환불해 드려요 (30일 기준 일할 계산). 이미 참석한 모임이나 받은 통화 · 피드백은 환불되지 않아요.</li>
            <li>운영자 사정으로 모임이 취소되면 다음 달로 미루거나, 원하시면 그만큼 환불해 드려요.</li>
            <li>무료 쿠폰(친구 초대 · 1등 혜택 · 선물)으로 받은 멤버십은 환불 대상이 아니에요.</li>
            <li>쿠폰 · 상담 후 수동 결제로 시작한 멤버십은 <b>자동으로 연장되지 않아요</b> — 계속 이용하려면 다시 신청하시면 돼요. <b>카드 정기결제</b>로 등록한 경우에는 해지하기 전까지 매월 같은 금액이 <b>자동으로 결제 · 연장</b>되고, 앱 <b>멤버십</b> 화면에서 <b>언제든 해지</b>할 수 있어요 (해지하면 다음 결제일부터 청구되지 않고, 이미 결제한 기간은 그대로 이용해요).</li>
            <li>환불 신청: <b class="sel">cksdnr990605@naver.com</b> 으로 이름과 결제일을 보내 주세요. 영업일 3일 안에 결제하신 방법으로 환불해 드려요.</li>
          </ol></details></div>`;
  // 신청서 넣기 + 코치 연락처(카톡 · 전화) 메일 + 운영자 알림. 메일이 안 가면 운영자에게만 예전 알림
  async function sendApply(plan, contact, name) {
    const T = TIERS[plan];
    let { data: rq, error } = await db.from("membership_requests").insert({ user_id: me(), name, contact, plan }).select("id").single();
    if (error && /plan/.test(error.message || "")) ({ data: rq, error } = await db.from("membership_requests").insert({ user_id: me(), name: `[${T.name}] ${name}`.slice(0, 30), contact }).select("id").single()); // 서버 설정 전
    if (error) return { ok: false };
    let sent = false;
    try { const r = await db.functions.invoke(MAIL_FN, { body: { action: "apply", id: rq && rq.id } }); sent = !r.error && r.data && r.data.ok; } catch (e) { /* 아래로 */ }
    if (!sent && TS.notifyOwner) TS.notifyOwner("[ZONE] 새 멤버십 신청", { 닉네임: (TS.auth.member && TS.auth.member.nickname) || "", 멤버십: T.name, 이메일: contact, 안내: "앱 → 나 → 운영자 · 멤버십에서 확인" });
    return { ok: true, sent };
  }

  // ---------- 💳 신청하기 (멤버십 공지의 버튼) : 고르기 → 결제 앱 열기 → 결제했어요 → 끝 ----------
  // 송금은 앱이 알 수 없어서, 돌아와서 '결제했어요'를 눌러야 운영자에게 신청이 가요. 그 사이 앱이 꺼져도 이어지게 WAIT에 적어 둬요
  const WAIT = "zone.pay.wait", AP_SUB = { meet: "월 1회 모임 2시간", coach: "월 1회 모임 + 피드백 + 통화", private: "코칭 전부 + 훈련표 수정" };
  const won = (t) => +nowPrice(t).replace(/\D/g, "");
  const waitGet = () => { try { const w = JSON.parse(localStorage.getItem(WAIT) || "null"); return w && TIERS[w.k] && Date.now() - w.at < 864e5 ? w : null; } catch (e) { return null; } };
  const waitSet = (w) => { try { if (w) localStorage.setItem(WAIT, JSON.stringify(w)); else localStorage.removeItem(WAIT); } catch (e) { /* 무시 */ } };
  const PM = { card: "카드", kakao: "카카오페이", toss: "토스", bank: "계좌이체" };
  const payWays = () => [TS.billing && TS.billing.ready() && "card", PAY.kakaoLink && "kakao", PAY.tossLink && "toss", PAY.bank && PAY.account && "bank"].filter(Boolean);
  const payHref = (m, k) => (m === "kakao" ? PAY.kakaoLink : m === "toss" ? PAY.tossLink.replace(/amount=\d+/, "amount=" + won(TIERS[k])) : ""); // 토스는 금액까지 채워서 열어요
  async function openApply() {
    if (!me()) { toast("로그인이 필요해요."); return; }
    if (!st.loaded) await load();
    const ways = payWays(), mail0 = (TS.auth.user && TS.auth.user.email) || "", nick = ((TS.auth.member && TS.auth.member.nickname) || "회원").slice(0, 12);
    let k = "coach", m = ways[0], sent = false;
    const w = waitGet(); if (w) { k = w.k; m = ways.includes(w.m) ? w.m : m; }
    const show = (title, html) => TS.meSheet("applyDlg", title, `<div class="ap">${html}</div>`);
    const copyBank = async () => { try { await navigator.clipboard.writeText(`${PAY.bank} ${PAY.account}`); toast("계좌번호를 복사했어요"); } catch (e) { /* 화면에 적혀 있어요 */ } };
    const opener = (cls, label) => (payHref(m, k) ? `<a class="${cls}" data-pay href="${payHref(m, k)}"${m === "kakao" ? ' target="_blank"' : ""} rel="noopener">${label}</a>` : `<button type="button" class="${cls}" data-pay>${label}</button>`);
    const done = () => { const d = show("멤버십 신청", `<section class="ap-ok"><i>${I("check")}</i><b>${k === "private" ? "문의를 보냈어요" : "신청됐어요"}</b><p>${k === "private" ? "자리를 확인하고 코치가 연락드려요" : isMember() ? "입금이 확인되면 남은 기간에 30일이 더해져요" : "입금이 확인되면 그날부터 30일 동안 멤버예요"}</p></section>
      ${sent ? `<p class="ap-n">코치 연락처를 이메일로 보냈어요</p>` : ""}<button type="button" class="primary ap-go" data-ok>확인</button>`); d.querySelector("[data-ok]").onclick = () => d.close(); };
    const submit = async (b, name) => {
      const t = b.textContent; b.disabled = true; b.textContent = "보내는 중…";
      const r = await sendApply(k, mail0 || "이메일 없음", name.slice(0, 30));
      if (!r.ok) { b.disabled = false; b.textContent = t; alert("신청을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      sent = r.sent; waitSet(null); if (TS.haptic) TS.haptic("ok"); load(); done();
    };
    const back = () => { // 결제 앱에 다녀온 뒤
      const d = show("결제 확인", `<section class="ap-amt"><span>${TIERS[k].name} · 30일</span><b>${nowPrice(TIERS[k])}</b></section>
        ${m === "bank" ? `<div class="sh-g"><div class="sh-r"><span class="sh-l">${esc(PAY.bank)} ${esc(PAY.account)}<small>${esc(PAY.holder)}</small></span><button type="button" class="pill" data-copy>복사</button></div></div>` : `<p class="ap-n">${PM[m]}에서 위 금액을 보내고 돌아와 주세요</p>`}
        <label class="ap-in">보낸 사람 이름<input id="apName" maxlength="12" autocomplete="name" placeholder="입금 확인에만 써요" /></label>
        <button type="button" class="primary ap-go" data-paid>결제했어요</button>
        <div class="ap-re">${m === "bank" ? "" : opener("link", `${PM[m]} 다시 열기`)}<button type="button" class="link" data-back>처음으로</button></div>`);
      const c = d.querySelector("[data-copy]"); if (c) c.onclick = copyBank;
      d.querySelector("[data-back]").onclick = () => { waitSet(null); pick(); };
      d.querySelector("[data-paid]").onclick = (e) => { const n = $("apName").value.trim(); if (!n) { $("apName").focus(); toast("보낸 사람 이름을 적어 주세요."); return; } submit(e.currentTarget, `${nick} · 입금 ${n}`); };
    };
    let agree = false;
    const pick = () => {
      const priv = k === "private";
      const d = show("멤버십 신청", `<div class="ap-l" role="radiogroup" aria-label="멤버십 고르기">${TIER_ORDER.map((x) => { const t = TIERS[x]; return `<button type="button" role="radio" aria-checked="${x === k}" class="ap-t${x === k ? " on" : ""}" data-k="${x}"><u>${I("check")}</u><span><b>${t.name.split(" ")[0]}${x === "coach" ? "<i>추천</i>" : ""}</b><small>${AP_SUB[x]}</small></span><em>${onSale() ? `<s>${t.was}</s>` : ""}<b>${nowPrice(t)}</b></em></button>`; }).join("")}</div>
        ${priv ? "" : `<h4 class="sh-t">결제 방법</h4><div class="ap-m" role="radiogroup" aria-label="결제 방법">${ways.map((x) => `<button type="button" role="radio" aria-checked="${x === m}" class="${x === m ? "on" : ""}" data-m="${x}">${PM[x]}</button>`).join("")}</div>`}
        <label class="ap-ck"><input type="checkbox" id="apAgree"${agree ? " checked" : ""} /><span>이름과 이메일을 운영자에게 보내는 데 동의해요</span></label>
        ${priv ? '<button type="button" class="primary ap-go" data-ask>자리 문의하기</button>' : opener("primary ap-go", `${nowPrice(TIERS[k])} 결제하기`)}
        <p class="ap-n">${priv ? "아직 돈이 나가지 않아요" : m === "card" ? "매달 자동 결제 · 언제든 해지" : isMember() ? "남은 기간에 30일이 더해져요 · 자동 결제 없음" : "30일 이용 · 자동으로 결제되지 않아요"}</p>${REFUND}`);
      d.querySelectorAll("[data-k]").forEach((b) => { b.onclick = () => { k = b.dataset.k; pick(); }; });
      d.querySelectorAll("[data-m]").forEach((b) => { b.onclick = () => { m = b.dataset.m; pick(); }; });
      const ck = $("apAgree"), ok = () => { if (agree) return true; const l = ck.closest("label"); l.classList.remove("no"); void l.offsetWidth; l.classList.add("no"); toast("동의를 먼저 눌러 주세요."); return false; };
      ck.onchange = () => { agree = ck.checked; ck.closest("label").classList.remove("no"); };
      const a = d.querySelector("[data-ask]"); if (a) a.onclick = () => { if (ok()) submit(a, nick); };
      const p = d.querySelector("[data-pay]"); if (p) p.onclick = (e) => {
        if (!ok()) { e.preventDefault(); return; }
        if (m === "card") { d.close(); try { TS.billing.start(k); } catch (e2) { alert("결제를 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요."); } return; }
        waitSet({ k, m, at: Date.now() }); if (m === "bank") copyBank();
        setTimeout(back, m === "bank" ? 0 : 400); // 링크가 먼저 열리게
      };
    };
    if (st.req && st.req.status === "new") { const d = show("멤버십 신청", `<section class="ap-ok"><i>${I("check")}</i><b>신청이 접수됐어요</b><p>코치가 확인하고 있어요</p></section><button type="button" class="primary ap-go" data-ok>확인</button>`); d.querySelector("[data-ok]").onclick = () => d.close(); return; }
    if (w) back(); else pick();
  }

  function openMembership(rerender, tier) {
    const d = dlg("msDlg");
    const k = TIERS[tier] ? tier : "coach", T = TIERS[k];
    const mv = isMember() && tier === "member"; // 멤버의 [멤버십 혜택 · 이메일 남기기] 창
    const waiting = st.req && st.req.status === "new";
    // 💛 송금 결제 안내 블록 (PAY 설정돼 있고, 일반 신청 창일 때만)
    const payBlock = (!mv && payOn()) ? `<div class="pay-box">
        <div class="pay-amt">💳 결제 금액 <b>${nowPrice(T)}</b> <span class="hint">· 송금 후 아래 신청</span></div>
        ${PAY.kakaoLink ? `<a class="pay-kakao" href="${PAY.kakaoLink}" target="_blank" rel="noopener">💛 카카오페이로 결제하기</a>` : ""}
        ${PAY.tossLink ? `<a class="pay-toss" href="${PAY.tossLink}" rel="noopener">🟦 토스로 결제하기</a>` : ""}
        ${PAY.bank && PAY.account ? `<button type="button" class="pay-copy" id="payCopy">🏦 계좌이체하기</button>` : ""}
      </div>` : "";
    d.innerHTML =`<div class="wide-hd"><b>${mv ? "💎 ZONE 코칭 멤버십" : `${T.icon} ${T.name}`}</b><span class="hint">${mv ? "" : `월 ${nowPrice(T)}`}</span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="rep-body">
        ${mv ? "" : `<p style="margin:0 0 2px;line-height:1.6">${k === "meet" ? "한 달에 한 번, <b>전 국가대표</b>와 2시간 같이 운동해요. 피드백 · 통화 없이 모임만 가볍게 참여해요." : k === "private" ? "<b>극소수 정예</b>로만 받아요. 자리가 차면 신청을 받지 않아요. 신청하시면 코치가 직접 확인하고 연락드려요." : "ZONE 앱이 <b>매일 훈련</b>을 짜 준다면, 멤버십은 거기에 <b>전 국가대표</b>의 코칭이 더해지는 거예요. 혼자 하기 어려운 자세 교정과 훈련 방향을 직접 봐 드려요."}</p>
          ${onSale() ? `<div class="sale-band" style="margin:8px 0 0">🔥 출시 기념가 <s style="opacity:.6;font-weight:500">정가 ${T.was}</s> → 월 ${T.price}</div>` : ""}`}
        <div class="ms-ben">${(mv ? BENEFITS : T.items).map(([i, t, s]) => `<div><span>${i}</span><div><b>${t}</b><p class="hint">${s}</p></div></div>`).join("")}</div>
        ${mv ? `<div class="note">✅ 멤버 이용 중이에요 · ${daysLeft()}일 남음 (${esc(st.endsOn)}까지). 모임 · 피드백 일정은 이메일로 안내해요.</div>
          ${(TS.billing && TS.billing.ready()) ? `<button type="button" class="pill" id="msCancel" style="width:100%;margin-top:8px">정기결제 해지</button>` : ""}` : ""}
        ${waiting ? `<div class="note">📨 ${mv ? "연락처를 받았어요." : "신청이 접수됐어요."} 적어 주신 <b>이메일</b>로 코치 카톡 · 전화번호를 보내 드렸어요. 메일이 안 보이면 스팸함도 확인해 주세요.</div>`
          : `${payBlock}${(!mv && TS.billing && TS.billing.ready()) ? `<button type="button" class="primary" id="msPay" style="width:100%">💳 카드로 바로 시작 · 매달 ${nowPrice(T)}</button>
            <p class="hint" style="margin:6px 0 0;text-align:center">카드 한 번 등록 → 매달 자동 결제 · 언제든 해지</p>
            <div style="text-align:center;color:var(--muted);font-size:12px;margin:12px 0 2px">또는 상담 먼저 받기</div>` : ""}<form id="msForm" class="ms-form">
            <p class="hint" style="margin:0">${mv ? "모임 · 피드백 안내를 받을 이메일을 남겨 주세요." : "신청하면 적어 주신 이메일로 <b>코치 카톡 · 전화번호</b>를 바로 보내 드려요. 연락 주시면 결제를 안내해 드리고, 결제가 확인되면 그날부터 30일 동안 멤버예요."}</p>
            <label>이메일<input id="msContact" type="email" maxlength="60" required autocomplete="email" inputmode="email" autocapitalize="off" value="${esc((TS.auth && TS.auth.user && TS.auth.user.email) || "")}" readonly placeholder="예: zone@naver.com" /></label>
            <p class="hint" style="margin:0">🔒 코치 연락처는 가입한 이메일로만 보내 드려요.</p>
            <label class="check" style="font-size:13px"><input type="checkbox" id="msAgree" required /> 안내를 위해 이메일을 운영자에게 보내는 데 동의해요</label>
            <button type="submit" class="primary" style="width:100%">${mv ? "이메일 남기기" : k === "private" ? "정예 멤버 문의하기" : `${T.name} 신청하기`}</button>
            ${mv ? "" : (payOn() ? '<p class="hint" style="margin:0">💛 위에서 송금하신 뒤 신청하면 접수돼요. 운영자가 입금을 확인하면 그날부터 30일 멤버예요.</p>' : '<p class="hint" style="margin:0">아직 돈이 나가지 않아요. 결제는 코치와 연락한 뒤에 해요.</p>')}</form>`}
        ${REFUND}
      </div>`;
    d.querySelector(".wide-x").onclick = () => d.close();
    // 💛 계좌 복사
    const pc = d.querySelector("#payCopy");
    if (pc) pc.onclick = async () => {
      const t = `${PAY.bank} ${PAY.account} ${PAY.holder}`.trim();
      try { await navigator.clipboard.writeText(t); toast("📋 복사됨 · " + t + " — 송금 후 신청해 주세요"); }
      catch (e) { toast("계좌: " + t); }
    };
    // 💳 카드로 바로 결제(정기결제) — 토스 키가 들어와 있을 때만 버튼이 떠요
    const pay = d.querySelector("#msPay");
    if (pay) pay.onclick = () => { d.close(); try { TS.billing.start(k); } catch (e) { alert("결제를 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요."); } };
    const cx = d.querySelector("#msCancel");
    if (cx) cx.onclick = async () => { if (await TS.billing.cancel()) { d.close(); await load(); if (rerender) rerender(); } };
    const f = d.querySelector("#msForm");
    if (f) f.onsubmit = async (e) => {
      e.preventDefault();
      const contact = $("msContact").value.trim(), name = ((TS.auth.member && TS.auth.member.nickname) || "회원").slice(0, 30);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) { alert("이메일 주소를 확인해 주세요."); return; }
      const btn = f.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "보내는 중…";
      const r = await sendApply(mv ? "coach" : k, contact, name);
      if (!r.ok) { btn.disabled = false; btn.textContent = "멤버십 신청하기"; alert("신청을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      if (r.sent) toast("📨 신청했어요! 메일함에서 코치 연락처를 확인해 주세요.");
      await load(); openMembership(rerender, tier); if (rerender) rerender();
    };
    if (!d.open) d.showModal();
  }

  // ---------- 운영자: 신청서 · 1개월권 ----------
  async function names(ids) {
    const nm = {}; if (!ids.length) return nm;
    const { data } = await db.from("members").select("id,nickname").in("id", ids);
    (data || []).forEach((m) => { nm[m.id] = m.nickname; }); return nm;
  }
  const tag = (u) => (TS.tagNo ? `<span class="ntag">#${TS.tagNo(u)}</span>` : "");
  async function openAdminRequests(rerender) {
    if (!isAdmin()) return;
    const d = dlg("admMsDlg");
    let { data, error: e0 } = await db.from("membership_requests").select("id,user_id,name,contact,status,created_at,plan").order("created_at", { ascending: false }).limit(100);
    if (e0) ({ data } = await db.from("membership_requests").select("id,user_id,name,contact,status,created_at").order("created_at", { ascending: false }).limit(100)); // 서버 설정 전
    const rows = data || [];
    const nm = await names([...new Set(rows.map((r) => r.user_id))]);
    d.innerHTML = `<div class="wide-hd"><b>🛡️ 멤버십 신청</b><span class="hint">운영자만 보여요</span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="rep-body"><p class="hint" style="margin:0 0 8px">이메일로 결제 안내 → 결제 확인 → <b>멤버 시작(30일)</b>. 이미 멤버면 끝나는 날에서 30일 더해져요.</p>
      ${rows.length ? rows.map((r) => `<div class="card rep-card${r.status === "done" ? " done" : ""}">
        <div class="spread"><b>${esc(nm[r.user_id] || "알 수 없음")}${tag(r.user_id)}</b><span class="hint">${esc(String(r.created_at).slice(0, 10))}</span></div>
        ${r.plan && TIERS[r.plan] ? `<div style="margin:6px 0 0"><b>${TIERS[r.plan].icon} ${TIERS[r.plan].name}</b> <span class="hint">월 ${nowPrice(TIERS[r.plan])}</span></div>` : ""}
        <div style="margin:6px 0">이메일 <b class="sel">${esc(r.contact)}</b>${/ · 입금 /.test(r.name || "") ? `<br>입금자 <b class="sel">${esc(r.name.split(" · 입금 ")[1])}</b>` : ""}</div>
        ${r.status === "new" ? `<div class="spread" style="gap:6px"><button type="button" class="primary pill" data-grant="${esc(r.user_id)}" data-plan="${TIERS[r.plan] ? r.plan : "coach"}" data-req="${r.id}">결제 확인 · 멤버 시작</button><button type="button" class="pill" data-done="${r.id}">처리 완료만</button></div>` : '<span class="hint">✔ 처리 완료</span>'}
      </div>`).join("") : '<div class="note">아직 신청이 없어요.</div>'}</div>`;
    d.querySelector(".wide-x").onclick = () => d.close();
    d.querySelectorAll("[data-grant]").forEach((b) => { b.onclick = async () => {
      const pl = b.dataset.plan; // 회원이 고른 멤버십 그대로 시작해요
      if (!await TS.ask(`결제를 확인했나요? 이 회원에게 ${TIERS[pl].name} 30일을 줄게요.`, "멤버 시작", "취소")) return;
      let { data: ends, error } = await db.rpc("admin_grant_plan", { target: b.dataset.grant, p: pl });
      if (error && /function|schema cache/i.test(error.message || "")) { // 서버 설정(schema_grant_plan.sql) 전에는 코칭으로만 시작돼요
        if (pl !== "coach" && !await TS.ask(`서버 설정 전이라 ${TIERS[pl].name} 대신 코칭 멤버십으로 시작돼요. 그래도 시작할까요?`, "코칭으로 시작", "취소")) return;
        ({ data: ends, error } = await db.rpc("admin_grant_month", { target: b.dataset.grant }));
      }
      if (error) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      await db.from("membership_requests").update({ status: "done" }).eq("id", +b.dataset.req);
      toast(`✅ 멤버 시작 · ${ends}까지`);
      await load(); openAdminRequests(rerender); if (rerender) rerender();
    }; });
    d.querySelectorAll("[data-done]").forEach((b) => { b.onclick = async () => {
      await db.from("membership_requests").update({ status: "done" }).eq("id", +b.dataset.done);
      await load(); openAdminRequests(rerender); if (rerender) rerender();
    }; });
    if (!d.open) d.showModal();
  }
  // 🎟️ 운영자: 가입 선물(모임 멤버십 체험) 기간 — 예: 출시일부터 20일
  function openAdminTicket(rerender) {
    if (!isAdmin()) return;
    const d = dlg("admTkDlg"), t = st.tk || {};
    d.innerHTML = `<div class="wide-hd"><b>🎟️ 가입 선물 기간</b><span class="hint">운영자만 보여요</span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="rep-body">${st.tk === null ? '<div class="note">서버 설정이 아직이에요. 수파베이스 SQL Editor에서 <b>schema_meetups.sql</b>을 한 번 실행해 주세요.</div>' : `
        <form id="tkForm" class="ms-form">
          <p class="hint" style="margin:0">이 기간 안에 <b>가입한 사람</b>에게 모임 멤버십 체험을 한 장씩 줘요. (예: 출시일부터 20일) 이미 받은 사람은 그대로예요.</p>
          <label>시작일<input id="tkFrom" type="date" required value="${esc(t.ticket_from || today())}" /></label>
          <label>며칠 동안<input id="tkDays" type="number" min="1" max="365" required inputmode="numeric" value="${esc(t.ticket_days || 20)}" /></label>
          <p class="hint" id="tkPrev" style="margin:0"></p>
          <div class="actions"><div class="right"><button type="button" id="tkOff">기간 끄기</button><button type="submit" class="primary">저장</button></div></div></form>`}</div>`;
    d.querySelector(".wide-x").onclick = () => d.close();
    const f = d.querySelector("#tkForm");
    if (f) {
      const prev = () => { const a = $("tkFrom").value, n = +$("tkDays").value; $("tkPrev").innerHTML = a && n >= 1 ? `👉 <b>${md(a)} ~ ${md(addDay(a, n - 1))}</b>에 가입한 사람이 받아요.` : ""; };
      $("tkFrom").oninput = prev; $("tkDays").oninput = prev; prev();
      const save = async (v) => {
        const { error } = await db.from("zone_settings").update({ ...v, updated_at: new Date().toISOString() }).eq("id", 1);
        if (error) { alert("저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
        toast(v.ticket_from ? "🎟️ 가입 선물 기간을 저장했어요" : "가입 선물 기간을 껐어요");
        d.close(); await load(); if (rerender) rerender();
      };
      f.onsubmit = (e) => { e.preventDefault(); const n = Math.round(+$("tkDays").value); if (!$("tkFrom").value || !(n >= 1 && n <= 365)) { alert("시작일과 며칠 동안(1~365)을 확인해 주세요."); return; } save({ ticket_from: $("tkFrom").value, ticket_days: n }); };
      $("tkOff").onclick = async () => { if (await TS.ask("가입 선물 기간을 끌까요? 이제부터 가입하는 사람은 체험을 받지 않아요.", "끄기", "취소")) save({ ticket_from: null, ticket_days: null }); };
    }
    if (!d.open) d.showModal();
  }
  // 📅 운영자: 다음 모임 일정 적기 (날짜 · 장소 · 할 운동) + 누가 체험을 썼는지
  async function openAdminMeetups(rerender) {
    if (!isAdmin()) return;
    const d = dlg("admMeetDlg");
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const { data, error } = await db.from("meetups").select("*").gt("starts_at", since).order("starts_at", { ascending: false }).limit(30);
    const rows = data || [];
    const { data: cps } = rows.length ? await db.from("meetup_signups").select("user_id,meetup_id,paid").in("meetup_id", rows.map((r) => r.id)) : { data: [] };
    const nm = await names([...new Set((cps || []).map((c) => c.user_id))]);
    const past = (r) => new Date(r.starts_at) < new Date();
    d.innerHTML = `<div class="wide-hd"><b>📅 다음 모임 일정</b><span class="hint">운영자만 보여요</span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="rep-body">${error ? '<div class="note">서버 설정이 아직이에요. 수파베이스 SQL Editor에서 <b>schema_meetups.sql</b>을 한 번 실행해 주세요.</div>' : `
        <div class="hint" style="margin:0 0 6px">👀 회원에게는 이렇게 보여요 (신청 자리 수와 함께)</div>
        <div class="tk-box" style="margin:0 0 14px">${(st.meetups || []).length ? st.meetups.map((m) => `<div class="tk-next"><div class="spread"><b>${m.kind === "private" ? "👑 프라이빗 코칭" : "🤝 모임"}</b><span class="hint">신청 ${m.kind === "private" ? `${(m.free_cnt || 0) + (m.paid_cnt || 0)}/${m.cap}명` : `${m.free_cnt || 0}/${m.cap}명${m.paid_cnt ? ` · 유료 ${m.paid_cnt}명` : ""}`}</span></div><div>📅 ${esc(when(m.starts_at))}</div><div>📍 ${esc(m.place)}</div>${m.plan ? `<div>🏃 ${esc(m.plan)}</div>` : ""}</div>`).join("") : '<p class="hint" style="margin:8px 0 0">아직 올린 공고가 없어요. 아래에서 올려 보세요.</p>'}</div>
        <form id="meetForm" class="ms-form card" style="margin:0 0 12px">
          <p class="hint" style="margin:0">여기 올린 공고가 회원에게 보여요. 종류에 따라 신청 대상과 정원이 달라요.</p>
          <label>종류<select id="mtKind"><option value="meet">🤝 모임 (모임 멤버십 체험 · 유료 멤버 · 정원 12)</option><option value="private">👑 프라이빗 코칭 (프라이빗 멤버만 · 정원 4)</option></select></label>
          <label>날짜 · 시간<input id="mtWhen" type="datetime-local" required /></label>
          <label>장소<input id="mtPlace" maxlength="60" required placeholder="예: 수원 탄천종합운동장" /></label>
          <label>할 운동 <span class="hint">(선택)</span><input id="mtPlan" maxlength="120" placeholder="예: 달리기 자세 교정 + 인터벌" /></label>
          <label>정원 <span class="hint">(선착순 · 종류를 고르면 자동으로 채워져요)</span><input id="mtCap" type="number" min="1" max="100" required inputmode="numeric" value="12" /></label>
          <button type="submit" class="primary" style="width:100%">공고 올리기</button></form>
        ${rows.length ? rows.map((r) => { const who = (cps || []).filter((c) => c.meetup_id === r.id); const fr = who.filter((c) => !c.paid).length, pd = who.filter((c) => c.paid).length; const kn = r.kind === "private" ? "👑 프라이빗" : "🤝 모임"; const cap = r.cap != null ? r.cap : (r.kind === "private" ? 4 : 12); return `<div class="card rep-card${past(r) ? " done" : ""}">
          <div class="spread"><b>${kn} · ${esc(when(r.starts_at))}</b><span class="hint">${past(r) ? "지난 모임" : `신청 ${r.kind === "private" ? who.length : fr}/${cap}명${pd && r.kind !== "private" ? ` · 유료 ${pd}명` : ""}`}</span></div>
          <div style="margin:4px 0">📍 ${esc(r.place)}${r.plan ? `<br>🏃 ${esc(r.plan)}` : ""}</div>
          ${who.length ? `<details style="margin:6px 0"><summary class="hint">신청한 ${who.length}명 보기</summary><div class="hint" style="line-height:1.8">${who.map((c) => `${esc(nm[c.user_id] || "?")}${tag(c.user_id)}${c.paid ? " · 유료" : " · 선물"}`).join("<br>")}</div></details>` : ""}
          ${past(r) ? "" : `<button type="button" class="pill" data-delmeet="${r.id}">공고 지우기</button>`}</div>`; }).join("") : '<div class="note">아직 올린 공고가 없어요.</div>'}`}</div>`;
    d.querySelector(".wide-x").onclick = () => d.close();
    if ($("mtKind")) $("mtKind").onchange = () => { if ($("mtCap")) $("mtCap").value = $("mtKind").value === "private" ? 4 : 12; };
    const f = d.querySelector("#meetForm");
    if (f) f.onsubmit = async (e) => {
      e.preventDefault();
      const v = $("mtWhen").value, at = new Date(v);
      if (!v || isNaN(at) || at < new Date()) { alert("앞으로 있을 날짜 · 시간을 골라 주세요."); return; }
      const kind = ($("mtKind") && $("mtKind").value) === "private" ? "private" : "meet";
      const cap = Math.min(100, Math.max(1, Math.round(+(($("mtCap") && $("mtCap").value)) || (kind === "private" ? 4 : 12))));
      const btn = f.querySelector("button[type=submit]"); btn.disabled = true;
      const base = { starts_at: at.toISOString(), place: $("mtPlace").value.trim(), plan: $("mtPlan").value.trim() };
      let { data: mt, error: e2 } = await db.from("meetups").insert({ ...base, kind, cap }).select("id").single();
      if (e2 && /kind|cap|column/.test(e2.message || "")) ({ data: mt, error: e2 } = await db.from("meetups").insert(base).select("id").single()); // 서버 설정(SQL) 전
      if (e2 || !mt) { btn.disabled = false; alert("올리지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      toast("📅 공고를 올렸어요");
      // 📣 공고는 메일로 돌리지 않아요 — 앱(커뮤니티)에 공지하고, 정원이 차면 그때 신청자에게만 '자리 확정' 메일이 가요
      await load(); openAdminMeetups(rerender); if (rerender) rerender();
    };
    d.querySelectorAll("[data-delmeet]").forEach((b) => { b.onclick = async () => {
      if (!await TS.ask("이 모임 일정을 지울까요? 이미 체험을 쓴 회원이 있으면 따로 연락해 주세요.", "지우기", "취소")) return;
      await db.from("meetups").delete().eq("id", +b.dataset.delmeet);
      await load(); openAdminMeetups(rerender); if (rerender) rerender();
    }; });
    if (!d.open) d.showModal();
  }
  async function openAdminCoupons(rerender) {
    if (!isAdmin()) return;
    const d = dlg("admCpDlg");
    // 지난달 1등 쿠폰을 (없으면) 만들어 둬요 — 여러 번 열어도 한 번만 생겨요
    { const { data: made } = await db.rpc("zone_monthly_tick"); if (Array.isArray(made)) for (const x of made) await mail(x.id, x.action); }
    const { data } = await db.from("coupons").select("*").order("created_at", { ascending: false }).limit(150);
    const rows = data || [];
    const refIds = rows.filter((r) => r.source === "referral").map((r) => r.id);
    const { data: refs } = refIds.length ? await db.from("referrals").select("referee,coupon_id,created_at").in("coupon_id", refIds) : { data: [] };
    const nm = await names([...new Set(rows.map((r) => r.user_id).concat((refs || []).map((x) => x.referee)))]);
    const ST = { pending: "승인 대기", approved: "✔ 승인 · 아직 안 씀", used: "✔ 사용함", rejected: "거절" };
    const stOf = (r) => (r.status === "pending" && r.source === "referral" && !r.requested_at ? "회원이 아직 [쿠폰 받기] 안 누름" : r.source === "followers" && r.status === "used" ? "✔ 자동 사용" : ST[r.status] || "");
    d.innerHTML = `<div class="wide-hd"><b>🛡️ 멤버십 쿠폰</b><span class="hint">운영자만 보여요</span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="rep-body"><p class="hint" style="margin:0 0 8px"><b>승인</b>하면 회원에게 메일이 가고(운영자에게 사본), 회원 쿠폰함에 [사용하기]가 생겨요. 회원이 원할 때 누르면 30일이 시작돼요. 팔로워 1등은 승인 없이 자동으로 사용돼요. 추천 쿠폰은 10명이 진짜 사람인지 확인해 주세요.</p>
      ${rows.length ? rows.map((r) => { const list = (refs || []).filter((x) => x.coupon_id === r.id); return `<div class="card rep-card${r.status !== "pending" ? " done" : ""}">
        <div class="spread"><b>${esc(nm[r.user_id] || "알 수 없음")}${tag(r.user_id)}</b><span class="hint">${stOf(r)}</span></div>
        <div style="margin:4px 0">${esc(cpName(r))}${r.note && r.source !== "referral" ? ` <span class="hint">· ${esc(r.note)}</span>` : ""}</div>
        ${r.source === "referral" ? `<details style="margin:6px 0"><summary class="hint">초대한 ${list.length}명 보기</summary><div class="hint" style="line-height:1.8">${list.map((x) => `${esc(nm[x.referee] || "?")}${tag(x.referee)} · ${esc(String(x.created_at).slice(0, 10))}`).join("<br>")}</div></details>` : ""}
        ${r.status === "pending" ? `<div class="spread" style="gap:6px"><button type="button" class="primary pill" data-ok="${r.id}">승인</button><button type="button" class="pill" data-no="${r.id}">거절</button></div>` : ""}
      </div>`; }).join("") : '<div class="note">아직 쿠폰이 없어요.</div>'}</div>`;
    d.querySelector(".wide-x").onclick = () => d.close();
    d.querySelectorAll("[data-ok],[data-no]").forEach((b) => { b.onclick = async () => {
      const ok = !!b.dataset.ok;
      if (!await TS.ask(ok ? "이 쿠폰을 승인할까요? 회원 쿠폰함에 들어가요." : "이 쿠폰을 거절할까요?", ok ? "승인" : "거절", "취소")) return;
      const cid = +(b.dataset.ok || b.dataset.no);
      const { error } = await db.rpc("admin_decide_coupon", { cid, ok });
      if (error) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
      if (ok) { await mail(cid, "approved"); toast("✅ 승인했어요. 회원에게 메일을 보냈어요."); }
      await load(); openAdminCoupons(rerender); if (rerender) rerender();
    }; });
    if (!d.open) d.showModal();
  }

  // ---------- 운영자: 고른 회원에게 쿠폰 직접 보내기 ----------
  function openGift(rerender) {
    if (!isAdmin()) return;
    const d = dlg("admGiftDlg");
    d.innerHTML = `<div class="wide-hd"><b>💝 쿠폰 직접 보내기</b><span class="hint">운영자만 보여요</span><button type="button" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="rep-body"><p class="hint" style="margin:0 0 8px">받는 사람 쿠폰함에 <b>바로 쓸 수 있는 쿠폰</b>이 들어가요. 종류는 <b>1개월권 · 1년권 · 🎉 모임 멤버십 체험 (1회)</b> 중에서 골라요. (멤버십 쿠폰은 메일도 같이 가요.)</p>
        <form id="gfFind" class="ref-row"><input id="gfQ" maxlength="30" placeholder="닉네임 (예: 러너지민 또는 러너지민#1234)" /><button type="submit" class="pill">찾기</button></form>
        <div style="margin-top:10px"><span class="hint">보낼 쿠폰 종류</span><div class="seg" id="gfLen" style="margin-top:4px"><button type="button" class="on" data-kind="month">🎫 1개월권</button><button type="button" data-kind="year">🏆 1년권</button><button type="button" data-kind="launch">🎉 모임 멤버십 체험 (1회)</button></div>
          <p class="hint" id="gfKindDesc" style="margin:4px 2px 0">멤버십 30일 — 모임 + 통화 + 피드백</p></div>
        <label style="display:block;margin-top:10px">보내는 이유 <span class="hint">(메일과 쿠폰에 보여요 · 선택)</span><input id="gfWhy" maxlength="40" placeholder="예: 첫 모임 참석 감사" /></label>
        <div id="gfList" style="margin-top:10px"><button type="button" class="pill" id="gfMe" style="width:100%">🙋 나(운영자)에게 시험으로 보내기</button></div></div>`;
    d.querySelector(".wide-x").onclick = () => d.close();
    const KIND = {
      month: { days: 30, label: "1개월권(30일)", desc: "멤버십 30일 — 모임 + 통화 + 피드백" },
      year: { days: 365, label: "1년권(365일)", desc: "멤버십 1년(365일) — 모임 + 통화 + 피드백" },
      launch: { days: 1, label: "🎉 모임 멤버십 체험 (1회)", desc: "월 1회 2시간 모임 한 번만 (통화 · 피드백은 ✕)" },
    };
    let gfKind = "month";
    d.querySelectorAll("#gfLen [data-kind]").forEach((x) => { x.onclick = () => { gfKind = x.dataset.kind; d.querySelectorAll("#gfLen [data-kind]").forEach((y) => y.classList.toggle("on", y === x)); const dd = $("gfKindDesc"); if (dd) dd.textContent = KIND[gfKind].desc; }; });
    const give = async (uid, name) => {
      const k = KIND[gfKind];
      if (!await TS.ask(`${name} 님에게 ${k.label} 쿠폰 1장을 보낼까요?${gfKind === "launch" ? " (받는 사람 쿠폰함에 들어가요)" : " 메일도 같이 가요."}`, "보내기", "취소")) return;
      const res = gfKind === "launch"
        ? await db.rpc("admin_give_launch_coupon", { target: uid, why: $("gfWhy").value.trim() })
        : await db.rpc("admin_give_coupon", { target: uid, why: $("gfWhy").value.trim(), n: k.days });
      if (res.error || !res.data) { alert("보내지 못했어요. 서버 설정(SQL)을 확인하거나 잠시 뒤 다시 시도해 주세요."); return; }
      if (gfKind === "launch") { toast(`✅ ${name} 님 쿠폰함에 ${k.label}을 보냈어요`); }
      else { const r = await db.functions.invoke(MAIL_FN, { body: { id: res.data, action: "approved" } }).catch((e) => ({ error: e })); toast(r && !r.error ? `✅ ${name} 님에게 ${k.label} 쿠폰과 메일을 보냈어요` : `✅ 쿠폰은 보냈어요 (메일은 보내지 못했어요)`); }
      await load(); if (rerender) rerender();
    };
    $("gfMe").onclick = () => give(me(), (TS.auth.member && TS.auth.member.nickname) || "나");
    $("gfFind").onsubmit = async (e) => {
      e.preventDefault();
      const raw = $("gfQ").value.trim(); const [nick, no] = raw.split("#").map((x) => (x || "").trim());
      const term = nick.replace(/[%_,()]/g, ""); if (!term) return;
      let { data } = await db.from("members").select("id,nickname").ilike("nickname", `%${term}%`).limit(no ? 200 : 20);
      data = (data || []).filter((m) => !no || (TS.tagNo && TS.tagNo(m.id) === no.replace(/\D/g, ""))).slice(0, 20);
      $("gfList").innerHTML = data.length ? data.map((m) => `<div class="set-row"><span><b>${esc(m.nickname)}</b>${tag(m.id)}</span><button type="button" class="primary pill" data-gf="${esc(m.id)}" data-nm="${esc(m.nickname)}">쿠폰 보내기</button></div>`).join("")
        : '<div class="note">그 닉네임의 회원을 찾지 못했어요.</div>';
      $("gfList").querySelectorAll("[data-gf]").forEach((b) => { b.onclick = () => give(b.dataset.gf, b.dataset.nm); });
    };
    if (!d.open) d.showModal();
  }

  // ---------- 가입할 때 적은 추천인 코드 → 서버에 기록 (처음 로그인할 때 한 번) ----------
  const MSG = { bad: "추천인 코드 모양이 맞지 않아요.", notfound: "추천인 코드를 찾지 못했어요.", self: "내 코드는 추천인으로 쓸 수 없어요.", late: "추천인 코드는 가입 후 7일 안에만 넣을 수 있어요." };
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
    if (data === "ok") toast("🎁 추천인 코드가 등록됐어요. 함께 시작해요!");
    else if (MSG[data]) toast(`🎁 ${MSG[data]}`);
  }
  window.addEventListener("ts:auth", () => { applyPendingRef(); });

  // 초대 링크(invite.html?c=코드)로 들어왔으면 가입 화면에 코드를 미리 채워 둬요
  try { const c = new URLSearchParams(location.search).get("c"); if (c && codeOk(c)) localStorage.setItem("zone.refCode", cleanCode(c)); } catch (e) { /* 무시 */ }
  const savedRef = () => { try { return localStorage.getItem("zone.refCode") || ""; } catch (e) { return ""; } };

  TS.invite = { savedRef, load: loadCached, reload: load, cardsHtml, msRowHtml, bind, codeOf, cleanCode, codeOk, inviteText };
  TS.openApply = openApply; // 💳 멤버십 공지의 신청하기
  TS.openMeetSignup = openMeetSignup; // 📅 커뮤니티 공지 → 모임 신청 패널
})();
