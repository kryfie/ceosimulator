import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {validEvent,authorized,utcPeriod} from '../server/shared.js';
import {onRequestPost as insert} from '../functions/api/telemetry.js';
import {onRequestPost as remove} from '../functions/api/telemetry-delete.js';
import {onRequestPost as generate,onRequestGet as latest,buildReport} from '../functions/api/admin/report.js';
const token='A-strong-test-token-that-is-at-least-32-chars';
function setup(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync(new URL('../migrations/0001_analytics.sql',import.meta.url),'utf8'));
 const DB={prepare(sql){let bindings=[];const stmt=sqlite.prepare(sql);const obj={bind(...params){bindings=params;return obj;},async first(){return stmt.get(...bindings)||null;},async all(){return {results:stmt.all(...bindings).map(x=>({...x}))};},async run(){return stmt.run(...bindings);}};return obj;},async batch(statements){return Promise.all(statements.map(x=>x.run()));}};
 return {sqlite,env:{DB,ADMIN_TOKEN:token}};
}
function evt(opts={}){return {event_id:crypto.randomUUID(),run_id:crypto.randomUUID(),version:'1.0.0',industry:'digital',difficulty:'normal',week:1,type:'start',code:'new',...opts};}
function req(path,body,auth='',origin='https://game.example'){
 const h={Origin:origin};if(body!==undefined)h['content-type']='application/json';if(auth)h.Authorization='Bearer '+auth;
 return new Request('https://game.example'+path,{method:'POST',headers:h,...(body!==undefined?{body:JSON.stringify(body)}:{})});
}
test('validation rejects PII keys, free text, unknown event ids, invalid format',()=>{
 assert.ok(validEvent(evt()));assert.equal(validEvent(evt({name:'personal'})),false);assert.equal(validEvent(evt({code:'email@example.org'})),false);assert.equal(validEvent(evt({type:'event',code:'landing:0'})),true);assert.equal(validEvent(evt({week:0})),false);
});
test('telemetry deduplicates retries, rejects cross-origin and malformed data',async()=>{
 const {sqlite,env}=setup(),e=evt();
 for(let i=0;i<2;i++){const r=await insert({request:req('/api/telemetry',{events:[e]}),env});assert.equal(r.status,200);}
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM game_events').get().n,1);
 assert.equal((await insert({request:req('/api/telemetry',{events:[{...e,privateCash:2000}]}),env})).status,400);
 assert.equal((await insert({request:req('/api/telemetry',{events:[e]},'','https://bad.example'),env})).status,403);
 assert.equal((await insert({request:req('/api/telemetry',{events:[e]}),env:{}})).status,503);
 sqlite.close();
});
test('admin reports require token; aggregate report and retention work',async()=>{
 const {sqlite,env}=setup(),run=crypto.randomUUID(),period=utcPeriod();
 for(const e of [evt({run_id:run}),evt({run_id:run,type:'turn',code:'end',week:2}),evt({run_id:run,type:'event',code:'landing:0',week:2}),evt({run_id:run,type:'end',code:'company_cash',week:3})]){
  sqlite.prepare('INSERT INTO game_events(event_id,run_id,version,industry,difficulty,week,type,code,received_at) VALUES(?,?,?,?,?,?,?,?,?)').run(e.event_id,e.run_id,e.version,e.industry,e.difficulty,e.week,e.type,e.code,period.start+10);
 }
 assert.equal((await generate({request:req('/api/admin/report',undefined,'wrong'),env})).status,401);
 assert.equal((await latest({request:new Request('https://game.example/api/admin/report'),env})).status,401);
 const old=evt();sqlite.prepare('INSERT INTO game_events(event_id,run_id,version,industry,difficulty,week,type,code,received_at) VALUES(?,?,?,?,?,?,?,?,?)').run(old.event_id,old.run_id,old.version,old.industry,old.difficulty,old.week,old.type,old.code,period.start-100*86400);
 const r=await generate({request:req('/api/admin/report',undefined,token),env});assert.equal(r.status,200);const report=await r.json();assert.equal(report.summary.active_runs,1);assert.equal(report.summary.turn_events,1);assert.equal(report.summary.bankrupt_runs,1);assert.ok(!JSON.stringify(report).includes(run));assert.equal(report.endingReasons[0].code,'company_cash');assert.equal(sqlite.prepare('SELECT count(*) AS n FROM game_events WHERE event_id=?').get(old.event_id).n,0);
 const last=await latest({request:new Request('https://game.example/api/admin/report',{headers:{Authorization:'Bearer '+token}}),env});assert.equal(last.status,200);assert.deepEqual(await last.json(),report);
 sqlite.close();
});
test('deletion removes only its requested pseudonymous run',async()=>{
 const {sqlite,env}=setup(),a=evt(),b=evt();
 await insert({request:req('/api/telemetry',{events:[a,b]}),env});
 assert.equal((await remove({request:req('/api/telemetry-delete',{run_id:a.run_id}),env})).status,200);
 assert.equal(sqlite.prepare('SELECT run_id FROM game_events').get().run_id,b.run_id);sqlite.close();
});
