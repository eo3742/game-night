const F=require('../core.js'),X=GAMES,A=require('assert'),pl=['a','b','c'].map(id=>({id,name:id.toUpperCase()}));
const N=(k,goal,n=3)=>F.newGame(pl.slice(0,n),goal??X.defs[k].goal??0,'a','d',k),T=(t,o)=>({c:[],m:[],b:false,t,...o}),cl=g=>F.cleanDoc('games/'+g.id,{...g,u:9});
const set=(g,i,v)=>{while(g.rounds.length<=i)F.addRound(g);v.forEach((x,j)=>{if(x!=null)g.rounds[i].e['abc'[j]]=x==='F'?T(null,{b:true}):typeof x==='number'?T(x):x})};
// Uno
let g=N('uno');A.equal(g.p,'b');set(g,0,[T(null,{a:['7','A','W']}),0,0]);g=cl(g);A.equal(F.total(g,'a'),77);A.equal(F.step(g).k,'round');F.addRound(g);A.equal(g.rounds[1].d,'b');set(g,1,[430,0,0]);A.deepEqual(F.step(g),{k:'finish',p:'a',ids:['a']});
// Five Crowns: 11 rounds, lowest wins, ties shared
g=N('crowns');for(let i=0;i<11;i++)set(g,i,[0,T(null,{a:['W','X','K']}),10]);g=cl(g);A.equal(F.step({...g,r:9,rounds:g.rounds.slice(0,10)}).k,'round');A.equal(F.total(g,'b'),83*11);A.equal(F.step(g).p,'a');A.equal(g.rounds[10].d,'bca'[ (10+2)%3 ]);
g.rounds[0].e.a.t=110;A.deepEqual(F.step(g).ids,['a','c']);A.equal(F.step(g).p,null);
// Farkle: last turns for everyone else, and only for them
g=N('farkle');A.equal(g.p,'a');set(g,0,[5000,9000,9900]);A.equal(F.step(g).k,'round');F.addRound(g);A.equal(g.rounds[1].d,'a');g.rounds[1].e.a=T(500);g.p='a';A.equal(F.step(g).p,'b');g.rounds[1].e.b=T(1500);g.p='b';A.equal(F.step(g).p,'c');g.rounds[1].e.c=T(null,{b:true});g.p='c';
A.deepEqual(F.step(g),{k:'round',last:true});F.addRound(g);g.p='b';A.equal(F.step(g).p,'a');g.rounds[2].e.a=T(6000);g.p='a';A.equal(F.step(g).p,'a');A.equal(F.step(g).k,'finish');g.rounds[2].e.a=T(100);A.equal(F.step(g).p,'b');A.equal(F.total(g,'c'),9900);
g=N('farkle');set(g,0,[10000,50,50]);A.equal(F.step(g).k,'finish');
// Phase 10
g=N('phase10');for(let i=0;i<10;i++)set(g,i,[T(i?50:5,{ph:true}),T(5,{ph:true}),T(0,{ph:i<8})]);g=cl(g);A.equal(X.phase(g,'c'),9);A.equal(F.step(g).p,'b');A.deepEqual(X.standing(g).map(x=>x.p.id),['b','a','c']);A.equal(X.standing(g)[2].s,0);
g.rounds.forEach(r=>r.e.a.t=5);A.deepEqual(F.step(g),{k:'round',tied:50});
// Yahtzee, every roll of five dice checked against a separate count
const u=(c,d)=>{const s=[...d].sort().join(''),k=Object.values(d.reduce((a,x)=>(a[x]=(a[x]||0)+1,a),{})).sort((a,b)=>b-a),t=d.reduce((a,b)=>a+b),q=[...new Set(d)].sort().join('');return c[0]==='u'?d.filter(x=>x==c[1]).length*c[1]:{k3:k[0]>2?t:0,k4:k[0]>3?t:0,fh:k.join()==='3,2'?25:0,ss:/1234|2345|3456/.test(q)?30:0,ls:/12345|23456/.test(q)?40:0,yz:k[0]===5?50:0,ch:t}[c]};
let n=0;for(let i=0;i<7776;i++){const d=[0,1,2,3,4].map(j=>Math.floor(i/6**j)%6+1);for(const c of X.CATS){A.equal(X.yScore(c,d),u(c,d));A(X.choices(c).includes(X.yScore(c,d)),c+d);n++}}
A.equal(X.yScore('ls',[4,4,4,4,4],{yz:50,u4:12}),40);A.equal(X.yScore('ls',[4,4,4,4,4],{yz:50}),0);
const best={u1:5,u2:10,u3:15,u4:20,u5:25,u6:30,k3:30,k4:30,fh:25,ss:30,ls:40,yz:50,ch:30,yb:12};A.equal(X.yTotal(best),1575);
g=N('yahtzee',0,2);A.equal(F.step(g).k,'need');A.equal(g.p,'a');g.rounds[0].e.a=T(0,{y:{u1:3}});A.equal(F.step(g).p,'b');g.rounds[0].e={a:T(0,{y:best}),b:T(0,{y:{...best,yb:3,ch:7,junk:9}})};g=cl(g);A.equal(F.total(g,'a'),1575);A.equal(g.rounds[0].e.b.y.junk,undefined);A.equal(F.step(g).p,'a');A.equal(cl({...g,rounds:[{d:'a',e:{a:T(0,{y:{u1:4,u2:3}})}}]}).rounds[0].e.a.y.u2,undefined);
// Catan
g=N('catan');A(!F.anyScore(g));A.equal(F.total(g,'a'),2);g.rounds[0].e.a.k={s:1,c:3,v:1,road:true,army:false};g=cl(g);A.equal(F.total(g,'a'),10);A.equal(F.step(g).p,'a');A(F.anyScore(g));A.equal(cl({...g,rounds:[{d:'a',e:{a:{k:{s:99,c:9,v:-3}}}}]}).rounds[0].e.a.t,13);
// saved games: unknown kinds refused, points can't be faked, undo and merging keep the extra details
A.equal(F.cleanDoc('games/z',{...g,kind:'chess'}),null);A.equal(F.cleanDoc('games/z',{...g,kind:'constructor'}),null);A.equal(cl({...N('uno'),rounds:[{d:'a',e:{a:T(999,{a:['5']})}}]}).rounds[0].e.a.t,5);
for(const k of ['uno','crowns','farkle','phase10','yahtzee','catan']){const o=cl(N(k)),e1=k==='yahtzee'?T(0,{y:{u1:3}}):k==='catan'?T(0,{k:{s:3,c:0,v:0,road:false,army:false}}):T(null,{a:[X.defs[k].cards[2][0]],...(k==='phase10'?{ph:true}:{})});
 const mk=(id)=>{const h=F.clone(o);h.rounds[0].e[id]=F.clone(e1);const c=cl(h);F.stamp(o,c);c.u=++n+100;return c},p=mk('a'),q=mk('b'),m=F.merge(p,q),m2=F.merge(q,p);A(F.same(m,m2));A(F.total(m,'a')===F.total(p,'a')&&F.total(m,'b')===F.total(q,'b'));A(F.same(cl(m),m));const back=F.patch(m,p,o);A.equal(F.total(back,'a'),F.total(o,'a'));A.equal(F.total(back,'b'),F.total(q,'b'))}
