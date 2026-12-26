#!/usr/bin/env python3
"""Package source only (no dependencies, browser profiles, caches, or player data)."""
from pathlib import Path
import hashlib,json,subprocess,sys,zipfile
root=Path(__file__).resolve().parents[1]
version=json.loads((root/'package.json').read_text(encoding='utf-8'))['version']
output=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root.parent
output.mkdir(parents=True,exist_ok=True)
base=['App.js','app.json','index.js','package.json','package-lock.json','README.md','QA.md','START_EXPO_GO.cmd','START_RISK_OR_ALIVE.cmd','.gitignore']
files=[root/x for x in base if (root/x).is_file()]
for folder in ['game','assets','tests','scripts']:
 for p in (root/folder).rglob('*'):
  if p.is_file() and '__pycache__' not in p.parts and not p.name.endswith('.pyc'):files.append(p)
files=sorted(set(files),key=lambda path:path.relative_to(root).as_posix())
manifest='\n'.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.relative_to(root).as_posix() for p in files)+'\n'
(root/'MANIFEST.sha256').write_text(manifest,encoding='utf-8')
archive=output/f'RiskOrAlive_v{version}_source.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=7) as z:
 for p in files+[root/'MANIFEST.sha256']:z.write(p,p.relative_to(root).as_posix())
with zipfile.ZipFile(archive) as z:
 assert z.testzip() is None
 assert all(not x.startswith(('node_modules/','.qa/','.npm-cache/','.expo/')) for x in z.namelist())
 for line in manifest.splitlines():
  digest,name=line.split('  ',1);assert hashlib.sha256(z.read(name)).hexdigest()==digest,name
preview=output/f'RiskOrAlive_v{version}_preview.html'
subprocess.run(['node','--input-type=module','-e','import {writeFileSync} from "node:fs"; import html from "./game/bundle.generated.js";writeFileSync(process.argv[1],html,"utf8")',str(preview)],cwd=root,check=True)
for path in [archive,preview]:print(path.name,path.stat().st_size,hashlib.sha256(path.read_bytes()).hexdigest())
