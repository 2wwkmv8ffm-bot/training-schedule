// 💳 ZONE 토스페이먼츠 정기결제(빌링) — 수파베이스 Edge Function (이름: toss-billing)
//   issue      : 카드 등록(authKey) → 토스에서 billingKey 발급 → 저장 + 첫 결제 + 멤버십 시작
//   cancel     : 회원이 정기결제 해지 (다음 달부터 청구 안 함 · 남은 기간 멤버십 유지)
//   charge-due : (스케줄/cron 전용) 오늘 결제일인 회원을 billingKey 로 자동 청구 → 멤버십 연장
// 필요한 비밀값 (수파베이스 → Edge Functions → Secrets 에 넣어요. 코드·채팅에 적지 않아요):
//   TOSS_SECRET_KEY  : 토스페이먼츠 '시크릿키' (test_sk_... / live_sk_...)
//   CRON_SECRET      : charge-due 를 부를 때 쓰는 임의 비밀문자 (스케줄과 동일 값)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY : 자동 주입(또는 SUPABASE_SECRET_KEYS)
import { createClient } from "jsr:@supabase/supabase-js@2";

function serverKey(): string {
  try { const j = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); const k = j.default || Object.values(j)[0]; if (k) return String(k); } catch { /* 없음 */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
const SB = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), { auth: { persistSession: false, autoRefreshToken: false } });
const TOSS_SECRET = Deno.env.get("TOSS_SECRET_KEY") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const TOSS = "https://api.tosspayments.com/v1/billing";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret" };
const reply = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

// 금액·이름은 서버가 정해요 (앱에서 보낸 금액을 그대로 믿지 않아요 — 조작 방지)
const PLANS: Record<string, { name: string; amount: number }> = {
  meet:    { name: "ZONE 모임 멤버십",   amount: 79000 },
  coach:   { name: "ZONE 코칭 멤버십",   amount: 99000 },
  private: { name: "ZONE 프라이빗 코칭", amount: 199000 },
};
const DAYS = 30; // 1개월 = 30일 연장
const tossAuth = () => "Basic " + btoa(TOSS_SECRET + ":");
const orderId = (uid: string) => `zone_${uid.replace(/-/g, "").slice(0, 16)}_${Date.now()}`;

async function whoIs(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await SB.auth.getUser(token);
  return data?.user || null;
}

// billingKey 로 한 번 결제하고, 성공하면 멤버십을 DAYS 만큼 연장해요 (실패하면 기록만)
async function chargeOnce(row: { user_id: string; billing_key: string; customer_key: string; plan: string; amount: number }) {
  const oid = orderId(row.user_id);
  const plan = PLANS[row.plan] || PLANS.coach;
  try {
    const res = await fetch(`${TOSS}/${row.billing_key}`, {
      method: "POST",
      headers: { Authorization: tossAuth(), "Content-Type": "application/json" },
      body: JSON.stringify({ customerKey: row.customer_key, amount: row.amount, orderId: oid, orderName: plan.name }),
    });
    const body = await res.json();
    if (!res.ok || body.status !== "DONE") {
      await SB.from("billing_payments").insert({ user_id: row.user_id, order_id: oid, amount: row.amount, plan: row.plan, status: "failed", error: String(body.message || body.code || res.status) });
      return { ok: false, reason: body.message || "charge failed" };
    }
    // 결제 성공 → 멤버십 연장 (기존 함수 재사용) + 다음 결제일 +30일
    const { data: ends } = await SB.rpc("zone_add_days_plan", { target: row.user_id, n: DAYS, p: row.plan });
    const next = new Date(Date.now() + DAYS * 864e5).toISOString().slice(0, 10);
    await SB.from("billing_keys").update({ next_charge_on: next, updated_at: new Date().toISOString() }).eq("user_id", row.user_id);
    await SB.from("billing_payments").insert({ user_id: row.user_id, order_id: oid, amount: row.amount, plan: row.plan, status: "done", approved_at: new Date().toISOString() });
    return { ok: true, ends_on: ends, next_charge_on: next };
  } catch (e) {
    await SB.from("billing_payments").insert({ user_id: row.user_id, order_id: oid, amount: row.amount, plan: row.plan, status: "failed", error: String(e) });
    return { ok: false, reason: "charge error" };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!TOSS_SECRET) return reply({ ok: false, reason: "setup" }, 400);
  let b: any = {};
  try { b = await req.json(); } catch { return reply({ ok: false, reason: "bad body" }, 400); }
  const action = String(b.action || "");

  // 1) 카드 등록 → 빌링키 발급 + 첫 결제
  if (action === "issue") {
    const user = await whoIs(req);
    if (!user) return reply({ ok: false, reason: "login" }, 401);
    const authKey = String(b.authKey || ""), customerKey = String(b.customerKey || "");
    const plan = PLANS[b.plan] ? String(b.plan) : "coach";
    if (!authKey || !customerKey) return reply({ ok: false, reason: "bad body" }, 400);
    // authKey → billingKey (토스)
    let bk: any;
    try {
      const res = await fetch(`${TOSS}/authorizations/${authKey}`, {
        method: "POST", headers: { Authorization: tossAuth(), "Content-Type": "application/json" },
        body: JSON.stringify({ customerKey }),
      });
      bk = await res.json();
      if (!res.ok || !bk.billingKey) return reply({ ok: false, reason: bk.message || "billingKey failed" }, 400);
    } catch (e) { return reply({ ok: false, reason: "toss error", detail: String(e) }, 502); }
    const amount = PLANS[plan].amount;
    const card = bk.card || {};
    // 저장(업서트) — 한 사람당 하나
    await SB.from("billing_keys").upsert({
      user_id: user.id, customer_key: customerKey, billing_key: bk.billingKey, plan, amount,
      status: "active", card_company: card.company || null, card_last4: (card.number || "").replace(/\D/g, "").slice(-4) || null,
      updated_at: new Date().toISOString(), canceled_at: null,
    }, { onConflict: "user_id" });
    // 첫 결제 바로 진행
    const r = await chargeOnce({ user_id: user.id, billing_key: bk.billingKey, customer_key: customerKey, plan, amount });
    if (!r.ok) return reply({ ok: false, reason: r.reason || "charge failed" }, 402);
    return reply({ ok: true, plan, ends_on: r.ends_on, next_charge_on: r.next_charge_on });
  }

  // 2) 해지 (다음 달부터 청구 안 함 · 남은 기간은 유지)
  if (action === "cancel") {
    const user = await whoIs(req);
    if (!user) return reply({ ok: false, reason: "login" }, 401);
    await SB.from("billing_keys").update({ status: "canceled", canceled_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("user_id", user.id);
    return reply({ ok: true });
  }

  // 3) 자동청구 (cron 전용) — 오늘이 결제일인 active 회원을 모두 청구
  if (action === "charge-due") {
    if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return reply({ ok: false, reason: "forbidden" }, 403);
    const today = new Date().toISOString().slice(0, 10);
    const { data: due } = await SB.from("billing_keys").select("user_id,billing_key,customer_key,plan,amount").eq("status", "active").lte("next_charge_on", today);
    let ok = 0, fail = 0;
    for (const row of (due || [])) { const r = await chargeOnce(row as any); r.ok ? ok++ : fail++; }
    return reply({ ok: true, charged: ok, failed: fail, total: (due || []).length });
  }

  return reply({ ok: false, reason: "unknown action" }, 400);
});
