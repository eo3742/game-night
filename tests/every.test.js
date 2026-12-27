// Every game in the app, checked the same way. Adding a game without adding it here makes this test fail.
const F=require('../core.js'),X=GAMES,A=require('assert'),fs=require('fs'),path=require('path');
const kinds=['flip7',...Object.keys(X.defs)],T=(t,o)=>({c:[],m:[],b:false,t,...o}),ids='abcd';let n=0,seed=7;const eq=(a,b,m)=>{n++;A.deepEqual(a,b,m)},rnd=k=>(seed=(seed*1103515245+12345)%2147483648)%k;
const opts=k=>X.options(k),goalOf=k=>k==='flip7'?200:X.defs[k].goal||0,np=k=>k==='setback'?4:3;
const game=(k,more={})=>F.newGame([...ids].slice(0,np(k)).map(id=>({id,name:id.toUpperCase()})),more.goal??goalOf(k),'a','d',k,more),clean=g=>{const c=F.cleanDoc('games/'+g.id,{...F.clone(g),u:g.u||9});c.r=Math.min(g.r,c.rounds.length-1);return c},tot=g=>g.players.map(p=>F.total(g,p.id));

// ---- the usual rules are written down in locked.json. Changing one on purpose means changing that file too ----
const file=path.join(__dirname,'locked.json'),now=Object.fromEntries(kinds.map(k=>[k,{goal:goalOf(k),low:!!X.defs[k]?.low,rules:Object.fromEntries(opts(k).map(o=>[o.k,o.v]))}]));
if(process.argv.includes('--lock'))fs.writeFileSync(file,JSON.stringify(now,null,1));
const locked=JSON.parse(fs.readFileSync(file));eq(Object.keys(locked).sort(),[...kinds].sort(),'a game was added or removed: run `node tests/every.test.js --lock` after adding its tests');for(const k of kinds)eq(now[k],locked[k],'the usual rules of '+k+' changed');

// ---- every button and card in every game is worth what it says, as it is and with a house rule ----
const worth={farkle:t=>({t1:'ones',st:'straight',pp:'pairs',tt:'triples'})[t]};let buttons=0;
for(const k of kinds.slice(1)){const d=X.defs[k];if(!d.cards||k==='rummikub')continue;for(const [t,,v] of d.cards){const g=game(k);g.rounds[0].e.a=T(null,{a:[t,t]});eq(tot(clean(g))[0],2*v||0,k+' '+t);buttons++;
 const rule=X.rolls(k)?worth.farkle(t):k==='skipbo'?null:'c_'+t;if(!rule)continue;const o=opts(k).find(o=>o.k===rule),v2=rule==='ones'?1000:v===7?9:7;const h=game(k,{hr:{[rule]:v2}});h.rounds[0].e.a=T(null,{a:[t,t]});eq(tot(clean(h))[0],2*v2,`${k} ${t} with a house rule`)}}
{const d=X.defs.rummikub;for(const [t,,v] of d.cards){const g=game('rummikub');g.rounds[0].e={a:T(null,{a:[t]}),b:T(null,{w:true}),c:T(null,{q:0})};eq(tot(clean(g)),[-v,v,0],'rummikub '+t);buttons++}}

