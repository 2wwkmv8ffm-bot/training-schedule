// 새 안 규칙 점검: 첫날·이틀 연속·하루 한도·시간·거리
const Z=require('./zmix.js');const s=process.argv[2];const W=Z.load();
const EV={수영:['sprint','middle','distance','ow'],자전거:['tt','road','gran','crit'],육상:['5K','10K','half','full'],철인3종:['sprint','olympic','half','full']}[s];
const bad={},ex={};const B=(k,t)=>{bad[k]=(bad[k]||0)+1;ex[k]=ex[k]||t};let weeks=0,dk=[],dm=[],hi=0;const kmOf=(x)=>+((/([\d.,]+)(km|m)/.exec(x.dist||'')||[0,'0'])[1].replace(/,/g,''));
for(const nd of (process.argv[3]||"2,3,4,5,6,7").split(",").map(Number))for(const e of EV)for(let lv=1;lv<=10;lv++){const ph=process.env.PHIL||'polarized',p0=Z.prof(s,e,lv,nd,{zoneMix:'off',philosophy:ph}),p1=Z.prof(s,e,lv,nd,{philosophy:ph});W.__p=p1;const A=W.TS.E.buildPlan(p0),P=W.TS.E.buildPlan(p1);
for(let w=0;w<26;w++){const a=A.week(w),K=P.week(w),tag=`${e} L${lv} ${nd}일 ${w}주`;if(K===a||!K.mix)continue;weeks++;const days=[...new Set(K.sessions.map(x=>x.day))].sort((x,y)=>x-y),H=K.sessions.filter(x=>x.lvl>=3&&!['Test','Opener','Race'].includes(x.type)&&x.disc!=='brick');
if(days.length!==new Set(a.sessions.map(x=>x.day)).size)B('요일이 바뀜',tag);
if(days.length>2&&H.some(x=>x.day===days[0]))B('첫날 강함',tag);
if(s!=='철인3종'){const h=[...new Set(H.map(x=>x.day))].sort((x,y)=>x-y);if(h.some((d,i)=>i&&d-h[i-1]===1))B('강한 날 연속',tag+' '+h)}
for(const x of K.sessions){const z=Z.zmin(W,x),t=z.reduce((q,r)=>q+r,0),h=z[2]+z[3]+z[4],o=a.sessions.find(y=>y.day===x.day&&y.disc===x.disc&&y.s===x.s);if(z.bad)B('그래프 못 읽음',tag+' '+x.name);
if(/NaN|undefined|Infinity|null/.test(JSON.stringify([x.steps,x.name,x.dist||'',x.targets,x.title,x.point,x.effect,x.rpe,x.minutes,x.range,x.tss])))B('이상한 글자',tag+x.steps.join('|'));
if(x.disc==='run'&&!/^워밍업: (1\d|2\d)분/.test(x.steps[0])&&!/워밍업/.test(x.steps[0]))B('워밍업 없음',tag+x.steps[0]);
if(o&&Math.abs(x.minutes-o.minutes)>Math.max(12,o.minutes*.12))B('시간이 많이 바뀜',tag+` ${x.name} ${o.minutes}→${x.minutes}`);
if(h>0&&t&&x.disc!=='brick'&&h/t>.72&&x.type!=='Test')B('한 훈련에 강한 구간이 72%↑',tag+` ${x.name} ${Math.round(h)}/${Math.round(t)}`);
if((x.lvl>=4)&&h<3&&!['Test','Opener','Race'].includes(x.type)&&x.disc!=='brick')B('이름은 강한데 내용이 없음',tag+' '+x.name+' '+x.steps.join('|').slice(0,300));
if(x.lvl<=2&&h>4&&s!=='수영'&&x.disc!=='swim'&&x.disc!=='brick')B('이름은 쉬운데 강함',tag+' '+x.name+' '+Math.round(h));
const hk=(z[3]+z[4]);if(x.disc==='run'&&x.type!=='Test')hi=Math.max(hi,hk);}
const k0=a.sessions.filter(x=>x.disc==='run').reduce((q,x)=>q+kmOf(x),0),k1=K.sessions.filter(x=>x.disc==='run').reduce((q,x)=>q+kmOf(x),0);if(k0){dk.push(k1/k0-1);if(k1>k0*1.12&&k1-k0>1.5)B('달리기 주간 거리 12%↑',tag+` ${k0.toFixed(1)}→${k1.toFixed(1)}`)}if(K.notes.some(n=>/⚖️|고강도를 최대/.test(n)))B('예전 비율 글',tag);
const m0=a.sessions.reduce((q,x)=>q+x.minutes,0),m1=K.sessions.reduce((q,x)=>q+x.minutes,0);dm.push(m1/m0-1);}}
const q=(v,p)=>v.sort((a,b)=>a-b)[Math.floor((v.length-1)*p)];console.log(s,weeks+'주',bad,'\n',ex,'\n 시간변화',[0,.05,.5,.95,1].map(p=>(q(dm,p)*100).toFixed(1)).join(' '),dk.length?' 거리변화 '+[0,.05,.5,.95,1].map(p=>(q(dk,p)*100).toFixed(1)).join(' '):'','달리기 하루 Z4+ 최대',Math.round(hi));
