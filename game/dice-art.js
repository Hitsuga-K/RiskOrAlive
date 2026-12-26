/**
 * Forest Sigils — original faceted elemental dice and an accessible roll tray.
 * This module performs no random draws and never alters the duel economy.
 * The caller alone owns the face array, validates rerolls and commits the roll.
 */
const FACETS = Object.freeze({
  ember: Object.freeze({ label: 'Уголь', light: '#ffe2b0', hi: '#ffac72', base: '#d76c43', mid: '#a94439', deep: '#54252c', ink: '#ffe8c7', icon: '#fff2d6' }),
  tide: Object.freeze({ label: 'Прилив', light: '#d7fff0', hi: '#84e1df', base: '#3eb0ca', mid: '#237890', deep: '#163d5d', ink: '#e9fffb', icon: '#e8ffff' }),
  grove: Object.freeze({ label: 'Роща', light: '#f0f3b2', hi: '#b5db82', base: '#6aa65d', mid: '#397b51', deep: '#1e4640', ink: '#f2f7d8', icon: '#eeffd2' }),
  wild: Object.freeze({ label: 'Джокер', light: '#fff7ce', hi: '#edcf87', base: '#bba16c', mid: '#8b688f', deep: '#453a63', ink: '#fff5ce', icon: '#fff8d8' }),
});
const ELEMENTS = Object.freeze(Object.keys(FACETS));
let svgSerial = 0;
let rollSerial = 0;
const valid = value => typeof value === 'string' && Object.hasOwn(FACETS, value);
const isFaceArray = (value, length) => Array.isArray(value) && value.length === length && value.every(valid);

/** Isolated SVG of a cut elemental polyhedron. Gradients are per-instance. */
export function renderDie(element, { size = 96 } = {}) {
  const key = valid(element) ? element : 'wild';
  const p = FACETS[key];
  const id = 'roaGem' + (++svgSerial);
  const px = Number.isFinite(Number(size)) ? Math.max(12, Math.min(256, Number(size))) : 96;
  // Each face is an original pictogram. The broad triangular face is angled
  // toward the viewer; the surrounding facets model a crystalline polyhedron.
  const icon = {
    ember: '<path d="M56 35C58 47 77 48 78 64C80 80 66 91 56 91C42 91 31 82 32 69C33 60 41 54 46 48C45 57 49 62 52 61C61 55 60 45 56 35Z" fill="currentColor"/><path d="M58 62C61 70 68 72 66 80C65 84 61 87 56 87C51 87 46 84 46 79C46 73 52 68 58 62Z" fill="' + p.mid + '"/>',
    tide: '<path d="M57 35C63 50 79 60 79 72C79 83 69 91 57 91C45 91 34 85 34 73C34 62 45 52 57 35Z" fill="currentColor"/><path d="M40 77C45 68 51 67 57 73C63 79 68 77 75 70C75 80 68 87 57 87C48 87 42 82 40 77Z" fill="' + p.mid + '"/><path d="M43 69C45 64 49 60 52 57" fill="none" stroke="' + p.hi + '" stroke-width="2.7" stroke-linecap="round"/>',
    grove: '<path d="M57 91L57 62M57 74C46 73 39 66 37 56M57 79C70 75 76 67 77 60" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M57 67C44 55 47 45 59 34C68 45 71 56 57 67Z" fill="currentColor"/><path d="M51 74C38 77 29 69 27 53C41 52 53 60 51 74Z" fill="currentColor"/><path d="M64 79C77 77 87 67 88 53C72 54 62 63 64 79Z" fill="currentColor"/><path d="M57 45L57 61M36 58L48 69M77 58L67 72" fill="none" stroke="' + p.mid + '" stroke-width="2" stroke-linecap="round"/>',
    wild: '<path d="M57 33L63 55L79 43L68 62L91 66L68 72L79 89L63 79L57 99L51 79L35 89L46 72L24 66L46 62L35 43L51 55Z" fill="currentColor"/><circle cx="57" cy="66" r="9" fill="' + p.mid + '"/><path d="M57 58L63 66L57 74L51 66Z" fill="currentColor"/>',
  }[key];
  return '<svg class="roa-gem-svg" width="' + px + '" height="' + px + '" viewBox="0 0 114 114" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="' + id + 'front" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="' + p.hi + '"/><stop offset=".46" stop-color="' + p.base + '"/><stop offset="1" stop-color="' + p.mid + '"/></linearGradient>' +
    '<linearGradient id="' + id + 'upper" x1="10%" y1="0%" x2="80%" y2="100%"><stop stop-color="' + p.light + '"/><stop offset=".62" stop-color="' + p.hi + '"/><stop offset="1" stop-color="' + p.base + '"/></linearGradient>' +
    '<linearGradient id="' + id + 'side" x1="5%" y1="0%" x2="80%" y2="100%"><stop stop-color="' + p.base + '"/><stop offset="1" stop-color="' + p.deep + '"/></linearGradient>' +
    '<linearGradient id="' + id + 'lower" x1="0%" y1="5%" x2="25%" y2="100%"><stop stop-color="' + p.mid + '"/><stop offset="1" stop-color="' + p.deep + '"/></linearGradient>' +
    '<clipPath id="' + id + 'face"><path d="M57 28L84 77H30Z"/></clipPath></defs>' +
    '<path d="M57 4L98 24L108 65L86 91L57 109L28 91L6 65L16 24Z" fill="' + p.deep + '" stroke="#1b3435" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M57 4L16 24L57 24Z" fill="url(#' + id + 'upper)"/><path d="M57 4L98 24L57 24Z" fill="' + p.hi + '"/>' +
    '<path d="M16 24L57 24L25 79Z" fill="url(#' + id + 'upper)"/><path d="M16 24L25 79L6 65Z" fill="' + p.base + '"/>' +
    '<path d="M98 24L108 65L89 79Z" fill="' + p.mid + '"/><path d="M98 24L89 79L57 24Z" fill="url(#' + id + 'side)"/>' +
    '<path d="M6 65L25 79L28 91Z" fill="' + p.mid + '"/><path d="M6 65L28 91L57 109L25 79Z" fill="url(#' + id + 'side)"/>' +
    '<path d="M108 65L86 91L57 109L89 79Z" fill="url(#' + id + 'lower)"/><path d="M25 79H89L57 109Z" fill="url(#' + id + 'side)"/>' +
    '<path d="M57 24L89 79H25Z" fill="url(#' + id + 'front)" stroke="' + p.light + '" stroke-opacity=".72" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M57 28L84 77H30Z" fill="none" stroke="' + p.deep + '" stroke-opacity=".42" stroke-width=".8" stroke-linejoin="round"/>' +
    '<g clip-path="url(#' + id + 'face)"><path d="M57 28L64 40L42 73H30Z" fill="#ffffff" opacity=".11"/><path d="M75 64L84 77H61Z" fill="#fdf2d5" opacity=".09"/><g transform="translate(24 22) scale(.58)" style="color:' + p.icon + '">' + icon + '</g></g>' +
    '<path d="M57 4L98 24L108 65L86 91L57 109L28 91L6 65L16 24Z" fill="none" stroke="' + p.light + '" stroke-opacity=".9" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path d="M57 4V24M16 24L57 24L98 24M6 65L25 79L57 109M108 65L89 79L57 109" fill="none" stroke="' + p.light + '" stroke-opacity=".56" stroke-width="1.1" stroke-linejoin="round"/>' +
    '<path d="M57 7L19 26L9 62M20 26L52 26L27 74" fill="none" stroke="#fff9e8" stroke-opacity=".63" stroke-width="1.35" stroke-linecap="round"/>' +
    '<path d="M22 24L26 21L29 16L30 22L36 24L30 27L27 32L27 27Z" fill="#fffdf0" opacity=".92"/></svg>';
}