// ---- every other rule does something: the score, the winner, or what the page asks for ----
const y=o=>T(null,{y:o}),up={u1:3,u2:6,u3:9,u4:12,u5:15,u6:18,yz:50},S7=T(null,{c:[0,1,2,3,4,5,6]});
const effect={flip7:{bonus:[30,g=>{g.rounds[0].e.a=F.clone(S7)},g=>tot(g)[0],36,51]},
 farkle:{ones:[1000,()=>{},g=>X.farkle([1,1,1],F.def(g)).pts,300,1000],kinds:['double',()=>{},g=>X.farkle([2,2,2,2],F.def(g)).pts,1000,400],straight:[0,()=>{},g=>X.farkle([1,2,3,4,5,6],F.def(g)).dead.length,0,4],pairs:[500,()=>{},g=>X.farkle([2,2,3,3,4,4],F.def(g)).pts,1500,500],four2:[false,()=>{},g=>X.farkle([2,2,2,2,4,4],F.def(g)).dead.length,0,2],triples:[1000,()=>{},g=>X.farkle([2,2,2,3,3,3],F.def(g)).pts,2500,1000],open:[500,g=>{g.rounds[0].e.a=T(300)},g=>tot(g)[0],300,0],pen:[1000,g=>{for(let i=0;i<3;i++){if(i)F.addRound(g);g.rounds[i].e.a=T(null,{b:true})}},g=>tot(g)[0],0,-1000]},
 yahtzee:{joker:['off',()=>{},g=>X.yScore('ls',[4,4,4,4,4],{yz:50,u4:12},F.def(g)),40,0],extra:[50,g=>{g.rounds[0].e.a=y({yz:50,yb:2})},g=>tot(g)[0],250,150],top:[50,g=>{g.rounds[0].e.a=y(up)},g=>tot(g)[0],148,163]},
 pigs:{oink:['turn',g=>{g.rounds[0].e.a=T(30);F.addRound(g);g.rounds[1].e.a=T(null,{z:true})},g=>tot(g)[0],0,30]},skipbo:{win:[50,g=>{g.rounds[0].e.a=T(null,{a:['B']})},g=>tot(g)[0],25,50],card:[10,g=>{g.rounds[0].e.a=T(null,{a:['1']})},g=>tot(g)[0],5,10]},
 rummikub:{lay:[50,()=>{},g=>X.rule(F.def(g),'lay'),30,50]},rummy:{lay:[40,()=>{},g=>X.rule(F.def(g),'lay'),0,40]},canasta:{lay:[false,()=>{},g=>X.rule(F.def(g),'lay'),true,false]},
 hearts:{moon:[true,g=>{g.rounds[0].e.a=T(-26)},g=>(F.def(g).cards.length),3,4]},
 spades:{bids:[true,g=>{g.rounds[0].e.a=T(5,{bd:4,tr:6})},g=>tot(g)[0],5,42],bagpen:[50,()=>{},g=>X.rule(F.def(g),'bagpen'),100,50]},gin:{split:[true,()=>{},g=>F.def(g).cards.length,4,5],gin:[20,()=>{},g=>X.rule(F.def(g),'gin'),25,20],under:[10,()=>{},g=>X.rule(F.def(g),'under'),25,10]},
 skyjo:{ender:[true,g=>{g.rounds[0].e={a:T(5,{en:true}),b:T(5),c:T(9)}},g=>tot(g)[0],5,10]},
 setback:{must:[false,g=>hands(g,[[...Array(5).fill(['a',4,0,0,0,0])],['b',2,1,1,0,0]]),g=>F.step(g).k,'round','finish'],cap:[true,g=>hands(g,[[...Array(5).fill(['a',4,0,0,0,0])],['b',2,1,1,0,0]]),g=>tot(g)[0],22,20]}};
effect.stakes=effect.farkle;
function hands(g,[L,last]){[...L,last].forEach(([by,bid,hi,lo,jk,gm],i)=>{if(i)F.addRound(g);X.setHand(g,g.rounds[i],{by,bid,hi,lo,jk,gm})})}
for(const k of kinds)for(const o of opts(k)){if(o.card)continue;if(o.note){const g=game(k,{hr:{[o.k]:true}});if(k!=='catan')g.rounds[0].e.a=k==='rummikub'?T(null,{w:true}):T(5);const c=clean(g);eq(c.hr[o.k],true);const h=game(k);h.rounds[0].e=F.clone(g.rounds[0].e);eq(tot(c),tot(clean(h)),k+': a reminder changed a score');eq(X.setup(k,g.goal,c).set,X.setup(k,g.goal,clean(h)).set,'a reminder split the statistics');continue}const t=effect[k]?.[o.k];A(t,`no test for the ${o.k} rule of ${k}`);const [v,set,get,usual,house]=t;for(const [hr,want] of [[null,usual],[{[o.k]:v},house]]){const g=game(k,hr?{hr}:{});set(g);const c=clean(g);c.r=c.rounds.length-1;eq(get(c),want,`${k} ${o.k} ${hr?'changed':'as usual'}`)}}

