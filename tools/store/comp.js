const { launch, fonts, z } = require('./lib.js'); const fs = require('fs'); const W = 1320, H = 2868;
const img = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const css = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,700;0,800;1,800&family=Noto+Sans+KR:wght@400;500;700;900&display=swap"><style>*{box-sizing:border-box;margin:0}body{overflow:hidden;color:#fff;font-family:"Noto Sans KR",sans-serif;position:relative}`;
const T = [ // [파일, 고민, 제목1, 제목2, 띄우기]
  ['list', '오늘 뭐 하지? 또 고민 중이라면', '고민할 시간에', '이미 뛰었다', { s: 1.2 }],
  ['home', '매일 힘든데 기록은 그대로라면', '세게만 하니까', '안 느는 거야', { s: 1.15 }],
  ['dr', '거울을 봐도 잘 모르겠다면', '그 자세로', '계속할 거야?', { fig: 1 }],
  ['run', '달리면서 작은 글씨 찾지 마세요', '힐끗 봐도', '다 보인다', { file: 'v2/s-run-grid.png', s: 1.2, dy: 2, r: 20 }],
  ['me', '지금까지 쌓은 기록을 보면', '이걸 두고', '그만둔다고?', { s: 1.17 }],
  ['com', '꾸준함은 의지가 아니라 사람', '작심삼일?', '혼자 해서 그래', { s: 1.28 }]];
const laurel = (flip) => { let p = ''; for (let i = 0; i < 9; i++) { const a = (-62 + i * 15.5) * Math.PI / 180, R = 100, x = 104 - Math.cos(a) * R * .62, y = 100 + Math.sin(a) * R * .92, d = (-a * 180 / Math.PI) * .8; p += `<ellipse cx="${x - 7}" cy="${y}" rx="11.5" ry="4.6" transform="rotate(${40 - d} ${x} ${y})"/><ellipse cx="${x + 7}" cy="${y - 4}" rx="9.5" ry="4" transform="rotate(${-62 - d} ${x} ${y})"/>`; } return `<svg viewBox="20 -4 70 208" height="190" fill="#fff" style="${flip ? 'transform:scaleX(-1)' : ''}">${p}</svg>`; };
const cover = () => { const pw = 1090, sw = pw - 52, k = sw / 375, sh = Math.round(764 * k), ph = sh + 52; const layers = Array.from({ length: 34 }, (_, i) => `<i style="transform:translateZ(${-(i + 1) * 3}px);background:${i < 2 || i > 31 ? '#8b95a7' : i < 5 ? '#3d4657' : '#252c39'}"></i>`).join('');
  return css + `body{width:${W * 2}px;height:${H}px;background:linear-gradient(172deg,#1d49cf 0%,#2f7bf3 46%,#43c6f7 100%)}
  h1{position:absolute;top:150px;font-weight:900;font-size:186px;line-height:1.19;letter-spacing:-.045em}
  .lr{position:absolute;left:0;width:${W}px;display:flex;align-items:center;justify-content:center;gap:26px;text-align:center}.lr>div{min-width:600px}.lr b{display:block;font-weight:900;font-size:84px;letter-spacing:-.03em;line-height:1.2}.lr span{font-weight:500;font-size:43px;opacity:.94}
  .zone{position:absolute;left:92px;bottom:120px;font:italic 800 210px/1 "Barlow Condensed";letter-spacing:.035em}
  .st{position:absolute;left:0;top:0;width:${W * 2}px;height:${H}px;perspective:5200px;perspective-origin:50% 30%;overflow:hidden}.ph{position:absolute;left:672px;top:960px;width:${pw}px;height:${ph}px;transform-style:preserve-3d;transform:rotateX(40deg) rotateY(2deg) rotateZ(-40deg)}
  .ph>i,.ph>b{position:absolute;inset:0;border-radius:150px}.ph>b{background:#07090d;box-shadow:inset 0 0 0 5px #9aa5b8;padding:26px}.ph img{display:block;width:${sw}px;height:${sh}px;border-radius:126px}
  .sh{position:absolute;left:672px;top:960px;width:${pw}px;height:${ph}px;border-radius:150px;background:rgba(8,24,84,.62);filter:blur(70px);transform:translate(40px,150px) rotateX(40deg) rotateY(2deg) rotateZ(-40deg)}
  .rn{position:absolute;filter:drop-shadow(0 40px 46px rgba(5,16,60,.45))}</style>
  <div class="st"><div class="sh"></div><div class="ph">${layers}<b><img src="${img('v2/s-run.png')}"></b></div></div>
  <img class="rn" src="${img('v2/run_c.png')}" style="left:1445px;top:880px;height:1400px">
  <h1 style="left:92px">아직도<br>감으로 뛰어?</h1><h1 style="left:${W + 92}px">그러니까<br>안 늘지.</h1>
  <div class="lr" style="top:640px">${laurel()}<div><b>철인3종까지</b><span>수영·자전거·달리기를 한 앱에서</span></div>${laurel(1)}</div>
  <div class="lr" style="top:868px">${laurel()}<div><b>동작 영상 76개</b><span>드릴·체조·보강·폼롤러 가이드</span></div>${laurel(1)}</div>
  <div class="zone">ZONE</div>`; };