const STYLES = String.raw`
.roa-roll-overlay { --roa-die-size:clamp(86px,22vh,140px);--roa-die-gap:clamp(10px,2.4vw,25px);position:fixed;inset:0;z-index:9999;isolation:isolate;color:#e7d8b8;display:block;box-sizing:border-box;overflow:hidden;padding:calc(max(env(safe-area-inset-top),var(--safe-top,0px)) + 15px) calc(max(env(safe-area-inset-right),var(--safe-right,0px)) + 17px) calc(max(env(safe-area-inset-bottom),var(--safe-bottom,0px)) + 15px) calc(max(env(safe-area-inset-left),var(--safe-left,0px)) + 17px);background-image:linear-gradient(45deg,transparent 48.6%,#a7c7c018 49.1%,#a7c7c018 50.1%,transparent 50.6%),linear-gradient(-45deg,transparent 48.6%,#a7c7c018 49.1%,#a7c7c018 50.1%,transparent 50.6%),repeating-linear-gradient(90deg,#153f4510 0 1px,transparent 1px 5px),radial-gradient(ellipse at 50% 40%,#587d7d 0%,#476d70 42%,#335158 80%,#243e45 100%);background-size:74px 74px,74px 74px,auto,auto;background-position:center;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overscroll-behavior:contain }
.roa-roll-overlay * { box-sizing:border-box }
.roa-roll-overlay button { font:inherit; -webkit-tap-highlight-color:transparent; touch-action:manipulation; cursor:pointer }
.roa-roll-overlay button:disabled { cursor:default; opacity:.5 }
.roa-roll-overlay button:focus-visible { outline:2px solid #fff4bc;outline-offset:3px }
.roa-roll-frame { position:absolute;inset:0;z-index:3;pointer-events:none;border:solid 11px #4a352a;box-shadow:inset 0 0 0 1px #b88d53,inset 0 0 0 3px #2c3430,inset 0 0 0 4px #b88d53ab,inset 0 0 18px #172b308c,0 0 0 1px #271c15; }
.roa-roll-frame:before { content:"";position:absolute;inset:-9px;border:1px solid #c09a63ad;box-shadow:0 0 0 1px #2b211b,inset 0 0 0 1px #2b211b;pointer-events:none }
.roa-roll-frame:after { content:"";position:absolute;inset:5px;border:1px solid #ddbd7842;pointer-events:none }
.roa-roll-frame i { position:absolute;width:27px;height:27px;border:solid 1.5px #cca566;filter:drop-shadow(0 1px 1px #251b13);background:repeating-linear-gradient(42deg,#4a352a 0 3px,#564033 3px 4px,#4a352a 4px 8px);transform:rotate(45deg);display:grid;place-items:center; }
.roa-roll-frame i:before { content:"";width:13px;height:13px;border:1px solid #b88d53;background:#5d4434;box-shadow:inset 0 0 0 2px #3e3028; }
.roa-roll-frame i:nth-child(1){left:-14px;top:-14px}.roa-roll-frame i:nth-child(2){right:-14px;top:-14px}.roa-roll-frame i:nth-child(3){right:-14px;bottom:-14px}.roa-roll-frame i:nth-child(4){left:-14px;bottom:-14px}
.roa-roll-sigil { position:absolute;z-index:-1;left:50%;top:48%;translate:-50% -50%;width:min(72vw,69vh,570px);height:auto;color:#e7d8b8;opacity:.17;pointer-events:none;filter:none }
.roa-roll-dialog { position:relative;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;gap:7px;width:100%;height:100%;max-height:100%;overflow:auto;scrollbar-width:thin;padding:8px 10px 5px;outline:none;border:0;border-radius:0;background:transparent;box-shadow:none }
.roa-roll-head { position:relative;display:grid;grid-template-columns:1fr minmax(120px,3fr) 1fr;align-items:start;gap:6px;padding:0 3px;text-align:center;min-height:44px }
.roa-roll-head-main { grid-column:2;min-width:0 }
.roa-roll-wordmark { color:#e7d8b8;text-transform:uppercase;font-size:10px;font-weight:800;letter-spacing:2px;line-height:1.2;text-shadow:0 1px 3px #223a3b }
.roa-roll-head h2 { font:650 clamp(20px,3.8vw,31px)/1.07 Georgia,"Times New Roman",serif;color:#f7ecd1;margin:2px 0 0;letter-spacing:.1px;text-shadow:0 2px 4px #253c40 }
.roa-roll-head p { font-size:11px;color:#d5e0d5;margin:5px 0 0;line-height:1.25;text-shadow:0 1px 2px #203b40 }
.roa-roll-round { grid-column:3;justify-self:end;align-self:start;display:flex;align-items:center;gap:5px;text-align:center;color:#e7d8b8;padding:5px 7px;border:1px solid #d6bd7f50;background:#33515879;border-radius:3px;text-shadow:0 1px 2px #223a3b }
.roa-roll-round span { display:block;font-size:9px;font-weight:800;letter-spacing:1.1px;line-height:1.1 }
.roa-roll-round strong { font:700 18px/1.1 Georgia,serif;color:#fff4d5 }
.roa-roll-tray { position:relative;display:flex;flex-wrap:wrap;justify-content:center;align-content:center;align-items:flex-start;gap:calc(var(--roa-die-gap)*.46) var(--roa-die-gap);width:min(100%,calc(var(--roa-die-size)*4 + var(--roa-die-gap)*3 + 2px));margin:auto;min-height:0;padding:0;background:none;box-shadow:none;border:0;border-radius:0;perspective:630px;overflow:visible }
.roa-roll-die { width:var(--roa-die-size);height:calc(var(--roa-die-size) + 13px);flex:0 0 var(--roa-die-size);padding:3px 3px 8px;position:relative;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:0;border-radius:50%;border:0;color:#f7ecd0;background:transparent;outline:none;overflow:visible;isolation:isolate }
.roa-roll-die:disabled { opacity:1;cursor:default }
.roa-roll-die:before { content:"";position:absolute;left:50%;top:calc(50% - 5px);translate:-50% -50%;width:calc(var(--roa-die-size)*.95);height:calc(var(--roa-die-size)*.95);border:1.5px solid #e4d1a37d;border-radius:50%;opacity:0;box-shadow:0 0 15px #e6d69d3b;transition:opacity .15s,scale .15s;pointer-events:none;z-index:-1 }
.roa-roll-die:not(:disabled):hover:before { opacity:.42 }
.roa-roll-die[data-selected="true"]:before { opacity:1;border:2px solid #f6dfa6;box-shadow:0 0 14px #f7dfa878,inset 0 0 12px #f7dfa82e; }
.roa-roll-shadow { position:absolute;left:50%;bottom:16px;translate:-50% 0;width:65%;height:14%;max-height:16px;border-radius:50%;background:#102228cc;filter:blur(4px);pointer-events:none;opacity:.92;z-index:-1 }
.roa-roll-gem { width:100%;display:grid;place-items:center;position:relative;transform-style:preserve-3d;will-change:transform;pointer-events:none;transform:translateY(-3px) rotateZ(var(--roa-rest,0deg)) }
.roa-roll-gem svg { max-width:100%;width:100%;height:auto;max-height:var(--roa-die-size);filter:drop-shadow(0 4px 2px #24353b82);display:block;overflow:visible }
.roa-roll-face-label { font-size:10px;font-weight:750;line-height:1.15;z-index:1;pointer-events:none;white-space:nowrap;letter-spacing:.4px;text-shadow:0 1px 3px #213b40 }
.roa-roll-check { position:absolute;top:3px;right:3px;width:19px;height:19px;border-radius:50%;display:grid;place-items:center;background:#f2dda5;color:#4a352a;border:1px solid #b88d53;font-size:12px;font-weight:950;box-shadow:0 2px 6px #20363baa;opacity:0;scale:.7;transition:opacity .15s,scale .15s;pointer-events:none;z-index:2 }
.roa-roll-die[data-selected="true"] .roa-roll-check { opacity:1;scale:1 }
.roa-roll-die.rolling { animation:roa-roll-tile 850ms both;animation-delay:var(--roa-delay,0ms);z-index:2 }
.roa-roll-die.rolling .roa-roll-shadow { animation:roa-roll-shadow 850ms both;animation-delay:var(--roa-delay,0ms) }
.roa-roll-die.rolling .roa-roll-gem { animation:roa-gem-fall 850ms cubic-bezier(.16,.83,.3,1) both;animation-delay:var(--roa-delay,0ms) }
.roa-roll-die.rolling .roa-roll-face-label { animation:roa-roll-label 850ms both;animation-delay:var(--roa-delay,0ms) }
@keyframes roa-gem-fall { 0% { opacity:0;transform:translate3d(var(--roa-x,0px),-110px,-85px) rotateZ(var(--roa-spin,120deg)) rotateY(160deg) rotateX(-80deg) scale(.72) } 8% { opacity:1 } 26% { transform:translate3d(calc(var(--roa-x,0px) * .55),-35px,8px) rotateZ(calc(var(--roa-spin,120deg) * .58)) rotateY(-46deg) rotateX(38deg) scale(.99) } 43% { transform:translate3d(3px,6px,0) rotateZ(-21deg) rotateY(14deg) rotateX(7deg) scale(1.05,.86) } 58% { transform:translate3d(-4px,-19px,10px) rotateZ(9deg) rotateY(-9deg) rotateX(-5deg) scale(.98,1.04) } 74% { transform:translate3d(2px,2px,0) rotateZ(-5deg) rotateY(2deg) rotateX(2deg) scale(1.02,.96) } 86% { transform:translate3d(0,-7px,0) rotateZ(2deg) scale(1) } 100% { opacity:1;transform:translate3d(0,-3px,0) rotateZ(var(--roa-rest,0deg)) rotateY(0) rotateX(0) scale(1) } }
@keyframes roa-roll-shadow { 0% { opacity:0;transform:scale(.3) } 32% { opacity:.45;transform:scale(.75) } 43% { opacity:1;transform:scale(1.21,.84) } 58% { opacity:.42;transform:scale(.82) } 74% { opacity:1;transform:scale(1.07,.92) } 100% { opacity:.92;transform:scale(1) } }
@keyframes roa-roll-label { 0%,76% { opacity:0 } 100% { opacity:1 } }
@keyframes roa-roll-tile { 0%,100% { background:transparent } }
.roa-roll-status { display:flex;align-items:center;justify-content:center;gap:14px;padding:0 4px;min-height:25px;text-align:center }
.roa-roll-status p { color:#edf0df;font-size:12px;font-weight:590;margin:0;line-height:1.25;text-shadow:0 1px 2px #263e40 }
.roa-roll-status p[data-error="true"] { color:#ffd0ad }
.roa-roll-totals { display:flex;align-items:center;justify-content:center;gap:8px;flex:none }
.roa-roll-total { display:flex;align-items:center;gap:3px;font-size:12px;color:#f7edd1;font-weight:740;font-variant-numeric:tabular-nums }
.roa-roll-total svg { width:22px!important;height:22px!important;display:block;filter:drop-shadow(0 2px 1px #243a40a0) }
.roa-roll-footer { display:flex;align-items:center;justify-content:center;gap:9px;padding-bottom:2px }
.roa-roll-btn { min-height:36px;padding:6px 15px;border:1px solid #c8b07b;background:linear-gradient(145deg,#d2c19a,#a89168);border-radius:4px;color:#4a352a;font-size:12px;font-weight:800;letter-spacing:.06px;white-space:nowrap;box-shadow:0 2px 6px #1f353b6e,inset 0 0 0 2px #f1dfb238; }
.roa-roll-btn:not(:disabled):hover { background:#e2d0aa }
.roa-roll-btn.primary { min-width:133px;border-color:#fae3aa;background:linear-gradient(145deg,#e7d8b8,#c5a573);color:#403027;box-shadow:0 3px 7px #20373c6e,inset 0 0 0 2px #fff3cc46;font-weight:850 }
.roa-roll-btn.primary:not(:disabled):hover { background:#f2e3bf }
.roa-roll-btn.cancel { background:#335158a0;color:#e7d8b8;min-width:0;box-shadow:none;font-size:11px }
.roa-roll-btn small { display:block;font-size:9px;font-weight:650;opacity:.78;line-height:1 }
/* Nested in the card board: override its generic inherited button color only for the reroll control. */
.roa-roll-overlay .roa-roll-btn[data-roll="reroll"] { min-width:122px;font-weight:800;font-size:12px;line-height:1.15;white-space:nowrap; }
.roa-roll-overlay .roa-roll-btn[data-roll="reroll"]:not(:disabled) { opacity:1;color:#332419;background:linear-gradient(145deg,#f3d9a1,#d4ad70);border-color:#f8dfaa;box-shadow:0 3px 7px #20373c6e,inset 0 0 0 2px #fff3cc46; }
.roa-roll-overlay .roa-roll-btn[data-roll="reroll"]:not(:disabled):hover { color:#291d14;background:linear-gradient(145deg,#fff1ce,#e6c18a);border-color:#fff1ce; }
.roa-roll-overlay .roa-roll-btn[data-roll="reroll"]:not(:disabled) small { color:#65462f;opacity:1;font-size:9px;font-weight:720; }
.roa-roll-overlay .roa-roll-btn[data-roll="reroll"]:disabled { opacity:.62;color:#ded0b5;background:#756b55;border-color:#a9946c;box-shadow:none; }
.roa-roll-overlay .roa-roll-btn[data-roll="reroll"]:disabled small { color:inherit;opacity:.84; }

.roa-roll-overlay [hidden] { display:none!important }
@media(max-width:550px) and (orientation:portrait) { .roa-roll-overlay{--roa-die-size:clamp(55px,18.3vw,88px);--roa-die-gap:clamp(6px,2vw,12px);padding:calc(max(env(safe-area-inset-top),var(--safe-top,0px)) + 13px) calc(max(env(safe-area-inset-right),var(--safe-right,0px)) + 13px) calc(max(env(safe-area-inset-bottom),var(--safe-bottom,0px)) + 13px) calc(max(env(safe-area-inset-left),var(--safe-left,0px)) + 13px)}.roa-roll-dialog{padding:10px 0 5px;gap:9px}.roa-roll-frame{border-width:8px}.roa-roll-frame:before{inset:-6px}.roa-roll-frame:after{inset:4px}.roa-roll-frame i{width:24px;height:24px}.roa-roll-sigil{width:88vw}.roa-roll-head{grid-template-columns:1fr 3fr 1fr;min-height:56px;gap:2px}.roa-roll-head h2{font-size:clamp(19px,5vw,25px);margin-top:4px}.roa-roll-wordmark{font-size:8px;letter-spacing:1.15px}.roa-roll-head p{font-size:10px;line-height:1.25}.roa-roll-round{padding:4px 5px;gap:3px}.roa-roll-round span{font-size:8px;letter-spacing:.7px}.roa-roll-round strong{font-size:16px}.roa-roll-tray{gap:9px var(--roa-die-gap);margin:auto}.roa-roll-face-label{font-size:10px}.roa-roll-status{align-items:center;flex-direction:column;gap:6px}.roa-roll-totals{gap:8px}.roa-roll-footer{flex-wrap:wrap;gap:7px}.roa-roll-btn{min-height:42px;padding:8px 12px;flex:0 1 auto}.roa-roll-btn.primary{min-width:118px}.roa-roll-check{width:17px;height:17px;font-size:11px} }
@media(max-height:500px) and (orientation:landscape) { .roa-roll-overlay{--roa-die-size:clamp(62px,21.7vh,105px);--roa-die-gap:clamp(13px,3.5vw,31px);padding:calc(max(env(safe-area-inset-top),var(--safe-top,0px)) + 11px) calc(max(env(safe-area-inset-right),var(--safe-right,0px)) + 13px) calc(max(env(safe-area-inset-bottom),var(--safe-bottom,0px)) + 11px) calc(max(env(safe-area-inset-left),var(--safe-left,0px)) + 13px)}.roa-roll-frame{border-width:9px}.roa-roll-frame:before{inset:-7px}.roa-roll-frame:after{inset:4px}.roa-roll-dialog{padding:3px 4px 1px;gap:4px}.roa-roll-head{min-height:40px;padding:0 3px}.roa-roll-head h2{font-size:22px;margin-top:1px}.roa-roll-wordmark{font-size:9px;letter-spacing:1.7px}.roa-roll-head p{font-size:10px;margin-top:3px}.roa-roll-round{padding:4px 6px;gap:4px}.roa-roll-round strong{font-size:17px}.roa-roll-tray{gap:calc(var(--roa-die-gap)*.3) var(--roa-die-gap)}.roa-roll-die{height:calc(var(--roa-die-size) + 10px);padding:1px 2px 6px}.roa-roll-face-label{font-size:10px}.roa-roll-shadow{bottom:15px}.roa-roll-status{min-height:20px;gap:12px}.roa-roll-status p{font-size:11px}.roa-roll-total{font-size:11px}.roa-roll-total svg{width:19px!important;height:19px!important}.roa-roll-footer{gap:8px;padding-bottom:1px}.roa-roll-btn{min-height:33px;font-size:11px;padding:5px 12px}.roa-roll-btn.primary{min-width:122px}.roa-roll-sigil{width:min(70vw,85vh,440px)} }
@media(max-height:350px) and (orientation:landscape) { .roa-roll-overlay{--roa-die-size:clamp(50px,19vh,75px);--roa-die-gap:15px}.roa-roll-head h2{font-size:18px}.roa-roll-head p{display:none}.roa-roll-head{min-height:31px}.roa-roll-die{height:calc(var(--roa-die-size) + 9px)}.roa-roll-status p{font-size:10px}.roa-roll-status{gap:6px}.roa-roll-totals{gap:5px}.roa-roll-btn{min-height:29px;font-size:10px}.roa-roll-face-label{font-size:9px} }
@media(prefers-reduced-motion:reduce) { .roa-roll-overlay * { animation:none!important;transition:none!important } }
`;

