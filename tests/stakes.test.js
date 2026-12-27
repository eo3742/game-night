// High Stakes Farkle, points lost for 3 Farkles in a row, house rule switches and Rummikub's jokers.
// Whole random games are scored a second time by a short, separate model written straight from the printed rules.
const F=require('../core.js'),X=GAMES,FUN=require('../fun.js'),I=globalThis.INSIGHT=require('../insight.js'),P=require('../personal.js'),A=require('assert');
let n=0,seed=5;const eq=(a,b,m)=>{n++;A.deepEqual(a,b,m)},ok=(c,m)=>{n++;A(c,m)},rnd=k=>(seed=(seed*48271)%2147483647)%k,T=(t,o)=>({c:[],m:[],b:false,t,...o});
const start=(kind,ids,hr,goal)=>F.newGame([...ids].map(id=>({id,name:id.toUpperCase()})),goal??X.defs[kind].goal,ids[0],'d',kind,{hr}),clean=g=>{const c=F.cleanDoc('games/'+g.id,{...F.clone(g),u:9});c.r=Math.min(g.r,c.rounds.length-1);return c},tot=g=>g.players.map(p=>F.total(g,p.id));
// 'B' = Farkle, a number = fresh dice, [n] = rolled on and made n themselves, 'O' = rolled on and Farkled
const E=v=>v==='B'?T(null,{b:true}):v==='O'?T(null,{b:true,hc:true}):Array.isArray(v)?T(null,{hc:true,q:v[0]}):T(v);
const play=(kind,rows,hr={open:500,pen:0},pens={})=>{const g=start(kind,'abcdefg'.slice(0,rows[0].length),hr);rows.forEach((r,i)=>{if(i)F.addRound(g);if(pens[i]!=null)g.rounds[i].pen=pens[i];r.forEach((v,j)=>{if(v!=null)g.rounds[i].e['abcdefg'[j]]=E(v)})});return clean(g)};

// ---- the rule on the card, one line at a time ----
eq(tot(play('stakes',[[600,550,800],[[150],null,null]])),[1550,550,800],'the last player\'s points and your own; they keep theirs');
eq(tot(play('stakes',[[600,550,800],[[150],[100],[50]]])),[1550,1600,1900],'and the next player can go on from there');
eq(tot(play('stakes',[[600,550,800],['O',700,300]])),[600,1250,1100],'a Farkle after rolling on scores 0');
eq(tot(play('stakes',[[600,'B',800],[[150],500,[100]]])),[750,500,1400],'nobody can roll on until everyone is in');
eq(tot(play('stakes',[[600,550,'B'],[600,550,500],['B',[300],null]])),[1200,1400,500],'nothing to roll on from after a Farkle');
eq(tot(play('stakes',[[600,550]],{open:0,pen:0})),[600,550]);eq(tot(play('stakes',[[600,[50]]],{open:0,pen:0})),[600,650],'no points needed to start, so everyone is in from the first turn');
{const g=play('stakes',[[600,550,800],[[150],[100],null]]);g.rounds[0].e.c.t=1000;eq(tot(clean(g)),[1750,1800,1000],'fixing a score fixes everyone who rolled on from it');
 g.rounds[0].e.c=E('B');eq(tot(clean(g)),[750,650,0]);const o=X.offer(play('stakes',[[600,550,800],[null,null,null]]),1,'a');eq([o.left,o.inn,o.from.id],[800,true,'c']);eq(X.offer(play('stakes',[[600,null,null]]),0,'b').wait.map(p=>p.id),['b','c']);
 eq(X.breakdown(play('stakes',[[600,550,800],[[150]]]).rounds[1].e.a,X.defs.stakes),'150 + 800 picked up = 950');}
eq(F.step(play('stakes',[[600,9900],[[100],[50]]])).k,'finish','a got to 10,600 first by rolling on, and b answered');
eq(tot(play('stakes',[[500]],{open:0,pen:0})),[500]);eq(X.offer(play('stakes',[[500],[null]],{open:0}),1,'a').left,0,'nobody rolls on from themselves');

