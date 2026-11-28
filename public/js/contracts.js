// Shared recurrence rules for the game engine, forecasts and user interface.
// Legacy agreements retain their exact original terms.
export const contractKind=c=>c.kind||((c.cycles||1)>1?'legacy':'oneoff');
export const recurring=c=>contractKind(c)!=='oneoff';
export const intervalOf=c=>contractKind(c)==='weekly'?1:['monthly','ongoing'].includes(contractKind(c))?4:1;
export const contractType=c=>({oneoff:'Jednorazowy',weekly:'Cykliczny · co tydzień',monthly:'Abonament · co 4 tyg.',ongoing:'Bezterminowy · co 4 tyg.',legacy:'Cykliczny · po wykonaniu'})[contractKind(c)];
export const cycleLabel=c=>contractKind(c)==='ongoing'?'cykl '+(c.cycle||1):'cykl '+(c.cycle||1)+'/'+(c.cycles||1);
export const serviceName=c=>c.service==='Stały kontrakt B2B'?'Obsługa klienta':c.service==='Miesięczna obsługa IT'?'Obsługa IT':c.service;
export function nextCycleWeek(c,completedWeek){
  if(contractKind(c)!=='ongoing'&&c.cycle>=c.cycles)return null;
  const next=contractKind(c)==='legacy'?completedWeek+1:Math.max(completedWeek+1,(c.cycleStart??completedWeek)+intervalOf(c));
  return c.noticeEnd!=null&&next>=c.noticeEnd?null:next;
}
export function mayStart(c,week){return c.noticeEnd==null||week<c.noticeEnd;}
export function scheduleNext(c,completedWeek){
  const next=nextCycleWeek(c,completedWeek);
  if(next==null){c.status='complete';c.remaining=0;return;}
  c.cycle++;c.status='scheduled';c.nextCycle=next;c.remaining=c.hours;c.deadline=next+c.duration-1;
}
export const SUBCONTRACT_LIMIT=24;
export const subcontractAvailable=s=>Math.max(0,SUBCONTRACT_LIMIT-(s.subcontractUsed||0));
export const subcontractCost=(c,hours)=>Math.max(1,Math.ceil(hours*c.price/Math.max(1,c.hours)*.68));
export const breakFee=c=>Math.round(c.price*.15);
export const agreementFee=c=>Math.round(c.price*.05);
export const cancellationRefund=c=>c.status==='active'?Math.max(0,c.advancePaid||0):0;
// Counts missed deadlines in the current cycle, even after an agreed extension.
export const missedWeeks=c=>Math.max(0,c.delayWeeks||0,c.lateWeeks||0);
export const currentDiscount=c=>Math.max(c.cycleDiscount||0,Math.min(4,missedWeeks(c))*0.05);
// Risk is conditional on missing another deadline, not simply on the passage of time.
export function cancellationRisk(c,missed=missedWeeks(c)+1){
  if(missed>=5)return 1;
  const factor=({private:.8,referral:.7,local:1,corp:1.2})[c.segment]||1;
  return Math.min(.95,([0,.05,.15,.30,.50][Math.max(0,missed)]||0)*factor);
}
export const maxDuration=c=>contractKind(c)==='weekly'?1:['monthly','ongoing'].includes(contractKind(c))?4:12;
export const extensionChance=(s,c,weeks)=>Math.max(.15,Math.min(.9,.65+s.reputation/250+s.skills/500-weeks*.1-missedWeeks(c)*.06));
export const agreementChance=(s,c)=>Math.max(.15,Math.min(.9,.55+s.reputation/250-missedWeeks(c)*.05));
