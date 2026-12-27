// what each kind of person may do under database.rules.json
const T=require(process.env.TARGARYEN||'targaryen'),A=require('assert'),rules=require(process.env.APP||'../database.rules.json'),G='g'.repeat(24),R='/flip7v2/'+G;
const data={flip7v2:{[G]:{owner:'own',members:{ed:'editor',vw:'viewer',bad:'blocked'},asks:{},data:{games:{g1:'{}'}}}}},db=T.database(rules,data);let n=0;
const can=(uid,op,p,v)=>{n++;const d=db.as(uid?{uid}:null);return op==='r'?d.read(p).allowed:d.write(p,v).allowed};
const yes=(...a)=>A(can(...a),'should be allowed: '+a.join(' ')),no=(...a)=>A(!can(...a),'should be refused: '+a.join(' '));
for(const u of ['own','ed','vw'])yes(u,'r',R+'/data');for(const u of ['bad','new',null])no(u,'r',R+'/data');           // reading scores
for(const u of ['own','ed'])yes(u,'w',R+'/data/games/g1','x');for(const u of ['vw','bad','new',null])no(u,'w',R+'/data/games/g1','x'); // changing scores
yes('new','w',R+'/members/new','viewer');no('new','w',R+'/members/new','editor');no('vw','w',R+'/members/vw','editor');no('bad','w',R+'/members/bad','viewer');no('ed','w',R+'/members/vw','editor');no('new','w',R+'/members/other','viewer');no(null,'w',R+'/members/x','viewer');
yes('own','w',R+'/members/vw','editor');yes('own','w',R+'/members/ed','blocked');no('own','w',R+'/members/vw','boss');
no('ed','w',R+'/owner','ed');no('new','w',R+'/owner','new');no('own','w',R+'/owner',null);yes('new','w','/flip7v2/'+'h'.repeat(24)+'/owner','new');no('new','w','/flip7v2/'+'h'.repeat(24)+'/owner','someone');no('new','w','/flip7v2/short/owner','new');
yes('vw','w',R+'/asks/vw','Sam');no('new','w',R+'/asks/new','Sam');no('bad','w',R+'/asks/bad','Sam');no('vw','w',R+'/asks/vw','x'.repeat(31));no('vw','w',R+'/asks/ed','Sam');yes('own','r',R+'/asks');no('vw','r',R+'/asks');no('ed','r',R+'/members');yes('vw','r',R+'/members/vw');
for(const u of ['own','ed','vw','new',null]){no(u,'r','/');no(u,'r','/flip7v2');no(u,'w','/flip7v2/'+G,null)}no('ed','w',R+'/data/evil/x','x');no('ed','w',R+'/data/games/big','x'.repeat(250001));no('ed','w',R+'/data',null);yes('ed','w',R+'/data/games/g9','{}');no('ed','w',R+'/data/games/g1',null);no('own','w',R+'/other','x');
console.log('security ok',n,'checks');
