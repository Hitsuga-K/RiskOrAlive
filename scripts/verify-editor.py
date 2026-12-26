"""Touch, 3D redraw, save and restore checks via the exported Expo UI."""
from pathlib import Path
import os,sys,threading,http.server,functools,json,hashlib
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
out=ROOT/'.qa'/'studio'
out.mkdir(parents=True,exist_ok=True)
web=Path(sys.argv[1] if len(sys.argv)>1 else 'dist').resolve()
html=Path(sys.argv[2] if len(sys.argv)>2 else '../RiskOrAlive_v0.2.2_preview.html').resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(web)))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('RISK_TEST_CHROMIUM'),args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],headless=True)
 errors=[]
 for direct in [False,True]:
  p=b.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,locale='ru-RU')
  p.set_default_timeout(90000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
  cdp=p.context.new_cdp_session(p)
  root=p if direct else p.frame_locator('iframe')
  q=root.locator
  def shot(name):
   p.screenshot(path=str(out/(name+'.png')));print('shot',name,flush=True)
  def tap(sel):q(sel).tap()
  def state():return p.evaluate("JSON.parse(localStorage.getItem('riskoralive:save:v1'))")
  def tab(i):tap(f'[data-tab="{i}"]')
  def digest():
   data=q('#look-stage canvas').evaluate("""async c=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return c.toDataURL()}""")
   return hashlib.sha256(data.encode()).hexdigest()
  def drag(sel,pts):
   r=q(sel).bounding_box()
   for i,(x,y) in enumerate(pts):
    cdp.send('Input.dispatchTouchEvent',dict(type='touchStart' if i==0 else 'touchMove',touchPoints=[dict(x=r['x']+r['width']*x,y=r['y']+r['height']*y,id=1)]))
   cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  try:
   p.goto(html.as_uri() if direct else f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded')
   q('#look-stage canvas').wait_for()
   p.wait_for_timeout(550)
   if direct:
    tap('#look-apply');q('#world canvas').wait_for();p.wait_for_timeout(1400)
    assert state()['appearance']['outfit']==0
    shot('preview-default')
    print('PASS standalone default',flush=True)
    continue
   shot('start')
   tap('[data-cut="3"]');tap('[data-dye="6"]');tab(3)
   variants=set()
   for i in range(6):
    tap(f'[data-outfit="{i}"]');variants.add(digest())
   assert len(variants)==6,variants
   shot('catalog')
   p.set_viewport_size(dict(width=844,height=390))
   tab(1);tap('[data-ink="5"]')
   before=digest()
   drag('#look-pad',[(.24,.51),(.38,.37),(.51,.59),(.61,.32),(.75,.52)])
   after=digest()
   assert before!=after,'fringe did not update WebGL'
   tap('#look-erase');drag('#look-pad',[(.51,.59),(.5,.52)]);assert digest()!=after
   tap('#look-undo');assert digest()==after
   shot('fringe')
   tab(2);tap('#look-brush');tap('[data-ink="9"]');base=digest()
   tap('#look-clear');assert digest()!=base
   tap('#look-reset');assert digest()==base
   drag('#look-pad',[(.11,.71),(.17,.73),(.23,.71)])
   drag('#look-pad',[(.77,.71),(.83,.73),(.89,.71)])
   face=digest();assert face!=base
   shot('face')
   drag('#look-stage',[(.4,.4),(.52,.4),(.61,.4)])
   assert digest()!=face
   tap('#look-apply');q('#world canvas').wait_for()
   p.wait_for_timeout(1400);saved=state()
   look=saved['appearance']
   assert (look['cut'],look['dye'],look['outfit'])==(3,6,5)
   assert len(look['fringe']['strokes'])==1 and len(look['face']['strokes'])==2
   shot('custom-world')
   p.reload(wait_until='domcontentloaded');q('#world canvas').wait_for()
   assert state()['appearance']==look and not q('#atelier').count()
   tap('#menu-button');tap('#appearance');tab(2);assert digest()==face
   p.set_viewport_size(dict(width=390,height=844));shot('restored')
   tap('#look-clear');tap('#look-cancel');assert state()['appearance']==look
   tap('#menu-button');tap('#appearance');tab(3);tap('[data-outfit="2"]');tap('#look-apply')
   assert state()['appearance']['outfit']==2 and state()['coins']==saved['coins'] and state()['day']==saved['day']
   assert state()['appearance']['face']==look['face']
   print('PASS touch strokes, erase, undo, clear/reset, turn, six 3D kits, restore, cancel, progress',flush=True)
  except Exception:
   print('errors',errors,flush=True);shot('failure');raise
  finally:p.close()
 assert not errors,errors
 b.close()
server.shutdown()

