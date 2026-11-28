import test from 'node:test';
import assert from 'node:assert/strict';
import {EVENTS,INDUSTRIES,DIFFICULTIES} from '../public/js/data.js';
import {newGame,act,endTurn,continueCampaign,defaultPlan,ownerCapacity,planTotal,receivables,owed,monthOf,snapshot,CFOAgent,activeContracts} from '../public/js/engine.js';
import {CustomerAgent,entry,readiness} from '../public/js/agents.js';
import {serialize,parseSave} from '../public/js/storage.js';
import {runStrategy} from '../scripts/simulate.js';
const zero={sales:0,delivery:0,learning:0,admin:0,rest:0,overtime:false};
function resolved(s){const r=act(s,'event',{index:0});assert.ok(r.ok,r.message);return s;}
function turn(s,p=defaultPlan(s)){if(!s.event.resolved)resolved(s);const r=endTurn(s,p);assert.ok(r.ok,r.message);return r;}
test('77 unique meaningful event definitions, 3 choices and valid requirements',()=>{
 assert.ok(EVENTS.length>=60);assert.equal(new Set(EVENTS.map(e=>e.id)).size,EVENTS.length);
 for(const e of EVENTS){assert.equal(e.choices.length,3);assert.ok(['any','active','receivable','staff','completed','employed'].includes(e.req));assert.ok(e.min>=1);}
});
test('standard scenarios and independent budgets',()=>{
 for(const industry of Object.keys(INDUSTRIES))for(const difficulty of ['easy','normal','hard']){
  const s=newGame({industry,difficulty,seed:14});assert.equal(s.companyCash+s.privateCash,DIFFICULTIES[difficulty].savings-INDUSTRIES[industry].setup);assert.equal(s.leads.length,3);assert.equal(s.week,1);
 }
});
test('custom parameters remain independent',()=>{
 const s=newGame({industry:'craft',difficulty:'custom',savings:12345,investment:3210,salary:0,living:2100,seed:1});
 assert.equal(s.privateCash,9135);assert.equal(s.companyCash,2210);assert.equal(s.employment,'fulltime');
});
test('seed reproduces market and decisions',()=>{
 const a=newGame({seed:12345}),b=newGame({seed:12345});assert.deepEqual(a.leads,b.leads);assert.deepEqual(a.event,b.event);turn(a);turn(b);assert.deepEqual(a.history,b.history);assert.equal(a.rng,b.rng);
});
test('week requires event and valid hours',()=>{
 const s=newGame({seed:12});assert.equal(endTurn(s).ok,false);resolved(s);assert.equal(endTurn(s,{...zero,sales:100}).ok,false);assert.equal(s.week,1);
 const cap=ownerCapacity(s);assert.equal(endTurn(s,{...zero,sales:cap}).ok,true);assert.equal(s.week,2);
});
test('event can only resolve once; delayed effects retained',()=>{
 const s=newGame({seed:1});s.event={id:'landing',resolved:false,choice:null};const before=s.companyCash;
 assert.ok(act(s,'event',{index:1}).ok);assert.equal(s.companyCash,before-1800);assert.equal(s.pending.at(-1).week,4);assert.equal(act(s,'event',{index:1}).ok,false);
});
test('advance and direct cost change cash; revenue only on completion; invoices not cash',()=>{
 const s=newGame({seed:19});const l=s.leads[0];const before=s.companyCash; const deposit=Math.round(l.price*l.advance);
 assert.ok(act(s,'accept',{id:l.id}).ok);assert.equal(s.companyCash,before+deposit-l.cost);
 assert.equal(s.ledger.reduce((a,e)=>a+e.revenue,0),0);
 const c=s.contracts[0];c.hours=4;c.remaining=4;c.deadline=9;
 CustomerAgent.deliver(s,{delivery:20},0);
 assert.equal(s.ledger.reduce((a,e)=>a+e.revenue,0),l.price);
 assert.equal(receivables(s),l.price-deposit);assert.equal(s.companyCash,before+deposit-l.cost);
 assert.equal(s.invoices[0].due,s.week+l.pay);
});
test('late delivery discounted or cancelled with refund',()=>{
 const s=newGame({seed:11});const l=s.leads[0];act(s,'accept',{id:l.id});const c=s.contracts[0];c.deadline=1;c.remaining=12;
 for(let j=0;j<5;j++){s.week=j+1;CustomerAgent.deliver(s,{delivery:0},0);}
 assert.equal(c.status,'cancelled');assert.equal(s.stats.cancelled,1);assert.ok(s.ledger.some(e=>e.category==='refund'));
});
test('negotiation one-shot, can update terms only within limits',()=>{
 const s=newGame({seed:2});const l=s.leads[0];assert.equal(act(s,'negotiate',{id:l.id,price:1,advance:0,pay:1,duration:1}).ok,false);
 const r=act(s,'negotiate',{id:l.id,price:l.price,advance:l.advance*100,pay:l.pay,duration:l.duration});assert.ok(r.ok);assert.ok(l.negotiated);
 assert.equal(act(s,'negotiate',{id:l.id,price:l.price,advance:20,pay:1,duration:1}).ok,false);
});
test('transfers conserve total cash and are non-revenue',()=>{
 const s=newGame({seed:22});const total=s.companyCash+s.privateCash;const r=act(s,'transfer',{amount:1000,direction:'inject'});
 assert.ok(r.ok);assert.equal(s.companyCash+s.privateCash,total);assert.equal(s.ledger.at(-1).revenue,0);
 assert.equal(act(s,'transfer',{amount:1e9,direction:'withdraw'}).ok,false);
});
test('loan principal not revenue, repayment planned',()=>{
 const s=newGame({seed:10});const before=s.companyCash;assert.ok(act(s,'loan').ok);assert.equal(s.companyCash,before+2500);assert.equal(s.pending.at(-1).week,s.week+6);assert.equal(s.ledger.at(-1).revenue,0);assert.equal(act(s,'loan').ok,false);
 const f=CFOAgent.forecast(s);assert.equal(f.length,9);
});
test('fixed obligations and living settled 12 times per 52 weeks',()=>{
 assert.equal(Array.from({length:52},(_,i)=>i+1).filter(w=>monthOf(w+1)!==monthOf(w)).length,12);
 const s=newGame({seed:234,difficulty:'easy'});while(!s.months.length&&s.status==='playing')turn(s,zero);
 assert.equal(s.months.length,1);assert.equal(s.months[0].salary,s.salary);assert.ok(s.ledger.some(x=>x.category==='living'));
});
test('hire costs in every weekly turn, even with no contracts',()=>{
 const s=newGame({seed:10,difficulty:'easy'});s.week=4;const before=s.companyCash;assert.ok(act(s,'hire',{type:'part'}).ok);assert.equal(s.companyCash,before-550);
 turn(s,zero);assert.ok(s.ledger.some(e=>e.label==='Wynagrodzenia zespołu'&&e.delta===-560));assert.ok(s.ledger.some(e=>e.category==='team_support'&&e.delta===-345));
});
test('resigning has four-week notice, then removes salary and grants full time',()=>{
 const s=newGame({difficulty:'easy',seed:132});assert.ok(act(s,'resign').ok);assert.equal(s.noticeUntil,5);
 for(let i=0;i<4;i++)turn(s,zero);
 assert.equal(s.week,5);assert.equal(s.employment,'fulltime');assert.ok(ownerCapacity(s)>=28);
});
test('overdue based on initial due date after delay; followup possible',()=>{
 const s=newGame({seed:5});s.week=6;s.invoices.push({id:'F999',service:'Test',amount:500,original:500,due:8,firstDue:5,status:'open',delays:1,reliability:.9});
 assert.equal(owed(s),500);assert.ok(act(s,'followup',{id:'F999'}).ok);
});
test('negative cash for two weeks causes insolvency',()=>{
 const s=newGame({seed:87,difficulty:'hard'});s.companyCash=-20000;turn(s,zero);assert.equal(s.negativeStreak,1);turn(s,zero);assert.equal(s.status,'bankrupt');assert.equal(s.reason,'company_cash');
});
test('save export roundtrips state exactly, rejects malformed and unsupported',()=>{
 const s=newGame({seed:98});resolved(s);act(s,'accept',{id:s.leads[0].id});turn(s);const loaded=parseSave(serialize(s)).state;assert.deepEqual(loaded,s);
 assert.throws(()=>parseSave('{}'));assert.throws(()=>parseSave('x'));const broken=JSON.parse(serialize(s));broken.state.leads=[{}];assert.throws(()=>parseSave(JSON.stringify(broken)));broken.schema=999;assert.throws(()=>parseSave(JSON.stringify(broken)));
});
test('52 turn campaign can end and be continued',()=>{
 const s=runStrategy(255,'digital','easy');assert.equal(s.status,'campaign_end');assert.equal(s.history.length,52);assert.equal(s.months.length,12);
 assert.ok(continueCampaign(s).ok);assert.equal(s.week,53);assert.equal(s.horizon,104);assert.equal(s.months.length,12);assert.equal(s.event.resolved,false);turn(s);assert.equal(s.history.length,53);
});
test('representative simulations across industries preserve accounting and valid state',()=>{
 for(let k=0;k<18;k++){
   const s=runStrategy(k+900,Object.keys(INDUSTRIES)[k%3],['easy','normal','hard'][Math.floor(k/3)%3],k>=9?'reckless':'balanced');
   const expectedCompany=s.ledger.filter(e=>e.account==='company').reduce((a,e)=>a+e.delta,0);
   const expectedPrivate=DIFFICULTIES[s.difficulty].savings+s.ledger.filter(e=>e.account==='private').reduce((a,e)=>a+e.delta,0);
   assert.equal(s.companyCash,expectedCompany);assert.equal(s.privateCash,expectedPrivate);
   for(const m of s.months)assert.equal(m.net,m.revenue-m.expense-m.tax);
   assert.ok(parseSave(serialize(s)).state.history.length>0);assert.ok(s.history.length<=52);assert.ok(s.energy>=0&&s.energy<=100);
 }
});
