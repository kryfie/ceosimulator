import {scheduleNext,mayStart} from './contracts.js';
// Read-only scheduling forecast: same deadline priority, rounding and cycle rules as delivery.
import {ownerCapacity,staffCapacity,staffEffectiveCapacity,efficiency,deliveryCapacity,marketLeadEstimate,repeatReady,teamEfficiency,newClientLimit,referralChance} from './agents.js';

export const deadlineFor=(week,duration)=>week+duration-1;
export function planCapacity(s,p=s.plan){
  const staff=staffEffectiveCapacity(s,p);
  return {owner:ownerCapacity(s)+(p.overtime?10:0),staff,staffRaw:staffCapacity(s),multiplier:efficiency(s),teamMultiplier:teamEfficiency(s),delivery:deliveryCapacity(s,p,staff)};
}
export function projectSchedule(s,p=s.plan,candidate=null,weeks=4,firstCapacityOverride=null){
  const firstCapacity=firstCapacityOverride??planCapacity(s,p).delivery;
  const jobs=s.contracts.filter(c=>c.status==='active'||c.status==='scheduled').map(c=>({...c}));
  if(candidate)jobs.push({...candidate,id:candidate.id||'new',status:'active',remaining:candidate.hours,deadline:deadlineFor(s.week,candidate.duration),cycle:1,cycleStart:s.week,cycles:candidate.cycles||1});
  const rows=[], completions=[];
  for(let week=s.week;week<s.week+weeks;week++){
    const capacity=week===s.week?firstCapacity:planCapacity({...s,week,adminUsed:0},p).delivery;
    for(const c of jobs)if(c.status==='scheduled'&&c.nextCycle<=week){
      if(mayStart(c,week)){c.status='active';c.remaining=c.hours;c.deadline=deadlineFor(week,c.duration);c.cycleStart=week;}else{c.status='complete';c.remaining=0;}
    }
    const active=jobs.filter(c=>c.status==='active').sort((a,b)=>a.deadline-b.deadline);
    const due=active.filter(c=>c.deadline<=week).map(c=>({id:c.id,service:c.service,remaining:c.remaining,deadline:c.deadline,cycle:c.cycle}));
    const dueHours=due.reduce((n,c)=>n+c.remaining,0);
    const backlog=active.reduce((n,c)=>n+c.remaining,0);
    let available=capacity;
    const missed=[];
    for(const c of active){
      const used=Math.min(c.remaining,available);c.remaining-=used;available-=used;
      if(c.remaining===0){
        completions.push({id:c.id,cycle:c.cycle,week,deadline:c.deadline});
        scheduleNext(c,week);
      }else if(c.deadline<=week)missed.push({id:c.id,cycle:c.cycle,service:c.service,hours:c.remaining,deadline:c.deadline});
    }
    rows.push({week,capacity,dueHours,due,backlog,used:capacity-available,free:available,missed,shortfall:missed.reduce((n,c)=>n+c.hours,0)});
  }
  return {rows,completions};
}
export function salesForecast(s,p=s.plan){
  const expected=marketLeadEstimate(s,p);
  const open=s.leads.filter(l=>l.status==='open'&&l.expires>s.week).length;
  const slots=Math.max(0,12-open);
  const limit=Math.min(5,slots);
  const repeats=Math.min(limit,repeatReady(s).length);
  const commercialLimit=newClientLimit(s);
  const min=Math.min(limit,repeats+Math.min(commercialLimit,Math.floor(expected))),max=Math.min(limit,repeats+Math.min(commercialLimit,Math.ceil(expected)+(referralChance(s)>0?1:0)));
  return {min,max,expected:Math.min(limit,repeats+Math.min(commercialLimit,expected+referralChance(s))),slots,repeats,commercialLimit};
}
// Shift free owner time first, then sales; never change other allocations.
export function alleviate(s,p=s.plan){
  const due=projectSchedule(s,p,null,1).rows[0].dueHours;
  const cap=planCapacity(s,p);
  const allocated=['sales','delivery','learning','admin','rest'].reduce((n,k)=>n+p[k],0);
  const free=Math.max(0,cap.owner-allocated);
  let extra=0;
  while(extra<free+p.sales&&deliveryCapacity(s,{...p,delivery:p.delivery+extra})<due)extra++;
  const fromSales=Math.max(0,extra-free);
  return {...p,delivery:p.delivery+extra,sales:p.sales-fromSales};
}
