import {catalog} from './cast-catalog.js';
import {drawLayer} from './appearance.js';
import {paintWardrobe} from './cast-wardrobe.js';
import * as THREE from 'three';
import {faceTextures} from './character-face-textures.js';
import {tiles} from './cast-geometry.js';

// The dye, embroidery and seam layers are rasterized ONCE per resident.
// All strokes use texture coordinates, including the hand-drawn facial marks.
const black='#181820',ivory='#fff9e9',fire='#ef4e21',orange='#ff972d';
function painter(g){
 const fill=(d,c)=>{g.fillStyle=c;g.fill(new Path2D(d))};
 const line=(d,c,w=2)=>{g.strokeStyle=c;g.lineWidth=w;g.stroke(new Path2D(d))};
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const dot=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()};
 const place=(x,y,s,fn,angle=0,sy=s)=>{g.save();g.translate(x,y);g.rotate(angle);g.scale(s,sy);fn();g.restore()};
 const both=(x,fn)=>{for(const s of [-1,1])place(x,0,s,fn,0,1)};
 const stitch=(d,c,w=1.5)=>{g.setLineDash([4,3]);line(d,c,w);g.setLineDash([])};
 const tile=(key,base,fn)=>{
  const [x,y,w,h]=tiles[key];g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();
  box(0,0,w,h,base);fn(w,h);g.restore();
 };
 return {fill,line,box,dot,place,both,stitch,tile,g};
}
function portrait(a,p){
 const {tile,box,dot,fill,line,g}=a;
 tile('face',p.skin,()=>{
  // The head is mapped using local X and Y, not the polar angle.
  // 320 x 320 covers x=-50..50 and y=+50..-50.
  fill('M0 0H320V320H0Z',p.skin);
  fill('M0 157Q18 255 90 296L157 317L227 296Q303 249 320 157V320H0Z',p.undertone);
  for(const x of [70,250]){
   const blush=g.createRadialGradient(x,211,0,x,211,47);
   blush.addColorStop(0,'#ff815344');blush.addColorStop(1,'#fc5b3500');
   box(x-48,163,96,96,blush);
   dot(x-10,206,2.4,'#fff6d998');dot(x-4,207,1.3,'#fff6d998');
  }
  fill('M147 228L163 203L170 232L160 237Z','#af433425');
  line('M151 273Q161 276 169 273','#b4503e48',3);
 });
 tile('hair',p.hair,(w,h)=>{
  // Face-forward section is centered at x=224. The hem follows the modeled bangs.
  fill('M0 0H448V320H0Z',p.hair);
  fill('M0 154L51 215L45 179L91 248L101 192L134 241L143 168L164 249L174 207L180 303L281 304L293 205L307 244L300 165L335 208L350 177L387 219L394 155L423 197L448 154V320H0Z',p.hairShade);
  fill('M0 235L17 257L35 205L37 264L72 237L65 271L100 247L133 296L180 242L224 283L313 257L344 293L403 230L401 281L448 235V320H0Z','#45152d35');
  for(const [x,y,dx] of [[15,124,3],[63,111,-8],[90,147,-5],[125,104,10],[160,125,6],[193,109,3],[214,92,-4],[244,94,-8],[267,117,6],[311,98,1],[363,133,4],[408,112,-6]]){
   fill('M'+x+' '+y+'l'+dx+' 28l7 -8l-1 10l5 -15Z',p.glint);
  }
  fill('M171 126Q209 73 284 106Q211 59 171 126Z','#fff7a526');
  
  
  box(0,313,448,7,p.hairInk);
  line('M21 179L43 288L54 252M85 210L122 293M320 190L342 276L373 235M387 168L403 266',p.hairInk+'78',2.4);
 });
}
// Custom two-tone fox / falling star patch. Shared by the chest and back in
// different sizes. No remote font, brand or reference garment print.
function fox(a){
 const {fill,line,both,dot}=a;
 fill('M-54 -49L-11 -28L0 -33L11 -28L54 -49L43 -5L55 7L28 21L0 53L-28 21L-55 7L-43 -5Z',black);
 both(0,()=>{
  fill('M11 -18L45 -39L35 -11L26 -16L33 -24Z',fire);
  fill('M4 23L13 2L38 -7L28 6L46 4L15 25L0 42Z',ivory);
  fill('M9 10L32 -2L20 10Z',black);
  fill('M4 20L17 6L9 19L16 18L0 37Z',orange);
  line('M21 28L44 14',black,2.5);
 });
 fill('M-7 32H7L0 39Z',black);
 fill('M-3 -21L12 -21L0 -6L8 -8L-6 13L-3 -1L-14 3Z',ivory);
}
function street(a){
 const {tile,fill,line,box,dot,place,both,stitch}=a;
 tile('jacket','#f5f4ed',()=>{
  for(const x of [128,384]){
   both(x,()=>{
    fill('M41 0H128V256H105L88 221L82 248L69 236L78 191L74 168L88 140L83 116L91 131L83 67Z','#d4d7db');
    fill('M28 0H128V255H98L93 196L104 166L96 138L105 83L77 54L81 79Z',black);
    line('M47 0L91 62L113 76','#35303b',3);
    stitch('M44 9L86 67L111 80','#9ea0aa');
    fill('M97 176L68 185L90 174L86 148Z','#b7bac2');
    fill('M87 204L63 215L78 204L61 205Z','#bec2c9');
   });
   place(x,0,1,()=>fill('M-52 -3H52Q44 23 0 28Q-44 23 -52 -3Z',black));
  }
  box(0,233,512,23,'#d7d9de');box(0,235,512,12,'#f1f0eb');
  line('M0 234H512M0 250H512','#898d98',2);stitch('M0 240H512','#9b9ba0');
  place(128,101,1.06,()=>fox(a));
  for(const x of [57,199])place(x,99,.9,()=>{
   fill('M0 -15L3 -3L11 0L3 3L0 15L-3 3L-11 0L-3 -3Z',black);
   line('M-6 20L6 18M-5 25L6 23',fire,2.5);
  });
  box(101,167,54,10,black);for(let i=0;i<5;i++)box(107+i*9,170,5,4,ivory);
  box(154,209,47,24,black);box(158,212,15,16,ivory);box(161,215,9,10,fire);
  line('M176 214H196M176 219H196M176 224H186',ivory,2);
  dot(384,113,60,fire);
  for(let i=0;i<4;i++)box(310,109+i*13,150,3+i,'#f5f4ed');
  fill('M302 146L361 83L377 102L397 76L469 146L403 131L378 165L348 135Z',black);
  fill('M333 122L361 90L350 112L364 105L354 122L387 102L400 85L417 115L400 103L410 120L367 129Z',ivory);
  place(384,164,.54,()=>fox(a));
  line('M331 196H366M402 196H437',black,3);stitch('M337 201H431',fire,2);
 });
 tile('sleeve',black,()=>{
  box(0,0,256,12,'#33313b');
  for(const x of [0,128,256]){
   place(x,0,1,()=>{
    fill('M-35 88L-59 33L-27 56L-23 27L-9 48L19 24L12 61L42 46L16 82L0 60Z',fire);
    fill('M-37 57L-17 73L-7 57L0 75L-30 83Z',orange);
    line('M-22 35L-16 51L-10 42M0 45L15 35L10 50',ivory,2.4);
   });
  }
  box(0,94,256,12,ivory);box(0,114,256,6,ivory);
  line('M0 133H256','#5c5861',3);
  for(const x of [0,66,132,198,264])place(x,0,1,()=>{
   fill('M-37 230L-38 178L-21 189L-16 148L8 183L23 138L30 173L40 169L36 230Z',ivory);
   fill('M-37 233L-33 186L-16 202L-14 160L10 193L22 151L30 190L38 180L34 233Z',fire);
   fill('M-30 239L-19 207L-10 220L0 195L8 206L20 184L24 230Z',orange);
   fill('M-17 225L-3 217L-2 225L16 204L10 229Z',black);
  });
  box(0,231,256,25,black);box(0,235,256,7,fire);stitch('M0 250H256','#8c8891');
 });
}


