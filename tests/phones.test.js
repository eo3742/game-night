// Many phones scoring one game at the same moment, some of them offline, on a slow and careless cloud.
// Each phone is the real store.js, core.js and games.js in its own sandbox; only the clock, the storage and the network are stand-ins.
const vm=require('vm'),fs=require('fs'),path=require('path'),A=require('assert'),src=['games.js','core.js','store.js'].map(f=>[f,fs.readFileSync(path.join(__dirname,'..',f),'utf8')]);
let seed=+process.argv[2]||11;const rnd=k=>(seed=(seed*48271)%2147483647)%k,tick=()=>new Promise(r=>setImmediate(r));
let now=1e12,queue=[],id=0;const later=(f,ms=0)=>{queue.push({at:now+Math.max(0,ms),f,id:++id});return id},cancel=i=>{queue=queue.filter(q=>q.id!==i)};
const step=async()=>{if(!queue.length)return false;queue.sort((a,b)=>a.at-b.at||a.id-b.id);const q=queue.shift();now=Math.max(now,q.at);q.f();for(let i=0;i<4;i++)await tick();return true},run=async ms=>{const end=now+ms;while(queue.length&&queue.some(q=>q.at<=end)){queue.sort((a,b)=>a.at-b.at||a.id-b.id);await step()}now=Math.max(now,end)},settle=async()=>{await run(4e5)};
// the cloud: keeps the last thing written, tells everyone after a delay, and never checks for clashes itself
const cloud=()=>{const docs={},ears=[];return{docs,ears,writes:0,say(p,v){for(const e of ears)later(()=>e(p,v),20+rnd(400))}}};
function phone(C,name,skew=0,ro=false){
 const box={},ls={getItem:k=>k in box?box[k]:null,setItem:(k,v)=>{box[k]=String(v)},removeItem:k=>{delete box[k]}},local=new Proxy(ls,{ownKeys:()=>Object.keys(box),getOwnPropertyDescriptor:(t,k)=>k in box?{enumerable:true,configurable:true,value:box[k]}:undefined});
 const ctx=vm.createContext({console,localStorage:local,setTimeout:later,clearTimeout:cancel,addEventListener(){},navigator:{onLine:true},indexedDB:{open(){throw 0}},URL,URLSearchParams});vm.runInContext(`Date.now=()=>__now()+${skew}`,Object.assign(ctx,{__now:()=>now}));for(const [f,s] of src)vm.runInContext(s,ctx,{filename:f});
 const {F7:F,Store:S,claudeCloud}=vm.runInContext('({F7,Store,claudeCloud})',ctx),me={name,F,S,box,on:true,held:[],past:[],denied:0};S.open('');
 const net=f=>new Promise((yes,no)=>later(()=>{if(!me.on)return no({code:'unavailable'});try{yes(f())}catch(e){no(e)}},10+rnd(250)));
 const db={doc:p=>({get:()=>net(()=>({exists:!!C.docs[p],data:()=>JSON.parse(C.docs[p])})),set:v=>net(()=>{if(ro){me.denied++;throw{code:'invalid_argument'}}C.writes++;C.docs[p]=JSON.stringify(v);C.say(p,C.docs[p])}),acquire:()=>net(()=>({acquired:true}))}),
  collection:c=>({onSnapshot(f){const D={},tell=()=>f({docs:Object.entries(D).map(([id,v])=>({id,data:()=>JSON.parse(v)})),metadata:{}});for(const p in C.docs)if(p.startsWith(c+'/'))D[p.slice(c.length+1)]=C.docs[p];const ear=(p,v)=>{if(!p.startsWith(c+'/'))return;if(!me.on)return me.held.push(()=>ear(p,v));D[p.slice(c.length+1)]=v;tell()};C.ears.push(ear);later(tell,rnd(200))}})};
 me.link=()=>S.connect(claudeCloud(db),ro);me.net=v=>{me.on=v;if(v){const h=me.held;me.held=[];h.forEach(f=>later(f,rnd(300)));S.again()}};
 me.game=()=>S.get('games/g1');
 me.act=fn=>{const a=me.game(),g=F.clone(a);fn(g);F.house(g);F.stamp(a,g);const ok=S.put('games/g1',g);if(ok)me.past.push([a,g]);return ok};
 me.undo=()=>{const s=me.past.pop();if(!s)return;const a=me.game(),g=F.patch(a,s[1],s[0]);F.stamp(a,g);S.put('games/g1',g)};
 return me}
