// The rules of every game, one by one: bonuses, penalties, ties, odd cases and house rules.
const F=require('../core.js'),X=GAMES,U=require('../fun.js'),A=require('assert'),T=(t,o)=>({c:[],m:[],b:false,t,...o}),ids='abcd';let n=0;const eq=(a,b,m)=>{n++;A.deepEqual(a,b,m)},ok=(c,m)=>{n++;A(c,m)};
// builds a game from rows of entries (a number is a typed score, a list is tapped buttons, 'B' is a bust) and reads it back as if it came from another device
const play=(k,rows,{hr,goal,spec,np}={})=>{const w=np||rows[0]?.length||2,pl=[...ids].slice(0,w).map(id=>({id,name:id.toUpperCase()})),g=F.newGame(pl,goal??(k==='flip7'?200:X.defs[k]?.goal)??spec?.goal??0,'a','d',k,{hr,spec});rows.forEach((r,i)=>{if(i)F.addRound(g);r.forEach((v,j)=>{if(v!=null)g.rounds[i].e[ids[j]]=v==='B'?T(null,{b:true}):Array.isArray(v)?T(null,{a:v}):typeof v==='number'?T(v):v})});const c=F.cleanDoc('games/'+g.id,{...g,u:9});c.r=c.rounds.length-1;return c};
const tot=g=>g.players.map(p=>F.total(g,p.id)),step=g=>{const s=F.step(g);return s.k==='finish'?'win '+(s.p||(s.ids||[]).join('+')):s.k+(s.tied!=null?' tied':'')};
const D=(c,m=[],o)=>({c,m,b:false,t:null,...o});
// Flip 7
eq(tot(play('flip7',[[D([12,11,10],['×2','+4']),D([0,1,2,3,4,5,6])]])),[70,36]);eq(tot(play('flip7',[[D([5],[],{b:true}),D([],['+10'])]])),[0,10]);eq(tot(play('flip7',[[D([12,3],[],{f:true}),D([0])]])),[15,0]);
eq(step(play('flip7',[[200,200]])),'round tied');eq(step(play('flip7',[[100,100],[100,101]])),'win b');eq(step(play('flip7',[[199,0]])),'round');eq(tot(play('flip7',[[D([0,1,2,3,4,5,6]),1]],{hr:{bonus:30}})),[51,1]);
ok(/closest are 145 and 147/.test(F.checkTyped(146).msg));ok(F.checkTyped('abc').bad&&F.checkTyped(2.5).bad&&F.checkTyped(-4).bad&&F.checkTyped(172).bad&&!F.checkTyped(171));
// Uno
eq(tot(play('uno',[[['7','A','W'],0]])),[77,0]);eq(step(play('uno',[[500,0]])),'win a');eq(step(play('uno',[[499,0]])),'round');eq(tot(play('uno',[[['W'],0]],{hr:{c_W:40}})),[40,0]);
// Five Crowns: 11 rounds, low wins, ties shared
const cr=(a,b)=>play('crowns',Array(11).fill([a,b]));eq(step(cr(5,0)),'win b');eq(step(cr(5,5)),'win a+b');eq(tot(play('crowns',[[['W','X','K','3'],0]])),[86,0]);eq(step(play('crowns',Array(10).fill([1,2]))),'round');
// Farkle: every throw has one answer, and it is the best one
const fk=(d,hr)=>X.farkle([...String(d)].map(Number),X.of({kind:'farkle',hr:X.cleanRules('farkle',hr)})),fp=(d,hr)=>{const r=fk(d,hr);return r.dead.length?'dead '+r.dead.join(''):r.pts};
for(const [d,v] of [[1,100],[5,50],[111,300],[222,200],[555,500],[666,600],[1111,1000],[11111,2000],[111111,3000],[123456,1500],[112233,1500],[222244,1500],[222333,2500],[111555,2500],[115,250],[1115,350],[55555,2000],[222215,1150],[111122,'dead 22'],[2,'dead 2'],[223,'dead 223'],[222234,'dead 34'],[111234,'dead 234']])eq(fp(d),d===111122?1500:v,'farkle '+d);
eq(fp(111,{ones:1000}),1000);eq(fp(1111,{ones:1000,kinds:'double'}),2000);eq(fp(111111,{ones:1000,kinds:'double'}),8000);eq(fp(2222,{kinds:'double'}),400);eq(fp(333333,{kinds:'add'}),1200);eq(fp(222244,{four2:false}),'dead 44');eq(fp(222211,{four2:false}),1200);eq(fp(123456,{straight:0}),'dead 2346');eq(fp(112233,{pairs:500}),500);eq(fp(222333,{triples:0}),500);
{ // compared with a slow search over every way to split every possible throw
 const best=(d,c={})=>{const k=[...d].sort().join('');if(c[k]!=null)return c[k];if(!d.length)return 0;let b=-Infinity;for(let m=1;m<1<<d.length;m++){if(!(m&1))continue;const s=d.filter((_,i)=>m>>i&1),r=d.filter((_,i)=>!(m>>i&1)),z=Object.values(s.reduce((o,x)=>(o[x]=(o[x]||0)+1,o),{})).sort().join('');let v=null;const same=z===String(s.length);
   if(s.length===1)v=s[0]===1?100:s[0]===5?50:null;else if(same&&s.length>2)v=s.length===3?(s[0]===1?300:s[0]*100):{4:1000,5:2000,6:3000}[s.length];else if(s.length===6)v=z==='111111'?1500:z==='222'||z==='24'?1500:z==='33'?2500:null;if(v!=null)b=Math.max(b,v+best(r,c))}return c[k]=b},c={};
 for(let q=1;q<=6;q++)for(let i=0;i<6**q;i++){const d=[...Array(q)].map((_,j)=>Math.floor(i/6**j)%6+1),r=X.farkle(d),w=best(d,c);if(r.dead.length?w!==-Infinity:w!==r.pts)throw Error('farkle '+d+' app '+r.pts+'/'+r.dead+' search '+w);n++}}
