/**
 * Wildwood Sigils: original collectible-card visual system.
 * Full-body character paintings live in the self-contained CARD_IMAGES module.
 * Gold trim and small sigils are unique authored vector ornaments, not copied frames.
 */
import { CARD_IMAGES } from './card-images.js';

const ART_KEYS = Object.freeze(['fox','otter','stag','owl','fish','tortoise']);
const PALETTE = Object.freeze({
  fox:['#4b2824','#df7956'], owl:['#31243c','#c1654f'],
  otter:['#143b47','#78c8cf'], fish:['#243a56','#a1b3f0'],
  stag:['#253c2b','#a1c77d'], tortoise:['#304332','#b9ac79'],
});
const EMBEDDED = Object.fromEntries(ART_KEYS.map(key=>{
  const image=CARD_IMAGES?.[key];
  return [key, typeof image==='string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(image)?image:null];
}));
export const sigilPaths = {
  ember: '<path d="M9 2c1 4-2 5-1 8 1 1 3-2 3-3 3 3 5 6 3 9-2 4-10 4-12-1-2-4 3-7 3-10 1 3 1 4 2 4 2-2 3-4 2-7Z"/>',
  tide: '<path d="M2 9c2-3 4-3 7 0s5 3 9 0M2 14c2-3 4-3 7 0s5 3 9 0" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"/>',
  grove: '<path d="M10 19V9c-2-5-6-6-8-5 0 5 4 8 8 7 1-5 4-9 8-8 0 5-3 8-8 10v6Z"/>',
  wild: '<path d="M10 1l8 9-8 9-8-9Zm0 5-4 4 4 4 4-4Z" fill-rule="evenodd"/>',
};
export function sigil(element, className = '') {
  return '<svg class="' + className + '" aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">' + (sigilPaths[element] || sigilPaths.wild) + '</svg>';
}
const safeId=(key,prefix)=>'roa-'+String(key)+'-'+String(prefix).replace(/[^a-zA-Z0-9_-]/g,'');

/**
 * A missing asset uses a neutral arcane plate rather than borrowing another hero.
 * Card artwork remains original raster art, embedded in the offline HTML.
 */
export function cardPortrait(key,prefix='card') {
  if(Object.hasOwn(EMBEDDED,key)&&EMBEDDED[key]) {
    return '<img class="roa-c-art" data-roa-art="'+key+'" src="'+EMBEDDED[key]+'" alt="" draggable="false" decoding="async" aria-hidden="true">';
  }
  const valid=ART_KEYS.includes(key)?key:'fox';
  const id=safeId(valid,prefix);
  const [base,accent]=PALETTE[valid];
  return '<svg class="roa-c-art roa-c-art-placeholder" aria-hidden="true" viewBox="0 0 120 186" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>'+
    '<radialGradient id="'+id+'-neutral"><stop stop-color="'+accent+'"/><stop offset="1" stop-color="'+base+'"/></radialGradient>'+
    '</defs><rect width="120" height="186" fill="'+base+'"/><rect width="120" height="186" fill="url(#'+id+'-neutral)" opacity=".55"/>'+
    '<g stroke="#e9cf95" stroke-width=".8" fill="none" opacity=".8"><circle cx="60" cy="93" r="31"/><circle cx="60" cy="93" r="27" stroke-dasharray="2 3"/><path d="M60 54 85 93 60 132 35 93Z M60 68 75 93 60 118 45 93Z M17 18 103 18 103 168 17 168Z"/></g>'+
    '<path d="M60 80 71 93 60 106 49 93Z" fill="#e9cf95" opacity=".85"/></svg>';
}

/**
 * Fine metal frame around a painting. The duplicated corner paths are
 * intentionally symmetric but are entirely original geometry. A center
 * diamond and leaf flourishes echo Wildwood's woodland/fantasy motif.
 */
export function cardTrim(key,prefix='card') {
  const valid=ART_KEYS.includes(key)?key:'fox';
  const id=safeId(valid,prefix)+'-metal';
  const path='M7 39V13L14 6H38M9 26Q19 27 20 17Q22 12 30 12M10 22Q14 19 14 15L19 10M13 34Q20 27 25 27Q33 27 34 19M12 37 18 32M16 14Q23 19 27 13M28 10 34 14 38 8';
  const flourish='<path d="'+path+'" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 14Q22 7 19 8Q18 14 25 14ZM17 30Q22 30 24 24Q17 24 17 30ZM12 21Q7 19 7 15Q13 15 12 21Z" fill="url(#'+id+')" stroke="none"/>';
  return '<svg class="roa-c-filigree" aria-hidden="true" focusable="false" viewBox="0 0 120 180" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><defs>'+
    '<linearGradient id="'+id+'" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f8e5b4"/><stop offset=".23" stop-color="#b58a4d"/><stop offset=".5" stop-color="#f5d894"/><stop offset=".78" stop-color="#8d632f"/><stop offset="1" stop-color="#f5dc9a"/></linearGradient>'+
    '</defs><path d="M12 3H108L117 12V168L108 177H12L3 168V12Z" stroke="#38271a" stroke-width="1.7" fill="none"/>'+
    '<path d="M13 5H107L115 13V167L107 175H13L5 167V13Z" stroke="url(#'+id+')" stroke-width="1.25" fill="none"/>'+
    '<path d="M19 11H46M74 11H101M11 45V67M11 113V137M109 45V67M109 113V137M19 169H46M74 169H101" stroke="url(#'+id+')" stroke-width=".9" fill="none" opacity=".92"/>'+
    '<g stroke="url(#'+id+')" stroke-width="1.15" fill="none" opacity=".96">'+flourish+
    '<g transform="translate(120 0) scale(-1 1)">'+flourish+'</g><g transform="translate(0 180) scale(1 -1)">'+flourish+'</g><g transform="translate(120 180) scale(-1 -1)">'+flourish+'</g></g>'+
    '<g stroke="url(#'+id+')" fill="#2f281d" stroke-width=".9"><path d="M60 2 66 8 60 14 54 8Z"/><path d="M60 166 66 172 60 178 54 172Z"/></g>'+
    '<g fill="url(#'+id+')"><path d="M60 5 63 8 60 11 57 8Z"/><path d="M60 169 63 172 60 175 57 172Z"/></g></svg>';
}

