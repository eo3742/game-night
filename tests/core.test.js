const F=require('../core.js'),A=require('assert');
const E=(c=[],m=[],o={})=>({...F.empty(),c,m,...o});
// scoring
A.equal(F.pts(E([12,11,10],['×2','+4'])),70);A.equal(F.pts(E([0,1,2,3,4,5,6])),36);A.equal(F.pts(E([12,11,10,9,8,7,6],F.MODS)),171);
A.equal(F.pts(E([12],[],{b:true})),0);A.equal(F.pts(E([],['+10'])),10);A.equal(F.breakdown(E([12,11,10],['+4','×2'])),'(12 + 11 + 10) × 2 + 4 = 70');
// brute-force every one of the 2^13*2^6 hands of up to 7 cards against a separate calculation
let hands=0,seen=new Set();
for(let a=0;a<8192;a++){const c=[];for(let i=0;i<13;i++)if(a>>i&1)c.push(i);if(c.length>7)continue;
 for(let b=0;b<64;b++){const m=F.MODS.filter((_,i)=>b>>i&1);let w=0;for(const x of c)w+=b&32?2*x:x;for(let i=0;i<5;i++)if(b>>i&1)w+=2*(i+1);if(c.length==7)w+=15;const v=F.pts(E(c,m));if(v!==w)throw Error('bad '+c+m);seen.add(v);hands++}}
A.deepEqual([...seen].sort((a,b)=>a-b),[...F.possible].sort((a,b)=>a-b));A.equal(Math.max(...seen),171);
A(F.checkTyped(172).bad&&F.checkTyped(-1).bad&&F.checkTyped(1.5).bad&&!F.checkTyped(50));
const no=[...Array(172).keys()].filter(n=>!F.possible.has(n));
// names
A(F.near('Sam','Samantha')&&F.near('Marc','Mark')&&!F.near('Jo','Max')&&F.norm(' ÉMILE ')==='emile');
// whole games with 2 to 18 players, played by the step logic
for(let n=1;n<=18;n++)for(let k=0;k<30;k++){
 const pl=[...Array(n)].map((_,i)=>({id:'p'+i,name:'P'+i})),g=F.newGame(pl,200,'p'+(k%n),'d');let guard=0;
 for(;;){if(++guard>20000)throw Error('stuck');if(!F.has(g.rounds[g.r].e[g.p]))g.rounds[g.r].e[g.p]=Math.random()<.3?E([],[],{b:true}):E([12,11,(k*7+guard)%11]);
  const s=F.step(g);if(s.k==='next')g.p=s.p;else if(s.k==='round')F.addRound(g);else if(s.k==='finish'){g.status='done';g.winner=s.p;break}else throw Error(s.k)}
 g.rounds.forEach((r,i)=>A.equal(r.d,'p'+((k+i)%n)));const t=pl.map(p=>F.total(g,p.id));A.equal(t[pl.findIndex(p=>p.id===g.winner)],Math.max(...t));
 A.deepEqual(F.cleanDoc('games/'+g.id,{...g,u:5}).rounds,g.rounds)}
