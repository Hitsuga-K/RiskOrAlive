// Original cloth designs. Atlas origin at left seam, front at 128 and back at 384.
const milk='#fff2ce',gold='#ffd366',ink='#291b2e',teal='#237662',rust='#c74133';

function emblem(a,id){
 const {fill,line,box,dot,place,both}=a;
 if(id==='mira'){
  for(let i=0;i<8;i++)place(0,0,1,()=>fill('M0 0 Q-36 -39 0 -49 Q36 -39 0 0',milk),i*Math.PI/4);
  dot(0,0,24,rust);dot(0,0,18,gold);dot(-6,-5,4,milk);
 }else if(id==='rowan'){
  fill('M-42 -34H5L17 -19L47 -45V-21L-20 46L-40 24L-7 -8L-26 -21L-36 -10L-50 -23Z',milk);
  fill('M-22 -13L35 44L47 33L-10 -25Z',gold);
  line('M-40 27L-24 43M21 -11L34 2',ink,4);
 }else if(id==='finn'){
  for(let i=-1;i<=1;i++)place(i*22,i===0?-8:1,1,()=>{
   box(-23,-34,46,68,ink);box(-20,-31,40,62,milk);
   fill('M0 -21L14 0L0 21L-14 0Z',i===0?rust:ink);
   dot(-14,-24,2.4,rust);dot(14,24,2.4,rust);
  },i*.44);
 }else if(id==='luna'){
  fill('M11 -45A45 45 0 1 0 44 14A35 35 0 1 1 11 -45',gold);
  fill('M22 -40L26 -24L42 -19L26 -14L22 1L17 -14L3 -19L17 -24Z',milk);
  dot(46,-42,4,gold);dot(-19,22,4,milk);
 }else if(id==='iris'){
  fill('M-37 22Q-42 12 -46 7C-65 -37 36 -55 46 -20Q60 -8 42 17Q21 39 -37 22',ink);
  fill('M-34 18C-71 -26 26 -49 43 -19Q60 8 30 18Q6 29 -34 18','#ec8537');
  for(let i=-1;i<2;i++)place(i*21,-20-i*4,1,()=>fill('M-9 3Q-7 -13 7 11Q12 25 0 16Z',milk));
  line('M-24 12Q8 21 32 9',rust,3);
 }else{
  fill('M-55 1Q-25 -45 24 -14L49 -31L46 0L49 31L24 15Q-22 46 -55 1Z',milk);
  dot(-32,-5,5,ink);line('M-23 -20Q-11 0 -23 20M-7 -20L2 1L-6 21M8 -19L17 0L9 16',teal,4);
 }
}