// ---- whole random games against a separate model ----
let games=0,rolled=0;for(let z=0;z<1500;z++){
 const kind=z%3?'stakes':'farkle',N=1+rnd(5),ids='abcde'.slice(0,N),open=[0,500,350][rnd(3)],base=[0,1000,500][rnd(3)],R=2+rnd(9),g=start(kind,ids,{open,pen:base},1e5),pens={},rows=[];
 for(let i=0;i<R;i++){if(i)F.addRound(g);if(base&&rnd(4)===0)g.rounds[i].pen=pens[i]=[0,250,1000,1500][rnd(4)];rows.push([...ids].map(id=>{const v=rnd(9)===0?null:rnd(3)===0?(kind==='stakes'&&rnd(2)?'O':'B'):kind==='stakes'&&rnd(2)?[50*rnd(20)]:50*rnd(30);if(v!=null)g.rounds[i].e[id]=E(v);return v}))}
 const sum=Array(N).fill(0),inn=Array(N).fill(!open),row=Array(N).fill(0);let table=0,pen=base;
 for(let i=0;i<R;i++){if(pens[i]!=null)pen=pens[i];for(let j=0;j<N;j++){const v=rows[i][j];if(v==null){table=0;continue}
  if(v==='B'||v==='O'){row[j]++;if(pen&&row[j]%3===0)sum[j]-=pen;table=0;continue}row[j]=0;
  const on=Array.isArray(v),mine=on?v[0]:v,got=on&&mine>0?mine+(N>1&&inn.every(Boolean)?table:0):mine;if(on)rolled++;
  if(!inn[j]&&got<open){table=0;continue}if(got>0)inn[j]=true;sum[j]+=got;table=got}}
 const c=clean(g);eq(tot(c),sum,JSON.stringify([kind,open,base,pens,rows]));eq(tot(clean(c)),sum,'the same when saved again');eq([...ids].map(id=>X.streak(c,id)),row.map(k=>k?(k-1)%3+1:0));games++}

// ---- the amount for 3 Farkles can change from round to round ----
{const B3=[['B',500],['B',50],['B',50]],hr={open:0,pen:1000};eq(tot(play('farkle',B3,hr)),[-1000,600]);eq(tot(play('farkle',B3,hr,{2:500})),[-500,600]);eq(tot(play('farkle',[...B3,['B',50],['B',50],['B',50]],hr,{3:500})),[-1500,750],'earlier rounds keep what they had');
 eq(X.starters('farkle'),{open:500,pen:1000});eq(X.starters('stakes'),{open:500,pen:1000});eq(tot(play('farkle',B3,undefined)),[0,600],'games from before this rule are as they were');
 let g=play('farkle',B3,hr);g.r=0;X.adopt(g,{...g.hr,pen:250});eq([X.penAt(g,0),X.penAt(g,2),g.hr.pen,g.rounds[0].pen],[250,250,250,undefined],'on the first round it is simply the rule');
 g=play('farkle',B3,hr);g.r=2;X.adopt(g,{...g.hr,pen:250});eq([X.penAt(g,1),X.penAt(g,2),g.hr.pen],[1000,250,1000]);X.adopt(g,{...g.hr,pen:0});eq(tot(clean(g)),[0,600],'switched off from this round');
 g=play('farkle',B3,{open:0,pen:0});g.r=2;X.adopt(g,{...g.hr,pen:700});eq([X.penAt(g,1),X.penAt(g,2)],[0,700],'switched on partway leaves earlier rounds alone');
 // two phones: one changes the amount while the other scores
 const a=play('farkle',[['B',500],['B',50],[null,null]],hr);a.r=2;a.s=5;const p1=F.clone(a),p2=F.clone(a);X.adopt(p1,{...p1.hr,pen:300});F.stamp(a,p1);p1.u=Date.now();p2.rounds[2].e.a=E('B');F.stamp(a,p2);p2.u=Date.now()+1;const m=F.merge(p1,p2);eq(tot(m),[-300,550]);eq(JSON.stringify(tot(F.merge(p2,p1))),JSON.stringify(tot(m)));
 const back=F.patch(p1,p1,a);eq(X.penAt(back,2),1000,'undo brings the amount back');
 eq(X.setup('farkle',1e4,play('farkle',B3,{open:500,pen:1000})).set,X.setup('farkle',1e4,play('farkle',B3,{open:500})).set,'the penalty doesn\'t split old and new games');}

// ---- rolling on, and jokers, survive two phones, undo and older data ----
{const a=play('stakes',[[600,550,800],[null,null,null]]),q=F.clone(a);q.rounds[1].e.a=T(null,{hc:true,q:150});X.fix(q);F.stamp(a,q);q.u=3;ok(!F.same(a,q));const m=F.merge(a,q);eq(tot(m)[0],1550);const u=F.patch(q,q,a);eq(tot(u)[0],600);
 const r=start('rummikub','abc'),s=F.clone(r);s.rounds[0].e.b=T(null,{jd:2,jr:1});X.fix(s);F.stamp(r,s);s.u=4;ok(!F.same(r,s));const c=clean(F.merge(r,s));eq([c.rounds[0].e.b.jd,c.rounds[0].e.b.jr,F.has(c.rounds[0].e.b)],[2,1,false],'noted before anyone has a score');
 for(const bad of [-1,'2',1e9,NaN])ok([undefined,20].includes(clean({...s,rounds:[{...s.rounds[0],e:{b:T(null,{jd:bad})}}]}).rounds[0].e.b.jd));
 const w=start('rummikub','abc');w.rounds[0].e={a:T(null,{w:true,jd:1}),b:T(null,{q:12,jr:2}),c:T(null,{q:30,jd:1})};eq(tot(clean(w)),[42,-12,-30],'jokers never change the score');w.rounds[0].e.c.jd=2;ok(FUN.doubts(clean(w)).some(t=>/2 jokers/.test(t)));}