// random full games of every kind finish, with 1 to 8 players, and statistics never break
const P=F.people({a:{name:'A',aka:[],into:null},b:{name:'B',aka:[],into:null},c:{name:'C',aka:[],into:null}}),rnd=k=>Math.floor(Math.random()*k);let games=0;
for(const k of ['uno','crowns','farkle','phase10','yahtzee','catan']){const S=[];for(let z=0;z<60;z++){const np=1+z%8,ps=[...Array(np)].map((_,i)=>i<3?pl[i]:{id:'g'+i,name:'G'+i,guest:true}),d=X.defs[k];let h=F.newGame(ps,d.goal||0,ps[rnd(np)].id,'d',k),lim=0;
 for(;;){if(++lim>5000)throw Error('stuck '+k+np);const s=F.step(h),E=h.rounds[h.r].e;
  if(s.k==='finish'){h.status='done';h.winner=s.p;h.at=z+1;break}
  if(s.k==='next'&&(k==='yahtzee'||F.has(E[h.p])||!X.needs(h,h.r).some(p=>p.id===h.p))){h.p=s.p;continue}if(s.k==='gap'){h.r=s.r;h.p=s.p;continue}if(s.k==='round'){F.addRound(h);continue}
  if(k==='yahtzee'){const y=E[h.p]?.y||{},c=X.CATS.find(c=>y[c]==null);E[h.p]=T(0,{y:{...y,[c]:X.choices(c)[rnd(X.choices(c).length)]}})}
  else if(k==='catan'){h.p=ps[rnd(np)].id;const q=E[h.p].k;q[['s','c','v'][rnd(3)]]++}
  else if(k==='uno'){ps.forEach(p=>E[p.id]=T(0));E[h.p]=T(rnd(200))}
  else E[h.p]=k==='farkle'&&rnd(3)===0?T(null,{b:true}):T(rnd(k==='farkle'?40:8)*(k==='farkle'?50:5),k==='phase10'?{ph:rnd(2)===0}:{});h=cl(h)}
 h=cl(h);games++;S.push(F.summary(h.id,h,P));const L=X.standing(h);if(h.winner&&k!=='catan')A.equal(L[0].p.id,h.winner)}
 const s=X.stats(S,k);A(!/NaN|undefined|Infinity/.test(JSON.stringify(s)));A.equal(s.players.reduce((a,x)=>a+x.wins,0)<=60,true);const t=X.top(S,k,20);A(t.length===20&&t.every((x,i)=>!i||(X.defs[k].low?x.s>=t[i-1].s:x.s<=t[i-1].s)))}
