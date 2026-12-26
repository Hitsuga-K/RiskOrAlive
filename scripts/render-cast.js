import * as T from 'three';
import {createCastFactory,castProfiles} from '../game/characters.js';
import {cuts,dyes,outfits} from '../game/appearance.js';
async function render(){
 const [name,...angles]=location.search.slice(1).split('-'), all=name==='gallery',catalog=all&&angles[0]==='catalog',keys=catalog?outfits.map(()=>'player'):all?Object.keys(castProfiles):angles.map(()=>name);
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(innerWidth,innerHeight);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.05;
 document.body.appendChild(renderer.domElement);
 const scene=new T.Scene(),sky=new T.HemisphereLight(0xfff7df,0x8eab9b,2.1),sun=new T.DirectionalLight(0xffe8cb,2.1);sun.position.set(-16,25,11);scene.add(sky,sun);
 const h=all?3.75:3.10,w=h*innerWidth/innerHeight,cam=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,100);
 cam.position.set(0,all?2.36:2.08,9);cam.lookAt(0,all?1.31:1.35,0);
 const tex=[],make=createCastFactory({textures:tex});
 const bg=document.createElement('canvas');bg.width=innerWidth;bg.height=innerHeight;const g=bg.getContext('2d');
 let grad=g.createLinearGradient(0,0,0,innerHeight);grad.addColorStop(0,'#e3f1ef');grad.addColorStop(.8,'#faf4e9');grad.addColorStop(1,'#e7dacc');g.fillStyle=grad;g.fillRect(0,0,innerWidth,innerHeight);
 for(let [i,k] of keys.entries()){
  const appearance=catalog?{cut:[0,1,2,3,1,3][i],dye:[0,3,1,5,2,6][i],outfit:i}:undefined;
  const a=make(scene,{id:k,appearance});a.group.position.x=w*((i+.5)/keys.length-.5);
  const ang=catalog?'front':angles[all?0:i];a.group.rotation.y=({front:0,three:.665,side:Math.PI/2,back:Math.PI,walk:-.78,high:.48})[ang]??Number(ang)*Math.PI/180;
  if(ang==='walk'){a.legs[0].rotation.x=.45;a.legs[1].rotation.x=-.45;a.arms[0].rotation.x=-.28;a.arms[1].rotation.x=.28;}
  if(ang==='high'){cam.position.set(0,7.1,9);cam.lookAt(0,1.35,0)}
  g.save();g.translate(innerWidth*(i+.5)/keys.length,innerHeight*(all?.847:.934));g.scale(1,.17);
  let r=all?130:211,shade=g.createRadialGradient(0,0,5,0,0,r);shade.addColorStop(0,'#49362ba8');shade.addColorStop(1,'#63402c00');g.fillStyle=shade;g.fillRect(-r,-r,r*2,r*2);g.restore();
  if(all){g.fillStyle='#283b44';g.textAlign='center';g.font='600 25px sans-serif';g.fillText(catalog?outfits[i][0]:castProfiles[k].label.split(' · ')[0],innerWidth*(i+.5)/keys.length,innerHeight-57);g.fillStyle='#6b5149';g.font='18px sans-serif';g.fillText(catalog?cuts[appearance.cut]+' · '+dyes[appearance.dye][0]:castProfiles[k].label.split(' · ')[1]||'Главный герой',innerWidth*(i+.5)/keys.length,innerHeight-30);}
 }
 const backdrop=new T.CanvasTexture(bg);backdrop.colorSpace=T.SRGBColorSpace;scene.background=backdrop;
 await Promise.all(tex.map(t=>t.userData.ready));
 renderer.render(scene,cam);window.stats={draws:renderer.info.render.calls,tris:renderer.info.render.triangles};window.ready=true;
}
render();

