import * as THREE from 'three';

// Model coordinates are 130 design units per local rig unit, Y up, face +Z.
// Atlas rectangles use top-left coordinates in the same space as the painter.
export const K=1/130;
export const tiles={
 face:[0,0,320,320],hair:[320,0,448,320],
 jacket:[0,320,512,256],sleeve:[512,320,256,256],
 leg:[0,576,256,192],shoe:[256,576,192,192],hat:[448,576,288,192]
};
const tau=Math.PI*2;
const tint=new THREE.Color();
const clamp=x=>Math.min(1,Math.max(0,x));
const power=(x,e)=>Math.sign(x)*Math.abs(x)**e;

// Bake all islands of one rigid part together. Indexed strips keep the model
// small. The thin reverse-wound shells share its draw call and atlas.
export class Part {
 constructor(){this.pos=[];this.uv=[];this.rgb=[];this.idx=[];}
 point(x,y,z,color,light=1,tile=null,u=.5,v=.5){
  const i=this.pos.length/3;
  this.pos.push(x*K,y*K,z*K);
  tint.set(color).multiplyScalar(light);
  this.rgb.push(tint.r,tint.g,tint.b);
  if(tile){
   const [px,py,w,h]=tiles[tile];
   this.uv.push((px+3+clamp(u)*(w-6))/768,1-(py+3+clamp(v)*(h-6))/768);
  }else this.uv.push(754/768,22/768);
  return i;
 }
 strip(start,width,rows,flip=false){
  for(let i=0;i<rows-1;i++)for(let j=0;j<width-1;j++){
   const a=start+i*width+j,b=a+width;
   if(flip)this.idx.push(a,b,a+1,b,b+1,a+1);
   else this.idx.push(a,a+1,b,b,a+1,b+1);
  }
 }
 // Cross sections from bottom to top: [y, half-width, depth, z, x,
 // brightness, rear depth]. Optional deformation and UV callbacks run once.
 loft(rows,{color='#ffffff',n=20,ex=1,ez=.85,tile,ink='#2e2026',edge=0,
            deform,uv,angle=-Math.PI/2,cap=true,mirror=false}={}){
  const low=rows[0][0],high=rows.at(-1)[0];
  for(const hull of edge?[false,true]:[false]){
   const start=this.pos.length/3;
   for(let i=0;i<rows.length;i++){
    const [y,rx,rz,cz=0,cx=0,k=1,rear=rz]=rows[i];
    for(let j=0;j<=n;j++){
     const a=angle+j/n*tau,s=Math.sin(a),c=Math.cos(a);
     let x=cx+power(s,ex)*rx,z=cz+power(c,ez)*(c>0?rz:rear),h=y;
     if(deform)[x,h,z]=deform(x,h,z,a,i);
     if(hull){
      const offset=i===0?-1:i===rows.length-1?1:0;
      this.point(x+edge*s,h+edge*offset,z+edge*c,ink);
     }else{
      const [u,v]=uv?uv(x,h,z,a,i,j/n):[mirror?1-j/n:j/n,(high-y)/(high-low)];
      this.point(x,h,z,color,k*(.94+.06*Math.max(0,c)),tile,u,v);
     }
    }
   }
   this.strip(start,n+1,rows.length,hull);
   if(cap)for(const top of [0,1]){
    const i=top?rows.length-1:0,[y,,,z=0,x=0,k=1]=rows[i],first=start+i*(n+1);
    // Average the actual transformed ring, including tilted medallions.
    const mid=[0,0,0];
    for(let j=0;j<n;j++)for(let axis=0;axis<3;axis++)
     mid[axis]+=this.pos[(first+j)*3+axis]/(n*K);
    const center=this.point(...mid,hull?ink:color,.9*k,hull?null:tile,.05,top?.01:.99);
    for(let j=0;j<n;j++){
     const a=first+j;
     if(Boolean(top)!==hull)this.idx.push(center,a,a+1);
     else this.idx.push(center,a+1,a);
    }
   }
  }
 }
 // Tapered ridged locks, leaves and garment flaps. A row is the left edge,
 // the central ridge and the right edge, bottom first, as seen from outside.
 fold(rows,colors){
  const start=this.pos.length/3;
  for(const [i,row] of rows.entries())for(const [j,p] of row.entries()){
   this.point(...p,colors[j],i===0?.8:1);
  }
  this.strip(start,3,rows.length);
  for(let i=0;i<rows.length-1;i++){
   const a=start+i*3;this.idx.push(a,a+3,a+2,a+2,a+3,a+5);
  }
 }
 mesh(group,material,registry,key){
  const geometry=new THREE.BufferGeometry();
  for(const [k,v,n] of [['position',this.pos,3],['uv',this.uv,2],['color',this.rgb,3]])
   geometry.setAttribute(k,new THREE.Float32BufferAttribute(v,n));
  geometry.setIndex(this.idx);
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  registry.set('cast-'+key+'-'+registry.size,geometry);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=key;group.add(mesh);
 }
}

