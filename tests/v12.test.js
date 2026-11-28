import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,act,endTurn,updatePlan,fitPlan,planTotal,ownerCapacity,monthlyReview} from '../public/js/engine.js';
import {CustomerAgent,CFOAgent,monthOf,newLead,deliveryCapacity,marketLeadEstimate} from '../public/js/agents.js';
import {costBreakdown,adminRemaining,mentorMode} from '../public/js/policies.js';
import {contractKind,contractType,subcontractCost,subcontractAvailable,breakFee,agreementFee,cancellationRefund,serviceName} from '../public/js/contracts.js';
import {projectSchedule} from '../public/js/planning.js';
import {parseSave,serialize} from '../public/js/storage.js';
import {validEvent} from '../server/shared.js';
const zero={sales:0,delivery:0,learning:0,admin:0,rest:0,overtime:false};
function game(week=9){
 const s=newGame({industry:'cleaning',difficulty:'easy',seed:53});
 s.week=week;s.skills=0;s.efficiency=0;s.ownerPenalty=0;s.staffPenalty=0;s.energy=100;s.companyCash=50000;
 s.event={id:'first-lead',resolved:true,choice:0};return s;
}
function sign(s,{hours=10,duration=1,kind='oneoff',cycles=kind==='weekly'?4:kind==='monthly'?3:1,...other}={}){
 const l=newLead(s,'local');Object.assign(l,{kind,cycles,hours,duration,price:1000,cost:200,advance:.3,pay:1,...other});
 assert.ok(act(s,'accept',{id:l.id}).ok);return s.contracts.at(-1);
}
test('new lead names and types are consistent: recurring business offers, one-off no renewal',()=>{
 const s=game(),kinds=new Set();
 for(let j=0;j<300;j++){
  const l=newLead(s,j%2?'private':'local');assert.ok(l);
  if(l.segment==='private')assert.equal(contractKind(l),'oneoff');
  if(l.kind==='weekly')assert.equal(l.duration,1);
  if(['monthly','ongoing'].includes(l.kind))assert.ok(l.duration<=4);
  assert.notEqual(l.service,'Stały kontrakt B2B');
  kinds.add(l.kind);l.status='rejected';
 }
 assert.deepEqual(kinds,new Set(['oneoff','weekly','monthly','ongoing']));
 assert.equal(serviceName({service:'Stały kontrakt B2B'}),'Obsługa klienta');
});
test('monthly 3 cycles spaced 4 weeks, weekly finite, and ongoing no finite cap; forecast matches real release dates',()=>{
 const s=game(),c=sign(s,{kind:'monthly'}),p={...zero,delivery:15};
 const f=projectSchedule(s,p,null,12);assert.deepEqual(f.completions.map(x=>x.week),[9,13,17]);
 const prev=s.companyCash;
 for(let w=9;w<=17;w++){s.week=w;CustomerAgent.deliver(s,p,0);if(w===9){assert.equal(c.nextCycle,13);assert.equal(c.status,'scheduled');}}
 assert.equal(c.status,'complete');assert.equal(c.completedCycles,3);assert.equal(s.invoices.length,3);assert.equal(s.companyCash,prev+200);
 const t=game(),weekly=sign(t,{kind:'weekly'});for(let w=9;w<=12;w++){t.week=w;CustomerAgent.deliver(t,p,0);}assert.equal(weekly.status,'complete');assert.equal(weekly.completedCycles,4);
 const u=game(),ongoing=sign(u,{kind:'ongoing'});for(let w=9;w<=25;w++){u.week=w;CustomerAgent.deliver(u,p,0);}assert.equal(ongoing.completedCycles,5);assert.equal(ongoing.status,'scheduled');assert.equal(ongoing.nextCycle,29);
});
test('late recurring completion moves next cycle forward without overlapping obligations',()=>{
 const s=game(),c=sign(s,{kind:'monthly',hours:12});s.week=14;
 CustomerAgent.deliver(s,{delivery:12},0);
 assert.equal(c.nextCycle,15);assert.equal(c.deadline,15);assert.equal(c.completedCycles,1);
});
test('notice blocks new cycles after four weeks, preserves started cycle and earlier invoices',()=>{
 const s=game(),c=sign(s,{kind:'ongoing'});
 const cash=s.companyCash;assert.ok(act(s,'notice_contract',{id:c.id}).ok);assert.equal(c.noticeEnd,13);assert.equal(s.companyCash,cash);
 assert.equal(act(s,'notice_contract',{id:c.id}).ok,false);
 assert.deepEqual(projectSchedule(s,{...zero,delivery:20},null,9).completions.map(x=>x.week),[9]);
 CustomerAgent.deliver(s,{delivery:20},0);assert.equal(c.status,'complete');assert.equal(s.invoices.length,1);
 const t=game(),weekly=sign(t,{kind:'weekly'});CustomerAgent.deliver(t,{delivery:20},0);
 assert.ok(act(t,'notice_contract',{id:weekly.id}).ok);
 for(let w=10;w<=13;w++){t.week=w;CustomerAgent.deliver(t,{delivery:20},0);}
 assert.equal(weekly.completedCycles,4);assert.equal(weekly.status,'complete');
});
test('termination charges exact penalty and refund for active, no refund of earlier completed cycle',()=>{
 const s=game(),c=sign(s),before=s.companyCash,rep=s.reputation;
 assert.ok(act(s,'break_contract',{id:c.id}).ok);assert.equal(s.companyCash,before-300-breakFee(c));assert.equal(c.remaining,0);assert.equal(c.status,'cancelled');assert.equal(s.reputation,Math.max(0,rep-10));assert.equal(act(s,'break_contract',{id:c.id}).ok,false);
 const t=game(),r=sign(t,{kind:'ongoing'});CustomerAgent.deliver(t,{delivery:20},0);
 const b=t.companyCash;assert.equal(cancellationRefund(r),0);assert.ok(act(t,'break_contract',{id:r.id}).ok);assert.equal(t.companyCash,b-breakFee(r));assert.equal(t.invoices.length,1);
});
test('mutual agreement can be accepted or refused, refused attempt does not tax cash; single try',()=>{
 for(const seed of [1,0xffffffff]){
   const s=game(),c=sign(s),before=s.companyCash;s.rng=seed;
   const r=act(s,'mutual_end',{id:c.id});assert.ok(r.ok);
   assert.equal(s.companyCash,c.status==='cancelled'?before-300-agreementFee(c):before);
   assert.equal(act(s,'mutual_end',{id:c.id}).ok,false);
 }
});
test('extension binds agreed new date, 5% discount only on current cycle and one attempt',()=>{
 const s=game(),c=sign(s,{kind:'monthly',duration:1});s.rng=1;
 assert.ok(act(s,'extend_contract',{id:c.id,weeks:2}).ok);assert.equal(c.deadline,11);assert.equal(c.cycleDiscount,.05);assert.equal(act(s,'extend_contract',{id:c.id,weeks:1}).ok,false);
 CustomerAgent.deliver(s,{delivery:20},0);assert.equal(s.invoices[0].original,650);s.week=13;CustomerAgent.deliver(s,{delivery:20},0);assert.equal(s.invoices[1].original,700);
});
test('outsourcing reduces remaining hours once, respects 24h/week and cash, settles at end only',()=>{
 const s=game(),c=sign(s,{hours:30}),before=s.companyCash;
 assert.equal(act(s,'subcontract',{id:c.id,hours:25}).ok,false);
 assert.ok(act(s,'subcontract',{id:c.id,hours:24}).ok);assert.equal(c.remaining,6);assert.equal(subcontractAvailable(s),0);assert.equal(s.companyCash,before-subcontractCost(c,24));assert.equal(s.invoices.length,0);
 assert.equal(act(s,'subcontract',{id:c.id,hours:1}).ok,false);CustomerAgent.deliver(s,{delivery:6},0);assert.equal(c.status,'complete');assert.equal(s.invoices.length,1);
});
test('manual reminder reserves admin hour without fee, lowers available coordination, no repeated reminder',()=>{
 const s=game();assert.ok(updatePlan(s,{...zero,admin:2,delivery:5}).ok);
 s.invoices.push({id:'F999',service:'Test',contractId:'K1',amount:500,original:500,due:9,firstDue:9,status:'open',delays:0,reliability:.9});
 const before=s.companyCash;s.rng=1;
 assert.ok(act(s,'followup',{id:'F999',method:'manual'}).ok);assert.equal(s.adminUsed,1);assert.equal(adminRemaining(s),1);assert.equal(s.companyCash,before+500);
 assert.equal(updatePlan(s,{...zero,admin:0}).ok,false);assert.equal(act(s,'followup',{id:'F999'}).ok,false);
 assert.ok(endTurn(s).ok);assert.equal(s.adminUsed,0);assert.equal(s.plan.admin,2);assert.equal(s.history.at(-1).adminUsed,1);
});
test('previous plan persists including honest unused time and overtime, can be fitted if capacity drops',()=>{
 const s=game(),p={...zero,delivery:8,sales:3,admin:2,rest:4,overtime:true};
 assert.ok(endTurn(s,p).ok);assert.deepEqual(s.plan,p);
 s.energy=10;s.ownerPenalty=12;s.adminUsed=2;const q=fitPlan(s,{...zero,delivery:19,sales:10,admin:3,rest:3});
 assert.equal(planTotal(q),ownerCapacity(s));assert.ok(q.admin>=2);assert.ok(q.delivery>q.sales);
});
test('queued cost changes cannot avoid costs or change accepted terms in in-progress month',()=>{
 const s=game(4),c=sign(s),before=costBreakdown(s).total,market=marketLeadEstimate(s,{sales:8}),delivery=deliveryCapacity(s,{delivery:10,admin:2});
 assert.ok(act(s,'set_policy',{key:'marketing',value:'premium'}).ok);assert.ok(act(s,'set_policy',{key:'workspace',value:'premium'}).ok);assert.ok(act(s,'set_policy',{key:'materials',value:'lean'}).ok);
 assert.equal(costBreakdown(s).total,before);assert.equal(marketLeadEstimate(s,{sales:8}),market);assert.equal(deliveryCapacity(s,{delivery:10,admin:2}),delivery);
 // close the simulated month and then apply queued changes
 while(monthOf(s.week)===1){s.event.resolved=true;assert.ok(endTurn(s,zero).ok);}
 assert.equal(s.policies.marketing,'premium');assert.equal(costBreakdown(s).total,before+350+84);assert.deepEqual(s.pendingPolicies,{});assert.equal(c.cost,200);
 assert.equal(s.months[0].costs.reduce((n,x)=>n+x.amount,0),before);
 assert.deepEqual(s.months[0].costs.map(x=>x.category),['fixed','fixed','fixed','public','marketing']);
});
test('monthly reviews use recorded history; default mode entrepreneur; invalid new save fields rejected',()=>{
 const s=game(),m={month:monthOf(s.week),net:1000,cash:3000,private:10000};
 s.history.push({week:s.week,plan:{sales:8},delivered:9,deliveryCapacity:12,shortfall:3});
 const r=monthlyReview(s,m);assert.equal(r.delayed,1);assert.equal(r.capacity,12);assert.match(r.question,/godzin/);
 assert.equal(mentorMode({}),'entrepreneur');assert.equal(mentorMode({mentorMode:'veteran'}),'veteran');
 const clean=game();delete clean.adminUsed;delete clean.subcontractUsed;delete clean.mentorMode;delete clean.policies;delete clean.pendingPolicies;assert.ok(parseSave(serialize(clean)));
 clean.pendingPolicies={marketing:'invalid'};assert.throws(()=>parseSave(serialize(clean)));
});
test('new decision telemetry accepts only predefined codes and no amounts',()=>{
 const e={event_id:crypto.randomUUID(),run_id:crypto.randomUUID(),version:'1.2.0',industry:'cleaning',difficulty:'normal',week:9,type:'action',code:'contract:subcontract'};
 assert.ok(validEvent(e));assert.ok(validEvent({...e,code:'policy:marketing_premium'}));assert.ok(validEvent({...e,code:'finance:manual_paid'}));assert.equal(validEvent({...e,amount:1000}),false);
});