// ---- how every game ends: not yet, a win, and a tie ----
const E=(k,v)=>k==='phase10'?T(v,{ph:true}):T(v),fill=(k,rows,goal)=>{const g=game(k,goal?{goal}:{});rows.forEach((r,i)=>{if(i)F.addRound(g);r.forEach((v,j)=>g.rounds[i].e[ids[j]]=typeof v==='number'?E(k,v):v)});const c=clean(g);c.r=c.rounds.length-1;const s=F.step(c);return s.k==='finish'?'win '+(s.p||s.ids.join('+')):s.k+(s.tied!=null?' tied':'')+(s.free?' free':'')};
const box=(v)=>y({ch:v,...Object.fromEntries(X.CATS.filter(c=>c!=='ch').map(c=>[c,0]))}),cat=(s,c,v)=>T(null,{k:{s,c,v,road:false,army:false}}),rk=(q,w)=>T(null,{q,...(w?{w:true}:{})}),many=(m,r)=>Array(m).fill(r);
// [game, not finished yet, somebody wins, level at the top]
const ends={flip7:[[[199,0,0]],[[200,5,5]],'win a',[[200,200,5]],'round tied'],uno:[[[499,0,0]],[[500,0,0]],'win a',null],crowns:[many(10,[1,2,3]),many(11,[1,2,3]),'win a',many(11,[1,1,3]),'win a+b'],farkle:[[[9950,50,50]],[[10000,50,50]],'win a',[[10000,10000,50]],'win a+b'],phase10:[many(9,[5,10,15]),many(10,[5,10,15]),'win a',many(10,[5,5,15]),'round tied'],
 yahtzee:[null,[[box(30),box(20),box(10)]],'win a',[[box(30),box(30),box(10)]],'win a+b'],pigs:[[[99,5,5]],[[100,5,5]],'win a',null],skipbo:[[[495,0,0]],[[500,0,0]],'win a',null],tickets:[null,[[50,20,10]],'win a',[[50,50,10]],'win a+b'],golf:[many(8,[1,2,3]),many(9,[1,2,3]),'win a',many(9,[1,1,3]),'win a+b'],
 rummikub:[many(3,[rk(0,1),rk(5),rk(9)]),many(4,[rk(0,1),rk(5),rk(9)]),'win a',[...many(2,[rk(0,1),rk(5),rk(5)]),...many(2,[rk(5),rk(0,1),rk(5)])],'win a+b'],setback:null,catan:[[[cat(5,2,0),cat(2,0,0),cat(2,0,0)]],[[cat(2,4,0),cat(2,0,0),cat(2,0,0)]],'win a',null],
 hearts:[[[99,5,6]],[[100,5,6]],'win b',[[100,5,5]],'round tied'],spades:[[[499,5,6]],[[500,5,6]],'win a',[[500,500,6]],'round tied'],cribbage:[[[120,5,6]],[[121,5,6]],'win a',null],gin:[[[99,0,0]],[[100,0,0]],'win a',null],rummy:[[[499,5,6]],[[500,5,6]],'win a',[[500,500,6]],'round tied'],euchre:[[[9,0,0]],[[10,0,0]],'win a',null],canasta:[[[4999,5,6]],[[5000,5,6]],'win a',[[5000,5000,6]],'round tied'],train:[many(12,[1,2,3]),many(13,[1,2,3]),'win a',many(13,[1,1,3]),'win a+b'],skyjo:[[[99,5,6]],[[100,5,6]],'win b',[[100,5,5]],'win b+c'],blitz:[[[74,5,6]],[[75,5,6]],'win a',[[75,75,6]],'round tied'],cornhole:[[[20,0,0]],[[21,0,0]],'win a',null],
 scrabble:[[[500,5,6]],null,'',null],qwirkle:[[[500,5,6]],null,'',null]};       // these two end when people say so
ends.stakes=ends.farkle;
for(const k of kinds){A(k in ends,'no ending test for '+k);if(!ends[k])continue;const [no,yes,win,tie,level]=ends[k];if(no)A(/^(round|need)/.test(fill(k,no)),k+' ended early: '+fill(k,no));if(yes)eq(fill(k,yes),win,k+' win');if(tie)eq(fill(k,tie),level,k+' tie');n++}
A(/free/.test(fill('scrabble',[[5,5,5]])));

// ---- rules stay with the game they were played with, even if the app's own rules change later ----
const some=k=>{const g=game(k);if(k==='setback')X.setHand(g,g.rounds[0],{by:'a',bid:3,hi:0,lo:0,jk:0,gm:1});else if(k==='yahtzee')g.rounds[0].e={a:y({...up,yb:1}),b:y({fh:25}),c:y({ch:9})};else if(k==='catan')g.rounds[0].e.a=cat(3,1,1);else if(k==='rummikub')g.rounds[0].e={a:T(null,{a:['X','5']}),b:rk(0,1),c:rk(3)};else if(k==='flip7')g.rounds[0].e={a:F.clone(S7),b:T(20),c:T(null,{b:true})};else{const c=X.defs[k].cards;g.rounds[0].e={a:T(null,{a:[c[0][0],c.at(-1)[0]]}),b:T(null,{a:[c[1][0]]})}}return clean(g)};
for(const k of kinds.slice(1)){const g=some(k),was=tot(g),d=X.defs[k],keep=JSON.stringify([d.cards,d.opts,d.worth]);A(k==='catan'||g.rs,k+' has no saved rules');for(const c of d.cards||[]){c[2]+=100;d.worth[c[0]]=c[2]}for(const o of d.opts||[])if(o.n)o.v=Math.min(o.n[1],o.v+100);else if(!o.c)o.v=!o.v;
 eq(tot(clean(g)),was,k+': an old game changed when the rules did');const fresh=some(k);if((d.cards||[]).length)A.notDeepEqual(tot(fresh),was,k+' new games use the new rules');const old=F.clone(g);delete old.rs;[d.cards,d.opts,d.worth]=JSON.parse(keep);if(!d.cards)delete d.cards;if(!d.opts)delete d.opts;eq(tot(clean(old)),was,k+': a game from before rules were saved');n++}