eq(tot(play('farkle',[['B',500],['B',0],['B',0],['B',0]],{hr:{pen:1000}})),[-1000,500]);eq(tot(play('farkle',[['B',500],['B',0],['B',0]])),[0,500]);eq(tot(play('farkle',[['B'],['B'],[50],['B'],['B'],['B']],{hr:{pen:500}})),[-450]);
eq(step(play('farkle',[[5000,10000]])),'round');eq(step(play('farkle',[[5000,10000],[5000,null]])),'win a+b');eq(step(play('farkle',[[10000,50]])),'win a');ok(X.check('farkle',330).msg.includes('300 or 350'));eq(tot(play('farkle',[[['1500~123456','t1'],['T1']]])),[1800,1000]);
// Phase 10
const ph=(t,p)=>T(t,p?{ph:true}:{});eq(step(play('phase10',Array(10).fill([ph(5,1),ph(0,1)]))),'win b');eq(step(play('phase10',Array(10).fill([ph(5,1),ph(5,1)]))),'round tied');eq(step(play('phase10',Array(10).fill([ph(50,1),ph(0,0)]))),'win a');eq(tot(play('phase10',[[['L','H','S','W'],0]])),[55,0]);
// Yahtzee: which boxes an extra Yahtzee may use, under the official rule
{const y=(o)=>({yz:50,...o}),al=(d,q,hr)=>X.yAllowed([...String(d)].map(Number),q,X.of({kind:'yahtzee',hr})).boxes,low={k3:1,k4:1,fh:1,ss:1,ls:1,ch:1};
 eq(al(44444,{}),X.CATS);eq(al(44444,y({})),['u4']);eq(al(44444,y({u4:12})),['k3','k4','fh','ss','ls','ch']);eq(al(44444,y({u4:12,...low})),['u1','u2','u3','u5','u6']);eq(al(44444,{yz:0}),['u4']);eq(al(44445,y({})).length,12);eq(al(44444,y({}),{joker:'free'}).length,12);
 const s=(c,q,hr)=>X.yScore(c,[4,4,4,4,4],q,X.of({kind:'yahtzee',hr}));eq([s('fh',y({u4:12})),s('ss',y({u4:12})),s('ls',y({u4:12})),s('k3',y({u4:12})),s('ch',y({u4:12})),s('u1',y({u4:12})),s('u4',y({}))],[25,30,40,20,20,0,20]);eq(s('ls',{u4:12}),0);eq(s('ls',{u4:12,yz:0}),40);eq(s('ls',y({u4:12}),{joker:'off'}),0);
 const full={u1:3,u2:6,u3:9,u4:12,u5:15,u6:18,k3:20,k4:20,fh:25,ss:30,ls:40,yz:50,ch:20},g=(q,hr)=>tot(play('yahtzee',[[T(null,{y:q})]],{hr}))[0];eq(g(full),303);eq(g({...full,u1:2}),267);eq(g({...full,yb:2}),503);eq(g({...full,yz:0,yb:2}),218+35);eq(g({...full,yb:2},{extra:50,top:0}),368);eq(step(play('yahtzee',[[T(null,{y:full}),T(null,{y:full})]])),'win a+b')}
