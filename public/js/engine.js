import {projectSchedule} from './planning.js';
import { VERSION,SAVE_SCHEMA,INDUSTRIES,DIFFICULTIES,GOALS,EVENTS,MODULES } from './data.js';
import {clamp,money,rand,newLead,log,entry,spend,activeContracts,openInvoices,receivables,backlog,owed,ownerCapacity,staffCapacity,efficiency,monthlyOverhead,weeklyPayroll,monthOf,MarketAgent,CustomerAgent,HRAgent,RiskAgent,CFOAgent,MentorAgent,readiness} from './agents.js';
export {ownerCapacity,staffCapacity,efficiency,monthlyOverhead,weeklyPayroll,receivables,backlog,owed,activeContracts,openInvoices,monthOf,CFOAgent,MentorAgent,readiness};
const n=(v,min,max,fallback)=>Number.isFinite(Number(v))?clamp(Math.round(Number(v)),min,max):fallback;
const uuid=()=>globalThis.crypto?.randomUUID?.()||'local-'+Math.random().toString(36).slice(2)+'-'+Date.now().toString(36);
export function defaultPlan(s,overtime=false){
  const capacity=ownerCapacity(s)+(overtime?10:0);
  const admin=Math.min(Math.max(2,s.employees.length+1),Math.floor(capacity*.2));
  const sales=Math.floor(capacity*.28), learning=Math.max(1,Math.floor(capacity*.07)),rest=Math.max(1,Math.floor(capacity*.15));
  return {sales,delivery:Math.max(0,capacity-sales-admin-learning-rest),learning,admin,rest,overtime};
}
export function newGame(opts={}){
  const industry=Object.hasOwn(INDUSTRIES,opts.industry)?opts.industry:'digital';
  const difficulty=Object.hasOwn(DIFFICULTIES,opts.difficulty)?opts.difficulty:'normal';
  const d=DIFFICULTIES[difficulty],i=INDUSTRIES[industry];
  const savings=difficulty==='custom'?n(opts.savings,Math.max(i.setup,1000),1000000,d.savings):d.savings;
  const salary=difficulty==='custom'?n(opts.salary,0,30000,d.salary):d.salary;
  const living=difficulty==='custom'?n(opts.living,500,30000,d.living):d.living;
  const investment=difficulty==='custom'?n(opts.investment,i.setup,savings,Math.max(i.setup,Math.round(savings*.35))):Math.max(i.setup,Math.min(14000,Math.round(savings*.35)));
  let seed=n(opts.seed,1,4294967295,Math.floor(Math.random()*4294967294)+1);
  const s={schema:SAVE_SCHEMA,version:VERSION,id:uuid(),seed,rng:seed,seq:0,week:1,horizon:52,status:'playing',reason:null,industry,difficulty,goal:Object.hasOwn(GOALS,opts.goal)?opts.goal:'survival',name:String(opts.name||i.name).trim().slice(0,50)||i.name,companyCash:0,privateCash:savings,salary,living,employment:salary>0?'employed':'fulltime',noticeUntil:null,ownerHours:difficulty==='custom'?n(opts.ownerHours,8,30,d.ownerHours):d.ownerHours,energy:78,reputation:d.rep,skills:d.skills,demand:1,costMod:0,overheadMod:0,efficiency:0,shield:0,ownerPenalty:0,staffPenalty:0,channel:0,plan:null,monthOwnerHours:0,monthWeeks:0,employmentWeeks:0,monthDraws:0,negativeStreak:0,
    leads:[],contracts:[],invoices:[],employees:[],pending:[],seenEvents:[],lastEvent:null,event:null,ledger:[],log:[],decisions:[],history:[],months:[],achievements:[],upgrades:[],stats:{signed:0,completed:0,hired:0,paid:0,defaults:0,delayedPayments:0,lateDeliveries:0,cancelled:0,expired:0,negotiations:0},createdAt:new Date().toISOString()};
  entry(s,'Kapitał startowy',-investment,{account:'private',category:'transfer'});
  entry(s,'Kapitał wniesiony do firmy',investment,{category:'transfer'});
  spend(s,'Start działalności',i.setup,'setup');
  newLead(s,'private');newLead(s,'local');newLead(s,'referral');
  RiskAgent.openWeek(s);s.plan=defaultPlan(s);
  log(s,'Witaj w grze','Pierwsze zapytania są na pulpicie. Rozstrzygnij zdarzenie, zaplanuj godziny i zakończ tydzień.','good');
  checkAchievements(s);return s;
}
const ok=(message='',code)=>({ok:true,message,code});
const fail=message=>({ok:false,message});
const change=(s,type,code,extra={})=>s.decisions.push({week:s.week,type,code,...extra});
export function act(s,type,payload={}){
  if(s.status!=='playing')return fail('Rozgrywka jest zakończona. Wznów kampanię lub rozpocznij nową.');
  if(type==='event')return RiskAgent.resolve(s,Number(payload.index));
  if(type==='accept'||type==='reject'||type==='negotiate'){
    const l=s.leads.find(x=>x.id===payload.id&&x.status==='open');
    if(!l)return fail('Oferta nie jest już dostępna.');
    if(type==='accept'){CustomerAgent.accept(s,l);change(s,'contract','accepted',{segment:l.segment});checkAchievements(s);return ok('Podpisano kontrakt. Zaliczka i koszt realizacji uwzględnione w kasie.','accepted');}
    if(type==='reject'){l.status='rejected';change(s,'contract','rejected',{segment:l.segment});log(s,'Odrzucono ofertę',l.service);return ok('Oferta odrzucona.','rejected');}
    const result=CustomerAgent.negotiate(s,l,payload);if(result.ok){s.stats.negotiations++;change(s,'negotiate',result.code,{segment:l.segment});}return result;
  }
  if(type==='transfer'){
    const amount=money(Number(payload.amount));
    if(!Number.isFinite(amount)||amount<=0)return fail('Podaj dodatnią kwotę.');
    const withdrawal=payload.direction==='withdraw';
    if(withdrawal?amount>s.companyCash:amount>s.privateCash)return fail('Środki nie są dostępne w wybranym budżecie.');
    entry(s,withdrawal?'Wypłata właściciela':'Wpłata właściciela',withdrawal?-amount:amount,{category:'transfer'});
    entry(s,withdrawal?'Wypłata z firmy':'Dofinansowanie firmy',withdrawal?amount:-amount,{account:'private',category:'transfer'});
    if(withdrawal)s.monthDraws+=amount;
    change(s,'finance',withdrawal?'withdraw':'inject');return ok('Transfer zarejestrowany. Nie jest przychodem ani kosztem operacyjnym.');
  }
  if(type==='loan'){
    if(s.pending.some(p=>p.kind==='loan'))return fail('Najpierw spłać aktywne finansowanie.');
    entry(s,'Finansowanie pomostowe',2500,{category:'funding'});
    s.pending.push({week:s.week+6,title:'Spłata finansowania pomostowego',kind:'loan',effects:{repay:2500,cash:-250}});
    change(s,'finance','loan');log(s,'Finansowanie pomostowe','+2 500 zł teraz; za 6 tygodni 2 750 zł do spłaty.','warn');return ok('Finansowanie uruchomione. Koszt symulacji: 250 zł.');
  }
  if(type==='hire'){
    if(s.week<4)return fail('Zespół odblokowuje się w 4. tygodniu.');
    if(!['part','full'].includes(payload.type))return fail('Nieprawidłowy typ współpracy.');
    const r=HRAgent.hire(s,payload.type);if(r.ok){change(s,'team',payload.type);checkAchievements(s);}return r;
  }
  if(type==='dismiss'){
    const r=HRAgent.dismiss(s,payload.id);if(r.ok)change(s,'team','dismiss');return r;
  }
  if(type==='upgrade'){
    if(s.week<3)return fail('Inwestycje odblokowują się w 3. tygodniu.');
    const catalog=upgradeCatalog(s),u=catalog.find(x=>x.id===payload.id);
    if(!u||s.upgrades.includes(u.id))return fail('Inwestycja już zakupiona lub nie istnieje.');
    if(s.companyCash<u.cost)return fail('Za mało gotówki firmy.');
    spend(s,u.name,u.cost,'investment');s.upgrades.push(u.id);s.efficiency=clamp(s.efficiency+u.efficiency,0,.65);s.overheadMod+=u.overhead;
    s.skills=clamp(s.skills+(u.skill||0),0,100);s.reputation=clamp(s.reputation+(u.rep||0),0,100);s.shield=clamp(s.shield+(u.shield||0),0,20);
    change(s,'upgrade',u.id);log(s,'Inwestycja',u.name+' · '+u.desc,'good');checkAchievements(s);return ok('Inwestycja zaczyna działać od tej tury.');
  }
  if(type==='channel'){
    const x=Number(payload.channel);if(![0,1,2].includes(x))return fail('Nieprawidłowy kanał sprzedaży.');
    s.channel=x;change(s,'sales','channel_'+x);return ok('Kanał pozyskiwania zmieniony.');
  }
  if(type==='resign'){
    if(s.employment!=='employed')return fail('Nie jesteś w aktywnym zatrudnieniu.');
    s.employment='notice';s.noticeUntil=s.week+4;change(s,'career','resign');
    log(s,'Rozpoczęto okres wypowiedzenia',`W symulacji potrwa 4 tygodnie. Od T${s.noticeUntil} możesz pracować na pełen etat w firmie.`,'warn');return ok('Wypowiedzenie złożone w świecie gry.');
  }
  if(type==='followup'){
    const i=s.invoices.find(x=>x.id===payload.id&&x.status==='open');
    if(!i)return fail('Nie ma takiej otwartej faktury.');
    if(i.firstDue>s.week)return fail('Termin płatności jeszcze nie nadszedł.');
    if(i.lastFollowup===s.week)return fail('Już wysłano przypomnienie w tym tygodniu.');
    if(s.companyCash<40)return fail('Brak 40 zł na koszt obsługi.');
    spend(s,'Obsługa przypomnienia o płatności',40);i.lastFollowup=s.week;
    if(rand(s)<.60){entry(s,'Odzyskana wpłata · '+i.service,i.amount,{category:'payment'});i.amount=0;i.status='paid';i.paidWeek=s.week;s.stats.paid++;log(s,'Odzyskana należność',i.service,'good');change(s,'finance','followup_paid');return ok('Przypomnienie przyniosło skutek.');}
    i.due=s.week+1;change(s,'finance','followup_delayed');return ok('Klient prosi o kolejny tydzień.');
  }
  return fail('Nieznana akcja.');
}
export function upgradeCatalog(s){
  const i=INDUSTRIES[s.industry];
  return [
    {id:'equipment',name:i.equipment,cost:i.upgrade,overhead:0,efficiency:.12,skill:3,desc:'12 p.p. produktywności realizacji.'},
    {id:'automation',name:'Automatyzacja i AI',cost:1400,overhead:80,efficiency:.10,skill:5,desc:'10 p.p. produktywności, +80 zł kosztów miesięcznie.'},
    {id:'process',name:'Standardy i dokumentacja',cost:650,overhead:0,efficiency:.07,skill:6,desc:'7 p.p. produktywności i rozwój kompetencji.'},
    {id:'backup',name:'System kopii i ciągłości działania',cost:850,overhead:40,efficiency:.025,shield:12,desc:'Ochrona od części zdarzeń losowych przez 12 tygodni; +40 zł/mies.'},
    {id:'specialize',name:'Specjalizacja i certyfikacja',cost:1800,overhead:0,efficiency:.05,skill:12,rep:7,desc:'Większa wiedza, reputacja i wydajność.'}
  ];
}
export function planTotal(p){return ['sales','delivery','learning','admin','rest'].reduce((a,k)=>a+Number(p[k]||0),0);}
export function updatePlan(s,p){
  const limit=ownerCapacity(s)+(p.overtime?10:0);
  const plan={overtime:!!p.overtime};
  for(const k of ['sales','delivery','learning','admin','rest']){
    const v=Number(p[k]);if(!Number.isInteger(v)||v<0||v>limit)return fail('Każdy przydział godzin musi mieścić się w limicie.');
    plan[k]=v;
  }
  if(planTotal(plan)>limit)return fail('Przydzielono więcej godzin niż dostępne.');
  s.plan=plan;return ok();
}
export function endTurn(s,p=s.plan){
  if(s.status!=='playing')return fail('Kampania nie jest aktywna.');
  if(!s.event?.resolved)return fail('Najpierw rozstrzygnij zdarzenie tygodnia.');
  const valid=updatePlan(s,p);if(!valid.ok)return valid;
  const previous=s.week;
  const projected=projectSchedule(s,s.plan,null,1).rows[0];
  const staff=HRAgent.turn(s,s.plan);
  const done=CustomerAgent.deliver(s,s.plan,staff);
  CustomerAgent.collect(s,s.plan);CustomerAgent.expire(s);
  const leads=MarketAgent.turn(s,s.plan);
  const worked=RiskAgent.turn(s,s.plan);
  s.monthOwnerHours+=worked;s.monthWeeks++;if(s.employment!=='fulltime')s.employmentWeeks++;
  let month=null;
  if(monthOf(s.week+1)!==monthOf(s.week))month=CFOAgent.closeMonth(s);
  s.history.push({week:s.week,cash:s.companyCash,private:s.privateCash,reputation:s.reputation,energy:s.energy,hours:worked,backlog:backlog(s),receivables:receivables(s),leads,delivered:done,deliveryCapacity:projected.capacity,dueHours:projected.dueHours,shortfall:projected.shortfall,plan:{...s.plan}});
  change(s,'turn','end',{hours:worked});
  s.negativeStreak=s.companyCash<0||s.privateCash<0?s.negativeStreak+1:0;
  if(s.employment==='notice'&&s.week+1>=s.noticeUntil){s.employment='fulltime';s.noticeUntil=null;log(s,'Pełny etat we własnej firmie','Od kolejnego tygodnia masz więcej godzin biznesowych, ale brak pensji etatowej.','warn');}
  if(s.negativeStreak>=2){s.status='bankrupt';s.reason=s.privateCash<0?'private_cash':'company_cash';log(s,'Utrata płynności','Dwa kolejne tygodnie z ujemnym saldem firmy lub budżetu prywatnego.','danger');}
  else if(s.week>=s.horizon){s.status='campaign_end';s.reason=readiness(s).every(c=>c.ok)?'goal_met':'goal_unmet';log(s,'Koniec kampanii',s.reason==='goal_met'?'Cel kariery osiągnięty.':'Rok zakończony. Porównaj swoje wyniki z celem.','good');}
  else {s.week++;RiskAgent.openWeek(s);s.plan=defaultPlan(s);if(s.negativeStreak)log(s,'Ostrzeżenie: ujemne saldo','Masz kolejną turę na przywrócenie płynności.','danger');}
  checkAchievements(s);
  return {ok:true,week:previous,month,status:s.status,reason:s.reason,message:`Tydzień ${previous} zakończony.`};
}
export function continueCampaign(s){
  if(s.status!=='campaign_end')return fail('Nie można kontynuować tej rozgrywki.');
  s.horizon+=52;s.week++;s.status='playing';s.reason=null;RiskAgent.openWeek(s);s.plan=defaultPlan(s);log(s,'Nowy rok działalności','Kontynuujesz firmę bez zerowania postępów.','good');return ok('Rozpoczęto kolejny rok.');
}
export const ACHIEVEMENTS=[
  ['first_contract','Pierwsza sprzedaż','Podpisz pierwszy kontrakt.',s=>s.stats.signed>=1],
  ['first_delivery','Pierwsza realizacja','Zrealizuj pierwszy cykl.',s=>s.stats.completed>=1],
  ['first_payment','Pieniądze na koncie','Otrzymaj pierwszą płatność po realizacji.',s=>s.stats.paid>=1],
  ['first_profit','Na plusie','Zamknij pierwszy rentowny miesiąc.',s=>s.months.some(m=>m.net>0)],
  ['team','Pierwszy pracownik','Zatrudnij członka zespołu.',s=>s.stats.hired>=1],
  ['investor','Pracuj mądrzej','Zainwestuj w wydajność.',s=>s.upgrades.length>0],
  ['rep50','Zaufana marka','Osiągnij reputację 50/100.',s=>s.reputation>=50],
  ['rep90','Marka premium','Osiągnij reputację 90/100.',s=>s.reputation>=90],
  ['master','Mistrz rzemiosła biznesowego','Osiągnij kompetencje 90/100.',s=>s.skills>=90],
  ['cash25k','Płynna firma','Osiągnij 25 tys. zł gotówki firmy.',s=>s.companyCash>=25000],
  ['sales100k','100 tysięcy sprzedaży','Zrealizuj 100 tys. zł przychodu.',s=>s.ledger.reduce((a,e)=>a+e.revenue,0)>=100000],
  ['reserve','Poduszka','Osiągnij sześć miesięcy prywatnych kosztów.',s=>s.privateCash>=s.living*6],
  ['three_months','Powtarzalność','Zysk przez trzy kolejne miesiące.',s=>s.months.length>=3&&s.months.slice(-3).every(m=>m.net>0)],
  ['freedom','Na swoim','Zakończ pracę etatową po rozpoczęciu gry.',s=>s.decisions.some(d=>d.code==='resign')&&s.employment==='fulltime'],
  ['year','Rok przedsiębiorcy','Zakończ 52 tury.',s=>s.history.length>=52],
  ['goal','Cel osiągnięty','Spełnij docelowe warunki kariery.',s=>s.reason==='goal_met'],
];
function checkAchievements(s){for(const [id,name,desc,condition] of ACHIEVEMENTS){if(!s.achievements.includes(id)&&condition(s)){s.achievements.push(id);log(s,'Osiągnięcie: '+name,desc,'good');}}}
export function academyProgress(s){
  const learned=[
   s.history.length>=1, s.stats.signed>=1, s.stats.negotiations>0||s.stats.completed>=2, s.stats.signed>=4,
   s.months.length>=1&&s.stats.paid>0, s.decisions.filter(d=>d.type==='event').length>=6,
   s.months.length>=2, s.stats.completed>=6, s.upgrades.length>0||s.employees.length>0, s.months.length>=3];
  return MODULES.map((m,j)=>({id:m[0],title:m[1],desc:m[2],done:learned[j]}));
}
export function snapshot(s){
 const current=s.ledger.filter(e=>e.month===monthOf(s.week));
 return {month:monthOf(s.week),revenue:current.reduce((a,e)=>a+e.revenue,0),expense:current.reduce((a,e)=>a+e.expense,0),cash:s.companyCash,private:s.privateCash,receivables:receivables(s),overdue:owed(s),backlog:backlog(s),ownerCapacity:ownerCapacity(s),staffCapacity:staffCapacity(s),efficiency:efficiency(s),overhead:monthlyOverhead(s),payroll:weeklyPayroll(s),reserve:s.privateCash/Math.max(1,s.living),forecast:CFOAgent.forecast(s),mentor:MentorAgent.assess(s)};
}
