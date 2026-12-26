import {toQR} from 'toqr';
import {deflateSync} from 'node:zlib';
import {mkdir,writeFile} from 'node:fs/promises';
const uri=process.argv[2];if(!/^exp:\/\/[0-9.]+:[0-9]+$/.test(uri||''))throw Error('Use exp://<LAN-IP>:<port>');
const matrix=toQR(uri,0),n=Math.sqrt(matrix.length);if(!Number.isInteger(n))throw Error('QR matrix invalid');
const scale=14,pad=4,width=(n+2*pad)*scale;
function crc(buf){let c=0xffffffff;for(const byte of buf){c^=byte;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0}
function chunk(type,data){const header=Buffer.alloc(8);header.writeUInt32BE(data.length);header.write(type,4);const checksum=Buffer.alloc(4);checksum.writeUInt32BE(crc(Buffer.concat([Buffer.from(type),data])));return Buffer.concat([header,data,checksum])}
const raster=Buffer.alloc((width+1)*width,255);
for(let y=0;y<width;y++){raster[y*(width+1)]=0;for(let x=0;x<width;x++){const col=Math.floor(x/scale)-pad,row=Math.floor(y/scale)-pad;if(row>=0&&row<n&&col>=0&&col<n&&matrix[row*n+col])raster[y*(width+1)+1+x]=0}}
const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(width,4);ihdr[8]=8;ihdr[9]=0;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raster)),chunk('IEND',Buffer.alloc(0))]);
await mkdir('.qa',{recursive:true});await writeFile('.qa/RiskOrAlive_ExpoGo_QR.png',png);console.log(uri+' · '+width+'x'+width+' QR');

