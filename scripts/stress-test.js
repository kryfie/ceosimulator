// Matched mid-game stress test, inspired by T34 in the playtest.
// The comparison does NOT use the user's exact saved game or inputs.
import {newGame,act,endTurn,fitPlan} from '../public/js/engine.js';
import {newLead,monthOf,deliveryCapacity,weeklyPayroll} from '../public/js/agents.js';
import {projectSchedule} from '../public/js/planning.js';
export function stress(seed,reckless=false){
 const s=newGame({seed,industry:'cleaning',difficulty:'normal'});
 Object.assign(s,{week:34,horizon:104,employment:'fulltime',energy:100,skills:100,reputation:100,efficiency:.07,companyCash:26028,privateCash:40000,ownerPenalty:0,staffPenalty:0,leads:[],contracts:[],invoices:[],ledger:[],history:[],months:[],monthWeeks:0,employmentWeeks:0,monthOwnerHours:0,monthDraws:0,negativeStreak:0,employees:[
  {id:'E1',name:'Pełny etat',type:'full',hours:32,pay:1050,morale:75,hiredWeek:34},
  {id:'E2',name:'Część etatu',type:'part',hours:16,pay:560,morale:75,hiredWeek:34},
 ]});
 s.event={id:'first-lead',resolved:true,choice:0};
 for(let k=0;k<6;k++)newLead(s);
 for(let k=0;k<16&&s.status==='playing';k++){
  if(!s.event.resolved)act(s,'event',{index:0});
  const p=fitPlan(s,reckless?{sales:10,delivery:20,learning:2,admin:2,rest:6,overtime:false}:{sales:9,delivery:22,learning:0,admin:3,rest:6,overtime:false});
  const leads=s.leads.filter(l=>l.status==='open');
  if(!reckless)leads.sort((a,b)=>(b.price-b.cost)/b.hours-(a.price-a.cost)/a.hours);
  for(const l of leads){
   if(!reckless){
    const f=projectSchedule(s,p,l,12),capacity=deliveryCapacity(s,p);
    // Buffer for typical disruption. Leave low-margin jobs on the table.
    if(f.rows.some(r=>r.shortfall>0||r.dueHours>Math.floor(r.capacity*.85))||(l.price-l.cost)/l.hours<weeklyPayroll(s)/Math.max(1,capacity))continue;
    if(s.companyCash<l.cost-l.price*l.advance+weeklyPayroll(s))continue;
   }
   act(s,'accept',{id:l.id});
  }
  const r=endTurn(s,p);if(!r.ok)throw Error(r.message);
 }
 const rows=s.ledger.filter(e=>e.account==='company');
 return {profit:rows.reduce((n,e)=>n+e.revenue-e.expense,0),cash:s.companyCash,rep:s.reputation,late:s.stats.lateDeliveries,completed:s.stats.completed,cancelled:s.stats.cancelled,bankrupt:s.status==='bankrupt'?1:0};
}
if(process.argv[1]?.endsWith('stress-test.js')){
 const N=Number(process.argv[2])||100;
 for(const careless of [false,true]){
  const total={};for(let seed=101;seed<101+N;seed++)for(const [k,v] of Object.entries(stress(seed,careless)))total[k]=(total[k]||0)+v;
  console.log(careless?'Accept everything':'Select by deadline and margin',Object.fromEntries(Object.entries(total).map(([k,v])=>[k,Math.round(v/N*10)/10])));
 }
}
