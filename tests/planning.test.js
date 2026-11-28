import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,act,endTurn,ownerCapacity,planTotal} from '../public/js/engine.js';
import {deadlineFor,projectSchedule,planCapacity,alleviate,salesForecast} from '../public/js/planning.js';
import {CustomerAgent,HRAgent} from '../public/js/agents.js';
import {parseSave,serialize} from '../public/js/storage.js';
const zero={sales:0,delivery:0,learning:0,admin:0,rest:0,overtime:false};
function game(){const s=newGame({industry:'cleaning',seed:53});s.week=3;s.skills=0;s.efficiency=0;s.staffPenalty=0;return s;}
function contract(s,hours,duration,cycles=1){
 const l=s.leads.find(x=>x.status==='open');Object.assign(l,{hours,duration,cycles,kind:cycles>1?'legacy':'oneoff'});act(s,'accept',{id:l.id});return s.contracts.at(-1);
}
test('duration includes the signing week; payment delay is counted from completion',()=>{
 const s=game(),c=contract(s,12,3);
 assert.equal(c.deadline,5);assert.equal(deadlineFor(3,1),3);assert.equal(deadlineFor(3,3),5);
 let f=projectSchedule(s,{...zero,delivery:4},null,3);assert.deepEqual(f.rows.map(r=>r.shortfall),[0,0,0]);assert.equal(f.completions[0].week,5);
 for(let w=3;w<=5;w++){s.week=w;CustomerAgent.deliver(s,{delivery:4},0);}
 assert.equal(c.status,'complete');assert.equal(s.invoices[0].firstDue,5+c.pay);
});
test('capacity forecast matches actual first-turn delivery and oldest-deadline priority; read-only',()=>{
 const s=game();const a=contract(s,14,1),b=contract(s,12,1);contract(s,16,2);
 s.employees=[{id:'E1',hours:16,morale:75,pay:560}];const p={...zero,delivery:10,admin:0};
 const before=JSON.stringify(s),forecast=projectSchedule(s,p,null,4),r=forecast.rows[0];
 assert.equal(JSON.stringify(s),before);
 const cap=planCapacity(s,p);assert.equal(cap.staff,11);assert.equal(cap.delivery,21);
 assert.equal(r.dueHours,26);assert.equal(r.shortfall,5);assert.equal(r.missed[0].id,b.id);
 const staff=HRAgent.turn(s,p),used=CustomerAgent.deliver(s,p,staff);
 assert.equal(used,r.used);assert.equal(a.status,'complete');assert.equal(b.remaining,5);
});
test('forecast includes recurrence, release dates and a prospective contract without mutating actual state',()=>{
 const s=game(),c=contract(s,6,1,3),p={...zero,delivery:8};
 const f=projectSchedule(s,p,null,4);
 assert.deepEqual(f.completions.map(x=>[x.id,x.cycle,x.week]),[[c.id,1,3],[c.id,2,4],[c.id,3,5]]);
 const extra={id:'candidate',hours:6,service:'Test',duration:1,cycles:1};
 const withOffer=projectSchedule(s,p,extra,4);
 assert.equal(withOffer.rows[0].shortfall,4);assert.equal(s.contracts.length,1);assert.equal(c.remaining,6);
});
test('rebalance uses unallocated owner time then sales, forecasts fewer leads and preserves other hours',()=>{
 const s=game();contract(s,12,1);s.demand=1;s.reputation=20;
 const p={...zero,sales:8,delivery:4,admin:2,learning:1,rest:1};
 const free=ownerCapacity(s)-planTotal(p);const fixed=alleviate(s,p);
 assert.equal(fixed.delivery,12);assert.equal(fixed.sales,8-Math.max(0,8-free));assert.equal(fixed.admin,p.admin);
 assert.ok(planTotal(fixed)<=ownerCapacity(s));assert.equal(projectSchedule(s,fixed,null,1).rows[0].shortfall,0);
 assert.ok(salesForecast(s,fixed).expected<salesForecast(s,p).expected);
});
test('forecast works for zero capacity and capped pipeline; no divide by zero',()=>{
 const s=game();contract(s,20,1);s.leads=Array.from({length:12},(_,i)=>({...s.leads[1],id:'extra'+i,status:'open',expires:s.week+2}));
 assert.equal(salesForecast(s,{...zero,sales:20}).max,0);
 const f=projectSchedule(s,zero);assert.equal(f.rows[0].capacity,0);assert.equal(f.rows[0].shortfall,20);
});
test('v1.0 saves remain readable and retain run ID, contracts and history; serialization upgrades version only',()=>{
 const s=game();contract(s,12,3);s.version='1.0.0';
 const old=JSON.stringify({format:'CEO_SIMULATOR',schema:1,version:'1.0.0',state:s});
 const restored=parseSave(old).state;assert.deepEqual(restored,s);
 const updated=parseSave(serialize(restored)).state;assert.equal(updated.version,'1.2.0');
 assert.deepEqual(updated,{...s,version:'1.2.0'});
});
test('weekly history captures capacity, required hours and actual delivery shortage',()=>{
 const s=game();act(s,'event',{index:0});contract(s,20,1);
 const p={...zero,delivery:4};const expected=projectSchedule(s,p,null,1).rows[0];
 assert.ok(endTurn(s,p).ok);const h=s.history.at(-1);
 assert.equal(h.deliveryCapacity,expected.capacity);assert.equal(h.delivered,expected.used);assert.equal(h.dueHours,expected.dueHours);assert.equal(h.shortfall,expected.shortfall);
});
