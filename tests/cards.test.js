// Flip 7's special cards: who drew each one, who got it, and what happened. They never change a score.
const F=require('../core.js'),X=GAMES,FUN=require('../fun.js'),I=globalThis.INSIGHT=require('../insight.js'),P=require('../personal.js'),A=require('assert');
let n=0,seed=11;const eq=(a,b,m)=>{n++;A.deepEqual(a,b,m)},ok=(c,m)=>{n++;A(c,m)},rnd=k=>(seed=(seed*48271)%2147483647)%k,E=(c,o)=>({c,m:[],b:false,t:null,...o}),clean=g=>F.cleanDoc('games/'+g.id,{...F.clone(g),u:9});
const start=ids=>F.newGame([...ids].map(id=>({id,name:id.toUpperCase()})),200,ids[0],'d'),people=F.people(Object.fromEntries([...'abcd'].map(id=>[id,{name:id.toUpperCase(),aka:[],into:null}])));
// a draws a Flip 3 and gives it to b, who busts. b keeps a Freeze. c gives a Flip 3 to a, who gets through it
{const g=start('abc'),before=F.clone(g);g.rounds[0].e={a:E([5,7]),b:E([3],{b:true}),c:E([12])};ok(F.give(g,0,'f3','a','b'));ok(F.give(g,0,'f3','c','a'));ok(F.give(g,0,'s2','b','b'));
 const c=clean(g);eq([...'abc'].map(p=>F.total(c,p)),[12,0,12],'scores stay the same');eq(F.gave(c,0,'a'),[{k:'f3',to:'b',bust:true}]);eq(F.gave(c,0,'c'),[{k:'f3',to:'a',bust:false}]);eq(F.gave(c,0,'b'),[{k:'s2',to:'b',bust:false}]);
 // two phones, undo, and people who are the same person
 const x=F.clone(c),y=F.clone(c);F.give(y,0,'f3','a','b');F.give(y,0,'f3','c','b');F.stamp(x,y);y.u=99;ok(!F.same(x,y));const m=F.merge(x,y);eq(m.rounds[0].e.b.by.f3,['c']);eq(F.patch(m,y,x).rounds[0].e.b.by.f3,['a'],'undo');
 // busted later in the round is not the Flip 3's doing; with two Flip 3s the last one counts
 const q=F.clone(c);q.rounds[0].e.b.lb=true;eq(F.gave(clean(q),0,'a')[0].bust,false);const w=F.clone(c);F.give(w,0,'f3','c','b');eq([F.gave(clean(w),0,'a')[0].bust,F.gave(clean(w),0,'c').find(z=>z.to==='b').bust],[false,true]);
 // taking it back, a Freeze comes from one person, and a bust isn't frozen
 F.give(w,0,'f3','c','b');F.give(w,0,'f3','a','b');ok(!w.rounds[0].e.b.by?.f3);F.give(w,0,'f','a','c');F.give(w,0,'f','b','c');eq(w.rounds[0].e.c.by.f,['b']);
 for(const bad of [{f3:'a'},{f3:['<b>',5,'a','a']},null,7,{f:['a']}]){const z=F.clone(c);z.rounds[0].e.b.by=bad;const l=clean(z).rounds[0].e.b.by;ok(!l||JSON.stringify(l)==='{"f3":["a"]}',JSON.stringify(l))}
 eq(F.breakdown(c.rounds[0].e.a),F.breakdown({...c.rounds[0].e.a,by:undefined}));}
// random games counted a second way
const S=[],T={};for(const id of 'abcd')T[id]={drew:0,gave:0,kept:0,gaveF:0,gave3:0,hit3:0,got3:0,out3:0};
for(let z=0;z<300;z++){const g=start('abcd'),tot={a:0,b:0,c:0,d:0};let push=false;for(let r=0;r<9;r++){if(r)F.addRound(g);const R=[...'abcd'].map(id=>[id,rnd(4)===0?E([],{b:true}):E([],{t:10+rnd(30)})]);const was={...tot};for(const [id,e] of R){g.rounds[r].e[id]=e;tot[id]+=e.b?0:e.t}
 for(const [id,e] of R){if(rnd(3)===0){const by='abcd'[rnd(4)];e.f3=true;e.by={f3:[by]};if(e.b&&rnd(4)===0)e.lb=true;const forced=e.b&&[...'abcd'].some(o=>o!==id&&tot[o]>=200);T[by].drew++;if(by===id)T[by].kept++;else{T[by].gave++;T[by].gave3++;if(e.b&&!e.lb)T[by].hit3++;if(!forced){T[id].got3++;if(e.b&&!e.lb)T[id].out3++}}}
  if(!e.b&&rnd(5)===0){const by='abcd'[rnd(4)];e.f=true;e.by={...e.by,f:[by]};T[by].drew++;if(by===id)T[by].kept++;else{T[by].gave++;T[by].gaveF++}}}}
 g.status='done';g.winner='a';g.at=z+1;S.push(F.summary('g'+z,clean(g),people))}
const st=F.stats(S);for(const x of st.players)for(const k in T[x.key])eq(x[k],T[x.key][k],x.key+' '+k);
eq(st.rec.hit3.v,Math.max(...Object.values(T).map(x=>x.hit3)));for(const id of 'abcd')for(const level of [1,2,3]){const t=JSON.stringify(P.numbers(S,id,{kind:'flip7',level,name:x=>x}));ok(!/NaN|undefined|Infinity/.test(t));ok(/Flip 3s given away/.test(t)&&/Flip 3s from others/.test(t))}
console.log(`cards ok, ${S.length} games counted twice, ${n} checks`);
