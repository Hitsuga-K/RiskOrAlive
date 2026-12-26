// Accessories are fused into their parent at construction, so each resident
// still submits only six meshes. X/Y/Z positions follow the head or torso.
const ink='#2b1c30',gold='#ffd269',cream='#fff4d9';
function jewel(m,x,y,z,w,h,depth,color,angle=0){
 const c=Math.cos(angle),s=Math.sin(angle);
 m.loft([[-depth,.82*w,.82*h],[0,w,h],[depth*.8,.89*w,.89*h],[depth,.67*w,.67*h]],{
  color,n:14,ez:1,deform:(u,v,t)=>[x+u*c+t*s,y+u*s-t*c,z+v]});
}
function flower(m,x,y,z){
 for(let i=0;i<7;i++){
  const a=i*Math.PI*2/7;
  jewel(m,x+9*Math.cos(a),y+9*Math.sin(a),z,6,4,2.5,cream,a);
 }
 jewel(m,x,y,z+2,6,6,3,'#aa3c25');jewel(m,x,y,z+4,4,4,2,gold);
}
function longHair(m,p){
 for(const s of [-1,1]){
  if(p.id==='mira'){
   m.loft([[-46,5,9,-8,s*39],[-41,10,18,-8,s*42],[-28,13,24,-7,s*43],[-6,12,24,-6,s*42],[22,10,21,-6,s*41],[34,6,15,-7,s*37]],
    {color:p.hair,n:18,edge:1,ink:p.hairInk,ez:.7});
   m.loft([[-39,1,1,11,s*41],[-22,4,4,16,s*46],[4,5,6,15,s*45],[24,4,5,16,s*44]],{color:p.hairShade,n:10});
  }else{
   const tail=[[-84,1,2,-20,42],[-72,11,11,-23,49],[-54,15,15,-20,54],[-32,13,14,-18,53],[-12,10,12,-19,48],[3,15,15,-20,46],[17,9,9,-19,42]];
   m.loft(tail.map(([y,r,d,z,x])=>[y,r,d,z,x*s]),{color:p.hair,n:18,edge:1,ink:p.hairInk});
   m.loft(tail.slice(0,-1).map(([y,r,d,z,x])=>[y+1,r*.39,d*.4,z+d*.66,(x+2)*s]),{color:p.glint,n:10});
   m.loft([[-20,12,14,-19,s*50],[-16,13,14,-19,s*49],[-11,12,13,-19,s*48]],{color:gold,n:14,edge:.8});
   m.loft([[-46,1,2,15,s*38],[-24,5,6,18,s*43],[1,7,9,17,s*45],[23,6,9,16,s*42]],{color:p.hair,n:14,edge:.7,ink:p.hairInk});
  }
 }
}
export function headwear(m,p){
 const {id}=p;
 const hat={tile:'hat',n:40,edge:.85,ink,ez:.94};
 if(id==='player'){
  if(p.look.cut===2)longHair(m,{...p,id:'mira'});
  if(p.look.cut===3){
   m.loft([[53,12,12,-23],[66,24,21,-25],[80,22,19,-25],[88,13,11,-25],[90,5,5,-25]],{color:p.hair,edge:.9,ink:p.hairInk});
   m.loft([[59,20,21,-24],[65,21,22,-24]],{color:p.accent,n:24,edge:.7});
  }
  if(p.look.cut===1)for(const s of [-1,1])
   m.loft([[-38,1,1,7,s*46],[-14,6,9,11,s*45],[4,9,13,10,s*44],[24,7,12,9,s*41]],{color:p.hair,edge:.8,ink:p.hairInk,n:14});
 }else if(id==='mira'){
  longHair(m,p);
  m.loft([[36,64,58,-2],[38,69,62,-2],[41,68,61,-2],[44,48,46,-2]],{
   color:'#ffc761',edge:1,n:44,ink:'#954820',deform:(x,y,z,a)=>[x,y+3*Math.sin(2*a+.4),z]});
  m.loft([[39,52,47,-2],[49,51,46,-2],[61,47,42,-2],[71,39,35,-2],[78,27,24,-2],[81,11,10,-2]],{...hat,ink:'#954820'});
  flower(m,31,56,43);
 }else if(id==='rowan'){
  m.loft([[61,13,16,-21],[73,21,18,-24],[82,17,14,-25],[85,9,9,-24]],{color:p.hair,n:18,edge:1,ink:p.hairInk});
  // Folded leather goggle strap and two brass-rimmed blue glass lenses.
  m.loft([[30,53,46,-3],[34,54,47,-3],[42,52,45,-3],[46,50,44,-3]],{color:'#69392d',n:36,edge:1});
  jewel(m,0,38,46,12,4,2,'#9b542e');
  for(const s of [-1,1]){
   const x=20*s;
   jewel(m,x,39,41,19,18,5,ink);jewel(m,x,39,46,17,16,3,'#ea993b');
   jewel(m,x,39,49,13,12,2,'#18303d');jewel(m,x,39,51,11,10,1,'#398b91');
   jewel(m,x-3,42,52,7,2,1,'#96f0d6',.83);
   jewel(m,x+4,35,52,3,1,1,cream,.83);
   }
 }else if(id==='finn'){
  m.loft([[32,55,49,-2],[39,56,50,-2],[54,51,46,-2],[66,42,38,-2],[76,27,24,-2],[80,6,5,-2]],{
   ...hat,deform:(x,y,z)=>[x,y+.085*x,z]});
  m.loft([[30,37,22,39,-6],[32,43,26,39,-6],[35,42,25,39,-6]],{color:'#663075',edge:1,n:32,
   deform:(x,y,z)=>[x,y+.085*x-5*(x/44)**2,z]});
  m.loft([[79,6,6,-2],[82,6,6,-2],[84,3,3,-2]],{color:gold,n:12,edge:.6});
 }else if(id==='luna'){
  longHair(m,p);
  for(const s of [-1,1]){
   const x=s*36;
   jewel(m,x,27,34,9,9,2,gold);jewel(m,x-2*s,30,36,7,7,1,p.hair);
   jewel(m,x+5*s,15,32,3,5,1,cream);
  }
 }else if(id==='iris'){
  m.loft([[29,54,48,-3],[44,54,48,-3],[53,51,45,-3],[61,56,50,-3],[71,57,51,-3],[83,48,44,-3],[90,32,28,-3],[92,7,7,-3]],{
   ...hat,n:64,ink:'#74382b',deform:(x,y,z,a,i)=>{
    const r=i<3?1:1+.055*Math.cos(a*10);
    return [x*r,y+(i<3?0:2*Math.sin(6*a))+x*.06,z*r];
   }});
  for(const s of [-1,1])jewel(m,48*s,-14,7,3.4,4,2,gold);
 }else if(id==='oren'){
  m.loft([[23,54,48,-3],[26,56,50,-3],[42,56,49,-3],[46,54,48,-3],[47,52,46,-3],[64,46,41,-3],[77,32,29,-4],[84,15,14,-5],[87,5,5,-5]],hat);
  m.loft([[84,5,5,-5],[89,10,10,-5],[96,9,9,-5],[100,4,4,-5]],{color:gold,n:14,edge:.65});
 }
}
export function layers(m,p){
 const {id}=p;
 if(id==='mira'||id==='luna'){
  const luna=id==='luna',hem=luna?57:67;
  m.loft([[hem,34,21],[hem+3,35,22],[hem+11,33,21],[88,29,18.8],[99,24,16]],{
   tile:luna?'hat':'jacket',n:36,edge:.75,ink,ez:.7,
   deform:(x,y,z,a)=>[x,y+1.4*Math.cos(8*a),z],
   uv:(x,y,z,a,i,u)=>[u,luna?(99-y)/(99-hem):.78+.14*(99-y)/(99-hem)]});
  if(luna){
   m.loft([[142,33,20,0],[147,34,21],[161,29,17],[171,20,14],[174,13,12]],{
    color:'#623987',n:28,edge:.9,deform:(x,y,z,a,i)=>[x,y+(i<2?7*Math.cos(a):0),z]});
   jewel(m,0,155,21,7,8,2,gold);jewel(m,0,155,23,4,5,1,'#27aa95');
  }else{
   jewel(m,0,106,-19,6,5,3,p.coat);
   for(const s of [-1,1])jewel(m,s*10,107,-18,9,6,2,p.coat,s*.36);
  }
 }else if(id==='rowan'){
  m.loft([[72,28,18.3],[75,31,19],[87,33,19.6],[92,31,18.7]],{color:'#7b3827',edge:.9,n:24,ex:.79});
  m.loft([[77,3,3,20,23],[108,3,3,19,25],[115,2,2,19,26]],{color:'#dd8545',edge:.6,n:10});
  m.loft([[106,10,4,19,26],[115,11,4,19,26],[117,8,3,19,26]],{color:'#49606c',edge:.8,n:12,ex:.42,ez:.45});
  jewel(m,23,93,19,5,2.5,1,gold);
 }else if(id==='finn'){
  m.loft([[138,14,8,-17],[149,25,12,-14],[162,30,14,-11],[169,23,11,-9]],{color:'#652c79',edge:.9,n:24});
 }else if(id==='iris'){
  m.loft([[161,18,15],[164,21,16],[170,18,14],[176,13,12]],{color:p.trim,n:24,edge:.65});
  jewel(m,0,161,16,5,5,3,'#a72c2c');
  for(const s of [-1,1])jewel(m,s*6,154,18,9,4,1.5,p.trim,-s*.96);
 }else if(id==='oren'){
  m.loft([[133,23,9,-16],[161,32,13,-11],[171,24,14,-9]],{color:p.trim,n:22,edge:1});
  for(const s of [-1,1]){
   m.loft([[90,8,4,14,s*20],[93,9,5,14,s*20],[106,8,4,14,s*20]],{color:'#b98243',edge:.7,ex:.5,ez:.5,n:12});
   jewel(m,s*20,103,19,8,3,1,'#ffd074');jewel(m,s*20,102,20,1.6,1.6,1,ink);
  }
 }
}

