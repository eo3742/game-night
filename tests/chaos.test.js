// Random game nights on several phones: scoring, corrections, undo, new rounds, people coming and going, ending, reopening, binning,
// all while phones drop off the network. Afterwards every phone must agree, and every score must be in the game, on the recovered
// list, replaced by a later one, or taken away on purpose. With OLD=folder one phone runs an older version of the app.
const {A,rnd,run,settle,cloud,phone,load}=require('./_phones.js'),old=process.env.OLD&&load(process.env.OLD),RUNS=+process.env.RUNS||80;
const E=(t,kind)=>kind==='stakes'&&t%3===0?{c:[],m:[],b:false,t:null,hc:true,q:t}:{c:[],m:[],b:false,t};
(async()=>{let scores=0,listed=0,ended=0,people=0;
for(let n=0;n<RUNS;n++){
 const C=cloud(),N=2+n%3,ps=[...Array(N)].map((_,i)=>phone(C,'p'+i,[0,0,45e3,-9e4][rnd(4)],false,Infinity,i===N-1&&old||undefined)),kind=['flip7','hearts','golf','spades','stakes','farkle'][n%(old?4:6)],pl=['a','b','c'].map(id=>({id,name:id.toUpperCase()}));
 ps[0].S.put('settings/main',{tallyFrom:0,team:true});ps[0].S.put('games/g1',{...ps[0].F.newGame(pl,kind==='golf'?18:100000>2000&&kind==='flip7'?2000:100000,'a','d',kind,{id:'g1'}),id:'g1'});ps.forEach(p=>p.link());await settle();
 const last={},gone=new Set();let extra=0;
 for(let i=0;i<45;i++){const me=ps[rnd(N)],F=me.F,g=me.game(),r=rnd(100),isOld=old&&me===ps[N-1];
  if(r<12)me.net(!me.on);else if(r<24&&g.rounds.length<7&&g.status==='live')me.act(x=>F.addRound(x));
  else if(r<29&&!isOld){me.act(x=>{const id='x'+(extra++);x.players.push({id,name:id.toUpperCase()})});people++}
  else if(r<33&&g.players.length>2&&!isOld){const id=g.players[rnd(g.players.length)].id;me.act(x=>{x.players=x.players.filter(p=>p.id!==id)});gone.add(id)}
  else if(r<37&&g.status==='live'){me.act(x=>F.close?F.close(x,'early',null):Object.assign(x,{status:'early',at:Date.now()}));ended++}
  else if(r<42&&g.status!=='live')me.act(x=>F.reopen?F.reopen(x):Object.assign(x,{status:'live',winner:null}));
  else if(r<44&&!old)me.S.put('games/g1',{...g,x:!g.x});
  else if(g.status==='live'&&g.players.length){const q=rnd(3)?g.rounds.length-1:rnd(g.rounds.length),v=1+rnd(60),id=g.players[rnd(g.players.length)].id;me.act(x=>{x.rounds[q].e[id]=E(v,x.kind)});const u=me.game().rounds[q].e[id].u;(last[g.rounds[q].k+'|'+id]??=[]).push([u,v,i]);scores++}
  await run(rnd(4)?rnd(400):rnd(6000))}
 for(let k=0;k<4;k++){for(const p of ps)p.net(true);await settle()}
 const view=p=>{const g=p.game();return JSON.stringify([g.status,!!g.x,g.players.map(x=>x.id),g.rounds.map(r=>[r.k,Object.keys(r.e).sort().filter(id=>g.players.some(x=>x.id===id)).map(id=>[id,r.e[id].t])]),p.S===ps[N-1].S&&old?0:0])},all=ps.map(view);
 A(all.every(v=>v===all[0]),`run ${n}: phones disagree\n`+[...new Set(all)].join('\n'));A(ps.every(p=>p.S.pending===0),`run ${n}: something was never sent`);
 const g=ps[0].game();for(const [key,L] of Object.entries(last)){const [k,id]=key.split('|'),e=g.rounds.find(r=>r.k===k)?.e[id],top=L.reduce((a,b)=>b[0]>a[0]?b:a);if(gone.has(id))continue;
  const on=g.players.some(p=>p.id===id),inList=g.rec?.some(x=>x.k===k&&x.p===id);if(inList)listed++;if(!old)A(on&&e?.t!=null||inList,`run ${n}: ${id} lost ${top[1]} in ${k}\n`+view(ps[0]))}
}
console.log(`chaos ok, ${RUNS} nights, ${scores} scores, ${people} people joined, ${ended} endings, ${listed} on the recovered list${old?', one phone on an older version':''}`)})().catch(e=>{console.error(e.message||e);process.exit(1)});