// Catan
{const k=(s,c,v,road,army)=>T(null,{k:{s,c,v,road,army}});eq(tot(play('catan',[[k(1,3,1,true,false),k(5,4,5,true,true)]])),[10,22]);eq(step(play('catan',[[k(2,4,0,false,false),k(2,0,0,false,false)]])),'win a');eq(step(play('catan',[[k(2,3,1,false,false),k(2,0,0,false,false)]])),'need')}
// Pass the Pigs
eq(tot(play('pigs',[[['jj','r'],'B'],[T(null,{z:true}),['nn']]])),[0,40]);eq(tot(play('pigs',[[['jj'],5],[T(null,{z:true}),5]],{hr:{oink:'turn'}})),[60,10]);eq(step(play('pigs',[[100,null]])),'win a');
// Skip-Bo, Ticket to Ride, Golf
eq(tot(play('skipbo',[[['B','10','1'],0]])),[80,0]);eq(tot(play('skipbo',[[['B','10','1'],0]],{hr:{win:50,card:10}})),[160,0]);ok(X.check('skipbo',20).msg.includes('25'));
eq(tot(play('tickets',[[['r6','r8','k21','m8','lp','st'],['r1','lp']]])),[15+21+21-8+10+4,11]);eq(step(play('tickets',[[['r6','k5'],['k20']]])),'win a+b');eq(step(play('tickets',[[['k10','k10'],['k20']]])),'win a');eq(step(play('tickets',[[['r5','lp'],['k20']]])),'win b');eq(tot(play('tickets',[[['lp'],0]],{hr:{c_lp:15}})),[15,0]);
eq(tot(play('golf',[[['2','X','K','J','A'],-4]])),[7,-4]);eq(step(play('golf',Array(9).fill([1,1]))),'win a+b');eq(step(play('golf',Array(9).fill([-1,1]))),'win a');eq(step(play('golf',Array(18).fill([1,2]),{goal:18})),'win a');eq(tot(play('golf',[[['X'],['K']]],{hr:{c_X:-5}})),[-5,0]);
// Rummikub
{const q=(q,w)=>T(null,{...(q!=null?{q}:{}),...(w?{w:true}:{})});eq(tot(play('rummikub',[[q(null,1),q(12),q(30)]])),[42,-12,-30]);eq(tot(play('rummikub',[[q(5,1),q(12),q(30)]])),[32,-7,-25]);eq(tot(play('rummikub',[[q(null,1),T(null,{a:['X','13']})]])),[43,-43])}
// Setback
{const h=(by,bid,hi,lo,jk,gm)=>({by,bid,hi,lo,jk,gm}),sb=(L,hr)=>{const g=play('setback',[[]],{np:4,hr});L.forEach((x,i)=>{if(i)F.addRound(g);X.setHand(g,g.rounds[i],x)});const c=F.cleanDoc('games/'+g.id,{...g,u:9});c.r=c.rounds.length-1;return c},all=h('a',4,0,0,0,0),b4=h('b',4,1,1,1,1);
 eq(tot(sb([all])),[4,0,4,0]);eq(tot(sb([h('a',3,0,0,2,1)])),[-3,1,-3,1]);eq(tot(sb([h('b',2,1,1,2,2)])),[0,2,0,2]);
 const five=Array(5).fill(all),out=h('b',2,1,1,0,0);eq(tot(sb([...five,out]))[0],22);eq(step(sb([...five,out])),'round');eq(step(sb([...five,h('c',2,0,0,1,1)])),'win c');eq(tot(sb([...five,out],{cap:true}))[0],20);eq(step(sb([...five,out],{must:false})),'win a');eq(step(sb([...five,h('a',3,1,1,1,1)])),'round');eq(tot(sb([...five,h('a',3,1,1,1,1)]))[0],17);eq(tot(sb([b4])),[0,4,0,4])}
