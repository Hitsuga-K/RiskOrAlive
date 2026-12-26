import {spawn} from 'node:child_process';
const python=process.env.RISK_TEST_PYTHON||(process.platform==='win32'?'py':'python3');
const p=spawn(python,['scripts/smoke-web.py'],{stdio:'inherit'});
p.on('exit',code=>process.exitCode=code||0);

