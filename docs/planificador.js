{
const $=i=>document.getElementById(i),h=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const mm=t=>{const[a,b]=String(t).split(':');return a*60+ +b},hm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim(),slug=s=>norm(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,180)||'x';
const wd=d=>{const[y,m,x]=d.split('-');return new Date(y,m-1,x).getDay()},fd=(d,o={weekday:'long',day:'numeric',month:'long'})=>{const[y,m,x]=d.split('-');return new Date(y,m-1,x).toLocaleDateString('ca-ES',o)};
const CLUB='MARTINENC',PAV={g:'Guinardó',c:'La Clota'},COLS=['matches','people','teams','venues','blocks','config','notes','opens','log'];
const HD={sat:['09:00','22:30'],sun:['09:00','22:30'],wk:['17:00','23:00']},DEF={slot:75,preHome:0,preAway:30,maxDay:2,hop:15,pref:{sat:'c',sun:'g'}};
const S={matches:{},people:{},teams:{},venues:{},blocks:{},config:{},notes:{},opens:{},log:{}};
let db=null,ready=false,tab='jornada',wk='',edit='',curM='',prop=null,undo=[],busy=0;

/* ---------- modelo ---------- */
const MES=['GENER|ENERO','FEBRER|FEBRERO','MARC|MARZO','ABRIL','MAIG|MAYO','JUNY|JUNIO','JULIOL|JULIO','AGOST|AGOSTO','SETEMBRE|SEPTIEMBRE','OCTUBRE','NOVEMBRE|NOVIEMBRE','DESEMBRE|DICIEMBRE'].map(x=>x.split('|'));
function parse(txt){
  const out=[],bad=[];let date='',cur=null;
  const end=()=>{if(!cur)return;const v=cur.l.findIndex(x=>/^vs\.?$/i.test(x));
    if(v<2||!cur.l[v+1]||!cur.date)bad.push(cur.time+' '+cur.l.slice(0,2).join(' '));
    else out.push({date:cur.date,time:cur.time,cat:cur.l[0],home:cur.l.slice(1,v).join(' '),away:cur.l[v+1],venue:cur.l.slice(v+2).join(' ')});cur=null};
  for(let l of txt.split(/\r?\n/)){l=l.replace(/\s*->.*$/,'').replace(/\s+/g,' ').trim();if(!l)continue;const n=norm(l);
    let d=n.match(/(\d{1,2})\s+(?:DE\s+|D[’'´`]\s*)([A-Z]+)\s+(?:DEL?\s+)?(\d{4})/);
    if(d){const k=MES.findIndex(x=>x.includes(d[2]));if(k>=0){end();date=`${d[3]}-${String(k+1).padStart(2,'0')}-${d[1].padStart(2,'0')}`;continue}}
    if(/^\d{1,2}:\d\d$/.test(l)){end();cur={date,time:l.padStart(5,'0'),l:[]};continue}
    if(cur)cur.l.push(l)}
  end();return{out,bad}}
const mid=m=>slug([m.cat,m.home,m.away].join(' '));
function teamName(cat,side){
  const c=cat.replace(/^BCN\s+/i,'').replace(/\s+GRUP\s+\w+$/i,'').replace(/\s+(OR|PLATA|BRONZE|ARGENT|COURE)(\s+\d+)?$/i,'').trim();
  const r=norm(side).split(CLUB)[1]||'',l=(r.match(/\b([A-Z])\b/)||[])[1]||'';
  const n=c.toLowerCase().replace(/(^|\s)(\S)/g,(a,b,x)=>b+x.toUpperCase())+(l?' '+l:'');return S.teams[slug(n)]?.name||n}
const teamsOf=m=>[m.home,m.away].filter(x=>norm(x).includes(CLUB)).map(x=>teamName(m.cat,x));
const own=m=>norm(m.home).includes(CLUB),lab=m=>teamsOf(m).join(' / ')||m.cat,rival=m=>own(m)?m.away:m.home;
const offV=m=>/GUINARDO/.test(norm(m.venue))?'g':/CLOTA/.test(norm(m.venue))?'c':!m.venue&&own(m)?pref(m.date)||'g':'',hv=m=>m.pven||offV(m),isHome=m=>!!hv(m);
const pref=d=>cfg().pref[{6:'sat',0:'sun'}[wd(d)]]||'';
const cfg=()=>({...DEF,...S.config.main}),hours=(v,k)=>S.config.main?.hours?.[v]?.[k]||HD[k],D=m=>m.pdate||m.date,T=m=>mm(m.plan||m.time);
const tdur=t=>S.teams[slug(t)]?.dur||75,dur=m=>Math.max(...teamsOf(m).map(tdur),0)||75;
const vkey=m=>m.venue||'Pista de '+m.home,trav=m=>isHome(m)?0:(S.venues[slug(vkey(m))]?.min??45);
const list=c=>Object.entries(S[c]).map(([id,x])=>({...x,id}));
const CAT=['PREBENJAMI','BENJAMI','ALEVI','INFANTIL','JUVENIL','JUNIOR','FEM ','1','2','3'],rank=t=>{const i=CAT.findIndex(c=>norm(t).startsWith(c));return i<0?99:i};
const played=()=>new Set(list('matches').flatMap(teamsOf).map(slug));
const allTeams=()=>[...new Map([...list('matches').flatMap(teamsOf),...list('teams').map(t=>t.name).filter(Boolean)].map(t=>[slug(t),t])).values()].sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b,'ca',{numeric:true}));
const iso=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`,plus=(d,n)=>{const[y,m,x]=d.split('-');return iso(new Date(y,m-1,+x+n))};
const wkOf=d=>plus(d,-((wd(d)+6)%7)),weekMs=w=>list('matches').filter(m=>wkOf(D(m))===w).sort((a,b)=>(D(a)+hm(T(a))).localeCompare(D(b)+hm(T(b))));
const weeks=()=>[...new Set(list('matches').map(m=>wkOf(D(m))))].sort();
const wkLab=(w,l)=>{const a=plus(w,5),b=plus(w,6),mo=l?'long':'short',o={day:'numeric',month:mo},same=a.slice(0,7)===b.slice(0,7);return same?`${+a.slice(8)} i ${fd(b,o)}`:`${fd(a,o)} i ${fd(b,o)}`};
const daysOf=(w,ms)=>[...new Set([plus(w,5),plus(w,6),...ms.map(D)])].sort();
const win=(d,v)=>hours(v,{6:'sat',0:'sun'}[wd(d)]||'wk').map(mm);
const opens=(d,v)=>list('opens').filter(o=>o.date===d&&o.v===v).map(o=>({...o,s:mm(o.from),e:mm(o.to)}));
const wins=(d,v)=>{const a=win(d,v),z=[];for(const[s,e]of[...(a[1]>a[0]?[a]:[]),...opens(d,v).map(o=>[o.s,o.e])].sort((x,y)=>x[0]-y[0])){const l=z.at(-1);if(l&&s<=l[1])l[1]=Math.max(l[1],e);else z.push([s,e])}return z};
const open=(d,v)=>wins(d,v).length>0,DAY={from:'00:00',to:'24:00'},full=x=>x.from===DAY.from&&x.to===DAY.to,span=x=>full(x)?'tot el dia':`${x.from}–${x.to}`;
const blocks=(d,v)=>list('blocks').filter(b=>b.date===d&&(b.v||'g')===v).flatMap(b=>{let p=[[mm(b.from),mm(b.to)]];for(const o of opens(d,v))p=p.flatMap(([s,e])=>o.s>=e||o.e<=s?[[s,e]]:[[s,o.s],[o.e,e]].filter(x=>x[1]>x[0]));return p.map(([s,e])=>({...b,s,e}))});
const at=m=>({m,id:m.id,d:D(m),v:hv(m),t:T(m),du:dur(m),tr:trav(m),k:norm(vkey(m))});
function lvl(a,b){ // 0 cabe, 1 justo, 2 imposible
  if(a.d!==b.d)return 0;if(a.t>b.t)[a,b]=[b,a];const c=cfg();
  const e=a.t+a.du+(a.v&&b.v?(a.v===b.v?0:c.hop):!a.v&&!b.v&&a.k===b.k?0:a.tr+b.tr);
  return e>b.t?2:e+(b.v?c.preHome:c.preAway)>b.t?1:0}
// personas vigentes en una jornada: las de temporada más las de ese fin de semana, unidas por nombre y función
function people(w){const g=new Map();for(const p of list('people')){if(p.wk&&p.wk!==w)continue;const k=p.role==='Equipos'?p.id:norm(p.name)+'|'+p.role,x=g.get(k)||{name:p.name,role:p.role,teams:[],off:[]};x.teams=[...new Set([...x.teams,...(p.teams||[])])];if(p.off)x.off.push(p.off);g.set(k,x)}return[...g.values()]}
const twin=(a,b)=>teamsOf(a).some(t=>teamsOf(b).includes(t));
const inT=(p,m)=>teamsOf(m).some(t=>p.teams.includes(slug(t)));
const offHit=(p,o)=>p.off.some(f=>(f.day==='x'||+f.day===wd(o.d))&&o.t-o.tr<mm(f.to)&&o.t+o.du+o.tr>mm(f.from));
const rol=r=>r==='Delegado/a'?'Delegat/ada':r;const wdn=d=>fd(d,{weekday:'long'});
function issues(os,w){
  const r=[],c=cfg();
  os.filter(o=>o.v).forEach(a=>{const s=a.t,e=s+a.du,ws=wins(a.d,a.v),fix={d:a.d,v:a.v,s,e,id:a.id},P=PAV[a.v]+', '+wdn(a.d);
    os.forEach(b=>{if(os.indexOf(b)>os.indexOf(a)&&b.d===a.d&&b.v===a.v&&b.t<e&&b.t+b.du>s)r.push({l:2,t:'Dos partits alhora a la pista',x:`${P}: ${lab(a.m)} (${hm(s)}–${hm(e)}) i ${lab(b.m)} (${hm(b.t)}–${hm(b.t+b.du)})`,ids:[a.id,b.id]})});
    blocks(a.d,a.v).forEach(b=>{if(s<b.e&&e>b.s)r.push({l:2,t:'La pista està reservada',x:`${P}: ${lab(a.m)} coincideix amb ${b.name} (${span(b)})`,ids:[a.id],fix})});
    if(!ws.length)r.push({l:2,t:'Pavelló no disponible',x:`${P}: ${lab(a.m)} ${hm(s)}–${hm(e)}`,ids:[a.id],fix});else if(!ws.some(([x,y])=>s>=x&&e<=y))r.push({l:2,t:'Fora de l’horari del pavelló',x:`${P}: ${lab(a.m)} ${hm(s)}–${hm(e)}; obert ${ws.map(([x,y])=>`${hm(x)}–${hm(y)}`).join(' i ')}`,ids:[a.id],fix})});
  for(const p of people(w)){const M=os.filter(o=>inT(p,o.m)),eq=p.role==='Equipos',who=eq?'Equips que comparteixen gent':`${p.name} (${rol(p.role).toLowerCase()})`;
    M.forEach((a,i)=>{M.slice(i+1).forEach(b=>{const l=lvl(a,b);if(l)r.push({l,t:`${who}: ${l===2?'no hi ha temps':'molt just'}`,x:`${wdn(a.d).replace(/^./,x=>x.toUpperCase())}: ${lab(a.m)} ${hm(a.t)} i ${lab(b.m)} ${hm(b.t)}`,who:eq?'comparteixen gent':p.name,ids:[a.id,b.id]})});
      if(offHit(p,a))r.push({l:2,t:`${eq?p.name:who}: no disponible`,b:`${p.name} no pot`,x:`${lab(a.m)}, ${wdn(a.d)} a les ${hm(a.t)}`,ids:[a.id]})});
    if(/^Jug/.test(p.role))for(const d of new Set(M.map(o=>o.d))){const q=M.filter(o=>o.d===d);if(q.length>c.maxDay)r.push({l:1,t:`${who}: ${q.length} partits ${wdn(d)}`,x:q.map(o=>lab(o.m)).join(', '),ids:q.map(o=>o.id)})}}
  os.forEach((a,i)=>os.slice(i+1).forEach(b=>{if(a.d===b.d&&twin(a.m,b.m)){const l=lvl(a,b)||1;r.push({l,t:l===2?'Un equip amb dos partits alhora':'Un equip amb dos partits el mateix dia',x:`${lab(a.m)}, ${wdn(a.d)}: ${hm(a.t)} i ${hm(b.t)}`,ids:[a.id,b.id]})}}));
  os.filter(o=>!o.m.venue&&!o.m.pven).forEach(o=>r.push({l:1,t:'Falta el pavelló',x:`${lab(o.m)} contra ${rival(o.m)}, ${wdn(o.d)} ${hm(o.t)}${o.v?'. De moment el poso a '+PAV[o.v]:''}`,ids:[o.id]}));
  return r.sort((a,b)=>b.l-a.l)}
function capacity(os,d,v){
  const ws=wins(d,v),sl=cfg().slot,occ=[...os.filter(o=>o.v===v&&o.d===d).map(o=>[o.t,o.t+o.du]),...blocks(d,v).map(b=>[b.s,b.e])].sort((a,b)=>a[0]-b[0]);
  const gaps=[];let used=0,tot=0;for(const[w0,w1]of ws){tot+=w1-w0;let p=w0;for(const[s,e]of occ){const a=Math.min(s,w1);if(a>p)gaps.push([p,a]);used+=Math.max(0,Math.min(e,w1)-Math.max(s,p));p=Math.max(p,e)}
  if(p<w1)gaps.push([p,w1])}return{gaps:gaps.map(([s,e])=>({s,e,n:Math.floor((e-s)/sl)})),used,tot}}
const canV=(m,v)=>teamsOf(m).every(t=>!S.teams[slug(t)]?.pav||S.teams[slug(t)].pav===v);
function propose(w,mode,chV,chD){
  const ms=weekMs(w),O=ms.map(at),n=O.length,mov=O.map((o,i)=>i).filter(i=>O[i].v&&own(ms[i])&&!ms[i].lock),P=people(w);
  if(!mov.length)return null;
  const W=ms.map((a,i)=>ms.map((b,j)=>j>i?P.filter(p=>inT(p,a)&&inT(p,b)).length+(twin(a,b)?1:0):0)),off=ms.map(m=>P.filter(p=>p.off.length&&inT(p,m)));
  const sat=plus(w,5),sun=plus(w,6),wc={},bc={},pf={[sat]:pref(sat),[sun]:pref(sun)},WN=(d,v)=>wc[d+v]??=wins(d,v),BL=(d,v)=>bc[d+v]??=blocks(d,v),bad0=O.map((o,i)=>!canV(ms[i],o.v)||!!o.v&&!open(o.d,o.v));
  const opt=O.map((o,i)=>{const r=[];for(const d of new Set([o.d,...(chD?[sat,sun]:[])]))for(const v of new Set([d===o.d?o.v:pref(d)||o.v,...(chV||bad0[i]?['g','c']:[])]))if(v&&(v===o.v&&d===o.d||canV(ms[i],v)))r.push([d,v]);return r});
  const ok=(i,q)=>opt[i].some(([d,v])=>d===q.d&&v===q.v);
  const cost=s=>{let c=0;const G={};
    for(let i=0;i<n;i++){const a=s[i];
      for(let j=i+1;j<n;j++){const b=s[j];if(a.d!==b.d)continue;if(a.v&&a.v===b.v){const o=Math.min(a.t+a.du,b.t+b.du)-Math.max(a.t,b.t);if(o>0)c+=2000+o*10}if(W[i][j]){const l=lvl(a,b);c+=W[i][j]*(l===2?150:l*30)}}
      if(a.v){const e=a.t+a.du,ws=WN(a.d,a.v);if(!ws.length)c+=1500;else if(!ws.some(([x,y])=>a.t>=x&&e<=y))c+=1000+Math.min(...ws.map(([x,y])=>Math.max(x-a.t,e-y)))*5;for(const b of BL(a.d,a.v))if(a.t<b.e&&e>b.s)c+=1500;
        const z=O[i];if(a.t!==z.t||a.d!==z.d||a.v!==z.v)c+=3+Math.abs(a.t-z.t)*.02+(a.v!==z.v||a.d!==z.d?(!pf[a.d]||a.v===pf[a.d]?0:12):0)+(a.v!==z.v&&a.d===z.d?4:0)+(a.d!==z.d?10:0);if(a.v===z.v&&bad0[i])c+=120;
        if(mode==='pack'){const g=G[a.d+a.v]??=[1e9,0,0];g[0]=Math.min(g[0],a.t);g[1]=Math.max(g[1],e);g[2]+=a.du}}
      for(const p of off[i])if(offHit(p,a))c+=150}
    for(const k in G)c+=Math.max(0,G[k][1]-G[k][0]-G[k][2])*.6;return c};
  let seed=7;const rnd=k=>{seed=(seed*1103515245+12345)&0x7fffffff;return Math.floor(seed/0x7fffffff*k)%k};
  const slots=(d,v,du)=>{const r=[];for(const[a,b]of WN(d,v))for(let t=Math.ceil(a/15)*15;t+du<=b;t+=15)r.push(t);return r};
  const put=(q,i,d,v,t)=>{q[i]={...q[i],d,v,t}},swap=(q,i,j)=>{const a=q[i],b=q[j];if(ok(i,b)&&ok(j,a)){put(q,i,b.d,b.v,b.t);put(q,j,a.d,a.v,a.t)}};
  let best=O.slice(),bv=cost(best);
  for(let r=0;r<8;r++){let s=(r%2?best:O).slice(),c=cost(s);for(let k=0;k<7000;k++){const q=s.slice(),i=mov[rnd(mov.length)],j=mov[rnd(mov.length)],t=rnd(5);
      if(t===0){const[d,v]=opt[i][rnd(opt[i].length)],z=slots(d,v,q[i].du);if(z.length)put(q,i,d,v,z[rnd(z.length)])}
      else if(t===1)put(q,i,q[i].d,q[i].v,Math.max(0,q[i].t+(rnd(9)-4)*15));else if(t===2)swap(q,i,j);else if(t===3){q[i]=O[i];if(rnd(2))q[j]=O[j]}
      else{const o=mov.filter(x=>q[x].d===q[i].d&&q[x].v===q[i].v).sort((a,b)=>q[a].t-q[b].t),x=o.indexOf(i),y=rnd(o.length);let z=q[o[0]].t;[o[x],o[y]]=[o[y],o[x]];for(const a of o){put(q,a,q[a].d,q[a].v,z);z+=q[a].du}}
      const e=cost(q),temp=60*(1-k/7000)+.01;if(e<=c||rnd(1e6)/1e6<Math.exp((c-e)/temp)){s=q;c=e;if(c<bv-1e-9){best=s.slice();bv=c}}}}
  for(let go=1;go;){go=0;const base=best.slice(),tr=q=>{const c=cost(q);if(c<bv-1e-9){bv=c;best=q;go=1}};
    for(const i of mov){for(const[d,v]of opt[i])for(const t of slots(d,v,base[i].du)){const q=base.slice();put(q,i,d,v,t);tr(q)}
      for(const j of mov){const q=base.slice();swap(q,i,j);tr(q);const z=base.slice();z[i]=O[i];z[j]=O[j];tr(z)}}}
  return{w,before:issues(O,w),after:issues(best,w),ch:mov.map(i=>({m:ms[i],a:O[i],b:best[i]})).filter(({a,b})=>a.t!==b.t||a.d!==b.d||a.v!==b.v).sort((x,y)=>(x.b.d+hm(x.b.t)).localeCompare(y.b.d+hm(y.b.t)))}}
const setP=(m,d,v,t)=>{m=strip(m);if(d===m.date)delete m.pdate;else m.pdate=d;if(hm(t)===m.time)delete m.plan;else m.plan=hm(t);if(v){if(v===offV(m)&&m.venue)delete m.pven;else m.pven=v}return m};
const PF=['plan','pdate','pven'],pos=m=>Object.fromEntries(PF.filter(k=>m[k]).map(k=>[k,m[k]]));
// una temptativa ja ocupa el lloc nou; m.tent guarda on era el partit consolidat
const base=m=>{if(!m.tent)return m;const n={...m,...m.tent};for(const k of PF)if(!m.tent[k])delete n[k];delete n.tent;delete n.on;return n};
const spot=m=>({d:D(m),t:hm(T(m)),p:PAV[hv(m)]||m.venue||''}),same=(a,b)=>!!a&&!!b&&a.d===b.d&&a.t===b.t&&a.p===b.p,offic=m=>{const n={...m};for(const k of[...PF,'tent'])delete n[k];return n};
const logOp=(id,o,n)=>{const a=spot(o),b=n?spot(n):null;return same(a,b)?[]:[['log',nid(),{at:new Date().toISOString(),k:'m',m:id,n:lab(o),r:rival(o),a,b}]]};
const firm=(id,m)=>{const n={...strip(m)};delete n.tent;return[['matches',id,n],...logOp(id,base(S.matches[id]),n)]};
const tenta=(id,m)=>{const b=strip(base(S.matches[id])),n={...strip(m),tent:{on:1,...pos(b)}};if(same(spot(b),spot(n))){delete n.tent;Object.assign(n,pos(b))}return[['matches',id,n]]};
const inWk=(m,w)=>wkOf(D(m))===w||wkOf(D(base(m)))===w,tents=w=>list('matches').filter(m=>m.tent&&inWk(m,w));
// estat de cada canvi: done comunicat, todo pendent, old substituit per un de posterior, none torna a com estava
function logOf(w){
  const all=list('log').sort((a,b)=>a.at.localeCompare(b.at)),by=new Map();for(const e of all)if(e.k==='m')by.set(e.m,[...(by.get(e.m)||[]),e]);
  for(const g of by.values()){const L=g.at(-1),i=g.findLastIndex(e=>e.done),z=i>=0?g[i].b:g[0].a;for(const e of g){e.st=e.done?'done':e!==L?'old':!e.b||same(z,e.b)?'none':'todo';e.z=e===L&&!e.done?z||e.a:e.a}}
  const pre=list('matches').filter(m=>!by.has(m.id)&&moved(base(m))).map(m=>({k:'m',pre:1,m:m.id,n:lab(m),r:rival(m),a:spot(offic(m)),z:spot(offic(m)),b:spot(base(m)),st:'todo'}));
  return[...pre,...all].filter(e=>e.k==='p'?wkOf(e.d)===w:[e.a,e.b].some(x=>x&&wkOf(x.d)===w)).reverse()}
const moved=m=>T(m)!==mm(m.time)||D(m)!==m.date||(!!m.pven&&m.pven!==offV(m));

/* ---------- guardar ---------- */
let tt;const toast=t=>{$('toast').textContent=t;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,4000)};
const clean=o=>JSON.parse(JSON.stringify(o));
async function commit(ops,msg,isUndo){
  if(!ready){toast('Les dades encara no s’han carregat; no s’ha desat res.');return false}
  if(!db.edita){toast('El teu accés és només de consulta.');render();return false}
  if(busy){toast('Espera que acabi de desar-se el canvi anterior.');return false}
  const old=([c,id])=>S[c][id]?clean(S[c][id]):null;ops=ops.map(([c,id,v])=>[c,id,v&&clean(c==='log'&&!S.log[id]&&!v.per?{...v,per:db.nom}:v),old([c,id])]);
  const inv=ops.map(([c,id,,o])=>[c,id,o]).reverse();busy=1;
  try{await db.desa(ops);for(const[c,id,v]of ops)if(v)S[c][id]=v;else delete S[c][id];
    if(!isUndo)undo.push(inv);if(undo.length>30)undo.shift();toast(msg);return true}
  catch(e){toast(e.code==='canviat'?'Algú altre ho acaba de canviar. No s’ha desat res: revisa-ho i torna-ho a provar.':'No s’ha desat res. Comprova la connexió i els teus permisos.');return false}
  finally{busy=0;for(const c of COLS)if(late[c]){const q=late[c];late[c]=0;take(c,q)}render()}}
const late={},got={};
function take(c,q){S[c]=Object.fromEntries(q.docs.map(x=>[x.id,clean(x.data())]))}
const strip=({id,...m})=>m;

/* ---------- notas de la jornada ---------- */
// el campo es siempre el mismo nodo: así un repintado no borra lo que se está escribiendo
const nb=document.createElement('div');nb.id='nb';nb.innerHTML='<label for="n-t"><h3>Notes de la jornada</h3></label><textarea id="n-t" rows="2" maxlength="4000" placeholder="Per exemple: el porter no pot jugar al migdia"></textarea><div class="row"><span class="mut sm" id="n-s" role="status"></span></div>';
const nT=nb.querySelector('textarea'),nS=nb.querySelector('#n-s'),nd={},ne={};let nq=Promise.resolve(),nt=0;
const note=w=>nd[w]??S.notes[w]?.text??'';
const nState=()=>nS.textContent=ne[wk]?'No s’ha pogut desar. Comprova la connexió; ho tornaré a provar quan escriguis o surtis del camp.':nd[wk]!=null?'Desant…':S.notes[wk]?'Desada':db?.edita===false?'':'Es desa sola mentre escrius.';
function flush(){clearTimeout(nt);for(const w of Object.keys(nd))nq=nq.then(async()=>{const x=nd[w];if(x==null||!ready)return;const v=x.trim();
  try{const d=db.doc('notes/'+w);if(v)await d.set({text:v});else if(S.notes[w])await d.delete();if(v)S.notes[w]={text:v};else delete S.notes[w];delete ne[w];if(nd[w]===x)delete nd[w]}catch{ne[w]=1}nState()})}
nT.addEventListener('input',()=>{nd[wk]=nT.value;delete ne[wk];nState();clearTimeout(nt);nt=setTimeout(flush,900)});
nT.addEventListener('blur',flush);addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
function putNote(foc){const v=note(wk);if(document.activeElement!==nT&&!foc&&nT.value!==v||nT.dataset.w!==wk)nT.value=v;nT.dataset.w=wk;$('nslot').replaceWith(nb);if(foc){nT.focus({preventScroll:true});nT.setSelectionRange(...foc)}nState()}

/* ---------- vistas ---------- */
function render(){
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tab));
  for(const t of['jornada','personas','ajustes','usuaris'])$('v-'+t).hidden=t!==tab;
  $('b-undo').disabled=!undo.length;if(!ready)return;
  if(tab==='jornada')rJ();else if(tab==='personas')rP();else if(tab==='ajustes')rA()}
const sp=x=>`${fd(x.d,SH)} ${x.t}, ${x.p}`,fixB=x=>x.fix?`<button data-fix="${x.fix.d}|${x.fix.v}|${hm(x.fix.s)}|${hm(Math.min(x.fix.e,1439))}">Ja tinc la pista</button>`:'';
const K=1.05,SH={weekday:'short',day:'numeric'};let LO=540;
const allWk=()=>{const w=weeks(),r=[];if(w.length)for(let x=w[0];x<=w.at(-1);x=plus(x,7))r.push(x);return r};
function rPick(ws){
  const now=wkOf(iso(new Date())),card=w=>{const os=weekMs(w).map(at),is=issues(os,w),red=is.filter(x=>x.l===2).length,H=os.filter(o=>o.v),n=(d,v)=>H.filter(o=>o.d===plus(w,d)&&o.v===v).length,ln=[[5,'Ds.'],[6,'Dg.']].flatMap(([d,l])=>['c','g'].filter(v=>n(d,v)).map(v=>`${l} ${PAV[v]}: ${n(d,v)}`));
    return`<button data-wk="${w}" class="${red?'bad':''}"><b>${h(wkLab(w))}</b>${os.length} ${os.length===1?'partit':'partits'}: ${H.length} a casa, ${os.length-H.length} fora<small>${ln.join(' · ')||'Sense partits a casa'}</small>${red?`<span class="ch s2">${red} ${red===1?'conflicte':'conflictes'}</span>`:is.length?`<span class="ch s1">${is.length} ${is.length===1?'avís':'avisos'}</span>`:'<span class="ch">Sense conflictes</span>'}${(n=>n?`<span class="ch s1">${n===1?'1 temptativa':n+' temptatives'}</span>`:'')(tents(w).length)}${(n=>n?`<span class="ch">${n} per comunicar</span>`:'')(logOf(w).filter(e=>e.st==='todo').length)}${note(w).trim()?`<small class="nt">${h(note(w).trim())}</small>`:''}</button>`},
  grp=l=>{const m=new Map();for(const w of l){const k=fd(plus(w,5),{month:'long',year:'numeric'});m.set(k,[...(m.get(k)||[]),w])}return[...m].map(([k,v])=>`<h3>${h(k.replace(/^./,c=>c.toUpperCase()))}</h3><div class="pick">${v.map(card).join('')}</div>`).join('')},old=ws.filter(w=>w<now);
  $('day').innerHTML=`<h2>Tria la jornada</h2><p class="mut">Veuràs el calendari d’aquell cap de setmana i els seus conflictes, i podràs moure els partits d’hora, dia o pavelló.</p>${grp(ws.filter(w=>w>=now))}${old.length?`<details><summary>Jornades anteriors (${old.length})</summary>${grp(old)}</details>`:''}`}
function rJ(){
  const ws=weeks();$('days').innerHTML='';
  if(!ws.length){$('day').innerHTML='<h2>Encara no hi ha partits</h2><p>Copia la llista de la jornada des del web de la federació i enganxa-la aquí.</p><button class="pri" data-act="imp">Importar partits</button>';return}
  if(!wk){rPick(ws);return}
  const wa=allWk(),ix=wa.indexOf(wk);
  $('days').innerHTML=`<div class="row" style="margin-bottom:14px"><button data-act="all">← Totes les jornades</button><button ${ix>0?`data-wk="${wa[ix-1]}"`:'disabled'}>Anterior</button><button ${ix>=0&&ix<wa.length-1?`data-wk="${wa[ix+1]}"`:'disabled'}>Següent</button></div>`;
  const ms=weekMs(wk),os=ms.map(at),is=issues(os,wk),TT=tents(wk),LG=logOf(wk),nl=LG.filter(e=>e.st==='todo').length,OP=list('opens').filter(o=>wkOf(o.date)===wk),da=daysOf(wk,ms),ds=da.filter(d=>[0,6].includes(wd(d))||os.some(o=>o.v&&o.d===d)),wdy=os.filter(o=>!ds.includes(o.d)),H=os.filter(o=>o.v),np=people(wk).length;
  const caps=ds.flatMap(d=>['g','c'].map(v=>({d,v,...capacity(os,d,v)}))),capOf=(d,v)=>caps.find(c=>c.d===d&&c.v===v),frees=(d,v)=>capOf(d,v).gaps.reduce((x,g)=>x+g.n,0);
  const red=is.filter(x=>x.l===2).length,am=is.length-red;
  const ow=ds.flatMap(d=>['g','c'].filter(v=>open(d,v)).flatMap(v=>wins(d,v)));if(!ow.length)ow.push([540,1350]);
  const lo=LO=Math.floor(Math.min(...ow.map(x=>x[0]),...os.map(o=>o.t-o.tr))/60)*60,hi=Math.ceil(Math.max(...ow.map(x=>x[1]),...os.map(o=>o.t+o.du+o.tr))/60)*60,Y=t=>(t-lo)*K;
  is.forEach((x,i)=>x.n=i+1);const mine=id=>is.filter(x=>x.ids.includes(id)),sev=id=>Math.max(0,...mine(id).map(x=>x.l));
  const why=id=>{const a=mine(id);if(!a.length)return'';const x=a[0],o=x.ids.filter(i=>i!==id);return`<span class="why">${h(o.length?(x.l===2?'Xoca amb ':'Just amb ')+cor(S.matches[o[0]])+(o.length>1?`\u00a0+${o.length-1}`:''):x.b||x.t)}</span>`},cor=m=>lab(m).replace('Catalana','Cat.').replace('Femenina','Fem.').replace(/ /g,'\u00a0'),nbs=id=>mine(id).map(y=>`<span class="nb">${y.n}</span>`).join(' ');
  // los que se solapan en la misma pista van uno al lado del otro
  const side=(d,v)=>{const q=H.filter(o=>o.d===d&&o.v===v),r=[];let g=[],e=-1;const end=()=>{const L=[];for(const o of g){let i=L.findIndex(x=>x<=o.t);if(i<0)i=L.length;L[i]=o.t+o.du;r.push({o,i,g})}for(const x of r)if(x.g===g)x.L=L.length;g=[]};for(const o of q){if(o.t>=e&&g.length)end();g.push(o);e=Math.max(e,o.t+o.du)}if(g.length)end();return r},wide=(d,v)=>Math.max(0,...side(d,v).map(x=>x.L));
  const ghost=(d,v)=>TT.map(m=>({m,b:at(base(m))})).filter(x=>x.b.d===d&&x.b.v===v).map(({m,b})=>`<div class="gh" style="top:${Y(b.t)}px;height:${b.du*K}px">${h(cor(m))}, lloc actual</div>`).join('');
  const box=(o,st)=>{const m=o.m,s=sev(m.id),mvb=edit2&&o.v&&own(m),was=[D(m)!==m.date?fd(m.date,SH):'',T(m)!==mm(m.time)?m.time:'',m.pven&&m.pven!==offV(m)?PAV[offV(m)]||'':''].filter(Boolean).join(' ');return`<div class="m ${o.v?'':'aw'} ${s?'x'+s:''} ${m.tent?'tt':''} ${m.lock?'lk':''}" data-id="${h(m.id)}" style="top:${Y(o.t)}px;height:${o.du*K}px;${st}"><button class="op" data-open="${h(m.id)}"><b>${h(s?cor(m):lab(m))}</b><span class="hh">${s?`${hm(o.t)} ${nbs(m.id)}`:`${hm(o.t)}–${hm(o.t+o.du)}`}</span>${m.tent?`<span class="tag old" style="margin-left:4px">Temptativa</span>${s?why(m.id).replace(/>(Xoca|Just) amb /,'>Amb '):''}`:why(m.id)}${was&&!m.tent?` <span class="tag old">Abans ${h(was)}</span>`:''}${s?'':`<br>${h(rival(m))}`}</button>${mvb?`<button class="grip" data-grip="${h(m.id)}" aria-label="${m.lock?'Partit fixat':'Moure '+h(lab(m))+', fletxes amunt i avall'}">${m.lock?'■':'↕'}</button>`:''}</div>`};
  const hrs=[];for(let t=lo;t<=hi;t+=60)hrs.push(t);
  const old=[...document.querySelectorAll('.lanes')].map(x=>x.scrollLeft);
  const court=(d,v)=>{const ws=wins(d,v),c=capOf(d,v);return`<div class="court" data-d="${d}" data-v="${v}">${win(d,v)[1]>win(d,v)[0]?'':'<div class="no"><span>No disponible</span></div>'}${ws.map(([a,b])=>`<div class="open" style="top:${Y(a)}px;height:${(b-a)*K}px"></div>`).join('')}${c.gaps.filter(g=>g.e-g.s>=30).map(g=>`<div class="gap" style="top:${Y(g.s)+3}px;height:${(g.e-g.s)*K-6}px"><span>${hm(g.s)}–${hm(g.e)}${g.n?`<br>${g.n===1?'n’hi cap 1':`n’hi caben ${g.n}`}`:''}</span></div>`).join('')}${blocks(d,v).map(b=>({...b,s:Math.max(b.s,lo),e:Math.min(b.e,hi)})).filter(b=>b.e>b.s).map(b=>`<div class="blk" style="top:${Y(b.s)}px;height:${(b.e-b.s)*K}px">${h(b.name)}, ${h(span(b))}</div>`).join('')}${ghost(d,v)}${side(d,v).map(x=>box(x.o,`left:calc(${x.i/x.L*100}% + 4px);width:calc(${100/x.L}% - 8px);`)).join('')}</div>`};
  const dayV=d=>{const A=os.filter(o=>!o.v&&o.d===d),lanes=[],pos=A.map(o=>{const s=o.t-o.tr,e=o.t+o.du+o.tr;let i=lanes.findIndex(x=>x<=s);if(i<0)i=lanes.length;lanes[i]=e;return{o,i,s,e}}),L=Math.max(1,lanes.length),cp=v=>{const c=capOf(d,v),n=H.filter(o=>o.d===d&&o.v===v).length;return`<span>${PAV[v]}<small>${pref(d)===v?'Habitual. ':''}${n?`${n} ${n===1?'partit':'partits'}, ${c.tot?`${Math.round(c.used/c.tot*100)}% ocupat`:'no disponible'}`:c.gaps.length?'Lliure':'No disponible'}</small></span>`};
    const nv=v=>wide(d,v),col=v=>nv(v)?`minmax(${nv(v)*(nv(v)>1?122:112)}px,${nv(v)}fr)`:'minmax(64px,.45fr)',aw=A.length?`minmax(${L*96}px,${Math.max(.8,L*.65)}fr)`:'minmax(56px,.45fr)',gc=`grid-template-columns:40px ${col('g')} ${col('c')} ${aw}`,dr=is.filter(x=>x.l===2&&x.ids.some(i=>os.some(o=>o.id===i&&o.d===d)));
    return`<div><h3>${h(fd(d).replace(/^./,c=>c.toUpperCase()))}${dr.length?` <span class="ch s2">${dr.length===1?'Conflicte':'Conflictes'} ${dr.map(x=>x.n).join(', ')}</span>`:''}</h3><div class="tlw"><div><div class="cap" style="${gc}"><span></span>${cp('g')}${cp('c')}<span>Fora<small>${A.length?`${A.length} ${A.length===1?'partit':'partits'}, amb el viatge`:'Cap'}</small></span></div><div class="tl" style="${gc};height:${Y(hi)+14}px;padding-top:7px"><div>${hrs.map(t=>`<span class="hr" style="top:${Y(t)}px">${hm(t%1440)}</span>`).join('')}</div>${court(d,'g')}${court(d,'c')}<div class="lanes" tabindex="0" aria-label="Partits fora"><div>${pos.map(p=>{const x=`left:calc(${p.i/L*100}% + 3px);width:calc(${100/L}% - 6px);`;return`<div class="trip" style="top:${Y(p.s)}px;height:${(p.e-p.s)*K}px;${x}"></div>`+box(p.o,x)}).join('')}</div></div></div></div></div></div>`};
  const foc=document.activeElement===nT&&nT.dataset.w===wk?[nT.selectionStart,nT.selectionEnd]:null;
  $('day').innerHTML=`<div class="row" style="justify-content:space-between"><h2>Jornada del ${h(wkLab(wk,1))}</h2><div class="row"><button class="pri" data-act="prop" ${H.length?'':'disabled'}>Proposar un horari</button><button class="dk" data-act="ed" aria-pressed="${edit2}">${edit2?'Acabar d’arrossegar':'Arrossegar partits'}</button><button data-act="inc">Afegir incompatibilitat</button><button data-act="copy">Copiar l’horari</button><button data-act="chg">Copiar els canvis</button><button data-act="log">Registre de canvis${nl?` (${nl} per comunicar)`:''}</button></div></div>
  <div class="sum"><div><b>${ms.length}</b><span>partits: ${H.length} a casa i ${ms.length-H.length} fora</span></div>${[5,6].map(n=>{const d=plus(wk,n),v=pref(d)||'g';return`<div><b>${frees(d,v)}</b><span>partits més hi caben ${wdn(d)} ${v==='g'?'al Guinardó':'a La Clota'}</span></div>`}).join('')}<div class="${red?'b':''}"><b>${red}</b><span>${red===1?'conflicte':'conflictes'}${am?` i ${am} ${am===1?'avís':'avisos'}`:''}</span></div></div>
  <div id="nslot"></div>${S.config.sync?.at?`<p class="mut sm">Agenda de la federació llegida el ${h(new Date(S.config.sync.at).toLocaleString('ca-ES',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}))}.</p>`:''}${TT.length?`<div class="tb"><h3>${TT.length===1?'1 temptativa':TT.length+' temptatives'} sense consolidar</h3>${TT.map(m=>`<div class="it"><div><b>${h(lab(m))}</b><br>${h(sp(spot(base(m))))} → <b>${h(sp(spot(m)))}</b></div><div class="row"><button class="pri" data-ok="${h(m.id)}">Consolidar</button><button data-no="${h(m.id)}">Descartar</button></div></div>`).join('')}${TT.length>1?'<div class="row" style="padding-top:8px"><button data-act="tok">Consolidar-les totes</button><button data-act="tno">Descartar-les totes</button></div>':''}</div>`:''}<ul class="is">${is.map(x=>`<li class="s${x.l}"><b><span class="nb">${x.n}</span> ${h(x.t)}</b>${h(x.x)}<div class="row">${x.ids.map(i=>`<button data-open="${h(i)}">Veure ${h(lab(S.matches[i]))}</button>`).join('')}${fixB(x)}</div></li>`).join('')}${OP.map(o=>`<li class="s0"><b>✓ Pista aconseguida</b>${PAV[o.v]}, ${h(wdn(o.date))} ${h(span(o))}<div class="row"><button data-od="${h(o.id)}">Ja no la tinc</button></div></li>`).join('')}${np?(is.length?'':'<li>Cap conflicte amb les dades actuals.</li>'):'<li><b>Falta dir qui comparteix equips</b>Fins llavors només es revisen les pistes i els horaris.</li>'}</ul>
  ${(()=>{const o=list('matches').filter(m=>wkOf(m.date)===wk&&wkOf(D(m))!==wk);return o.length?`<h3 style="margin-top:20px">Passats a una altra jornada</h3>${o.map(m=>`<div class="it"><div><b>${h(lab(m))}</b>, contra ${h(rival(m))}<br><span class="mut sm">Ara ${h(fd(D(m)))}, ${hm(T(m))}</span></div><button data-open="${h(m.id)}">Obrir</button></div>`).join('')}`:''})()}${wdy.length?`<h3 style="margin-top:20px">Entre setmana</h3>${wdy.map(o=>`<div class="it"><div><b>${h(lab(o.m))}</b>, ${h(fd(o.d))}, ${hm(o.t)}<br><span class="mut sm">Fora, contra ${h(rival(o.m))} (${h(vkey(o.m))})</span></div><button data-open="${h(o.id)}">Obrir</button></div>`).join('')}`:''}
  <div class="wk">${ds.map(dayV).join('')}</div>
  <h2 id="lg" style="margin-top:28px">Registre de canvis</h2><p class="mut">Els canvis consolidats d’aquesta jornada, el més recent primer. Marca els que ja has comunicat.</p>${nl?`<div class="row" style="margin-bottom:8px"><b>${nl===1?'1 canvi per comunicar':nl+' canvis per comunicar'}</b><button data-act="todo">Copiar els pendents</button></div>`:''}<div class="lg">${LG.map(e=>{const w=e.pre?'Fet abans de tenir el registre':new Date(e.at).toLocaleString('ca-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});return e.k==='p'?`<div class="it"><div><b>${e.out?'Pista que ja no tens':'Pista aconseguida'}</b><br>${PAV[e.v]}, ${h(fd(e.d,SH))}, ${h(span(e))}<br><span class="mut sm">${h(w)}</span></div></div>`:`<div class="it ${e.st}"><div><b>${h(e.n)}</b>, contra ${h(e.r)}<br>${h(sp(e.a))} → <b>${e.b?h(sp(e.b)):'eliminat del planificador'}</b><br><span class="mut sm">${h(w)}${e.per?', '+h(e.per):''}${{old:'. Substituït per un canvi posterior',none:e.b?'. Torna a com estava, no cal comunicar-lo':'',done:e.done?`. Comunicat el ${new Date(e.done).toLocaleString('ca-ES',{day:'numeric',month:'short'})}`:''}[e.st]||''}</span></div>${e.st==='todo'||e.st==='done'?`<label class="ck"><input type="checkbox" ${e.id?`data-dn="${h(e.id)}"`:`data-dp="${h(e.m)}"`} ${e.st==='done'?'checked':''}>Comunicat</label>`:''}</div>`}).join('')||'<p class="mut">Encara no hi ha cap canvi.</p>'}</div>
  <h2 style="margin-top:28px">Qui no pot compartir gent en aquesta jornada</h2><p class="mut">Per a cada equip, els que topen amb el seu partit. En vermell no hi ha temps; en groc queda menys marge del fixat.</p><div class="wk" style="margin-top:0">${ds.map(d=>{const q=os.filter(o=>o.d===d);return`<div><h3>${h(wdn(d).replace(/^./,c=>c.toUpperCase()))}</h3>${q.map(a=>{const c=q.filter(b=>b!==a).map(b=>[b,lvl(a,b)]).filter(x=>x[1]);return`<div class="pr"><b>${h(lab(a.m))}, ${hm(a.t)}</b>${c.map(([b,l])=>`<span class="ch s${l}">${h(lab(b.m))}</span>`).join('')||'<span class="mut">Compatible amb tots</span>'}</div>`}).join('')||'<p class="mut">Sense partits carregats.</p>'}</div>`}).join('')}</div>`;
  document.querySelectorAll('.lanes').forEach((x,i)=>x.scrollLeft=old[i]||0);putNote(foc)}
const want={};const picked=()=>[...document.querySelectorAll('#p-teams input:checked')].map(x=>x.value);
function rP(){
  const op='<option value="">Tota la temporada</option>'+[...new Set([...weeks(),...list('people').map(p=>p.wk).filter(Boolean)])].sort().map(w=>`<option value="${h(w)}">Només la jornada del ${h(wkLab(w,1))}</option>`).join('');for(const i of['p-scope','p-bscope']){const v=want[i]??$(i).value;$(i).innerHTML=op;$(i).value=v;delete want[i];if($(i).selectedIndex<0)$(i).value=''}
  const ts=allTeams(),sel=picked();$('p-teams').innerHTML=ts.map(t=>`<label class="ck"><input type="checkbox" id="pt-${slug(t)}" value="${slug(t)}" ${sel.includes(slug(t))?'checked':''}>${h(t)}</label>`).join('')||'<p class="mut">Importa partits per veure els equips.</p>';
  const nm=Object.fromEntries(ts.map(t=>[slug(t),t])),ps=list('people').sort((a,b)=>a.name.localeCompare(b.name,'ca'));
  const row=p=>`<div class="it"><div><b>${h(p.name)}</b> <span class="mut">${p.role==='Equipos'?'comparteixen gent':h(rol(p.role))}</span><br><span class="sm">${h((p.teams||[]).map(t=>nm[t]||t).join(', '))}${p.off?`. No disponible: ${h({6:'dissabte',0:'diumenge',x:'tots els dies'}[p.off.day]||'')} ${h(span(p.off))}`:''}</span></div><button data-pe="${h(p.id)}">Editar</button><button data-pd="${h(p.id)}">Treure</button></div>`;
  $('plist').innerHTML=ps.length?['',...new Set(ps.map(p=>p.wk).filter(Boolean).sort())].map(w=>{const q=ps.filter(p=>(p.wk||'')===w);return q.length||!w?`<h3 style="margin-top:14px">${w?`Només la jornada del ${h(wkLab(w,1))}`:'Tota la temporada'}</h3>${q.map(row).join('')||'<p class="mut">Cap.</p>'}`:''}).join(''):'<p class="mut">Encara no n’hi ha cap. Comença pels entrenadors que porten dos equips i per qui dobla categoria.</p>'}
function rA(){
  if($('v-ajustes').contains(document.activeElement)&&document.activeElement.matches('input,select'))return;
  const c=cfg();$('cfgnote').textContent=S.config.main?'':'Horaris suposats: encara no els has confirmat. Corregeix-los i desa.';
  const r=v=>`<h3 style="margin-top:8px">${PAV[v]}</h3>`+[['sat','Dissabte'],['sun','Diumenge'],['wk','Dilluns a divendres']].map(([k,l])=>{const x=hours(v,k),no=x[0]>=x[1],q=no?HD[k]:x;return`<fieldset><legend>${l}</legend><label class="ck"><input type="checkbox" id="c-${v}${k}n" data-no="c-${v}${k}h" ${no?'checked':''}>No disponible</label><div class="g2" id="c-${v}${k}h" ${no?'hidden':''}><label>Obre<input type="time" id="c-${v}${k}0" value="${h(q[0])}" required></label><label>Tanca<input type="time" id="c-${v}${k}1" value="${h(q[1])}" required></label></div></fieldset>`}).join(''),n=(k,l)=>`<label>${l}<input type="number" min="0" max="240" id="c-${k}" value="${h(c[k])}" required></label>`;
  $('cf').innerHTML=`<div class="g2" style="gap:24px"><div class="f" style="margin:0">${r('g')}</div><div class="f" style="margin:0">${r('c')}</div></div><h3 style="margin-top:8px">Pavelló habitual</h3><div class="g2">${[['sat','Dissabte'],['sun','Diumenge']].map(([k,l])=>`<label>${l}<select id="c-p${k}">${[['g','Guinardó'],['c','La Clota'],['','Sense preferència']].map(([v,t])=>`<option value="${v}" ${c.pref[k]===v?'selected':''}>${t}</option>`).join('')}</select></label>`).join('')}</div><h3 style="margin-top:8px">Marges, en minuts</h3><div class="g2" style="align-items:end">${n('hop','Per anar del Guinardó a La Clota')}${n('slot','Partit tipus, per comptar buits')}${n('preHome','Abans d’un partit a casa')}${n('preAway','Abans d’un partit fora')}${n('maxDay','Partits màxims per jugador i dia')}</div><div><button class="pri">Desar horaris i marges</button></div>`;
  $('blist').innerHTML=list('blocks').sort((a,b)=>(a.date+a.from).localeCompare(b.date+b.from)).map(b=>`<div class="it"><div><b>${h(b.name)}</b><br>${PAV[b.v]||PAV.g}, ${h(fd(b.date))}, ${h(span(b))}</div><button data-bd="${h(b.id)}">Treure</button></div>`).join('');
  const pl=played();$('tlist').innerHTML=allTeams().map(t=>`<div class="it" style="flex-wrap:wrap"><div style="flex:1 1 150px"><b>${h(t)}</b><br><span class="mut sm">${h([S.teams[slug(t)]?.comp,pl.has(slug(t))?'':'sense partits propers'].filter(Boolean).join(', '))}</span></div>${pl.has(slug(t))?'':`<button data-tq="${slug(t)}">Treure</button>`}<select id="tp-${slug(t)}" data-tp="${h(t)}" aria-label="Pavellons de ${h(t)}" style="width:150px;flex:none">${[['','Qualsevol'],['g','Només Guinardó'],['c','Només La Clota']].map(([v,l])=>`<option value="${v}" ${(S.teams[slug(t)]?.pav||'')===v?'selected':''}>${l}</option>`).join('')}</select><input type="number" min="15" max="240" step="5" id="td-${slug(t)}" data-td="${h(t)}" value="${tdur(t)}" aria-label="Minuts de ${h(t)}"></div>`).join('')||'<p class="mut">Importa partits per veure els equips.</p>';
  const vs=[...new Map(list('matches').filter(m=>!isHome(m)).map(m=>[slug(vkey(m)),m])).values()];
  $('vlist').innerHTML=vs.map(m=>`<div class="it"><div>${h(vkey(m))}${m.venue?`<br><span class="mut sm">${h(m.home)}</span>`:''}</div><input type="number" min="0" max="400" step="5" id="vt-${slug(vkey(m))}" data-vt="${h(vkey(m))}" value="${trav(m)}" aria-label="Minuts a ${h(vkey(m))}"></div>`).join('')}
async function copy(t,ok){try{await navigator.clipboard.writeText(t);toast(ok)}catch{toast('El navegador no ha permès copiar.')}}
const move=(id,d,v,t,tt)=>commit((tt?tenta:firm)(id,setP(S.matches[id],d,v,t)),`${tt?'Temptativa':'Consolidat'}: ${wdn(d)} a les ${hm(t)}, ${PAV[v]}`);
// huecos del partido en una jornada, del mejor al peor: menos choques, pabellón habitual, mismo día y hora más parecida
function free(m,w){
  const o=at(m),base=weekMs(w).filter(x=>x.id!==m.id).map(at),n=a=>[a.filter(x=>x.l===2).length,a.filter(x=>x.l===1).length],b0=n(issues(base,w)),r=[];
  for(const k of[5,6]){const d=plus(w,k),vs=['g','c'].filter(v=>canV(m,v));for(const v of vs)for(const[a,b]of wins(d,v)){const busy=[...base.filter(x=>x.v===v&&x.d===d).map(x=>[x.t,x.t+x.du]),...blocks(d,v).map(x=>[x.s,x.e])];
    for(let t=Math.ceil(a/15)*15;t+o.du<=b;t+=15){if(busy.some(([s,e])=>t<e&&t+o.du>s))continue;
      const q=n(issues([...base,{...o,d,v,t}],w)),red=q[0]-b0[0],am=q[1]-b0[1],c=red*1000+am*100+Math.abs(t-o.t)*.1+(wd(d)===wd(o.d)?0:8)+(pref(d)&&pref(d)!==v?30:0);r.push({d,v,t,red,am,c})}}}
  return{l:r.sort((a,b)=>a.c-b.c),twin:base.some(x=>twin(x.m,m)),n:base.length}}
const tags=b=>(b.red>0?`<span class="ch s2">${b.red} ${b.red===1?'conflicte':'conflictes'}</span>`:'<span class="ch">Sense conflictes</span>')+(b.am>0?`<span class="ch s1">${b.am} ${b.am===1?'avís':'avisos'}</span>`:''),mvB=b=>`<button data-mv="${b.d}|${b.v}|${b.t}">Moure aquí</button>`;
function near(id){ // opciones dentro del mismo fin de semana
  const m={...S.matches[id],id},o=at(m),r=[];for(const b of free(m,wkOf(o.d)).l){if(b.d===o.d&&b.v===o.v&&b.t===o.t)continue;const q=r.filter(x=>x.d===b.d&&x.v===b.v);if(q.length<2&&q.every(x=>Math.abs(x.t-b.t)>=60))r.push(b);if(r.length===6)break}
  return`<h3 style="margin-top:14px">Buits en aquesta jornada</h3>${r.map(b=>`<div class="it"><div><b>${h(wdn(b.d).replace(/^./,c=>c.toUpperCase()))} ${hm(b.t)}</b>, ${PAV[b.v]}<br>${tags(b)}</div>${mvB(b)}</div>`).join('')||'<p class="mut">No queda cap buit lliure a la pista.</p>'}`}
function far(id){
  const m={...S.matches[id],id},w0=wkOf(D(m)),now=wkOf(iso(new Date()));
  return allWk().filter(w=>w!==w0&&w>=now).sort((a,b)=>Math.abs(new Date(a)-new Date(w0))-Math.abs(new Date(b)-new Date(w0))||a.localeCompare(b)).slice(0,8).map(w=>{const f=free(m,w),b=f.l[0];
    return`<div class="it"><div><b>${h(wkLab(w))}</b><br>${b?`${h(wdn(b.d))} ${hm(b.t)}, ${PAV[b.v]}<br>${tags(b)}${f.twin?`<span class="ch s1">${h(lab(m))} ja juga aquell cap de setmana</span>`:''}`:'<span class="mut">Sense buit a la pista</span>'}</div>${b?mvB(b):''}</div>`}).join('')||'<p class="mut">No hi ha altres jornades carregades.</p>'}
let edit2=false,pend=null;
function ask(id,d,v,t){const o=at({...S.matches[id],id});if(d===o.d&&v===o.v&&t===o.t)return;pend=[id,d,v,t];const f=(d,v,t)=>`${h(fd(d))}, ${hm(t)}, ${PAV[v]}`;
  $('k-t').innerHTML=`<p><b>${h(lab(o.m))}</b> contra ${h(rival(o.m))}</p><p>Ara: ${f(o.d,o.v,o.t)}<br><b>Passaria a: ${f(d,v,t)}</b></p>`;$('d-c').showModal()}
function openEd(){const id=curM,o=own(S.matches[id])&&isHome(S.matches[id]);$('m-r0').hidden=true;$('m-near').innerHTML=o?near(id):'';$('m-ed').hidden=false}
function openM(id){curM=id;const m=S.matches[id],o=own(m)&&isHome(m);$('m-t').textContent=lab(m);$('m-s').textContent=`${m.home} – ${m.away}. ${m.cat}. Oficial: ${fd(m.date)}, ${m.time}, ${m.venue||'sense pavelló'}.`;$('m-date').value=D(m);$('m-time').value=hm(T(m));$('m-venue').value=m.venue||'';$('m-tt').hidden=$('m-lp').hidden=!o;$('m-lv').hidden=o;$('m-pv').value=hv(m)||'g';$('m-lock').checked=!!m.lock;$('m-info').innerHTML=`<p><b>${h(fd(D(m)))}, ${hm(T(m))}</b><br>${h(PAV[hv(m)]||vkey(m))}</p>${issues(weekMs(wkOf(D(m))).map(at),wkOf(D(m))).filter(x=>x.ids.includes(id)).map(x=>`<p class="ch s${x.l}" style="display:block"><b>${h(x.t)}</b><br>${h(x.x)}</p>${x.fix?`<div class="row" style="margin-bottom:12px">${fixB(x)}</div>`:''}`).join('')}${m.tent?`<div class="tb"><b>Temptativa sense consolidar</b><br>El lloc consolidat és ${h(sp(spot(base(m))))}<div class="row" style="margin-top:8px"><button data-ok="${h(id)}">Consolidar</button><button data-no="${h(id)}">Descartar</button></div></div>`:''}`;$('m-ed').hidden=true;$('m-r0').hidden=false;$('m-fd').open=false;$('m-fd').hidden=!o;$('m-far').innerHTML='';$('d-m').showModal();$('d-m').scrollTop=0}
const sl=o=>`${fd(o.d,SH)} ${hm(o.t)}, ${PAV[o.v]}`;
function runP(){prop=propose(wk,$('o-mode').value,$('o-v').checked,$('o-d').checked);const c=a=>a.filter(x=>x.l===2).length;
  if(!prop){$('o-res').textContent='Tots els partits a casa estan fixats.';$('o-tt').disabled=$('o-ok').disabled=true;return}
  const a=c(prop.before),b=c(prop.after);$('o-tt').disabled=$('o-ok').disabled=!prop.ch.length;
  $('o-res').innerHTML=prop.ch.length?`<p><b>Conflictes: ${a} abans, ${b} després.</b> Avisos: ${prop.before.length-a} abans, ${prop.after.length-b} després.</p>${prop.ch.map(x=>`<div class="it"><div><b>${h(lab(x.m))}</b><br><span class="mut sm">${h(rival(x.m))}</span></div><div>${h(sl(x.a))}<br><b>→ ${h(sl(x.b))}</b></div></div>`).join('')}${b?`<h3 style="margin-top:14px">El que queda per resoldre</h3><ul class="is">${prop.after.filter(x=>x.l===2).map(x=>`<li class="s2"><b>${h(x.t)}</b>${h(x.x)}</li>`).join('')}</ul>`:''}`:`<p>${a?'Amb aquestes opcions no hi ha cap canvi a casa que redueixi els conflictes. Prova de permetre canvis de pavelló o de dia.':'L’horari actual no té conflictes per resoldre amb les dades apuntades.'}</p>`}
function chkImp(){const{out,bad}=parse($('i-text').value),nw=out.filter(m=>!S.matches[mid(m)]).length,no=out.filter(m=>!teamsOf(m).length).length;$('i-ok').disabled=!out.length;
  $('i-res').textContent=out.length||bad.length?`${out.length} partits llegits: ${nw} nous, ${out.length-nw} ja carregats.${out.length?' Jornades: '+[...new Set(out.map(m=>wkOf(m.date)))].sort().map(w=>`${wkLab(w)} (${out.filter(m=>wkOf(m.date)===w).length})`).join('; ')+'.':''}${no?` ${no} sense equip del club.`:''}${bad.length?` No entenc: ${bad.join('; ')}.`:''}`:''}

/* ---------- eventos ---------- */
const hrsUI=()=>{const d=$('p-day').value!=='';$('p-la').hidden=!d;$('p-hs').hidden=!d||$('p-all').checked;const a=$('b-all').checked;$('b-hs').hidden=a;$('b-from').required=$('b-to').required=!a};hrsUI();
for(const i of['p-day','p-all','b-all'])$(i).addEventListener('change',hrsUI);
document.addEventListener('change',e=>{const i=e.target.dataset.no;if(i)$(i).hidden=e.target.checked});
const resetP=()=>{edit='';$('pf').reset();hrsUI();document.querySelectorAll('#p-teams input').forEach(x=>x.checked=false);$('p-title').textContent='Afegir incompatibilitat';$('p-cancel').hidden=true};
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.tab){edit2=false;tab=d.tab;render()}else if(d.wk){wk=d.wk;edit2=false;render();scrollTo(0,0)}
  else if(d.act==='all'){wk='';edit2=false;render();scrollTo(0,0)}
  else if(d.mv){const[x,v,t]=d.mv.split('|');ask(curM,x,v,+t)}
  else if(b.id==='m-go')openEd()
  else if(b.id==='k-ok'||b.id==='k-tt'){if(!pend)return;const p=pend;pend=null;if(await move(...p,b.id==='k-tt')){$('d-c').close();if($('d-m').open)$('d-m').close();if(wkOf(p[1])!==wk){wk=wkOf(p[1]);render();scrollTo(0,0)}}else pend=p}
  else if(d.act==='ed'){edit2=!edit2;render()}else if(d.open)openM(d.open)
  else if('close'in d)b.closest('dialog').close()
  else if(b.id==='b-imp'||d.act==='imp'){$('d-imp').showModal();chkImp()}
  else if(b.id==='b-undo'){const o=undo.pop();if(o&&!await commit(o,'Canvi desfet',true)){undo.push(o);render()}}
  else if(d.act==='inc'){tab='personas';want['p-scope']=wk;render();$('p-name').focus();scrollTo(0,0)}
  else if(d.act==='prop'){$('d-p').showModal();runP()}
  else if(b.id==='o-ok'||b.id==='o-tt'){const tt=b.id==='o-tt';if(await commit(prop.ch.flatMap(x=>(tt?tenta:firm)(x.m.id,setP(x.m,x.b.d,x.b.v,x.b.t))),tt?'Proposta aplicada com a temptativa':'Proposta consolidada'))$('d-p').close()}
  else if(d.act==='copy'){const ms=weekMs(wk);copy(`Jornada del ${wkLab(wk,1)}\n`+[...new Set(ms.map(D))].map(x=>'\n'+fd(x)+'\n'+ms.filter(m=>D(m)===x).map(m=>`${hm(T(m))}  ${lab(m)}: ${m.home} – ${m.away} (${PAV[hv(m)]||vkey(m)})${m.tent?' [temptativa]':''}`).join('\n')).join('\n'),'Horari copiat')}
  else if(d.act==='log')$('lg').scrollIntoView({behavior:'smooth'})
  else if(d.act==='todo'){const q=x=>`${fd(x.d)}, ${x.t}, ${x.p}`;copy('Canvis per comunicar\n'+logOf(wk).filter(e=>e.st==='todo').reverse().map(e=>`${e.n} contra ${e.r}: de ${q(e.z)} a ${q(e.b)}`).join('\n'),'Canvis pendents copiats')}
  else if(d.ok||d.no||d.act==='tok'||d.act==='tno'){const ok=d.ok||d.act==='tok',L=d.ok||d.no?[d.ok||d.no]:tents(wk).map(m=>m.id);if(await commit(L.flatMap(i=>ok?firm(i,S.matches[i]):[['matches',i,strip(base(S.matches[i]))]]),ok?'Consolidat i anotat al registre':'Temptativa descartada')&&$('d-m').open)$('d-m').close()}
  else if(d.fix){const[x,v,a,z]=d.fix.split('|');qv=[x,v];$('q-t').innerHTML=`<b>${PAV[v]}</b>, ${h(fd(x))}`;$('q-from').value=a;$('q-to').value=z;$('d-o').showModal()}
  else if(d.od){const o=S.opens[d.od];commit([['opens',d.od,null],['log',nid(),{at:new Date().toISOString(),k:'p',d:o.date,v:o.v,from:o.from,to:o.to,out:1}]],'Pista treta. Ho pots desfer.')}
  else if(d.act==='chg'){const c=list('matches').map(m=>({...base(m),id:m.id})).filter(m=>(wkOf(D(m))===wk||wkOf(m.date)===wk)&&moved(m)),q=(x,t,v)=>`${fd(x)}, ${t}${v?', '+v:''}`;c.length?copy('Canvis d’horari\n'+c.map(m=>`${m.cat}: ${m.home} – ${m.away}. De ${q(m.date,m.time,PAV[offV(m)]||m.venue)} a ${q(D(m),hm(T(m)),PAV[hv(m)]||m.venue)}`).join('\n'),'Canvis copiats'):toast('No hi ha canvis respecte a l’horari oficial d’aquesta jornada.')}
  else if(b.id==='m-off'){if(await commit(firm(curM,offic(S.matches[curM])),'Torna a l’horari oficial'))$('d-m').close()}
  else if(b.id==='m-del'){if(await commit([['matches',curM,null],...logOp(curM,base(S.matches[curM]),null)],'Partit eliminat. Ho pots desfer.'))$('d-m').close()}
  else if(b.id==='i-ok'){const ops=new Map();for(const m of parse($('i-text').value).out){const id=mid(m),o=S.matches[id];if(!o)ops.set(id,m);else{const n={...strip(o),...m,venue:m.venue||o.venue||''};if(o.date!==m.date||n.plan===m.time)delete n.plan;if(o.date!==m.date)delete n.pdate;if(n.pven&&(n.pven===offV(m)&&m.venue||o.venue!==n.venue))delete n.pven;if(n.tent&&(o.date!==m.date||o.venue!==n.venue||!moved(n)))delete n.tent;if(JSON.stringify(n)!==JSON.stringify(strip(o)))ops.set(id,n)}}
    if(!ops.size){toast('Tot estava ja carregat, sense canvis.');return}const f=[...ops.values()][0].date;if(await commit([...ops].map(([i,m])=>['matches',i,m]),ops.size+' partits desats')){wk=wkOf(f);tab='jornada';$('i-text').value='';$('d-imp').close();render()}}
  else if(d.pe){const p=S.people[d.pe];edit=d.pe;$('p-name').value=p.name;$('p-role').value=p.role;$('p-scope').value=p.wk||'';document.querySelectorAll('#p-teams input').forEach(x=>x.checked=(p.teams||[]).includes(x.value));$('p-day').value=p.off?.day??'';const fl=!p.off||full(p.off);$('p-all').checked=fl;$('p-from').value=fl?'09:00':p.off.from;$('p-to').value=fl?'14:00':p.off.to;hrsUI();$('p-title').textContent='Editar incompatibilitat';$('p-cancel').hidden=false;$('p-name').focus()}
  else if(d.pd)commit([['people',d.pd,null]],'Incompatibilitat treta. Ho pots desfer.')
  else if(d.tq)commit([['teams',d.tq,null]],'Equip tret. Ho pots desfer.')
  else if(d.bd)commit([['blocks',d.bd,null]],'Reserva treta')
  else if(b.id==='p-cancel')resetP()
  else if(b.id==='p-add'){const ts=allTeams(),ops=[],bad=[];for(const l of $('p-bulk').value.split('\n').filter(x=>x.trim())){const[n,r,t]=l.split(/[;\t]/).map(x=>(x||'').trim()),k=(t||'').split(',').map(x=>slug(x)),ok=k.every(x=>ts.some(y=>slug(y)===x));if(!n||!t||!ok){bad.push(l);continue}ops.push(['people',nid(),{...($('p-bscope').value?{wk:$('p-bscope').value}:{}),name:n,role:/^ent|^coach/i.test(r)?'Entrenador/a':/^del/i.test(r)?'Delegado/a':'Jugador/a',teams:k}])}
    if(!ops.length||await commit(ops,`${ops.length} incompatibilitats afegides`))$('p-bulk').value=bad.join('\n');if(bad.length)toast(`${bad.length} línies sense afegir: revisa el nom dels equips (${ts.slice(0,3).join(', ')}…).`)}});
let qv=null;
$('qf').addEventListener('submit',async e=>{e.preventDefault();const o={date:qv[0],v:qv[1],from:$('q-from').value,to:$('q-to').value};if(o.from>=o.to){toast('L’hora final ha de ser posterior a la inicial.');return}
  if(await commit([['opens',nid(),o],['log',nid(),{at:new Date().toISOString(),k:'p',d:o.date,v:o.v,from:o.from,to:o.to}]],'Pista aconseguida, anotada al registre')){$('d-o').close();if($('d-m').open)$('d-m').close()}});
document.addEventListener('change',e=>{const d=e.target.dataset,on=e.target.checked,now=new Date().toISOString();if(d.dn){const{id,...x}={...S.log[d.dn]};if(on)x.done=now;else delete x.done;commit([['log',d.dn,x]],on?'Marcat com a comunicat':'Torna a estar pendent de comunicar')}
  if(d.dp){const x=logOf(wk).find(x=>x.pre&&x.m===d.dp);if(x)commit([['log',nid(),{at:now,k:'m',pre:1,m:x.m,n:x.n,r:x.r,a:x.a,b:x.b,done:now}]],'Marcat com a comunicat')}});
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
$('i-text').addEventListener('input',chkImp);$('m-fd').addEventListener('toggle',()=>{if($('m-fd').open)$('m-far').innerHTML=far(curM)});for(const i of['o-mode','o-v','o-d'])$(i).addEventListener('change',runP);
$('mf').addEventListener('submit',async e=>{e.preventDefault();const m0=S.matches[curM],o=own(m0)&&isHome(m0),x={...m0,lock:$('m-lock').checked};if(!o)x.venue=$('m-venue').value.trim();const d=$('m-date').value,m=setP(x,d,o?$('m-pv').value:'',mm($('m-time').value));const tt=e.submitter?.value==='tt',keep=m0.tent&&same(spot(m0),spot(m));if(await commit(keep?[['matches',curM,m]]:(tt?tenta:firm)(curM,m),tt||keep?'Desat com a temptativa':'Partit desat')){wk=wkOf(d);$('d-m').close();render()}});
$('pf').addEventListener('submit',async e=>{e.preventDefault();const t=picked(),off=$('p-day').value;const eq=$('p-role').value==='Equipos',nmb=$('p-name').value.trim();if(!t.length||eq&&t.length<2){toast(eq?'Marca almenys dos equips.':'Marca almenys un equip.');return}if(!nmb&&!eq){toast('Escriu un nom o àlies.');return}if(off!==''&&!$('p-all').checked&&$('p-from').value>=$('p-to').value){toast('L’hora final ha de ser posterior a la inicial.');return}
  const p={name:nmb||allTeams().filter(x=>t.includes(slug(x))).join(' + '),role:$('p-role').value,teams:t};if($('p-scope').value)p.wk=$('p-scope').value;if(off!=='')p.off={day:off,...($('p-all').checked?DAY:{from:$('p-from').value,to:$('p-to').value})};if(await commit([['people',edit||nid(),p]],'Incompatibilitat desada'))resetP()});
$('cf').addEventListener('submit',e=>{e.preventDefault();const v=k=>$('c-'+k).value,c={hours:{},pref:{sat:v('psat'),sun:v('psun')}};for(const p of['g','c']){c.hours[p]={};for(const k of['sat','sun','wk']){const no=$('c-'+p+k+'n').checked,x=c.hours[p][k]=no?['00:00','00:00']:[v(p+k+0),v(p+k+1)];if(!no&&x[0]>=x[1]){toast('L’hora de tancament ha de ser posterior a la d’obertura.');return}}}for(const k of['slot','maxDay','preHome','preAway','hop'])c[k]=+v(k);c.slot=Math.max(15,c.slot);document.activeElement.blur();commit([['config','main',c]],'Horaris i marges desats')});
$('tf').addEventListener('submit',async e=>{e.preventDefault();const n=$('t-name').value.trim(),k=slug(n);if(allTeams().some(t=>slug(t)===k)){toast('Aquest equip ja hi és.');return}document.activeElement.blur();if(await commit([['teams',k,{name:n}]],'Equip afegit'))$('t-name').value=''});
$('bf').addEventListener('submit',async e=>{e.preventDefault();const b={name:$('b-name').value.trim(),v:$('b-v').value,date:$('b-date').value,...($('b-all').checked?DAY:{from:$('b-from').value,to:$('b-to').value})};if(b.from>=b.to){toast('L’hora final ha de ser posterior a la inicial.');return}document.activeElement.blur();if(await commit([['blocks',nid(),b]],'Franja reservada')){$('bf').reset();hrsUI()}});
document.addEventListener('change',e=>{const d=e.target.dataset,v=+e.target.value;if(d.td&&v>=15)commit([['teams',slug(d.td),{...S.teams[slug(d.td)],name:d.td,dur:v}]],'Durada desada');if(d.tp){const x={...S.teams[slug(d.tp)],name:d.tp};if(e.target.value)x.pav=e.target.value;else delete x.pav;commit([['teams',slug(d.tp),x]],'Pavelló desat')}if(d.vt&&e.target.value!==''&&v>=0)commit([['venues',slug(d.vt),{name:d.vt,min:v}]],'Viatge desat')});
document.addEventListener('pointerdown',e=>{const g=e.target.closest('[data-grip]');if(!g||e.button)return;const id=g.dataset.grip,m=S.matches[id];if(m.lock||!edit2||e.pointerType!=='mouse')return;e.preventDefault();g.setPointerCapture(e.pointerId);dragging=1;
  const el=g.parentElement,o=at({...m,id}),grab=e.clientY-el.getBoundingClientRect().top,x0=e.clientX+scrollX,y0=e.clientY+scrollY,cs=[...document.querySelectorAll('.court')];let t=o.t,c=g.closest('.court');el.classList.add('mv');
  const mv=x=>{el.style.transform=`translate(${x.clientX+scrollX-x0}px,${x.clientY+scrollY-y0}px)`;c=cs.find(k=>{const b=k.getBoundingClientRect();return x.clientX>=b.left&&x.clientX<=b.right&&x.clientY>=b.top&&x.clientY<=b.bottom})||c;cs.forEach(k=>k.classList.toggle('to',k===c));
    t=Math.max(0,Math.min(1425,Math.round((LO+(x.clientY-grab-c.getBoundingClientRect().top)/K)/15)*15));el.querySelector('.hh').textContent=hm(t)+'–'+hm(t+o.du)};
  const up=x=>{g.removeEventListener('pointermove',mv);g.removeEventListener('pointerup',up);g.removeEventListener('pointercancel',up);dragging=0;if(x.type==='pointerup'&&(t!==o.t||c.dataset.d!==o.d||c.dataset.v!==o.v)){render();ask(id,c.dataset.d,c.dataset.v,t)}else render()};
  g.addEventListener('pointermove',mv);g.addEventListener('pointerup',up);g.addEventListener('pointercancel',up)});
let dragging=0;
document.addEventListener('keydown',async e=>{const id=e.target.dataset?.grip;if(!id||!/^Arrow(Up|Down)$/.test(e.key)||S.matches[id].lock)return;e.preventDefault();const m=S.matches[id];ask(id,D(m),hv(m),Math.max(0,Math.min(1425,T(m)+(e.key==='ArrowUp'?-15:15))));});

/* ---------- arranque ---------- */
window.avisa=toast;window.abansDeSortir=async()=>{flush();await Promise.race([nq,new Promise(r=>setTimeout(r,4000))])};
render();
(async()=>{
  db=await window.DADES;nT.readOnly=!db.edita;
  const slow=setTimeout(()=>$('note').textContent='Les dades triguen a arribar. Ho continuo provant…',10000);
  for(const c of COLS)db.collection(c).onSnapshot(q=>{
    if(q.metadata.hasPendingWrites)return;if(busy){late[c]=q;return}take(c,q);if(!q.metadata.fromCache)got[c]=1;
    if(!ready&&COLS.every(x=>got[x])){ready=true;clearTimeout(slow);$('note').hidden=true;flush()}
    if(!dragging)render()
  },()=>{clearTimeout(slow);ready=false;$('note').hidden=false;$('note').textContent='S’ha perdut la connexió amb les dades. Torna a obrir la pàgina.'})})();
}
