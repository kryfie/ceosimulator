import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,act} from '../public/js/engine.js';
import {CustomerAgent,MarketAgent,newLead,marketLeadEstimate} from '../public/js/agents.js';
import {currentDiscount,missedWeeks,cancellationRisk} from '../public/js/contracts.js';
import {salesForecast} from '../public/js/planning.js';
import {parseSave,serialize} from '../public/js/storage.js';
const zero={sales:0,delivery:0,learning:0,admin:0,rest:0,overtime:false};
function game(){
 const s=newGame({industry:'cleaning',difficulty:'easy',seed:53});
 Object.assign(s,{week:10,skills:0,efficiency:0,energy:100,reputation:60,companyCash:50000,leads:[]});
 return s;
}
function sign(s,extra={}){
 const l=newLead(s,'local');Object.assign(l,{price:1000,cost:200,hours:10,duration:1,pay:1,advance:.3,qualityBonus:0,kind:'oneoff',cycles:1,...extra});
 return CustomerAgent.accept(s,l);
}
function miss(s){
 s.rng=12345; CustomerAgent.deliver(s,zero,0);s.week++;
}
test('delays rise 5/10/15/20 percent, reduce real recognized revenue and do not restore reputation',()=>{
 const s=game(),c=sign(s);
 for(let j=1;j<=4;j++){
  miss(s);assert.equal(c.status,'active');assert.equal(missedWeeks(c),j);
  assert.equal(Math.round(currentDiscount(c)*100),j*5);assert.equal(s.reputation,60-3*j);
 }
 CustomerAgent.deliver(s,{...zero,delivery:10},0);
 assert.equal(c.status,'complete');assert.equal(s.ledger.at(-1).revenue,800);
 assert.equal(s.invoices.at(-1).amount,500);assert.equal(s.reputation,48);
 assert.equal(c.repeatDue,undefined);assert.equal(s.stats.lateDeliveries,4);
});
test('risk depends on segment and fifth miss is guaranteed; refund only the advance and retain incurred cost',()=>{
 const c={segment:'local'};
 assert.deepEqual([1,2,3,4,5].map(x=>cancellationRisk(c,x)),[.05,.15,.30,.50,1]);
 assert.ok(cancellationRisk({segment:'corp'},3)>cancellationRisk({segment:'private'},3));
 const s=game(),contract=sign(s);const before=s.companyCash;
 for(let j=0;j<5;j++)miss(s);
 assert.equal(contract.status,'cancelled');assert.equal(contract.endReason,'client');
 assert.equal(s.reputation,38);assert.equal(s.companyCash,before-300);
 assert.equal(s.invoices.length,0);assert.equal(s.stats.cancelled,1);
 assert.equal(s.ledger.filter(e=>e.category==='direct').at(-1).expense,200);
 assert.equal(parseSave(serialize(s)).state.contracts.at(-1).status,'cancelled');
 const t=game(),early=sign(t);t.rng=1;CustomerAgent.deliver(t,zero,0);
 assert.equal(early.status,'cancelled');assert.equal(t.reputation,50);
});
test('extension before deadline protects reputation; after deadline it preserves historical discount and odds',()=>{
 const s=game(),c=sign(s);
 miss(s);miss(s);s.rng=1;
 assert.ok(act(s,'extend_contract',{id:c.id,weeks:2}).ok);
 assert.equal(missedWeeks(c),2);assert.equal(currentDiscount(c),.1);assert.equal(cancellationRisk(c),.3);
 CustomerAgent.deliver(s,{...zero,delivery:10},0);
 assert.equal(s.invoices.at(-1).amount,600);assert.equal(s.reputation,54);
 const t=game(),on=sign(t);t.rng=1;
 assert.ok(act(t,'extend_contract',{id:on.id,weeks:1}).ok);
 CustomerAgent.deliver(t,{...zero,delivery:10},0);
 assert.equal(t.reputation,61);assert.equal(t.invoices.at(-1).amount,650);
});
test('new recurring cycle resets accrued discounts and delay weeks, keeps history of unhappy customer',()=>{
 const s=game(),c=sign(s,{kind:'monthly',cycles:3});
 miss(s);CustomerAgent.deliver(s,{...zero,delivery:10},0);
 assert.equal(c.status,'scheduled');assert.equal(s.invoices.at(-1).amount,650);
 s.week=c.nextCycle;CustomerAgent.deliver(s,{...zero,delivery:10},0);
 assert.equal(missedWeeks(c),0);assert.equal(currentDiscount(c),0);
 assert.equal(s.invoices.at(-1).amount,700);assert.equal(c.hadDelays,true);
 s.week=c.nextCycle;s.rng=1;CustomerAgent.deliver(s,{...zero,delivery:10},0);
 assert.equal(c.status,'complete');assert.equal(c.repeatDue,undefined);
});
test('genuine return without sales after 2–5 turns, counts in forecast, never duplicates and preserves identity',()=>{
 const s=game(),c=sign(s);s.rng=1;
 CustomerAgent.deliver(s,{...zero,delivery:10},0);
 assert.equal(s.reputation,61);assert.equal(c.status,'complete');
 assert.ok(c.repeatDue>=s.week+2&&c.repeatDue<=s.week+5);
 s.week=c.repeatDue;assert.equal(salesForecast(s,zero).repeats,1);
 assert.ok(MarketAgent.turn(s,zero)>=1);
 const l=s.leads.find(x=>x.repeatOf===c.id);assert.ok(l);
 assert.equal(l.service,c.service);assert.equal(l.segment,c.segment);assert.equal(l.customerKey,c.id);
 assert.equal(s.stats.repeatOffers,1);assert.equal(c.repeatStatus,'offered');
 MarketAgent.turn(s,zero);assert.equal(s.leads.filter(x=>x.repeatOf===c.id).length,1);
 const follow=CustomerAgent.accept(s,l);assert.equal(follow.customerKey,c.id);
 assert.equal(parseSave(serialize(s)).state.stats.repeatOffers,1);
});
test('return waits for pipeline slot, forecast respects 12-open cap, expires when too late',()=>{
 const s=game(),c=sign(s);s.rng=1;CustomerAgent.deliver(s,{...zero,delivery:10},0);
 s.week=c.repeatDue;
 while(s.leads.filter(l=>l.status==='open').length<12)newLead(s,'private');
 assert.equal(salesForecast(s,zero).max,0);
 assert.equal(MarketAgent.turn(s,zero),0);assert.equal(c.repeatStatus,undefined);
 s.leads.find(l=>l.status==='open').status='rejected';
 assert.equal(MarketAgent.turn(s,zero),1);assert.equal(c.repeatStatus,'offered');
 const t=game(),d=sign(t);t.rng=1;CustomerAgent.deliver(t,{...zero,delivery:10},0);
 t.week=d.repeatExpiry+1;MarketAgent.turn(t,zero);assert.equal(d.repeatStatus,'expired');
 assert.equal(t.leads.filter(l=>l.repeatOf===d.id).length,0);
});
test('reputation affects expected lead count, prices and advance for identical rolls',()=>{
 const low=game(),high=game();low.reputation=10;high.reputation=90;
 assert.ok(marketLeadEstimate(high,{sales:10})>marketLeadEstimate(low,{sales:10})*1.8);
 const a=newLead(low,'local'),b=newLead(high,'local');
 assert.ok(b.price>a.price);assert.ok(b.advance>=a.advance);assert.equal(b.hours,a.hours);
});
test('legacy overdue save without new fields reads and carries prior delays forward',()=>{
 const s=game(),c=sign(s);c.lateWeeks=3;c.late=true;s.week+=3;delete c.delayWeeks;delete s.stats.repeatOffers;s.version='1.2.0';
 const restored=parseSave(JSON.stringify({format:'CEO_SIMULATOR',schema:1,state:s})).state;
 const d=restored.contracts.at(-1);assert.equal(missedWeeks(d),3);
 CustomerAgent.deliver(restored,{...zero,delivery:10},0);
 assert.equal(restored.invoices.at(-1).amount,550);assert.equal(restored.reputation,60);
});
test('same five jobs and weekly delivery capacity: deliberately overloaded portfolio earns less on average',()=>{
 let cautiousRevenue=0,overloadedRevenue=0,cautiousRep=0,overloadedRep=0;
 for(let seed=100;seed<200;seed++){
  const a=game(),b=game();a.rng=seed;b.rng=seed;
  for(let j=0;j<5;j++)sign(b);
  for(let j=0;j<5;j++){
   sign(a);
   CustomerAgent.deliver(a,{...zero,delivery:10},0);
   CustomerAgent.deliver(b,{...zero,delivery:10},0);
   a.week++;b.week++;
  }
  cautiousRevenue+=a.ledger.reduce((n,e)=>n+e.revenue,0);
  overloadedRevenue+=b.ledger.reduce((n,e)=>n+e.revenue,0);
  cautiousRep+=a.reputation;overloadedRep+=b.reputation;
 }
 assert.equal(cautiousRevenue,500000);
 assert.ok(overloadedRevenue<cautiousRevenue*.8);
 assert.ok(overloadedRep<cautiousRep*.7);
});
