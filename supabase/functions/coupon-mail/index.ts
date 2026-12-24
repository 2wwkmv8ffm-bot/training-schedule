// 🎟️ ZONE 쿠폰 메일 — 수파베이스 Edge Function (이름: coupon-mail)
// 쿠폰 상태를 서버에서 다시 확인한 뒤, 쿠폰마다 한 번만 메일을 보내요 (여러 번 불러도 두 번 안 가요)
//   request : 회원이 추천 쿠폰 [쿠폰 받기] → 운영자에게 '승인해 주세요'
//   review  : 월간 좋아요 1등 쿠폰 생김 → 운영자에게 '승인해 주세요'
//   approved: 운영자가 승인 → 회원에게 '쿠폰 도착' + 운영자에게 사본
//   auto    : 팔로워 1등 쿠폰 자동 사용 → 회원에게 '무료 멤버십 시작' + 운영자에게 사본
// 필요한 비밀 값 (수파베이스 → Edge Functions → Secrets 에서 직접 넣어요. 코드나 채팅에 적지 않아요)
//   GMAIL_USER         : 보내는 Gmail 주소
//   GMAIL_APP_PASSWORD : 그 Gmail의 '앱 비밀번호' (16자리)
//   OWNER_EMAIL        : 운영자가 받을 메일 (없으면 GMAIL_USER)
//   (선택) 새 멤버십 신청을 카톡으로도 받기 — 카카오 알림톡(솔라피). 하나라도 비어 있으면 메일만 가요
//   SOLAPI_KEY · SOLAPI_SECRET : 솔라피 API Key · API Secret
//   SOLAPI_CHANNEL             : 솔라피에 연결한 카카오 채널 ID (pfId)
//   SOLAPI_TEMPLATE            : 승인받은 알림톡 템플릿 ID (문구는 docs/카톡_알림_설정.md)
//   OWNER_ALERT_PHONE          : 카톡을 받을 번호 (없으면 OWNER_PHONE)
import { createClient } from "jsr:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16"; // 한글 제목 · 본문을 제대로 보내요

// 서버 전용 열쇠: 새 방식(SUPABASE_SECRET_KEYS)이 있으면 그걸, 없으면 예전 방식(SUPABASE_SERVICE_ROLE_KEY)
function serverKey(): string {
  try { const j = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); const k = j.default || Object.values(j)[0]; if (k) return String(k); } catch { /* 없음 */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
const SB = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), { auth: { persistSession: false, autoRefreshToken: false } });
const USER = Deno.env.get("GMAIL_USER") ?? "";
const PASS = Deno.env.get("GMAIL_APP_PASSWORD") ?? "";
const OWNER = Deno.env.get("OWNER_EMAIL") || USER;
const PRICE = "99,000원";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const reply = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const monthKo = (p?: string | null) => (p ? `${Number(p.slice(5, 7))}월 ` : "");
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const LOGO = "https://2wwkmv8ffm-bot.github.io/training-schedule/app-icon-1024.png";
const APP = "https://2wwkmv8ffm-bot.github.io/training-schedule/open.html"; // 메일 버튼 → "ZONE 앱에서 열어 주세요" 안내 (메일 앱 브라우저는 로그인이 따로라서)