// the simple games
eq(step(play('hearts',[[100,0,30]])),'win b');eq(step(play('hearts',[[99,0]])),'round');eq(step(play('hearts',[[100,5,5]])),'round tied');eq(U.doubts(play('hearts',[[10,10]])).length,1);eq(U.doubts(play('hearts',[[13,13]])),[]);eq(U.doubts(play('hearts',[[0,26,26]])),[]);
eq(tot(play('spades',[[['b0','b0','b1'],-50]])),[21,-50]);eq(step(play('spades',[[500,500]])),'round tied');eq(step(play('spades',[[510,500]])),'win a');eq(step(play('cribbage',[[121,null]])),'win a');eq(step(play('cribbage',[[120,null]])),'need');eq(step(play('gin',[[100,0]])),'win a');eq(tot(play('gin',[[['b2','b3'],0]])),[35,0]);
eq(tot(play('rummy',[[['b2','b4'],0]])),[5,0]);eq(tot(play('euchre',[[['b2'],0]])),[4,0]);eq(step(play('euchre',[[10,0]])),'win a');eq(tot(play('canasta',[[['b6','b5'],-90]])),[800,-90]);eq(step(play('train',Array(13).fill([0,4]))),'win a');eq(step(play('train',Array(12).fill([0,4]))),'round');eq(tot(play('skyjo',[[['b0','b14'],0]])),[10,0]);eq(step(play('skyjo',[[100,5]])),'win b');
eq(tot(play('blitz',[[['b0','b0','b3'],75]])),[0,75]);eq(tot(play('qwirkle',[[['b5','b6'],0]])),[18,0]);eq(tot(play('scrabble',[[['b7'],-8]])),[50,-8]);ok(F.step(play('scrabble',[[5,5]])).free);eq(step(play('cornhole',[[21,0]])),'win a');
// a game somebody made, on a device that has never heard of it
{const spec=X.cleanSpec({name:'<b>Moo</b>',end:'rounds',goal:2,low:true,btns:[['Cow',7],['bad','x']],one:true});eq(spec.name,'bMoo/b');eq(spec.btns,[['Cow',7]]);eq(spec.one,undefined);const g=play('x-moo1',[[['b0'],3],[1,1]],{spec});eq(tot(g),[8,4]);eq(step(g),'win b');eq(X.defs['x-moo1'].name,'bMoo/b');eq(X.learn('uno',{name:'x'}),null);eq(X.cleanSpec({}),null);eq(F.cleanDoc('games/q',{...g,spec:null}),null);
 const s=X.stats([F.summary('1',{...g,status:'done',winner:'b'},F.people({}))],'x-moo1');A(!/NaN|undefined/.test(JSON.stringify(s)))}
// house rules can't be faked into nonsense, and travel with the game
eq(X.cleanRules('farkle',{ones:7,pen:-1,zz:1,kinds:'set',open:500}),{open:500});eq(play('uno',[[1,0]],{hr:{c_W:1e9}}).hr,undefined);
{const g=play('golf',[[['X'],1]],{hr:{c_X:-5}}),a=F.clone(g);a.hr=null;F.stamp(g,a);a.u=50;const m=F.merge(a,g);eq(m.hr,null);ok(F.same(F.merge(g,a),m))}
// every wrong score says why
for(const k of Object.keys(X.defs))if(X.defs[k].cards)for(const v of ['x',1.5,1e9]){const c=X.check(k,v);ok(c.bad&&c.msg.length>20&&!/undefined|NaN/.test(c.msg),k)}for(const k of ['flip7',...Object.keys(X.defs)]){const h=U.how(k,X.defs[k]);ok(h.length>=2&&!/undefined/.test(h.join()),k)}
// ---- tournaments ----
{const P=F.people({a:{name:'Ann',aka:[],into:null},b:{name:'Bob',aka:[],into:null},c:{name:'Anne',aka:[],into:null}}),fin=(g,at,w,cup)=>F.summary('g'+at,{...g,status:'done',winner:w,at,...(cup?{cup}:{})},P),S=[fin(play('uno',[[500,0]]),1,'a','c1'),fin(play('golf',Array(9).fill([-1,2])),2,'a','c1'),fin(play('hearts',[[20,100]]),3,'a'),fin(play('flip7',[[0,90],[D([0,1,2,3,4,5,6]),0],[171,1]]),4,'a'),fin(play('yahtzee',[[T(null,{y:{yz:50,yb:1}}),T(null,{y:{}})]]),5,'a'),fin(play('hearts',[[100,20]]),6,'b')];
 const cup={id:'c1',name:'N',players:[{id:'a',name:'x'},{id:'b',name:'y'}],plan:['uno','golf','uno'],pts:[3,1],at:1,end:9},t=U.table(cup,S,P);eq(t.rows.map(r=>[r.name,r.pts,r.wins,r.rank]),[['Ann',6,2,1],['Bob',2,0,2]]);eq(t.next,'uno');eq(t.left,1);

 eq(U.twins(['a','b','c'],{a:{name:'Ann'},b:{name:'Bob'},c:{name:'Anne'}},S),[['a','c']])}
