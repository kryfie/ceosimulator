import {POLICIES,MENTOR_MODES} from './policies.js';
import {SAVE_SCHEMA,VERSION,INDUSTRIES,DIFFICULTIES,GOALS,EVENTS} from './data.js';
const KEY='ceo-simulator-save-v1',BACKUP='ceo-simulator-backup-v1';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const str=x=>typeof x==='string';
const check=(assert,msg)=>{if(!assert)throw new Error(msg);};
export function serialize(s){return JSON.stringify({format:'CEO_SIMULATOR',schema:SAVE_SCHEMA,version:VERSION,savedAt:new Date().toISOString(),state:{...s,version:VERSION}});}
export function parseSave(raw){
  check(typeof raw==='string'&&raw.length<=8000000,'Plik jest zbyt duży.');
  let doc;try{doc=JSON.parse(raw);}catch{throw new Error('To nie jest prawidłowy plik JSON.');}
  check(obj(doc)&&doc.format==='CEO_SIMULATOR','Nieprawidłowy format zapisu.');
  check(doc.schema===SAVE_SCHEMA,'Ta wersja schematu nie jest obsługiwana. Zachowaj plik do przyszłej migracji.');
  const s=doc.state;check(obj(s)&&s.schema===SAVE_SCHEMA,'Brak stanu gry.');
  check(Object.hasOwn(INDUSTRIES,s.industry)&&Object.hasOwn(DIFFICULTIES,s.difficulty)&&Object.hasOwn(GOALS,s.goal),'Nieprawidłowy scenariusz.');
  check(['playing','bankrupt','campaign_end'].includes(s.status)&&['employed','notice','fulltime'].includes(s.employment),'Nieprawidłowy status.');
  check(str(s.id)&&s.id.length<128&&str(s.name)&&s.name.length<=50,'Nieprawidłowa tożsamość gry.');
  check(Number.isInteger(s.week)&&s.week>=1&&s.week<=s.horizon&&s.horizon%52===0&&s.horizon<=5200,'Nieprawidłowy tydzień.');
  for(const k of ['seed','rng','seq','companyCash','privateCash','salary','living','ownerHours','energy','reputation','skills','demand','costMod','overheadMod','efficiency','shield','ownerPenalty','staffPenalty','channel','monthOwnerHours','monthWeeks','employmentWeeks','monthDraws','negativeStreak'])check(finite(s[k]),'Nieprawidłowa liczba: '+k);
  check(s.salary>=0&&s.living>0&&[0,1,2].includes(s.channel)&&s.energy>=0&&s.energy<=100&&s.reputation>=0&&s.reputation<=100,'Nieprawidłowe parametry.');
  check(obj(s.plan)&&['sales','delivery','learning','admin','rest'].every(k=>Number.isInteger(s.plan[k])&&s.plan[k]>=0&&s.plan[k]<=100)&&typeof s.plan.overtime==='boolean','Brak planu.');
  if(s.adminUsed!=null)check(Number.isInteger(s.adminUsed)&&s.adminUsed>=0&&s.adminUsed<=8&&s.adminUsed<=s.plan.admin,'Nieprawidłowy zużyty czas administracji.');
  if(s.subcontractUsed!=null)check(Number.isInteger(s.subcontractUsed)&&s.subcontractUsed>=0&&s.subcontractUsed<=24,'Nieprawidłowa dostępność podwykonawców.');
  if(s.mentorMode!=null)check(Object.hasOwn(MENTOR_MODES,s.mentorMode),'Nieprawidłowy tryb mentora.');
  for(const key of ['policies','pendingPolicies'])if(s[key]!=null)check(obj(s[key])&&Object.entries(s[key]).every(([k,v])=>Object.hasOwn(POLICIES,k)&&Object.hasOwn(POLICIES[k].options,v)),'Nieprawidłowy budżet firmy.');
  check(obj(s.stats)&&['signed','completed','hired','paid','defaults','delayedPayments','lateDeliveries','cancelled','expired','negotiations'].every(k=>finite(s.stats[k])&&s.stats[k]>=0),'Brak statystyk.');
  if(s.stats.repeatOffers!=null)check(Number.isInteger(s.stats.repeatOffers)&&s.stats.repeatOffers>=0,'Nieprawidłowe statystyki powrotów.');
  check(obj(s.event)&&EVENTS.some(e=>e.id===s.event.id)&&typeof s.event.resolved==='boolean','Nieznane zdarzenie.');
  if(s.event.resolved)check(Number.isInteger(s.event.choice)&&s.event.choice>=0&&s.event.choice<=2,'Nieprawidłowy wybór zdarzenia.');
  if(s.event.deltas!=null)check(obj(s.event.deltas)&&Object.values(s.event.deltas).every(finite),'Nieprawidłowe skutki decyzji.');
  const kind=c=>c.kind==null||['oneoff','weekly','monthly','ongoing','legacy'].includes(c.kind);
  const positiveInt=n=>Number.isInteger(n)&&n>0;
  const customerFields=c=>(c.repeatOf==null||str(c.repeatOf))&&(c.customerKey==null||str(c.customerKey));
  const contractExtras=c=>kind(c)&&customerFields(c)&&(c.delayWeeks==null||Number.isInteger(c.delayWeeks)&&c.delayWeeks>=0)&&(c.hadDelays==null||typeof c.hadDelays==='boolean')&&(c.repeatDue==null||positiveInt(c.repeatDue)&&positiveInt(c.repeatExpiry)&&c.repeatExpiry>=c.repeatDue)&&(c.repeatStatus==null||['offered','expired'].includes(c.repeatStatus))&&(c.clientNotice==null||typeof c.clientNotice==='boolean')&&(c.noticeEnd==null||(Number.isInteger(c.noticeEnd)&&c.noticeEnd>0))&&(c.cycleDiscount==null||finite(c.cycleDiscount)&&c.cycleDiscount>=0&&c.cycleDiscount<=.05)&&(c.qualityBonus==null||[-1,0,1].includes(c.qualityBonus))&&(c.cycleStart==null||Number.isInteger(c.cycleStart))&&(c.endReason==null||['agreement','breach','client'].includes(c.endReason));
  const validators={
    leads:l=>obj(l)&&kind(l)&&customerFields(l)&&(l.qualityBonus==null||[-1,0,1].includes(l.qualityBonus))&&str(l.id)&&str(l.service)&&['private','local','corp','referral'].includes(l.segment)&&['open','won','lost','rejected','expired'].includes(l.status)&&['price','cost','hours','pay','advance','duration','cycles','expires','basePrice','basePay','baseAdvance','baseDuration','reliability'].every(k=>finite(l[k])),
    contracts:c=>obj(c)&&contractExtras(c)&&str(c.id)&&str(c.service)&&['active','scheduled','complete','cancelled'].includes(c.status)&&['price','cost','hours','pay','advance','duration','cycles','cycle','completedCycles','remaining','deadline','advancePaid','reliability'].every(k=>finite(c[k])),
    invoices:i=>obj(i)&&str(i.id)&&str(i.service)&&['open','paid','writtenoff'].includes(i.status)&&['amount','due','firstDue','delays','reliability','original'].every(k=>finite(i[k])),
    employees:e=>obj(e)&&str(e.id)&&str(e.name)&&(e.hiredWeek==null||positiveInt(e.hiredWeek))&&['pay','hours','morale'].every(k=>finite(e[k])),
    pending:p=>obj(p)&&str(p.title)&&finite(p.week)&&obj(p.effects)&&Object.values(p.effects).every(finite),
    seenEvents:str, achievements:str, upgrades:str,
    ledger:e=>obj(e)&&str(e.label)&&str(e.account)&&str(e.category)&&['week','month','delta','revenue','expense'].every(k=>finite(e[k])),
    log:e=>obj(e)&&str(e.title)&&str(e.body)&&str(e.level)&&finite(e.week),
    decisions:e=>obj(e)&&str(e.type)&&str(e.code)&&finite(e.week),
    history:e=>obj(e)&&['week','cash','private','reputation','energy','hours','backlog','receivables','leads','delivered'].every(k=>finite(e[k]))&&obj(e.plan),
    months:m=>obj(m)&&['month','week','revenue','expense','tax','net','cash','private','salary','ownerHours','draws','receivables','overdue'].every(k=>finite(m[k]))
  };
  for(const [key,validator] of Object.entries(validators))check(Array.isArray(s[key])&&s[key].length<=150000&&s[key].every(validator),'Nieprawidłowa sekcja: '+key);
  return {state:s,savedAt:doc.savedAt||null};
}
export function saveGame(s,{backup=false}={}){
  try{
    if(backup){const last=localStorage.getItem(KEY);if(last){try{parseSave(last);localStorage.setItem(BACKUP,last);}catch{}}}
    localStorage.setItem(KEY,serialize(s));return {ok:true};
  }catch(error){return {ok:false,error:String(error?.message||error)};}
}
export function readGame(back=false){
  try{const raw=localStorage.getItem(back?BACKUP:KEY);return raw?{ok:true,...parseSave(raw)}:{ok:false,error:null};}
  catch(error){return {ok:false,error:String(error?.message||error)};}
}
export function clearGame(){try{localStorage.removeItem(KEY);localStorage.removeItem(BACKUP);}catch{}}
export function download(name,content,type='application/json'){
  const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
