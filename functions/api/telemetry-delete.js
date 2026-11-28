import {json,UUID,readJson,sameOrigin} from '../../server/shared.js';
export async function onRequestPost({request,env}){
 if(!env.DB)return json({error:'Analytics unavailable'},503);
 if(!sameOrigin(request))return json({error:'Origin rejected'},403);
 let body;try{body=await readJson(request,1024);}catch{return json({error:'Invalid request'},400);}
 if(!body||Object.keys(body).length!==1||typeof body.run_id!=='string'||!UUID.test(body.run_id))return json({error:'Invalid run ID'},400);
 try{
  // The random run ID acts as a deletion capability held in the player's local save.
  await env.DB.prepare('DELETE FROM game_events WHERE run_id=?').bind(body.run_id).run();
  return json({ok:true});
 }catch{return json({error:'Storage unavailable'},503);}
}