/**
 * Open a roll tray, animate the caller's supplied faces, let the user select
 * indices for one engine-owned reroll, and commit only upon explicit confirm.
 * reroll(indices, currentFaces) => face array or Promise<face array>.
 * The returned cleanup is idempotent and never calls settlement callbacks.
 */
export function openDiceRoll({ container, dice, round = 1, reroll, onConfirm, onCancel } = {}) {
  if (!container || typeof container.appendChild !== 'function') throw new TypeError('Dice tray requires a DOM container.');
  if (!Array.isArray(dice) || dice.length < 1 || dice.length > 10 || !dice.every(valid)) throw new TypeError('Invalid elemental dice faces.');
  if (typeof onConfirm !== 'function') throw new TypeError('Dice tray requires onConfirm.');
  const doc = container.ownerDocument || document;
  const win = doc.defaultView || window;
  const id = 'roaRoll' + (++rollSerial);
  const previous = doc.activeElement;
  let faces = [...dice];
  let selected = new Set();
  let rolledAgain = false;
  let phase = 'rolling';
  let closed = false;
  let timer = null;
  let error = '';
  const reduced = () => win.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  const overlay = doc.createElement('section');
  overlay.className = 'roa-roll-overlay';
  const style = doc.createElement('style');
  style.textContent = STYLES;
  overlay.appendChild(style);
  const frame = doc.createElement('div');
  frame.className = 'roa-roll-frame';
  frame.setAttribute('aria-hidden','true');
  frame.innerHTML = '<i></i><i></i><i></i><i></i>';
  overlay.appendChild(frame);
  overlay.insertAdjacentHTML('beforeend','<svg class="roa-roll-sigil" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="200" cy="200" r="172" stroke-width="1"/><circle cx="200" cy="200" r="159" stroke-width="1.6"/><circle cx="200" cy="200" r="130" stroke-width=".8" stroke-dasharray="2 7"/><path d="M200 45L355 200L200 355L45 200Z M90 90H310V310H90Z" stroke-width="1.4"/><path d="M200 64L236 164L336 200L236 236L200 336L164 236L64 200L164 164Z" stroke-width="2.6"/><path d="M200 84L219 181L316 200L219 219L200 316L181 219L84 200L181 181Z" stroke-width=".85"/><circle cx="200" cy="200" r="45" stroke-width="1.6"/><path d="M200 168L232 200L200 232L168 200Z M200 179L221 200L200 221L179 200Z" stroke-width="1.15"/><g stroke-width="1.6"><path d="M200 28v18m0 308v18M28 200h18m308 0h18"/><path d="M78 78l16 16m212 212 16 16M322 78l-16 16M94 306l-16 16"/></g><g stroke-width="1.2"><path d="M115 58q15 24 11 47q-24-5-42-21q20-3 31-26Z M285 58q-15 24-11 47q24-5 42-21q-20-3-31-26Z M115 342q15-24 11-47q-24 5-42 21q20 3 31 26Z M285 342q-15-24-11-47q24 5 42 21q-20 3-31 26Z"/></g></g><g fill="currentColor"><circle cx="200" cy="200" r="4"/><circle cx="200" cy="41" r="3"/><circle cx="359" cy="200" r="3"/><circle cx="200" cy="359" r="3"/><circle cx="41" cy="200" r="3"/></g></svg>');
  const dialog = doc.createElement('section');
  dialog.className = 'roa-roll-dialog';
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  dialog.setAttribute('aria-labelledby',id+'Title');
  dialog.setAttribute('aria-describedby',id+'Help');
  dialog.tabIndex = -1;
  overlay.appendChild(dialog);
  dialog.innerHTML = '<header class="roa-roll-head"><div class="roa-roll-head-main"><div class="roa-roll-wordmark">Лесные печати</div><h2 id="' + id + 'Title">Бросок дайсов</h2><p id="' + id + 'Help">Один переброс в каждом раунде.</p></div><div class="roa-roll-round"><span>РАУНД</span><strong>' + Math.max(1, Math.floor(Number(round) || 1)) + '</strong></div></header>' +
    '<div class="roa-roll-tray" role="group" aria-label="Стихийные дайсы"></div>' +
    '<div class="roa-roll-status"><p id="' + id + 'Status" role="status" aria-live="polite"></p><div class="roa-roll-totals" aria-label="Итого по стихиям"></div></div>' +
    '<footer class="roa-roll-footer"><button type="button" class="roa-roll-btn cancel" data-roll="cancel">Отмена</button><button type="button" class="roa-roll-btn" data-roll="reroll">Перебросить <small>1 попытка</small></button><button type="button" class="roa-roll-btn primary" data-roll="confirm">Принять</button></footer>';
  const heading = dialog.querySelector('h2');
  const tray = dialog.querySelector('.roa-roll-tray');
  const status = dialog.querySelector('.roa-roll-status p');
  const totals = dialog.querySelector('.roa-roll-totals');
  const rerollButton = dialog.querySelector('[data-roll="reroll"]');
  const confirmButton = dialog.querySelector('[data-roll="confirm"]');
  const cancelButton = dialog.querySelector('[data-roll="cancel"]');
  if (typeof onCancel !== 'function') cancelButton.hidden = true;
  if (typeof reroll !== 'function') rerollButton.hidden = true;
  container.appendChild(overlay);

  function dieMarkup(value) {
    return '<span class="roa-roll-shadow"></span><span class="roa-roll-check" aria-hidden="true">✓</span><span class="roa-roll-gem">' + renderDie(value,{size:96}) + '</span><span class="roa-roll-face-label">' + FACETS[value].label + '</span>';
  }
  function buildDice(animate = new Set()) {
    tray.replaceChildren();
    for (let index = 0; index < faces.length; index++) {
      const die = doc.createElement('button');
      die.type = 'button';
      die.className = 'roa-roll-die';
      die.dataset.dieIndex = String(index);
      die.innerHTML = dieMarkup(faces[index]);
      die.addEventListener('click',() => toggle(index));
      die.style.setProperty('--roa-delay', (index * 47) + 'ms');
      die.style.setProperty('--roa-x', ((index % 2 ? 1 : -1) * (12 + index * 2)) + 'px');
      die.style.setProperty('--roa-spin', ((index % 2 ? -1 : 1) * (110 + index * 23)) + 'deg');
      die.style.setProperty('--roa-rest', ([-5,4,-3,6,3,-4,1][index % 7]) + 'deg');
      if (animate.has(index) && !reduced()) die.classList.add('rolling');
      tray.appendChild(die);
    }
    update();
  }
  function update() {
    const canChoose = phase === 'ready' && !rolledAgain && typeof reroll === 'function';
    heading.textContent = phase === 'rolling' ? 'Бросок дайсов' : phase === 'rerolling' ? 'Переброс дайсов' : rolledAgain ? 'Бросок завершён' : 'Выберите дайсы';
    for (const [index, die] of [...tray.children].entries()) {
      die.disabled = !canChoose;
      die.dataset.selected = selected.has(index) ? 'true' : 'false';
      die.setAttribute('aria-pressed',selected.has(index) ? 'true' : 'false');
      die.setAttribute('aria-label',(index + 1) + '. ' + FACETS[faces[index]].label + (selected.has(index) ? ', выбран для переброса' : ''));
    }
    const counts = Object.fromEntries(ELEMENTS.map(key=>[key,0]));
    for (const face of faces) counts[face]++;
    totals.innerHTML = ELEMENTS.map(key=>'<span class="roa-roll-total" title="' + FACETS[key].label + '" aria-label="' + FACETS[key].label + ': ' + counts[key] + '">' + renderDie(key,{size:23}) + '<b>' + counts[key] + '</b></span>').join('');
    totals.style.visibility = phase === 'rolling' || phase === 'rerolling' ? 'hidden' : 'visible';
    rerollButton.disabled = !canChoose || selected.size === 0;
    rerollButton.innerHTML = rolledAgain ? 'Переброс использован' : selected.size ? 'Перебросить ' + selected.size + '<small>1 попытка</small>' : 'Перебросить <small>1 попытка</small>';
    confirmButton.disabled = phase !== 'ready';
    confirmButton.textContent = selected.size && canChoose ? 'Оставить как есть' : 'Подтвердить';
    cancelButton.disabled = phase === 'rerolling';
    status.dataset.error = error ? 'true' : 'false';
    status.textContent = error || (phase === 'rolling' ? 'Дайсы падают на стол…' : phase === 'rerolling' ? 'Перебрасываем выбранные дайсы…' : rolledAgain ? 'Подтвердите результат для начала хода.' : selected.size ? 'Выбрано: ' + selected.size + ' из ' + faces.length + '. Остальные останутся.' : typeof reroll === 'function' ? 'Нажмите на дайсы для одного переброса.' : 'Бросок готов. Примите результат для начала хода.');
  }
  function finishAnimation() {
    if (closed) return;
    phase = 'ready';
    timer = null;
    for (const die of tray.children) die.classList.remove('rolling');
    update();
  }
  function animate(indices) {
    if (timer !== null) win.clearTimeout(timer);
    buildDice(indices);
    const finalDelay = Math.max(0, ...indices) * 47;
    // Keep an explicit timer as a fallback for WebViews suppressing animation events.
    if (reduced() || indices.size === 0) finishAnimation();
    else timer = win.setTimeout(finishAnimation, 885 + finalDelay);
  }
  function toggle(index) {
    if (closed || phase !== 'ready' || rolledAgain || typeof reroll !== 'function') return;
    if (selected.has(index)) selected.delete(index);
    else selected.add(index);
    update();
  }
  async function doReroll() {
    if (closed || phase !== 'ready' || rolledAgain || !selected.size || typeof reroll !== 'function') return;
    const indices = [...selected].sort((a,b)=>a-b);
    const prior = [...faces];
    rolledAgain = true;
    phase = 'rerolling';
    selected.clear();
    error = '';
    update();
    try {
      const replacement = await reroll([...indices],[...prior]);
      if (closed) return;
      if (!isFaceArray(replacement,prior.length)) throw new Error('Invalid replacement.');
      faces = [...replacement];
      const changed = new Set(indices);
      for (let i=0;i<faces.length;i++) if (faces[i] !== prior[i]) changed.add(i);
      animate(changed);
    } catch {
      if (closed) return;
      phase = 'ready';
      error = 'Переброс не удалось показать. Можно принять последний бросок.';
      update();
    }
  }
  function cleanup() {
    if (closed) return;
    closed = true;
    if (timer !== null) win.clearTimeout(timer);
    doc.removeEventListener('keydown',handleKey,true);
    overlay.remove();
    if (previous && previous.isConnected && typeof previous.focus === 'function') previous.focus({preventScroll:true});
  }
  function confirm() {
    if (closed || phase !== 'ready') return;
    const result = [...faces];
    cleanup();
    onConfirm(result);
  }
  function cancel() {
    if (closed || phase === 'rerolling' || typeof onCancel !== 'function') return;
    cleanup();
    onCancel();
  }
  function focusables() {
    return [...dialog.querySelectorAll('button:not(:disabled):not([hidden])')];
  }
  function handleKey(e) {
    if (closed) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (typeof onCancel === 'function') cancel();
    } else if (e.key === 'Tab') {
      const buttons = focusables();
      const first = buttons[0],last = buttons[buttons.length-1];
      if (!first) { e.preventDefault();e.stopImmediatePropagation();dialog.focus();return; }
      if (!dialog.contains(doc.activeElement) || (!e.shiftKey && doc.activeElement === last) || (e.shiftKey && (doc.activeElement === first || doc.activeElement === dialog))) {
        e.preventDefault();e.stopImmediatePropagation();
        (e.shiftKey ? last : first).focus({preventScroll:true});
      }
    }
  }
  confirmButton.addEventListener('click',confirm);
  rerollButton.addEventListener('click',doReroll);
  cancelButton.addEventListener('click',cancel);
  doc.addEventListener('keydown',handleKey,true);
  animate(new Set(faces.map((_,i)=>i)));
  dialog.focus({preventScroll:true});
  return cleanup;
}