// 📧 ZONE 메일 모양: 위에 앱 마크 + ZONE, 큰 제목, 내용 상자, 버튼, 아래 안내
type Mail = { to: string; subject: string; title: string; lead: string; box?: [string, string][]; list?: [string, string[]]; button?: string; foot: string };
function render(m: Mail): { html: string; text: string } {
  const rows = (m.box || []).map(([k, v]) => `<tr><td style="padding:6px 0;color:#64748b;font-size:14px;width:96px;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:#0f172a;font-size:15px;font-weight:600">${esc(v)}</td></tr>`).join("");
  const list = m.list ? `<p style="margin:22px 0 8px;font-size:15px;font-weight:800;color:#0f172a">${esc(m.list[0])}</p>${m.list[1].map((x) => `<p style="margin:0 0 6px;font-size:15px;color:#334155">✔️ ${esc(x)}</p>`).join("")}` : "";
  const html = `<!doctype html><html lang="ko"><body style="margin:0;background:#eef2f8;font-family:'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f8;padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:#1d4ed8;padding:22px 24px"><table cellpadding="0" cellspacing="0"><tr>
<td><img src="${LOGO}" width="44" height="44" alt="ZONE" style="display:block;border-radius:11px;border:0"></td>
<td style="padding-left:12px;color:#ffffff;font-size:22px;font-weight:900;letter-spacing:4px">ZONE</td></tr></table></td></tr>
<tr><td style="padding:28px 24px 8px">
<p style="margin:0 0 10px;font-size:22px;font-weight:900;color:#0f172a;line-height:1.35">${esc(m.title)}</p>
<p style="margin:0 0 18px;font-size:15px;color:#334155;line-height:1.7">${esc(m.lead).replace(/\n/g, "<br>")}</p>
${rows ? `<table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;border-radius:12px;padding:10px 16px">${rows}</table>` : ""}
${list}
${m.button ? `<table cellpadding="0" cellspacing="0" style="margin:24px 0 8px"><tr><td style="background:#1d4ed8;border-radius:12px"><a href="${APP}" style="display:inline-block;padding:13px 22px;color:#ffffff;font-size:15px;font-weight:800;text-decoration:none">${esc(m.button)}</a></td></tr></table>` : ""}
</td></tr>
<tr><td style="padding:16px 24px 24px;font-size:12.5px;color:#94a3b8;line-height:1.6;border-top:1px solid #e2e8f0">${esc(m.foot)}<br>ZONE · 수영 · 자전거 · 달리기 · 철인3종 맞춤 훈련</td></tr>
</table></td></tr></table></body></html>`;
  const text = [m.title, "", m.lead, "", ...(m.box || []).map(([k, v]) => `${k}: ${v}`), ...(m.list ? ["", m.list[0], ...m.list[1].map((x) => "- " + x)] : []), "", m.foot].join("\n");
  return { html, text };
}
// 🛡️ 메일 폭탄 막기: 한 회원이 운영자 알림을 하루 10통까지 (건의 하루 5개 + 신고 · 가입 알림 등) · 20초에 2통 · 전체 하루 400통 (Gmail 한도 보호)
//    멤버십 신청 메일은 하루 개수에서 빼요 — 신청 자체가 서버에서 하루 3번 · 신청마다 한 번으로 막혀 있어서,
//    알림을 많이 보낸 날에 신청하면 코치 연락처 메일이 영영 안 가던 문제를 막아요
const PER_USER_DAY = 10;
async function throttle(who: string | null, perDay: number | null = PER_USER_DAY): Promise<boolean> {
  try {
    const now = Date.now();
    const dayAgo = new Date(now - 864e5).toISOString();
    const [mine, all] = await Promise.all([
      who ? SB.from("email_log").select("created_at").eq("who", who).gte("created_at", dayAgo) : Promise.resolve({ data: [] as any[] }),
      SB.from("email_log").select("id", { count: "exact", head: true }).gte("created_at", dayAgo),
    ]);
    const mn = (mine.data || []) as { created_at: string }[];
    const burst = mn.filter((r) => now - new Date(r.created_at).getTime() < 20000).length;
    if ((perDay !== null && mn.length >= perDay) || burst >= 2 || (all.count || 0) >= 400) return false;
    await SB.from("email_log").insert({ who });
    return true;
  } catch { return false; } // 기록을 확인할 수 없으면 보내지 않아요 (메일 폭탄 방지가 우선)
}

// 💬 운영자 카톡 알림 (카카오 알림톡 · 솔라피) — 메일과 따로 움직여서, 카톡이 안 가도 메일은 그대로 가요
//    회원 이름 · 이메일은 넣지 않아요 (밖으로 나가는 개인정보 없음). 문자로 대신 보내지도 않아요
async function talkOwner(vars: Record<string, string>): Promise<"ok" | "off" | "fail"> {
  const E = (k: string) => (Deno.env.get(k) || "").trim();
  const key = E("SOLAPI_KEY"), secret = E("SOLAPI_SECRET"), pfId = E("SOLAPI_CHANNEL"), templateId = E("SOLAPI_TEMPLATE");
  const to = (E("OWNER_ALERT_PHONE") || E("OWNER_PHONE")).replace(/\D/g, "").replace(/^82/, "0");
  if (!key || !secret || !pfId || !templateId || !to) return "off";
  try {
    const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, "0")).join("");
    const date = new Date().toISOString().replace(/\.\d+Z$/, "Z"), salt = hex(crypto.getRandomValues(new Uint8Array(16))), enc = new TextEncoder();
    const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const signature = hex(await crypto.subtle.sign("HMAC", k, enc.encode(date + salt)));
    const variables = Object.fromEntries(Object.entries(vars).map(([n, v]) => [`#{${n}}`, v]));
    const res = await fetch("https://api.solapi.com/messages/v4/send-many/fast", {
      method: "POST", signal: AbortSignal.timeout(6000),
      headers: { "Content-Type": "application/json", Authorization: `HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${signature}` },
      body: JSON.stringify({ messages: [{ to, type: "ATA", kakaoOptions: { pfId, templateId, variables, disableSms: true } }] }),
    });
    const j: any = await res.json().catch(() => ({}));
    const bad = (j.failedMessageList || [])[0];
    if (res.ok && !bad) return "ok";
    console.error("카톡 알림 실패", res.status, j.errorCode || bad?.statusCode || "", j.errorMessage || bad?.statusMessage || ""); // 번호 · 열쇠는 적지 않아요
    return "fail";
  } catch (e) { console.error("카톡 알림 실패", e instanceof Error ? e.name : "error"); return "fail"; }
}