const dark = ([n, q, a, c, o]) => { const bz = 26, sw = 1030, k = sw / 375, L = (W - sw) / 2, TP = 800, cap = 860; const box = JSON.parse(fs.readFileSync(`v2/s-${n}.json`)); const r = o.rect || box; let pop = '';
  if (o.fig) { const h = 262 * k, w = h * 2016 / 1344; pop = `<img src="${img('v2/big_squat.png')}" style="position:absolute;left:${L + (box[0] + box[2] / 2) * k - w * .5}px;top:${TP + (box[1] + box[3]) * k - h + 26}px;height:${h}px;-webkit-mask-image:linear-gradient(#000 88%,transparent 99%);filter:drop-shadow(0 18px 26px rgba(0,0,0,.35))">`; }
  else { const w = r[2] * k * o.s, x = (W - w) / 2, rad = (o.r || box[4]) * k * o.s, h = (o.file ? 90 : r[3]) * k * o.s, cy = TP + (r[1] + r[3] / 2 + (o.dy || 0)) * k; const kk = k * o.s; pop = `<div style="position:absolute;left:${x}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;border-radius:${rad}px;overflow:hidden;box-shadow:0 0 0 2px rgba(255,255,255,.07),0 34px 80px rgba(0,0,0,.6);background:#363d4b">${o.file ? `<img src="${img(o.file)}" style="width:100%;height:100%;display:block">` : `<img src="${img(`v2/s-${n}.png`)}" style="position:absolute;width:${375 * kk}px;left:${-r[0] * kk}px;top:${-r[1] * kk}px">`}</div>`; }
  return css + `body{width:${W}px;height:${H}px;background:#191d26}.q{position:absolute;top:168px;left:0;right:0;text-align:center;font-weight:500;font-size:66px;letter-spacing:-.03em;color:#e6ebf4}h1{position:absolute;top:290px;left:0;right:0;text-align:center;font-weight:900;font-size:134px;line-height:1.24;letter-spacing:-.045em}h1 em{font-style:normal;color:#4f96ff}
  .ph{position:absolute;left:${L - bz}px;top:${TP - bz}px;width:${sw + bz * 2}px;height:${cap * k + bz * 2}px;border-radius:${132 + bz}px;background:#050609;box-shadow:0 0 0 3px #39414f}.ph img{position:absolute;left:${bz}px;top:${bz}px;width:${sw}px;border-radius:132px 132px 0 0}.ph::before{content:'';position:absolute;inset:${bz}px;border-radius:132px;background:#2a2f3a}</style>
  <div class="q">${q}</div><h1>${a}<br><em>${c}</em></h1><div class="ph"><img src="${img(`v2/s-${n}.png`)}"></div>${pop}`; };
(async () => { const b = await launch(); const only = (process.argv[2] || 'cover,' + T.map((t) => t[0]).join()).split(',');
  await Promise.all(only.map(async (n) => { const cv = n === 'cover', i = T.findIndex((t) => t[0] === n); const cx = await b.newContext({ viewport: { width: cv ? W * 2 : W, height: H }, deviceScaleFactor: 1 }); await fonts(cx); const p = await cx.newPage(); await p.setContent(cv ? cover() : dark(T[i]), { waitUntil: 'load' });
    const t = await p.evaluate(() => document.body.innerText); await p.evaluate(async (t) => { await Promise.all(['900 80px "Noto Sans KR"', '500 40px "Noto Sans KR"', 'italic 800 80px "Barlow Condensed"'].map((f) => document.fonts.load(f, t))); await document.fonts.ready; }, t); await z(300);
    if (cv) for (const k of [0, 1]) await p.screenshot({ path: `v2/out/${k + 1}.png`, clip: { x: W * k, y: 0, width: W, height: H } }); else await p.screenshot({ path: `v2/out/${i + 3}.png` }); await cx.close(); })); await b.close(); })();
