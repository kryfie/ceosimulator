import {INDUSTRIES,DIFFICULTIES,EVENTS,FEEDBACK} from '../public/js/data.js';
export const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const eventCodes=new Set(EVENTS.flatMap(e=>e.choices.map((_,i)=>e.id+':'+i)));
const actionCodes=new Set(['contract:accepted','contract:rejected','negotiate:accepted','negotiate:counter','negotiate:lost','finance:withdraw','finance:inject','finance:loan','finance:followup_paid','finance:followup_delayed','team:part','team:full','team:dismiss','upgrade:equipment','upgrade:automation','upgrade:process','upgrade:backup','upgrade:specialize','sales:channel_0','sales:channel_1','sales:channel_2','career:resign','contract:extension_agreed','contract:extension_refused','contract:subcontract','contract:notice','contract:agreement','contract:agreement_refused','contract:breach','finance:manual_paid','finance:manual_delayed','policy:materials_lean','policy:materials_standard','policy:materials_premium','policy:workspace_lean','policy:workspace_standard','policy:workspace_premium','policy:marketing_none','policy:marketing_standard','policy:marketing_premium']);
const codes={start:new Set(['new','resume','continue']),turn:new Set(['end']),timing:new Set(['under_1m','1_3m','3_10m','10m_plus']),end:new Set(['private_cash','company_cash','goal_met','goal_unmet']),event:eventCodes,action:actionCodes,feedback:new Set(Object.keys(FEEDBACK)),error:new Set(['ui_error','promise_error'])};
export function validEvent(e){
 if(!e||typeof e!=='object'||Array.isArray(e))return false;
 if(Object.keys(e).length!==8||!['event_id','run_id','version','industry','difficulty','week','type','code'].every(k=>Object.hasOwn(e,k)))return false;
 return typeof e.event_id==='string'&&UUID.test(e.event_id)&&typeof e.run_id==='string'&&UUID.test(e.run_id)&&typeof e.version==='string'&&/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(e.version)&&Object.hasOwn(INDUSTRIES,e.industry)&&Object.hasOwn(DIFFICULTIES,e.difficulty)&&Number.isInteger(e.week)&&e.week>=1&&e.week<=5200&&Object.hasOwn(codes,e.type)&&typeof e.code==='string'&&codes[e.type].has(e.code);
}
export function sameOrigin(request){
 const origin=request.headers.get('Origin');return !origin||origin===new URL(request.url).origin;
}
export async function readJson(request,max=35000){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new Error('Expected JSON');
 if(Number(request.headers.get('content-length')||0)>max)throw new Error('Too large');
 const reader=request.body?.getReader();if(!reader)throw new Error('Empty body');
 const decoder=new TextDecoder();let length=0,text='';
 try{
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();throw new Error('Too large');}text+=decoder.decode(value,{stream:true});}
  text+=decoder.decode();return JSON.parse(text);
 }finally{reader.releaseLock();}
}
export async function authorized(request,env){
 const secret=env.ADMIN_TOKEN,auth=request.headers.get('authorization')||'';
 if(typeof secret!=='string'||secret.length<32||!auth.startsWith('Bearer ')||auth.length>1024)return false;
 const bytes=x=>new TextEncoder().encode(x);
 const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',bytes(auth.slice(7))),crypto.subtle.digest('SHA-256',bytes(secret))]);
 const x=new Uint8Array(a),y=new Uint8Array(b);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
export function utcPeriod(now=new Date()){
 const end=new Date(now);end.setUTCHours(0,0,0,0);const start=new Date(end);start.setUTCDate(start.getUTCDate()-7);
 return {start:Math.floor(start.getTime()/1000),end:Math.floor(end.getTime()/1000),startDate:start.toISOString().slice(0,10),endDate:end.toISOString().slice(0,10)};
}