// ---- house rules people write themselves, and turning everything off ----
eq(X.cleanRules('uno',{own:[' No <b>phones ','No bphones','',7,null]}),{own:['No bphones','7']});eq(X.cleanRules('uno',{own:Array(30).fill(0).map((_,i)=>'r'+i)}).own.length,12);eq(X.changed('farkle',{open:500,pen:1000,own:['x']}),2);eq(X.plain('farkle',{open:300,pen:1000,ones:1000}),{open:300,pen:0});eq(X.plain('uno',{own:['x']}),{});
{const spec=X.learn('x-t1',{name:'Mine',end:'goal',goal:50,btns:[['Bonus',5]]}),g=F.newGame([{id:'a',name:'A'},{id:'b',name:'B'}],50,'a','d','x-t1',{spec,hr:{own:['Shoes off'],c_b0:99}});g.rounds[0].e.a=T(null,{a:['b0']});const c=clean(g);eq(c.hr,{own:['Shoes off']});eq(tot(c),[5,0]);}

// ---- the statistics, against a count done by hand ----
{const Q=F.people(Object.fromEntries([...'abc'].map(id=>[id,{name:id.toUpperCase(),aka:[],into:null}]))),sum=(id,g)=>F.summary(id,{...g,status:'done',winner:'a',at:+id.slice(1)},Q);
 const S=[];for(let i=0;i<6;i++)S.push(sum('g'+(i+1),play('stakes',[[600,550,800],[[150],[100],'O'],[500,'O',700],[9000,300,'B'],[null,null,null]])));
 // offers each game: a in round 2 (800), b (950), c (1050), then b in round 3 (500), then a (700) and b (9000) in round 4, c (300). a reaches the goal in round 4
 const st=X.stats(S,'stakes'),by=Object.fromEntries(st.players.map(x=>[x.key,x]));eq([by.a.offers,by.a.conts,by.a.contOk],[12,6,6]);eq([by.b.conts,by.b.contOk],[12,6]);eq([by.c.conts,by.c.contOk],[6,0]);
 const own=Object.fromEntries(st.sections[2][1].map(r=>[r[0],r[1]]));eq([own['Biggest pick-up'].v,own['Longest chain'].v],[950,2]);eq(own['Best at continuing'].v,100);eq(st.sections[2][0],'Just for High Stakes Farkle');
 ok(!/NaN|undefined|Infinity/.test(JSON.stringify(st)));
 const J=[];for(let i=0;i<4;i++){const g=start('rummikub','abc');g.rounds[0].e={a:T(null,{w:true,jd:1}),b:T(null,{q:12,jr:i}),c:T(null,{q:30,jd:1})};J.push(sum('g'+(i+1),clean(g)))}const jt=Object.fromEntries(X.stats(J,'rummikub').players.map(x=>[x.key,[x.jd,x.jr]]));eq(jt,{a:[4,0],b:[0,6],c:[4,0]});
 const pages=[];for(const [L,k] of [[S,'stakes'],[J,'rummikub']])for(const id of 'abc')for(const level of [1,2,3])pages.push(JSON.stringify(P.numbers(L,id,{kind:k,level,name:x=>x})));ok(!pages.some(t=>/NaN|undefined|Infinity/.test(t)),'numbers pages');ok(pages.some(t=>t.includes('Scores after continuing'))&&pages.some(t=>t.includes('Jokers drawn')));
 ok(FUN.how('farkle',X.of({kind:'farkle',hr:{pen:1000}}),500).some(t=>/3 Farkles in a row loses 1,000/.test(t)));ok(FUN.how('stakes',X.defs.stakes).length>4);}
// ---- a game from the day High Stakes was a switch inside Farkle keeps every score ----
{const g=start('farkle','abc',{open:500});g.hr={open:500,stakes:true};g.rs={...g.rs,open:500,stakes:true};g.rounds[0].e={a:T(600),b:T(550),c:T(800)};F.addRound(g);g.rounds[1].e={a:T(950,{hs:true,ow:150,hp:800}),b:T(1050,{hs:true,a:['s1'],hp:950}),c:T(null,{b:true,hs:true,hp:1050})};g.log=[{at:1,r:1,p:'a',a:'950',b:'1',o:T(950,{hs:true,ow:150,hp:800})}];const c=clean(g);eq([c.kind,tot(c),c.rounds[1].e.c.hc,c.rounds[1].e.a.q,c.hr,c.rs.stakes,c.log[0].o.t],['stakes',[1550,1600,800],true,150,{open:500},undefined,950]);eq(tot(clean(c)),tot(c));eq(X.breakdown(c.rounds[1].e.c,X.defs.stakes),'Went for 1,050 more, Farkle = 0');eq(clean({...start('farkle','ab',{open:500}),hr:{open:500,stakes:false}}).kind,'farkle');}
console.log(`stakes ok, ${games} games checked twice, ${rolled} turns rolled on, ${n} checks`);
