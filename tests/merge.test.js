const F=require('../core.js'),A=require('assert');let clock=1e12;Date.now=()=>clock;
const pl=['a','b','c','d'].map(id=>({id,name:id}));let steps=0;
const val=g=>JSON.stringify([g.status,g.rounds.map(r=>[r.k,r.d,pl.map(p=>{const e=r.e[p.id];return F.has(e)?[e.c,e.m,e.b,e.t,!!e.f]:0})])]);
for(let run=0;run<3000;run++){
 let base=F.newGame(pl,200,'a','x');base.u=clock;const dev=[0,1,2].map(()=>({g:F.clone(base),past:[]})),want={};
 const act=(d,fn)=>{clock+=1+Math.floor(Math.random()*5);const a=d.g,g=F.clone(a);fn(g);F.stamp(a,g);g.u=Math.max(clock,a.u+1);d.past.push([a,g]);d.g=g;steps++};
 for(let i=0;i<14;i++){const d=dev[Math.floor(Math.random()*3)],x=Math.random();
  if(x<.65)act(d,g=>{const r=g.rounds[Math.floor(Math.random()*g.rounds.length)],p=pl[Math.floor(Math.random()*4)].id;r.e[p]={...F.empty(),t:Math.floor(Math.random()*90),...(Math.random()<.3?{f:true}:{})}});
  else if(x<.75)act(d,F.addRound);
  else if(x<.85&&d.past.length){const [a,b]=d.past.pop();act(d,g=>{Object.assign(g,F.patch(g,b,a))});d.past.pop()}
  else{const o=dev[Math.floor(Math.random()*3)];const m=F.merge(d.g,o.g);m.u=Math.max(d.g.u,o.g.u);d.g=m}}
 // devices keep passing their copy around, in random order, as they do through the cloud: they must settle on one answer
 for(let k=0;k<60;k++){const p=k%3,q=(p+1+(Math.random()<.5))%3,m=F.merge(dev[p].g,dev[q].g);m.u=Math.max(dev[p].g.u,dev[q].g.u);dev[p].g=m}
 const r=dev.map(d=>val(d.g));A(r.every(x=>x===r[0]),'devices disagree '+r.join('\n'))}
// two people scoring different players lose nothing; undo only undoes your own
let g=F.newGame(pl,200,'a','x');g.u=1;const put=(g,p,t)=>{clock++;const n=F.clone(g);n.rounds[0].e[p]={...F.empty(),t};F.stamp(g,n);n.u=clock;return n};
const g1=put(g,'a',10),g2=put(g,'b',20),m=F.merge(g1,g2);A.equal(F.total(m,'a')+F.total(m,'b'),30);const u=F.patch(m,g1,g);A.equal(F.total(u,'a'),0);A.equal(F.total(u,'b'),20);
console.log('merge ok',steps,'changes');
