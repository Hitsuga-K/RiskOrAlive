import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';
const all=Object.entries(networkInterfaces()).flatMap(([name,entries])=>(entries||[]).filter(x=>x.family==='IPv4'&&!x.internal&&!x.address.startsWith('169.254.')).map(x=>({...x,name})));
const wifi=all.find(x=>/wi.?fi|wireless|беспровод/i.test(x.name));const lan=wifi||all.find(x=>!/vpn|virtual|tun|tap|loopback/i.test(x.name));
if(lan)console.log('Expo Go LAN: exp://'+lan.address+':8081');
const env={...process.env,...(lan?{REACT_NATIVE_PACKAGER_HOSTNAME:lan.address}:{}),EXPO_NO_TELEMETRY:'1'};
const child=spawn(process.execPath,['node_modules/expo/bin/cli','start','--go','--lan','--port','8081'],{env,stdio:'inherit'});child.on('exit',code=>process.exitCode=code||0);

