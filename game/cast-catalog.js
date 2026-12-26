import {outfits} from './appearance.js';

// The garment icons and the front/back prints share the same vector paths.
export const motifs=[
 'M-42 -37L0 -17L42 -37L34 -4L43 7L0 43L-43 7L-34 -4ZM-27 -7L-9 9L-6 0ZM27 -7L9 9L6 0Z',
 'M-12 -36H12L20 20H-20ZM-34 -21L-16 -30V-19ZM34 -21L16 -30V-19ZM-42 25Q-25 14 -7 25T27 25L42 21V32Q25 46 7 35T-28 35L-42 39Z',
 'M-48 29L-19 -24L-10 -12L5 -40L48 29ZM-10 -1L-3 -5L5 0L14 -7L5 -26ZM-31 10L-19 2L-14 8L-19 -9Z',
 'M-4 -47L6 -10L40 0L6 10L-4 47L-14 10L-48 0L-14 -10ZM30 -44L33 -34L43 -31L33 -28L30 -18L27 -28L17 -31L27 -34Z',
 'M-42 -25L-33 -35H-12L-4 -27V25L-12 35H-34L-42 25ZM-29 -20V20H-18V-20ZM6 -25L14 -35H35L43 -25V-7L37 0L43 7V25L35 35H14L6 25V7L12 0L6 -7ZM19 -20V-7H30V-20ZM19 7V20H30V7Z',
 'M0 0Q-33 -38 -6 -46L0 -38L6 -46Q33 -38 0 0Q27 -39 44 -21L38 -13L47 -11Q46 13 0 0Q46 12 32 34L22 30L23 41Q-3 47 0 0Q4 47 -22 41L-22 30L-32 34Q-46 13 0 0Q-46 13 -47 -11L-38 -13L-44 -21Q-27 -39 0 0Z'
];
export function catalog(a,i){
 const [,base,trim,accent]=outfits[i];
 const {tile,fill,box,line,both,stitch,place,dot}=a;
 const logo=(x,y,k)=>place(x,y,k,()=>fill(motifs[i],accent));
 const checks=(w,y)=>{for(let j=0;j<w;j+=24){box(j,y,12,12,accent);box(j+12,y+12,12,12,accent)}};
 tile('jacket',base,()=>{
  for(const x of [128,384])place(x,0,1,()=>{
   if(i===1)for(let y=53;y<237;y+=32)box(-128,y,256,13,trim);
   if(i===2||i===4)fill('M-128 0H128V97L0 43L-128 97Z',trim);
   if(i===3)for(let n=0;n<29;n++)dot((n*53%208)-104,34+n*61%180,n%3+1,trim);
   if(i===5)both(0,()=>fill('M-2 0H128V249H68L21 87Z',trim));
   both(0,()=>{
    fill('M64 0H128V256H101L86 211L104 178L93 121L84 62Z','#1c0d3133');
    line('M31 0L89 70L116 84',trim,7);
    stitch('M30 7L87 77L111 91','#ffffff82');
   });
   fill('M-52 0H52Q0 65 -52 0Z',trim);
   if(i===1||i===2){dot(0,115,60,base);line('M-46 156H46',accent,3)}
   logo(0,113,x===128?1.03:1.34);
   if(i===5){logo(-73,78,.35);logo(58,182,.4)}
   if(i===2)line('M-67 219L-45 180H45L67 219',trim,6);
  });
  if(i===4)checks(512,193);
  box(0,230,512,26,trim);box(0,235,512,4,accent);
  stitch('M0 247H512','#fff9');
 });
 tile('sleeve',trim,()=>{
  if(i===1)for(let y=30;y<230;y+=30)box(0,y,256,18,base);
  if(i===2||i===3)fill('M0 95L64 131L128 95L192 131L256 95V235H0Z',base);
  if(i===4){checks(256,130);checks(256,154)}
  if(i===5)for(let x=0;x<270;x+=48)logo(x,145+x%64,.38);
  for(const x of [64,192]){dot(x,70,30,base);logo(x,70,.47)}
  box(0,217,256,39,base);box(0,224,256,8,accent);box(0,240,256,7,trim);
 });
}

