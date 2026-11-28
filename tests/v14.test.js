import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,act,endTurn} from '../public/js/engine.js';
import {CustomerAgent,HRAgent,MarketAgent,efficiency,teamEfficiency,staffCapacity,staffEffectiveCapacity,deliveryCapacity,weeklyPayroll,disruptionForecast,rollDisruption,newLead,newClientLimit,privateShortfall,CFOAgent} from '../public/js/agents.js';
import {adminEffects} from '../public/js/policies.js';
import {salesForecast,planCapacity,projectSchedule} from '../public/js/planning.js';
import {parseSave,serialize} from '../public/js/storage.js';
import {stress} from '../scripts/stress-test.js';
const zero={sales:0,delivery:0,learning:0,admin:0,rest:0,overtime:false};
function game(){
 const s=newGame({seed:42,industry:'cleaning',difficulty:'normal'});
 Object.assign(s,{week:9,employment:'fulltime',energy:100,skills:0,reputation:70,efficiency:0,companyCash:50000,privateCash:10000,ownerPenalty:0,staffPenalty:0,leads:[],contracts:[],invoices:[],event:{id:'first-lead',resolved:true,choice:0}});
 return s;
}
function sign(s,extra={}){
 const l=newLead(s,'local');Object.assign(l,{hours:20,price:2000,cost:400,duration:1,pay:1,advance:.3,kind:'oneoff',cycles:1,qualityBonus:0,...extra});
 return CustomerAgent.accept(s,l);
}
test('separate owner/team productivity, diminishing returns, hard caps and old staff save',()=>{
 const s=game();s.employees=[{id:'E1',name:'Zespół',hours:16,pay:560,morale:100}];
 const p={...zero,delivery:20,admin:2};const oldTeam=teamEfficiency(s);
 assert.equal(staffCapacity(s),16);assert.equal(deliveryCapacity(s,p),36);
 s.skills=50;assert.equal(teamEfficiency(s),oldTeam);
 assert.ok(efficiency(s)<1.16);assert.ok(efficiency(s)>1.10);
 s.skills=100;assert.equal(teamEfficiency(s),oldTeam);
 s.efficiency=.65;assert.equal(efficiency(s),1.20);assert.equal(teamEfficiency(s),1.10);
 assert.equal(deliveryCapacity(s,p),Math.round(24+17.6));
 assert.equal(parseSave(serialize(s)).state.employees[0].hiredWeek,undefined);
});
test('two onboarding weeks, then regular capacity; full weekly pay even during onboarding',()=>{
 const s=game(),cash=s.companyCash;assert.ok(act(s,'hire',{type:'full'}).ok);
 assert.equal(s.companyCash,cash-950);assert.equal(weeklyPayroll(s),1700);assert.equal(s.employees[0].hiredWeek,9);
 assert.equal(staffCapacity(s),19);
 const first=staffCapacity(s);s.week++;assert.ok(staffCapacity(s)>first);s.week++;assert.equal(staffCapacity(s),30);
 const before=s.companyCash;HRAgent.turn(s,{...zero,admin:2});assert.equal(s.companyCash,before-1700);
 assert.equal(s.ledger.at(-1).category,'team_support');
 const f=CFOAgent.forecast(s,1);assert.equal(f[1].cash,before-3400);
});
test('coordination increases with size and maps to precise penalties',()=>{
 const s=game();for(let k=0;k<4;k++)s.employees.push({id:'E'+k,name:'Zespół',hours:16,pay:560,morale:100});
 const p={...zero,admin:2};assert.equal(adminEffects(s,p).required,5);
 assert.ok(Math.abs(adminEffects(s,p).teamLoss-.45)<1e-8);
 assert.equal(staffEffectiveCapacity(s,p),Math.round(64*.55));
 p.admin=4;assert.equal(adminEffects(s,p).teamLoss,.15);
 p.admin=5;assert.equal(staffEffectiveCapacity(s,p),64);
});
test('disruption is conditional and actual turn history records lost hours and real shortfall',()=>{
 const s=game(),p={...zero,delivery:20,admin:2};
 assert.equal(disruptionForecast(s,p).chance,0);
 const c=sign(s);const forecast=projectSchedule(s,p,null,1).rows[0];
 s.rng=1;const before=JSON.stringify(s);
 const risk=disruptionForecast(s,p);assert.equal(JSON.stringify(s),before);
 assert.ok(risk.chance>0&&risk.min>=2&&risk.max<=5);
 assert.ok(endTurn(s,p).ok);const h=s.history.at(-1);
 assert.equal(h.plannedCapacity,forecast.capacity);assert.ok(h.disruptionHours>=risk.min&&h.disruptionHours<=risk.max);
 assert.equal(h.deliveryCapacity,h.plannedCapacity-h.disruptionHours);assert.equal(h.shortfall,h.disruptionHours);
 assert.equal(h.delivered,h.deliveryCapacity);assert.ok(s.log.some(e=>e.title==='Zakłócenie realizacji'));
});
test('reputation limits new contacts and keeps high-value segments out of low-reputation prospecting',()=>{
 const low=game(),high=game();low.reputation=15;high.reputation=100;low.skills=high.skills=100;
 assert.equal(newClientLimit(low),2);assert.equal(newClientLimit(high),5);
 assert.equal(salesForecast(low,{...zero,sales:30}).max,2);assert.equal(salesForecast(high,{...zero,sales:30}).max,5);
 for(let i=0;i<140;i++){const l=newLead(low);assert.equal(l.segment,'private');l.status='rejected';}
 assert.ok(MarketAgent.turn(low,{...zero,sales:30})<=2);
});
test('client can give notice on ongoing agreements, respecting four weeks and previous invoices',()=>{
 const s=game(),c=sign(s,{kind:'ongoing',hours:5});
 s.rng=1;CustomerAgent.deliver(s,{...zero,delivery:10},0);
 assert.equal(c.clientNotice,true);assert.equal(c.noticeEnd,14);assert.equal(c.nextCycle,13);
 assert.equal(s.invoices.length,1);s.week=13;
 CustomerAgent.deliver(s,{...zero,delivery:10},0);
 assert.equal(c.status,'complete');assert.equal(s.invoices.length,2);
 assert.ok(parseSave(serialize(s)).state.contracts[0].clientNotice);
 const f=game(),fixed=sign(f,{kind:'monthly',cycles:3,hours:5});f.rng=1;CustomerAgent.deliver(f,{...zero,delivery:10},0);
 assert.equal(fixed.clientNotice,undefined);
});
test('private warning derives exact shortage and transfer is neutral to operating result',()=>{
 const s=game();s.week=5;s.privateCash=3800;s.living=4000;
 assert.equal(privateShortfall(s),200);
 const balance=s.companyCash;assert.ok(act(s,'transfer',{direction:'withdraw',amount:200}).ok);
 assert.equal(s.companyCash,balance-200);assert.equal(privateShortfall(s),0);
 assert.equal(s.ledger.at(-2).expense,0);
});
test('midgame: selection and reserve beat accept-everything over matched seeds',()=>{
 let careful=0,careless=0,r1=0,r2=0;
 for(let seed=101;seed<121;seed++){
  const a=stress(seed,false),b=stress(seed,true);
  careful+=a.profit;careless+=b.profit;r1+=a.rep;r2+=b.rep;
 }
 assert.ok(careful>careless+20*10000);assert.ok(r1>r2+20*35);
});