const view=p=>{const g=p.game();return JSON.stringify([g.status,g.rounds.map(r=>[r.k,r.d,g.players.map(x=>{const e=r.e[x.id];return p.F.has(e)?p.F.pts(e):null})])])};
(async()=>{let games=0,scores=0,offline=0,writes=0;const kinds=['flip7','farkle','hearts','golf','spades'];
for(let n=0;n<60;n++){
 const C=cloud(),N=2+n%5,ps=[...Array(N)].map((_,i)=>phone(C,'p'+i,[0,0,45e3,-9e4,3e5][rnd(5)])),k=kinds[n%5],one=ps[0],pl=ps.map((_,i)=>({id:'p'+i,name:'P'+i}));
 one.S.put('settings/main',{tallyFrom:0,team:true});one.S.put('games/g1',{...one.F.newGame(pl,k==='golf'?18:100000,'p0','d',k,{id:'g1'}),id:'g1'});for(const p of ps)p.link();await settle();
 for(const p of ps)A(p.game(),'everyone has the game');
 // every phone scores its own player, in whichever round it thinks is on, and starts the next round when it sees everyone is done
 const want={};for(let i=0;i<40;i++){const me=ps[rnd(N)],i2=ps.indexOf(me),g=me.game(),r=rnd(100);
  if(r<12){me.net(!me.on);offline+=!me.on}
  else if(r<30&&g.rounds.length<8)me.act(x=>me.F.addRound(x));                          // on purpose without waiting: several phones start a round at once
  else{const q=rnd(3)?g.rounds.length-1:rnd(g.rounds.length),v=1+rnd(60);me.act(x=>{x.rounds[q].e['p'+i2]={c:[],m:[],b:false,t:v}});want[g.rounds[q].k+'|p'+i2]=v;scores++}
  await run(rnd(4)?rnd(300):rnd(5000))}
 for(const p of ps)p.net(true);await settle();
 const all=ps.map(view);A(all.every(v=>v===all[0]),`phones disagree in run ${n}\n`+[...new Set(all)].join('\n'));
 const g=one.game();for(const [key,v] of Object.entries(want)){const [rk,pid]=key.split('|'),r=g.rounds.find(r=>r.k===rk);A(r,`run ${n}: a whole round was lost`);A.equal(r.e[pid]?.t,v,`run ${n}: ${pid} lost a score`)}
 A(ps.every(p=>p.S.pending===0&&p.S.state==='live'),'everything was sent');A.equal(new Set(g.rounds.map(r=>r.k)).size,g.rounds.length);
 // closing and opening the page again shows the same thing
 const again=JSON.parse(one.box['flip7.v3.doc.games/g1']);A.equal(JSON.stringify(again.rounds),JSON.stringify(one.game().rounds));games++;writes+=C.writes}
// ---- everybody taps "Start round 2" and scores while nobody has a connection ----
{const C=cloud(),ps=[0,1,2].map(i=>phone(C,'p'+i)),pl=ps.map((_,i)=>({id:'p'+i,name:'P'+i}));ps[0].S.put('games/g1',{...ps[0].F.newGame(pl,200,'p0','d','flip7',{id:'g1'}),id:'g1'});ps.forEach(p=>p.link());await settle();ps.forEach(p=>p.net(false));
 ps.forEach((p,i)=>{p.act(x=>{pl.forEach(q=>{x.rounds[0].e[q.id]={c:[],m:[],b:false,t:10}})});p.act(x=>p.F.addRound(x));p.act(x=>{x.rounds[1].e['p'+i]={c:[],m:[],b:false,t:20+i}})});await run(5000);A(ps[0].S.pending>0&&ps[0].S.state==='offline');
 ps.forEach(p=>p.net(true));await settle();for(const p of ps){A.equal(p.game().rounds.length,2);A.deepEqual(pl.map(q=>p.F.total(p.game(),q.id)),[30,31,32])}
 // one phone takes the round back while another has already scored in it: the scored round stays
 ps[0].act(x=>p0(x));function p0(x){ps[0].F.addRound(x)}await settle();ps[1].net(false);ps[1].act(x=>{x.rounds[2].e.p1={c:[],m:[],b:false,t:44}});ps[0].undo();ps[1].net(true);await settle();for(const p of ps)A.equal(p.F.total(p.game(),'p1'),75,'a score made meanwhile survives');
 // taking back an empty round takes it back everywhere, and it stays gone
 ps[2].act(x=>ps[2].F.addRound(x));await settle();A.equal(ps[0].game().rounds.length,4);ps[2].undo();await settle();for(const p of ps)A.equal(p.game().rounds.length,3);
 // a dealer change on one phone while another starts and scores the next round
 ps[1].net(false);ps[1].act(x=>ps[1].F.addRound(x));ps[1].act(x=>{x.rounds[3].e.p1={c:[],m:[],b:false,t:5}});await run(3000);ps[0].act(x=>{x.rounds[2].d='p2'});ps[1].net(true);await settle();for(const p of ps){A.equal(p.game().rounds.length,4,'the new round survives');A.equal(p.game().rounds[2].d,'p2');A.equal(p.F.total(p.game(),'p1'),80)}
 // starting again clears it on every phone
 ps[0].act(x=>ps[0].F.fresh(x,'p0'));await settle();for(const p of ps){A.equal(p.game().rounds.length,1);A(!p.F.anyScore(p.game()))}}
// ---- a phone that may only watch can't change anything, here or anywhere else ----
{const C=cloud(),a=phone(C,'a'),w=phone(C,'w',0,true),pl=[{id:'x',name:'X'},{id:'y',name:'Y'}];a.S.put('games/g1',{...a.F.newGame(pl,200,'x','d','flip7',{id:'g1'}),id:'g1'});a.link();w.link();await settle();A(w.game(),'a watcher sees the game');const was=view(w);A(!w.act(x=>{x.rounds[0].e.x={c:[],m:[],b:false,t:99}}),'refused');A.equal(view(w),was);A.equal(w.S.pending,0);await settle();A.equal(view(a),was);
 a.act(x=>{x.rounds[0].e.x={c:[],m:[],b:false,t:12}});await settle();A.equal(w.F.total(w.game(),'x'),12,'a watcher sees new scores');A.equal(C.writes>0&&w.denied,0)}
console.log(`phones ok, ${games} games, ${scores} scores, ${offline} times offline, none lost`)})().catch(e=>{console.error(e);process.exit(1)});
