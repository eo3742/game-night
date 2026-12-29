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

// the rule book: Murder the Modifiers and the 1
const R=(e,more)=>{const g=mk(more);g.rounds[0].e=e;const x=rt(g);return Object.assign(P.map(p=>F7.total(x,p.id)),{g:x});},is=(l,want)=>A.deepStrictEqual([...l],want);
is(R({a:E([5],{mu:true}),b:E([10],{m:['+4','×2']}),c:E([9],{m:['+8']})}),[5+1+3,10,9]);
is(R({a:E([5,6],{mu:true,m:['×2','+10']}),b:E([10]),c:E([9])}),[11+3,10,9]);                                   // their own are worth 1 each too
is(R({a:E([5],{mu:true,m:[...F7.MODS]}),b:E([10],{m:['+4']}),c:E([9])}),[5+7,10,9]);                              // 7 is the most, however often a card was tapped
is(R({a:E([],{mu:true}),b:E([10]),c:E([9])}),[1,10,9]);A.ok(F7.has(E([],{mu:true})));
is(R({a:E([5],{mu:true,b:true,m:['+8']}),b:E([10],{m:['+4','+8']}),c:E([9],{m:['+2']})}),[0,14,11]);               // a bust loses the pile and stops the murdering
let w=R({a:E([10,3,1,5]),b:E([10,11]),c:E([9],{f:true})});is(w,[19,0,0]);A.equal(F7.breakdown(w.g.rounds[0].e.b),'0, because somebody else got the 1');
is(R({a:E([10,3,1],{b:true,dn:3}),b:E([10,11]),c:E([9],{f:true})}),[-17,21,9]);                                    // the examples in the book
w=R({a:E([10,3,1,5])});is(w,[19,0,0]);A.ok(F7.full(w.g,w.g.rounds[0]));w.g.p='a';A.equal(F7.step(w.g).k,'round');    // the round is over without scoring the rest
is(R({a:E([10,3,1,5]),b:E([],{t:30}),c:E([9],{mu:true})}),[19,0,0]);is(R({a:E([10,1]),b:E([8]),c:E([9])},{hr:{only1:false}}),[11,8,9]);
// finished games from before this rule keep their scores, unfinished ones follow the book
{const g=mk();g.rounds[0].e={a:E([10,1]),b:E([8]),c:E([9])};delete g.rs.only1;A.equal(F7.total(rt({...g,status:'done',winner:'a'}),'b'),8);A.equal(F7.total(rt(rt({...g,status:'done',winner:'a'})),'b'),8);A.equal(F7.total(rt(g),'b'),0);}
is(R({a:E([],{t:20,mu:true}),b:E([10],{m:['+4']}),c:E([],{t:9,m:['+8']})}),[23,10,9]);A.equal(F7.breakdown(E([],{t:20,mu:true,mn:2})).split(',')[0],'20 (typed) + 3 murder = 23');
// plain Flip 7 is never changed by any of it
{const g=F7.newGame(P,200,'a','dev','flip7');g.rounds[0].e={a:E([10,1]),b:E([8],{m:['+4']}),c:E([9])};const x=rt(g);is(P.map(p=>F7.total(x,p.id)),[11,12,9]);}
{const x=R({a:E([5],{mu:true}),b:E([10],{m:['+4','×2']}),c:E([9])}).g,y=rt({...x,status:'done',winner:'a'}),S=F7.stats([F7.summary(y.id,y,prof)]).players,z=k=>S.find(p=>p.key===k);A.deepStrictEqual([z('a').murders,z('a').took,z('b').murdered,z('b').extra],[1,2,2,0]);A.deepStrictEqual(rt(x),x);}
// staying is a note: it's kept, it never scores, and a bust or a freeze replaces it
for(const k of ['flip7','liquid']){const g=F7.newGame(P,200,'a','dev',k);g.rounds[0].e={a:E([5],{st:true}),b:E([6],{st:true,b:true}),c:E([],{st:true})};const x=rt(g),e=x.rounds[0].e;A.deepStrictEqual([e.a.st,e.b.st,e.c.st,F7.pts(e.a),F7.has(e.c),F7.out(e.a),F7.out(e.b),F7.out(E([5],{f:true,st:true})),F7.out(E([5])),F7.out(undefined)],[true,undefined,true,5,false,'stayed','busted','frozen','','']);const y=F7.clone(x);delete y.rounds[0].e.a.st;A.equal(F7.same(x,y),false);}
console.log(`liquid ok, ${n} checks`);
