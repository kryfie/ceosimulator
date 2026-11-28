import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../public/js/engine.js';
import {RiskAgent,ownerPlanEffects,ownerCapacity,staffCapacity,staffEffectiveCapacity,HRAgent} from '../public/js/agents.js';
import {adminEffects} from '../public/js/policies.js';
const zero={sales:0,delivery:0,learning:0,admin:0,rest:0,overtime:false};
const make=()=>Object.assign(newGame({industry:'cleaning',seed:42}),{employment:'fulltime',skills:50,energy:78,ownerPenalty:0,staffPenalty:0,rng:12345});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('forecast is read-only, matches the actual deterministic RiskAgent calculation',()=>{
 const s=make(),p={...zero,delivery:28,learning:2,admin:2,rest:6},before=JSON.stringify(s);
 const forecast=ownerPlanEffects(s,p);
 assert.equal(JSON.stringify(s),before);
 near(forecast.learningGain,1.1);near(forecast.energy,82.631);near(forecast.skills,51.1);
 assert.equal(forecast.used,32);
 RiskAgent.turn(s,p);
 near(s.energy,forecast.energy);near(s.skills,forecast.skills);
});
test('zeroing rest, overtime, idle time and energy boundaries preserve existing mechanics',()=>{
 const s=make();
 near(ownerPlanEffects(s,{...zero,delivery:40}).energy,72.031);
 near(ownerPlanEffects(s,{...zero,delivery:40,overtime:true}).energy,66.031);
 near(ownerPlanEffects(s,{...zero,delivery:10}).energy,80);
 s.energy=47;let e=ownerPlanEffects(s,{...zero,delivery:40});
 assert.equal(e.capacityFactor,.85);assert.equal(e.higherCostRisk,false);
 s.energy=30;e=ownerPlanEffects(s,{...zero,delivery:34,overtime:true});
 assert.equal(e.capacityFactor,.7);assert.equal(e.higherCostRisk,true);
 s.energy=e.energy;assert.equal(ownerCapacity(s),28);
});
test('cap at 100; zeroing learning retains acquired skills',()=>{
 const s=make();s.skills=99.8;s.energy=100;
 const e=ownerPlanEffects(s,{...zero,learning:2,admin:3,rest:6});
 assert.equal(e.skills,100);assert.equal(e.energy,100);assert.ok(e.energyPotential>0);
 assert.equal(ownerPlanEffects(s,zero).skills,99.8);
 s.skills=100;assert.equal(ownerPlanEffects(s,{...zero,learning:2}).skills,100);
});
test('administration thresholds, consumed hours and team penalties match real turn',()=>{
 const s=make();s.employees=Array.from({length:3},(_,i)=>({id:'E'+i,pay:560,hours:16,morale:75}));
 let p={...zero,admin:4};
 assert.deepEqual(adminEffects(s,p),{available:4,required:4,teamLoss:0,paymentBonus:.06,skillBonus:.5,teamPenalty:false,moraleDelta:1,manualContacts:4,reputationRisk:false});
 s.adminUsed=2;assert.equal(adminEffects(s,p).skillBonus,0);
 assert.equal(adminEffects(s,p).paymentBonus,.06);
 assert.equal(adminEffects(s,p).teamPenalty,true);
 assert.equal(staffEffectiveCapacity(s,p),Math.round(staffCapacity(s)*.7));
 const staff=staffEffectiveCapacity(s,p);assert.equal(HRAgent.turn(s,p),staff);assert.equal(s.employees[0].morale,73);
 s.adminUsed=4;assert.equal(adminEffects(s,p).paymentBonus,0);
 assert.equal(adminEffects(s,p).moraleDelta,-2);assert.equal(adminEffects(s,p).reputationRisk,true);
 assert.equal(adminEffects(s,p).manualContacts,0);
});
