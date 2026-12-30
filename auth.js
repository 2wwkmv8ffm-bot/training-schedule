// 로그인 · 회원가입 (Supabase Auth, 이메일 + 비밀번호)
// 로그인하면: 내 활동이 계정에 저장되고, 커뮤니티에서 친구·좋아요·댓글을 쓸 수 있어요.
(function () {
  const TS = window.TS;
  const { db } = TS;
  const esc = (s) => TS.escapeHtml(s == null ? "" : s);
  const $ = (id) => document.getElementById(id);
  const A = { user: null, member: null, ready: false };
  TS.auth = A;

  // 로그인·가입 오류를 한국어로 (서버는 영어로 알려 줘요)
  function korAuthErr(m) {
    const wait = (m.match(/after (\d+) seconds?/i) || [])[1];
    if (wait) return `보안을 위해 잠시 기다려야 해요. ${wait}초 뒤에 다시 눌러 주세요.`;
    const R = [
      [/Invalid login/i, "이메일 또는 비밀번호가 맞지 않아요."],
      [/not confirmed/i, "가입 확인 메일의 링크를 먼저 눌러 주세요. (메일이 안 보이면 스팸함도 확인해 주세요)"],
      [/already (registered|been registered)|User already/i, "이미 가입된 이메일이에요. 로그인해 주세요."],
      [/Password should|password.*(at least|characters)/i, "비밀번호는 6자 이상이어야 해요."],
      [/weak password|pwned|leaked/i, "너무 쉬운 비밀번호예요. 다른 비밀번호를 써 주세요."],
      // 📧 인증 메일 한도: 수파베이스 시간당 한도 / 지메일 하루 약 500통
      [/email rate limit|over_email_send_rate/i, "지금 가입하려는 분이 많아서 인증 메일을 잠시 보낼 수 없어요. 약 1시간 뒤에 다시 가입해 주세요. 기다려 주셔서 고마워요!"],
      [/error sending|sending (confirmation|recovery|magic)|smtp|mail.*(quota|limit)/i, "오늘은 ZONE에 가입하려는 분이 너무 많아서 인증 메일을 더 보낼 수 없어요. (하루 최대 500명)\n내일 다시 가입해 주세요. 기다려 주셔서 고마워요!"],
      [/rate limit|too many/i, "요청이 너무 많아요. 잠시(1분~1시간) 뒤에 다시 시도해 주세요."],
      [/invalid.*email|email.*invalid|Unable to validate email/i, "이메일 주소를 다시 확인해 주세요."],
      [/Signups not allowed|signup.*disabled/i, "지금은 회원가입을 받을 수 없어요."],
      [/Email not allowed|not authorized/i, "이 이메일로는 가입할 수 없어요."],
      [/Failed to fetch|NetworkError|network/i, "인터넷 연결을 확인하고 다시 시도해 주세요."],
      [/User not found/i, "가입되지 않은 이메일이에요. 회원가입을 해 주세요."],
      [/same.*password|different from the old/i, "예전과 다른 비밀번호를 써 주세요."],
      [/not enabled|unsupported provider/i, "지금은 이 방법으로 로그인할 수 없어요. 다른 방법을 눌러 주세요."],
      [/email from external provider/i, "이메일을 받지 못해서 로그인할 수 없었어요. 다시 눌러 '이메일' 제공에 동의해 주세요."],
      [/Unable to display URL|not implemented/i, "로그인 창을 열지 못했어요. 앱을 완전히 껐다 켠 뒤 다시 눌러 주세요."],
      [/code verifier|flow state|session.*(missing|not exist)|already used/i, "로그인 시간이 지났어요. 다시 한 번 눌러 주세요."],
      [/expired|invalid.*(token|link)/i, "링크가 만료됐어요. 다시 요청해 주세요."],
    ];
    const hit = R.find(([re]) => re.test(m));
    return hit ? hit[1] : /[가-힣]/.test(m) ? m : "문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.";
  }
  TS.korAuthErr = korAuthErr;

  async function loadMember() {
    if (!A.user) { A.member = null; return; }
    const { data, error } = await db.from("members").select("*").eq("id", A.user.id).maybeSingle();
    if (error) { A.member = null; A.memberError = error; return; } // schema_community.sql 실행 전
    A.memberError = null;
    if (data) { A.member = data; return; }
    const own = (() => { try { return localStorage.getItem("training.profileOwner") || ""; } catch (e) { return ""; } })();
    const p = TS.getProfile && (!own || own === A.user.id) ? TS.getProfile() : null; // 다른 계정의 프로필 이름은 쓰지 않아요
    // 닉네임: 저장된 닉 → 프로필 → 소셜 제공자가 준 이름 → 이메일 앞부분 → (이메일 없는 소셜도 있어서) 임시 이름
    const md = A.user.user_metadata || {};
    const nick = md.nickname || (p && p.nickname) || md.name || md.full_name || md.user_name || md.preferred_username
      || appleName || (A.user.email && !/@privaterelay\.appleid\.com$/i.test(A.user.email) ? A.user.email.split("@")[0] : "") || ("러너" + String(A.user.id || "").replace(/\D/g, "").slice(0, 4));
    const { data: made } = await db.from("members").insert({ id: A.user.id, nickname: nick.slice(0, 20), sport: p && p.sport }).select().single();
    A.member = made || null;
  }
  let appleName = ""; try { appleName = sessionStorage.getItem("zone.appleName") || ""; } catch (e) { /* 무시 */ } // 다른 계정으로 바꾸면 화면을 새로 여니 그때까지 보관해요
  // 애플은 이름을 처음 한 번만 알려 줘요 → 닉네임을 만들 때 써요
  // 💎 요금제 (유료 서비스 준비) — PAID_ON 을 true 로 바꾸면 프로 기능에 잠금이 걸려요. 지금은 false = 모두 무료
  const PAID_ON = false;
  const PRO_FEATURES = { // 나중에 유료로 돌릴 수 있는 기능 (이름: 화면에 보일 설명)
    yearPlan: "연간 계획 · 3개월 계획",
    coachHarder: "코치 맞춤 강도 조절",
    racePredict: "대회 기록 예측",
    planVariants: "계획 B안(다른 훈련 방식)",
  };
  const plan = { tier: "free", until: null };
  async function loadPlan() {
    plan.tier = "free"; plan.until = null;
    if (!A.user || !PAID_ON) return; // 유료 기능을 켜기 전에는 묻지 않아요 (앱이 그만큼 빨리 떠요)
    const { data, error } = await db.from("subscriptions").select("plan,until").eq("user_id", A.user.id).maybeSingle();
    if (error || !data) return; // 표가 없거나 기록이 없으면 무료
    if (data.plan === "pro" && (!data.until || new Date(data.until) > new Date())) { plan.tier = "pro"; plan.until = data.until; }
  }
  TS.plan = {
    get tier() { return plan.tier; }, get until() { return plan.until; },
    paidOn: PAID_ON, features: PRO_FEATURES,
    isPro: () => plan.tier === "pro" || (A.member && TS.isOwner && TS.isOwner(A.user && A.user.id)),
    // 프로 기능을 쓰기 전에 부르면 돼요: 쓸 수 있으면 true, 아니면 안내창을 띄우고 false
    can(feature) {
      if (!PAID_ON || !PRO_FEATURES[feature] || this.isPro()) return true;
      TS.ask(`'${PRO_FEATURES[feature]}'는 ZONE 프로 기능이에요.\n\n프로 요금제는 곧 열릴 예정이에요.`, "확인", "닫기");
      return false;
    },
    reload: loadPlan,
  };
  // 🔐 로그인 상태 유지: 켜 두면 다음에 앱을 열 때 바로 들어와요. 끄면 앱(브라우저)을 닫을 때 로그아웃돼요
  const KEEP_KEY = "training.keepLogin", OPEN_KEY = "zone.openNow";
  const keepOn = () => { try { return localStorage.getItem(KEEP_KEY) !== "0"; } catch (e) { return true; } };
  function rememberChoice(f) {
    try {
      localStorage.setItem(KEEP_KEY, f.keep && !f.keep.checked ? "0" : "1");
      sessionStorage.setItem(OPEN_KEY, "1");
    } catch (e) { /* 무시 */ }
  }
  // 다른 계정으로 로그인하면 이 기기에 남은 이전 사람의 기록(프로필·대회·일지·활동·사진)을 지우고 처음부터 시작해요
  const LAST_KEY = "training.lastUser";
  const PERSONAL = ["training.profile", "training.profileOwner", "training.activities", "training.journal", "training.savedPosts", "training.avatar", "training.stravaState", "training.stravaAuto", "zone.trackDraft", "zone.feedbackQueue"]; // zone.trackDraft: 앱이 꺼져서 보관해 둔 GPS 기록 (다른 사람 계정에 저장되지 않게)
  function wipeIfOtherAccount(uid) {
    try {
      const last = localStorage.getItem(LAST_KEY) || localStorage.getItem("training.profileOwner") || "";
      const other = last && last !== uid;
      if (other) PERSONAL.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(LAST_KEY, uid);
      if (other) { location.reload(); return true; } // 메모리에 남은 이전 사람 기록까지 비우려고 새로 열어요
    } catch (e) { /* 무시 */ }
  }
  // 🆕 가입하고 처음 로그인하면(가입 3일 안) 운영자에게 한 번 알려요 — 닉네임 + 가린 이메일
  function signupNotice() {
    try {
      const u = A.user; if (!u || !u.created_at || Date.now() - new Date(u.created_at) > 3 * 864e5) return;
      const k = "zone.signupNoted." + u.id; if (localStorage.getItem(k)) return; localStorage.setItem(k, "1");
      const [id, dom] = String(u.email || "").split("@");
      if (TS.notifyOwner) TS.notifyOwner("[ZONE] 새 회원가입", { 닉네임: (A.member && A.member.nickname) || (u.user_metadata && u.user_metadata.nickname) || "", 이메일: (id || "").slice(0, 2) + "***@" + (dom || ""), 가입: new Date(u.created_at).toLocaleString("ko-KR"), 추천인코드: (u.user_metadata && u.user_metadata.ref) || "없음" });
    } catch (e) { /* 무시 */ }
  }
  // 🛟 가입·로그인 직후 화면이 텅 비거나 까맣게 남으면: 홈으로 되돌리고, 원인을 찾을 수 있게 운영자에게 상황만 알려요 (개인정보 없이)
  function blankGuard(n) {
    setTimeout(() => {
      try {
        const bt = $("boot"); if (bt && !bt.classList.contains("off") && (n || 0) < 6) { blankGuard((n || 0) + 1); return; } // 켜는 화면이 아직 덮고 있으면 기다려요 (뒤에 있는 창은 가려져 있어서 빈 창처럼 보여요)
        const ov = [...document.querySelectorAll("dialog[open], #wizard.show, #planOv.show, #detailOv.show, #authOv.show, #trackerOv.show")];
        const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
        const emptyOv = ov.find((x) => !(x.innerText || "").trim());
        const blank = !el || el === document.body || el === document.documentElement || !!emptyOv;
        if (!blank) return;
        if (window.ZONE_ERR) window.ZONE_ERR.add("blank", "로그인 후 빈 화면", emptyOv ? emptyOv.tagName + (emptyOv.id ? "#" + emptyOv.id : "") : el ? el.tagName + (el.id ? "#" + el.id : "") : "없음");
        if (emptyOv) { if (emptyOv.tagName === "DIALOG") emptyOv.close(); else emptyOv.classList.remove("show"); }
        document.body.style.overflow = "";
        if (TS.showTab) TS.showTab("home");
      } catch (e) { /* 무시 */ }
    }, 2500);
  }
  // 🔁 앱을 켤 때 로그인 확인이 두 곳(getSession · SIGNED_IN)에서 동시에 와서 회원·멤버십·운영자 정보를 두세 번 불렀어요
  //    → 한 줄로 세워서 차례로 처리하고, 이미 같은 사람으로 준비됐으면 다시 불러오지 않아요
  let userChain = Promise.resolve(), leaving = false;
  function setUser(u) { userChain = userChain.then(() => setUserNow(u)).catch((e) => { try { console.warn("[ZONE] setUser", e); } catch (x) { /* 무시 */ } }); return userChain; }
  async function setUserNow(u) {
    const changed = (A.user && A.user.id) !== (u && u.id);
    if (!changed && A.ready) { A.user = u || null; return; } // 같은 사람 · 이미 준비됨
    if (A.user && !u) { // 🚪 로그아웃: 이 기기에 남은 내 기록을 모두 지우고, 처음 온 사람처럼 홈에서 빈 화면으로
      try {
        // 내가 누른 로그아웃이 아니면(서버에서 로그인이 끝난 것) 저장 못 한 GPS 기록은 남겨요 → 같은 사람이 다시 로그인하면 이어서 저장, 다른 사람이면 wipeIfOtherAccount가 지워요
        PERSONAL.concat(["zone.coachChat", "zone.maxHr", "training.feedScope", "training.planView", "training.privacy"]).filter((k) => leaving || k !== "zone.trackDraft").forEach((k) => localStorage.removeItem(k));
        Object.keys(localStorage).filter((k) => /^zone\.(planSig\.|likeWins\.|pay\.wait)/.test(k)).forEach((k) => localStorage.removeItem(k));
        if (sessionStorage.getItem("zone.deleted") !== "1" && localStorage.getItem("zone.deleted") !== "1") sessionStorage.setItem("zone.afterLogout", "1"); // 탈퇴했으면 빈 홈 대신 회원가입 화면으로
        history.replaceState(null, "", window.ZONE_HOME || location.pathname);
      } catch (e) { /* 무시 */ }
      location.reload();
      return;
    }
    A.user = u || null;
    if (changed && u) keepProvider();
    if (changed && u && A.ready && TS.showTab) TS.showTab("home"); // 로그인하면 항상 홈으로
    if (changed && u && wipeIfOtherAccount(u.id)) return;
    await loadMember();
    if (A.member) { appleName = ""; try { sessionStorage.removeItem("zone.appleName"); } catch (e) { /* 무시 */ } } // 다음 사람에게 넘어가지 않게
    await loadPlan().catch(() => {});
    if (changed && A.user) applySavedRef(); // 소셜 가입이면 저장해 둔 추천인 코드를 계정에 붙여요
    A.ready = true;
    if (changed) await TS.setUser(A.user);
    window.dispatchEvent(new Event("ts:auth"));
    if (A.user && $("authOv").classList.contains("show") && !/newpw/.test(mode)) close(); // 로그인되면 로그인 화면 닫기
    if (changed && A.user) blankGuard();
    if (changed && A.user) signupNotice();
    if (changed && A.user) applyPrefs();
    if (A.user && needsConsent()) showConsent(); // 로그인했는데 아직 동의 안 했으면 동의 화면
  }

  // ---------- 화면 ----------
  let mode = "login";
  function open(m = "login", why = "") {
    mode = m;
    render(why);
    $("authOv").classList.add("show");
    document.body.style.overflow = "hidden";
  }
  // 🔒 ZONE은 로그인해야 쓸 수 있어요 — 로그인 전에는 로그인 화면을 닫을 수 없어요
  function close() { if (!A.user) return; $("authOv").classList.remove("show"); document.body.style.overflow = ""; }
  new MutationObserver(() => { // 다른 곳(홈 버튼·뒤로 가기)에서 로그인 화면을 닫아도 로그인 전이면 다시 열어요
    const ov = $("authOv");
    if (A.ready && !A.user && ov && !ov.classList.contains("show")) { if (!$("authBody").innerHTML.trim()) render(); ov.classList.add("show"); document.body.style.overflow = "hidden"; }
  }).observe(document.getElementById("authOv"), { attributes: true, attributeFilter: ["class"] });
  // 👁 비밀번호 보기: 눈 버튼을 누르면 내가 쓴 비밀번호가 보여요
  function addEyes() {
    $("authBody").querySelectorAll('input[type="password"]').forEach((inp) => {
      if (inp.dataset.eye) return;
      inp.dataset.eye = "1";
      const wrap = document.createElement("span"); wrap.className = "pw-wrap";
      inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
      const b = document.createElement("button"); b.type = "button"; b.className = "pw-eye"; b.setAttribute("aria-label", "비밀번호 보기"); b.innerHTML = TS.ICO.eye;
      b.onclick = () => { const show = inp.type === "password"; inp.type = show ? "text" : "password"; b.innerHTML = show ? TS.ICO.eyeoff : TS.ICO.eye; b.setAttribute("aria-label", show ? "비밀번호 숨기기" : "비밀번호 보기"); inp.focus(); };
      wrap.appendChild(b);
    });
  }
  // 🚫 닉네임 금지어: 욕설·성적 표현·정치 표현·운영자 사칭 (띄어쓰기·특수문자·숫자를 섞어도 찾아요)
  const BAD_NICK = ["시발","씨발","ㅅㅂ","ㅆㅂ","병신","ㅂㅅ","개새","새끼","좆","존나","ㅈㄴ","미친","닥쳐","꺼져","지랄","염병","썅","fuck","shit","bitch",
    "섹스","sex","야동","보지","자지","성기","유두","강간","몸캠","porn","야한","av배우",
    "윤석열","이재명","문재인","박근혜","이명박","한동훈","조국","국민의힘","민주당","정의당","개혁신당","좌파","우파","빨갱이","토착왜구","일베","메갈","한남","김치녀","탄핵",
    "운영자","관리자","admin","zone공식","공식계정"];
  TS.badNick = (n) => {
    const raw = String(n || "").trim();
    if (raw.length < 2) return "닉네임은 2자 이상으로 지어 주세요.";
    if (raw.length > 20) return "닉네임은 20자까지 쓸 수 있어요.";
    const flat = raw.toLowerCase().replace(/[\s\d._\-~!@#$%^&*()+=|\\/?<>,;:'"`\[\]{}·•ㆍ]/g, "");
    if (BAD_NICK.some((w) => flat.includes(w.toLowerCase()))) return "이 닉네임은 쓸 수 없어요. 욕설·성적 표현·정치 표현·운영자 사칭은 안 돼요.";
    return null;
  };
  // 🚫 글·댓글 금지어: 욕설·성적 표현·혐오 표현·도박·불법 광고 (띄어쓰기·특수문자를 섞어도 찾아요)
  //   운동 이야기에 자주 나오는 말은 일부러 뺐어요 (예: '새끼발가락', '미친 듯이', '잠자지', '보지 마')
  const BAD_TEXT = ["시발","씨발","씨바","ㅅㅂ","ㅆㅂ","병신","ㅂㅅ","개새끼","개색","좆","존나","졸라","ㅈㄴ","지랄","염병","썅","니미","느금","엠창","fuck","shit","bitch","motherf",
    "섹스","sex","야동","강간","몸캠","porn","자위","성매매","조건만남","오피방","풀싸롱","노콘",
    "한남충","김치녀","틀딱","급식충","장애인새","병자새",
    "토토","카지노","바카라","슬롯사이트","도박","대출문의","작업대출","텔레그램@","open.kakao.com/o"];
  TS.badText = (t) => {
    const flat = String(t || "").toLowerCase().replace(/[\s\d._\-~!@#$%^&*()+=|\\/?<>,;:'"`\[\]{}·•ㆍ]/g, "");
    const keepUrl = String(t || "").toLowerCase();
    const OK = /시발점|시발역|시발택시|병신년|토토로/g; // 금지어가 들어 있지만 평범한 말
    const flat2 = flat.replace(OK, "");
    const hit = BAD_TEXT.find((w) => (w.includes("/") || w.includes("@") ? keepUrl.includes(w) : flat2.includes(w)));
    return hit ? "욕설·성적 표현·혐오 표현·도박·불법 광고가 들어 있어서 올릴 수 없어요. 내용을 고쳐 주세요." : null;
  };
  const backUrl = () => location.origin + location.pathname; // 메일 링크를 누르면 이 앱으로 돌아와요

  // ───────── 소셜 로그인 (구글 · 카카오 · 애플) ─────────
  // 웹(PWA·모바일 브라우저): 제공자로 이동했다가 이 앱으로 돌아오면 detectSessionInUrl이 자동 로그인.
  // 앱(네이티브): 시스템 브라우저로 열고, 딥링크(DEEP_LINK)로 돌아오면 oauthReturn()에서 세션 마무리.
  //   ⚠️ 앱에서 쓰려면 ① Supabase Auth → URL Configuration → Redirect URLs 에 DEEP_LINK 추가,
  //      ② iOS CFBundleURLTypes / Android intent-filter 에 커스텀 스킴(com.zonetraining.app) 등록(native/patch-*.js),
  //      ③ 실제 기기 테스트 가 필요해요. (웹은 추가 설정 없이 바로 동작)
  const DEEP_LINK = "com.zonetraining.app://login-callback";
  const cap = () => window.Capacitor;
  const isNative = () => { try { return !!(cap() && cap().isNativePlatform && cap().isNativePlatform()); } catch (e) { return false; } };
  const platform = () => { try { return (cap() && cap().getPlatform && cap().getPlatform()) || "web"; } catch (e) { return "web"; } };
  // 🍎 애플 로그인은 아이폰 앱에서만 보여요 (아이폰에 있는 애플 창을 그대로 써요. 웹 · 안드로이드는 6개월마다 바꿔야 하는 비밀 키가 필요해서 안 써요)
  const appleKit = () => { try { return platform() === "ios" && cap().Plugins && cap().Plugins.SignInWithApple; } catch (e) { return null; } };
  const SVG = {
    apple: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.05 12.04c-.03-2.6 2.12-3.84 2.22-3.91-1.21-1.77-3.09-2.01-3.76-2.04-1.6-.16-3.12.94-3.93.94-.81 0-2.06-.92-3.39-.89-1.74.02-3.35 1.01-4.25 2.57-1.81 3.15-.46 7.81 1.3 10.37.86 1.25 1.88 2.65 3.22 2.6 1.29-.05 1.78-.83 3.34-.83 1.56 0 2 .83 3.37.81 1.39-.02 2.27-1.27 3.12-2.53.98-1.46 1.39-2.86 1.41-2.93-.03-.01-2.7-1.04-2.73-4.11M14.6 4.76c.71-.86 1.19-2.06 1.06-3.26-1.02.04-2.26.68-2.99 1.54-.66.76-1.23 1.98-1.08 3.15 1.14.09 2.3-.58 3.01-1.43"/></svg>',
    kakao: '<svg viewBox="0 0 24 24" fill="#000000" aria-hidden="true"><path d="M12 3.5C6.75 3.5 2.5 6.86 2.5 11c0 2.68 1.79 5.03 4.47 6.35-.18.64-.66 2.4-.76 2.77-.12.46.17.45.36.33.15-.1 2.4-1.63 3.37-2.28.53.08 1.09.11 1.66.11 5.25 0 9.5-3.36 9.5-7.5S17.25 3.5 12 3.5"/></svg>',
    google: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
  };
  function ensureSocialCss() {
    if (document.getElementById("zone-social-css")) return;
    const s = document.createElement("style"); s.id = "zone-social-css";
    s.textContent = "#authBody .login-btns{display:flex;flex-direction:column;gap:10px;margin:2px 0 6px}"
      + "#authBody .lbtn{position:relative;display:flex;align-items:center;justify-content:center;border:0;border-radius:12px;font:inherit;font-size:15px;font-weight:700;padding:14px 46px;min-height:50px;cursor:pointer;width:100%}"
      + "#authBody .lbtn .bi{position:absolute;left:16px;top:50%;transform:translateY(-50%);width:20px;height:20px;display:grid;place-items:center}"
      + "#authBody .lbtn .bi svg{width:20px;height:20px;display:block}"
      + "#authBody .lbtn.apple{background:#fff;color:#000;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}"
      + "#authBody .lbtn.kakao{background:#FEE500;color:rgba(0,0,0,.85)}"
      + "#authBody .lbtn.google{background:#131314;color:#E3E3E3;box-shadow:inset 0 0 0 1px #8E918F}"
      + "#authBody .lbtn:active{transform:translateY(1px)}#authBody .lbtn[disabled]{opacity:.6;cursor:default}"
      + "#authBody .login-or{display:flex;align-items:center;gap:12px;margin:8px 2px 2px;color:var(--muted,#9aa0a6);font-size:12px}"
      + "#authBody .login-or::before,#authBody .login-or::after{content:'';flex:1;height:1px;background:var(--line,rgba(0,0,0,.12))}"
      + "#authBody .social-terms{text-align:center;color:var(--muted,#9aa0a6);font-size:11.5px;line-height:1.5;margin:0 0 4px}"
      + "#authBody .social-terms a{color:inherit;text-decoration:underline}";
    document.head.appendChild(s);
  }
  // 📌 마지막으로 로그인한 방법을 기억해 뒀다가 다음에 맨 위에 보여 줘요 (실수로 계정을 두 개 만드는 걸 막아요)
  const LAST_PROV = "zone.lastProvider";
  const lastProvider = () => { try { return localStorage.getItem(LAST_PROV) || ""; } catch (e) { return ""; } };
  const TRY_PROV = "zone.tryProvider";
  let tryAt = 0; // 로그인 창에 다녀오는 중에는 hub.js가 화면을 새로 열지 않아요 (새 버전 적용과 겹치면 로그인이 끊겨요)
  A.loggingIn = () => !A.user && Date.now() - tryAt < 600e3;
  const tryProvider = (p) => { tryAt = Date.now(); try { localStorage.setItem(TRY_PROV, p); } catch (e) { /* 무시 */ } }; // 누르기만 한 것 → 로그인이 되면 아래에서 '마지막 방법'이 돼요
  const keepProvider = () => { try { const p = localStorage.getItem(TRY_PROV); if (p === null) return; localStorage.removeItem(TRY_PROV); if (p) localStorage.setItem(LAST_PROV, p); else localStorage.removeItem(LAST_PROV); } catch (e) { /* 무시 */ } };
  // 쓸 수 있는 소셜 로그인 목록 (애플은 아이폰·아이패드에서만)
  function socialProviders() {
    const list = [{ id: "kakao", label: "카카오로 계속하기", cls: "kakao", svg: SVG.kakao }];
    if (appleKit()) list.push({ id: "apple", label: "Apple로 계속하기", cls: "apple", svg: SVG.apple });
    list.push({ id: "google", label: "Google로 계속하기", cls: "google", svg: SVG.google });
    return list;
  }
  // 🎁 소셜 가입(이메일 가입을 없앴어요)이면, 초대 링크로 저장해 둔 추천인 코드를 처음 로그인할 때 계정에 붙여요
  async function applySavedRef() {
    try {
      const u = A.user; if (!u) return;
      const code = TS.invite && TS.invite.savedRef ? TS.invite.savedRef() : "";
      if (!code) return;
      if (u.user_metadata && u.user_metadata.ref) { try { localStorage.removeItem("zone.refCode"); } catch (e) { /* 무시 */ } return; }
      if (!u.created_at || Date.now() - new Date(u.created_at) > 10 * 60 * 1000) return; // 가입 직후(처음 로그인)에만
      await db.auth.updateUser({ data: { ref: code } });
      if (u.user_metadata) u.user_metadata.ref = code;
      try { localStorage.removeItem("zone.refCode"); } catch (e) { /* 무시 */ }
    } catch (e) { /* 무시 */ }
  }
  // 어두운 히어로 + 소셜 버튼(참고 디자인) 전용 스타일 — 로그인 전 화면에만 적용돼요
  function ensureLandingCss() {
    if (document.getElementById("zone-landing-css")) return;
    const s = document.createElement("style"); s.id = "zone-landing-css";
    s.textContent = "#authOv.zl-on{background:radial-gradient(130% 85% at 50% -5%,rgba(59,130,246,.16),rgba(59,130,246,0) 55%),linear-gradient(180deg,#2a2d32 0%,#24262b 58%,#1a1c21 100%)}"
      + "#authBody .zl{min-height:76vh;max-width:420px;margin:0 auto;display:flex;flex-direction:column;color:#f3f5f9}"
      + "#authBody .zl-hero{margin-top:auto;display:flex;flex-direction:column;align-items:flex-start;gap:12px}"
      + "#authBody .zl-brand{display:flex;align-items:center;gap:8px;font-family:'Barlow Condensed','Noto Sans KR',sans-serif;font-weight:700;font-size:23px;letter-spacing:.02em;color:#fff}"
      + "#authBody .zl-brand img{width:30px;height:30px;border-radius:8px}"
      + "#authBody .zl-brand .nm{background:linear-gradient(100deg,#60a5fa,#3b82f6 55%,#2563eb);-webkit-background-clip:text;background-clip:text;color:transparent}"
      + "#authBody .zl-eyebrow{display:inline-flex;align-items:center;gap:6px;font-family:'Barlow Condensed','Noto Sans KR',sans-serif;font-weight:700;font-size:12.5px;letter-spacing:.16em;text-transform:uppercase;color:#60a5fa;background:rgba(59,130,246,.1);border:1px solid rgba(59,130,246,.28);padding:5px 11px;border-radius:999px}"
      + "#authBody .zl-h{margin:0;font-size:30px;line-height:1.24;font-weight:800;letter-spacing:-.02em;color:#fff;text-wrap:balance}"
      + "#authBody .zl-h .zl-g{background:linear-gradient(100deg,#60a5fa,#3b82f6 58%,#38bdf8);-webkit-background-clip:text;background-clip:text;color:transparent}"
      + "#authBody .zl-sub{margin:0;font-size:15px;line-height:1.55;color:#abb0b9}"
      + "#authBody .zl-btns{align-self:stretch;display:flex;flex-direction:column;gap:10px;margin-top:24px}"
      + "#authBody .zl-tip{align-self:center;position:relative;background:rgba(59,130,246,.14);color:#bfdbfe;font-size:12.5px;font-weight:700;padding:7px 14px;border-radius:999px;box-shadow:inset 0 0 0 1px rgba(59,130,246,.32);margin-bottom:4px}"
      + "#authBody .zl-tip::after{content:'';position:absolute;left:50%;bottom:-5px;transform:translateX(-50%);border:5px solid transparent;border-top-color:rgba(59,130,246,.5);border-bottom:0}"
      + "#authBody .zl-div{align-self:stretch;height:1px;margin:18px 0 0;background:linear-gradient(90deg,transparent,rgba(59,130,246,.4),transparent)}"
      + "#authBody .zl-note{align-self:stretch;background:rgba(59,130,246,.1);border:1px solid rgba(59,130,246,.22);border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.5;color:#f3f5f9;margin:14px 0 0}"
      + "#authBody .zl-terms{align-self:stretch;margin:12px 0 0;text-align:center;font-size:11.5px;color:#8f949d;line-height:1.5}"
      + "#authBody .zl-terms a{color:#60a5fa;text-decoration:underline}"
      + "#authBody .zl-msg{align-self:stretch;margin:8px 0 0;text-align:center}#authBody .zl-msg:empty{display:none}"
      + "#authBody .zl-lk{align-self:stretch;display:flex;justify-content:center;gap:8px;margin-top:6px}#authBody .zl-lk button{min-height:44px;padding:0 14px;background:none;border:0;color:#abb0b9;font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}"
      + "#authBody .zl-in{width:100%;box-sizing:border-box;min-height:50px;padding:0 16px;border:0;border-radius:12px;background:#313339;color:#f3f5f9;font:inherit;font-size:16px}#authBody .zl-in::placeholder{color:#8f949d}#authBody .zl-in:focus{outline:2px solid #3b82f6;outline-offset:-2px}"
      + "#authBody .zl-go{background:#3b82f6;color:#fff;margin-top:4px}"
      + "@media(max-height:640px){#authBody .zl-hero{gap:8px}#authBody .zl-btns{margin-top:16px}}"
      + "#authBody .zl-install{align-self:center;margin-top:12px;background:none;border:0;color:#8f949d;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;padding:6px}";
    document.head.appendChild(s);
  }
  let socialBusy = false;
  // 🍎 아이폰에 있는 애플 로그인 창 → 받은 확인증(토큰)으로 로그인. 확인증이 이번 것인지 서버가 한 번 더 맞춰 봐요(nonce)
  async function appleLogin() {
    const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
    const raw = hex(crypto.getRandomValues(new Uint8Array(16))), nonce = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)));
    let r;
    try { r = await appleKit().authorize({ clientId: "com.zonetraining.app", redirectURI: backUrl(), scopes: "name email", state: raw.slice(0, 8), nonce }); }
    catch (e) { if (/1001|cancel/i.test((e && e.message) || String(e))) return; throw new Error("애플 로그인을 열지 못했어요. 잠시 뒤 다시 시도해 주세요."); } // 창을 닫은 건 오류가 아니에요
    const a = (r && r.response) || {}; if (!a.identityToken) throw new Error("애플 로그인을 끝내지 못했어요. 잠시 뒤 다시 시도해 주세요.");
    appleName = [a.familyName, a.givenName].filter(Boolean).join(/[A-Za-z]/.test(a.givenName || "") ? " " : "").trim();
    try { if (appleName) sessionStorage.setItem("zone.appleName", appleName); } catch (e) { /* 무시 */ }
    const { error } = await db.auth.signInWithIdToken({ provider: "apple", token: a.identityToken, nonce: raw });
    if (error) throw error;
  }
  // 🪟 앱 위에 뜨는 창 열기 (로그인·이용약관 등 모두 이걸로). 열었으면 true
  // ⚠️ 아이폰 앱 껍데기 1(2026-12-27까지 만든 것)은 창이 '보이지 않게' 떠요: 부품이 옛날 방식(어느 화면에도 안 붙은 창)으로 띄우는데 지금 아이폰은 그런 창을 안 보여 줘요
  //    → 껍데기 2(patch-ios.js가 부품을 고침, 이름표 ZoneShell/2)부터만 쓰고, 그 전 앱은 휴대폰 브라우저로 넘겨요
  const winOk = () => isNative() && !!(cap().Plugins && cap().Plugins.Browser && cap().Plugins.Browser.open) && (platform() !== "ios" || /ZoneShell\/\d/.test(navigator.userAgent));
  async function openWin(url, opt) {
    if (winOk()) for (let i = 0; i < 2; i++) {
      try { await cap().Plugins.Browser.open(Object.assign({ url }, opt)); return true; }
      catch (e) { // 아이폰 부품은 지난번 창이 덜 정리돼 있으면 새 창을 거절해요 → 정리하고 한 번 더
        if (i || platform() !== "ios") { try { console.warn("[ZONE] 앱 위 창", e); } catch (x) { /* 무시 */ } break; }
        await closeWin(1200); await new Promise((ok) => setTimeout(ok, 300));
      }
    }
    return false;
  }
  // 창 닫기는 아이폰만 필요해요. 안드로이드는 로그인하고 돌아올 때 창이 저절로 닫혀요
  async function closeWin(ms) { // 닫기는 대답이 안 올 때가 있어서 오래 기다리지 않아요
    if (platform() !== "ios" || !winOk()) return;
    try { await Promise.race([Promise.resolve(cap().Plugins.Browser.close()).catch(() => {}), new Promise((ok) => setTimeout(ok, ms || 1200))]); } catch (e) { /* 무시 */ }
  }
  TS.winOk = winOk;
  TS.openWin = openWin;
  async function socialLogin(provider) {
    if (socialBusy) return;
    const msg = $("auMsg");
    const setErr = (t) => { if (msg) { msg.style.color = ""; msg.style.whiteSpace = "pre-line"; msg.textContent = t; } };
    const btns = $("authBody").querySelectorAll("[data-oauth]");
    try {
      if (msg) { msg.style.color = ""; msg.textContent = ""; }
      socialBusy = true; btns.forEach((b) => { b.disabled = true; });
      tryProvider(provider);
      rememberChoice($("auForm") || { keep: { checked: true } }); // 소셜 전용이라 로그인 상태 유지는 기본 ON
      if (provider === "apple") await appleLogin();
      else if (isNative()) {
        const { data, error } = await db.auth.signInWithOAuth({ provider, options: { redirectTo: DEEP_LINK, skipBrowserRedirect: true } });
        if (error) throw error;
        if (data && data.url && !await openWin(data.url)) location.href = data.url; // 그래도 안 되면 휴대폰 브라우저로 (앱 화면은 그대로 있고, 로그인하면 똑같이 돌아와요)
        // 돌아오기(세션 처리)는 아래 oauthReturn() — appUrlOpen 리스너에서
      } else {
        const { error } = await db.auth.signInWithOAuth({ provider, options: { redirectTo: backUrl() } });
        if (error) throw error;
        // 제공자 페이지로 이동 → 돌아오면 detectSessionInUrl이 자동 로그인
      }
    } catch (err) {
      setErr(korAuthErr((err && err.message) || String(err)));
    } finally {
      socialBusy = false; btns.forEach((b) => { b.disabled = false; });
    }
  }
  // 🔗 소셜 로그인 후 앱으로 돌아오기 (네이티브) — 딥링크의 토큰(암시적) 또는 코드(PKCE)로 로그인 마무리
  // ⚠️ 휴대폰은 마지막에 연 주소를 앱이 꺼질 때까지 기억해요. 화면을 새로 열 때마다 그 주소를 또 쓰면, 이미 끝난 확인증이라
  //    서버가 거절하고 로그인 부품이 '지금 로그인한 사람'까지 내보내요 → 한 번 쓴 주소는 다시 쓰지 않아요 (주소 대신 짧은 표시만 남겨요)
  const DONE_KEY = "zone.oauthDone";
  const mark = (t) => { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  let doneNow = "";
  async function oauthReturn(url, launch) {
    try {
      if (!url || typeof url !== "string") return;
      if (url.indexOf("login-callback") < 0 && url.indexOf("access_token=") < 0 && url.indexOf("code=") < 0) return;
      const hash = url.includes("#") ? url.slice(url.indexOf("#") + 1) : "";
      const query = url.includes("?") ? url.slice(url.indexOf("?") + 1).split("#")[0] : "";
      const hp = new URLSearchParams(hash), qp = new URLSearchParams(query);
      const at = hp.get("access_token"), rt = hp.get("refresh_token"), code = qp.get("code") || hp.get("code");
      const why = qp.get("error_description") || hp.get("error_description") || qp.get("error") || hp.get("error") || "";
      if (!(at && rt) && !code && !why) return;
      const id = mark(url); let before = doneNow; try { before = before || localStorage.getItem(DONE_KEY) || ""; } catch (e) { /* 무시 */ }
      if (id === doneNow || (launch && id === before)) return;
      if (launch) { // 앱을 켜면서 받은 주소: 방금 받은 확인증(10분 안)일 때만 써요
        if (!at) return;
        let iat = 0; try { iat = JSON.parse(atob(at.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).iat || 0; } catch (e) { /* 무시 */ }
        if (Math.abs(Date.now() / 1000 - iat) > 600) return;
      }
      doneNow = id; tryAt = Date.now();
      closeWin(); // 돌아왔으니 로그인 창부터 닫아요
      let bad = why, res = null;
      if (at && rt) res = await db.auth.setSession({ access_token: at, refresh_token: rt });
      else if (code) res = await db.auth.exchangeCodeForSession(code);
      if (res && res.error) bad = res.error.message || "error";
      if (!/fetch|network|abort/i.test(bad)) { try { localStorage.setItem(DONE_KEY, id); } catch (e) { /* 무시 */ } } // 다 끝난 뒤에 적어요 (중간에 화면이 새로 열리면 한 번 더 할 수 있게)
      if (bad && !A.user && !/denied|cancel/i.test(bad)) { // 로그인이 안 됐으면 왜 안 됐는지 알려 줘요 (동의 화면에서 취소한 건 오류가 아니에요)
        const m = $("auMsg"); if (m) { m.style.color = ""; m.style.whiteSpace = "pre-line"; m.textContent = korAuthErr(bad); }
        console.warn("[ZONE] 소셜 로그인", new Error(bad));
      }
    } catch (e) { try { console.warn("[ZONE] oauthReturn", e); } catch (x) { /* 무시 */ } }
  }
  (function listenOAuthReturn() {
    const P = cap() && cap().Plugins;
    if (!P || !P.App) return;
    try { P.App.addListener("appUrlOpen", (d) => oauthReturn(d && d.url)); } catch (e) { /* 무시 */ }
    try { if (P.App.getLaunchUrl) P.App.getLaunchUrl().then((r) => { if (r && r.url) oauthReturn(r.url, true); }).catch(() => {}); } catch (e) { /* 무시 */ }
  })();

  // ───────── 동의 화면 (약관·개인정보·건강·위치·마케팅 + 의학 면책) ─────────
  // 로그인 후 한 번만, 필수 항목에 동의해야 앱을 쓸 수 있어요. 동의 내용은 계정(user_metadata.consent)에 저장돼요.
  // 건강(민감정보)은 필수(앱의 핵심이 운동·건강 기록), 위치·마케팅은 선택이에요.
  const CONSENT_V = 1;
  function consentData() { try { return (A.user && A.user.user_metadata && A.user.user_metadata.consent) || null; } catch (e) { return null; } }
  function needsConsent() { const c = consentData(); return !!A.user && !(c && c.v >= CONSENT_V && c.age && c.terms && c.privacy && c.health); }
  let consentEl = null;
  function ensureConsentCss() {
    if (document.getElementById("zone-consent-css")) return;
    const s = document.createElement("style"); s.id = "zone-consent-css";
    s.textContent = "#consentOv{position:fixed;inset:0;z-index:100000;display:none;overflow:auto;color-scheme:dark;color:#f3f5f9;background:radial-gradient(130% 55% at 50% -5%,rgba(59,130,246,.13),rgba(59,130,246,0) 55%),linear-gradient(180deg,#2a2d32 0%,#24262b 60%,#1a1c21 100%);padding:max(18px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-left,0px)) calc(20px + env(safe-area-inset-bottom,0px))}"
      + "#consentOv.show{display:block}"
      + "#consentOv input[type=checkbox]{accent-color:#3b82f6}"
      + "#consentOv .consent-card{max-width:440px;margin:0 auto;display:flex;flex-direction:column;gap:14px}"
      + "#consentOv h2{margin:6px 0 0;font-size:20px;font-weight:800;letter-spacing:-.01em;color:#fff}"
      + "#consentOv .c-all{display:flex;align-items:center;gap:10px;padding:14px;border-radius:13px;background:rgba(59,130,246,.1);border:1px solid rgba(59,130,246,.28);font-size:15px;font-weight:700;color:#eaf1ff;cursor:pointer}"
      + "#consentOv .c-list{display:flex;flex-direction:column;gap:2px}"
      + "#consentOv .check{display:flex;align-items:flex-start;gap:10px;padding:12px 4px;font-size:14px;line-height:1.5;color:#cfd6e2;cursor:pointer;border-top:1px solid rgba(255,255,255,.08)}"
      + "#consentOv .check input{margin-top:2px;flex:none;width:18px;height:18px}"
      + "#consentOv .check a{color:#60a5fa;text-decoration:underline}"
      + "#consentOv .c-req{color:#60a5fa;font-weight:700}#consentOv .c-opt{color:#8f9aad;font-weight:700}"
      + "#consentOv .c-hint{color:#8f949d;font-size:12.5px}"
      + "#consentOv .c-med{font-size:12.5px;line-height:1.55;color:#abb0b9;background:rgba(59,130,246,.08);border:1px solid rgba(59,130,246,.18);border-radius:12px;padding:12px 14px}"
      + "#consentOv .primary{padding:14px;border:0;border-radius:13px;background:linear-gradient(100deg,#2563eb,#1d4ed8);color:#fff;font:inherit;font-weight:800;font-size:15px;cursor:pointer;box-shadow:0 8px 24px -10px rgba(16,185,129,.6)}"
      + "#consentOv .primary[disabled]{opacity:.45;cursor:default;box-shadow:none}"
      + "#consentOv .link{background:none;border:0;color:#8f949d;font:inherit;font-size:13px;cursor:pointer;text-decoration:underline}"
      + "#consentOv .warn{color:#ff6b6b;font-size:13px;margin:0;min-height:1em;white-space:pre-line}"
      + "#consentOv .c-sub{padding:13px;border:1px solid rgba(255,255,255,.14);border-radius:13px;background:rgba(255,255,255,.05);color:#eaf1ff;font:inherit;font-weight:700;font-size:14px;cursor:pointer}"
      + "#consentOv .c-note{color:#8f9aad;font-size:12px;text-align:center;margin:-4px 0 0;line-height:1.5}"
      + "#consentOv .c-detail{border:1px solid rgba(255,255,255,.1);border-radius:12px;background:rgba(255,255,255,.02)}"
      + "#consentOv .c-detail>summary{list-style:none;cursor:pointer;padding:12px 14px;font-size:13.5px;font-weight:700;color:#abb0b9;display:flex;align-items:center;justify-content:space-between}"
      + "#consentOv .c-detail>summary::-webkit-details-marker{display:none}"
      + "#consentOv .c-detail[open]>summary{border-bottom:1px solid rgba(255,255,255,.08);color:#eaf1ff}"
      + "#consentOv .c-detail .c-all{margin:12px 14px 0}#consentOv .c-detail .c-list{padding:0 14px}#consentOv .c-detail #cOk{margin:12px;width:calc(100% - 24px)}";
    document.head.appendChild(s);
  }
  function hideConsent() { if (consentEl) consentEl.classList.remove("show"); document.body.style.overflow = ""; }
  function showConsent() {
    if (!A.user || !needsConsent()) return;
    if (consentEl && consentEl.classList.contains("show")) return;
    ensureConsentCss();
    if (!consentEl) { consentEl = document.createElement("div"); consentEl.id = "consentOv"; document.body.appendChild(consentEl); }
    const row = (k, req, label, hint) => `<label class="check"><input type="checkbox" data-c="${k}"${req ? ' data-req="1"' : ""} />
      <span><span class="${req ? "c-req" : "c-opt"}">[${req ? "필수" : "선택"}]</span> ${label}${hint ? ` <span class="c-hint">${hint}</span>` : ""}</span></label>`;
    consentEl.innerHTML = `<div class="consent-card">
      <h2>시작하기 전에 동의가 필요해요</h2>
      <p class="c-hint">ZONE은 운동·건강 기록으로 나에게 맞는 훈련 계획을 만들어요.</p>
      <button type="button" class="primary" id="cAllGo">전체 동의하고 시작</button>
      <button type="button" class="c-sub" id="cReqGo">필수 항목만 동의하고 시작</button>
      <p class="c-note">필수 항목에는 <b>건강정보(민감정보)</b> 처리가 포함돼요. 선택 항목(위치·마케팅)은 동의하지 않아도 앱을 쓸 수 있어요. 자세한 내용은 아래에서 확인하거나 하나씩 고를 수 있어요.</p>
      <details class="c-detail">
        <summary>항목 하나씩 선택 · 내용 보기 <span class="c-hint">›</span></summary>
        <label class="c-all"><input type="checkbox" id="cAll" /> <b>전체 동의</b> <span class="c-hint">(선택 항목 포함)</span></label>
        <div class="c-list">
          ${row("age", true, "만 14세 이상이에요")}
          ${row("terms", true, '<a href="terms.html" target="_blank" rel="noopener">이용약관</a>에 동의')}
          ${row("privacy", true, '<a href="privacy.html" target="_blank" rel="noopener">개인정보 수집·이용</a>에 동의')}
          ${row("health", true, "건강정보(민감정보) 처리에 동의", "운동·심박·체중 등 — 훈련 계획 계산에 사용")}
          ${row("location", false, "위치정보 이용에 동의", "GPS로 거리·페이스·경로 기록 (기기에서 따로 허용)")}
          ${row("marketing", false, "마케팅·이벤트 정보 수신에 동의")}
        </div>
        <button type="button" class="primary" id="cOk" disabled>선택한 대로 동의하고 시작</button>
      </details>
      <div class="c-med"><b>의학적 안내</b> — ZONE의 계획·조언은 참고용이며 의학적 진단·치료를 대신하지 않아요. 운동 중 통증·어지럼증 등 이상이 있으면 즉시 멈추고 전문가와 상의하세요. 지병이 있거나 오랜만에 운동을 시작한다면 시작 전 의사와 상담하세요.</div>
      <div style="text-align:center"><button type="button" class="link" id="cOut">동의하지 않고 로그아웃</button></div>
      <p class="warn" id="cMsg"></p></div>`;
    consentEl.classList.add("show");
    document.body.style.overflow = "hidden";
    const reqs = [...consentEl.querySelectorAll('[data-c][data-req="1"]')];
    const all = [...consentEl.querySelectorAll("[data-c]")];
    const cAll = consentEl.querySelector("#cAll"), cOk = consentEl.querySelector("#cOk");
    const sync = () => { cOk.disabled = !reqs.every((c) => c.checked); cAll.checked = all.every((c) => c.checked); };
    all.forEach((c) => { c.onchange = sync; });
    cAll.onchange = () => { all.forEach((c) => { c.checked = cAll.checked; }); sync(); };
    // 동의 저장 (어느 버튼이든 공통) — 필수 항목(건강 포함)은 반드시 true, 선택 항목은 전달된 값 그대로
    const saveConsent = async (flags, btn) => {
      if (btn) btn.disabled = true;
      const payload = { v: CONSENT_V, at: new Date().toISOString(), age: true, terms: true, privacy: true, health: true, location: !!flags.location, marketing: !!flags.marketing };
      try {
        const { error } = await db.auth.updateUser({ data: { consent: payload } });
        if (error) throw error;
        if (A.user) A.user.user_metadata = Object.assign({}, A.user.user_metadata, { consent: payload });
        hideConsent();
      } catch (err) {
        const m = consentEl.querySelector("#cMsg"); if (m) m.textContent = korAuthErr((err && err.message) || String(err));
        if (btn) btn.disabled = false;
      }
    };
    consentEl.querySelector("#cAllGo").onclick = (e) => saveConsent({ location: true, marketing: true }, e.currentTarget); // 전체 동의 (선택 포함)
    consentEl.querySelector("#cReqGo").onclick = (e) => saveConsent({ location: false, marketing: false }, e.currentTarget); // 필수만 (선택 거부)
    cOk.onclick = (e) => { // 하나씩 고른 경우: 필수는 모두 체크돼야 활성화됨 (sync)
      const get = (k) => !!consentEl.querySelector(`[data-c="${k}"]`).checked;
      saveConsent({ location: get("location"), marketing: get("marketing") }, e.currentTarget);
    };
    consentEl.querySelector("#cOut").onclick = async (e) => { e.currentTarget.disabled = true; await leave(); }; // 로그아웃이 끝나면 화면을 새로 열어요 (동의 화면을 먼저 닫으면 동의 없이 들어가져요)
  }
  // 선택 동의(위치·이벤트 소식)를 나중에 켜고 끄기 — 바꾼 날짜도 함께 남겨요 (앱 설정 · 알림 설정)
  async function setConsent(k, on) {
    const c = consentData(); if (!A.user || !c) return false;
    const next = Object.assign({}, c, { [k]: !!on, [k + "At"]: new Date().toISOString() });
    const { error } = await db.auth.updateUser({ data: { consent: next } });
    if (error) return false;
    A.user.user_metadata = Object.assign({}, A.user.user_metadata, { consent: next });
    return true;
  }
  TS.auth.consent = consentData; TS.auth.setConsent = setConsent;
  // ⚙️ 설명 수준 · 새 기록 공개 범위는 계정에 저장해서, 휴대폰을 바꾸거나 두 대를 써도 같아요 (진동 · 확대 · 알림은 휴대폰마다 따로)
  let prefQ = Promise.resolve(), prefNow = null; // 연달아 바꿔도 차례대로 저장해요 (먼저 보낸 게 나중 것을 덮지 않게)
  function setPref(v) {
    if (!A.user) return prefQ;
    const cur = Object.assign({}, (A.user.user_metadata || {}).prefs, prefNow);
    if (Object.keys(v).every((k) => cur[k] === v[k])) return prefQ;
    const next = prefNow = Object.assign(cur, v);
    A.user.user_metadata = Object.assign({}, A.user.user_metadata, { prefs: next });
    prefQ = prefQ.then(() => db.auth.updateUser({ data: { prefs: next } })).catch(() => { /* 다음에 바꿀 때 다시 */ }).then(() => { if (prefNow === next) prefNow = null; });
    return prefQ;
  }
  function applyPrefs() {
    if (prefNow) return; // 지금 저장하는 중이면 내가 고른 게 먼저
    const p = (A.user && A.user.user_metadata && A.user.user_metadata.prefs) || {};
    try {
      if (p.exp && TS.explain && TS.explain.mode() !== p.exp) TS.explain.set(p.exp, true);
      if (p.vis && TS.privacy && TS.privacy().visibility !== p.vis) TS.setPrivacy({ visibility: p.vis }, true);
    } catch (e) { /* 무시 */ }
  }
  async function pullPrefs() { try { const { data } = await db.auth.getUser(); if (data && data.user && A.user && data.user.id === A.user.id) { A.user = data.user; applyPrefs(); } } catch (e) { /* 무시 */ } }
  TS.auth.setPref = setPref; TS.auth.pullPrefs = pullPrefs;
  TS.auth.needsConsent = needsConsent; TS.auth.showConsent = showConsent;

  function render(why = "") {
    if (mode === "reset" || mode === "find" || mode === "newpw") { renderHelp(why); return; }
    if (mode === "mail") { renderMail(why); return; }
    renderLanding(why);
  }
  // 🚪 로그인(랜딩) 화면 — 가입은 구글·카카오·애플로만 해요. 예전에 이메일로 가입한 회원과 앱 심사관은 맨 아래 '이메일로 로그인'으로 들어와요.
  //    (이메일 가입을 없앴어요 → 가입 확인 메일·비밀번호 찾기 같은 번거로움이 사라졌어요)
  function renderLanding(why = "") {
    ensureSocialCss(); ensureLandingCss();
    $("authOv").classList.add("zl-on");
    const provs = socialProviders();
    const last = lastProvider();
    const ordered = (last && provs.some((p) => p.id === last))
      ? [provs.find((p) => p.id === last)].concat(provs.filter((p) => p.id !== last)) : provs;
    const btns = ordered.map((p) => {
      const tip = (last && p.id === last) ? `<div class="zl-tip">마지막으로 로그인한 방법이에요</div>` : "";
      return `${tip}<button type="button" class="lbtn ${p.cls}" data-oauth="${p.id}"><span class="bi">${p.svg}</span>${esc(p.label)}</button>`;
    }).join("");
    $("authBody").innerHTML = `
      <div class="zl">
        <div class="zl-hero">
          <div class="zl-brand"><span class="nm">ZONE</span></div>
          <span class="zl-eyebrow">지구력 훈련 앱</span>
          <h1 class="zl-h">기록에 딱 맞춘<br><span class="zl-g">내 손안의 코치</span>,<br>이제 운동 고민 끝</h1>
          <p class="zl-sub">1분 만에 수영·자전거·러닝 계획을 받고,<br>고민 없이 바로 훈련하세요.</p>
        </div>
        ${why ? `<div class="zl-note">${esc(why)}</div>` : ""}
        <div class="zl-btns">${btns}</div>
        <div class="zl-div"></div>
        <p class="zl-terms">로그인하면 <a href="terms.html" target="_blank" rel="noopener">이용약관</a>과 <a href="privacy.html" target="_blank" rel="noopener">개인정보처리방침</a>에 동의하는 것으로 간주돼요.</p>
        <p class="zl-msg warn" id="auMsg"></p>
        <div class="zl-lk"><button type="button" data-mode="mail">이메일로 로그인</button></div>
      </div>`;
    $("authBody").querySelectorAll("[data-oauth]").forEach((b) => { b.onclick = () => socialLogin(b.dataset.oauth); });
    modeLinks();
  }
  const modeLinks = () => $("authBody").querySelectorAll("[data-mode]").forEach((b) => { b.onclick = () => { mode = b.dataset.mode; render(); }; });
  // 📧 이메일로 이미 가입한 사람만 (새 가입은 없어요)
  function renderMail(why = "") {
    ensureSocialCss(); ensureLandingCss();
    $("authOv").classList.add("zl-on");
    $("authBody").innerHTML = `
      <div class="zl">
        <div class="zl-hero"><div class="zl-brand"><span class="nm">ZONE</span></div><h1 class="zl-h">이메일로 로그인</h1></div>
        ${why ? `<div class="zl-note">${esc(why)}</div>` : ""}
        <form class="zl-btns" id="auForm">
          <input class="zl-in" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="이메일" aria-label="이메일" required />
          <input class="zl-in" name="pw" type="password" autocomplete="current-password" placeholder="비밀번호" aria-label="비밀번호" required />
          <button type="submit" class="lbtn zl-go">로그인</button>
        </form>
        <p class="zl-msg warn" id="auMsg"></p>
        <div class="zl-lk"><button type="button" data-mode="login">처음으로</button><button type="button" data-mode="reset">비밀번호 찾기</button></div>
      </div>`;
    $("auForm").onsubmit = submit;
    modeLinks();
  }
  function toastMsg(t) { const m = $("auMsg"); if (m) { m.style.color = "var(--text)"; m.textContent = t; } }
  // 🔑 비밀번호 찾기 · 이메일 찾기 · 새 비밀번호 정하기
  function renderHelp(why = "") {
    $("authOv").classList.remove("zl-on"); // 도움 화면(비밀번호 재설정 등)은 밝은 기본 테마로
    const title = { reset: "비밀번호 찾기", find: "이메일 찾기", newpw: "새 비밀번호 정하기" }[mode];
    const body = mode === "reset"
      ? `<p class="hint" style="margin:0">가입한 이메일을 넣으면 비밀번호를 새로 정하는 링크를 보내 드려요.</p>
         <label>이메일<input name="email" type="email" autocomplete="email" required /></label>
         <button type="submit" class="primary" style="padding:13px">링크 보내기</button>`
      : mode === "find"
      ? `<p class="hint" style="margin:0">닉네임(또는 닉네임#번호)을 넣으면 가입한 이메일을 일부 가려서 보여 드려요.</p>
         <label>닉네임<input name="nick" maxlength="26" required placeholder="예: 존러너#1234" /></label>
         <button type="submit" class="primary" style="padding:13px">찾기</button>`
      : `<p class="hint" style="margin:0">새로 쓸 비밀번호를 두 번 넣어 주세요.</p>
         <label>새 비밀번호 (8자 이상, 영문·숫자)<input name="pw" type="password" minlength="8" autocomplete="new-password" required /></label>
         <label>한 번 더<input name="pw2" type="password" minlength="8" autocomplete="new-password" required /></label>
         <button type="submit" class="primary" style="padding:13px">바꾸기</button>`;
    $("authBody").innerHTML = `
      <div class="wz-top"><h2 style="margin:0;flex:1">${title}</h2>${A.user ? '<button type="button" id="auClose" class="wide-x" aria-label="닫기">✕</button>' : ""}</div>
      ${why ? `<div class="note" style="margin:0 0 12px">${esc(why)}</div>` : ""}
      ${mode === "signup" ? `<div class="card" style="margin:0 0 12px;padding:12px 14px"><b>수영·자전거·달리기를 계획 하나로</b>
        <p class="hint" style="margin:6px 0 0">요일·시간만 알려 주면 이번 주 할 운동을 거리·속도까지 짜 드려요. 철인3종도 한 번에. 무료예요.</p></div>` : ""}
      <form id="auForm" class="card" style="display:grid;gap:12px">${body}<p class="warn" id="auMsg" style="margin:0"></p>
        ${mode !== "newpw" ? `<div style="text-align:center;font-size:13px"><button type="button" class="link" data-mode="login">‹ 로그인으로</button></div>` : ""}</form>`;
    if ($("auClose")) $("auClose").onclick = close;
    $("authBody").querySelectorAll("[data-mode]").forEach((b) => { b.onclick = () => { mode = b.dataset.mode; render(); }; });
    addEyes();
    $("auForm").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, msg = $("auMsg"), btn = f.querySelector("button[type=submit]");
      btn.disabled = true; msg.style.color = ""; msg.textContent = "";
      try {
        if (mode === "reset") {
          const { error } = await db.auth.resetPasswordForEmail(f.email.value.trim(), { redirectTo: backUrl() });
          if (error) throw error;
          toastMsg("메일을 보냈어요. 메일의 링크를 누르면 새 비밀번호를 정할 수 있어요. (스팸함도 확인해 주세요)");
        } else if (mode === "find") {
          const [nick, no] = f.nick.value.trim().split("#").map((s) => (s || "").trim());
          const { data, error } = await db.rpc("find_email", { p_nick: nick, p_tag: no ? no.replace(/\D/g, "") : null });
          if (error) throw new Error(/function|schema cache/i.test(error.message) ? "지금은 이메일을 찾을 수 없어요. 잠시 뒤 다시 시도해 주세요." : error.message);
          msg.style.color = "var(--text)";
          msg.innerHTML = data && data.length ? `가입한 이메일이에요:<br>${data.map((r) => `<b>${esc(r.email)}</b> <span class="hint">(${esc(nick)}#${esc(r.tag)})</span>`).join("<br>")}`
            : "그 닉네임으로 가입한 계정이 없어요.";
        } else {
          if (f.pw.value !== f.pw2.value) throw new Error("두 비밀번호가 달라요. 다시 확인해 주세요.");
          if (weakPw(f.pw.value)) { msg.textContent = "비밀번호는 8자 이상, 영문과 숫자를 섞어 주세요."; btn.disabled = false; return; }
          const { error } = await db.auth.updateUser({ password: f.pw.value });
          if (error) throw error;
          try { sessionStorage.removeItem("zone.newpw"); } catch (e) { /* 무시 */ }
          toastMsg("비밀번호를 바꿨어요. 이제 새 비밀번호로 로그인하면 돼요.");
          setTimeout(close, 1500);
        }
      } catch (err) {
        const m = err.message || String(err);
        msg.style.color = ""; msg.textContent = /[가-힣]/.test(m) ? m : korAuthErr(m);
      }
      btn.disabled = false;
    };
  }
  // 📧 이메일 빨리 쓰기: @naver.com 등을 누르면 아이디 뒤에 붙어요 (직접 입력도 돼요)
  const MAIL_DOMAINS = ["naver.com", "gmail.com", "hanmail.net", "daum.net", "kakao.com"];
  // ✍️ 자주 틀리는 이메일 주소를 찾아서 "혹시 ○○ 아닌가요?"라고 물어봐요
  const MAIL_FIX = { "hanmil.com": "hanmail.net", "hamil.com": "hanmail.net", "hanmail.com": "hanmail.net", "hanmial.net": "hanmail.net", "hanmail.ne": "hanmail.net", "hanmali.net": "hanmail.net",
    "naver.co": "naver.com", "naver.con": "naver.com", "naver.cm": "naver.com", "naver.om": "naver.com", "navr.com": "naver.com", "nave.com": "naver.com", "naber.com": "naver.com",
    "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmial.com": "gmail.com", "gamil.com": "gmail.com", "gmali.com": "gmail.com", "gmai.com": "gmail.com", "gmail.cm": "gmail.com",
    "daum.com": "daum.net", "daum.ne": "daum.net", "kakao.co": "kakao.com", "kakao.con": "kakao.com" };
  function mailTypo(email) { const d = (email.split("@")[1] || "").toLowerCase(); return MAIL_FIX[d] ? email.split("@")[0] + "@" + MAIL_FIX[d] : null; }
  // 🔒 비밀번호: 8자 이상, 영문과 숫자를 섞어요
  function weakPw(pw) { return pw.length < 8 || !/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw); }
  // ⏳ 가입 확인 메일을 누르면, 앱이 알아서 로그인해요 (5초마다 확인, 최대 20분)
  let waitT = null;
  function waitForConfirm(email, pw) {
    clearInterval(waitT);
    const until = Date.now() + 20 * 60 * 1000;
    const tryIn = async () => {
      if (Date.now() > until || A.user) { clearInterval(waitT); return; }
      const { error } = await db.auth.signInWithPassword({ email, password: pw });
      if (!error) { clearInterval(waitT); rememberChoice($("auForm") || { keep: { checked: true } }); close(); }
    };
    waitT = setInterval(tryIn, 5000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tryIn(); }); // 메일 앱에서 돌아오면 바로 확인
  }
  async function submit(e) {
    e.preventDefault();
    const f = e.target, msg = $("auMsg");
    const btn = f.querySelector("button[type=submit]");
    btn.disabled = true; msg.textContent = "";
    try {
      if (mode === "signup") {
        const email = f.email.value.trim();
        const nickBad = TS.badNick && TS.badNick(f.nick.value);
        if (nickBad) { msg.textContent = nickBad; btn.disabled = false; return; }
        if (weakPw(f.pw.value)) { msg.textContent = "비밀번호는 8자 이상, 영문과 숫자를 섞어 주세요."; btn.disabled = false; return; }
        const ref = f.ref && f.ref.value.trim() ? TS.invite.cleanCode(f.ref.value) : "";
        if (ref && !TS.invite.codeOk(ref)) { msg.textContent = "추천인 코드는 Z로 시작하는 9자리예요 (예: Z3F2A9C41). 모르면 비워 두세요."; btn.disabled = false; return; }
        if (f.pw2 && f.pw.value !== f.pw2.value) { msg.textContent = "비밀번호가 서로 달라요. 한 번 더 확인해 주세요."; btn.disabled = false; return; }
        const fix = mailTypo(email);
        if (fix && await TS.ask(`혹시 ${fix} 아닌가요?`, "네, 바꿀게요", "아니요")) { f.email.value = fix; btn.disabled = false; msg.textContent = "이메일을 고쳤어요. 다시 [가입하기]를 눌러 주세요."; return; }
        const { data, error } = await db.auth.signUp({ email, password: f.pw.value, options: { emailRedirectTo: backUrl(), data: Object.assign({ nickname: f.nick.value.trim() }, ref ? { ref } : {}) } });
        if (error) throw error;
        // 🆕 새 회원가입 알림은 메일 인증 후 처음 로그인할 때 ZONE 메일로 보내요 (아래 signupNotice)
        if (!data.session) {
          msg.style.color = "var(--text)";
          msg.innerHTML = `<b>${TS.escapeHtml ? TS.escapeHtml(email) : email}</b>로 가입 확인 메일을 보냈어요.<br>메일의 링크를 누른 뒤 <b>이 앱으로 돌아오면 자동으로 로그인</b>돼요.<br><span class='hint'>메일이 안 보이면 스팸함(네이버는 '스팸메일함')도 확인해 주세요.</span>${/@(naver|hanmail|daum)\./i.test(email) ? "<br><span class='hint'>네이버·다음 메일은 늦게 오거나 안 올 때가 있어요. 5분이 지나도 없으면 <b>지메일</b>로 가입하면 더 빨라요.</span>" : ""}
            <br><button type="button" class="link" id="auResend">확인 메일 다시 보내기</button>`;
          $("auResend").onclick = async () => {
            const { error: e2 } = await db.auth.resend({ type: "signup", email, options: { emailRedirectTo: backUrl() } });
            toastMsg(e2 ? korAuthErr(e2.message) : "확인 메일을 다시 보냈어요.");
          };
          waitForConfirm(email, f.pw.value);
          btn.disabled = false;
          return;
        }
      } else {
        tryProvider(""); // 이메일로 들어오면 소셜 버튼에 '마지막 방법'을 붙이지 않아요
        const { error } = await db.auth.signInWithPassword({ email: f.email.value.trim(), password: f.pw.value });
        if (error) throw error;
      }
      rememberChoice(f);
      close();
    } catch (err) {
      const m = err.message || String(err);
      msg.style.color = "";
      msg.style.whiteSpace = "pre-line";
      msg.textContent = korAuthErr(m);
      // 🛡️ 메일 한도에 걸리면 운영자에게 알려요 (하루 한 번만) → 한도를 올리거나 메일 서비스를 바꿀 때예요
      if (/email rate limit|over_email_send_rate|error sending|smtp/i.test(m)) {
        try { const k = "zone.mailLimitNoted." + new Date().toDateString(); if (!localStorage.getItem(k)) { localStorage.setItem(k, "1"); TS.notifyOwner && TS.notifyOwner("[ZONE] 가입 인증 메일 한도에 걸렸어요", { 내용: m.slice(0, 160), 시간: new Date().toLocaleString("ko-KR"), 할일: "수파베이스 Rate Limits 올리기 또는 메일 서비스 바꾸기" }); } } catch (e) { /* 무시 */ }
      }
    }
    btn.disabled = false;
  }
  // 🚪 로그아웃은 이 휴대폰만 (다른 휴대폰에서 달리기를 기록하는 중일 수 있어요). 인터넷이 없어도 돼요
  const tokenKeys = () => { try { return Object.keys(localStorage).filter((k) => /^sb-.*-auth-token/.test(k)); } catch (e) { return []; } };
  async function dropSession() {
    let bad = null;
    try { const r = await Promise.race([db.auth.signOut({ scope: "local" }), new Promise((ok) => setTimeout(() => ok({ error: "slow" }), 4000))]); bad = r && r.error; } catch (e) { bad = e; }
    if (bad) tokenKeys().forEach((k) => localStorage.removeItem(k)); // 서버에 못 알렸으면 이 휴대폰의 로그인 정보라도 지워요
  }
  async function leave() { leaving = true; await dropSession(); await setUser(null); }
  async function signOut() {
    if (!await TS.ask("로그아웃할까요?")) return;
    await leave();
  }
  async function updateNickname(nick) {
    if (!A.user || !nick) return "로그인이 필요해요.";
    const { data, error } = await db.from("members").update({ nickname: nick.slice(0, 20) }).eq("id", A.user.id).select().single();
    if (error) return "닉네임을 바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요.";
    A.member = data; window.dispatchEvent(new Event("ts:auth"));
    return null;
  }
  Object.assign(A, { open, close, signOut, updateNickname, reloadMember: async () => { await loadMember(); window.dispatchEvent(new Event("ts:auth")); } });

  db.auth.onAuthStateChange((ev, s) => {
    if (ev === "INITIAL_SESSION") return; // 처음 열 때는 아래 getSession에서 (탈퇴·유지 설정을 확인한 뒤) 처리해요
    // 🔁 같은 사람의 로그인 갱신(토큰 새로 받기 · 앱으로 돌아오기 · 계정 정보 저장)은 화면을 다시 불러오지 않아요 (보던 글 목록이 처음으로 돌아가지 않게)
    //    USER_UPDATED: 커뮤니티 규칙 동의 · 비밀번호 바꾸기 등 updateUser() 뒤에 와요 — 계정 정보만 바꿔 두고 다시 그리지 않아요
    if ((ev === "TOKEN_REFRESHED" || ev === "SIGNED_IN" || ev === "USER_UPDATED") && s && s.user && A.ready && A.user && A.user.id === s.user.id) { A.user = s.user; return; }
    setTimeout(() => setUser(s ? s.user : null), 0);
    if (ev === "PASSWORD_RECOVERY") { try { sessionStorage.setItem("zone.newpw", "1"); } catch (e) { /* 무시 */ } setTimeout(() => open("newpw"), 300); setTimeout(() => { try { sessionStorage.removeItem("zone.newpw"); } catch (e) { /* 무시 */ } }, 8000); } // 비밀번호 찾기 메일 링크로 들어왔어요 (다른 사람이 쓰던 기기면 화면을 새로 여니, 그 뒤에도 이어지게 적어 둬요)
  });
  // 📶 인터넷이 없거나 느린 곳에서 열면 로그인 확인이 25초 넘게 걸리거나 실패해요 → 휴대폰에 남은 로그인 정보로 먼저 열어요
  //    (인터넷이 돌아오면 부품이 알아서 다시 확인하고, 정말 끝난 로그인이면 그때 로그인 화면으로 가요)
  const stored = () => { try { const k = tokenKeys().find((x) => /auth-token$/.test(x)), v = k && JSON.parse(localStorage.getItem(k)); return v && v.refresh_token && v.user && v.user.id ? v : null; } catch (e) { return null; } };
  A.pending = () => !A.ready && !!(A.user || stored()); // 로그인한 적이 있는데 아직 확인 중
  Promise.race([db.auth.getSession(), new Promise((ok) => setTimeout(() => ok({ data: { session: null }, slow: true }), navigator.onLine === false ? 300 : 5000))]).then(async ({ data, error, slow }) => {
    let s = data.session, off = false;
    if (!s && (slow || (error && /retry|fetch|network|abort/i.test(error.name + " " + error.message)))) { s = stored(); off = !!s; }
    let fresh = false; // 이번에 앱을 새로 열었는지 (새로고침이 아니라)
    try { fresh = !sessionStorage.getItem(OPEN_KEY); sessionStorage.setItem(OPEN_KEY, "1"); } catch (e) { /* 무시 */ }
    if (s && fresh && !keepOn()) { await dropSession(); s = null; } // 유지 안 함 → 다시 로그인
    if (s && !off) { // 탈퇴했거나 지워진 계정이면 남아 있는 로그인 정보를 지우고 로그인 화면으로
      const { data: gu, error: ge } = await db.auth.getUser();
      if ((ge && /not.*found|does not exist|invalid|jwt|403|401/i.test((ge.message || "") + (ge.status || ""))) || (!ge && !(gu && gu.user))) { await dropSession(); s = null; }
      else if (gu && gu.user) s = Object.assign({}, s, { user: gu.user }); // 다른 휴대폰에서 바꾼 계정 정보(동의 · 설명 수준)도 바로
    }
    if (!s && A.user) return; // 확인하는 사이에 이미 로그인됐어요
    await setUser(s ? s.user : null);
    try { if (s && sessionStorage.getItem("zone.newpw") === "1" && mode !== "newpw") { sessionStorage.removeItem("zone.newpw"); open("newpw"); } } catch (e) { /* 무시 */ }
    // 로그인 안 했으면 앱을 열자마자 로그인 · 회원가입 화면
    try { sessionStorage.removeItem("zone.afterLogout"); } catch (e) { /* 무시 */ }
    let deleted = false; try { deleted = sessionStorage.getItem("zone.deleted") === "1" || localStorage.getItem("zone.deleted") === "1"; sessionStorage.removeItem("zone.deleted"); localStorage.removeItem("zone.deleted"); } catch (e) { /* 무시 */ }
    if (!s && deleted) { open("signup", "탈퇴가 완료됐어요. 다시 시작하려면 새로 가입해 주세요."); } // 🚪 탈퇴 직후 → 바로 회원가입 화면
    else if (!s && !/error_description=|type=recovery/.test(location.hash + location.search)) open("login"); // 로그아웃한 뒤에도 바로 로그인 화면
  });
  // 메일 링크가 만료됐거나 잘못된 경우 (주소 뒤에 error=… 가 붙어 와요)
  const linkErr = /error_description=([^&]+)/.exec(location.hash + "&" + location.search);
  if (linkErr) {
    const recovery = /type=recovery|otp_expired/i.test(location.hash + location.search);
    history.replaceState(null, "", window.ZONE_HOME || location.pathname);
    const mail = /external\+?(%20| )?provider/i.test(linkErr[1]); // 웹에서 카카오가 이메일을 안 준 경우
    setTimeout(() => { mode = recovery ? "reset" : "login"; open(mode, mail ? korAuthErr("email from external provider") : "메일 링크가 만료됐거나 이미 사용됐어요. " + (recovery ? "아래에서 링크를 다시 받아 주세요." : "다시 로그인해 주세요.")); }, 500);
  }
})();
