// 커뮤니티: 사진·글 올리기, 친구/전체 피드, 운동 기록(빨간 경로 지도), 좋아요, 댓글, 친구 관리
(function () {
  const TS = window.TS;
  const { db, fmtDur, fmtPace } = TS;
  const esc = (s) => TS.escapeHtml(s == null ? "" : s);
  const $ = (id) => document.getElementById(id);
  const SP = TS.ACT_SPORTS;
  // ✏️ 선 아이콘 (직접 그린 단순한 모양 — 다른 앱의 그림을 쓰지 않아요)
  const ICON = {
    heart: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.1 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4Z"/></svg>',
    heartOn: '<svg viewBox="0 0 24 24" width="26" height="26" fill="#ef4444" stroke="#ef4444" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.1 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4Z"/></svg>',
    cmt: '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 12a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.2-4.2A8.5 8.5 0 1 1 20.5 12Z"/></svg>',
  };
  const VIS = { public: "전체 공개", friends: "친구만", private: "나만" };
  const SCOPE_KEY = "training.feedScope";
  const BUCKET = "media";
  const MAX_PHOTOS = 6;
  let scope = "all"; // 커뮤니티에 들어오면 항상 🌏 전체부터
  let feed = [];
  let goTo = null; // 커뮤니티를 열 때 바로 갈 곳 (앱 설정 → 공지사항)
  let noticeP = null; // 📢 운영자가 '공지'로 올린 글 하나 (피드 맨 위에 고정)
  const fr = { accepted: [], incoming: [], outgoing: [], names: {} };

  const me = () => TS.auth && TS.auth.user && TS.auth.user.id;
  // 🔒 사진·동영상은 '볼 수 있는 사람'에게만 잠깐 쓰는 주소(서명 주소, 6시간)를 받아서 보여 줘요.
  //    화면에는 먼저 자리표시(data:,zm…)를 그리고, 모아서 한 번에 주소를 받아 바꿔 끼워요.
  //    (서버 SQL 실행 전 = 저장소 공개 상태에서는 서명이 안 되면 예전 공개 주소로 보여 줘요)
  const SIGN_SEC = 6 * 3600, MK = "data:,zm";
  const signed = new Map(), pendingSign = new Set();
  let signTimer = 0;
  const publicUrl = (path) => db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  function pubUrl(path) {
    const s = signed.get(path);
    if (s && s.exp > Date.now()) return s.url;
    pendingSign.add(path);
    if (!signTimer) signTimer = setTimeout(flushSign, 0);
    return MK + encodeURIComponent(path);
  }
  function swapMarks(root) {
    (root || document).querySelectorAll(`img[src^="${MK}"],video[src^="${MK}"]`).forEach((el) => {
      const raw = el.getAttribute("src").slice(MK.length), i = raw.indexOf("#");
      const path = decodeURIComponent(i < 0 ? raw : raw.slice(0, i)), s = signed.get(path);
      if (s) el.setAttribute("src", s.url + (i < 0 ? "" : raw.slice(i)));
      else if (s === undefined) { pendingSign.add(path); if (!signTimer) signTimer = setTimeout(flushSign, 0); }
    });
  }
  async function flushSign() {
    const paths = [...pendingSign]; pendingSign.clear();
    try {
      for (let i = 0; i < paths.length; i += 100) {
        const part = paths.slice(i, i + 100);
        let rows = [];
        try { const { data } = await db.storage.from(BUCKET).createSignedUrls(part, SIGN_SEC); rows = data || []; } catch (e) { /* 네트워크 문제 → 아래에서 공개 주소 */ }
        const ok = new Map(rows.filter((r) => r && r.signedUrl && !r.error).map((r) => [r.path, r.signedUrl]));
        const exp = Date.now() + (SIGN_SEC - 600) * 1000;
        part.forEach((p) => signed.set(p, { url: ok.get(p) || publicUrl(p), exp: ok.has(p) ? exp : Date.now() + 600e3 }));
      }
    } finally { signTimer = 0; swapMarks(); }
  }
  // 나중에 붙는 화면(대화상자 등)에 남은 자리표시도 바꿔 끼워요
  try {
    new MutationObserver((ms) => {
      if (!signed.size) return;
      ms.forEach((m) => m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        if ((n.tagName === "IMG" || n.tagName === "VIDEO") && String(n.getAttribute("src") || "").startsWith(MK)) swapMarks(n.parentNode || n);
        else if (n.querySelector && n.querySelector(`[src^="${MK}"]`)) swapMarks(n);
      }));
    })
      .observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) { /* 무시 */ }
  // 공유 카드처럼 진짜 주소가 바로 필요할 때
  async function mediaUrl(path) {
    const s = signed.get(path);
    if (s && s.exp > Date.now()) return s.url;
    try { const { data } = await db.storage.from(BUCKET).createSignedUrl(path, SIGN_SEC); if (data && data.signedUrl) { signed.set(path, { url: data.signedUrl, exp: Date.now() + (SIGN_SEC - 600) * 1000 }); return data.signedUrl; } } catch (e) { /* 무시 */ }
    return publicUrl(path);
  }
  // 회원 정보에 저장된 프로필 사진 주소(공개 주소)도 서명 주소로 바꿔서 보여 줘요
  function avUrl(url) {
    const m = /\/storage\/v1\/object\/public\/media\/([^?#]+)/.exec(String(url || ""));
    return m ? pubUrl(decodeURIComponent(m[1])) : url;
  }
  function ago(iso) {
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 3600) return `${Math.max(1, Math.round(s / 60))}분 전`;
    if (s < 86400) return `${Math.round(s / 3600)}시간 전`;
    if (s < 86400 * 7) return `${Math.round(s / 86400)}일 전`;
    const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()}`;
  }
  const dist = (a) => (a.sport === "swim" ? `${Math.round(a.distance_m || 0)}m` : `${((a.distance_m || 0) / 1000).toFixed(2)}km`);
  const speed = (a) => (a.sport === "bike" || a.sport === "tri" ? `${(((a.distance_m || 0) / Math.max(a.duration_s, 1)) * 3.6).toFixed(1)}km/h`
    : a.sport === "swim" ? `${fmtDur(((a.duration_s || 0) * 100) / Math.max(a.distance_m || 1, 1))}/100m` : fmtPace(a.distance_m ? (a.duration_s * 1000) / a.distance_m : 0));
  function avatar(m, size = 40) {
    const s = `width:${size}px;height:${size}px`;
    return m && m.avatar_url ? `<img class="av" style="${s};object-fit:cover" src="${esc(avUrl(m.avatar_url))}" alt="" />`
      : `<div class="av" style="${s}">${esc(((m && m.nickname) || "?").slice(0, 1))}</div>`;
  }

  // 사진 줄이기 (긴 쪽 최대 px, JPEG) — 휴대폰 사진도 빠르게 올라가요
  async function shrink(file, max = 1600) {
    if (!isImg(file)) throw new Error("사진 파일만 올릴 수 있어요");
    const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name || "");
    try {
      let bmp;
      try { bmp = await createImageBitmap(file); }
      catch (e1) { // 일부 휴대폰(HEIC 등)은 <img>로는 열려요
        bmp = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(file); });
      }
      const W = bmp.width || bmp.naturalWidth, H = bmp.height || bmp.naturalHeight;
      const s = Math.min(1, max / Math.max(W, H));
      const c = document.createElement("canvas");
      c.width = Math.round(W * s); c.height = Math.round(H * s);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      const out = await new Promise((r) => c.toBlob((b) => r(b), "image/jpeg", 0.85));
      if (out) return out;
    } catch (e) { /* 아래에서 처리 */ }
    // 🛡️ 다시 그리기에 실패한 사진은 원본(찍은 위치 등 정보가 남아 있을 수 있음)을 올리지 않고 막아요
    const err = new Error(heic ? "이 휴대폰에서는 HEIC 사진을 바꿀 수 없어요. '앨범에서 고르기'나 '카메라로 찍기'로 올려 주세요."
      : "이 사진은 올릴 수 없어요. 사진에 남은 위치 정보를 지우지 못했어요. 다른 사진을 골라 주세요.");
    err.userMsg = true;
    throw err;
  }
  // 사진인지 확인 (안드로이드 파일 앱은 형식이 비어 있을 때가 있어서 확장자도 봐요)
  function isImg(f) { return /^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|heic|heif|avif|bmp)$/i.test(f.name || ""); }
  // 🎬 동영상 (1개, 30초·20MB까지) — 저장 공간은 스토리 24시간 자동 삭제로도 아껴요
  const VID_MAX_MB = 20, VID_MAX_SEC = 30;
  function isVid(f) { return /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name || ""); }
  const isVidPath = (ph) => /\.(mp4|mov|m4v|webm)$/i.test(String(ph || ""));
  const vidLen = (f) => new Promise((res) => { const v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => { res(v.duration || 0); URL.revokeObjectURL(v.src); }; v.onerror = () => res(0); v.src = URL.createObjectURL(f); });
  async function uploadVideo(file, path) {
    const { error } = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type || "video/mp4", upsert: true });
    if (error) throw new Error(/mime|type|size|large|payload/i.test(error.message) ? "동영상을 올릴 수 없어요. 서버의 동영상 허용 설정이 필요해요." : error.message);
    return path;
  }
  // 사진·동영상 한 칸 그리기
  const mediaTag = (ph, cls = "") => isVidPath(ph) ? `<video class="${cls}" src="${esc(pubUrl(ph))}" playsinline muted loop controls preload="metadata"></video>` : `<img class="${cls}" src="${esc(pubUrl(ph))}" alt="운동 사진" loading="lazy" />`;
  // 🏷️ 커뮤니티 사진 오른쪽 위 ZONE — 사진 파일은 그대로 두고 위에 얹어요 (정사각형으로 잘려 보여도 늘 제자리, 예전 사진에도 보여요). 동영상은 그 자리에 소리 버튼이 있어서 빼요
  const zMark = (ph) => (isVidPath(ph) ? "" : '<b class="zmk" aria-hidden="true"></b>');
  // ⭕ 스토리는 'stories/' 폴더에 저장된 글이에요 (게시물과 따로, 24시간만 보여요)
  const isStoryPost = (p) => Array.isArray(p.media) && /^stories\//.test(String(p.media[0] || ""));
  async function uploadImage(file, path, max, ready) {
    const blob = ready ? file : await shrink(file, max); // ready = '사진 맞추기'에서 이미 다시 그린 사진
    const { error } = await db.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: true });
    if (error) throw new Error(/bucket|not found/i.test(error.message) ? "지금은 사진을 올릴 수 없어요. 잠시 뒤 다시 시도해 주세요." : error.message);
    return path;
  }
  TS.uploadImage = uploadImage;
  TS.pubUrl = pubUrl;
  TS.publicUrl = publicUrl;
  TS.avUrl = avUrl;

  // ---------- 👣 팔로우 + 배지 (팔로워 10명 ⭐ · 100명 🌟 · 1000명 👑) ----------
  const fol = { ok: true, following: new Set(), count: {} };
  // 표가 아예 없을 때만 그 기능을 꺼요. 인터넷이 잠깐 끊긴 거면 다음에 다시 불러와요 (한 번 끊겼다고 팔로우·차단·알림이 앱을 다시 켤 때까지 꺼지지 않게)
  const noTable = (e) => !!e && (e.code === "42P01" || e.code === "42703" || /^PGRST20/.test(e.code || "") || /does not exist|schema cache/i.test(e.message || ""));
  async function loadFollows(ids) {
    if (!fol.ok || !me()) return;
    const want = [...new Set([me(), ...ids])].filter(Boolean);
    const [{ data: mine, error }, { data, error: e2 }] = await Promise.all([ // 둘을 한꺼번에 물어봐요
      db.from("follows").select("followee").eq("follower", me()),
      db.from("follows").select("followee").in("followee", want).limit(10000)]);
    if (error) { if (noTable(error)) fol.ok = false; return; } // schema_follow.sql 실행 전
    fol.following = new Set((mine || []).map((r) => r.followee));
    if (e2) return; // 못 세었으면 알고 있던 수를 그대로 (0명으로 보이지 않게)
    want.forEach((u) => { fol.count[u] = 0; });
    (data || []).forEach((r) => { fol.count[r.followee] = (fol.count[r.followee] || 0) + 1; });
  }
  const BADGES = [[1000, "1K", "팔로워 1000명"], [100, "100", "팔로워 100명"], [10, "10", "팔로워 10명"]]; // 3개 모두 같은 파란 배지 (숫자만 달라요)
  // 🛡️ 운영자(앱 주인) — app_admins 표에 있는 계정만, 다른 사람에게는 없는 배지
  let owners = new Set();
  const banned = new Set(); // 🚫 운영자가 이용 정지한 회원
  let ownAt = 0, ownT = 0;
  async function readOwners() { // 읽었으면 true. 못 읽으면 알고 있던 명단을 그대로 둬요 (한 번 실패로 운영자가 일반 회원처럼 보이지 않게)
    ownAt = Date.now();
    try { const { data, error } = await db.from("app_admins").select("user_id"); if (error || !data) return false; owners = new Set(data.map((r) => r.user_id)); return true; } catch (e) { return false; }
  }
  async function recheckOwner(left) { // 내 권한이 바뀌었을 때만 화면을 다시 그려요
    clearTimeout(ownT); if (!me()) return;
    const was = TS.isOwner(), ok = await readOwners();
    if (ok && was !== TS.isOwner()) window.dispatchEvent(new Event("ts:owner"));
    if (!ok && left > 0) ownT = setTimeout(() => recheckOwner(left - 1), 5000);
  }
  // 앱이 뒤에 있다가 앞으로 나오면 다시 확인해요 (운영자로 등록한 뒤 앱을 껐다 켜지 않아도 되게, 1분에 한 번까지)
  document.addEventListener("visibilitychange", () => { if (!document.hidden && me() && Date.now() - ownAt > 60000) recheckOwner(1); });
  async function loadOwners() {
    if (!await readOwners()) ownT = setTimeout(() => recheckOwner(3), 2000);
    try { const { data, error } = await db.from("banned_users").select("user_id"); if (!error) { banned.clear(); (data || []).forEach((r) => banned.add(r.user_id)); } } catch (e) { /* 표 없음 */ }
    window.dispatchEvent(new Event("ts:owner")); // 나 탭·홈이 운영자 줄을 다시 그려요 (예전에는 늦게 와서 안 보이던 문제)
  }
  // 로그인 확인이 끝나면(ts:auth) 한 번만 불러요 — 앱을 켜자마자 로그인 전에 한 번 더 묻던 건 뺐어요
  window.addEventListener("ts:auth", loadOwners);
  if (TS.auth && TS.auth.ready) loadOwners(); // 인터넷이 느려 이 파일이 늦게 오면 신호가 이미 지나갔어요 → 바로 불러요 (운영자 줄 · 차단 목록이 안 나오던 문제)
  TS.isBanned = (uid) => banned.has(uid || me());
  TS.isOwner = (uid) => owners.has(uid || me());
  function badge(uid) {
    const own = owners.has(uid) ? `<span class="obadge" title="ZONE 운영자">${TS.tic("check")}ZONE 운영자</span>` : "";
    // 🏅 닉네임 옆에는 '지금 좋아요 1등'인 사람에게만 배지 1개 (1등이 바뀌면 새 1등에게로 옮겨 가요)
    const c = champOf[uid];
    return own + (c ? `<span class="cbadge cb-${c.top}" title="${c.all.map((k) => CHAMP_LABEL[k]).join(" · ")}">${TS.tic(CHAMP_ICON[c.top])}${CHAMP_LABEL[c.top]}</span>` : "");
  }
  // 🔢 이름 뒤 번호 (예: 존러너#4821) — 아이디로 자동으로 정해져서 바뀌지 않고, 같은 닉네임끼리 구분돼요
  function tagNo(uid) { return uid ? String(parseInt(String(uid).replace(/-/g, "").slice(0, 8), 16) % 9000 + 1000) : ""; }
  function nameTag(nick, uid) { return `<span class="nm-t">${esc(nick || "?")}</span><span class="ntag">#${tagNo(uid)}</span>`; }
  TS.tagNo = tagNo;
  async function toggleFollow(uid) {
    if (!fol.ok) { toast(navigator.onLine === false ? TS.NET_MSG : "지금은 팔로우할 수 없어요. 잠시 뒤 다시 시도해 주세요."); return; }
    const on = fol.following.has(uid);
    const { error } = on ? await db.from("follows").delete().eq("follower", me()).eq("followee", uid)
      : await db.from("follows").insert({ follower: me(), followee: uid });
    if (error) { toast("팔로우를 저장하지 못했어요"); return; }
    if (on) fol.following.delete(uid); else fol.following.add(uid);
    fol.count[uid] = Math.max(0, (fol.count[uid] || 0) + (on ? -1 : 1));
    toast(on ? "팔로우를 취소했어요" : "팔로우했어요");
  }

  // ---------- 🚩 신고 · 🚫 차단 (schema_report.sql 실행 후) ----------
  const blocked = new Set();
  let blockOk = true;
  const notBlocked = (x) => !blocked.has(x.user_id) && (!banned.has(x.user_id) || (TS.isOwner && TS.isOwner(me()))) && (!hiddenP.has(String(x.id)) || x.user_id === me() || (TS.isOwner && TS.isOwner(me())));
  // 🙈 신고가 10명 이상 쌓인 글은 운영자가 확인할 때까지 자동으로 숨겨요 (글쓴이·운영자에게는 보여요)
  const hiddenP = new Set();
  async function loadHidden() { try { const { data, error } = await db.from("hidden_posts").select("post_id"); if (error) return; hiddenP.clear(); (data || []).forEach((r) => hiddenP.add(String(r.post_id))); } catch (e) { /* 표 없음 */ } }
  // 📢 지금 '공지'로 올라온 글 하나 (가장 최근 것) — 피드 맨 위에 보여 줘요
  async function loadNotice() {
    try {
      const { data, error } = await db.from("posts").select(SEL).not("notice_at", "is", null).order("notice_at", { ascending: false }).limit(1);
      if (error) { if (!TS.isNetErr(error)) noticeP = null; return; } // 서버 설정(SQL) 전이면 조용히 넘어가요 (인터넷이 끊긴 거면 받아 둔 공지를 그대로 둬요)
      noticeP = (data && data[0]) ? clean(data)[0] : null; noticeUid = me();
      if (noticeP) extra[noticeP.id] = noticeP;
    } catch (e) { /* 받아 둔 공지를 그대로 둬요 */ }
  }
  async function loadBlocks() {
    if (!blockOk || !me()) return;
    const { data, error } = await db.from("user_blocks").select("blocked").eq("blocker", me());
    if (error) { if (noTable(error)) blockOk = false; return; }
    blocked.clear(); (data || []).forEach((r) => blocked.add(r.blocked));
  }
  const REASONS = ["스팸·광고", "욕설·괴롭힘", "음란·부적절한 사진", "개인정보 노출", "거짓 정보", "기타"];
  function openMore(postId, uid) {
    // ⚠️ 홈의 #moreDlg와 겹치지 않게 커뮤니티 전용 id를 써요
    let d = $("comMoreDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "comMoreDlg"; d.className = "act-sheet"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d) d.close(); }; }
    const owner = TS.isOwner && TS.isOwner(me());
    const mineP = uid === me();
    // 인스타처럼 아래에서 올라오는 짧은 메뉴: 첫 화면은 줄 몇 개, '신고하기'를 누르면 이유 목록으로 바뀌어요
    const main = () => `<div class="cm-grab"></div>
      <div class="as-list">
        <button type="button" class="as-row" data-m="share">공유하기</button>
        ${mineP ? `<button type="button" class="as-row" data-m="pin">${pins.has(String(postId)) ? "프로필 고정 풀기" : "내 프로필 맨 위에 고정"}</button><button type="button" class="as-row danger" data-m="del">글 지우기</button>` : ""}
        ${mineP ? "" : `<button type="button" class="as-row danger" data-m="rep">신고하기<span>›</span></button>
        <button type="button" class="as-row danger" data-m="block">이 사람 차단</button>`}
        ${owner ? `<button type="button" class="as-row" data-m="notice">(운영자) ${noticeP && String(noticeP.id) === String(postId) ? "공지 내리기" : "공지로 올리기"}</button>` : ""}
        ${owner && !mineP ? '<button type="button" class="as-row danger" data-m="adel">(운영자) 이 글 지우기</button>' : ""}
        ${owner && !mineP ? `<button type="button" class="as-row danger" data-m="ban">(운영자) ${banned.has(uid) ? "이 회원 정지 풀기" : "이 회원 이용 정지"}</button>` : ""}
        <button type="button" class="as-row" data-m="x">취소</button>
      </div><p class="warn as-msg" id="moreMsg"></p>`;
    const reasons = () => `<div class="cm-grab"></div>
      <div class="as-head"><button type="button" class="as-back" data-m="back" aria-label="뒤로">‹</button><b>신고 이유</b></div>
      <div class="as-list">${REASONS.map((r) => `<button type="button" class="as-row" data-rep="${esc(r)}">${esc(r)}</button>`).join("")}</div>
      <p class="hint as-note">신고는 운영자에게만 전달되고, 누가 신고했는지는 알려지지 않아요. 24시간 안에 확인해요.</p>
      <p class="warn as-msg" id="moreMsg"></p>`;
    const msg = (t) => { const m = d.querySelector("#moreMsg"); if (m) m.textContent = t; };
    const bind = () => {
      d.querySelectorAll('[data-m="x"]').forEach((b) => { b.onclick = () => d.close(); });
      const sh = d.querySelector('[data-m="share"]'); if (sh) sh.onclick = () => { d.close(); const P = findPost(postId); if (P) openShare(P); };
      const pn = d.querySelector('[data-m="pin"]'); if (pn) pn.onclick = () => { d.close(); togglePin(postId); };
      const dl = d.querySelector('[data-m="del"]'); if (dl) dl.onclick = () => { d.close(); deletePost(postId); };
      const rep = d.querySelector('[data-m="rep"]'); if (rep) rep.onclick = () => { d.innerHTML = reasons(); bind(); };
      const back = d.querySelector('[data-m="back"]'); if (back) back.onclick = () => { d.innerHTML = main(); bind(); };
      d.querySelectorAll("[data-rep]").forEach((b) => { b.onclick = async () => {
        b.disabled = true;
        const { error } = await db.from("post_reports").insert({ post_id: postId, reporter: me(), reason: b.dataset.rep });
        b.disabled = false;
        if (error && !/duplicate/i.test(error.message)) { msg(/relation|schema cache/i.test(error.message) ? "지금은 신고할 수 없어요. 잠시 뒤 다시 시도해 주세요." : "신고하지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
        // 🛡️ 운영자에게 바로 메일 (누가 신고했는지는 빼고, 어떤 글인지만)
        try { const P = findPost(postId) || {}; TS.notifyOwner && TS.notifyOwner("[ZONE] 신고 접수", { 이유: b.dataset.rep, 글쓴이: (P.members && P.members.nickname) || "-", 글: String(P.body || "(사진만 있는 글)").slice(0, 200), 글번호: postId, 시간: new Date().toLocaleString("ko-KR"), 확인: "앱 → 나 → 앱 설정 → 신고된 글" }); } catch (e) { /* 무시 */ }
        d.close(); toast("신고했어요. 운영자가 확인할게요");
      }; });
      const bl = d.querySelector('[data-m="block"]');
      if (bl) bl.onclick = async () => {
        if (!await TS.ask("이 사람을 차단할까요? 이 사람의 글과 댓글이 더 이상 보이지 않아요. (나 → 앱 설정 → 차단한 사람에서 풀 수 있어요)", "차단")) return;
        const { error } = await db.from("user_blocks").insert({ blocker: me(), blocked: uid });
        if (error && !/duplicate/i.test(error.message)) { msg(/relation|schema cache/i.test(error.message) ? "지금은 차단할 수 없어요. 잠시 뒤 다시 시도해 주세요." : "차단하지 못했어요."); return; }
        blocked.add(uid); d.close(); toast("차단했어요"); render();
      };
      const bn = d.querySelector('[data-m="ban"]');
      if (bn) bn.onclick = async () => { d.close(); await TS.setBan(uid, !banned.has(uid)); };
      const nt = d.querySelector('[data-m="notice"]');
      if (nt) nt.onclick = async () => {
        const on = !(noticeP && String(noticeP.id) === String(postId)); // 지금 공지가 아니면 올리기, 맞으면 내리기
        if (!await TS.ask(on ? "이 글을 커뮤니티 맨 위 '공지'로 올릴까요? (공지는 하나만 떠요 — 전에 올린 공지는 자동으로 내려가요)" : "공지를 내릴까요? 글은 그대로 남아요.", on ? "공지로 올리기" : "공지 내리기")) return;
        const { data, error } = await db.rpc("zone_set_notice", { pid: postId, on_flag: on });
        if (error || !data) { msg(error && /function|schema cache/i.test(error.message || "") ? "지금은 공지를 바꿀 수 없어요 (서버 설정을 확인해 주세요)." : "바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
        d.close(); toast(on ? "공지로 올렸어요" : "공지를 내렸어요"); render();
      };
      const ad = d.querySelector('[data-m="adel"]');
      if (ad) ad.onclick = async () => {
        if (!await TS.ask("운영자 권한으로 이 글을 지울까요?", "삭제")) return;
        const { error } = await db.from("posts").delete().eq("id", postId);
        if (error) { msg("지우지 못했어요. 잠시 뒤 다시 시도해 주세요."); return; }
        d.close(); toast("글을 지웠어요"); render();
      };
    };
    d.innerHTML = main(); bind();
    if (!d.open) d.showModal();
  }
  // 🛡️ 운영자: 신고된 글 모아 보기 (나 탭) — 글마다 신고 이유·횟수, 지우기·처리 완료
  TS.openReports = async () => {
    if (!(TS.isOwner && TS.isOwner(me()))) return;
    const I = TS.ICO, no = (t) => `<section class="gf-no"><i>${I.check}</i><p>${t}</p></section>`;
    const draw = (body) => TS.meSheet("repDlg", "신고된 글", body);
    draw('<p class="sh-n sh-mt">불러오는 중…</p>');
    const { data: reps, error } = await db.from("post_reports").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) { draw(`<p class="sh-n">신고 목록을 읽을 권한이 아직 없어요. 수파베이스에서 운영자 신고 보기 설정(SQL 한 번 실행)을 해 주세요.</p>`); return; }
    const open = (reps || []).filter((r) => !r.handled);
    if (!open.length) { draw(no("처리할 신고가 없어요")); return; }
    const byPost = {}; open.forEach((r) => { (byPost[r.post_id] = byPost[r.post_id] || []).push(r); });
    const ids = Object.keys(byPost);
    await loadHidden();
    const { data: ps } = await db.from("posts").select("id,body,media,user_id,created_at,members(nickname)").in("id", ids);
    const pmap = {}; (ps || []).forEach((p) => { pmap[p.id] = p; });
    const day = (t) => { const x = new Date(t || Date.now()); return `${x.getMonth() + 1}월 ${x.getDate()}일`; };
    const card = (id) => { const rs = byPost[id], p = pmap[id]; const why = {}; rs.forEach((r) => { why[r.reason] = (why[r.reason] || 0) + 1; });
      return `<section class="gf-c ad-c" data-pid="${esc(id)}">
        <div class="ad-h"><i class="ad-i">${I.warn}</i><span><b>${p ? esc((p.members && p.members.nickname) || "알 수 없음") : "지워진 글"}</b><small>신고 ${rs.length}건${hiddenP.has(String(id)) ? " · 자동으로 숨겨졌어요" : ""}</small></span><em>${day(rs[0].created_at)}</em></div>
        <div class="rep-why ad-y">${Object.entries(why).map(([k, v]) => `<span class="chip">${esc(k)}${v > 1 ? ` ${v}` : ""}</span>`).join("")}</div>
        <p class="ad-tx">${p ? esc(String(p.body || "사진 · 영상만 있는 글").slice(0, 300)) : "이미 지워진 글이에요"}</p>
        ${p && p.media && p.media.length ? `<div class="rep-media">${p.media.slice(0, 4).map((m) => mediaTag(m, "rep-th")).join("")}</div>` : ""}
        <div class="ad-b">${p ? '<button type="button" class="del" data-r="del">글 지우기</button>' : ""}${p && p.user_id !== me() ? `<button type="button" class="del" data-r="ban">${banned.has(p.user_id) ? "정지 풀기" : "글쓴이 정지"}</button>` : ""}<button type="button" data-r="ok">문제없음</button></div></section>`; };
    const d = draw(ids.map(card).join(""));
    d.querySelectorAll(".ad-c").forEach((c) => {
      const pid = c.dataset.pid, repIds = byPost[pid].map((r) => r.id);
      const done = async () => { await db.from("post_reports").update({ handled: true }).in("id", repIds); await db.from("hidden_posts").delete().eq("post_id", String(pid)); hiddenP.delete(String(pid)); c.remove(); if (!d.querySelector(".ad-c")) draw(no("처리할 신고가 없어요")); };
      const del = c.querySelector('[data-r="del"]');
      if (del) del.onclick = async () => { if (!await TS.ask("이 글을 지울까요? 되돌릴 수 없어요.", "삭제")) return; const { error: e1 } = await db.from("posts").delete().eq("id", pid); if (e1) { toast("지우지 못했어요 (서버 설정 확인)"); return; } await done(); toast("글을 지웠어요"); render(); };
      c.querySelector('[data-r="ok"]').onclick = async () => { await done(); toast("처리했어요"); };
      const bb = c.querySelector('[data-r="ban"]'); const P0 = pmap[pid];
      if (bb && P0) bb.onclick = async () => { if (await TS.setBan(P0.user_id, !banned.has(P0.user_id))) bb.textContent = banned.has(P0.user_id) ? "정지 풀기" : "글쓴이 정지"; };
    });
  };
  TS.setBan = async (uid, on) => {
    if (!(TS.isOwner && TS.isOwner(me())) || !uid || uid === me()) return false;
    if (on) {
      if (!await TS.ask("이 회원을 이용 정지할까요?\n정지하면 글과 댓글을 올릴 수 없고, 이 사람의 글은 다른 사람에게 안 보여요. (나중에 풀 수 있어요)", "정지")) return false;
      const { error } = await db.from("banned_users").insert({ user_id: uid });
      if (error && !/duplicate/i.test(error.message)) { toast(/relation|schema cache/i.test(error.message) ? "이용 정지는 서버 설정(SQL) 후에 쓸 수 있어요." : "정지하지 못했어요."); return false; }
      banned.add(uid); toast("이용 정지했어요");
    } else {
      const { error } = await db.from("banned_users").delete().eq("user_id", uid);
      if (error) { toast("정지를 풀지 못했어요."); return false; }
      banned.delete(uid); toast("정지를 풀었어요");
    }
    render(); window.dispatchEvent(new Event("ts:owner")); return true;
  };
  TS.bannedCount = () => banned.size;
  TS.openBans = async () => {
    if (!(TS.isOwner && TS.isOwner(me()))) return;
    const ids = [...banned];
    const { data: ms } = ids.length ? await db.from("members").select("id,nickname").in("id", ids) : { data: [] };
    const nm = {}; (ms || []).forEach((m) => { nm[m.id] = m.nickname; });
    const d = TS.meSheet("banDlg", "이용 정지한 회원", ids.length
      ? `<div class="sh-g">${ids.map((u) => TS.shRow(`<i class="ad-i">${TS.ICO.user}</i>`, `${esc(nm[u] || "알 수 없음")}<span class="ntag">#${tagNo(u)}</span>`, "", `<button type="button" class="pill" data-unban="${esc(u)}">정지 풀기</button>`)).join("")}</div>`
      : `<section class="gf-no"><i>${TS.ICO.check}</i><p>정지한 회원이 없어요</p></section>`);
    d.querySelectorAll("[data-unban]").forEach((b) => { b.onclick = async () => { if (await TS.setBan(b.dataset.unban, false)) TS.openBans(); }; });
  };
  TS.reportCount = async () => { const { data, error } = await db.from("post_reports").select("id,handled").limit(1000); if (error) return null; return (data || []).filter((r) => !r.handled).length; };
  TS.blocks = { list: async () => { const { data } = await db.from("user_blocks").select("blocked").eq("blocker", me()); const ids = (data || []).map((r) => r.blocked); if (!ids.length) return []; const { data: ms } = await db.from("members").select("id,nickname").in("id", ids); return ids.map((id) => ({ id, nickname: ((ms || []).find((m) => m.id === id) || {}).nickname || "?" })); },
    unblock: async (uid) => { await db.from("user_blocks").delete().eq("blocker", me()).eq("blocked", uid); blocked.delete(uid); } };

  // ---------- 알림: 내 글에 좋아요·댓글이 달리면 (schema_notify.sql 실행 후) ----------
  const notif = { ok: true, unread: 0, rows: [] };
  async function loadNotifs() {
    if (notif.none || !me()) { notif.unread = 0; navDot(); return; }
    const { data, error } = await db.from("notifications").select("id,actor_id,kind,post_id,body,read,created_at").eq("user_id", me()).order("created_at", { ascending: false }).limit(50);
    notif.ok = !error;
    if (error) { notif.none = noTable(error); notif.unread = 0; navDot(); return; } // none: 표가 아직 없어요
    notif.rows = data || [];
    notif.unread = notif.rows.filter((r) => !r.read).length;
    const ids = [...new Set(notif.rows.map((r) => r.actor_id).filter((x) => x && !fr.names[x]))];
    if (ids.length) { const { data: ms } = await db.from("members").select("id,nickname,sport,avatar_url").in("id", ids); (ms || []).forEach((m) => { fr.names[m.id] = m; }); }
    navDot();
  }
  function navDot() { // 아래 '커뮤니티' 탭에 빨간 점
    const t = document.querySelector('[data-tab="community"]');
    if (!t) return;
    let dot = t.querySelector(".nav-dot");
    if (notif.unread && !dot) { dot = document.createElement("i"); dot.className = "nav-dot"; t.style.position = "relative"; t.appendChild(dot); }
    if (dot) { dot.hidden = !notif.unread; dot.textContent = notif.unread > 9 ? "9+" : String(notif.unread); }
  }
  async function openNotifs() {
    let d = $("notifDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "notifDlg"; d.className = "sheet-dlg"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d) d.close(); }; }
    await loadNotifs();
    const off = TS.auth && TS.auth.member && TS.auth.member.notify_on === false;
    d.innerHTML = `<div style="padding:16px;max-height:85vh;overflow:auto;display:grid;gap:10px">
      <div class="spread"><b style="font-size:17px">알림</b><button type="button" class="link" data-nx="x" style="font-size:20px">✕</button></div>
      ${!notif.ok ? '<p class="hint" style="margin:0">알림을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>'
        : off ? '<p class="hint" style="margin:0">알림을 꺼 두었어요. 나 → 알림 설정에서 다시 켤 수 있어요.</p>' : ""}
      ${notif.rows.length ? notif.rows.map((r) => { const m = fr.names[r.actor_id] || {};
        return `<button type="button" class="pr-row" data-npost="${esc(r.post_id || "")}" style="text-align:left;width:100%;background:${r.read ? "transparent" : "var(--soft, #eff6ff)"};border:0;border-radius:10px;padding:8px">
          <span>${avatar(m, 30)} <b>${nameTag(m.nickname, r.actor_id)}</b>님이 ${r.kind === "like" ? "내 글을 좋아해요" : `댓글을 남겼어요 <span class="hint">${spText(r.body || "")}</span>`}</span>
          <span class="hint">${ago(r.created_at)}</span></button>`; }).join("")
        : notif.ok ? '<p class="hint" style="margin:0;text-align:center">아직 알림이 없어요.</p>' : ""}</div>`;
    d.querySelector('[data-nx="x"]').onclick = () => d.close();
    d.querySelectorAll("[data-npost]").forEach((b) => { b.onclick = async () => {
      const id = b.dataset.npost; if (!id) return;
      if (!findPost(id)) { const { data } = await db.from("posts").select(SEL).eq("id", id).maybeSingle(); if (data) clean([data]).forEach((p) => { extra[p.id] = p; }); }
      openPost(id); // 알림 창은 그대로 두고 위에 열어요 → 닫으면 알림으로 돌아와요
    }; });
    if (!d.open) d.showModal();
    const unread = notif.rows.filter((r) => !r.read).map((r) => r.id);
    if (unread.length) { await db.from("notifications").update({ read: true }).in("id", unread); notif.rows.forEach((r) => { r.read = true; }); notif.unread = 0; navDot(); const bb = $("comBell"); if (bb) bb.innerHTML = "알림"; }
  }
  window.addEventListener("ts:auth", () => { notif.none = false; loadNotifs(); });
  if (TS.auth && TS.auth.ready && me()) { notif.none = false; loadNotifs(); } // 위와 같은 이유
  setInterval(() => { if (document.visibilityState === "visible") loadNotifs(); }, 120000); // 2분마다 새 알림 확인

  // ---------- 친구 ----------
  async function loadFriends() {
    const uid = me();
    const { data, error } = await db.from("friendships").select("requester,addressee,status");
    if (error) return error;
    fr.accepted = data.filter((f) => f.status === "accepted").map((f) => (f.requester === uid ? f.addressee : f.requester));
    fr.incoming = data.filter((f) => f.status === "pending" && f.addressee === uid).map((f) => f.requester);
    fr.outgoing = data.filter((f) => f.status === "pending" && f.requester === uid).map((f) => f.addressee);
    const ids = [...new Set([...fr.accepted, ...fr.incoming, ...fr.outgoing])];
    if (ids.length) {
      const { data: ms } = await db.from("members").select("id,nickname,sport,avatar_url").in("id", ids);
      (ms || []).forEach((m) => { fr.names[m.id] = m; });
    }
    return null;
  }

  // ---------- 피드 (인스타그램처럼: 스토리 · 사진 넘기기 · 두 번 탭 좋아요 · 인기 · 저장 · 해시태그 · 프로필) ----------
  const SEL = "id,user_id,body,media,visibility,created_at,activity_id,members!posts_user_id_fkey(nickname,sport,avatar_url),activities(id,sport,title,distance_m,duration_s,avg_hr,route,started_at,source),post_likes(user_id),post_comments(count)";
  const SAVE_KEY = "training.savedPosts";
  const saved = new Set((() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "[]"); } catch (e) { return []; } })());
  const keepSaved = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify([...saved])); } catch (e) { /* 무시 */ } };
  let tag = null, hotP = "week", champs = null, hotFb = false; let reviewOk = false; // 심사용 계정: 이번에 들어와서 동의했는지 (커뮤니티에 다시 들어오면 다시 물어요)
  // 🔒 남의 운동 경로는 출발·도착 200m를 잘라서 보여줘요 (예전에 자르지 않고 저장된 기록도 집 위치가 안 보이게)
  const safeAct = (p) => { const a = p.activities; if (!a || a.source === "strava") return null; if (p.user_id === me() || !Array.isArray(a.route) || !TS.trimRoute) return a; const r = TS.trimRoute(a.route); return { ...a, route: r && r.length > 1 ? r : null }; };
  const clean = (rows) => (rows || []).map((p) => ({ ...p, activities: safeAct(p) }));
  const monday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };

  // ---------- 🔥 인기: 오늘·주간·월간·전체 좋아요 1등 + 1등 배지 ----------
  const HOT_P = [["day", "오늘"], ["week", "주간"], ["month", "월간"], ["all", "전체"]];
  function periodStart(k) { // 쿠폰과 같은 달력 기준 (한국 시간): 오늘 0시 · 이번 주 월요일 0시 · 이번 달 1일 0시
    if (k === "all") return "";
    const kst = new Date(Date.now() + 9 * 3600e3); // 한국 날짜·요일
    let y = kst.getUTCFullYear(), m = kst.getUTCMonth(), d = kst.getUTCDate();
    if (k === "week") d -= (kst.getUTCDay() + 6) % 7;
    if (k === "month") d = 1;
    return new Date(Date.UTC(y, m, d) - 9 * 3600e3).toISOString();
  }
  // 🏅 1등은 서버가 쿠폰과 똑같은 규칙으로 정해요 (자기 좋아요 · 가입 7일 안 된 계정 · 정지 회원 빼고)
  let srvChamps = null, srvAt = 0, srvP = null;
  function loadSrvChamps(list) { // 두 곳에서 같이 불러도 한 번만 물어봐요
    if (srvChamps && Date.now() - srvAt < 30000) return Promise.resolve(srvChamps);
    if (!srvP) srvP = readChamps(list).finally(() => { srvP = null; });
    return srvP;
  }
  async function readChamps(list) {
    try {
      const { data, error } = await db.rpc("zone_like_champs");
      if (error || !data) { srvChamps = null; return null; }
      srvChamps = data; srvAt = Date.now();
      const need = HOT_P.map(([k]) => data[k] && data[k].post).filter((id) => id && !findPost(id) && !(list || []).some((p) => String(p.id) === String(id)));
      if (need.length) { const { data: ps } = await db.from("posts").select(SEL).in("id", need); clean(ps || []).forEach((p) => { extra[p.id] = p; }); }
      return srvChamps;
    } catch (e) { srvChamps = null; return null; }
  }
  const nLikes = (p) => (p.post_likes || []).length;
  const champN = (k, p) => (srvChamps && srvChamps[k] && String(srvChamps[k].post) === String(p.id) && srvChamps[k].n != null ? srvChamps[k].n : nLikes(p)); // 1등 옆 ❤️는 서버가 센 개수 (자기 좋아요 · 새 계정 좋아요 뺀 것)
  function hotChamps(list) {
    const out = {};
    if (srvChamps) { HOT_P.forEach(([k]) => { const c = srvChamps[k]; out[k] = (c && (list.find((p) => String(p.id) === String(c.post)) || findPost(c.post))) || null; }); return out; }
    HOT_P.forEach(([k]) => { const s = periodStart(k); const best = list.filter((p) => p.created_at >= s && nLikes(p) > 0).sort((a, b) => nLikes(b) - nLikes(a) || a.created_at.localeCompare(b.created_at))[0]; out[k] = best || null; });
    return out;
  }
  // 🏅 지금 1등: 기간마다 좋아요가 가장 많은 글을 쓴 사람 (같으면 먼저 올린 글) — 피드에 안 보이는 글까지 모두 세요
  const CHAMP_ICON = { all: "crown", fol: "heart", mil: "run", month: "cup", week: "medal", day: "star" };
  const CHAMP_LABEL = { all: "전체 1등", fol: "팔로워 1등", mil: "마일리지왕", month: "월간 1등", week: "주간 1등", day: "오늘 1등" };
  let champOf = {};
  async function loadChamps() {
    const kingP = db.rpc("zone_mileage_king").then((r) => r.data, () => null); // 🏃 1등들과 한꺼번에
    const sc = await loadSrvChamps();
    if (sc) { // 서버 결과 그대로 (배지 1등 = 쿠폰 1등)
      const next = {}; const add = (uid, k) => { if (!uid) return; if (!next[uid]) next[uid] = { top: k, all: [] }; next[uid].all.push(k); };
      if (sc.all) add(sc.all.user, "all");
      if (sc.fol) add(sc.fol.user, "fol");
      { const king = await kingP; if (king && !banned.has(king)) add(king, "mil"); }
      ["month", "week", "day"].forEach((k) => { if (sc[k]) add(sc[k].user, k); });
      champOf = next; return;
    }
    try { // (서버 함수를 아직 안 만들었으면 예전처럼 앱에서 세요)
      const { data, error } = await db.from("posts").select("id,user_id,created_at,media,post_likes(count)").order("created_at", { ascending: false }).limit(3000);
      if (error) return;
      const list = (data || []).filter((p) => !isStoryPost(p) && !banned.has(p.user_id) && !hiddenP.has(String(p.id)))
        .map((p) => ({ u: p.user_id, t: p.created_at, n: (p.post_likes && p.post_likes[0] && p.post_likes[0].count) || 0 })).filter((p) => p.n > 0);
      const next = {};
      const add = (uid, k) => { if (!uid) return; if (!next[uid]) next[uid] = { top: k, all: [] }; next[uid].all.push(k); }; // top = 가장 먼저(가장 높은) 배지
      // 👑 전체 > 💗 팔로워 > 🏆 월간 > 🎖️ 주간 > ⭐ 오늘 (사람마다 가장 높은 것 하나만 보여요)
      { const s = periodStart("all"); const best = list.filter((p) => p.t >= s).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t))[0]; if (best) add(best.u, "all"); }
      try { // 💗 팔로워 1등: 팔로워가 가장 많은 사람 (운영자·정지 회원 빼고)
        const { data: fls } = await db.from("follows").select("followee").limit(20000);
        const cnt = {}; (fls || []).forEach((r) => { if (!banned.has(r.followee)) cnt[r.followee] = (cnt[r.followee] || 0) + 1; });
        const topFol = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
        if (topFol && topFol[1] > 0) add(topFol[0], "fol");
      } catch (e) { /* 무시 */ }
      try { // 🏃 마일리지왕: 이번 달 운동 거리 1등 (서버에서 계산 · 아이디만 받아요)
        const king = await kingP;
        if (king && !banned.has(king)) add(king, "mil");
      } catch (e) { /* 서버 함수 없으면 그냥 넘어가요 */ }
      ["month", "week", "day"].forEach((k) => {
        const s = periodStart(k);
        const best = list.filter((p) => p.t >= s).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t))[0];
        if (best) add(best.u, k);
      });
      champOf = next;
    } catch (e) { /* 무시 */ }
  }
  // 1등 배지 — 한 번이라도 1등이면 1단계, 그다음은 다시 0부터 세어서 다음 단계로 (1 → 3 → 10 → 30번)
  const WIN_STEPS = [1, 3, 10, 30], WIN_NAME = ["1단계", "2단계", "3단계", "4단계"];
  const WIN_ICON = { day: "fire", week: "bolt", month: "cup", all: "crown" };
  const winKey = () => "zone.likeWins." + (me() || "");
  function loadWins() { try { return JSON.parse(localStorage.getItem(winKey()) || "{}"); } catch (e) { return {}; } }
  function recordWins(ch) {
    if (!me() || !ch) return;
    const w = loadWins(), d = new Date(), today = TS.iso(d);
    const key = { day: today, week: TS.iso(monday()), month: today.slice(0, 7), all: today };
    let changed = false;
    HOT_P.forEach(([k]) => { const p = ch[k]; if (p && p.user_id === me()) { w[k] = w[k] || []; if (!w[k].includes(key[k])) { w[k].push(key[k]); changed = true; } } });
    if (changed) try { localStorage.setItem(winKey(), JSON.stringify(w)); } catch (e) { /* 무시 */ }
  }
  function winBadges() { // 내 좋아요 1등 배지 (글 옆에는 안 붙고, 인기·내 프로필에서만 보여요)
    const w = loadWins();
    return HOT_P.map(([k, l]) => {
      const n = (w[k] || []).length;
      let lv = 0; while (lv < WIN_STEPS.length && n >= WIN_STEPS[lv]) lv++;
      const prev = lv ? WIN_STEPS[lv - 1] : 0, next = WIN_STEPS[lv];
      const prog = next ? `${n - prev}/${next - prev}` : "최고 단계";
      return `<div class="wb${lv ? " got" : ""}" title="${l} 1등 ${n}번"><span class="wb-i">${TS.ICO[WIN_ICON[k]]}</span><b>${l} 1등</b><small>${lv ? WIN_NAME[lv - 1] : "아직"} · ${prog}</small></div>`;
    }).join("");
  }

  // 💡 커뮤니티가 느리게 뜰 때만(0.5초 이상) ZONE 꿀팁 — 꿀팁 목록은 app.js(TS.startTip)에 모아 뒀어요
  function comLoading(box) { if (box.querySelector(".ld")) return; box.innerHTML = TS.loadingHtml(); TS.startTip(box); }

  // 🧹 저장 공간 아끼기: 24시간이 지난 '내 스토리'의 사진·영상 파일을 저장소에서 지워요.
  //    (스토리는 원래 24시간만 보이는 거라 안전해요. 각자 앱을 열 때 자기 것만 정리해요. 일반 게시물은 안 건드려요.)
  let storyCleanDone = false;
  async function cleanupMyStories() {
    if (storyCleanDone) return; storyCleanDone = true;
    const uid = me(); if (!uid) return;
    const cutoff = new Date(Date.now() - 864e5).toISOString(); // 24시간 전
    try {
      const { data, error } = await db.from("posts").select("id,media,created_at").eq("user_id", uid).lt("created_at", cutoff).order("created_at").limit(300);
      if (error || !data) return;
      for (const p of data.filter(isStoryPost)) {
        if (Array.isArray(p.media) && p.media.length) { try { await db.storage.from(BUCKET).remove(p.media); } catch (e) { /* 파일 이미 없음 */ } }
        try { await db.from("posts").delete().eq("id", p.id); } catch (e) { /* 무시 */ }
      }
    } catch (e) { /* 서버 설정 전이면 무시 */ }
  }

  // ⚡ 이미 받아 둔 탭은 '불러오는 중' 없이 바로 보여 주고, 새 글은 뒤에서 확인해서 달라졌을 때만 바꿔요
  //    (글을 올리거나 지우거나 차단하면 render()가 그냥 불리니까 받아 둔 것을 모두 버리고 새로 받아요)
  let drawN = 0, kept = {}, swap = false, noticeUid = null; // swap = 탭만 바꾼 것 · noticeUid = 공지를 받아 둔 회원
  const keptKey = (sc) => [me(), sc, tag || "", hotP].join("|");
  const circle = () => [...new Set([me(), ...fr.accepted, ...fol.following])]; // 나 + 친구 + 내가 팔로우한 사람
  function keptTab() {
    const k = kept[keptKey(scope)];
    if (k) return { ...k, feed: k.feed.filter(notBlocked) };
    if (scope === "notice" && noticeUid === me()) return { feed: [] }; // 공지는 커뮤니티에 들어올 때 이미 받아 뒀어요
    const all = scope === "friends" && kept[keptKey("all")]; // 처음 들어올 때 받은 글 중에 팔로우한 사람 글
    if (all) { const c = new Set(circle()), f = all.feed.filter((p) => c.has(p.user_id) && notBlocked(p)); if (f.some((p) => !noticeP || String(p.id) !== String(noticeP.id))) return { feed: f }; } // 하나도 없으면 "없어요"라고 먼저 말하지 않고 새로 받아요
    return null;
  }
  async function render() {
    const box = $("comBody");
    if (!box) return;
    const A = TS.auth;
    if (!A || !A.ready) { comLoading(box); return; }
    if (!A.user) {
      box.innerHTML = `<div class="com-one"><div class="pg-hd"><h1>커뮤니티</h1></div><section class="hm-c hm-empty"><span class="hm-i">${IC_FRIEND}</span><h3>친구들의 운동을 같이 봐요</h3>
        <p>기록 공유 · 좋아요 · 댓글 · 번개 모임</p><button type="button" class="primary" id="comLogin">로그인 · 회원가입</button></section></div>`;
      $("comLogin").onclick = () => A.open("login");
      return;
    }
    if (A.memberError) {
      const offline = TS.isNetErr(A.memberError); // 인터넷이 끊긴 거면 그대로 알려요 (개발자용 오류 글은 보여 주지 않아요)
      box.innerHTML = `<div class="com-one"><div class="pg-hd"><h1>커뮤니티</h1></div><section class="hm-c hm-empty"><span class="hm-i">${TS.ICO.again}</span><h3>${offline ? "인터넷 연결이 끊어졌어요" : "커뮤니티를 불러오지 못했어요"}</h3>
        <p>${offline ? "연결을 확인하고 다시 접속해 주세요." : "잠시 뒤 다시 시도해 주세요."}</p>
        <button type="button" class="primary" id="comRetry">다시 접속</button></section></div>`;
      $("comRetry").onclick = async () => { await A.reloadMember(); render(); };
      return;
    }
    // 📜 커뮤니티 이용 규칙 동의 (처음 한 번 — 앱스토어 심사: 사용자 글이 있는 앱은 규칙 동의·신고·차단이 필요해요)
    const RK = "zone.comRules." + A.user.id;
    const mem = A.member || {}, isReview = /^ZONE\s*심사/.test(mem.nickname || "") && tagNo(A.user.id) === "1486"; // 🍎 심사용 계정(ZONE 심사#1486)은 들어올 때마다 동의를 보여 줘요
    let agreed = isReview ? reviewOk : !!(A.user.user_metadata && A.user.user_metadata.comRules); // 계정에 저장된 동의 — 한 번 동의하면 다시 묻지 않아요
    if (!agreed && !isReview) { try { agreed = !!localStorage.getItem(RK); } catch (e) { agreed = true; } if (agreed) { const t = new Date().toISOString(); A.user.user_metadata = Object.assign({}, A.user.user_metadata, { comRules: t }); db.auth.updateUser({ data: { comRules: t } }).catch(() => {}); } } // 먼저 화면용으로 기억해 둬요 (계정 저장이 끝나면 앱 전체를 다시 그리던 문제)
    if (!agreed) {
      const R = TS.ui.svg, rule = (ic, t, s) => `<li><span class="hm-i">${ic}</span><div><b>${t}</b><p>${s}</p></div></li>`;
      box.innerHTML = `<div class="com-one"><div class="pg-hd"><h1>커뮤니티</h1></div>
        <section class="hm-c com-rules"><h3>서로 지키는 이용 규칙</h3><ul>
          ${rule(ICON.heart, "서로 존중해요", "욕설·비하·혐오·괴롭힘·성적인 글과 사진은 올릴 수 없어요.")}
          ${rule(R('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>'), "개인정보를 지켜요", "다른 사람의 얼굴·연락처·집 위치를 허락 없이 올리지 마세요.")}
          ${rule(R('<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>'), "광고·도배는 안 돼요", "불법적인 내용도 올릴 수 없어요.")}
          ${rule(TS.ICO.flag, "불쾌한 글은 ⋯ 메뉴에서", "<b>신고</b>하거나 그 사람을 <b>차단</b>할 수 있어요. 신고된 글은 24시간 안에 확인해서 지우고, 규칙을 어긴 계정은 이용을 막아요.")}</ul>
        <label class="check"><input type="checkbox" id="rulesChk" /><span>위 규칙과 <a href="terms.html" target="_blank" rel="noopener">이용약관</a>에 동의해요</span></label>
        <button type="button" class="primary" id="rulesOk" disabled>동의하고 시작하기</button></section></div>`;
      $("rulesChk").onchange = (e) => { $("rulesOk").disabled = !e.target.checked; };
      $("rulesOk").onclick = () => { if (isReview) { reviewOk = true; render(); return; } const t = new Date().toISOString(); try { localStorage.setItem(RK, t); } catch (e) { /* 무시 */ } A.user.user_metadata = Object.assign({}, A.user.user_metadata, { comRules: t }); db.auth.updateUser({ data: { comRules: t } }).catch(() => {}); render(); };
      return;
    }
    const my = ++drawN, late = () => my !== drawN; // 탭을 빨리 바꾸면 먼저 부른 것이 나중에 와서 덮어쓰지 않게
    const sw = swap; swap = false; if (!sw) kept = {};
    const k = sw && !feed.length ? keptTab() : null; let shown = "";
    if (k) { feed = k.feed; if (scope === "hot") { champs = k.champs; hotFb = k.hotFb; } shown = paint(box); }
    else if (!feed.length) comLoading(box.querySelector(".com-stick") && box.querySelector(".ct-panel") || box); // 제목과 탭은 그대로 두고 아래만 불러오는 중으로
    cleanupMyStories(); // 🧹 내 24시간 지난 스토리 파일 정리 (화면은 안 기다려요)
    const base = Promise.all([loadBlocks(), loadHidden(), loadChamps()]); // 🚫 차단한 사람 · 신고로 숨겨진 글 · 🏅 지금 1등은 글을 부르는 동안 같이 (예전엔 하나씩 차례로 물어서 느렸어요)
    await Promise.all([loadFriends(), loadNotifs(), loadFollows([])]); // 한꺼번에 불러서 더 빨리 떠요
    let q = db.from("posts").select(SEL).order("created_at", { ascending: false }).limit(scope === "hot" ? 300 : 30);
    if (scope === "friends") q = q.in("user_id", circle());
    else if (scope === "saved") q = q.in("id", saved.size ? [...saved] : ["00000000-0000-0000-0000-000000000000"]);
    else q = q.neq("visibility", "private");
    // 🔥 인기: 오늘·주간·월간·전체 중 고른 기간에서 좋아요 많은 순 (아래에서 나눠요)
    if (tag) q = q.ilike("body", `%#${tag}%`);
    const [main] = await Promise.all([
      q,
      loadNotice(), // 📢 공지 글 하나 (피드 맨 위)
    ]);
    if (late()) return;
    if (main.error) { if (!shown) paint(box, main.error); return; } // 못 불러왔으면 보고 있던 글을 지우지 않아요
    let f = clean(main.data).filter((p) => !isStoryPost(p)); // 스토리는 피드에 안 나와요
    if (scope === "hot") { await loadSrvChamps(f); if (late()) return; champs = hotChamps(f); Object.values(champs).forEach((p) => { if (p) extra[p.id] = p; }); { const byL = (a, b) => (b.post_likes || []).length - (a.post_likes || []).length || b.created_at.localeCompare(a.created_at); const inP = f.filter((p) => p.created_at >= periodStart(hotP)); hotFb = !inP.length && f.length > 0; f = (hotFb ? f.slice(0, 30) : inP).sort(byL); const top = !hotFb && champs[hotP]; if (top) f = [top, ...f.filter((p) => String(p.id) !== String(top.id))]; } recordWins(champs); } // 👑 1등 글은 목록 맨 위에 (1등 카드와 목록 순서가 어긋나 보이지 않게)
    await Promise.all([base, loadFollows(f.map((p) => p.user_id)), scope === "hot" || scope === "notice" ? null : loadRec()]);
    if (late()) return;
    feed = f.filter(notBlocked);
    kept[keptKey(scope)] = { feed, champs, hotFb };
    const at = document.activeElement, np = $("ncPost");
    if (shown && ((at && box.contains(at) && /^(TEXTAREA|INPUT)$/.test(at.tagName)) || (np && np.disabled))) return; // 공지를 쓰거나 올리는 중이면 자판이 닫히지 않게 그대로 둬요
    paint(box, null, shown);
  }
  // ---------- 👋 추천 회원 (피드를 내리다 보면 나오는 카드 줄) ----------
  // 아직 팔로우하지 않은 회원을 '운동한 날이 많은 순'으로. 전체 공개로 올린 기록만 세요 (나만·친구 공개 기록은 서버가 주지 않아요)
  const REC_MAX = 10, REC_FILL = 6; // 활동한 회원은 10명까지, 모자라면 새 회원으로 6명까지만 채워요
  let rec = { uid: null, at: 0, list: [] };
  const recSkip = (id) => !id || id === me() || fol.following.has(id) || fr.accepted.includes(id) || blocked.has(id) || banned.has(id);
  const dayKey = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
  async function loadRec() {
    if (!me() || !fol.ok) { rec = { uid: null, at: 0, list: [] }; return; }
    if (rec.uid === me() && Date.now() - rec.at < 600e3) return; // 10분에 한 번만 새로 골라요
    try {
      const M = "id,nickname,sport,avatar_url,created_at";
      const pubActs = () => db.from("activities").select("user_id,started_at,source").eq("visibility", "public");
      const [ac, ps, ms] = await Promise.all([
        pubActs().neq("user_id", me()).order("started_at", { ascending: false }).limit(1000),
        db.from("posts").select("user_id").eq("visibility", "public").neq("user_id", me()).order("created_at", { ascending: false }).limit(500),
        db.from("members").select(M).neq("id", me()).order("created_at", { ascending: false }).limit(40),
      ]);
      const days = {}, posts = {}, who = {};
      const count = (rows) => (rows || []).forEach((a) => { if (a.source !== "strava" && a.started_at) (days[a.user_id] = days[a.user_id] || new Set()).add(dayKey(a.started_at)); });
      count(ac.data);
      (ps.data || []).forEach((p) => { posts[p.user_id] = (posts[p.user_id] || 0) + 1; });
      (ms.data || []).forEach((m) => { who[m.id] = m; });
      const nd = (id) => (days[id] ? days[id].size : 0);
      const act = [...new Set([...Object.keys(days), ...Object.keys(posts)])].filter((id) => !recSkip(id)).sort((a, b) => nd(b) - nd(a) || (posts[b] || 0) - (posts[a] || 0)).slice(0, REC_MAX);
      const ids = [...act, ...Object.keys(who).filter((id) => !act.includes(id) && !recSkip(id)).slice(0, Math.max(0, REC_FILL - act.length))];
      // 한 번에 1000줄까지만 받으니, 꽉 찼으면 고른 사람만 따로 세요 (적게 세지 않게)
      if ((ac.data || []).length >= 1000) await Promise.all(act.map(async (id) => { const { data } = await pubActs().eq("user_id", id).order("started_at", { ascending: false }).limit(1000); count(data); }));
      const miss = ids.filter((id) => !who[id]);
      if (miss.length) { const { data } = await db.from("members").select(M).in("id", miss); (data || []).forEach((m) => { who[m.id] = m; }); }
      rec = { uid: me(), at: Date.now(), list: ids.filter((id) => who[id]).map((id) => ({ id, m: who[id], days: nd(id), posts: posts[id] || 0 })) };
    } catch (e) { /* 못 불러오면 이 줄만 안 보여요 */ }
  }
  const recLine = (r) => (r.days ? `${r.days}일 운동을 완료했어요` : r.posts ? `글 ${r.posts}개를 올렸어요`
    : Date.now() - new Date(r.m.created_at || 0) < 30 * 864e5 ? "새로 온 회원이에요" : r.m.sport ? `${esc(r.m.sport)} 회원이에요` : "ZONE 회원이에요");
  const REC_HUE = ["#5b7fd0", "#7a6bbd", "#3f8fa6", "#a96f7f", "#5c8c78"]; // 사진 없는 회원의 동그라미 색 (사람마다 늘 같은 색)
  const recSport = (s) => (/철인/.test(s || "") ? "tri" : /수영/.test(s || "") ? "swim" : /자전거|사이클/.test(s || "") ? "bike" : /육상|러닝|달리기/.test(s || "") ? "run" : "");
  function recHtml() {
    const l = rec.uid === me() ? rec.list.filter((r) => !recSkip(r.id)) : [];
    if (!l.length) return "";
    return `<section class="rec" aria-label="추천 회원"><h2>추천 회원</h2><div class="rec-l">${l.map((r) => {
      const id = esc(r.id), sp = recSport(r.m.sport), S = sp && (sp === "tri" ? { ico: IC_TRI, col: "#a5b4fc" } : TS.ui.act(sp)), hue = REC_HUE[tagNo(r.id) % REC_HUE.length] || REC_HUE[0];
      return `<div class="rec-c"><button type="button" class="rec-p" data-prof="${id}">
        <span class="rec-a" style="--h:${hue}">${r.m.avatar_url ? `<img src="${esc(avUrl(r.m.avatar_url))}" alt="" loading="lazy" />` : IC_PERSON}${S ? `<i class="si" style="--z:${S.col}">${S.ico}</i>` : ""}</span>
        <b>${esc(r.m.nickname || "회원")}</b><small>${recLine(r)}</small></button>
        <button type="button" class="rec-f" data-follow="${id}" aria-label="${esc(r.m.nickname || "")} 팔로우">팔로우</button></div>`;
    }).join("")}</div></section>`;
  }
  // 이번 주 친구 랭킹: 운동 시간 기준 (종목이 달라도 공평하게) + 거리
  function rank(rows) {
    const by = {};
    rows.forEach((r) => {
      const a = r.activities;
      if (!a || a.source === "strava") return;
      const o = by[r.user_id] = by[r.user_id] || { id: r.user_id, m: r.members || {}, sec: 0, km: 0, n: 0 };
      o.sec += a.duration_s || 0; o.km += (a.distance_m || 0) / 1000; o.n++;
    });
    return Object.values(by).sort((a, b) => b.sec - a.sec).slice(0, 10);
  }
  // 화면 그리기 (데이터와 분리 — 미리보기·테스트에도 써요)
  function paint(box, err, shown) { // shown = 지금 보이는 화면. 똑같으면 다시 그리지 않아요 (사진이 깜빡이지 않게)
    const nIn = fr.incoming.length;
    // 시안: 팔로잉 / 인기 / 공지 3탭. 저장·전체 등 과거 값은 팔로잉으로 취급해요
    const tab = scope === "hot" ? "hot" : scope === "notice" ? "notice" : "follow";
    const list = noticeP ? feed.filter((p) => String(p.id) !== String(noticeP.id)) : feed; // 공지 글은 아래 목록에서 한 번만
    let panel;
    if (err && !list.length) panel = emptyBox(TS.ICO.again, "글을 불러오지 못했어요", "", '<button type="button" class="primary" data-cagain="1">다시 불러오기</button>'); // '팔로우한 사람이 없어요'처럼 잘못 알리지 않게
    else if (tab === "notice") panel = noticePanel();
    else if (tab === "hot") panel = list.length ? wall(list, (p, i) => gridCell(p, !hotFb && i < 3 && (p.post_likes || []).length ? i + 1 : 0)) : emptyCom("hot");
    else { const c = list.length ? list.map(card) : [emptyCom("follow")]; c.splice(2, 0, recHtml()); panel = noticeBanner() + c.join(""); } // 추천 회원은 글 두 개 다음에
    const html = `
      <div class="com-stick">
        <header class="pg-hd">
          <h1>커뮤니티</h1>
          <button type="button" class="pg-ic" id="comFriends" aria-label="친구 찾기${nIn ? ` (받은 요청 ${nIn})` : ""}">${IC_FRIEND}${nIn ? `<u>${nIn}</u>` : ""}</button>
          <button type="button" class="pg-ic" id="comBell" aria-label="알림${notif.unread ? " (새 알림)" : ""}">${IC_BELL}${notif.unread ? "<u></u>" : ""}</button>
          <button type="button" class="pg-ic" id="comWrite" aria-label="글 올리기">${IC_WRITE}</button>
        </header>
        <div class="seg" id="comTabs" role="group" aria-label="커뮤니티 나눠 보기">${[["follow", "팔로잉"], ["hot", "인기"], ["notice", "공지"]].map(([k, l]) => `<button type="button" data-ct="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("")}</div>
      </div>
      <div class="ct-panel">${panel}</div>`;
    if (shown && shown === html) return html;
    box.innerHTML = html;
    bindFeed(box);
    return html;
  }
  // 시안 헤더 아이콘 (친구 찾기 · 알림 · 올리기)
  const IC_FRIEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.3 20c.7-3.3 3-5 5.7-5 1 0 2 .2 2.8.7"/><circle cx="17" cy="16" r="3"/><path d="m21.5 20.5-1.9-1.9"/></svg>';
  const IC_BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
  const IC_WRITE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.200"/><path d="M12 7.800v8.400M7.800 12h8.400"/></svg>';
  const IC_PERSON = '<svg viewBox="0 0 100 100" fill="#fff" aria-hidden="true"><circle cx="50" cy="37" r="16"/><path d="M21 82c0-12 8-18 18-18h22c10 0 18 6 18 18-8 7-18 11-29 11s-21-4-29-11Z"/></svg>';
  const IC_TRI = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="6.800" r="3.600"/><circle cx="6.300" cy="16.400" r="3.600"/><circle cx="17.700" cy="16.400" r="3.600"/></svg>'; // 철인3종: 세 종목 = 점 세 개
  const IC_DOTS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
  const IC_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3.500M7.500 7.500L12 3l4.500 4.500M5 12v6.500A2.500 2.500 0 0 0 7.500 21h9a2.500 2.500 0 0 0 2.500-2.500V12"/></svg>';
  const IC_CROP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.500 2.500v13a2 2 0 0 0 2 2h13M2.500 6.500h13a2 2 0 0 1 2 2v13"/></svg>';
  const IC_HORN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4a1.500 1.500 0 0 0 1.500 1.500H8l8.500 4V4.500L8 8.500H5.500A1.500 1.500 0 0 0 4 10ZM8 15.500V20h2.500v-3.300M19.500 10a3 3 0 0 1 0 4"/></svg>';
  const emptyBox = (ic, h, s, btn) => `<section class="hm-c hm-empty"><span class="hm-i">${ic}</span><h3>${h}</h3>${s ? `<p>${s}</p>` : ""}${btn || ""}</section>`;
  function emptyCom(sc) {
    if (sc === "hot") return emptyBox(ICON.heart, "아직 인기 글이 없어요", "첫 글을 올려 보세요", '<button type="button" class="primary" data-cw="1">글 올리기</button>');
    const has = fr.accepted.length || fol.following.size;
    return emptyBox(IC_FRIEND, has ? "아직 새 글이 없어요" : "팔로우한 사람이 없어요", has ? "내 운동을 먼저 올려 보세요" : "친구를 찾으면 여기에 글이 모여요", has ? '<button type="button" class="primary" data-cw="1">글 올리기</button>' : '<button type="button" class="primary" data-cf="1">친구 찾기</button>');
  }
  // 📢 공지 탭 — 운영자만 글을 올릴 수 있고, 회원은 읽기만 해요
  const nc = { t: "", pics: [] }; // 쓰던 공지 (화면이 다시 그려져도 글과 사진이 남아 있게)
  function drawNcPics() {
    const w = $("ncPics"); if (!w) return;
    w.hidden = !nc.pics.length;
    w.innerHTML = nc.pics.map((x, i) => `<div><button type="button" class="ph-ed" data-nce="${i}" aria-label="${i + 1}번 사진 맞추기"><img src="${x.url}" alt="" />${IC_CROP}</button>${nc.pics.length > 1 ? `<b>${i + 1}</b>` : ""}<button type="button" data-ncx="${i}" aria-label="${i + 1}번 사진 빼기">${TS.ICO.x}</button></div>`).join("");
    w.querySelectorAll("[data-ncx]").forEach((b) => { b.onclick = () => { URL.revokeObjectURL(nc.pics.splice(+b.dataset.ncx, 1)[0].url); drawNcPics(); }; });
    w.querySelectorAll("[data-nce]").forEach((b) => { b.onclick = async () => { await TS.crop.edit(nc.pics, +b.dataset.nce); drawNcPics(); }; });
  }
  function bindNotice() {
    if (!$("ncPost")) return;
    $("ncPost").onclick = postNotice;
    $("ncText").oninput = (e) => { nc.t = e.target.value; };
    $("ncAdd").onclick = () => { if (nc.pics.length >= MAX_PHOTOS) toast(`사진은 ${MAX_PHOTOS}장까지 넣을 수 있어요`); else $("ncFile").click(); };
    $("ncFile").onchange = async (e) => {
      const all = [...e.target.files], ok = all.filter(isImg); e.target.value = "";
      if (ok.length < all.length) toast("사진만 넣을 수 있어요"); else if (nc.pics.length + ok.length > MAX_PHOTOS) toast(`사진은 ${MAX_PHOTOS}장까지라 ${MAX_PHOTOS}장만 넣었어요`);
      const add = ok.slice(0, MAX_PHOTOS - nc.pics.length).map((file) => ({ file })); if (!add.length) return;
      try { const all = nc.pics.concat(add); if (await TS.crop.edit(all, nc.pics.length)) nc.pics = all; } catch (x) { toast(x.userMsg ? x.message : "사진을 열지 못했어요"); }
      drawNcPics();
    };
    drawNcPics();
  }
  function noticePanel() {
    const owner = TS.isOwner && TS.isOwner(me());
    let h = "";
    if (owner) {
      h += `<div class="notice-compose">
        <div class="nc-hd">공지 작성 <span>운영자만 보여요</span></div>
        <textarea id="ncText" rows="3" maxlength="1000" placeholder="회원들에게 알릴 내용 (새로 올리면 이전 공지는 내려가요)">${esc(nc.t)}</textarea>
        <div class="nc-ph" id="ncPics" hidden></div><input type="file" id="ncFile" accept="image/*" multiple hidden />
        <div class="nc-go"><button type="button" class="nc-add" id="ncAdd">${TS.ICO.camera}사진 넣기</button><button type="button" class="primary" id="ncPost">공지 올리기</button></div>
      </div>`;
    }
    if (noticeP) h += `<div class="notice-full">${card(noticeP)}</div>`;
    else h += emptyBox(IC_HORN, "아직 공지가 없어요");
    return h;
  }
  // 운영자가 공지 칸에 쓴 글을 올리고 바로 '공지'로 띄워요
  async function postNotice() {
    if (!(TS.isOwner && TS.isOwner(me()))) return;
    const t = $("ncText"); if (!t) return;
    const text = t.value.trim();
    if (!text && !nc.pics.length) { toast("글이나 사진을 넣어 주세요"); return; }
    const btn = $("ncPost"); if (btn) { btn.disabled = true; btn.textContent = "올리는 중…"; }
    const paths = []; let pid = null;
    try {
      for (let i = 0; i < nc.pics.length; i++) {
        if (btn) btn.textContent = `사진 올리는 중… ${i + 1}/${nc.pics.length}`;
        paths.push(await uploadImage(nc.pics[i].blob, `posts/${me()}/${Date.now()}-${i}_r${nc.pics[i].r}.jpg`, 0, true));
      }
      if (btn) btn.textContent = "올리는 중…";
      const { data, error } = await db.from("posts").insert({ user_id: me(), body: text || null, media: paths, visibility: "public" }).select("id").maybeSingle();
      if (error) throw error;
      pid = data && data.id;
      if (pid) { const r = await db.rpc("zone_set_notice", { pid, on_flag: true }); if (r && r.error) throw r.error; }
      nc.pics.forEach((x) => URL.revokeObjectURL(x.url)); nc.t = ""; nc.pics = [];
      toast("공지를 올렸어요"); render();
    } catch (e) {
      try { if (pid) await db.from("posts").delete().eq("id", pid); if (paths.length) await db.storage.from(BUCKET).remove(paths); } catch (e2) { /* 무시 */ } // 공지로 못 띄웠으면 반쯤 올라간 글과 사진도 지워요
      if (btn) { btn.disabled = false; btn.textContent = "공지 올리기"; }
      toast((e && e.userMsg) ? e.message : /function|schema cache/i.test((e && e.message) || "") ? "지금은 공지를 올릴 수 없어요 (서버 설정을 확인해 주세요)." : "올리지 못했어요. 잠시 뒤 다시 시도해 주세요.");
    }
  }
  const applyN = () => !!(noticeP && TS.openApply && /멤버십/.test(noticeP.body || "")); // 💳 '멤버십'이 적힌 공지에는 신청하기 버튼이 붙어요
  function noticeBanner() {
    if (!noticeP) return "";
    const txt = String(noticeP.body || "").replace(/\s+/g, " ").replace(/^📢\s*/, "").replace(/^\[공지\]\s*/, "").trim();
    const snip = txt ? esc(txt.slice(0, 90)) + (txt.length > 90 ? "…" : "") : "사진 공지 · 눌러서 보기";
    const pic = Array.isArray(noticeP.media) && noticeP.media[0];
    return `<button type="button" class="hm-c nt" data-notice="1" aria-label="공지 보기">
      <span class="hm-i">${pic && !isVidPath(pic) ? `<img src="${esc(pubUrl(pic))}" alt="" loading="lazy" />` : IC_HORN}</span>
      <span class="dc-b"><b>공지</b><span>${snip}</span></span>${TS.openMeetSignup ? "<em>신청</em>" : TS.ICO.chev}</button>`;
  }
  // 숫자와 단위를 나눠서: "10.20km" → 10.2 + km
  const nu = (t) => { const m = /^([\d.,:]+)\s*([a-z/\d]*)$/i.exec(String(t)); return m ? `${/\.\d*0$/.test(m[1]) ? m[1].replace(/\.?0+$/, "") : m[1]}${m[2] ? `<i>${esc(m[2])}</i>` : ""}` : esc(t); };
  const actNums = (a) => `<div class="hm-n">${[[nu(dist(a)), "거리"], [fmtDur(a.duration_s), "시간"], [nu(speed(a)), a.sport === "bike" ? "평균 속도" : "페이스"], a.avg_hr ? [`${a.avg_hr}<i>bpm</i>`, "평균 심박"] : 0].filter(Boolean).slice(0, 4).map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join("")}</div>`;
  const actName = (a) => (a ? a.title || (SP[a.sport] ? SP[a.sport].name : "운동") : "");
  const IC_STACK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.500 2.500 7.500 12 12.500l9.500-5L12 2.500Z"/><path d="M4.700 11 2.500 12.200 12 17.200l9.500-5-2.200-1.200L12 14.900 4.700 11Z" opacity=".85"/><path d="M4.700 15.700 2.500 16.900l9.500 5 9.500-5-2.200-1.200L12 19.600 4.700 15.700Z" opacity=".6"/></svg>';
  // 🧱 사진 모양대로 크기가 다른 두 줄 (Planfit 참고): 사진 → 글 두 줄 → 하트 · 댓글. 이름은 눌러서 여는 글에 있어요
  function gridCell(p, rank, pin) {
    const ph = Array.isArray(p.media) && p.media[0], a = p.activities, n = (p.post_likes || []).length;
    const nCmt = (p.post_comments && p.post_comments[0] && p.post_comments[0].count) || 0;
    const S = TS.ui.act(a ? a.sport : "_"), who = (p.members && p.members.nickname) || "", body = String(p.body || "").trim();
    const txt = ph || a ? body || actName(a) : "", many = ph && p.media.length > 1; // 글만 있는 칸은 칸 안에 글이 있으니 아래에 또 적지 않아요
    const tags = `${rank ? `<b class="rk">${rank}</b>` : ""}${pin ? '<b class="ex-pin">고정</b>' : ""}${many ? `<i class="multi">${IC_STACK}</i>` : ""}`;
    return `<button type="button" class="pc-cell" data-open="${esc(p.id)}" aria-label="${esc([rank ? `${rank}위` : "", who, (body || actName(a)).slice(0, 60), many ? `사진 ${p.media.length}장` : "", `좋아요 ${n}`, `댓글 ${nCmt}`].filter(Boolean).join(", "))}">
      <span class="ph${ph ? "" : " no"}" style="--z:${S.col};--r:${ph ? TS.crop.shapeOf(ph) : 1.25}">${ph ? (isVidPath(ph) ? `<video src="${esc(pubUrl(ph))}#t=0.1" muted playsinline preload="metadata"></video>` : `<img src="${esc(pubUrl(ph))}" alt="" loading="lazy" />${zMark(ph)}`) : a ? `<i class="si">${S.ico}</i>` : `<q>${esc(body.slice(0, 120))}</q>`}
        ${tags ? `<span class="tg">${tags}</span>` : ""}
        ${a ? `<span class="km"><b>${nu(dist(a))}</b>${fmtDur(a.duration_s)}</span>` : ""}</span>
      ${txt ? `<span class="tt">${esc(txt)}</span>` : ""}
      <span class="rc"><span>${ICON.heart}${n || ""}</span><span>${ICON.cmt}${nCmt || ""}</span></span>
    </button>`;
  }
  // 두 줄 가운데 짧은 쪽에 하나씩 놓아요 (칸 폭을 1로 본 어림 높이: 사진 + 글 줄 수)
  function wall(list, cell) {
    const col = [["", 0], ["", 0]];
    list.forEach((p, i) => {
      const ph = Array.isArray(p.media) && p.media[0], t = String(p.body || "").trim(), c = col[col[0][1] <= col[1][1] + 0.01 ? 0 : 1];
      c[0] += cell(p, i); c[1] += !ph && !p.activities ? 0.4 + 0.12 * Math.min(5, Math.ceil(t.length / 12)) : 1 / (ph ? TS.crop.shapeOf(ph) : 1.25) + (t.length > 13 || /\n/.test(t) ? 0.5 : 0.38);
    });
    return `<div class="pc-grid">${col.map((c) => `<div>${c[0]}</div>`).join("")}</div>`;
  }
  const toTop = () => { if (window.ZONE_SCROLL) window.ZONE_SCROLL.scrollTo(0); else window.scrollTo(0, 0); };
  function bindFeed(box) {
    if ($("comWrite")) $("comWrite").onclick = () => openComposer();
    // 시안 3탭: 팔로잉→friends, 인기→hot, 공지→notice
    box.querySelectorAll("[data-ct]").forEach((b) => { b.onclick = () => { const ct = b.dataset.ct; box.querySelectorAll("[data-ct]").forEach((x) => x.classList.toggle("on", x === b)); scope = ct === "hot" ? "hot" : ct === "notice" ? "notice" : "friends"; tag = null; try { localStorage.setItem(SCOPE_KEY, scope); } catch (e) { /* 무시 */ } feed = []; swap = true; toTop(); render(); }; });
    box.querySelectorAll("[data-cagain]").forEach((b) => { b.onclick = () => { b.disabled = true; render(); }; });
    if ($("comFriends")) $("comFriends").onclick = openFriends;
    if ($("comBell")) $("comBell").onclick = openNotifs;
    box.querySelectorAll("[data-cw]").forEach((b) => { b.onclick = () => openComposer(); });
    box.querySelectorAll("[data-cf]").forEach((b) => { b.onclick = openFriends; });
    bindNotice(); // 📢 운영자 공지 올리기
    bindPosts(box);
    box.querySelectorAll("[data-open]").forEach((b) => { b.onclick = () => openPost(b.dataset.open); });
    // 📢 공지 배너 → 모임 신청 패널 (공지 글 전체 + 다음 모임 + 신청 버튼). 설정 전이면 글만 열어요
    box.querySelectorAll("[data-notice]").forEach((b) => { b.onclick = (e) => { if (applyN()) { if (e.target.closest("em")) TS.openApply(); else box.querySelector('[data-ct="notice"]').click(); } else if (TS.openMeetSignup) TS.openMeetSignup(noticeP && noticeP.body || ""); else if (noticeP) openPost(noticeP.id); }; });
    if (deepPost) { // 공유 링크(?post=…)로 들어왔으면 그 글로 이동
      const el = box.querySelector(`[data-postid="${CSS.escape(deepPost)}"]`);
      if (el) { const art = el.closest("article"); art.scrollIntoView({ block: "center" }); art.style.boxShadow = "0 0 0 3px var(--accent)"; }
      else if (findPost(deepPost)) openPost(deepPost);
      else { // 최근 글 목록에 없는 예전 글이면 그 글만 따로 불러와서 열어요
        const id = deepPost;
        db.from("posts").select(SEL).eq("id", id).maybeSingle().then(({ data }) => {
          const p = data && clean([data])[0];
          if (p && notBlocked(p)) { extra[p.id] = p; openPost(id); } else toast("이 글은 지워졌거나 볼 수 없어요");
        }).catch(() => {});
      }
      deepPost = null;
    }
  }
  // 글 카드 안의 버튼들 (피드·글 상세·프로필에서 같이 써요)
  function bindPosts(root) {
    root.querySelectorAll("[data-apply]").forEach((b) => { b.onclick = () => TS.openApply(); });
    root.querySelectorAll("[data-like]").forEach((b) => { b.onclick = () => toggleLike(b.dataset.like); });
    root.querySelectorAll("[data-wholikes]").forEach((b) => { b.onclick = () => showLikers(b.dataset.wholikes); });
    root.querySelectorAll(".post-body").forEach((el) => { el.onclick = (e) => { if (e.target.closest("button, a")) return; el.classList.toggle("open"); }; }); // 긴 글은 2줄만 → 누르면 펼치기
    root.querySelectorAll("[data-cmt]").forEach((b) => { b.onclick = () => toggleComments(b.dataset.cmt); });
    root.querySelectorAll("[data-delpost]").forEach((b) => { b.onclick = () => deletePost(b.dataset.delpost); });
    root.querySelectorAll("[data-pin]").forEach((b) => { b.onclick = () => togglePin(b.dataset.pin); });
    root.querySelectorAll("[data-more]").forEach((b) => { b.onclick = () => openMore(b.dataset.more, b.dataset.uid); });
    root.querySelectorAll("[data-share]").forEach((b) => { b.onclick = () => openShare(findPost(b.dataset.share)); });
    root.querySelectorAll("[data-save]").forEach((b) => { b.onclick = () => toggleSave(b.dataset.save); });
    root.querySelectorAll("[data-tag]").forEach((b) => { b.onclick = (e) => { e.preventDefault(); closeOverlays(); tag = b.dataset.tag; if (scope === "saved") scope = "all"; render(); }; });
    root.querySelectorAll("[data-prof]").forEach((b) => { b.onclick = () => openProfile(b.dataset.prof); });
    root.querySelectorAll("[data-follow]").forEach((b) => { b.onclick = async () => { b.disabled = true; await toggleFollow(b.dataset.follow); const on = fol.following.has(b.dataset.follow); document.querySelectorAll(`[data-follow="${CSS.escape(b.dataset.follow)}"]`).forEach((x) => { x.textContent = on ? "팔로잉" : "팔로우"; if (x.classList.contains("rec-f")) x.removeAttribute("aria-label"); x.classList.toggle("on", on); x.disabled = false; }); }; });
    root.querySelectorAll(".car").forEach((c) => { // 사진 넘기기 점 표시
      const dots = c.parentElement.querySelectorAll(".car-dots i, .pf-dots i");
      const cnt = c.parentElement.querySelector(".car-n"), total = c.children.length;
      c.onscroll = () => { const k = Math.round(c.scrollLeft / Math.max(1, c.clientWidth)); dots.forEach((d, i) => d.classList.toggle("on", i === k)); if (cnt) cnt.textContent = `${k + 1}/${total}`; };
    });
    root.querySelectorAll("[data-dbl]").forEach((el) => { // 사진을 두 번 탭하면 좋아요 ❤️
      let last = 0;
      el.addEventListener("click", (e) => {
        const now = Date.now();
        if (now - last < 320) {
          e.preventDefault();
          const p = findPost(el.dataset.dbl);
          if (p && !(p.post_likes || []).some((l) => l.user_id === me())) toggleLike(el.dataset.dbl);
          // (큰 하트 팝업 제거 — 사용자 요청) 좋아요만 조용히 토글
        }
        last = now;
      });
    });
  }
  const extra = {}; // 프로필·스토리에서 불러온 글 (피드에 없는 글)
  const findPost = (id) => feed.find((x) => String(x.id) === String(id)) || extra[id];
  function closeOverlays() { ["postView", "profDlg"].forEach((k) => { const d = $(k); if (d && d.open) d.close(); }); }
  function toggleSave(id) {
    if (saved.has(id)) saved.delete(id); else saved.add(id);
    keepSaved();
    document.querySelectorAll(`[data-save="${CSS.escape(id)}"]`).forEach((b) => { b.classList.toggle("on", saved.has(id)); });
    toast(saved.has(id) ? "저장했어요 — 저장 탭에서 다시 볼 수 있어요" : "저장을 취소했어요");
  }
  // 글 하나 크게 보기
  function openPost(id) {
    const p = findPost(id);
    if (!p) return;
    let d = $("postView");
    if (!d) { d = document.createElement("dialog"); d.id = "postView"; d.className = "sheet-dlg"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d) d.close(); }; }
    d.innerHTML = `<div style="padding:12px;max-height:90vh;overflow:auto"><div class="spread" style="margin-bottom:6px"><b>게시물</b><button type="button" class="link" style="font-size:20px" id="pvX">✕</button></div>${card(p)}</div>`;
    $("pvX").onclick = () => d.close();
    if (d.open && window.ZONE_TOP && window.ZONE_TOP() !== d) d.close(); // 다른 창 밑에 깔려 있으면 맨 위로
    if (!d.open) d.showModal();
    bindPosts(d);
  }
  // 👤 프로필: 글 수 · 친구 수 · 이번 달 운동 · 글 모아보기(3칸 격자)
  let profN = 0; // 프로필을 연달아 열면 먼저 부른 것이 늦게 와서 덮어쓰지 않게
  let profView = "posts"; // posts: 게시물 격자 · photos: 사진만 모아보기
  async function openProfile(uid, view) {
    if (view) profView = view;
    let d = $("profDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "profDlg"; d.className = "sheet-dlg"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d) d.close(); }; }
    d.innerHTML = '<div style="padding:18px">' + TS.loadingHtml() + '</div>'; TS.startTip(d);
    if (d.open && window.ZONE_TOP && window.ZONE_TOP() !== d) d.close();
    if (!d.open) d.showModal();
    const isMe = uid === me(), my = ++profN;
    let q = db.from("posts").select(SEL).eq("user_id", uid).order("created_at", { ascending: false }).limit(60);
    if (!isMe && !fr.accepted.includes(uid)) q = q.eq("visibility", "public");
    const [{ data: mm, error: e1 }, { data: ps, error: e2 }] = await Promise.all([db.from("members").select("id,nickname,sport,avatar_url").eq("id", uid).maybeSingle(), q]);
    if (my !== profN) return;
    if (e1 || e2) { // 못 불러왔는데 '이름 없음 · 게시물 0'처럼 보이지 않게
      d.innerHTML = `<div style="padding:16px"><div class="spread"><b style="font-size:17px">프로필</b><button type="button" class="link" data-pf="x" style="font-size:20px" aria-label="닫기">✕</button></div>${emptyBox(TS.ICO.again, "불러오지 못했어요", "", '<button type="button" class="primary" data-pf="again">다시 불러오기</button>')}</div>`;
      d.querySelector('[data-pf="x"]').onclick = () => d.close(); d.querySelector('[data-pf="again"]').onclick = () => openProfile(uid);
      return;
    }
    const m = mm || fr.names[uid] || {};
    const pinR = await loadPins(uid), pinIds = Array.isArray(pinR) ? pinR : [];
    const posts = clean(ps).sort((a, b) => (pinIds.includes(String(b.id)) ? 1 : 0) - (pinIds.includes(String(a.id)) ? 1 : 0)
      || pinIds.indexOf(String(a.id)) - pinIds.indexOf(String(b.id)));
    const photos = [];
    posts.forEach((p) => (Array.isArray(p.media) ? p.media : []).forEach((ph) => photos.push({ ph, id: p.id })));
    posts.forEach((p) => { extra[p.id] = p; });
    const mon = new Date(); mon.setDate(1); mon.setHours(0, 0, 0, 0);
    const monthActs = posts.filter((p) => p.activities && new Date(p.activities.started_at || p.created_at) >= mon).map((p) => p.activities);
    const km = monthActs.reduce((a, x) => a + (x.distance_m || 0) / 1000, 0), sec = monthActs.reduce((a, x) => a + (x.duration_s || 0), 0);
    const likes = posts.reduce((a, p) => a + (p.post_likes || []).length, 0);
    const actPosts = posts.filter((p) => p.activities); // 운동 기록이 있는 글
    const workDays = new Set(actPosts.map((p) => String(p.activities.started_at || p.created_at).slice(0, 10))).size; // 운동한 날 수
    const totalKm = actPosts.reduce((a, x) => a + (x.activities.distance_m || 0) / 1000, 0);
    const st = isMe ? "me" : fr.accepted.includes(uid) ? "friend" : fr.outgoing.includes(uid) ? "sent" : fr.incoming.includes(uid) ? "got" : "none";
    await loadFollows([uid]);
    let nFing = 0;
    if (fol.ok) { const { count } = await db.from("follows").select("followee", { count: "exact", head: true }).eq("follower", uid); nFing = count || 0; }
    if (my !== profN) return;
    const nFol = fol.count[uid] || 0, nextB = [10, 100, 1000].find((k) => nFol < k);
    const isF = fol.following.has(uid);
    d.innerHTML = `<div style="padding:16px;max-height:90vh;overflow:auto;display:grid;gap:12px">
      <div class="pf-id">${avatar(m, 64)}<div style="min-width:0"><b class="nm-row" style="font-size:17px">${nameTag(m.nickname, uid)}${badge(uid)}</b><p>${[m.sport ? esc(m.sport) : "", fol.ok ? `팔로워 ${nFol} · 팔로잉 ${nFing}` : ""].filter(Boolean).join(" · ")}</p></div><button type="button" class="link" style="font-size:20px" data-pf="x" aria-label="닫기">✕</button></div>
      ${st === "me" ? "" : `<div class="pf-bt"><button type="button" class="${isF ? "" : "primary"}" data-pf="follow">${isF ? "팔로잉" : "팔로우"}</button>
        ${st === "friend" ? '<button type="button" disabled>친구</button>' : st === "sent" ? '<button type="button" disabled>친구 요청 보냄</button>' : st === "got" ? '<button type="button" class="primary" data-pf="acc">친구 요청 수락</button>' : '<button type="button" data-pf="ask">친구 요청</button>'}</div>`}
      ${champOf[uid] ? `<p class="hint" style="margin:0">지금 <b>${champOf[uid].all.map((k) => CHAMP_LABEL[k]).join(" · ")}</b> — 다른 사람이 좋아요를 더 받으면 배지가 옮겨 가요.</p>` : ""}
      ${isMe ? `<details class="wbox"><summary><b>내 좋아요 1등 배지</b></summary><div class="wb-grid">${winBadges()}</div></details>` : ""}
      <div class="seg" style="margin:0"><button type="button" data-pv="posts" class="${profView === "posts" ? "on" : ""}">게시물 ${posts.length}</button><button type="button" data-pv="photos" class="${profView === "photos" ? "on" : ""}">사진 ${photos.length}</button></div>
      ${isMe && posts.length ? `<p class="hint" style="margin:0">글을 누르고 ⋯ 에서 <b>고정</b>(최대 ${MAX_PINS}개)하거나 <b>지울</b> 수 있어요.</p>` : ""}
      ${profView === "photos"
        ? (photos.length ? `<div class="ex-grid">${photos.map((x) => `<button type="button" class="ex-cell" data-open="${esc(x.id)}" aria-label="글 보기">${isVidPath(x.ph) ? `<video src="${esc(pubUrl(x.ph))}#t=0.1" muted playsinline preload="metadata"></video><span class="vid-ic">${TS.ICO.play}</span>` : `<img src="${esc(pubUrl(x.ph))}" alt="" loading="lazy" />`}${pins.has(String(x.id)) ? '<i class="ex-pin">고정</i>' : ""}</button>`).join("")}</div>`
          : `<p class="hint" style="text-align:center">${isMe ? "아직 올린 사진이 없어요." : "볼 수 있는 사진이 없어요."}</p>`)
        : (posts.length ? wall(posts, (p) => gridCell(p, 0, pins.has(String(p.id))))
          : `<p class="hint" style="text-align:center">${isMe ? "아직 올린 글이 없어요." : "볼 수 있는 글이 없어요 (친구가 되면 친구 공개 글도 보여요)."}</p>`)}</div>`;
    d.querySelector('[data-pf="x"]').onclick = () => d.close();
    d.querySelectorAll("[data-pv]").forEach((b) => { b.onclick = () => openProfile(uid, b.dataset.pv); });
    d.querySelectorAll("[data-open]").forEach((b) => { b.onclick = () => openPost(b.dataset.open); });
    const fb = d.querySelector('[data-pf="follow"]'); if (fb) fb.onclick = async () => { fb.disabled = true; await toggleFollow(uid); openProfile(uid); };
    const act = d.querySelector('[data-pf="ask"],[data-pf="acc"]');
    if (act) act.onclick = async () => {
      act.disabled = true;
      const { error } = act.dataset.pf === "ask" ? await db.from("friendships").insert({ requester: me(), addressee: uid, status: "pending" })
        : await db.from("friendships").update({ status: "accepted" }).eq("requester", uid).eq("addressee", me());
      if (error) { toast("저장하지 못했어요. 잠시 뒤 다시 시도해 주세요"); act.disabled = false; return; }
      await loadFriends(); openProfile(uid);
    };
  }
  // ---------- 📤 공유: 카톡·인스타·페이스북·X·밴드·라인·링크 복사·이미지 저장 ----------
  let deepPost = (() => { try { return new URLSearchParams(location.search).get("post"); } catch (e) { return null; } })();
  const appUrl = () => location.origin + location.pathname;
  const postUrl = (p) => `${appUrl()}?post=${encodeURIComponent(p.id)}`;
  function shareText(p) {
    const a = p.activities, m = p.members || {};
    const head = a ? `${SP[a.sport] ? SP[a.sport].icon + " " + SP[a.sport].name : "운동"} ${dist(a)} · ${speed(a)} · ${fmtDur(a.duration_s)}` : "";
    return [`${m.nickname || "ZONE"}님의 운동${head ? " — " + head : ""}`, p.body ? p.body.slice(0, 120) : "", "ZONE에서 같이 훈련해요 💪"].filter(Boolean).join("\n");
  }
  const loadImg = (src) => new Promise((ok) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  // 인스타그램용 4:5 이미지 카드 (사진 또는 경로 + 기록)
  async function makeCard(p) {
    const W = 1080, H = 1350, cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const c = cv.getContext("2d"), a = p.activities, m = p.members || {};
    const photos = Array.isArray(p.media) ? p.media : [];
    const img = photos.length && !isVidPath(photos[0]) ? await loadImg(await mediaUrl(photos[0])) : null; // 동영상이면 카드에 그림 없이
    if (img) { // 사진을 꽉 차게
      const s = Math.max(W / img.width, H / img.height);
      c.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
    } else {
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#0f172a"); g.addColorStop(1, "#1d4ed8");
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (a && a.route && a.route.length > 1) { // 지도 없이 경로 선만 그리기
        const la = a.route.map((r) => r[0]), lo = a.route.map((r) => r[1]);
        let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity; // 하나씩 비교: 아주 긴 기록도 오류 없이
        for (let i = 0; i < la.length; i++) { if (la[i] < y0) y0 = la[i]; if (la[i] > y1) y1 = la[i]; if (lo[i] < x0) x0 = lo[i]; if (lo[i] > x1) x1 = lo[i]; }
        const kx = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
        const bw = (x1 - x0) * kx || 1e-6, bh = y1 - y0 || 1e-6, box = 760, s = Math.min(box / bw, box / bh);
        const ox = (W - bw * s) / 2, oy = 200 + (box - bh * s) / 2;
        c.strokeStyle = "#ff3b5c"; c.lineWidth = 12; c.lineJoin = c.lineCap = "round"; c.shadowColor = "rgba(255,59,92,.6)"; c.shadowBlur = 24;
        c.beginPath();
        a.route.forEach((r, i) => { const x = ox + (r[1] - x0) * kx * s, y = oy + (y1 - r[0]) * s; i ? c.lineTo(x, y) : c.moveTo(x, y); });
        c.stroke(); c.shadowBlur = 0;
      }
    }
    const g2 = c.createLinearGradient(0, H * 0.5, 0, H); g2.addColorStop(0, "rgba(0,0,0,0)"); g2.addColorStop(1, "rgba(0,0,0,.78)");
    c.fillStyle = g2; c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(0, 0, W, 130);
    const F = "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";
    c.fillStyle = "#fff"; c.font = `900 56px ${F}`; c.fillText("ZONE", 56, 86);
    c.font = `600 34px ${F}`; c.textAlign = "right";
    c.fillText(`${m.nickname || ""} · ${new Date((a && a.started_at) || p.created_at).toLocaleDateString("ko-KR")}`, W - 56, 82);
    c.textAlign = "left";
    let y = H - 70;
    if (a) {
      const stats = [["거리", dist(a)], [a.sport === "bike" || a.sport === "tri" ? "속도" : "페이스", speed(a)], ["시간", fmtDur(a.duration_s)]];
      if (a.avg_hr) stats.push(["심박", String(a.avg_hr)]);
      const cw = (W - 112) / stats.length;
      stats.forEach(([k, v], i) => {
        c.font = `600 30px ${F}`; c.fillStyle = "rgba(255,255,255,.75)"; c.fillText(k, 56 + i * cw, y - 76);
        c.font = `800 ${stats.length > 3 ? 52 : 60}px ${F}`; c.fillStyle = "#fff"; c.fillText(v, 56 + i * cw, y - 10);
      });
      y -= 150;
      const t = (a.title || (SP[a.sport] ? SP[a.sport].name : "")).slice(0, 22);
      c.font = `800 64px ${F}`; c.fillText(`${t}`, 56, y);
      y -= 90;
    }
    if (p.body) {
      c.font = `500 38px ${F}`; c.fillStyle = "rgba(255,255,255,.92)";
      const line = p.body.replace(/\s+/g, " ").slice(0, 40) + (p.body.length > 40 ? "…" : "");
      roundRect(c, 44, y - 52, Math.min(W - 88, c.measureText(line).width + 40), 70, 18); c.fillStyle = "rgba(0,0,0,.35)"; c.fill();
      c.fillStyle = "#fff"; c.fillText(line, 64, y - 4);
    }
    return new Promise((ok) => { try { cv.toBlob((b) => ok(b), "image/jpeg", 0.92); } catch (e) { ok(null); } });
  }
  const toast = (msg) => TS.toast(msg, 2800);
  const copy = (text) => TS.copy(text);
  async function openShare(p) {
    if (!p) return;
    let d = $("shareDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "shareDlg"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d) d.close(); }; }
    const url = postUrl(p), text = shareText(p);
    d.innerHTML = `<div style="padding:18px;display:grid;gap:12px;max-height:88vh;overflow:auto">
      <div class="spread"><b style="font-size:17px">공유하기</b><button type="button" class="link" data-s="x" style="font-size:20px">✕</button></div>
      <div id="shPrev" style="aspect-ratio:4/5;border-radius:14px;background:#0f172a;display:grid;place-items:center;color:#94a3b8;overflow:hidden">이미지 만드는 중…</div>
      <button type="button" class="primary" data-s="native" style="padding:13px;border-radius:12px">카톡 · 인스타 · 문자로 보내기</button>
      <div class="share-grid">
        <button type="button" data-s="kakao"><span style="background:#fee500;color:#191919">${TS.ICO.chat}</span>카카오톡</button>
        <button type="button" data-s="insta"><span style="background:linear-gradient(45deg,#f58529,#dd2a7b,#8134af)">${TS.ICO.camera}</span>인스타그램</button>
        <button type="button" data-s="fb"><span style="background:#1877f2">f</span>페이스북</button>
        <button type="button" data-s="tw"><span style="background:#000">𝕏</span>X</button>
        <button type="button" data-s="band"><span style="background:#2db400">B</span>밴드</button>
        <button type="button" data-s="line"><span style="background:#06c755">L</span>라인</button>
        <button type="button" data-s="copy"><span style="background:#64748b">${TS.ICO.link}</span>링크 복사</button>
        <button type="button" data-s="save"><span style="background:#334155">${TS.ICO.down}</span>이미지 저장</button>
      </div>
      <p class="hint" id="shHint" style="margin:0">${p.visibility === "public" ? "" : "이 글은 전체 공개가 아니라서, 링크를 받은 사람은 로그인·친구여야 볼 수 있어요. 이미지로 공유하면 누구나 볼 수 있어요."}</p>
    </div>`;
    d.querySelector('[data-s="x"]').onclick = () => d.close();
    if (!d.open) d.showModal();
    const blob = await makeCard(p);
    const file = blob ? new File([blob], `ZONE_${String(p.id).slice(0, 8)}.jpg`, { type: "image/jpeg" }) : null;
    const prev = d.querySelector("#shPrev");
    if (blob && prev) { prev.innerHTML = ""; const im = new Image(); im.src = URL.createObjectURL(blob); im.style.cssText = "width:100%;height:100%;object-fit:cover"; prev.appendChild(im); }
    else if (prev) prev.textContent = "이미지를 만들 수 없어요 (링크로 공유해 주세요)";
    const canFiles = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    const hint = (t) => { const h = d.querySelector("#shHint"); if (h) h.innerHTML = t; };
    const nativeShare = async (withFile) => {
      if (!navigator.share) return false;
      try { await navigator.share(withFile && canFiles ? { files: [file], text: `${text}\n${url}` } : { title: "ZONE", text, url }); return true; }
      catch (e) { return e && e.name === "AbortError"; } // 사용자가 취소한 건 실패 아님
    };
    const open = (u) => window.open(u, "_blank", "noopener,width=600,height=640");
    const enc = encodeURIComponent;
    d.querySelectorAll("[data-s]").forEach((b) => {
      const k = b.dataset.s;
      if (k === "x") return;
      b.onclick = async () => {
        if (k === "native") { if (!await nativeShare(true)) { await copy(`${text}\n${url}`); hint("이 기기는 바로 보내기를 지원하지 않아요. 글과 링크를 복사했어요 — 카톡·문자에 붙여넣기 하세요."); } }
        else if (k === "kakao") {
          if (await nativeShare(true)) hint("공유 목록에서 <b>카카오톡</b>을 고르세요.");
          else { await copy(`${text}\n${url}`); hint("글과 링크를 복사했어요. 카카오톡 채팅방에 <b>붙여넣기</b> 하세요. (이미지는 '이미지 저장' 후 보내기)"); }
        } else if (k === "insta") {
          if (canFiles && await nativeShare(true)) hint("공유 목록에서 <b>Instagram</b>(스토리·피드)을 고르세요.");
          else if (file) { await TS.savePhoto(file); await copy(text); hint("이미지를 저장했어요. 인스타그램 앱에서 <b>새 게시물·스토리 → 사진 선택</b>으로 올리세요. 글은 복사돼 있어요."); }
        } else if (k === "fb") open(`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`);
        else if (k === "tw") open(`https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`);
        else if (k === "band") open(`https://band.us/plugin/share?body=${enc(`${text}\n${url}`)}&route=${enc(appUrl())}`);
        else if (k === "line") open(`https://social-plugins.line.me/lineit/share?url=${enc(url)}&text=${enc(text)}`);
        else if (k === "copy") { toast(await copy(url) ? "링크를 복사했어요" : "복사하지 못했어요"); }
        else if (k === "save" && file) {
          if (TS.OS === "ios") hint("열린 창에서 <b>이미지 저장</b>을 누르면 앨범에 들어가요.");
          const r = await TS.savePhoto(file);
          if (r === "album" || r === "file") toast(r === "album" ? "앨범에 저장했어요" : "이미지를 저장했어요");
          else if (!r) toast("이미지를 저장하지 못했어요");
        }
      };
    });
  }

  // #해시태그는 눌러서 모아보기
  // 해시태그는 원래 글에서 먼저 찾아요 — 예전엔 따옴표(')가 &#39; 로 바뀐 뒤 '#39'를 태그로 잘못 읽어서 글이 깨졌어요
  const withTags = (s) => String(s == null ? "" : s).split(/(#[0-9A-Za-zㄱ-ㅎ가-힣_]{1,30})/g)
    .map((x, i) => (i % 2 ? `<a href="#" class="htag" data-tag="${esc(x.slice(1))}">${esc(x)}</a>` : esc(x))).join("");
  function card(p) {
    const m = p.members || {};
    const a = p.activities;
    const liked = (p.post_likes || []).some((l) => l.user_id === me());
    const nLikes = (p.post_likes || []).length;
    const nCmt = (p.post_comments && p.post_comments[0] && p.post_comments[0].count) || 0;
    const mine = p.user_id === me();
    const photos = Array.isArray(p.media) ? p.media : [];
    const id = esc(p.id), uid = esc(p.user_id);
    const showFollow = !mine && fol.ok && !fol.following.has(p.user_id) && !fr.accepted.includes(p.user_id);
    const S = TS.ui.act(a ? a.sport : "_");
    const isN = !!noticeP && String(noticeP.id) === String(p.id); // 📢 공지는 글과 사진만 (프로필 · 하트 줄 없음, ⋯ 는 운영자에게만)
    const dbl = isN ? "" : ` data-dbl="${id}"`;
    const more = `<button type="button" class="pc-m" data-more="${id}" data-uid="${uid}" aria-label="더보기">${IC_DOTS}</button>`;
    const text = p.body ? `<div class="pc-c">${withTags(p.body)}</div>` : "";
    return `<article class="pc${isN ? " pc-n" : ""}" data-postid="${id}">
      ${isN ? (TS.isOwner && TS.isOwner(me()) ? more : "") : `<header class="pc-h">
        <button type="button" class="pc-av" data-prof="${uid}" aria-label="${esc(m.nickname || "")} 프로필">${avatar(m, 40)}</button>
        <button type="button" class="pc-w" data-prof="${uid}"><b>${esc(m.nickname || "알 수 없음")}${mine ? "<i>나</i>" : ""}</b><span>${ago(p.created_at)}${p.visibility && p.visibility !== "public" ? ` · ${VIS[p.visibility] || ""}` : ""}</span></button>
        ${showFollow ? `<button type="button" class="pc-fo" data-follow="${uid}">팔로우</button>` : ""}
        ${more}
      </header>`}
      ${isN || !photos.length ? text : ""}
      ${photos.length ? `<div class="pc-ph"${dbl}><div class="car" style="--r:${TS.crop.shapeOf(photos[0])}">${photos.map((ph) => `<div class="slide">${mediaTag(ph)}${zMark(ph)}</div>`).join("")}</div>
        ${photos.length > 1 ? `<div class="pf-dots">${photos.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>` : ""}</div>` : ""}
      ${isN || !photos.length ? "" : text}
      ${a ? `<div class="pc-a" style="--z:${S.col}"${dbl}><div class="pc-t"><span class="si">${S.ico}</span><b>${esc(actName(a))}</b></div>${!photos.length && a.route && a.route.length > 1 && TS.routeSvg ? `<div class="pc-r">${TS.routeSvg(a.route, 300, 130)}</div>` : ""}${actNums(a)}</div>` : ""}
      ${isN ? (applyN() ? '<button type="button" class="primary pc-go" data-apply>신청하기</button>' : "") : `<footer class="pc-f">
        <button type="button" class="ic-svg${liked ? " on" : ""}" data-like="${id}" aria-label="좋아요">${liked ? ICON.heartOn : ICON.heart}<b class="n">${nLikes || ""}</b></button>
        <button type="button" data-cmt="${id}" aria-label="댓글">${ICON.cmt}<b class="n">${nCmt || ""}</b></button>
        <button type="button" data-share="${id}" aria-label="공유하기">${IC_SHARE}</button>
      </footer>
      <div class="post-cmts" id="cm-${id}" hidden></div>`}
    </article>`;
  }

  const liking = new Set();
  // 같은 글이 피드·스토리·인기에 따로 들어 있어도 좋아요가 모두 똑같이 보이게
  const allCopies = (id) => [...feed, ...[].concat(...Object.values(kept).map((k) => k.feed)), ...Object.values(extra)].filter((x) => x && String(x.id) === String(id));
  const setLikes = (id, arr) => { allCopies(id).forEach((x) => { x.post_likes = arr.slice(); }); };
  async function toggleLike(id) {
    const p = findPost(id);
    if (!p || liking.has(id)) return;
    liking.add(id);
    const before = (p.post_likes || []).slice();
    const liked = before.some((l) => l.user_id === me());
    setLikes(id, liked ? before.filter((l) => l.user_id !== me()) : [...before, { user_id: me() }]);
    paintLike(id, p); // 먼저 화면부터 바꾸고 (빠르게), 실패하면 되돌려요
    const { error } = liked
      ? await db.from("post_likes").delete().eq("post_id", id).eq("user_id", me())
      : await db.from("post_likes").insert({ post_id: id, user_id: me() });
    liking.delete(id);
    if (error && !/duplicate/i.test(error.message || "")) { setLikes(id, before); paintLike(id, p); toast("좋아요를 저장하지 못했어요"); }
  }
  function paintLike(id, p) {
    const on = (p.post_likes || []).some((l) => l.user_id === me()), n = (p.post_likes || []).length;
    document.querySelectorAll(`[data-like="${CSS.escape(String(id))}"]`).forEach((b) => {
      b.classList.toggle("on", on);
      if (b.classList.contains("ic-svg")) b.innerHTML = `${on ? ICON.heartOn : ICON.heart}<b class="n">${n || ""}</b>`; // 하트(채움) + 숫자
      
      const ic = b.querySelector("svg") || b; // 하트를 톡 튀게
      if (on) { ic.classList.remove("pop"); void ic.offsetWidth; ic.classList.add("pop"); }
    });
    document.querySelectorAll(`[data-likes="${CSS.escape(String(id))}"]`).forEach((el) => { el.innerHTML = n ? `좋아요 <b>${n}</b>개` : "가장 먼저 좋아요를 눌러 보세요"; });
  }

  // ❤️ 내 글에 누가 좋아요를 눌렀는지 보기 (글 주인만)
  // ❤️ 좋아요 누른 사람: 아래에서 올라오는 창 — 프로필 사진 · 이름 · 팔로우 · 친구 추가 (이름·사진을 누르면 프로필)
  async function showLikers(id) {
    const p = findPost(id);
    const ids = [...new Set(((p && p.post_likes) || []).map((l) => l.user_id))];
    if (!ids.length) { toast("아직 좋아요가 없어요."); return; }
    let d = $("likeDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "likeDlg"; d.className = "act-sheet like-sheet"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d) d.close(); }; }
    d.innerHTML = `<div class="cm-grab"></div><div class="as-head"><b>좋아요 ${ids.length}명</b></div><p class="hint as-note">불러오는 중…</p>`;
    if (!d.open) d.showModal();
    const { data, error } = await db.from("members").select("id,nickname,avatar_url").in("id", ids);
    if (error) { d.querySelector(".as-note").textContent = "지금은 목록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요."; return; }
    await loadFollows(ids).catch(() => {});
    const mm = {}; (data || []).forEach((m) => { mm[m.id] = m; });
    const order = ids.slice().sort((a, b) => (b === me()) - (a === me())); // 나를 맨 위에
    const btns = (u) => {
      if (u === me()) return '<span class="hint">나</span>';
      const isF = fol.following.has(u);
      const st = fr.accepted.includes(u) ? "friend" : fr.outgoing.includes(u) ? "sent" : fr.incoming.includes(u) ? "got" : "none";
      const f = fol.ok ? `<button type="button" class="lk-btn ${isF ? "" : "on"}" data-lk-fol="${esc(u)}">${isF ? "팔로잉" : "팔로우"}</button>` : "";
      const r = st === "friend" ? '<button type="button" class="lk-btn" disabled>✓ 친구</button>'
        : st === "sent" ? '<button type="button" class="lk-btn" disabled>요청 보냄</button>'
        : st === "got" ? `<button type="button" class="lk-btn on" data-lk-acc="${esc(u)}">친구 수락</button>`
        : `<button type="button" class="lk-btn" data-lk-ask="${esc(u)}">＋ 친구</button>`;
      return f + r;
    };
    const row = (u) => { const m = mm[u] || { nickname: "알 수 없음" };
      return `<div class="lk-row" data-u="${esc(u)}"><button type="button" class="lk-who" data-lk-prof="${esc(u)}">${avatar(m, 44)}<span class="lk-nm">${nameTag(m.nickname, u)}${badge(u)}</span></button><span class="lk-act">${btns(u)}</span></div>`; };
    const draw = () => {
      d.innerHTML = `<div class="cm-grab"></div><div class="as-head"><b>좋아요 ${ids.length}명</b></div><div class="lk-list">${order.map(row).join("")}</div>`;
      d.querySelectorAll("[data-lk-prof]").forEach((b) => { b.onclick = () => openProfile(b.dataset.lkProf); });
      d.querySelectorAll("[data-lk-fol]").forEach((b) => { b.onclick = async () => { b.disabled = true; await toggleFollow(b.dataset.lkFol); draw(); }; });
      d.querySelectorAll("[data-lk-ask]").forEach((b) => { b.onclick = async () => {
        if (TS.isBanned && TS.isBanned()) { toast("운영자가 이용을 정지해서 친구 요청을 보낼 수 없어요."); return; }
        b.disabled = true; const u = b.dataset.lkAsk;
        const { error: e1 } = await db.from("friendships").insert({ requester: me(), addressee: u, status: "pending" });
        if (e1 && !/duplicate/i.test(e1.message)) { toast("친구 요청을 보내지 못했어요"); b.disabled = false; return; }
        if (!fr.outgoing.includes(u)) fr.outgoing.push(u); toast("친구 요청을 보냈어요"); draw(); }; });
      d.querySelectorAll("[data-lk-acc]").forEach((b) => { b.onclick = async () => {
        b.disabled = true; const u = b.dataset.lkAcc;
        const { error: e2 } = await db.from("friendships").update({ status: "accepted" }).eq("requester", u).eq("addressee", me());
        if (e2) { toast("수락하지 못했어요"); b.disabled = false; return; }
        fr.incoming = fr.incoming.filter((x) => x !== u); if (!fr.accepted.includes(u)) fr.accepted.push(u); toast("이제 친구예요"); draw(); }; });
    };
    draw();
  }
  // 댓글 속 수영·자전거·달리기 이모지는 달력과 같은 아이콘으로 보여줘요 (저장은 이모지 그대로)
  const SPE = { swim: "🏊", bike: "🚴", run: "🏃" };
  // 😎 직접 그린 ZONE 이모티콘: 댓글에는 ":수영가자:"처럼 글자로 저장하고 그림으로 보여줘요 (글자를 바꾸면 예전 댓글이 글자로 보이니 그대로 두기)
  const ZEMO = {
    swim: ["수영가자", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.5 -1.5 67 67"><defs><radialGradient id="f" cx=".34" cy=".24" r=".9"><stop offset="0" stop-color="#ffef9e"/><stop offset=".5" stop-color="#ffcd45"/><stop offset="1" stop-color="#f29422"/></radialGradient><linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset=".4" stop-color="#ff6b8b"/><stop offset="1" stop-color="#7c3aed"/></linearGradient><linearGradient id="c" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dd9fb"/><stop offset="1" stop-color="#1f8fe6"/></linearGradient></defs><circle cx="32" cy="33" r="25" fill="url(#f)"/><path d="M7.2 30C6.5 14.5 17.5 4.5 32 4.5S57.5 14.5 56.8 30C49.5 25 41 22.8 32 22.8S14.5 25 7.2 30Z" fill="url(#c)"/><path d="M14.5 17.5c2.7-4.6 6.3-7.3 11-8.6" stroke="#fff" stroke-width="2.8" stroke-linecap="round" fill="none" opacity=".6"/><path d="M29 10.5h7.5L29.3 18H37" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 29.5l6-1.5v5.5l-5.8-.3zM57 29.5l-6-1.5v5.5l5.8-.3z" fill="#0b1b3f"/><path d="M28.5 29.5q3.5-2.2 7 0" stroke="#0b1b3f" stroke-width="3" fill="none"/><ellipse cx="21" cy="31" rx="10.4" ry="7.8" fill="#0b1b3f"/><ellipse cx="21" cy="31" rx="8.3" ry="5.8" fill="url(#s)"/><path d="M16 29.8c1-1.7 2.6-2.6 4.7-2.7" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/><ellipse cx="43" cy="31" rx="10.4" ry="7.8" fill="#0b1b3f"/><ellipse cx="43" cy="31" rx="8.3" ry="5.8" fill="url(#s)"/><path d="M38 29.8c1-1.7 2.6-2.6 4.7-2.7" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M21.5 42h21c.3 6-4 11-10.5 11s-10.8-5-10.5-11Z" fill="#0b1b3f"/><path d="M23 43.2h18c.1 1.2-.1 2.3-.4 3.2H23.4c-.3-.9-.5-2-.4-3.2Z" fill="#fff"/><path d="M1 50c4-3.2 8-3.2 12 0s7.5 3.2 11.5 0 8-3.2 12 0 7.5 3.2 11.5 0 10-3.4 15 0c-1.5 8.5-14 13-31 13S2.5 58.5 1 50Z" fill="url(#a)"/><path d="M4 50.3c3-1.8 6-1.6 9 .7 4 3 7.5 3 11.5 0s8-3 12 0 7.5 3 11.5 0c3.5-2.5 7.5-2.9 12-.7" fill="none" stroke="#e6fbff" stroke-width="2.2" stroke-linecap="round"/><path d="M4.5 42c-2.3 3-1.5 5 .3 5.2 2 .2 2.7-2.2-.3-5.2ZM59.5 39c-2.8 3.6-1.8 6.2.3 6.4 2.5.3 3.3-2.7-.3-6.4ZM54 44.5c-1.3 1.7-.8 2.9.2 3 1.1.1 1.5-1.3-.2-3Z" fill="#7dd9fb"/></svg>'],
    ride: ["라이딩", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.5 -1.5 67 67"><defs><radialGradient id="f" cx=".34" cy=".24" r=".9"><stop offset="0" stop-color="#ffef9e"/><stop offset=".5" stop-color="#ffcd45"/><stop offset="1" stop-color="#f29422"/></radialGradient><linearGradient id="v" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="#7c3aed"/><stop offset=".35" stop-color="#ff5d8f"/><stop offset=".65" stop-color="#ffb84d"/><stop offset="1" stop-color="#5eead4"/></linearGradient><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#c3d3f1"/></linearGradient></defs><path d="M2 40h9M0 47.5h13M5 55h10" stroke="#7dd9fb" stroke-width="3" stroke-linecap="round" opacity=".95"/><g transform="rotate(-7 36 36)"><circle cx="37.5" cy="38" r="22.5" fill="url(#f)"/><path d="M0 22C10 8 23 2.5 37 4c13.5 1.5 22.5 10.5 23.5 24.5-9-3-17.5-3.7-26-2.5-6 .9-10.5 3-14.5 7C14 29 8 25 0 22Z" fill="url(#w)"/><path d="M7 20.5C16 11 26 7.5 37.5 9" stroke="#3b82f6" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M22 20.5c5-3.7 10.5-5.2 17-4.7M44 11.5c4.5 1.7 7.8 4.8 9.7 9" stroke="#0b1b3f" stroke-width="3" stroke-linecap="round" fill="none" opacity=".85"/><path d="M20 32l-3.5 11" stroke="#0b1b3f" stroke-width="2.4" stroke-linecap="round"/><path d="M21 28.5c12-4.2 26.5-4.2 40.5-.500 1.3 8-2 13.8-9.5 14.3-5 .3-7.3-2.3-9.5-4.8-2.5 3-6.5 5.5-11.5 5-6.5-.7-10-6-10-14Z" fill="#0b1b3f"/><path d="M23.5 30.2c11.5-3.5 24-3.6 35.8-.600.5 6-2 9.9-7.5 10.2-4.3.2-6.3-2.2-9.3-5.9-3 4-6.5 6.5-11 6-5.2-.6-7.8-4.2-8-9.7Z" fill="url(#v)"/><path d="M27.5 32.5l7.5-1.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".95"/><path d="M27.5 46.5c7 2.3 14.5 1.8 22-1.5-.2 7-4.6 11.5-10.8 11.5-6 0-10.7-4-11.2-10Z" fill="#0b1b3f"/><path d="M29.5 48.2c6 1.4 12 1 18-1.1-.2 1.5-.6 2.7-1.2 3.8-5.2 1.5-10.5 1.7-15.7.4-.6-.9-.9-1.9-1.1-3.1Z" fill="#fff"/></g></svg>'],
    soul: ["영혼가출", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.5 -1.5 67 67"><defs><radialGradient id="f" cx=".34" cy=".24" r=".9"><stop offset="0" stop-color="#ffef9e"/><stop offset=".5" stop-color="#ffcd45"/><stop offset="1" stop-color="#f29422"/></radialGradient><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b7cf0" stop-opacity=".8"/><stop offset=".45" stop-color="#8fa8ff" stop-opacity=".12"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient><linearGradient id="g" x1=".3" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#c4ccff"/></linearGradient></defs><circle cx="24.5" cy="40.5" r="22" fill="url(#f)"/><circle cx="24.5" cy="40.5" r="22" fill="url(#t)"/><path d="M7.5 33.2c3-.6 5.7-2 7.8-4.3M39.5 33.2c-3-.6-5.7-2-7.8-4.3" stroke="#0b1b3f" stroke-width="2.7" stroke-linecap="round" fill="none"/><ellipse cx="14" cy="40" rx="5.4" ry="5.9" fill="#fff" stroke="#0b1b3f" stroke-width="2.5"/><ellipse cx="33" cy="40" rx="5.4" ry="5.9" fill="#fff" stroke="#0b1b3f" stroke-width="2.5"/><ellipse cx="23.5" cy="53" rx="5.6" ry="5.4" fill="#0b1b3f"/><path d="M22.5 54.5c8 3 20 2 24.3-7.5 1.6-3.5.6-6.6-1-9.6-2.7-5-6.3-8.7-6.3-16.4C39.5 10 45 2.5 52 2.5S63.5 10 63 20c-.4 7.7-3 11.7-4.5 16.8-1.6 5.5-.5 9-4 14C49 59 31 62 22.5 54.5Z" fill="url(#g)"/><path d="M40.5 25.5c-3.8-.2-5.7-2.7-5.7-6.3" stroke="#eef0ff" stroke-width="3.8" stroke-linecap="round" fill="none"/><path d="M44.5 16.8c.8-2 3.8-2 4.6 0M54 16.8c.8-2 3.8-2 4.6 0" fill="none" stroke="#0b1b3f" stroke-width="2.5" stroke-linecap="round"/><path d="M48 21.5h7c0 3-1.3 4.7-3.5 4.7S48 24.5 48 21.5Z" fill="#0b1b3f"/><ellipse cx="44.2" cy="21.7" rx="2.2" ry="1.5" fill="#ff9db5"/><ellipse cx="59" cy="21.7" rx="2.2" ry="1.5" fill="#ff9db5"/></svg>'],
  };
  document.head.insertAdjacentHTML("beforeend", `<style>${Object.keys(ZEMO).map((k) => `.ze-${k}{background-image:url("data:image/svg+xml,${encodeURIComponent(ZEMO[k][1])}")}`).join("")}</style>`);
  const zEm = (k) => `<span class="sp-em ze ze-${k}" role="img" aria-label="${ZEMO[k][0]}"></span>`;
  const ZRE = new RegExp(`:(${Object.values(ZEMO).map((x) => x[0]).join("|")}):`, "g");
  const spText = (t) => esc(t).replace(ZRE, (q, n) => zEm(Object.keys(ZEMO).find((k) => ZEMO[k][0] === n))).replace(/([🏊🚴🏃])[\u{1F3FB}-\u{1F3FF}]?(?:\u200D[\u2640\u2642\u27A1]\uFE0F?)*/gu, (q, e) => TS.ui.em(Object.keys(SPE).find((k) => SPE[k] === e)));
  const emoOnly = (t) => !String(t || "").replace(ZRE, "").replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D\s]/gu, ""); // 이모티콘만 있는 댓글은 조금 크게
  // 누르는 이모티콘 10개: 이모지 4 + 직접 그린 3 + 종목 3 (오른쪽 끝)
  const EMO = ["❤️", "🔥", "🎉", "🚀"];
  const PIC = { ...Object.fromEntries(Object.keys(ZEMO).map((k) => ["z-" + k, [`:${ZEMO[k][0]}:`, ZEMO[k][0], () => zEm(k)]])), ...Object.fromEntries(Object.entries({ swim: "수영", bike: "자전거", run: "달리기" }).map(([k, n]) => [k, [SPE[k], n, () => TS.ui.em(k)]])) };
  // 💬 댓글: 인스타그램처럼 아래에서 화면의 2/3 높이로 올라오는 창
  function commentSheet() {
    let d = $("cmSheet");
    if (!d) {
      d = document.createElement("dialog");
      d.id = "cmSheet"; d.className = "cm-sheet";
      d.innerHTML = `<div class="cm-grab" aria-hidden="true"></div><div class="cm-head"><b>댓글</b><button type="button" class="cm-x" aria-label="닫기">✕</button></div><div class="cm-list post-cmts"></div>`;
      document.body.appendChild(d);
      d.querySelector(".cm-x").onclick = () => d.close();
      d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); // 바깥(어두운 곳) 누르면 닫기
      let y0 = null; // 손잡이를 아래로 끌면 닫기
      const grab = d.querySelector(".cm-grab"), head = d.querySelector(".cm-head");
      [grab, head].forEach((el) => {
        el.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; }, { passive: true });
        el.addEventListener("touchend", (e) => { if (y0 != null && e.changedTouches[0].clientY - y0 > 60) d.close(); y0 = null; });
      });
    }
    return d;
  }
  const cmtRow = (c, canDel) => `<div class="cmt${emoOnly(c.body) ? " em" : ""}">${avatar(c.members, 26)}<div><b>${esc((c.members || {}).nickname || "?")}</b> <span class="cmt-b">${spText(c.body)}</span>
        <span class="hint">${ago(c.created_at)}</span>${canDel ? ` <button type="button" class="link" data-delc="${esc(c.id)}">삭제</button>` : ""}</div></div>`;
  const cmtErr = (e) => (/row-level security|policy/i.test(e.message || "") ? "댓글을 너무 빨리 많이 달았어요. 잠시 뒤 다시 달아 주세요." : "댓글을 올리지 못했어요. 인터넷 연결을 확인해 주세요");
  // ✍️ 댓글 쓰는 칸: 이모티콘을 누르면 글 사이에 그림으로 들어가고, '게시'를 눌러야 올라가요 (사용자 결정)
  //    그림은 <img data-t="저장할 글자">라서 지우기 버튼으로 글자처럼 지워져요
  const picSrc = (k) => `data:image/svg+xml,${encodeURIComponent(k.startsWith("z-") ? ZEMO[k.slice(2)][1] : (() => { const s = document.createElement("div"); s.innerHTML = PIC[k][2](); const v = s.querySelector("svg"); v.setAttribute("xmlns", "http://www.w3.org/2000/svg"); v.setAttribute("color", s.firstElementChild.style.color); return v.outerHTML; })())}`;
  function cmtBox(ed, send) {
    try { ed.contentEditable = "plaintext-only"; } catch (e) { ed.contentEditable = "true"; } // 예전 브라우저
    const read = (n) => [...n.childNodes].map((c) => (c.nodeType === 3 ? c.data : c.nodeName === "IMG" ? c.dataset.t || "" : c.nodeName === "BR" ? " " : ` ${read(c)}`)).join("");
    const text = () => read(ed).replace(/\s+/g, " ").trim();
    const mark = () => ed.classList.toggle("no", !ed.textContent && !ed.querySelector("img"));
    ed.addEventListener("input", mark);
    ed.addEventListener("beforeinput", (e) => { if (e.inputType === "insertParagraph" || e.inputType === "insertLineBreak") { e.preventDefault(); send(); } }); // 자판의 엔터 = 게시
    ed.addEventListener("paste", (e) => { e.preventDefault(); document.execCommand("insertText", false, ((e.clipboardData && e.clipboardData.getData("text/plain")) || "").replace(/\s+/g, " ")); });
    ed.addEventListener("drop", (e) => e.preventDefault());
    mark();
    return { text, add: (node) => { // 쓰고 있던 자리에, 자판이 닫혀 있으면 맨 뒤에
      const s = getSelection(), on = document.activeElement === ed && s.rangeCount && ed.contains(s.anchorNode), r = on ? s.getRangeAt(0) : document.createRange();
      if (on) r.deleteContents(); else { ed.querySelectorAll("br").forEach((x) => x.remove()); r.selectNodeContents(ed); r.collapse(false); }
      r.insertNode(node); r.setStartAfter(node); r.collapse(true);
      if (on) { s.removeAllRanges(); s.addRange(r); }
      mark(); ed.scrollTop = on ? ed.scrollTop : ed.scrollHeight;
    } };
  }
  async function toggleComments(id, keepOpen) {
    const sheet = commentSheet(), box = sheet.querySelector(".cm-list");
    if (!sheet.open) sheet.showModal();
    box.innerHTML = '<p class="hint">불러오는 중…</p>';
    const { data, error } = await db.from("post_comments").select("id,body,created_at,user_id,members!post_comments_user_id_fkey(nickname,avatar_url)").eq("post_id", id).order("created_at");
    if (error) { box.innerHTML = `<p class="hint">댓글을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요</p>`; return; }
    const owner = (findPost(id) || {}).user_id === me() || (TS.isOwner && TS.isOwner(me())); // 글 주인 또는 앱 운영자는 댓글을 지울 수 있어요
    const list = (data || []).filter(notBlocked);
    box.innerHTML = (list.length ? "" : '<p class="hint cmt-none" style="text-align:center;margin:18px 0">아직 댓글이 없어요. 첫 댓글을 남겨 보세요.</p>') + list.map((c) => cmtRow(c, c.user_id === me() || owner)).join("") +
      `<div class="cm-foot"><div class="emo-row">${EMO.map((x) => `<button type="button" data-emo="${x}">${x}</button>`).join("")}${Object.entries(PIC).map(([k, [, n, svg]]) => `<button type="button" data-spe="${k}" aria-label="${n}">${svg()}</button>`).join("")}</div><form class="cmt-form"><div class="cmt-in"><div class="cmt-ed no" role="textbox" aria-label="댓글" data-ph="댓글 달기…" enterkeyhint="send"></div></div><button type="submit" class="primary pill">게시</button></form></div>`;
    const form = box.querySelector("form");
    // 누르고 있는 동안 파란색 (톡 눌러도 잠깐은 보이게). 자판은 열지도 닫지도 않아요
    box.querySelectorAll(".emo-row button").forEach((b) => {
      let at = 0;
      const up = () => setTimeout(() => b.classList.remove("dn"), Math.max(0, 140 - (performance.now() - at)));
      b.onpointerdown = () => { at = performance.now(); b.classList.add("dn"); };
      b.onpointerup = b.onpointercancel = b.onpointerleave = up;
      b.onmousedown = (e) => e.preventDefault();
      b.oncontextmenu = (e) => e.preventDefault();
    });
    const ed = form.querySelector(".cmt-ed"), box2 = cmtBox(ed, () => { const b = form.querySelector("[type=submit]"); if (b) b.click(); }), MAXC = 470;
    form.querySelector(".cmt-in").onclick = (e) => { if (e.target !== ed) ed.focus(); };
    const put = (node, len) => { if (box2.text().length + len > MAXC) { toast("댓글이 너무 길어요"); return; } box2.add(node); };
    box.querySelectorAll("[data-emo]").forEach((b) => { b.onclick = () => put(document.createTextNode(b.dataset.emo), b.dataset.emo.length); });
    box.querySelectorAll("[data-spe]").forEach((b) => { b.onclick = () => {
      const k = b.dataset.spe, im = new Image(); im.src = picSrc(k); im.alt = PIC[k][1]; im.dataset.t = PIC[k][0]; im.draggable = false; if (k.startsWith("z-")) im.className = "z";
      put(im, PIC[k][0].length); }; });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const body = box2.text();
      if (!body) { ed.focus(); return; }
      if (body.length > MAXC) { toast("댓글이 너무 길어요"); return; }
      if (TS.isBanned && TS.isBanned()) { toast("운영자가 이용을 정지해서 댓글을 쓸 수 없어요."); return; }
      const bad = TS.badText && TS.badText(body); if (bad) { toast(bad); return; }
      if (form.dataset.busy) return; // 🛡️ '게시'를 여러 번 눌러도 한 번만 올려요
      form.dataset.busy = "1";
      const sendBtn = form.querySelector("button[type=submit]"); if (sendBtn) sendBtn.disabled = true;
      const { error: e2 } = await db.from("post_comments").insert({ post_id: id, user_id: me(), body });
      delete form.dataset.busy; if (sendBtn) sendBtn.disabled = false;
      if (e2) { toast(cmtErr(e2)); return; }
      bumpCount(id, 1);
      toggleComments(id, true);
    };
    box.onclick = async (e) => {
      const b = e.target.closest("[data-delc]"); if (!b) return;
      if (!await TS.ask("이 댓글을 지울까요?", "삭제")) return;
      const { error: e3 } = await db.from("post_comments").delete().eq("id", b.dataset.delc);
      if (e3) { toast("댓글을 지우지 못했어요"); return; }
      bumpCount(id, -1);
      toggleComments(id, true);
    };
  }
  function bumpCount(id, d) {
    document.querySelectorAll(`[data-cmt="${CSS.escape(String(id))}"] .n`).forEach((b) => { b.textContent = Math.max(0, +b.textContent + d) || ""; });
    const p = findPost(id);
    if (p && p.post_comments && p.post_comments[0]) p.post_comments[0].count = Math.max(0, (p.post_comments[0].count || 0) + d);
  }
  // 📌 고정 (인스타그램처럼 내 프로필 맨 위에, 최대 3개) — schema_pin.sql 실행 후 작동
  const MAX_PINS = 3;
  let pinOk = true;
  const pins = new Set();
  async function loadPins(uid) {
    if (!pinOk || !uid) return [];
    const { data, error } = await db.from("posts").select("id,pinned_at").eq("user_id", uid).not("pinned_at", "is", null).order("pinned_at", { ascending: false });
    if (error) { if (noTable(error)) pinOk = false; return error; }
    (data || []).forEach((r) => pins.add(String(r.id)));
    return (data || []).map((r) => String(r.id));
  }
  async function togglePin(id) {
    id = String(id);
    const mineNow = await loadPins(me());
    if (!pinOk || !Array.isArray(mineNow)) { toast("지금은 고정할 수 없어요. 잠시 뒤 다시 시도해 주세요."); return; }
    const on = mineNow.includes(id);
    if (!on && mineNow.length >= MAX_PINS) { toast(`고정은 ${MAX_PINS}개까지예요. 다른 글의 고정을 먼저 풀어 주세요`); return; }
    const { error } = await db.from("posts").update({ pinned_at: on ? null : new Date().toISOString() }).eq("id", id).eq("user_id", me());
    if (error) { toast("고정하지 못했어요. 잠시 뒤 다시 시도해 주세요"); return; }
    if (on) pins.delete(id); else pins.add(id);
    toast(on ? "고정을 풀었어요" : "내 프로필 맨 위에 고정했어요 (피드 순서는 그대로예요)");
    const pv = $("postView"); if (pv && pv.open) openPost(id);
    const pd = $("profDlg"); if (pd && pd.open) openProfile(me());
  }
  async function deletePost(id) {
    const p = findPost(id);
    if (!p || !await TS.ask("이 글을 지울까요? 사진·댓글·좋아요도 함께 지워져요.", "삭제")) return;
    closeOverlays();
    const { error } = await db.from("posts").delete().eq("id", id);
    if (error) { toast("글을 지우지 못했어요. 잠시 뒤 다시 시도해 주세요"); return; }
    if (Array.isArray(p.media) && p.media.length) await db.storage.from(BUCKET).remove(p.media);
    render(); window.dispatchEvent(new Event("ts:owner")); // 나 탭의 게시물 수도 다시
  }

  // ---------- 글쓰기 (사진 + 글 + 운동 기록 + 공개 범위) ----------
  let picked = [];
  async function openComposer() {
    clearPics();
    const MAXN = MAX_PHOTOS;
    $("postBody").innerHTML = `<div class="spread"><h2 style="margin:0">게시물 올리기</h2><button type="button" id="pcClose" class="wide-x" aria-label="닫기">✕</button></div>
      <textarea id="pcText" rows="4" maxlength="1000" placeholder="오늘 운동 어땠어요? #오운완 처럼 태그를 달면 같은 태그 글을 모아 볼 수 있어요"></textarea>
      <div class="tag-grid">${["#오운완", "#러닝", "#수영", "#자전거", "#철인3종", "#인터벌", "#롱런", "#대회", "#새벽운동"].map((t) => `<button type="button" class="chip" data-addtag="${t}">${t}</button>`).join("")}
        <button type="button" class="chip" id="pcToday" style="grid-column:1/-1">${TS.tic("clipboard")}오늘 훈련 불러오기</button></div>
      <div><div class="spread"><span class="eyebrow" style="margin:0">사진 최대 ${MAX_PHOTOS}장 또는 동영상 1개 (${VID_MAX_SEC}초까지)</span>
        </div>
        <button type="button" class="pc-cam" id="pcCamBtn" aria-label="사진 추가">${TS.ICO.camera}</button>
        <div class="chips" id="pcPickMenu" hidden style="margin-top:6px">
          <button type="button" class="pill" data-pick="pcCam">${TS.tic("camera")}카메라로 찍기</button>
          <button type="button" class="pill" data-pick="pcAlb">${TS.tic("image")}앨범에서 고르기</button>
          <button type="button" class="pill" data-pick="pcDoc">${TS.tic("folder")}파일에서 고르기</button></div>
        <input type="file" id="pcCam" accept="image/*" capture="environment" hidden />
        <input type="file" id="pcAlb" accept="image/*,video/*" multiple hidden />
        <input type="file" id="pcDoc" accept="image/*,.heic,.heif,video/*,.mp4,.mov" multiple hidden />
        <div class="media" id="pcPrev" style="margin-top:8px"></div></div>
      <label>공개 범위
        <select id="pcVis">${["public", "friends", "private"].map((v) => `<option value="${v}"${v === "public" ? " selected" : ""}>${VIS[v]}</option>`).join("")}</select></label>
      <p class="hint" style="margin:-6px 0 0">전체 공개로 올리면 모든 ZONE 사람들이 보고 응원할 수 있어요.</p>
      <p class="hint" style="margin:0">사진에 집 주소·다른 사람 얼굴이나 개인정보가 보이지 않는지 확인하고 올려 주세요.</p>
      <p class="warn" id="pcMsg" style="margin:0"></p>
      <div class="pc-go-bar"><button type="button" class="primary" id="pcGo">올리기</button></div>`;
    $("postDlg").showModal();
    $("pcClose").onclick = () => $("postDlg").close();
    $("postBody").querySelectorAll("[data-pick]").forEach((b) => { b.onclick = () => {
      if (picked.length >= MAXN || picked.some(vidIn)) { $("pcMsg").textContent = picked.some(vidIn) ? "동영상은 1개만 올릴 수 있어요." : `사진은 최대 ${MAX_PHOTOS}장까지 올릴 수 있어요.`; return; }
      $("pcPickMenu").hidden = true;
      $(b.dataset.pick).click();
    }; });
    $("pcCamBtn").onclick = () => { const m = $("pcPickMenu"); m.hidden = !m.hidden; };
    $("postBody").querySelectorAll("[data-addtag]").forEach((b) => { b.onclick = () => { const t = $("pcText"); if (!t.value.includes(b.dataset.addtag)) t.value = (t.value.trim() + " " + b.dataset.addtag).trim(); b.classList.add("on"); }; });
    $("pcToday").onclick = () => { // 오늘 달력의 훈련·일지로 문구 만들기
      const today = TS.iso(new Date()), ss = (TS.getSessions ? TS.getSessions() : []).filter((s) => s.date === today);
      const j = TS.journal && TS.journal.get(today);
      const lines = ss.map((s) => `${s.completed ? "✓" : "·"} ${s.title.replace(/^[^\wㄱ-힣]+/, "")}${s.duration_min ? ` (${s.duration_min}분)` : ""}`);
      if (j && j.condition) lines.push(`컨디션 ${["", "아주 나쁨", "별로", "보통", "좋음", "최고"][j.condition]}${j.rpe ? ` · 힘든 정도 ${j.rpe}/10` : ""}`);
      const t = $("pcText"); t.value = (t.value ? t.value + "\n" : "") + (lines.length ? lines.join("\n") + "\n#오운완" : "#오운완");
    };
    ["pcCam", "pcAlb", "pcDoc"].forEach((id) => { $(id).onchange = async (e) => {
      const files = [...e.target.files]; e.target.value = "";
      const vid = files.find(isVid);
      if (vid) { // 🎬 동영상은 1개만, 사진과 섞지 않아요
        if (vid.size > VID_MAX_MB * 1024 * 1024) { $("pcMsg").textContent = `동영상은 ${VID_MAX_MB}MB까지 올릴 수 있어요.`; return; }
        const sec = await vidLen(vid);
        if (sec > VID_MAX_SEC + 1) { $("pcMsg").textContent = `동영상은 ${VID_MAX_SEC}초까지 올릴 수 있어요. (지금 ${Math.round(sec)}초)`; return; }
        clearPics(); picked = [{ file: vid, url: URL.createObjectURL(vid) }]; $("pcMsg").textContent = picked.length && files.length > 1 ? "동영상은 1개만 담았어요." : ""; drawPreview(); return;
      }
      const ok = files.filter(isImg), before = picked.length, add = ok.slice(0, MAXN - before).map((file) => ({ file }));
      if (add.length) try { const all = picked.concat(add); if (await TS.crop.edit(all, before)) picked = all; else { drawPreview(); return; } } catch (x) { $("pcMsg").textContent = x.userMsg ? x.message : "사진을 열지 못했어요. 다시 골라 주세요."; return; }
      $("pcMsg").textContent = ok.length < files.length ? "사진·동영상이 아닌 파일은 빼고 담았어요."
        : before + ok.length > MAXN ? `사진은 최대 ${MAX_PHOTOS}장까지라 ${MAX_PHOTOS}장만 담았어요.` : "";
      drawPreview();
    }; });
    $("pcGo").onclick = submitPost;
  }
  const vidIn = (x) => isVid(x.file);
  const clearPics = () => { picked.forEach((x) => { if (x.url) URL.revokeObjectURL(x.url); }); picked = []; };
  // 고른 사진: 올라갈 모양 그대로 보여 주고, 누르면 다시 맞춰요
  function drawPreview() {
    $("pcPrev").innerHTML = picked.map((x, i) => `<div class="m" style="aspect-ratio:${x.r ? TS.crop.shapeOf(`_r${x.r}.jpg`) : 1}">${vidIn(x) ? `<video src="${x.url}" muted playsinline></video>` : x.r ? `<button type="button" class="ph-ed" data-edp="${i}" aria-label="${i + 1}번 사진 맞추기"><img src="${x.url}" alt="" />${IC_CROP}</button>` : `<img src="${x.url}" alt="" />`}<button type="button" class="px" data-rmp="${i}" aria-label="${i + 1}번 빼기">${TS.ICO.x}</button></div>`).join("");
    $("pcPrev").querySelectorAll("[data-rmp]").forEach((b) => { b.onclick = () => { const [x] = picked.splice(+b.dataset.rmp, 1); if (x.url) URL.revokeObjectURL(x.url); drawPreview(); }; });
    $("pcPrev").querySelectorAll("[data-edp]").forEach((b) => { b.onclick = async () => { await TS.crop.edit(picked, +b.dataset.edp); drawPreview(); }; });
  }
  async function submitPost() {
    const vis = $("pcVis").value, text = $("pcText").value.trim(), actId = null;
    const msg = $("pcMsg"), btn = $("pcGo");
    if (TS.isBanned && TS.isBanned()) { msg.textContent = "운영자가 이용을 정지해서 글을 올릴 수 없어요. 문의는 나 → 앱 설정 → 의견 보내기로 보내 주세요."; return; }
    const bad = TS.badText && TS.badText(text); if (bad) { msg.textContent = bad; return; }
    if (!text && !picked.length) { msg.textContent = "글이나 사진 중 하나는 있어야 해요."; return; }
    btn.disabled = true; msg.textContent = "";
    const paths = [];
    let posted = false;
    try {
      for (let i = 0; i < picked.length; i++) {
        const dir = "posts", x = picked[i], f = x.file;
        if (isVid(f)) { btn.textContent = "동영상 올리는 중…"; const ext = (/\.(\w+)$/.exec(f.name || "") || [, "mp4"])[1].toLowerCase(); paths.push(await uploadVideo(f, `${dir}/${me()}/${Date.now()}.${ext}`)); continue; }
        btn.textContent = `사진 올리는 중… ${i + 1}/${picked.length}`;
        paths.push(x.blob ? await uploadImage(x.blob, `${dir}/${me()}/${Date.now()}-${i}_r${x.r}.jpg`, 0, true) : await uploadImage(f, `${dir}/${me()}/${Date.now()}-${i}.jpg`));
      }
      btn.textContent = "올리는 중…";
      const { error } = await db.from("posts").insert({ user_id: me(), body: text || null, media: paths, activity_id: actId, visibility: vis });
      if (error) throw error;
      posted = true;
      if (TS.haptic) TS.haptic("ok");
      $("postDlg").close();
      if (scope === "all" && vis !== "public") scope = "friends";
      render();
    } catch (e) {
      if (!posted && paths.length) { try { await db.storage.from(BUCKET).remove(paths); } catch (e2) { /* 무시 */ } } // 글이 안 올라갔으면 먼저 올린 파일도 지워요
      msg.textContent = (e && e.userMsg) || /동영상/.test(e && e.message) ? e.message : /row-level security|policy/i.test((e && e.message) || "") ? "오늘은 글을 너무 많이 올렸어요. 내일 다시 올려 주세요." : "올리지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.";
      btn.disabled = false; btn.textContent = "올리기";
    }
  }

  // ---------- 친구 관리 ----------
  function openFriends() { renderFriends(); $("friendDlg").showModal(); }
  function who(id) { const m = fr.names[id]; return m ? `<button type="button" class="link nm" data-frprof="${esc(id)}">${nameTag(m.nickname, id)}</button>${m.sport ? ` <span class="hint">${esc(m.sport)}</span>` : ""}` : "?"; }
  function renderFriends(results) {
    const myNick = (TS.auth && TS.auth.member && TS.auth.member.nickname) || "";
    $("friendBody").innerHTML = `<div class="spread"><h2 style="margin:0">친구</h2><button type="button" id="frClose" class="wide-x" aria-label="닫기">✕</button></div>
      <div class="card" style="margin:0;padding:12px;display:grid;gap:8px">
        <div class="eyebrow" style="margin:0">친구 추가</div>
        <form id="frSearch" class="cmt-form"><input placeholder="닉네임 (예: 존러너#1234)" maxlength="26" required /><button type="submit" class="primary pill">찾기</button></form>
        <p class="hint" style="margin:0">내 이름: <b>${nameTag(myNick, me())}</b> — 같은 닉네임이 있어도 #번호로 구분돼요. 친구에게 알려 주세요.</p></div>
      <div id="frResults"></div>
      ${fr.incoming.length ? `<div><div class="eyebrow">받은 요청</div>${fr.incoming.map((id) => `<div class="pr-row"><span>${who(id)}</span>
        <span class="row"><button type="button" class="primary pill" data-acc="${id}">수락</button><button type="button" class="pill" data-rm="${id}">거절</button></span></div>`).join("")}</div>` : ""}
      <div><div class="eyebrow">친구 ${fr.accepted.length}명</div>${fr.accepted.length ? fr.accepted.map((id) => `<div class="pr-row"><span>${who(id)}</span>
        <button type="button" class="link" data-rm="${id}">친구 끊기</button></div>`).join("") : '<p class="hint" style="margin:0">아직 친구가 없어요.</p>'}</div>
      ${fr.outgoing.length ? `<div><div class="eyebrow">보낸 요청</div>${fr.outgoing.map((id) => `<div class="pr-row"><span>${who(id)}</span>
        <button type="button" class="link" data-rm="${id}">취소</button></div>`).join("")}</div>` : ""}
      `;
    if (results) {
      const box = $("frResults");
      box.innerHTML = `<div class="eyebrow">찾은 사람</div>` + (results.length ? results.map((m) => {
        const st = fr.accepted.includes(m.id) ? "✓ 친구" : fr.outgoing.includes(m.id) ? "요청 보냄" : fr.incoming.includes(m.id) ? "요청 받음 (위에서 수락)" : null;
        return `<div class="pr-row"><span>${avatar(m, 30)} ${who(m.id)}</span>
          ${st ? `<span class="hint">${st}</span>` : `<button type="button" class="primary pill" data-ask="${m.id}">친구 요청</button>`}</div>`;
      }).join("") : '<p class="hint" style="margin:0">찾는 사람이 없어요. 닉네임을 다시 확인해 주세요.</p>');
      $("friendBody").appendChild(box); // 검색 결과는 맨 아래
    }
    $("frClose").onclick = () => { $("friendDlg").close(); render(); };
    $("friendBody").querySelectorAll("[data-frprof]").forEach((b) => { b.onclick = () => openProfile(b.dataset.frprof); });
    $("frSearch").onsubmit = async (e) => {
      e.preventDefault();
      const raw = e.target.querySelector("input").value.trim();
      const [nick, no] = raw.split("#").map((s) => (s || "").trim());
      const term = nick.replace(/[%_,()]/g, "");
      if (!term && !no) return;
      let { data } = await db.from("members").select("id,nickname,sport,avatar_url").ilike("nickname", `%${term}%`).neq("id", me()).limit(no ? 200 : 20);
      data = (data || []).filter((m) => !no || tagNo(m.id) === no.replace(/\D/g, "")).slice(0, 20);
      data.forEach((m) => { fr.names[m.id] = m; });
      renderFriends(data);
    };
    $("friendBody").querySelectorAll("[data-ask]").forEach((b) => {
      b.onclick = async () => {
        const { error } = await db.from("friendships").insert({ requester: me(), addressee: b.dataset.ask, status: "pending" });
        if (error) { toast(/duplicate/i.test(error.message) ? "이미 친구 요청을 보냈어요" : "친구 요청을 보내지 못했어요"); return; }
        await loadFriends(); renderFriends();
      };
    });
    $("friendBody").querySelectorAll("[data-acc]").forEach((b) => {
      b.onclick = async () => {
        const { error } = await db.from("friendships").update({ status: "accepted" }).eq("requester", b.dataset.acc).eq("addressee", me());
        if (error) { toast("수락하지 못했어요. 잠시 뒤 다시 시도해 주세요"); return; }
        await loadFriends(); renderFriends();
      };
    });
    $("friendBody").querySelectorAll("[data-rm]").forEach((b) => {
      b.onclick = async () => {
        const other = b.dataset.rm;
        if (!await TS.ask("정말 할까요?")) return;
        await db.from("friendships").delete().or(`and(requester.eq.${me()},addressee.eq.${other}),and(requester.eq.${other},addressee.eq.${me()})`);
        await loadFriends(); renderFriends();
      };
    });
  }

  // 👤 내 프로필(나) 화면의 게시물·팔로워·팔로잉 숫자 — 없거나 못 불러오면 ok:false
  async function myCounts() {
    const uid = me();
    const out = { posts: null, followers: 0, following: 0, ok: false }; // posts가 null이면 못 불러온 것
    if (!uid) return out;
    try {
      const { count: pc, error: pe } = await db.from("posts").select("id", { count: "exact", head: true }).eq("user_id", uid);
      if (!pe) out.posts = pc || 0;
      const { count: fer, error: e1 } = await db.from("follows").select("follower", { count: "exact", head: true }).eq("followee", uid);
      const { count: fing, error: e2 } = await db.from("follows").select("followee", { count: "exact", head: true }).eq("follower", uid);
      if (!e1 && !e2) { out.followers = fer || 0; out.following = fing || 0; out.ok = true; } // follows 테이블(schema_follow.sql) 있을 때만
    } catch (e) { /* 오프라인·스키마 전 */ }
    return out;
  }
  TS.community = { render, openProfile, openMyProfile: (view) => openProfile(me(), view), myCounts, toNotice: () => { goTo = "notice"; TS.showTab("community"); }, toAll: () => { reviewOk = false; swap = true; if (goTo) { scope = goTo; goTo = null; tag = null; feed = []; return; } if (scope !== "all" || tag) { scope = "all"; tag = null; feed = []; } }, _paint: (f, _s, _b, sc) => { if (sc) scope = sc; feed = f; if (scope === "hot") { champs = hotChamps(f); feed = f.filter((p) => p.created_at >= periodStart(hotP)); } paint($("comBody")); } }; // _paint: 화면 미리보기·점검용
  window.addEventListener("ts:auth", () => {
    // (공유 링크로 들어와도 앱은 항상 홈에서 시작해요. 커뮤니티 탭을 열면 그 글로 이동해요)
    if (document.getElementById("tab-community").classList.contains("show")) render();
  });
})();