export function paintWardrobe(a,p){
 const {id,coat,trim,accent}=p;
 const {tile,box,dot,fill,line,place,both,stitch}=a;
 const logo=(x,y,s)=>place(x,y,s,()=>emblem(a,id));
 tile('jacket',coat,()=>{
  for(const x of [128,384]){
   both(x,()=>{
    fill('M30 0H128V256H86L103 237L77 225L89 187L73 172L104 148L92 100L105 78L79 65Z','#28183332');
    line('M37 0L94 78L115 90M96 99L99 229','#20122665',3);
    stitch('M48 5L99 74L119 83','#ffffff79');
   });
  }
  if(id==='mira'){
   for(let i=0;i<512;i+=30){box(i,0,13,256,'#fff4c34d');box(0,i,512,13,'#fff4c34d')}
   fill('M68 256L81 73L89 26L102 24L95 73H161L154 23L167 24L177 83L194 256Z',milk);
   line('M83 253L90 82H167L181 253',rust,3);
   for(const x of [96,160]){dot(x,91,7,ink);dot(x,91,4,gold)}
   fill('M128 161Q85 162 95 131Q126 134 128 161M128 161Q129 122 163 123Q168 148 128 161',teal);
   line('M128 176V149',teal,5);box(85,183,87,16,teal);
   line('M315 7L446 191M453 7L320 191M250 183H512',milk,17);logo(384,99,.35);
  }else if(id==='rowan'||id==='iris'){
   const apron=id==='iris'?'#215053':'#8c4326',leather=id==='iris'?rust:'#532737';
   if(id==='iris')for(let i=0;i<4;i++){dot(96,57+i*25,5,ink);dot(161,57+i*25,5,ink)}
   both(128,()=>{
    line('M54 9L40 80',leather,19);
    stitch('M54 9L40 80',milk);
   });
   fill('M28 257L60 148L74 65H182L198 152L227 257Z',apron);
   line('M43 248L65 148L80 72H176L191 153L212 249',leather,6);
   stitch('M48 248L70 148L83 79H173L187 153L206 249',milk);
   for(const x of [86,170]){dot(x,84,8,ink);dot(x,84,5,gold)}
   logo(128,120,.57);
   line('M320 2L447 168L382 209L319 166L448 2',leather,21);
   stitch('M320 2L447 168L382 209L319 166L448 2',milk);
   box(0,161,512,23,leather);box(103,157,49,31,gold);box(110,163,35,18,ink);
   box(84,193,89,48,leather);stitch('M89 198V232H168V198',milk);
   logo(384,93,.43);
  }else if(id==='finn'){
   for(const x of [128,384])both(x,()=>{
    fill('M44 0H128V242H93L80 79Z',trim);
    line('M97 160L55 206M104 180L62 226',milk,10);
    line('M58 179L30 212',ink,12);
   });
   fill('M73 0H180L128 78Z',milk);
   box(120,72,16,168,ink);for(let y=93;y<232;y+=35)dot(128,y,4,gold);
   logo(165,112,.38);
   dot(384,124,70,ink);dot(384,124,63,trim);logo(384,119,1.05);
   for(const x of [66,183,324,440])dot(x,56,5,milk);
  }else if(id==='luna'){
   for(const x of [128,384]){
    both(x,()=>{
     fill('M4 23L78 3L113 240L82 249L42 106Z','#8a59bd');
     line('M4 23L44 106L82 249',gold,4);
     for(let j=0;j<4;j++)place(62+j*8,72+j*27,.22,()=>emblem(a,id));
    });
    logo(x,117,x===128?.42:.86);
   }
   box(0,162,512,30,'#207673');box(0,167,512,5,gold);box(0,182,512,3,gold);
   fill('M104 176L128 156L152 176L128 199Z',gold);dot(128,177,10,'#4e224d');
  }else{
   for(let i=0;i<256;i+=28)box(0,i,512,9,'#598388');
   for(const x of [128,384])both(x,()=>{
    fill('M30 0H128V256H54L34 161L45 88Z',trim);
    line('M41 3L57 89L46 163L66 252',ink,5);
    line('M60 66L73 208',milk,10);
   });
   box(50,121,154,135,'#235055');box(50,121,154,9,ink);
   for(const x of [80,177]){box(x-10,32,20,110,'#754232');box(x-10,109,20,22,gold);dot(x,120,5,ink)}
   logo(128,173,.61);logo(384,121,.73);
   line('M331 164Q347 149 363 164T395 164T427 164T459 164',milk,5);
  }
  box(0,237,512,19,'#00000038');line('M0 238H512','#24183599',4);
  stitch('M0 244H512','#fff5d88f',2);
 });
 tile('sleeve',id==='finn'?trim:coat,()=>{
  if(id==='mira')for(let i=0;i<256;i+=30){box(i,0,13,256,'#fff4c34d');box(0,i,256,13,'#fff4c34d')}
  if(id==='oren')for(let i=0;i<256;i+=30)box(0,i,256,14,'#ebe5bb');
  if(id==='luna')for(let i=0;i<256;i+=48)fill('M'+i+' 110l24 45l24 -45l-24 16Z',trim);
  if(id==='iris')for(let i=0;i<256;i+=28)box(i,0,5,256,'#93592533');
  if(id==='rowan')box(0,135,256,101,'#462632');
  for(const x of [64,192]){
   dot(x,72,30,ink);dot(x,72,26,coat);logo(x,72,.4);
  }
  for(const y of [159,196,219])box(0,y,256,7,trim);
  box(0,229,256,27,id==='finn'?coat:accent);stitch('M0 241H256',milk,3);
  line('M0 130H256M0 253H256','#27193577',5);
 });
 tile('hat',id==='mira'?'#f8bb55':id==='finn'?'#382449':id==='iris'?'#fff5d9':id==='oren'?'#127675':coat,()=>{
  if(id==='mira'){
   for(let y=0;y<192;y+=13){line('M0 '+y+'h288','#9d3e1a55',2);stitch('M0 '+(y+6)+'h288','#ffe7a6',3)}
   box(0,118,288,59,rust);box(0,129,288,8,milk);
  }else if(id==='finn'){
   fill('M23 189L45 0H100L125 189Z','#662779');
   for(const x of [33,111,170,244])stitch('M'+x+' 0V192',milk,1);
   place(72,104,.30,()=>emblem(a,id),0,.68);box(0,169,288,23,gold);
  }else if(id==='iris'){
   for(let i=0;i<288;i+=24)fill('M'+i+' 0l6 129l6 -41Z','#dfb18891');
   box(0,139,288,44,rust);box(0,150,288,6,milk);place(72,102,.29,()=>emblem(a,id),0,.61);
  }else if(id==='oren'){
   for(let x=0;x<288;x+=6){box(x,0,1.5,192,'#12344188');box(x+2,0,1,192,'#ace4ca66')}
   box(0,118,288,5,ink);box(0,180,288,10,milk);
   box(58,121,28,55,'#1b374b');place(72,149,.23,()=>emblem(a,id),0,.53);
  }else if(id==='luna'||id==='rowan'){
   for(let x=0;x<288;x+=12)box(x,0,4,192,'#230f2e66');
   box(0,144,288,21,accent);
  }
 });
}