// Setback: checked against a separate count over every possible hand
{const pp=['a','b','c','d'].map(id=>({id,name:id.toUpperCase()})),W=(w)=>({hi:w[0],lo:w[1],jk:w[2],gm:w[3]}),nw=()=>F.newGame(pp,21,'a','x','setback');let m=0;
for(const by of ['a','b','c','d'])for(const bid of [2,3,4])for(const hi of [0,1])for(const lo of [0,1])for(const jk of [0,1,2])for(const gm of [0,1,2]){let h=nw();X.setHand(h,h.rounds[0],{by,bid,...W([hi,lo,jk,gm])});h=cl(h);const team='abcd'.indexOf(by)%2,c=[0,1].map(t=>[hi,lo,jk,gm].filter(x=>x===t).length);if(c[team]<bid)c[team]=-bid;pp.forEach((p,i)=>A.equal(F.total(h,p.id),c[i%2]));A.equal(F.step(h).k,'round');m++}
const play=(g,L)=>{L.forEach((h,i)=>{if(i)F.addRound(g);X.setHand(g,g.rounds[i],h)});return cl(g)};
const good={by:'b',bid:4,...W([1,1,1,1])},other={by:'a',bid:2,...W([1,1,1,1])};
let h=play(nw(),[...Array(5).fill(good),{by:'a',bid:2,...W([1,1,0,0])}]);A.equal(F.total(h,'b'),22);A.equal(F.step(h).k,'round'); // 22 without the bid is not a win
h=play(nw(),[...Array(5).fill(good),{by:'d',bid:2,...W([1,1,0,0])}]);A.deepEqual(F.step(h),{k:'finish',p:'d',ids:['b','d']});
h=play(nw(),[...Array(5).fill(good),{by:'a',bid:2,...W([1,1,0,0])},{by:'d',bid:3,...W([1,1,0,0])}]);A.equal(F.total(h,'b'),19);A.equal(F.step(h).k,'round');
A.equal(F.total(play(nw(),[{by:'a',bid:4,...W([0,0,2,0])}]),'c'),-4);A.equal(cl({...nw(),rounds:[{d:'a',e:{a:{t:99,h:{by:'zz',bid:9,hi:2}}}}]}).rounds[0].e.a.t,null);
A.deepEqual(h.rounds.map(r=>r.d).join(''),'abcdabc');
// two devices, and undo
const o=cl(nw()),p1=F.clone(o);X.setHand(p1,p1.rounds[0],good);F.stamp(o,p1);p1.u=5e12;const mm=F.merge(p1,o);A(F.same(mm,p1));A(!F.anyScore(F.patch(mm,p1,o)));const cleared=F.clone(p1);cleared.rounds[0].e={};F.stamp(p1,cleared);cleared.u=6e12;A(!F.anyScore(cl(cleared)));A(!F.anyScore(cl(F.merge(cleared,p1))));
// random full games and their statistics
const Q=F.people(Object.fromEntries(pp.map(p=>[p.id,{name:p.name,aka:[],into:null}]))),S=[];for(let z=0;z<200;z++){const g=nw();let i=0;for(;;){X.setHand(g,g.rounds.at(-1),{by:'abcd'[rnd(4)],bid:2+rnd(3)*rnd(2),...W([rnd(2),rnd(2),rnd(3),rnd(3)])});const s=F.step(g);if(s.k==='finish'){g.status='done';g.winner=s.p;g.at=z+1;break}A.equal(s.k,'round');if(++i>400)break;F.addRound(g)}if(g.status==='done')S.push(F.summary('g'+z,cl(g),Q))}
const s=X.stats(S,'setback');A(!/NaN|undefined|Infinity/.test(JSON.stringify(s)));A.equal(s.players.reduce((a,x)=>a+x.wins,0),2*S.length);for(const x of s.players)A.equal(x.bids,x.made+x.sets);A(S.every(g=>g.winners.length===2&&g.scores[0].rank===1&&g.winners.includes(g.scores[0].key)));A(X.top(S,'setback',20).every(x=>x.name.includes(' & ')&&x.s>=21));
console.log('setback ok',m,'hands,',S.length,'full games')}
A.equal(X.stats([],'uno').players.length,0);
console.log('games ok',n,'yahtzee checks,',games,'full games');
