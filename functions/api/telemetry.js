import {json,validEvent,readJson,sameOrigin} from '../../server/shared.js';
export async function onRequestPost({request,env}){
 if(!env.DB)return json({error:'Analytics unavailable'},503);
 if(!sameOrigin(request))return json({error:'Origin rejected'},403);
 let body;try{body=await readJson(request);}catch{return json({error:'Invalid JSON or request size'},400);}
 if(!body||Object.keys(body).length!==1||!Array.isArray(body.events)||body.events.length<1||body.events.length>30||!body.events.every(validEvent))return json({error:'Invalid event schema'},400);
 const unique=new Map(body.events.map(e=>[e.event_id,e]));
 const events=[...unique.values()],runs=[...new Set(events.map(e=>e.run_id))];
 try{
   // Soft application limit. Add Cloudflare edge rate-limiting for a public rollout.
   for(const run of runs){
     const row=await env.DB.prepare('SELECT COUNT(*) AS count FROM game_events WHERE run_id=? AND received_at>=unixepoch()-86400').bind(run).first();
     if(Number(row?.count||0)>=500)return json({error:'Rate limit'},429);
   }
   const stmts=events.map(e=>env.DB.prepare('INSERT OR IGNORE INTO game_events(event_id,run_id,version,industry,difficulty,week,type,code) VALUES(?,?,?,?,?,?,?,?)').bind(e.event_id,e.run_id,e.version,e.industry,e.difficulty,e.week,e.type,e.code));
   await env.DB.batch(stmts);
   return json({ok:true,accepted:events.length});
 }catch{return json({error:'Analytics storage unavailable'},503);}
}
