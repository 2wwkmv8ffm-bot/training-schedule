// 훈련 엔진 전수 점검: node tools/engine-check/audit.js 씨앗 사람수 [examples] — 무작위 사람마다 13주 계획을 만들어 거리·시간·강도·첫날·초보 Z4 등을 검사해요. 하루 시간(고른 시간)을 넘는 날·롱런보다 긴 날도 봐요. "주간 거리 목표와 다름"은 요일 부족 때문에 몇 건은 정상
// 엔진 전수 점검: 무작위(씨앗 고정) 사람 설정 × 여러 주. 인자: 씨앗 개수
const {load}=require('./load.js');const E=load(__dirname+'/../../engine.js');
let sd=+process.argv[2];const rnd=()=>(sd=(sd*1103515245+12345)%2147483648)/2147483648;const pick=a=>a[Math.floor(rnd()*a.length)];const N=+process.argv[3];
const bad={},ex={};const flag=(k,m)=>{bad[k]=(bad[k]||0)+1;(ex[k]=ex[k]||[]).length<4&&ex[k].push(m)};
const D=864e5,iso=d=>new Date(d).toISOString().slice(0,10);const DN='월화수목금토일';
const T=t=>E.parseTime(t);let weeks=0,sess=0;
for(let q=0;q<N;q++){
  const sport=pick(['철인3종','철인3종','육상','육상','수영','자전거']),sk=E.sportKey(sport),lv=pick(['beginner','beginner','normal','normal','inter','inter','adv','elite']),nd=pick([1,2,3,3,4,4,5,5,6,7]);
  const days=[0,1,2,3,4,5,6].sort(()=>rnd()-.5).slice(0,nd).sort();const p={sport,sex:pick(['m','f']),age:pick([15,24,32,45,63]),weight:pick(['48','68','92']),days,daysPerWeek:nd,sessionMin:pick([30,45,60,90,120]),tests:{runLevel:lv,swimLevel:pick(['beginner','normal','inter','adv']),ftpLevel:lv},records:{},races:[],goal:{event:pick(E.GOALS[sk])[0],time:''},philosophy:pick(['polarized','polarized','pyramidal','norwegian','maf']),lowPct:pick(['80','80','90','70']),allowHi:rnd()<.3,env:{run:pick(['outdoor','indoor']),bike:pick(['outdoor','indoor']),pool:pick(['25','50'])},dayOpts:{},volume:{}};
  if(!E.PHIL[p.philosophy])p.philosophy='polarized';
  if(rnd()<.6){if(E.discsOf(sport).includes('run'))p.volume.run=pick(['10','25','40','70']);if(E.discsOf(sport).includes('bike'))p.volume.bike=pick(['40','100','200']);if(E.discsOf(sport).includes('swim'))p.volume.swim=pick(['2000','6000','12000']);}
  if(rnd()<.4)p.weeklyHours=pick(['3','6','10']);
  if(rnd()<.5){const r=pick([[14],[40],[75],[110],[60,95]]);r.forEach((x,i)=>p.races.push({date:iso(Date.now()+x*D),name:'대회'+i,event:{tri:'올림픽',run:'10km',swim:'오픈워터',bike:'그란폰도'}[sk],priority:i===r.length-1?'A':'B'}));}
  if(rnd()<.3){const d=pick(days);p.dayOpts[d]={min:pick(['30','90','180']),pref:pick(['auto','hard','easy']),twice:rnd()<.5,slot:'am',slot2:'pm',min2:'40'};}
  if(rnd()<.3&&sk==='tri'){const d=pick(days);p.dayOpts[d]=Object.assign(p.dayOpts[d]||{},{disc:pick(['brick','swim','run'])});}
  if(rnd()<.15){p.comeback=pick(Object.keys(E.COMEBACK));p.comebackAt=iso(Date.now());}
  if(rnd()<.4&&sk!=='swim'&&sk!=='bike'){p.records['run.5km']={pr:pick(['17:30','22:00','31:00'])};p.tests.recFirst={run:true};}
  const id=`#${q} ${sport}/${p.goal.event}/${lv}/${nd}일/${p.sessionMin}분/${p.philosophy}/${p.lowPct}${p.allowHi?'/hi':''} vol${JSON.stringify(p.volume)} wh${p.weeklyHours||'-'} 대회${p.races.map(r=>r.date).join()} opt${JSON.stringify(p.dayOpts)} cb${p.comeback||'-'}`;
  let P;try{P=E.buildPlan(p)}catch(e){flag('계획 만들기 오류',id+' '+e.stack.split('\n').slice(0,2).join());continue}
  const L=P.level&&P.level.lv;let prevKm=null;
  const wl=[0,1,2,3,4,5,6,7,9,10,12,13,15];
  let last=null;
  for(const i of wl){let W;try{W=P.week(i)}catch(e){flag('주 만들기 오류',id+' W'+i+' '+e.stack.split('\n').slice(0,3).join());break}
    weeks++;const S=W.sessions;const tg=`${id} W${i}(${W.key}${W.recovery?'*':''})`;const all=JSON.stringify(W,(k,v)=>k==='phase'?undefined:v);
    if(/NaN|undefined|Infinity|\[object/.test(all))flag('이상한 글자',tg+' '+all.match(/.{0,60}(NaN|undefined|Infinity|\[object).{0,30}/)[0]);
    const tot=S.reduce((a,s)=>a+s.minutes,0);const cap=days.reduce((a,d)=>a+(+((p.dayOpts[d]||{}).min)||p.sessionMin)+(p.dayOpts[d]&&p.dayOpts[d].twice?40:0),0);
    if(!Object.keys(p.volume).length&&tot>cap*1.25+15&&!S.some(s=>s.type==='Race'))flag('시간 초과(거리 목표 없음)',tg+` 합계 ${tot} 가능 ${cap}`);
    for(const s of S){sess++;const st=`${tg} ${DN[s.day]} ${s.title} ${s.minutes}분 ${s.dist||''}`;
      if(!days.includes(s.day)&&s.type!=='Race')flag('안 고른 요일',st);
      if(s.type!=='Race'&&(!(s.minutes>=10)||s.minutes>420))flag('시간 이상',st);
      if(!s.title||(!(s.steps||[]).length&&s.type!=='Race'))flag('내용 없음',st);
      // ⏰ 하루 한도: 고른 시간만큼(가장 긴 날만 1.5배, engine.js dayCap → s.cap). 거리를 많이 적어도, 어느 종목이든 넘지 않아야 해요
      if(!['Race','Test','Opener'].includes(s.type)&&s.tag!=='휴식'){if(!s.cap)flag('하루 한도 표시 없음',st);else if(s.minutes>Math.max(30,s.cap)*1.2+6)flag('하루 시간 넘침',st+` 한도 ${s.cap}`)}
      if(s.disc==='bike'&&s.type!=='Race'&&s.minutes>92)flag('자전거 90분 넘음',st);
      if(s.hiMin>s.minutes+1)flag('고강도가 전체보다 김',st+' hi'+s.hiMin);
      if(L&&!p.allowHi&&sk!=='tri'&&L<=3&&s.lvl>=4&&!['Race','Test','Opener'].includes(s.type))flag('레벨3이하 Z4↑',st+' L'+L);
      if(L&&!p.allowHi&&sk!=='tri'&&L<=3&&s.type!=='Race'&&s.type!=='Test'&&s.type!=='Opener'){const z=(s.steps||[]).filter(x=>/z4|z5|Z4|Z5/.test(x)&&!/까지만/.test(x));if(z.length)flag('레벨3이하 문구에 Z4·Z5',st+' ▶ '+z[0].slice(0,160));}
      // 거리와 시간이 맞는지
      const km=/달리기 ([\d.]+)km/.exec(s.dist||''),bk=/자전거 ([\d.]+)km/.exec(s.dist||''),sw=/수영 ([\d,]+)m/.exec(s.dist||'');
      if(s.disc==='run'&&km&&s.type!=='Race'){const ex=(s.steps||[]).reduce((a,x)=>a+(/^워밍업: 걷기 \d+분/.test(x)?+/걷기 (\d+)분/.exec(x)[1]:/^드릴/.test(x)?+(/(\d+)분/.exec(x)||[0,0])[1]:/^마무리: .*\d+초 × \d+ \(/.test(x)?((q)=>q?Math.round((q[1]*q[2]+(q[2]-1)*q[3]*(q[4]==='분'?60:1))/60):5)(/(\d+)초 × (\d+) \(.*사이 (\d+)(분|초)/.exec(x)):/^마무리/.test(x)||/^쿨다운: 5분 천천히 걷기/.test(x)||/^끝나고 .*스트레칭/.test(x)?5:0),0);const pc=(s.minutes-ex)/+km[1];const r=P.ctx.run;const lo=r?r.R/60*.95:3,hi=r?r.E[1]/60*1.35:9;if(pc<lo||pc>hi+(s.type==='Hills'?3:1.2))flag('달리기 속도 이상',st+` ${pc.toFixed(2)}분/km (범위 ${lo.toFixed(1)}~${hi.toFixed(1)})`);}
      // 🔥 워밍업: 달리기·자전거는 쉬운 날도 10분 이상 + 구간 시간·거리를 더하면 전체와 같게
      if((s.disc==='run'||s.disc==='bike'||s.disc==='brick')&&!['Race'].includes(s.type)&&s.tag!=='휴식'&&!/휴식/.test(s.title)){const w=(s.steps||[]).findIndex(x=>/^(워밍업|오전)/.test(x)),t=(s.steps||[])[w]||'';if(w!==0)flag('워밍업 없음',st+' ▶ '+(s.steps||[]).slice(0,2).join(' | ').slice(0,160));else{const mi=/(\d+)분/.exec(t.replace(/\([^)]*\)/g,'')),kk=/([\d.]+)km/.exec(t),r=P.ctx.run,e=r?(r.E[0]+r.E[1])/2:390;const wk=/^워밍업: 걷기 (\d+)분 \+/.exec(t);const wm=wk?+wk[1]+kk[1]*e/60:mi&&!/마지막에 1분/.test(mi.input.slice(0,mi.index))?+mi[1]:kk?(s.disc==='run'||/달리기/.test(t)?+kk[1]*e/60:+kk[1]/22*60):0;if(wm<9.4)flag('워밍업 10분 미만',st+' ▶ '+t.slice(0,120)+' = '+wm.toFixed(1));}
        if(s.disc==='run'&&s.lvl<=2&&km){let a=0,k=0,ok=1;for(const x of s.steps){const m=/(\d+)분 \(약 ([\d.]+)km\)/.exec(x);if(m){a+=+m[1];k+=+m[2];const v=m[1]*60/m[2];const r=P.ctx.run;if(!/^워밍업/.test(x)&&r&&!/복귀/.test(r.src)&&+m[1]>=15&&(v<r.E[0]*.86||v>r.E[1]*1.2))flag('쉬운 구간 페이스 이상',st+' ▶ '+x.slice(0,80)+' '+(v/60).toFixed(2));}else if(/^워밍업: 걷기 10분/.test(x))a+=10;else if(/^드릴/.test(x))a+=+(/(\d+)분/.exec(x)||[0,0])[1];else if(/분 × \d+회.*약 [\d.]+km/.test(x)){const q=/(\d+)분 × (\d+)회.*약 ([\d.]+)km\), 사이 (\d+)분/.exec(x);a+=q[1]*q[2]+(q[2]-1)*q[4];k+=+q[3];}else if(/^마무리: .*\d+초 × \d+/.test(x)){const q=/(\d+)초 × (\d+) \(.*사이 (\d+)(분|초)/.exec(x);a+=q?Math.round((q[1]*q[2]+(q[2]-1)*q[3]*(q[4]==='분'?60:1))/60):5;}else if(/^마무리/.test(x)||/^쿨다운: 5분 천천히 걷기/.test(x)||/^끝나고 .*스트레칭/.test(x)){a+=5;}}
          if(s.name==='MAF 테스트')a=(s.steps||[]).filter(x=>!/^보강/.test(x)).reduce((q,x)=>q+(+((/(\d+)분/.exec(x)||[0,0])[1])),0);if(Math.abs(a-s.minutes)>1)flag('구간 시간 합이 전체와 다름',st+' 합 '+a+' ▶ '+s.steps.join(' | ').slice(0,300));if(!s.rhythm&&k&&Math.abs(k-km[1])>.25)flag('구간 거리 합이 전체와 다름',st+' 합 '+k.toFixed(1)+' ▶ '+s.steps.join(' | ').slice(0,300));}}
      if(s.disc==='bike'&&bk&&s.type!=='Race'){const v=+bk[1]/(s.minutes/60);if(v<14||v>40)flag('자전거 속도 이상',st+` ${v.toFixed(1)}km/h`);}
      if(s.disc==='swim'&&sw){const m=+sw[1].replace(',','');const v=s.minutes*60/(m/100);if(s.type!=='Race'&&(v<75||v>330))flag('수영 속도 이상',st+` ${v.toFixed(0)}초/100m`);
        if(m%50)flag('수영 거리 50m 단위 아님',st);
        let sum=0,ok=true;for(const x of s.steps||[]){if(/^(합계|보강|🧰)/.test(x))continue;const t=/총 ([\d,]+)m/.exec(x)||0;if(t){sum+=+t[1].replace(',','');continue}const r9=/(\d+) × (\d+)m/.exec(x);if(r9){sum+=r9[1]*r9[2];const a0=/([\d,]+)m[^×]*\+/.exec(x);if(a0)sum+=+a0[1].replace(",","");continue}const r=/(\d+)m × (\d+)(?: × (\d+))?/.exec(x);if(r){sum+=r[1]*r[2]*(r[3]||1);const r2=/세트/.exec(x);if(r2)ok=false;continue}const o=/([\d,]+)m/.exec(x);if(o)sum+=+o[1].replace(',','')}
        const c=(s.steps||[]).map(x=>/^합계: ([\d,]+)m/.exec(x)).find(Boolean);if(c&&+c[1].replace(',','')!==m)flag('수영 합계 다름',st+' 합계 '+c[1]);
        if(ok&&c&&sum!==m&&Math.abs(sum-m)>0)flag('수영 구성 합이 합계와 다름',st+` 계산 ${sum} ▶ `+s.steps.join(' | ').slice(0,900));}
      if(/hard/.test((p.dayOpts[s.day]||{}).pref)===false&&(p.dayOpts[s.day]||{}).pref==='easy'&&s.lvl>=4&&s.type!=='Race'&&s.type!=='Test')flag('가볍게 고른 날 강함',st);
    }
    const hd=[...new Set(S.filter(s=>s.lvl>=4&&!['Race','Test','Opener'].includes(s.type)).map(s=>s.day))].sort();
    if(sk!=='tri'&&p.philosophy!=='norwegian')hd.forEach((d,j)=>{if(j&&d-hd[j-1]===1&&!Object.values(p.dayOpts).some(o=>o.pref==='hard'))flag('강한 날 연속',tg+' '+hd.map(x=>DN[x]))});
    if(hd.length&&nd>=3&&hd[0]===days[0]&&(p.dayOpts[days[0]]||{}).pref!=='hard')flag('첫날 강함',tg+' '+S.filter(s=>s.day===hd[0]).map(s=>s.title));
    // 주간 거리 목표
    for(const x of ['run','swim'])if(+p.volume[x]&&!W.recovery&&/build|base/.test(W.key)&&!W.comeback&&!W.races.length){let a=0;S.forEach(s=>{const m={run:/달리기 ([\d.]+)km/,bike:/자전거 ([\d.]+)km/,swim:/수영 ([\d,]+)m/}[x].exec(s.dist||'');if(m)a+=+m[1].replace(',','')});const g=(W.cuts||{})[x]?W.cuts[x].got:+p.volume[x];if(a<g*.8||a>g*1.2)flag('주간 거리 목표와 다름 '+x,tg+` 목표 ${g} 실제 ${Math.round(a*10)/10}`);}
    // 롱런은 그 주에 가장 멀리 가는 달리기 (강한 날은 빼고)
    if(!W.races.length&&!Object.keys(W.raceDays||{}).length){const R=S.filter(s=>s.disc==='run'&&s.type!=='Race').map(s=>[s,+(/달리기 (?:약 )?([\d.]+)km/.exec(s.dist||'')||[0,0])[1]]),lg=R.find(([s])=>s.type==='Long');if(lg)R.forEach(([s,k])=>{if(s.lvl<=2&&s!==lg[0]&&k>lg[1]*1.08+.3)flag('롱런보다 긴 쉬운 날',tg+` 롱런 ${lg[1]}km < ${s.name} ${k}km`)})}
    const rc=W.races.filter(r=>r.date);if(rc.length&&!S.some(s=>s.type==='Race'))flag('대회가 계획에 없음',tg);
    rc.forEach(r=>{const rd=(new Date(r.date+'T00:00:00').getDay()+6)%7;S.filter(s=>s.day===rd-1&&s.lvl>=4&&s.type!=='Opener').forEach(s=>flag('대회 전날 강함',tg+' '+s.title));S.filter(s=>s.day>rd&&s.lvl>=3&&s.type!=='Race').forEach(s=>flag('대회 뒤 강함',tg+' '+s.title))});
    // 급증
    const km=S.reduce((a,s)=>a+s.minutes,0);if(last&&i===last.i+1&&!W.races.length&&!last.rec&&!W.recovery&&/base|build/.test(W.key)&&/base|build/.test(last.key)&&!last.cb&&km>last.km*1.35+20)flag('한 주에 35% 넘게 증가',tg+` ${last.km}→${km}분`);last={i,km,rec:W.recovery,key:W.key,cb:!!W.comeback};
  }
}
console.log(`씨앗 ${process.argv[2]} 사람 ${N} 주 ${weeks} 훈련 ${sess}`);for(const k in bad){console.log(`■ ${k}: ${bad[k]}`);ex[k].slice(0,+process.argv[5]||2).forEach(x=>console.log('   ',x))}
