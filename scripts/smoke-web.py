#!/usr/bin/env python3
"""Integrated real-browser smoke test of the exported Expo application.
Optional: pip install playwright; install your chosen Chromium. Set
RISK_TEST_CHROMIUM to its binary, or use Playwright-managed Chromium.
The isolated .qa/chromium-launch.json configuration is used when present.
"""
import os,json,threading,functools,http.server,contextlib
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT); Path('.qa').mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
config=Path('.qa/chromium-launch.json')
cfg=json.loads(config.read_text()) if config.exists() else {}
options={'headless':True}
if os.environ.get('RISK_TEST_CHROMIUM'): options['executable_path']=os.environ['RISK_TEST_CHROMIUM']
elif cfg: options.update(executable_path=cfg.get('path'),args=cfg.get('args',[]))
with sync_playwright() as pw:
 browser=pw.chromium.launch(**options)
 context=browser.new_context(viewport={'width':844,'height':390},device_scale_factor=1,has_touch=True,is_mobile=True)
 page=context.new_page()
 errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 def log(*parts): print(*parts,flush=True)
 def state(): return page.evaluate('JSON.parse(localStorage.getItem("riskoralive:save:v1"))')
 def frame(): return page.frame_locator('iframe')
 def q(sel): return frame().locator(sel)
 def click(sel): q(sel).click(timeout=15000)
 def text(sel): return q(sel).inner_text(timeout=12000)
 def wait_game():
  page.wait_for_selector('iframe',timeout=20000);q('#world canvas').wait_for(timeout=40000)
  assert q('.fallback').count()==0,'WebGL fallback'
  page.wait_for_function('Boolean(localStorage.getItem("riskoralive:save:v1"))',timeout=15000)
 def screenshot(name): page.screenshot(path=f'.qa/{name}.png',timeout=30000)
 def fixture(x,z,modify=None):
  s=state()
  if modify:modify(s)
  s['player']={'x':x,'z':z}
  page.goto(url+'metadata.json',wait_until='domcontentloaded')
  page.evaluate('(s)=>localStorage.setItem("riskoralive:save:v1",JSON.stringify(s))',s)
  page.goto(url,wait_until='domcontentloaded');wait_game();page.wait_for_timeout(500)
 def near(x,z,expected=None):
  fixture(x,z);click('#interact');q('#modal:not([hidden])').wait_for(timeout=15000)
  name=text('#modal-title')
  if expected: assert expected in name, f'Expected {expected}, got {name} at {(x,z)}'
  return name
 def select_tool(mode):
  click('#tool-button');click(f'[data-tool-mode="{mode}"]')
 def action(id):click(f'[data-action-id="{id}"]')
 def close():click('#close')
 def menu(id):click('#menu-button');click('#'+id)
 try:
  page.goto(url,wait_until='domcontentloaded');click('#look-apply');wait_game()
  page.wait_for_timeout(1300)
  assert state()['version']==3 and state()['coins']==145 and state()['tools']['hoe']==0
  assert len(state()['plots'])==18 and not any(p['tilled'] for p in state()['plots'])
  screenshot('world-landscape')
  coverage=frame().locator('body').evaluate("""() => {
    const els=[...document.querySelectorAll('.hud-pill,.quick-actions button,.joystick')];
    return els.reduce((n,e)=>{const r=e.getBoundingClientRect();return n+r.width*r.height},0)/(innerWidth*innerHeight)
  }""")
  assert coverage<.12,f'HUD uses {coverage:.1%} of landscape'
  log('Landscape HUD coverage:',round(coverage*100,1),'%, WebGL available')
  # Movement through the entry point; no direct engine invocation.
  old=state()['player'];page.frames[-1].evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'d',bubbles:true}))")
  page.wait_for_timeout(850);page.frames[-1].evaluate("window.dispatchEvent(new KeyboardEvent('keyup',{key:'d',bubbles:true}))")
  page.wait_for_timeout(2300)
  moved=state()['player'];assert abs(moved['x']-old['x'])+abs(moved['z']-old['z'])>.09,'keyboard movement'
  log('Movement and save passed')
  # The hardware shop and seed shop are separate physical NPCs.
  log('Shop:',near(-12.2,-8.05,'Роуэн'))
  action('tool:buy:hoe');action('tool:buy:wateringCan')
  assert state()['tools']['hoe']==1 and state()['tools']['wateringCan']==1
  assert state()['inventory']['seeds']==0
  close()
  log('Seeds:',near(4.6,-4.75,'Мира'))
  action('buy:seeds');assert state()['inventory']['seeds']>0;close()
  # Direct tool mode: land is initially bare and manually worked.
  fixture(-5,2.25);select_tool('till');click('#interact');page.wait_for_timeout(550)
  assert state()['plots'][0]['tilled'] is True and state()['plots'][0]['crop'] is None,'manual till'
  select_tool('turnip');click('#interact');page.wait_for_timeout(500);assert state()['plots'][0]['crop']=='turnip','plant'
  select_tool('water');click('#interact');page.wait_for_timeout(550);assert state()['plots'][0]['watered'] is True,'water'
  screenshot('farm-landscape');log('Manual till, plant, water passed')
  # Map and scheduled NPC status.
  menu('map');assert q('.map-card svg').count()==1;screenshot('map-landscape');close()
  # Actual dice selection, confirmation and currency settlement.
  log('Tavern:',near(6,5.75,'Финн'))
  before=state()['coins'];action('duel:10');q('[data-action="cancel"]').wait_for()
  assert state()['coins']==before-10;click('[data-action="cancel"]')
  assert state()['coins']==before
  click('#interact');q('#modal:not([hidden])').wait_for();action('duel:10');click('[data-action="start"]')
  q('.roa-roll-overlay').wait_for(timeout=15000);q('[data-roll="confirm"]:not(:disabled)').wait_for(timeout=15000)
  click('.roa-roll-die[data-die-index="0"]');assert q('.roa-roll-die[data-die-index="0"]').get_attribute('data-selected')=='true'
  click('[data-roll="reroll"]');q('[data-roll="confirm"]:not(:disabled)').wait_for(timeout=15000);screenshot('dice-landscape')
  assert q('[data-roll="reroll"]').is_disabled()
  click('[data-roll="confirm"]');q('.roa-roll-overlay').wait_for(state='detached',timeout=15000)
  q('.roa-c-board').wait_for();screenshot('cards-landscape')
  # Ensure an enabled action can be used without scrolling the card board.
  strike=q('[data-action="strike"]');strike.wait_for();assert strike.is_enabled()
  box=strike.bounding_box();assert box['y']+box['height']<=390+2,'card action offscreen'
  strike.click();click('[data-action="forfeit"]');click('[data-action="forfeit-confirm"]');click('[data-action="finish"]')
  assert state()['coins']==before-10 and state()['pendingDuel'] is None
  log('Card portraits, selected reroll, combat and settlement passed')
  # Buy a rod from the fisherman, not the tool shop.
  log('Rod:',near(20.3,10.2,'Орен'))
  action('tool:buy:fishingRod');assert state()['tools']['fishingRod']==1;close()
  near(6.6,.1)
  action('fish');q('.roa-fish-overlay').wait_for();click('[data-fish="cancel"]')
  assert q('.roa-fish-overlay').count()==0
  click('#interact');q('#modal:not([hidden])').wait_for();before_energy=state()['energy'];before_fish=state()['inventory']['fish']
  action('fish');click('[data-fish="start"]');q('[data-fish="reel"]').wait_for();screenshot('fishing-landscape')
  click('[data-fish="abort"]')
  q('.roa-fish-overlay').wait_for(state='detached',timeout=15000)
  assert state()['energy']<before_energy and state()['inventory']['fish']==before_fish
  log('Fishing cancellation and failure accounting passed')
  # Check daily NPC absence without touching any real save.
  fixture(0,0,lambda s:s.update(minute=18*60+30))
  menu('villagers');res=text('#modal-content')
  assert 'Роуэн' in res and 'Гуляет' in res and 'На работе' in res
  screenshot('villagers-evening');close()
  fixture(0,0,lambda s:s.update(minute=23*60+15))
  menu('villagers');res=text('#modal-content');assert res.count('Дома · недоступен')==6;close()
  log('NPC shop work/leisure/home schedule passed')
  fixture(-16,-13,lambda s:s.update(day=28*3+1,minute=8*60))
  screenshot('winter-forest')
  # Portrait layout after moving to village. Skin is compact in both orientations.
  fixture(0,0,lambda s:s.update(day=1,minute=8*60))
  page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(1000)
  screenshot('world-portrait')
  controls=q('.quick-actions').bounding_box();assert controls['x']+controls['width']<=391
  assert state()['plots'][0]['watered'] is True,'save preserved after reload'
  assert not errors,errors
  log('PASS: integrated Expo WebGL, HUD, shops, manual farming, map, cards/dice, fishing, daily NPC schedules and persistent save; no uncaught browser errors.')
 except BaseException as e:
  log('FAILED:',repr(e))
  log('Browser errors:',errors)
  with contextlib.suppress(Exception):screenshot('failure')
  raise
 finally:
  browser.close();server.shutdown()