// ---- the leaderboard only takes scores that reached the winning score ----
{const P=F.people({a:{name:'Ann',aka:[],into:null},b:{name:'Bob',aka:[],into:null}}),S=(k,rows,o={},st='done')=>{const g=play(k,rows,o),i=tot(g).indexOf(Math.max(...tot(g)));return F.summary('z'+Math.random(),{...g,status:st,winner:st==='done'?ids[i]:null,at:++n},P)},L=(k,...x)=>(k==='flip7'?F.top(x,20):X.top(x,k,20)).map(r=>r.s),best=(k,...x)=>(k==='flip7'?F.stats(x):X.stats(x,k)).players.sort((p,q)=>p.name<q.name?-1:1).map(p=>p.high??null),fame=(k,...x)=>(k==='flip7'?F.stats(x):X.stats(x,k)).fame.map(r=>r.s);
 const f1=S('flip7',[[100,100],[100,99]]),f2=S('flip7',[[153,20]],{},'early'),f3=S('flip7',[[120,99]],{goal:100});eq(L('flip7',f1,f2),[200]);eq(L('flip7',f2),[]);eq(L('flip7',f3),[120]);eq(fame('flip7',f2,f1),[200]);eq(best('flip7',f2,f1),[200,null]);
 eq(L('flip7',{id:'o',kind:'flip7',at:1,done:true,scores:[{key:'q',name:'Q',s:236},{key:'r',name:'R',s:199}],winners:[]}),[236]);
 for(const k of ['uno','farkle','pigs','skipbo','spades','gin','rummy','canasta','blitz','cribbage','cornhole','euchre']){const G=X.defs[k].goal;eq(L(k,S(k,[[G,G-1]])),[G],k);eq(best(k,S(k,[[G,G-1]])),[G,null],k);eq(fame(k,S(k,[[G,G-1]])),[G],k)}
 for(const k of ['golf','hearts','skyjo','train','crowns','scrabble','qwirkle'])eq(L(k,S(k,[[5,3]])).length,2,k);
eq(L('rummikub',S('rummikub',[[T(null,{w:true}),T(null,{q:12})]])),[12]);
 const c=(s,c)=>T(null,{k:{s,c,v:0,road:false,army:false}});eq(L('catan',S('catan',[[c(2,4),c(3,3)]])),[10])}
// ---- wins beside each name start again when different people play ----
{const G=(at,who,w,kind='flip7',done=true)=>({id:'g'+at,at,kind,done,winners:w?[w]:[],scores:[...who].map(key=>({key,s:1}))}),W=(who,L,...x)=>U.session([...who],L,'flip7',...x);
 const L=[G(1,'ab','a'),G(2,'ab','b'),G(3,'ba','a')];eq(W('ab',L),{a:2,b:1});eq(W('abc',L),{});eq(W('ac',L),{});eq(W('a',L),{});eq(W('ab',[...L,G(4,'abc','c')]),{});eq(W('abc',[...L,G(4,'abc','c')]),{c:1});eq(W('ab',[...L,G(4,'cd','c','uno')]),{});eq(W('ab',[...L,G(4,'ab','a','uno')]),{a:2,b:1});
 eq(W('ab',[...L,G(4,'cd','c','flip7',false)]),{a:2,b:1});eq(W('ab',[...L,G(4,'cd','c')],0,3),{a:2,b:1});eq(W('ab',L,1),{a:1,b:1});eq(W('ab',[...L].reverse()),{a:2,b:1})}