// statistics on a known set
const prof={a:{name:'Ann',aka:[],into:null},b:{name:'Bob',aka:['robert'],into:null},c:{name:'Bobby',aka:[],into:'b'}},P=F.people(prof);
const mk=(id,at,rows,winner,st='done')=>({v:2,id,status:st,at,goal:200,winner,players:[{id:'a',name:'x'},{id:'b',name:'y'}],rounds:rows.map(([x,y])=>({d:'a',e:{a:typeof x==='number'?E([],[],{t:x}):x,b:typeof y==='number'?E([],[],{t:y}):y}}))});
const B=E([],[],{b:true}),f7=E([12,11,10,9,8,7,6]);
const G=[mk('1',10,[[100,B],[B,B],[B,f7],[0,150]],'b'),mk('2',20,[[120,90],[100,120]],'a'),mk('3',30,[[150,10],[60,5]],'a'),mk('4',40,[[50,60]],null,'early')];
const old={score:210,name:'Robert',won:true,at:5,goal:200,rounds:4,players:[{name:'Robert',score:210},{name:'Ann',score:208},{name:'Zed',score:3}]};
const S=[...G.map(g=>F.summary(g.id,g,P)),F.summary('0',F.cleanDoc('games/0',old),P)],st=F.stats(S),r=st.rec;
A.deepEqual(r.wins,{v:2,who:['Bob','Ann'],at:undefined,note:undefined});A.equal(r.best.v,228);A.equal(r.best.who[0],'Bob');A.equal(r.come.v,100);A.equal(r.streak.v,2);A.equal(r.streak.who+'','Bob,Ann');
A.equal(r.bust.v,2);A.equal(r.close.v,2);A.equal(r.close.note,'210 to 208');A.equal(r.flips.v,1);A.equal(r.round.v,150);A.equal(r.table.v,220);A.equal(r.games.v,5);
const ann=st.players.find(x=>x.name==='Ann');A.equal(ann.fin,4);A.equal(ann.avg,(208+100+220+210)/4);A.equal(ann.pct,50);A.equal(st.players.length,2);A.deepEqual(st.fame.map(x=>x.s),[228,210]);
A.deepEqual(F.top(S,20).map(x=>x.rank).slice(0,5),[1,2,3,3,3]);
// bad data is refused or repaired
A.equal(F.cleanDoc('games/x',{v:2,players:[],rounds:[]}),null);A.equal(F.cleanDoc('games/<b>',G[0]),null);A.equal(F.cleanDoc('evil/x',{}),null);
A.deepEqual(F.cleanDoc('games/z',{...G[0],rounds:[{d:'q',e:{a:{c:[3,3,99,'<'],m:['x']}}}]}).rounds,[{d:'a',e:{a:E([3])}}]);
// deck limits
const w=F.newGame([{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}],200,'a','d');w.rounds[0].e={a:E([2,1],['×2']),b:E([2,1]),c:E([2],['×2'])};
A.equal(F.warnings(w,0,'a',p=>p.name).length,3);
// freezes, cards, seats, duels
{const p={a:{name:'Ann',aka:[],into:null},b:{name:'Bob',aka:[],into:null}},Q=F.people(p),g=F.newGame([{id:'a',name:'Ann'},{id:'b',name:'Bob'}],200,'a','x'),fz=(e)=>({...e,f:true});
A(F.has(fz(E()))&&F.pts(fz(E()))===0&&F.pts(fz(E([12,3])))===15);A.equal(F.breakdown(fz(E([12,3]))),'12 + 3 = 15, frozen');
g.rounds=[{d:'a',e:{a:E([12,11],['×2']),b:fz(E([12,5]))}},{d:'b',e:{a:B,b:E([12,1,2,3,4,5])}},{d:'a',e:{a:E([],[],{t:100}),b:fz(E([],[],{t:30}))}},{d:'b',e:{a:E([12,10,9,8,7,4]),b:B}}];g.status='done';g.winner='a';g.at=9;
const c=F.cleanDoc('games/g',{...g,u:1});A.equal(c.rounds[0].e.b.f,true);A.equal(F.cleanDoc('games/g',{...g,rounds:[{d:'a',e:{a:{...B,f:true}}}]}).rounds[0].e.a.b,true);
const sp=F.clone(g);sp.at=10;sp.winner='b';sp.rounds=[34,34,33].map((v,i)=>({d:'a',e:{a:E([],[],{t:v}),b:E([],[],{t:[70,70,69][i]})}}));
const s=F.stats([F.summary('g',g,Q),F.summary('h',sp,Q)]),r=s.rec,[a,b]=['Ann','Bob'].map(n=>s.players.find(x=>x.name===n));
A.equal(s.skipped,1);A.equal(b.frozen,2);A.equal(b.frozePts,47);A.equal(b.frate,50);A.equal(a.brate,25);A.equal(a.rounds,4);A.equal(a.held,4);A.equal(b.held,6);A.equal(r.six.v,1);A.deepEqual(r.six.who,['Ann','Bob']);
A.equal(r.extra.v,23);A.equal(r.lucky.card,12);A.equal(r.lucky.v,2);A.equal(r.fast.v,3);A.equal(r.heart.v,101);A.deepEqual(r.now.who,['Bob']);A.equal(r.clutch,null,'five wins before anybody is called clutch');A.equal(a.close,50);A.equal(r.second.v,1);A.equal(r.round.v,100);
A.equal(s.seat.deal,(46+27+100+0)/4);A.equal(s.seat.notDeal,(17+0+30+50)/4);}
console.log('ok',hands,'hands; impossible scores',no.join(' '));
