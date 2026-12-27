const F=require('../core.js'),X=GAMES,A=require('assert'),pl=['a','b','c'].map(id=>({id,name:id.toUpperCase()})),T=(t,o)=>({c:[],m:[],b:false,t,...o});
const N=(k,goal)=>F.newGame(pl,goal??X.defs[k].goal??0,'a','d',k),cl=g=>F.cleanDoc('games/'+g.id,{...g,u:9}),set=(g,i,v)=>{while(g.rounds.length<=i)F.addRound(g);v.forEach((x,j)=>{if(x!=null)g.rounds[i].e['abc'[j]]=typeof x==='number'?T(x):T(null,x)})};
// Pass the Pigs
let g=N('pigs');set(g,0,[{a:['jj','r']},{b:true},{a:['n','j']}]);set(g,1,[{z:true},{a:['nn']},{a:['s']}]);g=cl(g);A.deepEqual('abc'.split('').map(i=>F.total(g,i)),[0,40,26]);g.r=1;A.equal(F.step(g).k,'round');
g.rounds[0].e.a=T(null,{a:['rr']});g=cl(g);A.equal(F.total(g,'a'),0);A.equal(g.rounds[1].e.a.t,-20);set(g,2,[{a:['jj','nn']}]);g=cl(g);g.r=2;A.deepEqual(F.step(g),{k:'finish',p:'a',ids:['a']});
// Skip-Bo: 25 + 5 a card
g=N('skipbo');set(g,0,[{a:['B','10','1','1']},0,0]);g=cl(g);A.equal(F.total(g,'a'),85);A.equal(F.step(g).k,'round');g.rounds[0].e.a=T(500);A.equal(F.step(g).p,'a');
// Ticket to Ride
g=N('tickets');set(g,0,[{a:['r6','r6','r3','k21','m8','lp']},{a:['r1','r2','r4','r5','r8','st']}]);g=cl(g);A.equal(F.total(g,'a'),15+15+4+21-8+10);A.equal(F.total(g,'b'),1+2+7+10+21+4);A.equal(X.trains(g.rounds[0].e.a),15);A.equal(F.step(g).k,'next');set(g,0,[null,null,{a:['m22']}]);g=cl(g);A.equal(F.total(g,'c'),-22);A.equal(F.step(g).p,'a');
g.rounds[0].e.b=T(null,{a:['r6','r6','r3','k12','k11','m10','lp']});g=cl(g);A.equal(F.total(g,'b'),F.total(g,'a'));A.equal(F.step(g).p,'b');A.equal(X.value(X.defs.tickets,'k999'),null);A.equal(X.value(X.defs.tickets,'constructor'),null);
// Golf: nine holes, low wins, minus points
g=N('golf');for(let i=0;i<9;i++)set(g,i,[{a:['2','2','X','K']},{a:['J','A']},5]);g=cl(g);A.equal(F.total(g,'a'),-54);A.equal(F.total(g,'b'),99);g.r=8;A.equal(F.step(g).p,'a');A.equal(F.step({...g,r:7,rounds:g.rounds.slice(0,8)}).k,'round');A.equal(X.breakdown(g.rounds[0].e.a,X.defs.golf),'−2 − 2 − 2 + 0 = −6');
// Rummikub: rounds add to nothing, however they end
g=N('rummikub');set(g,0,[{w:true},{a:['13','X']},{q:7}]);g=cl(g);A.deepEqual('abc'.split('').map(i=>F.total(g,i)),[50,-43,-7]);A.equal(F.step(g).k,'round');g.rounds[0].e.a.q=3;g=cl(g);A.deepEqual('abc'.split('').map(i=>F.total(g,i)),[44,-40,-4]);
delete g.rounds[0].e.a.w;g=cl(g);A.equal(F.step(g).k,'need');A(F.step(g).out);
{let o=N('rummikub');set(o,0,[{w:true},{q:10}]);o=cl(o);o.u=5;const p=F.clone(o),q=F.clone(o);p.rounds[0].e.b.q=20;X.fix(p);F.stamp(o,p);p.u=Date.now();q.rounds[0].e.c=T(null,{q:30});X.fix(q);F.stamp(o,q);q.u=Date.now()+1;for(const m of [F.merge(p,q),F.merge(q,p)])A.deepEqual('abc'.split('').map(i=>F.total(m,i)),[50,-20,-30]);const m=F.merge(p,q),u=F.patch(m,p,o);A.deepEqual('abc'.split('').map(i=>F.total(u,i)),[40,-10,-30])}
// random full games
const P=F.people(Object.fromEntries(pl.map(p=>[p.id,{name:p.name,aka:[],into:null}]))),rnd=k=>Math.floor(Math.random()*k);let n=0;
for(const k of ['pigs','skipbo','tickets','golf','rummikub']){const S=[],d=X.defs[k],any=()=>Array.from({length:1+rnd(5)},()=>k==='tickets'&&rnd(3)===0?'km'[rnd(2)]+(2+rnd(20)):d.cards[rnd(d.cards.length)][0]);
 for(let z=0;z<150;z++){let h=N(k),lim=0;for(;;){if(++lim>4000)throw Error('stuck '+k);const E=h.rounds[h.r].e,s=F.step(h);if(s.k==='finish'){h.status='done';h.winner=s.p;h.at=z+1;break}
  if(s.out){E['abc'[rnd(3)]].w=true;h=cl(h);continue}
  if(!F.has(E[h.p])&&s.k!=='gap'){if(d.one)pl.forEach(p=>E[p.id]=T(0));E[h.p]=T(null,k==='pigs'&&rnd(4)===0?(rnd(3)?{b:true}:{z:true}):{a:any()});h=cl(h);continue}
  if(s.k==='next'){h.p=s.p;continue}if(s.k==='gap'){h.r=s.r;h.p=s.p;continue}if(s.k==='round'){F.addRound(h);continue}throw Error(k+s.k)}
  if(k==='rummikub')h.rounds[0].e.a.jd=1,h.rounds[0].e.b.jr=2;h=cl(h);n++;if(k==='rummikub'){A.equal(h.rounds.length,4);for(const r of h.rounds)A.equal(pl.reduce((a,p)=>a+r.e[p.id].t,0),0)}if(k==='golf')A.equal(h.rounds.length,9);if(h.winner)A.equal(X.standing(h)[0].p.id,h.winner);S.push(F.summary('g'+z,h,P))}
 const s=X.stats(S,k);A(!/NaN|undefined|Infinity/.test(JSON.stringify(s)));A(s.sections[2][1].every(x=>x[1]),k);X.top(S,k,20)}
// Flip 7: a bust after somebody else reaches the goal
{const B=T(null,{b:true}),mk=(rows,o)=>({v:2,id:'x',status:'done',at:5,goal:200,winner:'a',players:pl,rounds:rows.map(r=>({d:'a',e:Object.fromEntries(r.map((x,i)=>['abc'[i],x==='B'?{...B,...o}:T(x)]))}))}),st=(rows,o)=>{const s=F.stats([F.summary('x',F.cleanDoc('games/x',{...mk(rows,o),u:1}),P)]);return s.players.find(x=>x.name==='B')};
let b=st([[150,'B',10],[60,'B',20]]);A.equal(b.busts,1);A.equal(b.rounds,1);b=st([[150,'B',10],[60,'B',20]],{o:true});A.equal(b.busts,2);A.equal(b.rounds,2);b=st([[150,'B',10],[60,30,20]]);A.equal(b.busts,1);A.equal(b.rounds,2);
A.equal(F.forced(mk([[150,'B',10],[60,'B',20]]),1,'b').id,'a');A.equal(F.forced(mk([[150,'B',10]]),0,'b'),null);A.equal(F.forced(mk([['B',5,5]]),0,'a'),null)}
console.log('more ok',n,'full games');
