// Stand-ins for the tests that need several phones and a slow, careless cloud.
// Each phone is the real store.js, core.js and games.js in its own sandbox; only the clock, the storage and the network are stand-ins.
const vm=require('vm'),fs=require('fs'),path=require('path'),A=require('assert'),src=['games.js','core.js','store.js'].map(f=>[f,fs.readFileSync(path.join(process.env.APP||path.join(__dirname,'..'),f),'utf8')]);
let seed=11;const rnd=k=>(seed=(seed*48271)%2147483647)%k,tick=()=>new Promise(r=>setImmediate(r));
let now=1e12,queue=[],id=0;const later=(f,ms=0)=>{queue.push({at:now+Math.max(0,ms),f,id:++id});return id},cancel=i=>{queue=queue.filter(q=>q.id!==i)};
const step=async()=>{if(!queue.length)return false;queue.sort((a,b)=>a.at-b.at||a.id-b.id);const q=queue.shift();now=Math.max(now,q.at);q.f();for(let i=0;i<4;i++)await tick();return true},run=async ms=>{const end=now+ms;while(queue.length&&queue.some(q=>q.at<=end)){queue.sort((a,b)=>a.at-b.at||a.id-b.id);await step()}now=Math.max(now,end)},settle=async()=>{await run(4e5)};
// the cloud: keeps the last thing written, tells everyone after a delay, and never checks for clashes itself
const cloud=()=>{const docs={},ears=[];return{docs,ears,writes:0,say(p,v){for(const e of ears)later(()=>e(p,v),20+rnd(400))}}};
function phone(C,name,skew=0,ro=false,room=Infinity,srcs=src){
 const me0={room},me=me0,box={},size=()=>Object.entries(box).reduce((n,[k,v])=>n+k.length+v.length,0),ls={getItem:k=>k in box?box[k]:null,setItem:(k,v)=>{v=String(v);if(size()-(k in box?k.length+box[k].length:0)+k.length+v.length>me.room)throw Object.assign(new Error('full'),{name:'QuotaExceededError'});box[k]=v},removeItem:k=>{delete box[k]}},local=new Proxy(ls,{ownKeys:()=>Object.keys(box),getOwnPropertyDescriptor:(t,k)=>k in box?{enumerable:true,configurable:true,value:box[k]}:undefined});
 const ctx=vm.createContext({console,localStorage:local,setTimeout:later,clearTimeout:cancel,addEventListener(){},navigator:{onLine:true},indexedDB:{open(){throw 0}},URL,URLSearchParams});vm.runInContext(`Date.now=()=>__now()+${skew}`,Object.assign(ctx,{__now:()=>now}));for(const [f,s] of srcs)vm.runInContext(s,ctx,{filename:f});
 const {F7:F,Store:S,claudeCloud}=vm.runInContext('({F7,Store,claudeCloud})',ctx);Object.assign(me0,{name,F,S,box,on:true,held:[],past:[],denied:0});S.open('');
 const net=f=>new Promise((yes,no)=>later(()=>{if(!me.on)return no({code:'unavailable'});try{yes(f())}catch(e){no(e)}},10+rnd(250)));
 const db={doc:p=>({get:()=>net(()=>({exists:!!C.docs[p],data:()=>JSON.parse(C.docs[p])})),set:v=>me.stuck?.(p)?new Promise(()=>{}):me.refuse?.(p)?net(()=>{me.denied++;throw{code:'invalid_argument'}}):net(()=>{if(ro){me.denied++;throw{code:'invalid_argument'}}C.writes++;C.docs[p]=JSON.stringify(v);C.say(p,C.docs[p])}),acquire:()=>net(()=>({acquired:true}))}),
  collection:c=>({onSnapshot(f){const D={},tell=()=>f({docs:Object.entries(D).map(([id,v])=>({id,data:()=>JSON.parse(v)})),metadata:{}});for(const p in C.docs)if(p.startsWith(c+'/'))D[p.slice(c.length+1)]=C.docs[p];const ear=(p,v)=>{if(!p.startsWith(c+'/'))return;if(!me.on)return me.held.push(()=>ear(p,v));D[p.slice(c.length+1)]=v;tell()};C.ears.push(ear);later(tell,rnd(200))}})};
 me.link=()=>S.connect(claudeCloud(db),ro);me.net=v=>{me.on=v;if(v){const h=me.held;me.held=[];h.forEach(f=>later(f,rnd(300)));S.again()}};
 me.game=()=>S.get('games/g1');
 me.act=fn=>{const a=me.game(),g=F.clone(a);fn(g);F.house(g);F.stamp(a,g);const ok=S.put('games/g1',g);if(ok)me.past.push([a,g]);return ok};
 me.undo=()=>{const s=me.past.pop();if(!s)return;const a=me.game(),g=F.patch(a,s[1],s[0]);F.stamp(a,g);S.put('games/g1',g)};
 return me}
module.exports={A,rnd,run,settle,cloud,phone,src,clock:()=>now,load:dir=>['games.js','core.js','store.js'].map(f=>[f,fs.readFileSync(path.join(dir,f),'utf8')])};
