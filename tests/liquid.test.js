// Flip 7 Liquid Death: same scoring as Flip 7, plus the 1 card, Kill a Card and Murder the Modifiers.
const F7=require('../core.js'),A=require('assert');let n=0;const eq=(a,b,m)=>{A.deepStrictEqual(a,b,m);n++;};
const P=['a','b','c'].map(id=>({id,name:id.toUpperCase()})),mk=(more)=>F7.newGame(P,200,'a','dev','liquid',more),E=(c,o={})=>({c,m:[],b:false,t:null,...o}),rt=g=>F7.cleanDoc('games/'+g.id,JSON.parse(JSON.stringify({...g,u:5})));
let g=mk();eq(g.v,2);eq(g.kind,'liquid');eq(F7.def(g),null);
// the same cards score the same as in Flip 7
for(let i=0;i<20000;i++){const c=[...Array(13).keys()].sort(()=>Math.random()-.5).slice(0,Math.floor(Math.random()*8)),m=F7.MODS.filter(()=>Math.random()<.3);eq(F7.pts(E(c,{m,kc:true,mm:true})),F7.pts(E(c,{m})));}
// busting: 0, unless they had the 1 and the number is known
eq(F7.pts(E([8,12],{b:true})),0);eq(F7.pts(E([1,8,12],{b:true})),0);eq(F7.pts(E([1,8,12],{b:true,dn:8})),-29);eq(F7.pts(E([8,12],{b:true,dn:8})),0);eq(F7.pts(E([1,8,12],{b:true,dn:5})),0);eq(F7.pts(E([1,8,12],{dn:8})),21);
eq(F7.breakdown(E([1,8,12],{b:true,dn:8})),'Bust with the 1: 12 + 8 + 1 + 8 = −29');
// saved and read back
g.rounds[0].e={a:E([1,8,12],{b:true,dn:8,kc:true,by:{kc:['b']}}),b:E([5,9],{m:['+4']}),c:E([3],{mm:true,by:{mm:['b']}})};let r=rt(g);eq(r.kind,'liquid');eq(F7.total(r,'a'),-29);eq(r.rounds[0].e.a.by,{kc:['b']});eq(r.rounds[0].e.c.mm,true);eq(F7.total(r,'b'),18);
eq(rt(r),r);
// the house rule can turn losing points off, and a plain Flip 7 game never has it
let h=mk({hr:{minus:false}});h.rounds[0].e={a:E([1,8],{b:true,dn:8})};eq(F7.total(rt(h),'a'),0);let f=F7.newGame(P,200,'a','dev','flip7');eq(f.kind,undefined);f.rounds[0].e={a:E([1,8],{b:true,dn:8})};eq(F7.total(rt(f),'a'),0);
// two phones: a Kill a Card tapped on one and a score on the other are both kept
const a=rt(g),b=rt(g);const a0=F7.clone(a);a.rounds[0].e.b.kc=true;F7.stamp(a0,a);a.u=10;const c2=F7.clone(b);b.rounds[0].e.c.c=[3,7];F7.stamp(c2,b);b.u=11;const m1=F7.merge(a,b),m2=F7.merge(b,a);eq(m1.rounds[0].e.b.kc,true);eq(m1.rounds[0].e.c.c,[3,7]);eq(F7.same(m1,m2),true);eq(m1.kind,'liquid');
// statistics
const prof=F7.people(Object.fromEntries(P.map(p=>[p.id,{name:p.name,aka:[],into:null,hide:false}])));const d=rt({...g,status:'done',winner:'b'}),s=F7.summary(d.id,d,prof);eq(s.kind,'liquid');const S=F7.stats([s]).players,x=k=>S.find(p=>p.key===k);
eq([x('a').killed,x('a').one,x('a').oneBust,x('a').oneLost],[1,1,1,29]);eq([x('b').kills,x('b').murders,x('b').gave],[1,1,2]);eq(x('c').murdered,1);eq(x('c').chance,0);
eq(F7.top([s],5).length,0);
console.log(`liquid ok, ${n} checks`);
// one Murder the Modifiers that hits two people is one card used, and two people hit
{const g=mk();g.rounds[0].e={a:E([5]),b:E([6]),c:E([7])};F7.give(g,0,'mm','a','b');F7.give(g,0,'mm','a','c');const d=rt({...g,status:'done',winner:'c'}),S=F7.stats([F7.summary(d.id,d,prof)]).players,x=k=>S.find(p=>p.key===k);A.deepStrictEqual([x('a').drew,x('a').gave,x('a').murders,x('b').murdered,x('c').murdered],[1,1,1,1,1]);}
