import {readFile,writeFile} from 'node:fs/promises';
const keys=['fox','otter','stag','owl','fish','tortoise'];
const images={};
for(const key of keys){
  const bytes=await readFile(new URL('../assets/card-art/'+key+'.webp',import.meta.url));
  if(bytes.subarray(0,4).toString()!=='RIFF'||bytes.subarray(8,12).toString()!=='WEBP')throw Error('Missing/invalid WebP: '+key);
  images[key]='data:image/webp;base64,'+bytes.toString('base64');
}
const target=new URL('../game/card-images.js',import.meta.url);
const content='// Generated from optimized original card artwork. Use npm run build:cards.\nexport const CARD_IMAGES=Object.freeze('+JSON.stringify(images)+');\n';
let prev='';try{prev=await readFile(target,'utf8')}catch{}
if(prev!==content)await writeFile(target,content,'utf8');
console.log('Card art embedded:',keys.length,'portraits');