function tailoring(a,p){
 const {tile,box,line,fill,stitch,dot}=a;
 tile('leg',p.pants,()=>{
  box(187,0,66,192,'#0000001f');
  box(0,0,15,192,'#07081330');
  fill('M11 45L51 58L11 54L23 40L42 42L11 32M99 35L114 124L87 139L103 122L95 94Z','#00000039');
  fill('M0 151L53 170L22 153L77 164L19 140ZM115 159L83 167L129 165L163 148Z','#06051545');
  fill('M6 57L21 80L12 122L18 157L6 145ZM85 48L89 140L93 99Z','#ffffff10');
  line('M9 0L6 163M122 0L125 163M0 177H256M0 185H256','#0d0e18',4);
  stitch('M13 0L10 166M118 0L120 170M0 181H256','#fff5e73d',1.25);
  line('M150 18L159 64L191 72L224 64L233 18Z','#120e1d77',3);
  stitch('M156 23L163 60L191 67L220 60L228 23Z','#ffffff42',1.4);
  line('M14 15L50 9L40 31L11 45','#0f111c',3);dot(40,20,3,'#bb8754');
  if(p.id==='player'){box(13,49,21,6,fire);box(15,51,9,2,ivory)}
 });
 tile('shoe',p.shoe,()=>{
  box(0,0,192,33,'#171720');box(0,155,192,37,'#dcd5c9');
  box(0,157,192,7,'#15141c');box(0,168,192,16,ivory);
  fill('M-3 116Q46 81 99 116V153H-3Z',ivory);
  line('M0 114Q50 78 96 114M0 149H192','#181523',4);
  for(let i=0;i<3;i++){
   const y=45+i*18;
   line('M20 '+y+'l54 13M74 '+y+'l-54 13',ivory,6);
  }
  box(124,67,40,41,ivory);box(130,74,28,21,p.accent);line('M113 126H175',ivory,5);
 });
}
export function castMaterial(p,textures){
 let texture;
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=768;
  const g=canvas.getContext('2d',{alpha:false}),a=painter(g);
  a.box(0,0,768,768,'#fff');portrait(a,p);tailoring(a,p);
  if(p.look?.outfit)catalog(a,p.look.outfit);
  else if(p.id==='player')street(a);else paintWardrobe(a,p);
  a.box(738,726,30,42,'#fff'); // reserved white texel block for dyed solids
  texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=2;
  const image=new Image();
  texture.userData.ready=new Promise((resolve,reject)=>{
   image.onload=()=>{
    if(p.look){
     // Repaint only the two affected UV islands while dragging. This never
     // creates new geometries or a texture per brush sample.
     const base=document.createElement('canvas');base.width=768;base.height=320;
     base.getContext('2d').drawImage(canvas,0,0);
     const layer=document.createElement('canvas');layer.width=layer.height=256;
     texture.userData.paint=(look,key)=>{
      const face=key==='face';
      const box=face?[48,77,224,225]:[475,81,138,230];
      g.drawImage(base,...box,...box);
      drawLayer(layer,look[key],face?image:null);g.drawImage(layer,...box);
      texture.needsUpdate=true;
     };
     for(const key of ['face','fringe'])texture.userData.paint(p.look,key);
     if(!p.preview)delete texture.userData.paint;
    }else g.drawImage(image,48,77,224,225);
    texture.needsUpdate=true;resolve();
   };
   image.onerror=()=>reject(new Error('Face map failed: '+p.id));
  });
  image.src=faceTextures[p.id];
 }else{
  // CPU rig checks run without a DOM.
  texture=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);
 }
 textures.push(texture);
 const mat=new THREE.MeshLambertMaterial({map:texture,vertexColors:true,toneMapped:false});
 // Keep a flat pigment layer and let the island's sun, cloud cover and dusk
 // influence the second layer. This keeps painted details legible at night.
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight = diffuseColor.rgb * 0.67 + outgoingLight * 0.41;
   #include <opaque_fragment>
  `);
 };
 mat.customProgramCacheKey=()=> 'cast-ink-v1';
 return mat;
}

