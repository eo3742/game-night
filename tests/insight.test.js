// The deeper statistics, checked against small histories worked out by hand and against a second, slower way of counting.
const F=require('../core.js'),I=require('../insight.js'),X=GAMES,A=require('assert');let n=0;const eq=(a,b,m)=>{n++;A.deepEqual(a,b,m)},ok=(c,m)=>{n++;A(c,m)};
const prof=Object.fromEntries('abcdef'.split('').map(k=>[k,{name:({a:'Ann',b:'Ben',c:'Cat',d:'Dee',e:'Eli',f:'Fay'})[k],aka:[],into:null}])),P=F.people(prof),H=36e5;let id=0;
// rounds: one list of scores per round, in seat order. The winner is worked out the way the app does it.
const game=(kind,who,rows,at=++id*30*H,o={})=>{const pl=[...who].map(k=>({id:k,name:prof[k]?.name||'Guest',...(prof[k]?{}:{guest:true})})),g=F.newGame(pl,o.goal??(kind==='flip7'?200:X.defs[kind].goal||0),o.dealer||who[0],'x',kind);rows.forEach((r,i)=>{if(i)F.addRound(g);r.forEach((v,j)=>g.rounds[i].e[who[j]]={c:[],m:[],b:false,t:v})});g.id='g'+(++id);g.at=at;g.created=at-H;g.status=o.early?'early':'done';const L=F.leaders(g);g.winner=o.early?null:o.winner??(L.ids.length===1?L.ids[0]:null);const c=F.cleanDoc('games/'+g.id,{...g,u:9});return F.summary(g.id,c,P)};
const simple=(who,scores,at,kind='flip7')=>game(kind,who,[scores.map(v=>Math.floor(v/2)+1),scores.map(v=>v-Math.floor(v/2)-1)],at);
// ---- places, low scores, ties, guests, teams, games that don't count ----
const pl=s=>I.rows([s])[0]?.P.map(p=>[p.key,p.place,p.won]);
eq(pl(simple('abc',[210,100,150])),[['a',1,true],['b',3,false],['c',2,false]]);eq(pl(simple('abc',[210,100,100])).map(x=>x[1]),[1,2,2]);eq(pl(game('golf','ab',[[5,1],[4,2]])),[['b',1,true],['a',2,false]]);eq(pl(game('golf','ab',[[3,3]])).map(x=>[x[1],x[2]]),[[1,false],[1,false]]);
eq(pl(simple('a',[210])),undefined);eq(I.rows([game('flip7','ab',[[90,3],[5,6]],1,{early:true})]),[]);
{const g=F.newGame([...'abcd'].map(k=>({id:k,name:prof[k].name})),21,'a','x','setback');for(let i=0;i<6;i++){if(i)F.addRound(g);X.setHand(g,g.rounds[i],{by:'b',bid:4,hi:1,lo:1,jk:1,gm:1})}g.status='done';g.winner='b';g.at=5;const s=F.summary('t',F.cleanDoc('games/t',{...g,u:9}),P);eq(pl(s).sort().map(x=>[x[0],x[1],x[2]]),[['a',2,false],['b',1,true],['c',2,false],['d',1,true]]);eq(I.rows([s])[0].P.map(p=>[p.key,p.f]).sort(),[['a',0],['b',1],['c',0],['d',1]]);eq(I.points(I.rows([s])[0]),{a:0,b:2,c:0,d:2})}
// ---- finish scores: 1 for first, 0 for last, ties share, and luck gives a half at any table ----
eq(I.rows([simple('abc',[210,100,150])])[0].P.map(p=>[p.key,p.f]),[['a',1],['b',0],['c',.5]]);eq(I.rows([simple('abc',[210,100,100])])[0].P.map(p=>p.f),[1,.25,.25]);eq(I.rows([game('golf','ab',[[3,3]])])[0].P.map(p=>p.f),[.5,.5]);
// the last ten games against before: loses twenty, then wins ten
{const S=[];for(let i=0;i<20;i++)S.push(simple('ab',[100,210]));for(let i=0;i<10;i++)S.push(simple('ab',[210,100]));const c=I.change(I.mine(S,'a'));eq([c.now,c.was,c.clear,c.down],[100,0,true,false]);eq(I.change(I.mine(S,'b')).down,true);eq(I.change(I.mine(S.slice(0,10),'a')),null)}
// what the others are like doesn't matter, only the places
{const A1=[],B1=[];for(let i=0;i<12;i++){A1.push(simple('ab',[210,100],i+1));B1.push(simple('ac',[210,100],i+1))}eq(I.mine(A1,'a').map(x=>x.f),I.mine(B1,'a').map(x=>x.f))}
// ---- comebacks and leads, counted by hand ----
{const g=game('flip7','ab',[[10,90],[20,40],[150,10],[60,20]]),t=I.comebacks([g]);eq(t.list.map(x=>[x.key,x.v,x.share,x.round]),[['a',100,50,2]]);const l=I.leads([g],1);eq([l.all,l.kept,l.list[0].key,l.list[0].won],[1,0,'b',0]);eq(I.comebacks([game('flip7','ab',[[90,10],[150,20]])]).count,0);
 const low=game('golf','ab',[[9,1],[9,1],[-5,9],[-5,9]]);eq(I.comebacks([low]).list.map(x=>[x.key,x.v]),[['a',16]]);eq(I.leads([game('flip7','ab',[[50,50],[50,50],[110,10]])],1).all,0,'level at halfway is not a lead');eq(I.comebacks([game('yahtzee','ab',[[100,200]],undefined,{winner:'b'})]).games,0)}
