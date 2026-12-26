#!/usr/bin/env python3
"""Isolated browser check of actual tabletop and dice UI, no player save touched.
Optional: Playwright Python + Chromium. Set RISK_TEST_CHROMIUM or use configured .qa binary.
"""
import json,os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];os.chdir(root);Path('.qa').mkdir(exist_ok=True)
Path('.qa/tabletop-entry.js').write_text("""import {openCards} from '../game/cards.js';
window.outcomes=[];
openCards({container:document.getElementById('root'),stake:10,onFinish:o=>window.outcomes.push(o),onCancel:()=>window.outcomes.push('cancel')});
""")
subprocess.run(['node','--input-type=module','-e',"""import {build} from 'esbuild';import fs from 'node:fs/promises';const r=await build({entryPoints:['.qa/tabletop-entry.js'],bundle:true,format:'iife',platform:'browser',write:false,minify:true});const css=(await fs.readFile('game/style.css','utf8'))+'\\n'+(await fs.readFile('game/cards.css','utf8'));await fs.writeFile('.qa/tabletop-harness.html','<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><div id="root"></div><script>'+r.outputFiles[0].text.replace(/<\\/script/gi,'<\\\\/script')+'</script>');"""],check=True)
cfg_file=Path('.qa/chromium-launch.json');cfg=json.loads(cfg_file.read_text()) if cfg_file.exists() else {}
options={'headless':True}
if os.environ.get('RISK_TEST_CHROMIUM'):options['executable_path']=os.environ['RISK_TEST_CHROMIUM']
elif cfg:options.update(executable_path=cfg.get('path'),args=cfg.get('args',[]))
with sync_playwright() as pw:
 b=pw.chromium.launch(**options)
 p=b.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True,device_scale_factor=1)
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 def q(x):return p.locator(x)
 def click(sel):q(sel).click(timeout=15000)
 def visible_in_viewport(sel):
  box=q(sel).bounding_box()
  assert box and box['x']>=-1 and box['y']>=-1 and box['x']+box['width']<=p.viewport_size['width']+2 and box['y']+box['height']<=p.viewport_size['height']+2,(sel,box,p.viewport_size)
 def shot(name):p.screenshot(path='.qa/'+name+'.png',timeout=30000)
 p.set_content(Path('.qa/tabletop-harness.html').read_text())
 click('[data-action="start"]');q('.roa-roll-overlay').wait_for(timeout=15000)
 # Ensure all actual dice appear and initial animation is applied.
 q('.roa-roll-die').first.wait_for()
 assert q('.roa-roll-die').count()==7
 # The style is original; gameplay keeps seven dice and actual one-time reroll.
 q('[data-roll="confirm"]:not(:disabled)').wait_for(timeout=20000)
 shot('tabletop-roll-landscape')
 p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(350)
 for i in range(7):visible_in_viewport(f'.roa-roll-die[data-die-index="{i}"]')
 visible_in_viewport('[data-roll="confirm"]');shot('tabletop-roll-portrait')
 p.set_viewport_size({'width':844,'height':390});p.wait_for_timeout(350)
 for i in [1,4]:
  q(f'.roa-roll-die[data-die-index="{i}"]').tap()
  assert q(f'.roa-roll-die[data-die-index="{i}"]').get_attribute('data-selected')=='true'
 shot('tabletop-roll-selected')
 click('[data-roll="reroll"]');q('[data-roll="confirm"]:not(:disabled)').wait_for(timeout=20000)
 assert q('[data-roll="reroll"]').is_disabled()
 visible_in_viewport('[data-roll="confirm"]');shot('tabletop-roll-rerolled')
 click('[data-roll="confirm"]');q('.roa-roll-overlay').wait_for(state='detached',timeout=15000)
 q('.roa-c-board').wait_for()
 p.wait_for_function("""() => {let a=[...document.querySelectorAll('img.roa-c-art')];return a.length>=6&&a.every(e=>e.complete&&e.naturalWidth===512)}""",timeout=15000)
 enemy=q('.roa-c-enemy .roa-c-team').bounding_box();own=q('.roa-c-own .roa-c-team').bounding_box()
 assert enemy['y']+enemy['height']<=own['y']+4,(enemy,own)
 shot('tabletop-board-landscape')
 for sel in ['[data-action="strike"]','[data-action="skill"]','[data-action="burst"]','[data-action="pass"]','[data-action="forfeit"]']:visible_in_viewport(sel)
 p.evaluate('window.boardBefore=document.querySelector(".roa-c-panel")')
 click('[data-action="gallery"]');q('[data-action="gallery-card"]').first.click();q('.roa-c-gallery.is-detail').wait_for()
 assert p.evaluate('document.elementFromPoint(innerWidth/2,innerHeight/2).closest(".roa-c-sheet-back")!==null')
 shot('tabletop-gallery')
 click('[data-action="close-sheet"]');assert p.evaluate('window.boardBefore===document.querySelector(".roa-c-panel")')
 p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(400)
 for sel in ['[data-action="strike"]','[data-action="pass"]']:visible_in_viewport(sel)
 shot('tabletop-board-portrait')
 for side in ['.roa-c-enemy','.roa-c-own']:
  for card in q(side+' .roa-c-character').all():
   box=card.bounding_box();assert box and box['width']>=76 and box['height']>=108,(side,box)
 # Portrait controls cannot expand over the card rows.
 for sel in ['[data-action="strike"]','[data-action="skill"]','[data-action="burst"]']:
  box=q(sel).bounding_box();assert box and box['width']>=80 and box['height']>=40,(sel,box)
 click('[data-action="strike"]');click('[data-action="forfeit"]');click('[data-action="forfeit-confirm"]');click('[data-action="finish"]')
 assert p.evaluate('window.outcomes.length===1 && window.outcomes[0].won===false'),p.evaluate('window.outcomes')
 assert not errors,errors
 print('PASS: separate seven-die stage, selection/reroll/confirm, opposed rows, all landscape controls, gallery layering, portrait controls, action and one settlement; zero browser exceptions.',flush=True)
 b.close()

