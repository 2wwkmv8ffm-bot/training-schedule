// ❤️ 심박 존 Z1~Z5 — 색, 최대심박 %, 운동자각도(RPE), 자세한 설명, 최대심박 계산기
// 앱 어디서든 window.ZONE 으로 같은 색·기준을 써요.
(function () {
  const Z = [
    { z: 1, name: "회복", color: "#6ea8f7", fg: "#fff", pct: [50, 60], rpe: "1–2", talk: "노래도 부를 수 있어요",
      feel: "걷기~아주 느린 조깅. 숨이 전혀 차지 않고 하루 종일 할 수 있을 것 같은 느낌.",
      good: ["혈액순환이 늘어 근육에 쌓인 피로물질·염증을 빨리 치워요 → 다음 날 회복이 빨라져요.",
        "관절·힘줄에 부담이 거의 없어 부상 위험 없이 움직임을 유지해요.",
        "워밍업·쿨다운으로 심박을 서서히 올리고 내려 심장에 무리가 없어요.",
        "초보는 이 강도만으로도 심폐 기능이 좋아지기 시작해요."],
      when: "힘든 훈련 다음 날, 워밍업·쿨다운, 회복 주." },
    { z: 2, name: "지구력 (기초)", color: "#36b374", fg: "#fff", pct: [60, 70], rpe: "3–4", talk: "문장으로 대화가 돼요",
      feel: "편안하지만 운동하는 느낌. 코로 숨쉬기가 가능하고 1~3시간도 버틸 수 있는 강도.",
      good: ["미토콘드리아(세포 속 에너지 공장)가 늘고 커져서 같은 속도를 더 적은 힘으로 낼 수 있어요.",
        "모세혈관이 촘촘해져 근육에 산소가 더 잘 전달돼요.",
        "지방을 연료로 쓰는 능력이 좋아져 탄수화물(글리코겐)을 아끼고, 장거리 후반에 '벽'에 덜 부딪혀요.",
        "심장이 한 번에 뿜는 피의 양(1회 박출량)이 늘어 안정시 심박이 내려가요.",
        "힘줄·인대·뼈가 천천히 튼튼해져 고강도를 버틸 몸이 만들어져요.",
        "피로가 적어서 많이 쌓을 수 있어요 — 80/20에서 '80'의 대부분이 이 존이에요."],
      when: "주간 훈련의 대부분. 이지 런, 롱런, 지구력 라이딩·수영." },
    { z: 3, name: "템포", color: "#eabf4a", fg: "#422006", pct: [70, 80], rpe: "5–6", talk: "짧은 문장만 가능해요",
      feel: "'편하게 힘든' 느낌. 집중해야 유지되고 1시간 정도 버틸 수 있어요.",
      good: ["풀코스 완주·장거리 철인의 레이스 강도 — 그 페이스에 몸과 보급을 적응시켜요.",
        "근지구력(오래 힘을 내는 근육 능력)이 좋아져요.",
        "Z2보다 효율적으로 지구력 자극을 주지만, 피로도 꽤 쌓여요.",
        "주의: 매일 이 강도로 하면 '어중간한 피로'만 쌓여요 (회색 지대). 계획된 날에만!"],
      when: "지속주, 자전거 템포·스윗스팟." },
    { z: 4, name: "역치", color: "#ee8a42", fg: "#fff", pct: [80, 90], rpe: "7–8", talk: "몇 단어만 겨우",
      feel: "힘들지만 통제되는 강도. 20~60분 레이스 느낌. 숨이 거칠고 집중이 필요해요.",
      good: ["젖산 역치가 올라가요 → 젖산이 쌓이기 시작하는 속도가 빨라져 '빠른 속도를 더 오래' 유지해요.",
        "몸이 젖산을 다시 연료로 쓰고 치우는 능력이 좋아져요.",
        "5K~하프 레이스 기록 향상에 가장 직접적인 존이에요.",
        "FTP(자전거)·CSS(수영)가 오르는 핵심 자극이에요.",
        "회복에 48시간 정도 필요해서 주 1~2회가 적당해요."],
      when: "템포런·크루즈 인터벌, 마라톤 페이스, FTP 역치 인터벌, CSS 세트, 노르웨이 더블 역치." },
    { z: 5, name: "최대 (VO2max)", color: "#dd4a62", fg: "#fff", pct: [90, 100], rpe: "9–10", talk: "말할 수 없어요",
      feel: "거의 전력. 3~8분이면 한계가 와요. 숨이 턱까지 차요.",
      good: ["VO2max(몸이 쓸 수 있는 산소의 최대량)가 올라가요 → 지구력의 '천장'이 높아져요.",
        "심장이 최대로 펌프질하며 심장 근육 자체가 강해져요.",
        "빠른 근섬유를 쓰는 법을 배워 스피드·스퍼트·언덕 대응력이 좋아져요.",
        "러닝 경제성(같은 속도를 더 적은 산소로)이 좋아져요.",
        "피로·부상 위험이 가장 커서 주 1회, 짧게 끊어서(인터벌) 해요."],
      when: "VO2max 인터벌(3~5분), R 반복, 스프린트, 언덕 반복." },
  ];
  const colors = Z.map((x) => x.color);
  const KEY = "zone.maxHr";

  function profile() { try { return window.TS && TS.getProfile ? TS.getProfile() : null; } catch (e) { return null; } }

  // ⚠️ 건강·안전 동의 (앱스토어 1.4.1) — 훈련 계획·심박 존을 처음 열 때 한 번, "확인했어요"를 눌러야 열려요
  const HEALTH_KEY = "zone.healthAck";
  const healthOk = () => { try { return localStorage.getItem(HEALTH_KEY) === "1"; } catch (e) { return false; } };
  function healthGate(cb) {
    if (healthOk()) { cb(); return; }
    let d = document.getElementById("healthDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "healthDlg"; document.body.appendChild(d); }
    d.innerHTML = `<div style="padding:20px;display:grid;gap:14px;max-width:420px">
      <b style="font-size:18px">시작하기 전에 꼭 읽어 주세요</b>
      <div style="font-size:14.5px;line-height:1.65;color:var(--text)">
        <p style="margin:0 0 10px"><b>ZONE의 훈련 안내는 의학적 조언이 아니에요.</b> 일반적인 운동 정보예요.</p>
        <p style="margin:0 0 10px">특히 <b>고강도 운동(Z4·Z5·인터벌·전력 질주)</b>은 몸에 큰 부담을 줘요. 아래에 해당하면 <b>시작 전에 꼭 의사와 상의</b>하세요.</p>
        <ul style="margin:0 0 10px;padding-left:18px">
          <li>심장 질환·고혈압·당뇨가 있거나 가슴 통증을 겪은 적이 있어요</li>
          <li>임신 중이거나 수술·부상에서 회복 중이에요</li>
          <li>오랫동안 운동을 안 했거나 처음 시작해요</li>
        </ul>
        <p style="margin:0">운동 중 <b>가슴 통증·어지러움·숨이 비정상적으로 참·관절 통증</b>이 있으면 <b>바로 멈추세요.</b></p>
      </div>
      <label class="check" style="font-size:13.5px;display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="healthChk" style="margin-top:3px" /> <span>위 내용을 읽었고, 내 건강 상태에 맞게 스스로 판단해 운동하겠습니다.</span></label>
      <div class="actions"><div class="right" style="display:flex;gap:8px;justify-content:flex-end">
        <button type="button" id="healthNo">닫기</button>
        <button type="button" class="primary" id="healthYes" disabled style="padding:10px 20px">확인했어요</button></div></div>
    </div>`;
    const chk = d.querySelector("#healthChk"), yes = d.querySelector("#healthYes");
    chk.onchange = () => { yes.disabled = !chk.checked; };
    d.querySelector("#healthNo").onclick = () => d.close();
    yes.onclick = () => { try { localStorage.setItem(HEALTH_KEY, "1"); } catch (e) { /* 무시 */ } d.close(); cb(); };
    if (!d.open) d.showModal();
  }
  if (window.TS) { TS.healthGate = healthGate; TS.healthOk = healthOk; }

  // 최대심박: 직접 입력(문진표·계산기) → 나이로 추정(208 − 0.7 × 나이)
  function maxHr() {
    const p = profile() || {};
    const m = +p.maxHr || +(localStorage.getItem(KEY) || 0);
    if (m) return { v: m, measured: true };
    if (+p.age) return { v: Math.round(208 - 0.7 * +p.age), measured: false };
    return null;
  }
  const bpm = (z, max) => { const r = Z[z - 1].pct; return `${Math.round((max * r[0]) / 100)}–${Math.round((max * r[1]) / 100)}bpm`; };
  // 🎯 심박 존에 맞는 속도: 달리기 "5:52~5:35/km" · 자전거 "150~175W" · 수영 "2:10~2:05/100m" (문진표 기록 기준, 기록이 없으면 빈 글자)
  const SP = { 러닝: "run", 사이클: "bike", 수영: "swim", run: "run", bike: "bike", swim: "swim" };
  const f5 = (sec) => f1(Math.round(sec / 5) * 5), f1 = (sec) => { const t = Math.round(sec); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  const FT = [[0.4, 0.55], [0.56, 0.75], [0.76, 0.9], [0.91, 1.05], [1.06, 1.2]];
  function target(cat, lo, hi, body) {
    const E = window.TS && TS.E, p = profile(), sp = SP[cat]; hi = hi || lo;
    if (!E || !p || !sp || !(lo >= 1 && hi <= 5)) return "";
    try {
      if (sp === "bike") { const B = E.bikeInfo(p); if (!B || !B.ftp) return ""; const f = Math.max(60, B.ftp - 20), w = (v) => Math.round((f * v) / 5) * 5; return `${w(FT[lo - 1][0])}~${w(FT[hi - 1][1])}W`; } // 훈련의 와트와 같은 기준(FTP − 20W)
      if (sp === "swim") { const S = E.swimInfo(p); if (!S || !S.css) return ""; const c = S.css, b = [[c + 25, c + 13], [c + 12, c + 5], [c + 5, c + 2], [c + 2, c - 2], [c - 2, c - 6]]; return `${f1(b[lo - 1][0])}~${f1(b[hi - 1][1])}/100m`; }
      const R = E.runInfo(p); if (!R || !R.E) return "";
      let slow = E.zonePace(R, lo)[0], fast = E.zonePace(R, hi)[1]; // 다니엘스 표 (engine.js zonePace)
      const F = /\((5K|10K|하프) 느낌\)/.exec(String(body || "")); // 파틀렉 "10K 느낌" → 내 10K 속도
      if (F) { const v = R.pred[F[1]] / { "5K": 5, "10K": 10, 하프: 21.097 }[F[1]]; return `${f5(v * 1.025)}~${f5(v * 0.975)}/km`; }
      // 글에 'T 페이스'처럼 속도 이름이 적혀 있으면 그 속도에 딱 맞게
      const L = [...new Set([...String(body || "").split(/ — 사이 회복|, 사이/)[0].matchAll(/(?:^|[^A-Za-z])([EMTIR])(?= 페이스|\s*→\s*[EMTIR]| 빠른 쪽| ~ [MTIR] )/g)].map((x) => x[1]))];
      if (L.length) { const q = L.map((k) => (k === "E" ? (/E(?: 페이스)? 빠른 쪽/.test(body) ? [R.E[0], R.E[0]] : R.E) : [R[k] * 0.975, R[k] * 1.025])); slow = Math.max(...q.map((x) => x[1])); fast = Math.min(...q.map((x) => x[0])); if (slow - fast < 10) slow = fast + 15; }
      if (fast > 600 && hi === 1) return "빠르게 걷기";
      return `${slow > 600 ? "걷기" : f5(slow)}~${f5(fast)}/km`;
    } catch (e) { return ""; }
  }
  // 달리기는 다니엘스 심박(engine.js RUN_HR), 나머지는 위 Z의 pct. 달리기만 하는 사람은 존 가이드도 다니엘스 기준으로 보여 줘요
  const runHr = (z) => (window.TS && TS.E && TS.E.RUN_HR ? TS.E.RUN_HR : Z.map((x) => x.pct))[z - 1];
  const sports = () => { const p = profile() || {}; return window.TS && TS.discsOf && p.sport ? TS.discsOf(p.sport) : []; };
  const pctOf = (z) => { const m = sports(); return m.length === 1 && m[0] === "run" ? runHr(z) : Z[z - 1].pct; };
  const bpmOf = (r, max) => `${Math.round((max * r[0]) / 100)}–${Math.round((max * r[1]) / 100)}bpm`;
  // 달리기 글 한 줄의 심박 [최대심박 %, 힘든 정도]: 속도 이름(E·M·T·I)이나 대회 느낌이 적혀 있으면 그 속도, 없으면 그 존(lo~hi)
  const HRL = { E: [65, 79, "3~4"], R: [90, 100, "9~10"], M: [80, 88, "6~7"], T: [88, 92, "7~8"], I: [95, 100, "9~10"], 하프: [85, 90, "7"], "10K": [90, 94, "8"], "5K": [95, 100, "9"] };
  function hrOf(body, lo, hi) {
    const t = String(body || "").split(/ — 사이 회복|, 사이/)[0], F = /\((5K|10K|하프) 느낌\)/.exec(t); if (F) return HRL[F[1]];
    const L = [...new Set([...t.matchAll(/(?:^|[^A-Za-z])([EMTIR]) 페이스/g)].map((x) => x[1]))];
    if (L.length === 1) return L[0] === "E" && /E(?: 페이스)? 빠른 쪽/.test(t) ? [74, 79, "4~5"] : HRL[L[0]];
    return lo ? [runHr(lo)[0], runHr(hi || lo)[1], `${Z[lo - 1].rpe.split(/[–-]/)[0]}~${Z[(hi || lo) - 1].rpe.split(/[–-]/).pop()}`] : null;
  }
  const zoneOfSession = (s) => {
    const m = /\bZ(\d)/.exec(((s && s.notes) || "").split("\n")[0] || "");
    if (m) return +m[1];
    return { 낮음: 2, 보통: 3, 높음: 4 }[s && s.intensity] || null;
  };
  // 오늘 훈련 카드에 넣는 한 줄: 어떤 존 · 최대심박 몇 % (몇 bpm) · RPE
  function guideLine(z) {
    if (!z) return "";
    const x = Z[z - 1], M = maxHr();
    return `<div class="zguide" style="border-left-color:${x.color}">
      <b style="color:${x.color}">Z${z} ${x.name}</b> · 최대심박 <b>${x.pct[0]}–${x.pct[1]}%</b>${M ? ` <b>(${bpm(z, M.v)})</b>` : ""} · 운동자각도 <b>RPE ${x.rpe}</b>
      <br><span class="hint">${x.talk} — ${x.feel.split(".")[0]}.</span>
      <button type="button" class="link" data-zguide="${z}" style="font-size:12px">${M ? "존 설명 보기 ›" : "최대심박 넣고 bpm으로 보기 ›"}</button></div>`;
  }
  const legend = () => `<div class="zlegend">${Z.map((x) => `<span><i style="background:${x.color}"></i>Z${x.z} ${x.name.split(" ")[0]}</span>`).join("")}</div>`;

  function openGuide(focus) {
    let d = document.getElementById("zoneDlg");
    if (!d) { d = document.createElement("dialog"); d.id = "zoneDlg"; document.body.appendChild(d); d.onclick = (e) => { if (e.target === d) d.close(); }; }
    const p = profile() || {};
    const mine = sports(), mix = mine.length > 1; // 종목이 여러 개면 달리기 줄에만 달리기 심박을 따로 적어요
    const aim = (z) => { const t = [["run", "러닝"], ["bike", "사이클"], ["swim", "수영"]].filter(([k]) => mine.includes(k)).map(([k, c]) => { const v = target(k, z); return v ? `<i>${TS.spIco ? TS.spIco(c) : ""}${v}${k === "run" && mix ? ` <small>심박 ${runHr(z).join("~")}%</small>` : ""}</i>` : ""; }).join(""); return t ? `<em>${t}</em>` : ""; };
    const draw = (open) => {
      const M = maxHr();
      d.innerHTML = `<div style="padding:18px;display:grid;gap:12px;max-height:88vh;overflow:auto">
        <div class="spread"><b style="font-size:17px">심박 존 가이드</b><button type="button" class="link" data-zc="x" style="font-size:20px">✕</button></div>
        <div class="card" style="margin:0">
          <div class="eyebrow" style="margin:0 0 6px">내 최대심박</div>
          <div style="display:flex;gap:8px;align-items:center"><input id="zMax" type="number" inputmode="numeric" placeholder="예: 190" value="${M && M.measured ? M.v : ""}" style="flex:1" />
            <span>bpm</span><button type="button" class="primary" data-zc="save">계산</button></div>
          <p class="hint" style="margin:8px 0 0">${M ? (M.measured ? `최대심박 <b>${M.v}bpm</b> 기준이에요.` : `나이(${p.age}세)로 추정한 <b>${M.v}bpm</b> 기준이에요 (208 − 0.7 × 나이). 직접 재면 더 정확해요.`) : "최대심박이나 나이를 넣으면 존별 심박수를 계산해 드려요."}
            <br>모르면: 충분히 워밍업 후 3분 오르막 전력 달리기를 2번 — 두 번째 끝의 최고 심박이 최대심박에 가까워요. (건강에 문제가 있으면 하지 마세요)</p>
          ${M ? `<div class="ztable">${Z.map((x) => `<div style="border-left:6px solid ${x.color}"><b>Z${x.z} ${x.name.split(" (")[0]}</b><span>${pctOf(x.z).join("–")}%</span><b>${bpmOf(pctOf(x.z), M.v)}</b><span>RPE ${x.rpe}</span>${aim(x.z)}</div>`).join("")}</div>
          <div class="eyebrow" style="margin:12px 0 6px">지금 심박은 몇 존?</div>
          <div style="display:flex;gap:8px;align-items:center"><input id="zNow" type="number" inputmode="numeric" placeholder="운동 중 심박 예: 150" style="flex:1" /><span>bpm</span></div>
          <p id="zNowOut" class="hint" style="margin:6px 0 0">시계에 보이는 심박을 넣으면 어느 존인지 알려드려요.</p>` : ""}
        </div>
        ${Z.map((x) => `<details class="zcard" ${open === x.z || !open ? "open" : ""} style="border-left:6px solid ${x.color}">
          <summary><b>Z${x.z} · ${x.name}</b> <span class="hint">최대심박 ${pctOf(x.z).join("–")}%${M ? ` · ${bpmOf(pctOf(x.z), M.v)}` : ""} · RPE ${x.rpe}</span></summary>
          ${M ? "" : aim(x.z)}<p style="margin:8px 0 4px"><b>느낌</b> — ${x.feel} (${x.talk})</p>
          <p style="margin:8px 0 4px"><b>이 존에서 좋아지는 것</b></p>
          <ul style="margin:0;padding-left:18px;line-height:1.7">${x.good.map((g) => `<li>${g}</li>`).join("")}</ul>
          <p style="margin:8px 0 0"><b>언제 하나요</b> — ${x.when}</p></details>`).join("")}
        <p class="hint" style="margin:0">운동자각도(RPE): 1 = 거의 안 힘듦, 10 = 최대로 힘듦. 심박은 더위·탈수·피로·카페인에 따라 5~10bpm 오르내려요. 심박과 느낌이 다르면 느낌(RPE)을 우선하세요.</p>
        <div style="background:var(--panel2);border-radius:12px;padding:12px 14px;font-size:12.5px;line-height:1.7;color:var(--muted)">
          <b>출처 · 참고 자료</b><br>
          이 심박 존·최대심박 정보는 아래 공신력 있는 자료를 바탕으로 해요.
          <ul style="margin:6px 0 0;padding-left:18px">
            <li>미국심장협회(AHA) — 목표 심박수: <a href="https://www.heart.org/en/healthy-living/fitness/fitness-basics/target-heart-rates" target="_blank" rel="noopener">heart.org</a></li>
            <li>최대심박 추정 공식(208 − 0.7 × 나이) — Tanaka 등, 2001: <a href="https://pubmed.ncbi.nlm.nih.gov/11153730/" target="_blank" rel="noopener">pubmed.ncbi.nlm.nih.gov</a></li>
            <li>세계보건기구(WHO) — 신체활동 지침: <a href="https://www.who.int/news-room/fact-sheets/detail/physical-activity" target="_blank" rel="noopener">who.int</a></li>
          </ul>
        </div>
        <details class="note disc-fold" style="margin:0;padding:8px 12px;font-size:12.5px;background:none;border:1px solid var(--line2);color:var(--muted)"><summary>의학적 조언이 아니에요</summary><div style="margin-top:8px;line-height:1.6">고강도 존(Z4·Z5)은 부담이 커요. 건강 문제가 있거나 처음이라면 시작 전 의사와 상의하고, 운동 중 이상이 있으면 바로 멈추세요.</div></details>
      </div>`;
      d.querySelector('[data-zc="x"]').onclick = () => d.close();
      const now = d.querySelector("#zNow");
      if (now) now.oninput = () => {
        const h = +now.value, out = d.querySelector("#zNowOut");
        if (!(h >= 40 && h <= 240) || !M) { out.textContent = "시계에 보이는 심박을 넣으면 어느 존인지 알려드려요."; return; }
        const pc = (h / M.v) * 100;
        const at = (f) => Z.find((q) => pc < f(q.z)[1]) || Z[4], x = pc < 50 ? null : at(pctOf), rz = mix && mine.includes("run") && x ? at(runHr) : x; // 달리기만 다르면 같이 알려 줘요
        out.innerHTML = x ? `<b style="color:${x.color}">Z${x.z} ${x.name}</b> — 최대심박의 ${Math.round(pc)}% · RPE ${x.rpe}. ${rz.z !== x.z ? `달리기로는 <b>Z${rz.z}</b>예요. ` : ""}${x.good[0]}`
          : `최대심박의 ${Math.round(pc)}% — Z1보다 낮은 휴식 수준이에요.`;
      };
      d.querySelector('[data-zc="save"]').onclick = async () => {
        const v = +d.querySelector("#zMax").value;
        if (!(v >= 120 && v <= 230)) { d.querySelector("#zMax").focus(); return; }
        try { localStorage.setItem(KEY, String(v)); } catch (e) { /* 무시 */ }
        if (window.TS && TS.updateProfile) await TS.updateProfile({ maxHr: String(v) });
        draw(open);
        window.dispatchEvent(new Event("ts:sessions")); // 홈 카드 bpm 다시 그리기
      };
    };
    draw(focus);
    if (!d.open) d.showModal();
  }
  // 어디서든 data-zguide 버튼을 누르면 가이드 열기
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-zguide]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    healthGate(() => openGuide(+b.dataset.zguide || 0));
  }, true);

  // ⚖️ Z1~Z5 비율 막대: rows = [{ n: 이름, z: [5개 숫자(분이나 %)], on: 굵게 }] → 이름 | 막대 | 34 / 50 / 9 / 5 / 2 (합이 늘 100)
  function pct5(z) {
    const t = z.reduce((a, b) => a + b, 0) || 1, v = z.map((x) => (x / t) * 100), f = v.map(Math.floor); let d = 100 - f.reduce((a, b) => a + b, 0);
    v.map((x, i) => [x - f[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (d > 0) { f[i]++; d--; } }); return f;
  }
  const zSeg = (q) => `<div class="zr-b">${q.map((v, i) => (v ? `<i style="flex:${v} 1 0;background:${colors[i]}"></i>` : "")).join("")}</div>`;
  const zRows = (rows) => rows.map((r) => { const q = pct5(r.z); return `<div class="zr${r.on ? " on" : ""}${r.n ? "" : " nn"}" role="img" aria-label="${r.n ? r.n + " " : ""}${q.map((v, i) => `Z${i + 1} ${v}%`).join(", ")}">${r.n ? `<em>${r.n}</em>` : ""}${zSeg(q)}<span>${q.join(" / ")}</span></div>`; }).join("");
  const zKey = () => `<div class="zr-k no-easy">${colors.map((c, i) => `<span><i style="background:${c}"></i>Z${i + 1}</span>`).join("")}</div>`;
  // 훈련 하나: 막대 + 존마다 몇 분 (쉬는 구간은 가장 쉬운 Z1에) · btn = 오른쪽 끝에 붙일 버튼
  function sessBar(steps, sport, lvl, ride, btn, total) { // total = 위에 적힌 총 시간(분)
    const z = [0, 0, 0, 0, 0];
    if (ride && ride.segs && window.BIKELIB) { const T = window.BIKELIB.total(ride.segs); window.BIKELIB.zones(ride.segs).forEach((p, i) => { z[Math.min(4, i)] += (p * T) / 100; }); }
    else { const G = window.GRAPH && window.GRAPH.build(steps, sport, lvl); if (!G) return btn || ""; G.blocks.forEach((b) => { z[b.rest ? 0 : Math.max(1, Math.min(5, Math.ceil(b.lv - 0.5))) - 1] += b.m; }); }
    if (z.reduce((a, b) => a + b, 0) < 1) return btn || "";
    const left = total - z.reduce((a, b) => a + (b >= 0.5 ? Math.round(b) : 0), 0); // 수영은 세트 사이 쉬는 시간과 반올림 때문에 1~5분 모자라요 → 가장 쉬운 Z1에 더해 총 시간과 맞춰요
    if (left && Math.abs(left) <= 8 && z[0] >= 0.5 && Math.round(z[0]) + left > 0) z[0] = Math.round(z[0]) + left;
    return `<div class="zr-s no-easy">${zSeg(pct5(z))}<div class="zr-m">${z.map((v, i) => (v >= 0.5 ? `<span><i style="background:${colors[i]}"></i>Z${i + 1} <b>${Math.round(v)}분</b></span>` : "")).join("")}${btn || ""}</div></div>`;
  }

  window.ZONE = { zRows, zKey, sessBar, list: Z, colors, maxHr, bpm, bpmOf, pctOf, runHr, target, hrOf, zoneOfSession, guideLine, legend, openGuide };
})();