// ---- losing a turn while chasing a winner isn't held against you, in every game that has that ----
{const P=F.people({a:{name:'Ann',aka:[],into:null},b:{name:'Bob',aka:[],into:null},c:{name:'Cat',aka:[],into:null}}),st=(k,g,o)=>{const x=X.stats([F.summary('s',{...g,status:'done',winner:'b'},P)],k).players.sort((p,q)=>p.name<q.name?-1:1);return x.map(p=>[p.farkles,p.turns])},who=(g,i,id)=>F.forced(g,i,id)?.id??null;
 // dealer (and so first) is a: a farkles before b gets there, c after, then a again on the last turns
 const g=play('farkle',[[500,'B',500],['B',10000,'B'],['B',null,null]]);eq([who(g,0,'b'),who(g,1,'a'),who(g,1,'c'),who(g,2,'a')],[null,null,'b','b']);eq(tot(g),[500,10000,500]);eq(st('farkle',g),[[1,2],[1,2],[0,1]]);
 const h=F.clone(g);h.rounds[1].e.c.o=true;const c=F.cleanDoc('games/'+h.id,h);eq(c.rounds[1].e.c.o,true);eq(st('farkle',c),[[1,2],[1,2],[1,2]]);
 const pen=play('farkle',[['B',500],['B',10000],['B',null]],{hr:{pen:1000}});eq(tot(pen),[-1000,10500]);eq(st('farkle',pen),[[2,2],[0,2]]);
 const spec=X.cleanSpec({name:'Dash',end:'goal',goal:50,bust:'Zonk',btns:[]}),m=play('x-dash',[['B',10],['B',50]],{spec});eq([who(m,0,'a'),who(m,1,'a')],[null,'b']);eq(st('x-dash',m),[[1,1],[0,2]]);
 eq(who(play('pigs',[['B',100]]),0,'a'),null);for(const e of [{low:true},{end:'rounds',goal:1},{end:'free'}])eq(who(play('x-e'+n,[['B',50]],{spec:X.cleanSpec({name:'E',goal:50,bust:'Zonk',...e})}),0,'a'),null);
 eq(who(play('flip7',[[D([5],[],{b:true}),200]]),0,'a'),'b')}
// ---- points needed in one turn to get started ----
{const o={hr:{open:500}},g=play('farkle',[[300,450],[500,'B'],[50,1000],[100,50]],o);eq(tot(g),[650,1050]);eq([X.toOpen(g,'a',1),X.toOpen(g,'a',2),X.toOpen(g,'b',2),X.toOpen(g,'b',3)],[500,0,500,0]);ok(X.breakdown(g.rounds[0].e.a,F.def(g)).includes('500'));
 eq(tot(play('farkle',[[300,450]])),[300,450]);eq(tot(play('farkle',[[300,450]],{hr:{open:0}})),[300,450]);eq(X.starters('farkle'),{open:500,pen:1000});eq(X.starters('uno'),{});eq(X.cleanRules('farkle',{open:0}),{open:0});
 const c=F.clone(g);c.rounds[0].e.a.t=600;F.stamp(g,c);c.u=99;const d=F.cleanDoc('games/'+c.id,c);eq(tot(d),[1250,1050]);const m=F.merge(g,d);ok(F.same(F.merge(d,g),m));
 eq(tot(play('farkle',[['B'],[300],['B'],['B'],['B']],{hr:{open:500,pen:500}})),[-500]);eq(step(play('farkle',[[500,10000],['B',null]],o)),'win b');
 const spec=X.cleanSpec({name:'Rack',end:'goal',goal:100,open:20,btns:[]});eq(spec.open,20);eq(tot(play('x-rack',[[10,20],[30,5]],{spec})),[30,25]);eq(X.cleanSpec({name:'R',low:true,open:20}).open,undefined);
 const k=play('canasta',[[1500,-5],[1500,60],[0,0]]);eq([0,1,2].map(i=>[X.meld(k,'a',i),X.meld(k,'b',i)]),[[50,50],[90,15],[120,50]]);ok(U.how('rummikub',X.defs.rummikub)[0].includes('30'));ok(U.how('farkle',X.defs.farkle,500).some(t=>t.includes('500')));eq(U.how('farkle',X.defs.farkle).length,U.HOW.farkle.length)}
console.log('rules ok',n,'checks,',1+Object.keys(X.defs).length-1,'games');
