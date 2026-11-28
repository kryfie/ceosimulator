import {newGame,act,endTurn,ownerCapacity,staffCapacity,backlog,activeContracts,receivables,readiness} from '../public/js/engine.js';
import {projectSchedule,alleviate} from '../public/js/planning.js';
import {efficiency,teamEfficiency,staffEffectiveCapacity,privateShortfall,weeklyPayroll} from '../public/js/agents.js';
import {INDUSTRIES} from '../public/js/data.js';
export function runStrategy(seed,industry,difficulty,strategy='balanced'){
 const s=newGame({seed,industry,difficulty,goal:'survival'});
 for(let n=0;n<52&&s.status==='playing';n++){
  const eventChoice=strategy==='reckless'?1:0;
  act(s,'event',{index:eventChoice});
  if(s.companyCash<1200&&s.privateCash>Math.max(2500,s.living*.75))act(s,'transfer',{direction:'inject',amount:Math.min(3000,s.privateCash-Math.max(1000,s.living/2))});
  if(strategy==='balanced'&&s.privateCash<s.living*5&&s.companyCash>Math.max(8000,s.living*2)){
   const draw=Math.min(s.living*5-s.privateCash,s.companyCash-Math.max(7500,s.living*2));if(draw>0)act(s,'transfer',{direction:'withdraw',amount:draw});
  }
  if(strategy==='balanced'&&privateShortfall(s)>0&&s.companyCash>=privateShortfall(s))act(s,'transfer',{direction:'withdraw',amount:privateShortfall(s)});
  if(s.privateCash<s.living*1.3&&s.companyCash>5000&&s.employment==='fulltime'){
   act(s,'transfer',{direction:'withdraw',amount:Math.min(4000,s.companyCash-3500)});
  }
  const profitable=s.months.slice(-2).length===2&&s.months.slice(-2).every(m=>m.net>3000);
  if(strategy==='reckless'&&s.week===2&&s.employment==='employed')act(s,'resign');
  if(strategy==='balanced'&&profitable&&s.privateCash>s.living*4&&s.companyCash>8000&&s.employment==='employed')act(s,'resign');
  if(strategy==='reckless'&&s.week>=6&&s.companyCash>7500&&backlog(s)>ownerCapacity(s)*2&&s.employees.length<2)act(s,'hire',{type:'part'});
  if(strategy==='reckless'&&s.week===5)act(s,'hire',{type:'full'});
  if(strategy!=='reckless'&&s.week>=5&&s.companyCash>12000&&!s.upgrades.includes('process'))act(s,'upgrade',{id:'process'});
  const cap=ownerCapacity(s),capacity=cap+staffCapacity(s);
  // Compare a fixed-risk approach against one that checks the actual schedule and cash.
  if(strategy==='balanced'){
   const rest=Math.min(6,Math.floor(cap*.16)+(s.energy<50?3:0)),admin=Math.min(Math.max(2,s.employees.length+1),Math.floor(cap*.24)),learning=s.skills<80&&cap>=15?1:0;
   const free=Math.max(0,cap-rest-admin-learning),sales=Math.min(free,Math.max(2,Math.round(free*.38)));
   let p=alleviate(s,{sales,delivery:free-sales,learning,admin,rest,overtime:false});
   const candidates=s.leads.filter(l=>l.status==='open').sort((a,b)=>(b.price-b.cost)/b.hours-(a.price-a.cost)/a.hours);
   for(const l of candidates){
    // For a long payment term, demand a reasonable start payment and sufficient cash buffer.
    if(s.companyCash+l.price*l.advance-l.cost<Math.max(0,weeklyPayroll(s)))continue;
    const canFit=q=>projectSchedule(s,q,l,l.kind==='oneoff'?Math.max(4,l.duration):12).rows.every(r=>r.shortfall===0&&r.dueHours<=Math.ceil(r.capacity*.9));
    let q={...p};
    while(!canFit(q)&&q.sales>Math.min(2,free)){q.sales--;q.delivery++;}
    if(!canFit(q))continue;
    if((l.price-l.cost)/l.hours<INDUSTRIES[industry].rate*.4)continue;
    act(s,'accept',{id:l.id});p=q;
   }
   const r=endTurn(s,p);if(!r.ok)throw Error(r.message);
   if(![s.companyCash,s.privateCash,s.energy,s.reputation].every(Number.isFinite))throw new Error('nonfinite state');
   continue;
  }
  let port=backlog(s);
  const candidates=s.leads.filter(l=>l.status==='open').sort((a,b)=>(b.price-b.cost)/b.hours-(a.price-a.cost)/a.hours);
  for(const l of candidates){
   if(port<capacity*3){
    if(l.status==='open')act(s,'accept',{id:l.id});port+=l.hours;
   }
  }
  const rest=Math.min(4,Math.floor(cap*.15)+(s.energy<45?2:0)),admin=Math.min(3,Math.floor(cap*.15)),learning=port<capacity*.4?Math.min(3,Math.floor(cap*.12)):1;
  const delivery=Math.max(0,Math.min(cap-rest-admin-learning,Math.ceil((port-staffEffectiveCapacity(s,{admin})*teamEfficiency(s))/efficiency(s))));
  const sales=Math.max(0,cap-rest-admin-learning-delivery);
  const outcome=endTurn(s,{sales,delivery,learning,admin,rest,overtime:false});
  if(!outcome.ok)throw new Error(`Invalid simulation turn ${s.week}: ${outcome.message}`);
  if(![s.companyCash,s.privateCash,s.energy,s.reputation].every(Number.isFinite))throw new Error('nonfinite state');
 }
 return s;
}
if(process.argv[1]&&process.argv[1].endsWith('simulate.js')){
 const count=Math.max(9,Math.min(1500,Number(process.argv.find(a=>a.startsWith('--runs='))?.split('=')[1])||180));
 const totals={};
 for(let k=0;k<count;k++){
  const industry=Object.keys(INDUSTRIES)[k%3],difficulty=['easy','normal','hard'][Math.floor(k/3)%3],strategy=Math.floor(k/9)%2?'reckless':'balanced';
  const s=runStrategy(k+101,industry,difficulty,strategy);
  const key=[industry,difficulty,strategy].join(' / ');
  const a=totals[key]||={runs:0,bankrupt:0,goal:0,weeks:0,cash:0};
  a.runs++;a.bankrupt+=s.status==='bankrupt'?1:0;a.goal+=s.reason==='goal_met'?1:0;a.weeks+=s.history.length;a.cash+=s.companyCash;
 }
 console.table(Object.fromEntries(Object.entries(totals).map(([k,t])=>[k,{runs:t.runs,bankrupt:t.bankrupt,goal:t.goal,avg_weeks:Math.round(t.weeks/t.runs),avg_cash:Math.round(t.cash/t.runs)}])));
 console.log('Completed '+count+' deterministic campaigns, no invariant errors. Balance varies by strategy and seed.');
}