async function whoIs(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await SB.auth.getUser(token);
  return data?.user || null;
}
async function isAdmin(uid: string) {
  const { data } = await SB.from("app_admins").select("user_id").eq("user_id", uid).maybeSingle();
  return !!data;
}
// 멤버십 종류별 이름 · 가격 (앱 invite.js 의 TIERS 와 같게)
const PLANS: Record<string, { name: string; price: string; year: string }> = { // year = 12개월을 한 번에 낼 때
  meet: { name: "모임 멤버십", price: "79,000원", year: "758,400원" },
  coach: { name: "코칭 멤버십", price: "99,000원", year: "950,400원" },
  private: { name: "프라이빗 코칭", price: "199,000원", year: "1,791,000원" },
};
const BEN: [string, string[]] = ["멤버 혜택", ["한 달에 한 번 코치와 2시간 모임", "개인 카톡 자세 피드백", "주 1회 코치 통화 상담"]];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let id = 0, action = "", b: any = {};
  try { b = await req.json(); id = Number(b.id); action = String(b.action || ""); } catch { return reply({ ok: false, reason: "bad body" }, 400); }
  if (!USER || !PASS) return reply({ ok: false, reason: "setup" }, 400);

  // 🔔 운영자 알림 (멤버십 신청 · 신고 · 건의 등) — 로그인한 회원만, 운영자 메일로만 보내요
  if (action === "notify") {
    const user = await whoIs(req);
    if (!user) return reply({ ok: false, reason: "login" }, 401);
    const who = { user };
    if (!(await throttle(who.user.id))) return reply({ ok: false, reason: "rate" }, 429);
    const subject = String(b.subject || "[ZONE] 알림").slice(0, 80);
    const fields = Object.entries(b.fields && typeof b.fields === "object" ? b.fields : {}).slice(0, 12)
      .map(([k, v]) => [String(k).slice(0, 20), String(v ?? "").slice(0, 400)] as [string, string]);
    const { data: wm } = await SB.from("members").select("nickname").eq("id", who.user.id).maybeSingle();
    const title = "🔔 " + subject.replace(/^\[ZONE[^\]]*\]\s*/, "");
    const r = render({ to: OWNER, subject, title, lead: `${wm?.nickname || "회원"}님에게서 온 알림이에요.`, box: fields, button: "ZONE 앱 열기", foot: "운영자에게만 보내는 알림이에요." });
    try {
      const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS } });
      await tx.sendMail({ from: `"ZONE 존" <${USER}>`, to: OWNER, subject: subject.startsWith("[ZONE") ? subject.replace(/^\[ZONE\]/, "[ZONE 운영자]") : `[ZONE 운영자] ${subject}`, text: r.text, html: r.html });
    } catch (e) { console.error(e); return reply({ ok: false, reason: "mail failed" }, 500); }
    return reply({ ok: true, sent: 1 });
  }
  // 🩺 앱 오류 알림 — 앱(errlog.js)이 불러요. 로그인 화면이 고장 날 수도 있어서 로그인 전에도 받아요.
  //    부른 쪽은 받는 사람도 내용도 못 정해요: 서버에 모인 '아직 안 알린 오류'만 운영자에게, 30분에 한 통까지 (schema_errors.sql)
  if (action === "error") {
    const { data, error } = await SB.rpc("zone_errors_to_mail");
    if (error) { console.error(error); return reply({ ok: false, reason: "setup" }); }
    const L = (data || []) as { id: number; kind: string; msg: string; spot: string; scr: string; dev: string; people: number; hits: number }[];
    if (!L.length) return reply({ ok: true, sent: 0 });
    const what = (e: typeof L[number]) => (({ api: "서버 응답", load: "파일 받기", blank: "빈 화면" } as Record<string, string>)[e.kind] || e.scr || "앱");
    const subject = `[ZONE 운영자] 앱 오류 ${L.length}건 · ${what(L[0])}`;
    const r = render({ to: OWNER, subject, title: `앱에서 오류가 ${L.length}건 났어요`, lead: "앱에서 나 → 앱 오류를 열고 '모두 복사하기'를 눌러 Claude에게 보내 주시면 고칠 수 있어요.",
      box: L.slice(0, 6).map((e) => [what(e), `${e.people}명 · ${e.hits}번 · ${e.dev}\n${e.msg.slice(0, 160)}${e.spot ? `\n${e.spot.split(" < ")[0]}` : ""}`] as [string, string]), button: "ZONE 앱 열기", foot: "회원 이름이나 운동 기록은 담기지 않아요. 같은 오류는 한 번만 알려 드리고, 10명·100명이 되면 다시 알려 드려요." });
    try {
      const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS } });
      await tx.sendMail({ from: `"ZONE 존" <${USER}>`, to: OWNER, subject, text: r.text, html: r.html.replace(/\n(?=[^<]*<\/td>)/g, "<br>") });
    } catch (e) { console.error(e); await SB.from("app_errors").update({ told: 0 }).in("id", L.map((x) => x.id)); return reply({ ok: false, reason: "mail failed" }, 500); }
    return reply({ ok: true, sent: 1 });
  }
  // 💎 멤버십 신청 → 신청한 회원에게 '코치 연락처(카톡 · 전화)' 메일 + 운영자에게 알림 (신청마다 한 번만)
  //    연락처는 수파베이스 Secrets 의 OWNER_KAKAO · OWNER_PHONE 에서 읽어요 (코드 · 저장소에 적지 않아요)
  if (action === "apply") {
    const user = await whoIs(req);
    if (!user) return reply({ ok: false, reason: "login" }, 401);
    const who = { user };
    // 🔒 코치 연락처 메일은 '가입한 이메일'로만 보내요 (신청서에 남의 주소를 적어도 그쪽으로는 안 가요)
    const myEmail = user.email || "";
    if (!myEmail || !user.email_confirmed_at) return reply({ ok: false, reason: "no email" }, 400);
    const KAKAO = Deno.env.get("OWNER_KAKAO") ?? "", PHONE = Deno.env.get("OWNER_PHONE") ?? "";
    if (!KAKAO && !PHONE) return reply({ ok: false, reason: "no contact" }, 400);
    const { data: r } = await SB.from("membership_requests").select("*").eq("id", id).maybeSingle();
    if (!r || r.user_id !== who.user.id || r.status !== "new") return reply({ ok: false, reason: "no request" });
    if (r.mailed_at) return reply({ ok: false, reason: "already sent" });
    // 🛡️ 너무 빨리 · 너무 많이 부르는지 먼저 확인해요 ('보냄' 표시보다 먼저 — 막혔을 때 표시만 남아서 다시 못 보내는 일이 없게)
    if (!(await throttle(who.user.id, null))) return reply({ ok: false, reason: "rate" }, 429);
    const { data: claimed } = await SB.from("membership_requests").update({ mailed_at: new Date().toISOString() }).eq("id", id).is("mailed_at", null).select("id");
    if (!claimed || !claimed.length) return reply({ ok: false, reason: "already sent" });
    const { data: wm } = await SB.from("members").select("nickname").eq("id", who.user.id).maybeSingle();
    const nick = wm?.nickname || "회원";
    const contact: [string, string][] = [...(KAKAO ? [["카카오톡 ID", KAKAO] as [string, string]] : []), ...(PHONE ? [["전화번호", PHONE] as [string, string]] : [])];
    const plan = PLANS[r.plan as string] || PLANS.coach;
    const year = r.months ? r.months === 12 : /^12개월 · /.test(String(r.name || "")), price = year ? plan.year : plan.price, days = year ? 365 : 30, term = year ? "12개월" : "1개월";
    const ask = r.plan === "private"; // 프라이빗은 결제 전에 자리부터 확인해요
    const day = new Date(r.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
    const payer = String(r.name || "").split(" · 입금 ")[1] || ""; // 앱이 '닉네임 · 입금 이름'으로 적어 보내요
    const toMember: Mail = { to: myEmail, subject: ask ? `[ZONE] ${plan.name} 문의를 받았어요` : `[ZONE] ${plan.name} 신청을 받았어요`,
      title: ask ? `${nick}님, ${plan.name}에 관심 가져 주셔서 고마워요!` : `${nick}님, ${plan.name} 신청 고마워요!`,
      lead: ask ? "자리가 있는지 확인하고 코치가 연락드릴게요.\n자리가 확인되기 전에는 돈을 보내지 마세요." : "입금이 확인되면 그날부터 " + days + "일 동안 멤버예요.\n첫 모임 · 통화 일정은 아래 카카오톡이나 전화로 편하게 물어봐 주세요.",
      box: [["멤버십", `ZONE ${plan.name} ${term}`], ["금액", price], ["이용 기간", `${ask ? "결제" : "입금"} 확인 후 ${days}일`], ["신청한 날", day], ...contact],
      list: r.plan === "meet" ? ["멤버 혜택", [BEN[1][0]]] : BEN,
      foot: "자동으로 결제되지 않아요. 결제 후 7일 안에 혜택을 하나도 받지 않았다면 전액 환불해 드려요. 혜택을 받기 시작한 뒤에는 남은 날짜만큼 환불해 드려요(" + days + "일 기준). 환불 규정과 사업자 정보는 앱 → 나 → ZONE 멤버십에서 볼 수 있어요." };
    const toOwner: Mail = { to: OWNER, subject: `[ZONE 운영자] 💎 새 멤버십 신청 · ${nick}`,
      title: "🛡️ 새 멤버십 신청이 왔어요",
      lead: ask ? "회원에게 확인 메일을 보냈어요. 자리를 확인하고 연락해 주세요." : "통장에 입금됐는지 확인해 주세요. 회원에게 확인 메일을 보냈어요.",
      box: [["회원", nick], ["멤버십", `${plan.name} ${term}`], ["금액", price], ...(payer ? [["입금자", payer] as [string, string]] : []), ["이메일", myEmail], ["신청 시간", new Date(r.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })]],
      button: "ZONE 앱 열기", foot: "결제가 확인되면 앱 → 나 → 멤버십 관리 → 새 멤버십 신청에서 '결제 확인 · 멤버 시작'을 눌러 주세요." };
    const talk = talkOwner({ 멤버십: `${plan.name} ${term}${ask ? " 문의" : ""}`, 금액: price, 시간: new Date(r.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }) }); // 메일과 같이 보내요 (실패해도 메일은 그대로)
    try {
      const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS } });
      for (const x of [toMember, toOwner]) { const m = render(x); await tx.sendMail({ from: `"ZONE 존" <${USER}>`, to: x.to, subject: x.subject, text: m.text, html: m.html }); }
    } catch (e) {
      await SB.from("membership_requests").update({ mailed_at: null }).eq("id", id);
      console.error(e);
      return reply({ ok: false, reason: "mail failed", talk: await talk }, 500);
    }
    return reply({ ok: true, sent: 2, talk: await talk });
  }

  // 🎁 멤버십 선물권 (schema_gift_code.sql). 산 사람이 '결제했어요' → 운영자에게 입금 확인 알림 / 운영자가 확인 → 산 사람에게 코드 메일 (각각 한 번만)
  if (action === "gift") {
    const user = await whoIs(req);
    if (!user) return reply({ ok: false, reason: "login" }, 401);
    const { data: g } = await SB.from("gift_codes").select("*").eq("id", id).maybeSingle();
    if (!g || !g.buyer) return reply({ ok: false, reason: "nothing to send" });
    const fresh = g.status === "new" && g.buyer === user.id, paid = g.status === "paid" && (await isAdmin(user.id));
    if (!fresh && !paid) return reply({ ok: false, reason: "nothing to send" });
    const col = fresh ? "mailed_new_at" : "mailed_paid_at";
    if (!(await throttle(user.id, null))) return reply({ ok: false, reason: "rate" }, 429); // 기다리는 선물은 서버에서 5장까지로 막혀 있어요
    const { data: claimed } = await SB.from("gift_codes").update({ [col]: new Date().toISOString() }).eq("id", id).is(col, null).select("id");
    if (!claimed || !claimed.length) return reply({ ok: false, reason: "already sent" });
    const plan = PLANS[g.plan as string] || PLANS.coach, year = g.days === 365, term = year ? "12개월" : g.days === 30 ? "1개월" : `${g.days}일`;
    const price = year ? plan.year : plan.price;
    const { data: bm } = await SB.from("members").select("nickname").eq("id", g.buyer).maybeSingle();
    const nick = bm?.nickname || "회원";
    let mail: Mail, talk: Promise<string> | null = null;
    if (fresh) {
      const at = (o: Intl.DateTimeFormatOptions) => new Date(g.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", ...o });
      mail = { to: OWNER, subject: `[ZONE 운영자] 🎁 멤버십 선물 결제 · ${nick}`, title: "멤버십 선물 결제가 왔어요", lead: "통장에 입금됐는지 확인해 주세요. 확인을 누르면 산 사람에게 선물권 코드가 생겨요.",
        box: [["산 사람", nick], ["선물", `${plan.name} ${term}`], ["금액", price], ["입금자", g.payer || "-"], ["신청 시간", at({})]],
        button: "ZONE 앱 열기", foot: "앱 → 나 → 멤버십 관리 → 선물권 입금 확인에서 '입금 확인 · 코드 만들기'를 눌러 주세요." };
      talk = talkOwner({ 멤버십: `${plan.name} ${term} 선물`, 금액: price, 시간: at({ month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }) });
    } else {
      const { data: bu } = await SB.auth.admin.getUserById(g.buyer);
      const to = bu?.user?.email_confirmed_at ? bu.user.email : "";
      if (!to) return reply({ ok: false, reason: "no email" });
      mail = { to, subject: `[ZONE] ${plan.name} 선물권이 준비됐어요`, title: "선물권 코드가 나왔어요", lead: "받을 사람에게 아래 코드를 보내 주세요.\n앱 → 나 → 선물권 등록하기에 넣으면 멤버십이 바로 시작돼요.",
        box: [["선물권 코드", String(g.code).replace(/(.{4})(?=.)/g, "$1-")], ["선물", `${plan.name} ${term}`], ["등록 기한", String(g.expires_on).replace(/-/g, ".")]],
        button: "ZONE 앱 열기", foot: "코드를 아는 사람은 누구나 한 번 등록할 수 있어요. 받을 사람에게만 보내 주세요. 등록하기 전에는 전액 환불해 드려요." };
    }
    try {
      const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS } });
      const m = render(mail); await tx.sendMail({ from: `"ZONE 존" <${USER}>`, to: mail.to, subject: mail.subject, text: m.text, html: m.html });
    } catch (e) {
      await SB.from("gift_codes").update({ [col]: null }).eq("id", id);
      console.error(e);
      return reply({ ok: false, reason: "mail failed", talk: await talk }, 500);
    }
    return reply({ ok: true, sent: 1, talk: await talk });
  }

  // 🎉 가입 선물: 새 회원이 '모임 멤버십 체험'을 받으면 선착순 안내 메일 (회원 본인 트리거 · 쿠폰마다 한 번)
  if (action === "welcome") {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = await SB.auth.getUser(token);
    if (!who?.user) return reply({ ok: false, reason: "login" }, 401);
    if (!id) return reply({ ok: false, reason: "bad body" }, 400);
    const { data: c } = await SB.from("coupons").select("*").eq("id", id).maybeSingle();
    if (!c || c.source !== "launch" || c.user_id !== who.user.id) return reply({ ok: false, reason: "no coupon" });
    // 먼저 '보냄' 표시해서 두 번 안 가게 (실패하면 되돌려요). launch 쿠폰은 mailed_at 을 환영메일 표시로만 써요
    const { data: claimed } = await SB.from("coupons").update({ mailed_at: new Date().toISOString() }).eq("id", id).is("mailed_at", null).select("id");
    if (!claimed || !claimed.length) return reply({ ok: false, reason: "already sent" });
    if (!(await throttle(who.user.id))) return reply({ ok: false, reason: "rate" }, 429);
    const email = who.user.email || "";
    if (!email) return reply({ ok: false, reason: "no email" });
    const { data: wm } = await SB.from("members").select("nickname").eq("id", who.user.id).maybeSingle();
    const nick = wm?.nickname || "회원";
    const mail: Mail = { to: email, subject: "[ZONE] ⏳ 모임 멤버십 체험 선물 · 자리는 선착순 12명이에요",
      title: `⏳ ${nick}님, 모임 자리가 12개뿐이에요`,
      lead: "가입 선물로 모임 멤버십 체험을 드렸어요.\n전 국가대표와 2시간 오프라인 모임인데, 한 번에 12명만 받아요.\n공고가 뜨면 먼저 신청한 분이 자리를 가져가요.",
      box: [["선물", "모임 멤버십 체험 1회 (0원)"], ["정원", "선착순 12명"], ["사용 기한", "받은 날부터 6개월 안에"], ["지금 할 일", "앱에서 다음 모임 확인 · 알림 켜기"]],
      list: ["자리를 놓치지 않으려면", ["앱 알림을 켜 두세요", "공고가 뜨면 바로 신청하세요", "그날 못 가면 '신청 취소'로 다음 모임에 다시 쓸 수 있어요 (6개월 안)"]],
      button: "다음 모임 보러 가기", foot: "유료 멤버는 정원과 상관없이 참여할 수 있어요. · ZONE · 수영 · 자전거 · 달리기 · 철인3종 맞춤 훈련" };
    try {
      const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS } });
      const r = render(mail); await tx.sendMail({ from: `"ZONE 존" <${USER}>`, to: email, subject: mail.subject, text: r.text, html: r.html });
    } catch (e) { await SB.from("coupons").update({ mailed_at: null }).eq("id", id); return reply({ ok: false, reason: "mail failed", detail: String(e) }, 500); }
    return reply({ ok: true, sent: 1 });
  }

  // ✅ 정원 마감 · 자리 확정: 어떤 모임이 꽉 차면 '그 모임 신청자에게만' 한 번 메일을 보내요
  //    앱이 신청 직후에 불러요. 서버가 (1) 정말 꽉 찼는지 (2) 아직 안 보냈는지를 다시 확인하고, 처음 꽉 찬 순간에만 보내요.
  if (action === "meetupFull") {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = await SB.auth.getUser(token);
    if (!who?.user) return reply({ ok: false, reason: "login" }, 401);
    if (!id) return reply({ ok: false, reason: "bad body" }, 400);
    const { data: mt } = await SB.from("meetups").select("*").eq("id", id).maybeSingle();
    if (!mt) return reply({ ok: false, reason: "no meetup" });
    if (mt.filled_mailed_at) return reply({ ok: true, sent: 0, skipped: "already" });
    // 꽉 찼는지 서버에서 다시 세요 — meet: 선물(무료) 신청이 정원만큼 / private: 전체 신청이 정원만큼
    const cap = mt.cap != null ? mt.cap : (mt.kind === "private" ? 4 : 12);
    const { data: sgs } = await SB.from("meetup_signups").select("user_id, paid").eq("meetup_id", id);
    const signups = (sgs || []) as { user_id: string; paid: boolean }[];
    const capCnt = mt.kind === "private" ? signups.length : signups.filter((s) => !s.paid).length;
    if (capCnt < cap) return reply({ ok: true, sent: 0, skipped: "not full" });
    // 딱 한 번만: 지금 '보냄' 표시를 찍어요 (동시에 여러 번 불려도 한 번만 성공해요)
    const { data: claimed } = await SB.from("meetups").update({ filled_mailed_at: new Date().toISOString() }).eq("id", id).is("filled_mailed_at", null).select("id");
    if (!claimed || !claimed.length) return reply({ ok: true, sent: 0, skipped: "already" });
    const kindName = mt.kind === "private" ? "프라이빗 코칭" : "모임";
    const when = new Date(mt.starts_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
    const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS } });
    let sent = 0;
    for (const s of signups) {
      try {
        const { data: u } = await SB.auth.admin.getUserById(s.user_id);
        const email = u?.user?.email; if (!email) continue;
        const { data: m } = await SB.from("members").select("nickname").eq("id", s.user_id).maybeSingle();
        const nick = m?.nickname || "회원";
        const mail: Mail = { to: email, subject: `[ZONE] ✅ 자리 확정 · ${kindName} ${mt.place}`,
          title: `✅ ${nick}님, 자리가 확정됐어요!`,
          lead: `정원이 다 찼어요. ${nick}님은 이 ${kindName}에 확정됐어요.\n아래 일정으로 만나요. 혹시 못 가게 되면 앱에서 '신청 취소'를 눌러 주세요.\n(모임 멤버십 체험으로 신청했다면, 취소하면 6개월 안에 다른 모임에 다시 쓸 수 있어요.)`,
          box: [["날짜 · 시간", when], ["장소", mt.place], ...(mt.plan ? [["할 운동", mt.plan] as [string, string]] : [])],
          button: "앱에서 내 신청 보기", foot: "이 메일은 이 모임에 신청하신 분께만 보내 드려요." };
        const r = render(mail);
        await tx.sendMail({ from: `"ZONE 존" <${USER}>`, to: email, subject: mail.subject, text: r.text, html: r.html });
        await SB.from("email_log").insert({ who: s.user_id });
        sent++;
      } catch { /* 한 명 실패해도 나머지 계속 */ }
    }
    return reply({ ok: true, sent, total: signups.length });
  }

  // 📅 (더 이상 앱에서 부르지 않아요) 예전 '전체 공지 메일' — 지금은 공고를 앱에 올리고, 정원이 차면 신청자에게만 메일 (위 meetupFull)
  if (action === "meetup") {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = await SB.auth.getUser(token);
    if (!who?.user) return reply({ ok: false, reason: "login" }, 401);
    const { data: adm } = await SB.from("app_admins").select("user_id").eq("user_id", who.user.id).maybeSingle();
    if (!adm) return reply({ ok: false, reason: "admin only" }, 403);
    if (!id) return reply({ ok: false, reason: "bad body" }, 400);
    const { data: mt } = await SB.from("meetups").select("*").eq("id", id).maybeSingle();
    if (!mt) return reply({ ok: false, reason: "no meetup" });
    const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜 (앱·SQL 과 같은 기준)
    const [tk, mem] = await Promise.all([
      SB.from("coupons").select("user_id").eq("source", "launch"),
      SB.from("memberships").select("user_id").gte("ends_on", today),
    ]);
    const ids = [...new Set([...(tk.data || []).map((r: any) => r.user_id), ...(mem.data || []).map((r: any) => r.user_id)])];
    if (!ids.length) return reply({ ok: true, sent: 0, reason: "no recipients" });
    // 전체 하루 한도(Gmail 보호) 안에서만 보내요 — 넘치면 나머지는 다음에
    const dayAgo = new Date(Date.now() - 864e5).toISOString();
    const { count: used } = await SB.from("email_log").select("id", { count: "exact", head: true }).gte("created_at", dayAgo);
    const room = Math.max(0, 380 - (used || 0));
    const send = ids.slice(0, room);
    const when = new Date(mt.starts_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
    const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS } });
    let sent = 0;
    for (const uid of send) {
      try {
        const { data: u } = await SB.auth.admin.getUserById(uid);
        const email = u?.user?.email; if (!email) continue;
        const { data: m } = await SB.from("members").select("nickname").eq("id", uid).maybeSingle();
        const nick = m?.nickname || "회원";
        const mail: Mail = { to: email, subject: `[ZONE] 📅 다음 모임 일정 안내 · ${mt.place}`,
          title: `📅 ${nick}님, 다음 모임 일정이 나왔어요`,
          lead: "아래 일정으로 모임이 열려요.\n모임 멤버십 체험이 있으면 앱에서 이 모임에 쓰시고, 멤버십 회원이면 그냥 오시면 돼요.",
          box: [["날짜 · 시간", when], ["장소", mt.place], ...(mt.plan ? [["할 운동", mt.plan] as [string, string]] : [])],
          button: "앱에서 모임 보기", foot: "이 안내는 모임 멤버십 체험을 가졌거나 멤버십 회원이신 분께 보내 드려요." };
        const r = render(mail);
        await tx.sendMail({ from: `"ZONE 존" <${USER}>`, to: email, subject: mail.subject, text: r.text, html: r.html });
        await SB.from("email_log").insert({ who: uid });
        sent++;
      } catch { /* 한 명 실패해도 나머지 계속 */ }
    }
    return reply({ ok: true, sent, total: ids.length });
  }

  if (!id) return reply({ ok: false, reason: "bad body" }, 400);
  // 🔒 쿠폰 메일도 로그인한 회원만: 추천 쿠폰 '받기'는 쿠폰 주인만, '승인' 메일은 운영자만 부를 수 있어요
  const caller = await whoIs(req);
  if (!caller) return reply({ ok: false, reason: "login" }, 401);

  const { data: c, error: ce } = await SB.from("coupons").select("*").eq("id", id).maybeSingle();
  if (ce) { console.error(ce); return reply({ ok: false, reason: "db" }, 500); }
  if (!c) return reply({ ok: false, reason: "nothing to send" }); // 쿠폰이 있는지 없는지 알려 주지 않아요
  if (action === "request" && c.user_id !== caller.id) return reply({ ok: false, reason: "nothing to send" });
  if (action === "approved" && !(await isAdmin(caller.id))) return reply({ ok: false, reason: "nothing to send" });
  let col = "", toMember = false;
  if (action === "request" && c.source === "referral" && c.status === "pending" && c.requested_at && !c.mailed_request_at) col = "mailed_request_at";
  else if (action === "review" && c.source === "likes" && c.status === "pending" && !c.mailed_request_at) col = "mailed_request_at";
  else if (action === "approved" && c.status === "approved" && !c.mailed_at) { col = "mailed_at"; toMember = true; }
  else if (action === "auto" && c.source === "followers" && c.status === "used" && !c.mailed_at) { col = "mailed_at"; toMember = true; }
  else return reply({ ok: false, reason: "nothing to send" });

  // 먼저 '보냄'으로 표시해서 동시에 불려도 한 번만 보내요 (실패하면 되돌려요)
  const { data: claimed } = await SB.from("coupons").update({ [col]: new Date().toISOString() }).eq("id", id).is(col, null).select("id");
  if (!claimed || !claimed.length) return reply({ ok: false, reason: "already sent" });

  const { data: u } = await SB.auth.admin.getUserById(c.user_id);
  const email = u?.user?.email || "";
  const { data: m } = await SB.from("members").select("nickname").eq("id", c.user_id).maybeSingle();
  const { data: ms } = await SB.from("memberships").select("ends_on").eq("user_id", c.user_id).maybeSingle();
  const nick = m?.nickname || "회원";
  const what = c.source === "referral" ? "친구 10명 초대" : c.source === "likes" ? (/W/.test(c.period || "") ? "주간 좋아요 1등" : `${monthKo(c.period)}좋아요 1등`) : c.source === "gift" ? `ZONE 선물${c.note && c.note !== "운영자 선물" ? ` (${c.note})` : ""}` : `${monthKo(c.period)}팔로워 1등`;

  const year = (c.days || 30) >= 365;
  const LEN = year ? "1년" : "1개월";
  const PL = PLANS[c.plan as string] || PLANS.coach; // 좋아요 1등 = 모임 멤버십(79,000원) · 나머지 = 코칭(99,000원)
  const VAL = year ? `${(Number(PL.price.replace(/\D/g, "")) * 12).toLocaleString("ko-KR")}원` : PL.price; // 1년권 = 한 달 값 × 12
  const PBEN: [string, string[]] = c.plan === "meet" ? ["멤버 혜택", [BEN[1][0]]] : BEN;
  const mails: Mail[] = [];
  if (toMember && email) {
    if (action === "auto") {
      mails.push({ to: email, subject: `[ZONE] 👑 ${what} 축하해요! 코칭 멤버십 1개월 무료`,
        title: `👑 ${nick}님, ${what} 축하해요!`,
        lead: `ZONE 코칭 멤버십(월 ${PRICE})을 1개월 무료로 드려요.\n쿠폰이 자동으로 사용돼서 오늘부터 바로 멤버예요.`,
        box: [["받은 이유", `${what}${c.note ? ` · ${c.note}` : ""}`], ["멤버 기간", `오늘부터 ${ms?.ends_on || ""}까지`], ["혜택 가치", `${PRICE} 상당`]],
        list: BEN, button: "ZONE 앱 열기",
        foot: "모임 · 피드백 일정은 이 이메일로 안내드려요." });
    } else {
      mails.push({ to: email, subject: `[ZONE] 🎟️ ${PL.name} ${LEN} 무료 쿠폰이 도착했어요`,
        title: `🎟️ ${nick}님, ${LEN} 무료 쿠폰이 도착했어요!`,
        lead: `ZONE ${PL.name} ${LEN} 무료 쿠폰(${VAL} 상당)을 드려요.\n원할 때 사용하면 그날부터 ${year ? "1년(365일)" : "30일"} 동안 멤버예요.`,
        box: [["받은 이유", what + (c.note && (c.source === "likes" || c.source === "followers") ? ` · ${c.note}` : "")], ["쿠폰 기간", year ? "1년권 (365일)" : "1개월권 (30일)"], ["쓰는 방법", "앱 → 나 → 친구 초대 → 쿠폰함 → [사용하기]"], ["혜택 가치", `${VAL} 상당`]],
        list: PBEN, button: "쿠폰 쓰러 가기",
        foot: "이 메일은 ZONE에서 쿠폰을 받으신 분께 보내 드렸어요." });
    }
  }
  const ask = col === "mailed_request_at";
  mails.push({ to: OWNER,
    subject: ask ? `[ZONE 운영자] 쿠폰 승인해 주세요 · ${nick} · ${what}` : `[ZONE 운영자] ${nick}님에게 ${action === "auto" ? "무료 멤버십 시작" : "쿠폰 도착"} 메일을 보냈어요`,
    title: ask ? "🛡️ 쿠폰 승인 요청이 왔어요" : `🛡️ ${nick}님에게 쿠폰 메일을 보냈어요`,
    lead: ask ? "확인하고 승인해 주세요. 승인하면 회원에게 메일이 가요." : "회원에게 이메일로 모임 · 피드백 일정을 안내해 주세요.",
    box: [["회원", `${nick}${email ? ` (${email})` : ""}`], ["쿠폰", `${what}${c.note ? ` · ${c.note}` : ""} · ${PL.name} ${LEN}권 (${VAL} 상당)`], ["상태", c.status === "pending" ? "승인 대기" : c.status === "used" ? "자동 사용됨" : "승인됨"], ...(ms?.ends_on ? [["멤버 끝나는 날", ms.ends_on] as [string, string]] : [])],
    button: ask ? "앱에서 승인하기" : "ZONE 앱 열기",
    foot: ask ? "앱 → 나 → 멤버십 관리 → 쿠폰 승인 대기" : "운영자에게만 보내는 사본이에요." });

  const tx = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: USER, pass: PASS } });
  try {
    for (const x of mails) { const r = render(x); await tx.sendMail({ from: `"ZONE 존" <${USER}>`, to: x.to, subject: x.subject, text: r.text, html: r.html }); }
  } catch (e) {
    await SB.from("coupons").update({ [col]: null }).eq("id", id); // 다음에 다시 보낼 수 있게
    console.error(e);
    return reply({ ok: false, reason: "mail failed" }, 500);
  }
  return reply({ ok: true, sent: mails.length });
});
