import {VERSION,FEEDBACK} from './data.js';
const OPT='ceo-analytics-consent-v1',QUEUE='ceo-analytics-queue-v1';
let memory=false,busy=false,timer=null;
function storageGet(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function storageSet(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
export const optedIn=()=>storageGet(OPT,memory)===true;
export function setConsent(value){memory=!!value;storageSet(OPT,memory);if(!memory){storageSet(QUEUE,[]);if(timer)clearTimeout(timer);}}
export function record(s,type,code){
  if(!optedIn()||!s||!globalThis.crypto?.randomUUID)return;
  const queue=storageGet(QUEUE,[]);
  if(!Array.isArray(queue))return;
  queue.push({event_id:crypto.randomUUID(),run_id:s.id,version:VERSION,industry:s.industry,difficulty:s.difficulty,week:Math.min(s.week,5200),type,code});
  storageSet(QUEUE,queue.slice(-250));
  clearTimeout(timer);timer=setTimeout(flush,700);
}
export async function flush(){
  if(!optedIn()||busy)return;
  const queue=storageGet(QUEUE,[]);if(!Array.isArray(queue)||!queue.length)return;
  const events=queue.slice(0,30);busy=true;
  try{
    const r=await fetch('/api/telemetry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({events}),keepalive:true});
    if(r.ok||r.status===400){const ids=new Set(events.map(x=>x.event_id));storageSet(QUEUE,storageGet(QUEUE,[]).filter(x=>!ids.has(x.event_id)));}
  }catch{}finally{busy=false;}
}
export async function eraseRun(s){
  if(!s?.id)return false;
  // Avoid racing an in-flight write after consent was retracted.
  for(let i=0;i<50&&busy;i++)await new Promise(resolve=>setTimeout(resolve,100));
  if(busy)return false;
  try{const r=await fetch('/api/telemetry-delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({run_id:s.id})});return r.ok;}catch{return false;}
}
export function feedback(s,code){if(Object.hasOwn(FEEDBACK,code)){record(s,'feedback',code);return true;}return false;}
window.addEventListener('online',flush);
window.addEventListener('pagehide',flush);