eq(X.cleanRules('uno',{c_W:50}),null);{const g=clean(game('uno',{hr:{c_W:40}}));eq(g.rs.c_W,40);eq(g.rs.c_A,20);const h=F.clone(g);h.rs={c_W:'<b>',c_A:1e9,zz:1};h.hr=null;const c=clean(h);eq(c.rs.c_W,50);eq(c.rs.zz,undefined)}

// ---- undo and redo put everything back exactly, in every game, however long the game ----
const face=g=>JSON.stringify([g.status,g.winner,g.goal,g.hr||null,g.players,g.rounds.map(r=>[r.k,r.d,g.players.map(p=>{const e=r.e[p.id];if(!e)return 0;const {u,...x}=e;return F.has(e)||Object.values(X.extra(e)).flat().some(v=>v&&v!==true&&typeof v!=='object')?x:0})]),tot(g)]);
let steps=0,clock=1e12;const real=Date.now;Date.now=()=>clock;
for(const k of kinds)for(let run=0;run<25;run++){let g=clean(game(k)),past=[],line=[face(g)];const act=fn=>{clock+=5;const a=g,b=F.clone(a);fn(b);if(F.def(b))X.fix(b);F.house(b);F.stamp(a,b);b.u=clock;past.push([a,b]);g=b;line.push(face(g));steps++};
 for(let i=0;i<20;i++){const r=rnd(100),id=ids[rnd(np(k))];
  if(r<12&&!['yahtzee','catan','tickets'].includes(k))act(F.addRound);else if(r<16)act(b=>{b.goal+=1});else if(r<20)act(b=>{b.status=b.status==='live'?'done':'live';b.winner=b.status==='done'?id:null});else if(r<24&&b0(k))act(b=>{b.hr=b.hr?null:{[opts(k)[0].k]:opts(k)[0].n?3:!opts(k)[0].v}});
  else act(b=>{const R=b.rounds[rnd(b.rounds.length)];if(k==='setback')return X.setHand(b,R,{by:id,bid:2+rnd(3),hi:rnd(2),lo:rnd(2),jk:rnd(3),gm:rnd(3)});if(rnd(6)===0&&k!=='catan')return delete R.e[id];
   R.e[id]=k==='yahtzee'?T(null,{y:{...R.e[id]?.y,ch:5+rnd(25)}}):k==='catan'?cat(rnd(6),rnd(5),rnd(5)):k==='flip7'?T(null,{c:[rnd(6),6+rnd(6)],m:rnd(2)?['+4']:[],...(rnd(3)?{}:{f:true})}):k==='rummikub'?rk(rnd(40),rnd(4)===0):X.defs[k].bust&&rnd(4)===0?T(null,{b:true}):X.defs[k].cards&&rnd(2)?T(null,{a:[X.defs[k].cards[rnd(X.defs[k].cards.length)][0]]}):T(rnd(60));
   if(R.e[id].a&&k!=='rummikub')R.e[id].t=R.e[id].a.reduce((s,t)=>s+X.value(F.def(b),t),0);if(R.e[id].y)R.e[id].t=X.yTotal(R.e[id].y,F.def(b));if(R.e[id].k)R.e[id].t=X.cTotal(R.e[id].k)})}
 const back=(a,b)=>{clock+=5;const h=F.patch(g,a,b);F.stamp(g,h);h.u=clock;g=h};
 for(let lap=0;lap<2;lap++){for(let i=past.length-1;i>=0;i--){back(past[i][1],past[i][0]);A.equal(face(g),line[i],`${k}: undo ${i}`);steps++}for(let i=0;i<past.length;i++){back(past[i][0],past[i][1]);A.equal(face(g),line[i+1],`${k}: redo ${i}`);steps++}}}
function b0(k){const o=opts(k)[0];return o&&!o.c}
Date.now=real;console.log(`every game ok, ${kinds.length} games, ${buttons} buttons, ${n} checks, ${steps} undo steps`);
