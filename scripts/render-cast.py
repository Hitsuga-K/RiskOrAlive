from pathlib import Path
import os, sys, subprocess
from playwright.sync_api import sync_playwright
base=Path('.qa').resolve()
base.mkdir(exist_ok=True)
subprocess.run(['node_modules/.bin/esbuild','scripts/render-cast.js','--bundle','--outfile=.qa/render-dist.js'],check=True)
(base/'render.html').write_text('<!doctype html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}canvas{display:block}</style><script defer src="render-dist.js"></script>')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('RISK_TEST_CHROMIUM'),args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],headless=True)
 for views in sys.argv[1:] or ['gallery-front','gallery-three','gallery-back','gallery-walk','gallery-catalog']:
  gallery=views.startswith('gallery')
  page=b.new_page(viewport=dict(width=2240 if gallery else 660*len(views.split('-')[1:]),height=740 if gallery else 960))
  page.on('pageerror',lambda e: print(e,flush=True))
  page.on('console',lambda msg:print(msg.text,flush=True) if msg.type in ['error','warning'] else None)
  page.goto((base/'render.html').as_uri()+'?'+views)
  page.wait_for_function('window.ready===true',timeout=20000)
  page.screenshot(path=str(base/f'{views}.png'))
  print(views,page.evaluate('window.stats'),flush=True)
  page.close()
 b.close()

