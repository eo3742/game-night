const F=require('../core.js'),U=require('../fun.js'),A=require('assert');
const D=864e5,now=new Date(2026,11,24,12).getTime(),S=(k,s,guest)=>({key:k,name:k.toUpperCase(),s,...(guest?{guest:true}:{})});
const g=(id,ago,win,o={})=>({id,kind:'flip7',at:now-ago*D,done:true,rounds:5,scores:[S('a',200),S('b',150),S('c',100),S('d',50)],winner:win,winners:win?[win]:[],g:{created:now-ago*D-(o.m||20)*6e4},...o});
// nothing, and things that must not count
let s=U.lately([],now);A.equal(s.games,0);A.deepEqual(s.players,[]);A.equal(s.day,null);A.equal(s.mins,null);
s=U.lately([g('x',1,'a',{done:false}),g('y',1,'a',{scores:[S('a',9)]})],now);A.equal(s.games,0);
// counts, edges of the 30 days, weeks
s=U.lately([g('1',0.1,'a'),g('2',8,'b'),g('3',29.9,'a'),g('4',30.1,'a'),g('5',59,'c'),g('6',61,'c')],now);
A.equal(s.month,3);A.equal(s.before,2);A.equal(s.weeks.length,8);A.equal(s.weeks[7],1);A.equal(s.weeks[6],1);A.equal(s.weeks[3],2);A.equal(s.weeks[0],0);
let a=s.players[0];A.equal(a.key,'a');A.equal(a.monthWon,2);A.equal(a.month,3);A.equal(a.run,1);A.deepEqual(a.last,[false,true,true,false,true]);A.equal(a.games,6);
// luck: 4 people, 6 games, so 1.5 wins each
A.equal(a.luck,1.5);A.equal(a.extra,1.5);A.equal(s.players.reduce((t,p)=>t+p.extra,0),0);A.equal(s.luck.length,4);
// ties give nobody a win and don't move luck; teams share their chance; guests aren't listed
s=U.lately([g('t',1,null)],now);A.equal(s.players[0].luck,0);A.equal(s.players[0].rated,0);
s=U.lately([g('p',1,'a',{winners:['a','c']})],now);A.equal(s.players.find(p=>p.key==='c').won,1);A.equal(s.players[0].luck,.5);
s=U.lately([g('q',1,'a',{scores:[S('a',5),S('z',4,true)]})],now);A.deepEqual(s.players.map(p=>p.key),['a']);A.equal(s.players[0].luck,.5);
// wins and losses in a row
const run=w=>U.lately(w.map((x,i)=>g('r'+String(i).padStart(2,0),20-i,x?'a':'b')),now).players.find(p=>p.key==='a');
A.equal(run([0,0,0,0,0,0,1,1,1,1,1,1]).run,6);A.equal(run([1,1,0,0]).dry,2);
// usual length is the middle one, so one left open overnight changes nothing
s=U.lately([g('m1',1,'a',{m:20}),g('m2',2,'a',{m:25}),g('m3',3,'a',{m:30}),g('m4',4,'a',{m:900})],now);A.equal(s.mins,25);
// favorite day only when there's a clear one
A.equal(U.lately([1,8,15,2].map((d,i)=>g('d'+i,d,'a')),now).day,new Date(now-D).getDay());A.equal(U.lately([1,8,2,9].map((d,i)=>g('d'+i,d,'a')),now).day,null);
console.log('lately ok');
// ---- Flip 7 action cards: counted, never scored ----
{const F=globalThis.F7||require('../core.js'),A=require('assert'),P=F.people({a:{name:'Ann',aka:[],into:null},b:{name:'Bob',aka:[],into:null}}),g=F.newGame([{id:'a',name:'Ann'},{id:'b',name:'Bob'}],200,'a','x'),E=(c,o)=>({c,m:[],b:false,t:null,...o});
 g.rounds[0].e={a:E([12,5],{f3:true,s2:true}),b:E([3],{b:true,f3:true})};F.addRound(g);g.rounds[1].e={a:E([10],{f:true,s2:true}),b:E([],{t:150,s2:true})};F.addRound(g);g.rounds[2].e={a:E([],{t:171}),b:E([4],{b:true,f3:true})};F.addRound(g);g.rounds[3].e={a:E([],{t:30}),b:E([2],{b:true,f3:true})};
 g.status='done';g.winner='a';const c=F.cleanDoc('games/'+g.id,{...g,u:9});A.deepEqual([F.total(c,'a'),F.total(c,'b')],[17+10+171+30,150],'they never change the score');A.equal(F.breakdown(c.rounds[0].e.a),'12 + 5 = 17, Flip 3, Second Chance');A(!F.has({...F.empty(),f3:true}),'a card on its own is not a score');
 const s=F.stats([F.summary(g.id,c,P)]),[x,y]=s.players;A.deepEqual([x.frozen,x.flip3,x.chance,x.specials,x.chancePts],[1,1,2,4,27]);A.deepEqual([y.frozen,y.flip3,y.chance,y.flip3N,y.flip3Bust],[0,3,1,2,2],'a bust after somebody reached 200 is not held against them');A.equal(s.rec.flip3.v,3);A.deepEqual(s.rec.chance.who,['Ann']);
 const o=F.clone(c),n=F.clone(c);delete n.rounds[0].e.a.f3;F.stamp(o,n);n.u=99;A(n.rounds[0].e.a.u>0);const m=F.merge(o,n);A(!m.rounds[0].e.a.f3&&m.rounds[0].e.a.s2);A(F.patch(m,n,o).rounds[0].e.a.f3,'undo brings it back');console.log('lately and action cards ok')}
