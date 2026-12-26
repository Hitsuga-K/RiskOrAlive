// Save only bounded, editable strokes. No user code, binary images or URLs.
export const cuts=['Искра','Каскад','Каре','Пучок'];
export const dyes=[
 ['Мандарин','#ff9018','#d45213','#8c3617','#ffc451'],
 ['Каштан','#95442f','#68272b','#421e29','#db8556'],
 ['Графит','#343046','#221a30','#140f20','#6b6185'],
 ['Пшеница','#f4cc72','#ca843c','#875226','#ffecac'],
 ['Роза','#dc5075','#a02b5b','#651643','#ff96a0'],
 ['Ирис','#8451b7','#582988','#2f1749','#c792ef'],
 ['Лагуна','#158578','#0c5859','#043644','#66d3ad'],
 ['Серебро','#e4e0de','#a197aa','#605b77','#fffaff']
];
export const outfits=[
 ['Лисий след','#f6f4ed','#191824','#f35b29','#252432','#252130'],
 ['Маяк','#183c5b','#fdf4d9','#ff7250','#29354c','#bd422d'],
 ['Горный клуб','#176357','#10353b','#ffce50','#56423b','#be7644'],
 ['Звездопад','#362858','#9163bf','#ffd16c','#271e42','#8156a0'],
 ['Ралли 08','#c1303f','#24283c','#fff1cd','#28263a','#c33646'],
 ['Сакура','#f2a2a8','#772b54','#ffefca','#552945','#952959']
];
export const inks=['#21192b','#fff7e4','#8c3617','#ec4838','#ffa128','#ffda61','#28a77e','#2677ce','#9253cd','#ea7098'];
export const MAX_POINTS=12000, MAX_STROKES=200;
function pick(v,choices){return Number.isInteger(v)&&v>=0&&v<choices.length?v:0}
function layer(raw){
 const strokes=[];let remaining=MAX_POINTS;
 if(Array.isArray(raw?.strokes))for(const s of raw.strokes.slice(0,MAX_STROKES)){
  if(!Array.isArray(s?.xy)||s.xy.length<2||s.xy.length%2||s.xy.length>remaining*2)continue;
  if(!s.xy.every(v=>Number.isInteger(v)&&v>=0&&v<=255))continue;
  remaining-=s.xy.length/2;
  strokes.push({ink:s.ink===-1?-1:pick(s.ink,inks),size:Math.max(2,Math.min(40,Number.isInteger(s.size)?s.size:6)),xy:[...s.xy]});
 }
 return {blank:raw?.blank===true,strokes};
}
export function normalizeAppearance(raw){
 return {cut:pick(raw?.cut,cuts),dye:pick(raw?.dye,dyes),outfit:pick(raw?.outfit,outfits),
  face:layer(raw?.face),fringe:layer(raw?.fringe)};
}
export function dress(profile,appearance){
 const look=normalizeAppearance(appearance);
 const [,hair,hairShade,hairInk,glint]=dyes[look.dye];
 const [,coat,,accent,pants,shoe]=outfits[look.outfit];
 return {...profile,look,hair,hairShade,hairInk,glint,coat:look.outfit?coat:undefined,accent,pants,shoe};
}
export function drawLayer(canvas,layer,base){
 const ctx=canvas.getContext('2d');ctx.clearRect(0,0,256,256);
 if(base&&!layer.blank)ctx.drawImage(base,0,0,256,256);
 ctx.lineCap='round';ctx.lineJoin='round';
 for(const {xy,size,ink} of layer.strokes){
  ctx.globalCompositeOperation=ink===-1?'destination-out':'source-over';
  ctx.strokeStyle=inks[ink]||inks[0];ctx.lineWidth=size;
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);ctx.lineTo(xy[0]+.02,xy[1]);
  for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);
  ctx.stroke();
 }
 ctx.globalCompositeOperation='source-over';
}

