// 지금/새 계획의 Z1~Z5 (시간 기준, 앱 강도 그래프와 같은 계산)
const fs=require('fs'),vm=require('vm'),D=require('path').resolve(__dirname,'../..')+'/';
exports.load=(eng,extra)=>{const w={TS:{},addEventListener(){},localStorage:{getItem(){return null},setItem(){}}};w.window=w;w.TS.mondayOf=(d)=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x};w.TS.addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};w.document={addEventListener(){}};const c=vm.createContext(Object.assign(w,{console,Math,Date,JSON}));for(const f of [D+'bikelib.js',eng||D+'engine.js',D+'graph.js',D+'kinds.js',D+'mix.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c);w.TS.getProfile=()=>w.__p;return w};
const RUN=[['1:12:00',6],['1:03:00',14],['55:30',24],['50:40',37],['46:40',52],['43:10',70],['40:20',88],['37:50',112],['35:00',142],['32:20',168]];
const SW=[['190','1000'],['165','2200'],['140','4000'],['125','6000'],['115','8500'],['105','12000'],['96','16000'],['88','21000'],['80','27000'],['72','33000']];
const BK=[['100','20'],['140','45'],['170','80'],['200','125'],['225','175'],['250','230'],['280','295'],['315','375'],['355','470'],['400','580']];
const DAYS={2:[1,4],3:[0,2,5],4:[0,2,4,6],5:[0,1,2,4,5],6:[0,1,2,3,4,5],7:[0,1,2,3,4,5,6]};
exports.prof=(s,ev,lv,nd,x={})=>{const i=lv-1,c=SW[i][0],t4=(n)=>Math.floor(c*n/60)+':'+String(Math.round(c*n%60)).padStart(2,'0');
const tests={recFirst:{}},records={},volume={};
if(s==='육상'||s==='철인3종'){tests.recFirst.run=true;records['run.10km']={pr:RUN[i][0]};volume.run=String(s==='육상'?RUN[i][1]:Math.round(RUN[i][1]*(lv<7?.7:.9)))}
if(s==='수영'||s==='철인3종'){tests.css400=t4(4);tests.css200=t4(2);tests.swim400=t4(4);tests.swim200=t4(1.9);tests.recFirst.swim=true;volume.swim=String(s==='수영'?SW[i][1]:Math.round(SW[i][1]*(lv<7?.7:.9)))}
if(s==='자전거'||s==='철인3종'){tests.ftp=BK[i][0];volume.bike=String(s==='자전거'?BK[i][1]:Math.round(BK[i][1]*(lv<7?.7:.9)))}
return Object.assign({sport:s,sex:'m',age:32,weight:'68',days:DAYS[nd],daysPerWeek:nd,sessionMin:s==='수영'?90:120,tests,records,races:[],goal:{event:ev,time:''},philosophy:'polarized',lowPct:80,volume,dayOpts:{}},x)};
// 한 훈련 → [z1..z5] 분
exports.zmin=(W,s)=>{const z=[0,0,0,0,0];if(s.zwift){s.zwift.zones.forEach((p,i)=>{z[Math.min(4,i)]+=p*s.minutes/100});return z}
const G=W.GRAPH.build(s.steps,s.disc,s.lvl);if(!G){z.bad=1;return z}const zo=(l)=>Math.max(1,Math.min(5,Math.ceil(l-0.5)));G.blocks.forEach(b=>{if(!b.rest)z[zo(b.lv)-1]+=b.m});return z};
exports.mix=(W,p,w0=1,w1=24)=>{W.__p=p;const P=W.TS.E.buildPlan(p);const t=[0,0,0,0,0];let n=0,hd=0,bad=0,maxH=0;const wk=[];for(let w=w0;w<w1;w++){const K=P.week(w);if(!K||K.recovery||/taper|race|trans/.test(K.key))continue;n++;const d={},q=[0,0,0,0,0];for(const s of K.sessions){const z=exports.zmin(W,s);if(z.bad)bad++;z.forEach((v,i)=>{t[i]+=v;q[i]+=v});const h=z[2]+z[3]+z[4];d[s.day]=(d[s.day]||0)+h}const v=Object.values(d);hd+=v.filter(x=>x>=6).length;maxH=Math.max(maxH,...v);wk.push(q)}
const sum=t.reduce((a,b)=>a+b)||1;return {pct:t.map(v=>v/sum*100),n,min:sum/n,hd:hd/n,bad,maxH,wk,lv:P.level&&P.level.lv}};
