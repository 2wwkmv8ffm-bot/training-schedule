// 💌 건의사항 — 사용자가 앱 주인에게 "이런 게 불편해요 · 고쳐주세요"를 보내는 칸 ('나' 탭)
// 보낸 글은 Supabase feedback 표에 저장돼요. 앱 주인(app_admins에 등록된 계정)은 받은 건의를 모두 볼 수 있어요.
(function () {
  const TS = window.TS;
  const esc = (s) => TS.escapeHtml(s == null ? "" : s);
  const CATS = [["불편해요", "😣"], ["고쳐주세요", "🛠"], ["이런 기능 있으면", "💡"], ["오류·버그", "🐞"], ["칭찬해요", "👏"]];
  const QKEY = "zone.feedbackQueue";
  let cat = CATS[0][0];
  const queue = () => { try { return JSON.parse(localStorage.getItem(QKEY) || "[]"); } catch (e) { return []; } };
  const setQueue = (q) => { try { localStorage.setItem(QKEY, JSON.stringify(q)); } catch (e) { /* 무시 */ } };
  const device = () => {
    const ua = navigator.userAgent;
    const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "기타";
    return `${os} · ${window.innerWidth}px${window.matchMedia && window.matchMedia("(display-mode: standalone)").matches ? " · 홈 화면 앱" : ""}`;
  };
  const appVersion = () => { const s = [...document.scripts].map((x) => x.src).find((x) => /app\.js\?v=/.test(x)); return s ? s.split("v=")[1] : ""; };

  // 📧 운영자 알림은 로그인한 사용자면 ZONE 메일 함수(dynamic-processor)로 가요.
  //    이메일을 코드에 적으면 공개되므로 비워 뒀어요. 꼭 FormSubmit 대비책을 쓰려면 수파베이스가 아니라
  //    여기에 FormSubmit이 준 '임의 문자열'(이메일 아님)을 넣으세요.
  const MAIL_TO = ""; // 보안: 운영자 이메일을 코드에 두지 않아요
  function mailOwner(row) {
    if (!MAIL_TO) return;
    fetch(`https://formsubmit.co/ajax/${MAIL_TO}`, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ _subject: `[ZONE 건의] ${row.category}`, _template: "table", _captcha: "false",
        분류: row.category, 내용: row.body, 보낸사람: row.nickname || "익명", 기기: row.device || "", 앱버전: row.app_version || "" }),
    }).catch(() => {}); // 메일이 실패해도 건의는 서버(받은 건의)에 저장돼 있어요
  }
  // 🆕 새 회원이 가입하면 운영자 메일로 알려요 (닉네임 + 가린 이메일)
  // 로그인해 있으면 ZONE 메일 프로그램(운영자 네이버 메일)으로, 아니면(가입 직후 등) 예전 방식으로
  TS.notifyOwner = async (subject, fields) => {
    const A = TS.auth || {};
    if (A.user) {
      try { const { data, error } = await TS.db.functions.invoke("dynamic-processor", { body: { action: "notify", subject, fields } }); if (!error && data && data.ok) return; } catch (e) { /* 아래로 */ }
    }
    if (!MAIL_TO) return;
    fetch(`https://formsubmit.co/ajax/${MAIL_TO}`, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(Object.assign({ _subject: subject, _template: "table", _captcha: "false" }, fields)),
    }).catch(() => {});
  };
  // 🚫 한 사람이 하루 5개까지만 (서버에서도 막아요 · schema_feedback_limit.sql)
  const LIMITED = (e) => e && (e.code === "42501" || /row-level security|policy/i.test(e.message || ""));
  let lastErr = null;
  async function overLimit() { // 권한 오류가 정말 '하루 5개' 때문인지 서버에 물어봐요 (다른 이유를 5개 초과로 잘못 알리지 않게)
    try { const { data, error } = await TS.db.rpc("zone_my_feedback_today"); if (!error && typeof data === "number") return data >= 5; } catch (e) { /* 아래로 */ }
    return true; // 물어볼 수 없으면 예전처럼 하루 개수 때문이라고 봐요
  }
  async function send(row) {
    const { error } = await TS.db.from("feedback").insert(row);
    lastErr = error || null;
    if (!error) { if (TS.auth && TS.auth.user) TS.notifyOwner(`[ZONE] 건의 · ${row.category}`, { 분류: row.category, 내용: row.body, 보낸사람: row.nickname || "익명", 기기: row.device || "", 앱버전: row.app_version || "" }); else mailOwner(row); }
    return !error;
  }
  async function flushQueue() { // 못 보낸 건의는 다음에 '나' 탭을 열 때 다시 보내요
    const q = queue();
    if (!q.length) return;
    const left = [];
    const uid = TS.auth && TS.auth.user ? TS.auth.user.id : null;
    if (!uid) return; // 로그인해야 보낼 수 있어요
    for (let i = 0; i < q.length; i++) {
      if (await send({ ...q[i], user_id: uid })) continue;
      if (LIMITED(lastErr) && (await overLimit())) { left.push(...q.slice(i)); break; } // 오늘 개수를 다 썼으면 남은 건 버리지 않고 내일 다시 보내요
      left.push(q[i]);
    }
    setQueue(left);
  }

  async function mount(box) {
    if (!box) return;
    const A = TS.auth || {};
    const me = A.user ? A.user.id : null;
    box.innerHTML = `<div class="card fb-card">
      <div class="spread"><h3 style="margin:0">💌 건의사항</h3><span class="hint">앱 만든 사람에게 바로 전달돼요</span></div>
      <p class="hint" style="margin:6px 0 10px">쓰다가 불편한 점, 고쳐 줬으면 하는 것, 있었으면 하는 기능을 편하게 적어 주세요. 하나하나 읽고 반영할게요.</p>
      <div class="chips">${CATS.map(([c, ic]) => `<button type="button" class="chip${cat === c ? " on" : ""}" data-fbcat="${esc(c)}">${ic} ${esc(c)}</button>`).join("")}</div>
      <textarea id="fbText" rows="4" maxlength="2000" placeholder="예: 계획 화면에서 달력 찾기가 어려워요 / 수영 기록도 지도로 보고 싶어요" style="width:100%;margin-top:10px"></textarea>
      <div class="spread" style="margin-top:8px"><span class="hint" id="fbMsg">${A.user ? "하루 5개까지 보낼 수 있어요" : "🔒 로그인하면 보낼 수 있어요"}</span>
        <button type="button" class="primary" id="fbSend"${A.user ? "" : " disabled"}>보내기</button></div>
      <div id="fbMine"></div><div id="fbAdmin"></div></div>`;
    box.querySelectorAll("[data-fbcat]").forEach((b) => { b.onclick = () => { cat = b.dataset.fbcat; box.querySelectorAll("[data-fbcat]").forEach((x) => x.classList.toggle("on", x === b)); }; });
    box.querySelector("#fbSend").onclick = async (e) => {
      const body = box.querySelector("#fbText").value.trim(), msg = box.querySelector("#fbMsg");
      if (!me) { msg.textContent = "🔒 로그인하면 보낼 수 있어요."; return; }
      if (body.length < 2) { msg.textContent = "내용을 조금만 더 적어 주세요."; return; }
      e.target.disabled = true;
      const nick = (A.member && A.member.nickname) || ((TS.getProfile && TS.getProfile()) || {}).nickname || null;
      const row = { user_id: me, nickname: nick, category: cat, body, device: device(), app_version: appVersion() };
      if (await send(row)) {
        box.querySelector("#fbText").value = "";
        msg.innerHTML = "✅ 보냈어요! 소중한 의견 고마워요.";
        loadLists(box, me);
      } else if (LIMITED(lastErr) && (await overLimit())) {
        msg.textContent = "🚫 건의는 하루 5개까지 보낼 수 있어요. 내일 다시 보내 주세요.";
      } else if (LIMITED(lastErr)) {
        msg.textContent = "🔒 지금은 보낼 수 없어요. 로그아웃했다가 다시 로그인한 뒤 보내 주세요.";
      } else {
        setQueue(queue().concat([row]));
        msg.innerHTML = "📮 지금은 보낼 수 없어서 이 기기에 보관했어요. 다음에 '나' 탭을 열면 자동으로 보낼게요.";
        box.querySelector("#fbText").value = "";
      }
      e.target.disabled = false;
    };
    flushQueue().catch(() => {});
    loadLists(box, me);
  }

  async function loadLists(box, me) {
    // 일반 회원은 처음부터 내 건의만 받아요 (운영자만 전체 · 신고 목록)
    const owner = !!(me && TS.isOwner && TS.isOwner(me));
    let q = TS.db.from("feedback").select("id,created_at,user_id,nickname,category,body,device,app_version,status").order("created_at", { ascending: false }).limit(100);
    if (!owner) { if (!me) return; q = q.eq("user_id", me); }
    const { data, error } = await q;
    if (error || !data) return;
    const mine = me ? data.filter((r) => r.user_id === me) : [];
    const others = data.filter((r) => r.user_id !== me);
    // 읽음/처리 후 다시 그릴 때, 열어 둔 칸이 닫히지 않게 펼침 상태를 기억해 둬요
    const openSecs = new Set([...box.querySelectorAll("details[data-fbsec][open]")].map((d) => d.dataset.fbsec));
    const ST = { new: ["새 글", "#ef4444"], read: ["읽음", "#64748b"], done: ["반영 완료", "#16a34a"] };
    const item = (r, admin) => `<div class="fb-item"><div class="spread"><b>${esc(r.category)}</b><span class="hint">${new Date(r.created_at).toLocaleDateString("ko-KR")} <span class="zb" style="background:${(ST[r.status] || ST.new)[1]}">${(ST[r.status] || ST.new)[0]}</span></span></div>
      <div style="white-space:pre-wrap;margin-top:4px">${esc(r.body)}</div>
      ${admin ? `<div class="hint" style="margin-top:4px">${esc(r.nickname || "익명")} · ${esc(r.device || "")} · v${esc(r.app_version || "-")}</div>
        <div style="display:flex;gap:6px;margin-top:6px">${["read", "done"].map((s) => `<button type="button" class="pill" data-fbst="${r.id}:${s}">${ST[s][0]}</button>`).join("")}</div>` : ""}</div>`;
    const mineBox = box.querySelector("#fbMine"), adminBox = box.querySelector("#fbAdmin");
    if (mineBox) mineBox.innerHTML = mine.length ? `<details class="mt" data-fbsec="mine"><summary>내가 보낸 건의 ${mine.length}개</summary>${mine.map((r) => item(r, false)).join("")}</details>` : "";
    // 다른 사람 글이 보이면 = 이 계정이 앱 주인(관리자)
    if (adminBox) adminBox.innerHTML = others.length ? `<details class="mt" data-fbsec="recv"><summary>📬 받은 건의 ${others.length}개 <span class="zb" style="background:#ef4444">${others.filter((r) => r.status === "new").length} 새 글</span></summary>${others.map((r) => item(r, true)).join("")}</details>` : "";
    box.querySelectorAll("[data-fbst]").forEach((b) => { b.onclick = async () => { const [id, s] = b.dataset.fbst.split(":"); await TS.db.from("feedback").update({ status: s }).eq("id", id); loadLists(box, me); }; });
    // 🚩 받은 신고 (운영자만 보여요)
    const { data: reps } = owner ? await TS.db.from("post_reports").select("id,created_at,post_id,reason,status").order("created_at", { ascending: false }).limit(100) : { data: null };
    if (adminBox && reps && reps.length) {
      adminBox.insertAdjacentHTML("beforeend", `<details class="mt" data-fbsec="reports"><summary>🚩 받은 신고 ${reps.length}개 <span class="zb" style="background:#ef4444">${reps.filter((r) => r.status === "new").length} 새 신고</span></summary>${reps.map((r) => `<div class="fb-item"><div class="spread"><b>${esc(r.reason)}</b><span class="hint">${new Date(r.created_at).toLocaleDateString("ko-KR")}</span></div>
        <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">${r.post_id ? `<button type="button" class="pill" data-rpdel="${r.id}:${r.post_id}" style="color:#dc2626">글 지우기</button>` : ""}<button type="button" class="pill" data-rpok="${r.id}">${r.status === "done" ? "✓ 처리됨" : "문제없음 · 처리"}</button></div></div>`).join("")}</details>`);
      box.querySelectorAll("[data-rpok]").forEach((b) => { b.onclick = async () => { await TS.db.from("post_reports").update({ status: "done" }).eq("id", b.dataset.rpok); loadLists(box, me); }; });
      box.querySelectorAll("[data-rpdel]").forEach((b) => { b.onclick = async () => { const [rid, pid] = b.dataset.rpdel.split(":"); if (!await TS.ask("신고된 글을 지울까요?", "삭제")) return; await TS.db.from("posts").delete().eq("id", pid); await TS.db.from("post_reports").update({ status: "done" }).eq("id", rid); loadLists(box, me); }; });
    }
    // 기억해 둔 펼침 상태 복원 — 읽음/처리해도 보던 칸이 그대로 열려 있어요
    box.querySelectorAll("details[data-fbsec]").forEach((d) => { if (openSecs.has(d.dataset.fbsec)) d.open = true; });
  }

  TS.feedback = { mount };
})();
