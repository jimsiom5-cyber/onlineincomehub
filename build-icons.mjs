// Download icons only from the fixed directory during the build. No client tracking.
import {mkdir,writeFile} from 'node:fs/promises';
const domains = ["freecash.com","terramine.app","simcash.io","moneysmsapp.com","bytelixir.com","cashinstyle.com","earnapp.com","honeygain.com","attapoll.com","freedom24.com","bitget.com","earnlab.com","earnbitmoon.club","timebucks.com","surveyeah.com","earnably.com","tapnoon.com","redmonkey.app","splitdrop.com","idle-empire.com","gemsloot.com","luckywatch.pro","minepi.com","grass.io","emberfund.io","packetstream.io","traffmonetizer.com","uprock.com","addslice.com","earn.fm","loadteam.com","wipter.com","streamrecorder.io","brightvpn.com","revolut.com","payeer.com"];
await mkdir("app-icons",{recursive:true});
const queue=domains.slice();
async function download(domain){
 const candidates=[
 'https://www.google.com/s2/favicons?domain='+domain+'&sz=64',
 'https://icons.duckduckgo.com/ip3/'+domain+'.ico',
 'https://'+domain+'/favicon.ico'
 ];
 for(const url of candidates){
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(4200)});
   if(!r.ok||Number(r.headers.get('content-length'))>600000)continue;
   const bytes=Buffer.from(await r.arrayBuffer());
   if(bytes.length>600000||bytes.length<90)continue;
   const magic=bytes.toString('hex',0,4);
   if(!['89504e47','00000100','47494638','52494646'].includes(magic)&&!magic.startsWith('ffd8ff'))continue;
   if(url.includes('google.com')&&magic==='89504e47'&&bytes.readUInt32BE(16)<24)continue;
   return 'data:'+(magic==='00000100'?'image/x-icon':magic==='89504e47'?'image/png':magic==='47494638'?'image/gif':magic==='52494646'?'image/webp':'image/jpeg')+';base64,'+bytes.toString('base64')
  }catch{}
 }
 console.warn('No icon for',domain);return null
}
const icons={};
await Promise.all(Array.from({length:8},async()=>{while(queue.length){const d=queue.shift(),icon=await download(d);if(icon)icons[d]=icon}}));
await writeFile('app-icons/index.json',JSON.stringify(icons));
console.log(Object.keys(icons).length,'local icons');