// ---- close games: within a tenth of the winning score ----
{const S=[simple('ab',[210,191]),simple('ab',[189,205]),simple('ab',[210,100]),simple('ab',[200,180])],t=I.close(S,1);eq(t.all,3);eq(t.list.map(x=>[x.key,x.n,x.won]),[['a',3,2],['b',3,1]]);const h=game('hearts','abc',[[100,50,56]]);eq(I.close([h],1).list.map(x=>[x.key,x.won]),[['b',1],['c',0]])}
// ---- steadiness, seats and personal bests ----
{const S=[200,220,200,220,210].map((v,i)=>simple('ab',[v,i%2?20:180])),G0=0;
 const G=[game('flip7','abc',[[10,200,5]],undefined,{dealer:'a'}),game('flip7','abc',[[10,200,5]],undefined,{dealer:'c'}),game('flip7','abc',[[200,10,5]],undefined,{dealer:'a'})],q=I.seats(G);eq(q.seats.map(x=>[x.k,x.n,x.won,x.usual]),[['first',3,1,33],['mid',3,1,33],['last',3,1,33]]);eq(q.deal.n,3);eq(q.deal.on,Math.round((10+5+200)/3*10)/10);
 const b=I.bests([simple('ab',[150,205]),simple('ab',[210,100]),simple('ab',[205,190]),simple('ab',[230,211])],'flip7');eq(b.list[0].steps.map(x=>[x.s,x.game]),[[150,1],[210,2],[230,4]]);eq(b.list[0].since,0);eq(b.list[1].line,[205,205,205,211]);eq(I.bests([game('golf','ab',[[9,3]]),game('golf','ab',[[5,8]])],'golf').list.map(x=>[x.key,x.v]),[['b',3],['a',5]])}
// ---- game nights ----
{const T=1e12,S=[simple('abc',[210,100,150],T),simple('abc',[100,210,150],T+H),simple('ab',[210,100],T+2*H),simple('ab',[100,210],T+30*H)],N=I.nights(S,Infinity);eq(N.length,2);const x=N[1];eq(x.games.length,3);eq(x.table.map(r=>[r.key,r.pts,r.wins,r.rank]),[['a',5,2,1],['b',3,1,2],['c',2,0,3]]);eq(x.champs.map(c=>c.key),['a']);eq(N[0].champs,[],'one game is not a night');
 const c=I.champions(S);eq(c.nights,1);eq(c.list.map(r=>[r.key,r.won]),[['a',1],['b',0],['c',0]]);ok(x.awards.some(a=>a.k==='round'));eq(I.nights([simple('ab',[210,1],T),simple('ab',[1,210],T+H)])[0].champs.length,2,'level nights share the title');
 // the fairer points: a big game no longer decides a night, and somebody who drops in and wins twice doesn't take it
 const big=simple('abcdef',[210,10,60,70,80,90],T),two=[simple('ab',[100,210],T+H),simple('ab',[100,210],T+2*H)],Q=[big,...two];eq(I.nights(Q,Infinity)[0].champs.map(c=>c.key),['a']);eq(I.nights(Q)[0].champs.map(c=>c.key),['b']);
 const four=[[1,1,1,0],[0,0,0,0]],Y=[simple('abcd',[210,1,2,3],T),simple('abcd',[210,1,2,3],T+H),simple('abce',[100,1,2,210],T+2*H),simple('abce',[210,1,2,190],T+3*H)],W=I.nights(Y)[0];eq(W.table[0].key,'a');eq(W.table[0].pts,7.8);const drop=I.nights([simple('ab',[210,1],T),simple('bc',[210,1],T+H),simple('bc',[210,1],T+2*H),simple('bc',[210,1],T+3*H)])[0];eq(drop.table.find(x=>x.key==='a').rank,null,'one game of four is not enough to be placed')}
// ---- the same numbers from a second, slower count, over a long random history of every kind of game ----
let seed=3;const rnd=k=>(seed=(seed*48271)%2147483647)%k,S=[],kinds=['flip7','uno','golf','hearts','farkle','spades','phase10','cribbage'];
for(let i=0;i<400;i++){const k=kinds[rnd(8)],who=[...'abcdef'].sort(()=>rnd(2)-.5).slice(0,2+rnd(4)).join(''),R=2+rnd(8);S.push(game(k,who,Array.from({length:R},()=>[...who].map((_,j)=>k==='uno'||k==='cribbage'&&0?j?0:rnd(90):rnd(60)*(k==='farkle'?50:1))),1e12+i*(rnd(3)?H:9*H)))}
{for(const g of I.rows(S))ok(Math.abs(g.P.reduce((s,p)=>s+p.f,0)/g.P.length-.5)<1e-9||g.teams,'finish scores average a half');
 const N=I.nights(S,Infinity);eq(N.reduce((s,x)=>s+x.games.length,0),I.rows(S).length);for(const x of N){const want={};for(const g of x.games)for(const p of g.P)want[p.key]=(want[p.key]||0)+g.P.filter(q=>q.place>p.place).length+(p.won?1:0);eq(Object.fromEntries(x.table.map(r=>[r.key,r.pts])),want)}
 for(const f of [()=>I.comebacks(S),()=>I.leads(S),()=>I.close(S),()=>I.nights(S),()=>I.seats(S),()=>I.bests(S,'flip7'),()=>I.champions(S),()=>N]){const t=JSON.stringify(f());ok(!/NaN|undefined|Infinity|:null,"v"/.test(t))}
 for(const f of [I.comebacks,I.leads,I.close,I.champions,I.nights,I.seats])ok(f([]));eq(I.bests([],'uno').list,[])}
const t0=Date.now(),big=[];for(let i=0;i<5;i++)big.push(...S.map(s=>({...s,id:s.id+'_'+i,at:s.at+i*1e10})));I.champions(big);I.nights(big);ok(Date.now()-t0<3000,'quick with 2,000 games');
console.log('insight ok',n,'checks');
