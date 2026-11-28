import {contractKind,contractType,scheduleNext,mayStart,maxDuration,currentDiscount,serviceName,missedWeeks,cancellationRisk} from './contracts.js';
import {policy,costBreakdown,adminEffects} from './policies.js';
import {INDUSTRIES, DIFFICULTIES, SEGMENTS, EVENTS, GOALS} from './data.js';
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export const money=n=>Math.round(n);
export const rand=s=>{
  let x=s.rng>>>0;
  x^=x<<13; x^=x>>>17; x^=x<<5;
  s.rng=(x>>>0)||1;
  return s.rng/4294967296;
};
export const between=(s,a,b)=>a+(b-a)*rand(s);
export const int=(s,a,b)=>Math.floor(between(s,a,b+1));
export const pick=(s,a)=>a[int(s,0,a.length-1)];
export const monthOf=w=>Math.floor((w-1)*12/52)+1;
export function log(s,title,body,level='info'){
  s.log.unshift({week:s.week,title,body,level});
  if(s.log.length>350)s.log.length=350;
}
export function entry(s,label,delta=0,{account='company',category='operating',revenue=0,expense=0}={}){
  delta=money(delta); revenue=money(revenue); expense=money(expense);
  if(account==='company') s.companyCash+=delta;
  else if(account==='private') s.privateCash+=delta;
  s.ledger.push({week:s.week,month:monthOf(s.week),label,delta,account,category,revenue,expense});
}
export const spend=(s,label,n,category='operating')=>entry(s,label,-Math.max(0,money(n)),{category,expense:Math.max(0,money(n))});
export const activeContracts=s=>s.contracts.filter(c=>['active','scheduled'].includes(c.status));
export const openInvoices=s=>s.invoices.filter(i=>i.status==='open');
export const receivables=s=>openInvoices(s).reduce((a,i)=>a+i.amount,0);
export const backlog=s=>activeContracts(s).reduce((a,c)=>a+c.remaining,0);
export const owed=s=>openInvoices(s).filter(i=>i.firstDue<s.week).reduce((a,i)=>a+i.amount,0);
export const monthlyOverhead=s=>costBreakdown(s).total;
// Modelled compensation and employment support are charged every week, even without work.
export const STAFF_ROLES={
  full:{name:'Pełny etat',hours:32,pay:1050,setup:950,support:650},
  part:{name:'Część etatu',hours:16,pay:560,setup:550,support:345}
};
export const employeeSupport=e=>Math.round(Math.max(0,e.hours)*650/32*(e.hours<=16?345/325:1));
export const employeeCost=e=>e.pay+employeeSupport(e);
export const weeklyPayroll=s=>s.employees.reduce((a,e)=>a+employeeCost(e),0);
export const weeklyWages=s=>s.employees.reduce((a,e)=>a+e.pay,0);
export const weeklyTeamSupport=s=>s.employees.reduce((a,e)=>a+employeeSupport(e),0);
export const onboardingFactor=(s,e)=>e.hiredWeek==null?1:s.week-e.hiredWeek===0?.65:s.week-e.hiredWeek===1?.85:1;
export const energyCapacityFactor=energy=>energy<25?.7:energy<45?.85:1;
export const ownerCapacity=s=>Math.max(8,Math.round((s.employment==='fulltime'?40:s.ownerHours)*energyCapacityFactor(s.energy)-s.ownerPenalty));
export const staffCapacity=s=>Math.max(0,Math.round(s.employees.reduce((a,e)=>a+e.hours*(.70+e.morale*.003)*onboardingFactor(s,e),0)-s.staffPenalty));
export const skillEfficiency=s=>.16*(1-(1-clamp(s.skills,0,100)/100)**2);
export const efficiency=s=>clamp(1+Math.min(.20,s.efficiency)+skillEfficiency(s)+policy(s,'workspace').efficiency,.75,1.20);
export const teamEfficiency=s=>clamp(1+Math.min(.10,s.efficiency*.4)+policy(s,'workspace').efficiency,.80,1.10);
export const staffEffectiveCapacity=(s,p)=>Math.round(staffCapacity(s)*(1-adminEffects(s,p).teamLoss));
export const deliveryCapacity=(s,p,staff=staffEffectiveCapacity(s,p))=>Math.round(p.delivery*efficiency(s)+staff*teamEfficiency(s));
// A limited, transparent risk after committing the plan. Capacity shown in the UI is nominal.
export function disruptionForecast(s,p,capacity=deliveryCapacity(s,p)){
  if(capacity<=0)return {chance:0,min:0,max:0};
  const hasWork=activeContracts(s).some(c=>c.status==='active'&&c.remaining>0||c.status==='scheduled'&&c.nextCycle<=s.week&&mayStart(c,s.week));
  const fatigue=s.energy<45?.08:0;
  const chance=hasWork?clamp((.07+.035*s.employees.length+fatigue+(adminEffects(s,p).teamPenalty?.07:0)+(p.overtime?.035:0))*DIFFICULTIES[s.difficulty].volatility*(s.shield>0?.45:1),0,.42):0;
  const min=Math.min(capacity,Math.max(1,Math.ceil(capacity*.10)));
  return {chance,min,max:Math.min(capacity,Math.max(min,Math.ceil(capacity*.25)))};
}
export function rollDisruption(s,p,capacity){
  const risk=disruptionForecast(s,p,capacity);
  if(!risk.chance||rand(s)>=risk.chance)return 0;
  const lost=int(s,risk.min,risk.max);
  const causes=s.employees.length?['Nieplanowana poprawka','Awaria sprzętu','Nieobecność pracownika']:['Nieplanowana poprawka','Awaria sprzętu','Pilna sprawa organizacyjna'];
  const cause=pick(s,causes);
  log(s,'Zakłócenie realizacji',cause+': −'+lost+' efektywnych godzin w tej turze. Rezerwa czasowa ogranicza skutki dla terminów.','warn');
  return lost;
}
// Skill helps prospecting, but reputation strongly changes access and the volume of attractive leads.
export const newClientLimit=s=>s.reputation>=85?5:s.reputation>=60?4:s.reputation>=35?3:2;
export const referralChance=s=>s.reputation>=70?.18:0;
export function marketLeadEstimate(s,p){
  const i=INDUSTRIES[s.industry],channelFactor=([1,1.08,.92][s.channel]||1)*(s.channel===0&&s.reputation>45?1.15:1);
  return p.sales/4.5*i.demand*s.demand*channelFactor*(.9+.35*(1-(1-s.skills/100)**2))*(.60+.80*(s.reputation/100)**2)*policy(s,'marketing').factor;
}
// A returning customer has their own stable identity and one outstanding follow-up per completed contract.
export const repeatReady=s=>s.contracts.filter(c=>c.status==='complete'&&c.repeatDue!=null&&c.repeatDue<=s.week&&c.repeatExpiry>=s.week&&!c.repeatStatus).sort((a,b)=>a.repeatDue-b.repeatDue);
export function newLead(s,forceSegment=null,source=null){
  if(s.leads.filter(l=>l.status==='open').length>=12)return null;
  const i=INDUSTRIES[s.industry];
  const r=rand(s),seg=forceSegment||(r<.17&&s.week>=4&&s.reputation>=60?'corp':r<.43&&s.reputation>=25?'local':r<.62&&s.reputation>=45?'referral':'private');
  const d=SEGMENTS[seg];
  const hours=Math.max(6,Math.round(i.minHours*between(s,...d.hours)/2)*2);
  // Price reflects competitive client budgets, but materials/transport depend on work, not the agreed price.
  const competition=between(s,.78,1.03)*(s.demand<.9?.94:1);
  const price=Math.max(250,Math.round(hours*i.rate*between(s,...d.price)*(.88+s.reputation*.0024)*competition/50)*50);
  const cost=Math.max(30,money(hours*i.rate*clamp(i.costRatio+s.costMod+policy(s,'materials').cost+between(s,-.025,.035),.045,.55)));
  const pay=int(s,...d.pay);
  const advance=clamp(Math.round(between(s,...d.advance)*(.65+s.reputation*.007)*20)*5/100,0,.8);
  let duration=clamp(Math.ceil(hours/Math.max(10,ownerCapacity(s)*.75+staffCapacity(s)*.7))+int(s,0,1),1,8);
  // Only business customers offer the explicitly recurring agreement types.
  let kind='oneoff',cycles=1;
  if(s.week>=6&&(seg==='local'||seg==='corp')){
    const offer=rand(s);
    if(offer<.12){kind='weekly';cycles=4;duration=1;}
    else if(offer<.24){kind='monthly';cycles=3;duration=Math.min(duration,4);}
    else if(offer<.34){kind='ongoing';duration=Math.min(duration,4);}
  }
  const l={id:'L'+(++s.seq),segment:seg,service:source?serviceName(source):pick(s,i.services),price,cost,hours,pay,advance,duration,cycles,kind,qualityBonus:policy(s,'materials').quality,expires:s.week+int(s,2,4),status:'open',negotiated:false,basePrice:price,basePay:pay,baseAdvance:advance,baseDuration:duration, reliability:d.reliability};
  if(source)Object.assign(l,{repeatOf:source.id,customerKey:source.customerKey||source.id});
  s.leads.push(l); return l;
}
export const MarketAgent={
  turn(s,plan){
    const i=INDUSTRIES[s.industry],d=DIFFICULTIES[s.difficulty];
    const seasonal=1+.13*Math.sin(s.week*2*Math.PI/26);
    const target=1+(seasonal-1)+between(s,-.07,.07)*d.volatility;
    s.demand=clamp(s.demand*.84+target*.16,.38,1.85);
    const expected=marketLeadEstimate(s,plan);
    let count=Math.floor(expected)+(rand(s)<expected%1?1:0);
    if(referralChance(s)>0&&rand(s)<referralChance(s))count++;
    count=clamp(count,0,newClientLimit(s));
    for(const c of s.contracts)if(c.repeatDue!=null&&!c.repeatStatus&&c.repeatExpiry<s.week)c.repeatStatus='expired';
    let returning=0,created=0;
    for(const c of repeatReady(s)){
      if(returning>=5)break;
      const l=newLead(s,c.segment,c);if(!l)break;
      c.repeatStatus='offered';returning++;
      s.stats.repeatOffers=(s.stats.repeatOffers||0)+1;
      log(s,'Powracający klient',`${l.service} [${l.id}]: klient z umowy ${c.id} wraca z nową ofertą, bez godzin sprzedaży.`,'good');
    }
    for(let j=0;j<Math.min(count,5-returning);j++)if(newLead(s))created++;
    if(created)log(s,'Nowe kontakty',`Rynek: ${created} nowych zapytań po ${plan.sales} h sprzedaży.`,'good');
    else if(plan.sales>0&&!returning)log(s,'Brak nowych zapytań','Rynek nie dał rezultatu w tym tygodniu. Testuj ofertę, kanał i czas.');
    return created+returning;
  }
};
export const CustomerAgent={
  negotiate(s,l,terms){
    if(l.negotiated||l.status!=='open')return {ok:false,message:'Oferta jest już negocjowana lub nieaktualna.'};
    const price=money(Number(terms.price)), advance=clamp(Number(terms.advance)/100,0,.8),pay=Math.round(Number(terms.pay)),duration=Math.round(Number(terms.duration));
    if(![price,advance,pay,duration].every(Number.isFinite)||price<l.basePrice*.65||price>l.basePrice*1.5||pay<1||pay>12||duration<1||duration>maxDuration(l))return {ok:false,message:'Warunki poza realistycznym zakresem.'};
    const costPressure=(price/l.basePrice-1)*1.22 + (advance-l.baseAdvance)*.94 + (l.basePay-pay)*.035 + (duration-l.baseDuration)*.07;
    const chance=clamp(.72-costPressure*1.25+(s.skills-20)/300+s.reputation/400-SEGMENTS[l.segment].sensitivity*.14,.08,.92);
    l.negotiated=true;
    if(rand(s)<chance){
      Object.assign(l,{price,advance,pay,duration});
      log(s,'Negocjacje udane',`${l.service}: klient zaakceptował nowe warunki.`,'good');
      return {ok:true,code:'accepted',message:'Klient przyjął warunki. Możesz podpisać kontrakt.'};
    }
    if(rand(s)<.30+clamp(costPressure,0,.45)){
      l.status='lost'; log(s,'Klient wycofał ofertę','Nie zaakceptował warunków. Szukaj kolejnych szans.','warn');
      return {ok:true,code:'lost',message:'Klient wycofał ofertę.'};
    }
    log(s,'Kontrpropozycja','Klient obstaje przy warunkach wyjściowych.');
    return {ok:true,code:'counter',message:'Klient odrzucił nowe warunki, pozostaje przy pierwotnej ofercie.'};
  },
  startCycle(s,c){
    c.status='active';c.remaining=c.hours;c.deadline=s.week+c.duration-1;c.cycleStart=s.week;c.late=false;c.lateWeeks=0;c.delayWeeks=0;c.cycleDiscount=0;c.extensionUsed=false;c.agreementOffered=false;
    c.advancePaid=money(c.price*c.advance);
    if(c.advancePaid)entry(s,'Zaliczka · '+c.service,c.advancePaid,{category:'advance'});
    spend(s,'Koszt realizacji · '+c.service,c.cost,'direct');
  },
  accept(s,l){
    l.status='won';
    const c={...l,service:serviceName(l),id:'K'+(++s.seq),leadId:l.id,cycle:1,completedCycles:0};
    delete c.expires;delete c.negotiated;
    this.startCycle(s,c);s.contracts.push(c);
    s.stats.signed++;
    log(s,'Podpisano kontrakt',`${c.service} [${c.id}]: ${c.price.toLocaleString('pl-PL')} zł${contractKind(c)!=='oneoff'?' / cykl · '+contractType(c):''}; termin realizacji do końca T${c.deadline}.`,'good');
    return c;
  },
  deliver(s,plan,staff,lostHours=0){
    for(const c of s.contracts)if(c.status==='scheduled'&&c.nextCycle<=s.week){if(mayStart(c,s.week))this.startCycle(s,c);else{c.status='complete';c.remaining=0;}}
    let available=Math.max(0,deliveryCapacity(s,plan,staff)-lostHours);
    const original=available;
    for(const c of activeContracts(s).filter(c=>c.status==='active').sort((a,b)=>a.deadline-b.deadline)){
      const used=Math.min(c.remaining,available);c.remaining-=used;available-=used;
      if(c.remaining===0){
                // Old saves have lateWeeks but not delayWeeks; the current cycle retains accrued delays.
        c.delayWeeks=Math.max(missedWeeks(c),s.week-c.deadline);
        const late=c.delayWeeks>0;
        const price=Math.max(c.advancePaid,money(c.price*(1-currentDiscount(c))));
        entry(s,'Przychód · '+c.service,0,{category:'revenue',revenue:price});
        const balance=price-c.advancePaid;
        if(balance>0){
          s.invoices.push({id:'F'+(++s.seq),contractId:c.id,service:c.service,amount:balance,original:balance,due:s.week+c.pay,firstDue:s.week+c.pay,status:'open',delays:0,reliability:c.reliability});
        }
        s.stats.completed++;c.completedCycles++;
        const repGain=late?0:Math.min(100-s.reputation,Math.max(0,1+(c.qualityBonus||0)));
        s.reputation=clamp(s.reputation+repGain,0,100);
        const discountLost=c.price-price;
        if(late)c.hadDelays=true;
        log(s,'Zlecenie zrealizowane',`${c.service} [${c.id}]: przychód ${price.toLocaleString('pl-PL')} zł, pozostała należność ${balance.toLocaleString('pl-PL')} zł.${discountLost>0?' Rabat: '+discountLost.toLocaleString('pl-PL')+' zł.':''} ${late?'Bez odbudowy reputacji.':'Reputacja +'+repGain+' pkt.'}`,late?'warn':'good');
        // Only open-ended agreements may be ended by the customer with the existing four-week notice.
        // Already started cycles and previous invoices remain intact.
        if(contractKind(c)==='ongoing'&&c.noticeEnd==null){
          const risk=clamp((.04+.10*(1-s.reputation/100)+(late?.10:0))*DIFFICULTIES[s.difficulty].volatility,.015,.30);
          if(rand(s)<risk){
            c.noticeEnd=s.week+5;c.clientNotice=true;
            log(s,'Klient wypowiedział abonament',`${c.service} [${c.id}]: zmiana potrzeb lub dostawcy. Okres wypowiedzenia do końca T${c.noticeEnd-1}; rozpoczęte cykle pozostają.`,'warn');
          }
        }
        scheduleNext(c,s.week);
        // Satisfied clients may return, but only when the original commitment is fulfilled
        // and the customer was not lost to delays or notice.
        if(c.status==='complete'&&!c.hadDelays&&!late&&c.noticeEnd==null&&rand(s)<.15+s.reputation*.003){
          c.repeatDue=s.week+int(s,2,5);c.repeatExpiry=c.repeatDue+3;
        }
      }else if(s.week>=c.deadline){
        c.delayWeeks=missedWeeks(c)+1;c.late=true;c.lateWeeks=(c.lateWeeks||0)+1;c.hadDelays=true;
        s.stats.lateDeliveries++;
        const risk=cancellationRisk(c,c.delayWeeks);
        if(risk===1||rand(s)<risk){
          c.status='cancelled';c.remaining=0;c.endReason='client';if(c.advancePaid)entry(s,'Zwrot zaliczki · '+c.service,-c.advancePaid,{category:'refund'});
          s.stats.cancelled++;s.reputation=clamp(s.reputation-10,0,100);
          log(s,'Klient zerwał kontrakt',`${c.service} [${c.id}]: ${c.delayWeeks}. niedotrzymany tydzień, zwrot zaliczki ${c.advancePaid} zł. Poniesione koszty nie wracają. Reputacja −10 pkt.`,'danger');
        }else{
          s.reputation=clamp(s.reputation-3,0,100);
          log(s,'Niedotrzymany termin',`${c.service} [${c.id}]: pozostało ${c.remaining} h. Rabat wzrósł do ${Math.round(currentDiscount(c)*100)}%, reputacja −3 pkt. Kolejny niedotrzymany tydzień: ${Math.round(cancellationRisk(c)*100)}% ryzyka zerwania.`,'warn');
        }
      }
    }
    return original-available;
  },
  collect(s,plan){
    for(const i of openInvoices(s)){
      if(i.due>s.week)continue;
      const chance=clamp(i.reliability-.07+adminEffects(s,plan).paymentBonus+s.skills/550-i.delays*.045,.47,.99);
      if(rand(s)<chance){
        entry(s,'Wpłata · '+i.service,i.amount,{category:'payment'});i.paidWeek=s.week;i.amount=0;i.status='paid';s.stats.paid++;
        log(s,'Płatność otrzymana',`${i.service}: środki trafiły do kasy firmy.`,'good');
      }else if(i.delays>=3 && rand(s)<.38){
        entry(s,'Utrata należności · '+i.service,0,{category:'writeoff',expense:i.amount});i.lostAmount=i.amount;i.amount=0;i.status='writtenoff';s.stats.defaults++;
        log(s,'Nieściągalna należność','Kontrahent nie reguluje płatności. Odpis obciąża wynik, bez wpływu pieniędzy.','danger');
      }else{
        i.delays++;i.due=s.week+int(s,1,3);s.stats.delayedPayments++;
        log(s,'Płatność opóźniona',`${i.service}: przelew przesunięty na T${i.due}.`,'warn');
      }
    }
  },
  expire(s){
    for(const l of s.leads)if(l.status==='open'&&l.expires<=s.week){l.status='expired';s.stats.expired++;}
  }
};
export const HRAgent={
  turn(s,plan){
    const wages=weeklyWages(s),support=weeklyTeamSupport(s);
    if(wages)spend(s,'Wynagrodzenia zespołu',wages,'payroll');
    if(support)spend(s,'Zaplecze i koszty zatrudnienia',support,'team_support');
    const staff=staffEffectiveCapacity(s,plan);
    const effects=adminEffects(s,plan);
    if(effects.teamPenalty){log(s,'Zespół potrzebuje organizacji',`Koordynacja ${effects.available}/${effects.required} h: −${Math.round(effects.teamLoss*100)}% mocy zespołu.`,'warn');}
    for(const e of s.employees){e.morale=clamp(e.morale+effects.moraleDelta,20,100);}
    return staff;
  },
  hire(s,type){
    const role=STAFF_ROLES[type==='full'?'full':'part'];
    if(s.employees.length>=8)return {ok:false,message:'Limit 8 pracowników w tej edycji.'};
    if(s.companyCash<role.setup+employeeCost(role))return {ok:false,message:'Brak gotówki na wdrożenie i pierwszą wypłatę.'};
    spend(s,'Wdrożenie pracownika',role.setup,'payroll');
    s.employees.push({...role,id:'E'+(++s.seq),morale:75,type,hiredWeek:s.week});s.stats.hired++;
    log(s,'Nowy członek zespołu',`${role.name}, koszt całkowity ${employeeCost(role)} zł / tydzień. Wdrożenie: 65% i 85% mocy w dwóch pierwszych tygodniach.`,'good');return {ok:true};
  },
  dismiss(s,id){
    const e=s.employees.find(x=>x.id===id);if(!e)return {ok:false,message:'Nie znaleziono pracownika.'};
    spend(s,'Koszt zakończenia współpracy',e.pay*2,'payroll');s.employees=s.employees.filter(x=>x.id!==id);
    log(s,'Zmiana zespołu','Zakończono współpracę. Symulacja uwzględnia koszt dwóch tygodni.','warn');return {ok:true};
  }
};
export function privateShortfall(s){
  if(monthOf(s.week+1)===monthOf(s.week))return Math.max(0,-s.privateCash);
  const salary=money(s.salary*(s.employmentWeeks+(s.employment!=='fulltime'?1:0))/Math.max(1,s.monthWeeks+1));
  return Math.max(0,s.living-s.privateCash-salary);
}
export const CFOAgent={
  closeMonth(s){
    const month=monthOf(s.week);
    const breakdown=costBreakdown(s);for(const cost of breakdown.rows)if(cost.amount)spend(s,cost.label,cost.amount,cost.category);
    const rows=s.ledger.filter(e=>e.month===month);
    const revenue=rows.reduce((a,e)=>a+e.revenue,0);
    const expense=rows.reduce((a,e)=>a+e.expense,0);
    const before=revenue-expense;
    const tax=Math.max(0,money(before*.15));
    if(tax)spend(s,'Modelowy podatek (15% dodatniego wyniku)',tax,'tax');
    const net=before-tax;
    const salary=money(s.salary*s.employmentWeeks/Math.max(1,s.monthWeeks));
    if(salary)entry(s,'Pensja etatowa',salary,{account:'private',category:'salary'});
    entry(s,'Koszty życia',-s.living,{account:'private',category:'living'});
    const rec={costs:breakdown.rows,month,week:s.week,revenue,expense,tax,net,cash:s.companyCash,private:s.privateCash,salary,ownerHours:Math.round(s.monthOwnerHours/Math.max(1,s.monthWeeks)*10)/10,draws:s.monthDraws,receivables:receivables(s),overdue:owed(s)};
    s.months.push(rec);s.monthOwnerHours=0;s.monthWeeks=0;s.employmentWeeks=0;s.monthDraws=0;
    log(s,`Zamknięcie miesiąca ${month}`,`Przychód ${revenue.toLocaleString('pl-PL')} zł · zysk po modelowym podatku ${net.toLocaleString('pl-PL')} zł · gotówka ${s.companyCash.toLocaleString('pl-PL')} zł.`,net>=0?'good':'warn');
    return rec;
  },
  forecast(s,weeks=8){
    let cash=s.companyCash, personal=s.privateCash;const result=[{week:s.week-1,cash,stress:cash,personal}];
    let stress=cash;
    for(let w=s.week;w<s.week+weeks;w++){
      const payments=openInvoices(s).filter(i=>i.due===w).reduce((a,i)=>a+i.amount,0);
      const stressPayments=openInvoices(s).filter(i=>i.due+2===w).reduce((a,i)=>a+Math.round(i.amount*.85),0);
      cash+=payments;stress+=stressPayments;
      cash-=weeklyPayroll(s);stress-=weeklyPayroll(s);
      for(const p of s.pending.filter(p=>p.week===w)){cash+=p.effects.cash||0;cash+=(p.effects.funding||0)-(p.effects.repay||0);stress+=p.effects.cash||0;stress+=(p.effects.funding||0)-(p.effects.repay||0);}
      if(monthOf(w+1)!==monthOf(w)){
        const futureMonth=monthOf(w)>monthOf(s.week);
        const forecastState={...s,employment:s.employment==='notice'&&w>=s.noticeUntil?'fulltime':s.employment,policies:futureMonth?{...s.policies,...s.pendingPolicies}:s.policies};
        const oh=monthlyOverhead(forecastState);cash-=oh;stress-=oh;
        personal+=(s.employment!=='fulltime'&&w<(s.noticeUntil||Infinity)?s.salary:0)-s.living;
      }
      result.push({week:w,cash,stress,personal});
    }return result;
  }
};
function fits(s,event){
  return event.min<=s.week&&({any:true,active:activeContracts(s).length>0,receivable:openInvoices(s).length>0,staff:s.employees.length>0,completed:s.stats.completed>0,employed:s.employment!=='fulltime'})[event.req];
}
export function applyEffects(s,effects,label){
  if(effects.cash<0)spend(s,label,-effects.cash);
  else if(effects.cash>0)entry(s,label,effects.cash,{category:'adjustment'});
  if(effects.funding)entry(s,label+' · finansowanie',effects.funding,{category:'funding'});
  if(effects.repay)entry(s,label+' · spłata kapitału',-effects.repay,{category:'funding'});
  if(effects.private)entry(s,label,effects.private,{account:'private',category:'personal'});
  const limits={energy:[0,100],reputation:[0,100],skills:[0,100],demand:[.35,1.85],costMod:[-.07,.25],efficiency:[0,.65],overheadMod:[-300,1900],shield:[0,20],ownerPenalty:[-12,22],staffPenalty:[0,50]};
  const map={rep:'reputation',skill:'skills',overhead:'overheadMod'};
  for(const [k,v] of Object.entries(effects)){const key=map[k]||k;if(limits[key])s[key]=clamp(s[key]+v,...limits[key]);}
  if(effects.lead)for(let j=0;j<effects.lead;j++)newLead(s);
  const first=activeContracts(s).find(c=>c.status==='active');
  if(effects.backlog&&first)first.remaining+=effects.backlog;
  for(const e of s.employees){if(effects.staffMorale)e.morale=clamp(e.morale+effects.staffMorale,20,100);if(effects.staffPay)e.pay+=effects.staffPay;}
  const invoice=openInvoices(s).sort((a,b)=>a.due-b.due)[0];
  if(invoice){
    if(effects.invoiceDelay){invoice.due+=effects.invoiceDelay;invoice.delays++;}
    if(effects.invoicePart){
      const amount=Math.max(0,money(invoice.amount*effects.invoicePart));
      if(amount){invoice.amount-=amount;entry(s,label+' · część należności',amount,{category:'payment'});if(invoice.amount===0){invoice.status='paid';s.stats.paid++;}}
    }
  }
}
// Deterministic part of end-of-week energy/learning. Events and random costs are not forecast.
export function ownerPlanEffects(s,plan=s.plan){
  const used=plan.sales+plan.delivery+plan.learning+plan.admin;
  const reference=s.employment==='fulltime'?38:s.ownerHours;
  const admin=adminEffects(s,plan),learningGain=plan.learning*.55;
  const energyRaw=s.energy+2+plan.rest*.9-Math.max(0,used-reference*.73)*.65-(plan.overtime?6:0);
  const energy=clamp(energyRaw,0,100),skills=clamp(s.skills+learningGain+admin.skillBonus,0,100);
  return {used,admin,learningGain,energy,skills,energyPotential:energyRaw-s.energy,
    capacityFactor:energyCapacityFactor(energy),higherCostRisk:energy<35};
}
export const RiskAgent={
  openWeek(s){
    s.ownerPenalty=0;s.staffPenalty=0;
    const due=s.pending.filter(p=>p.week<=s.week);s.pending=s.pending.filter(p=>p.week>s.week);
    for(const p of due){applyEffects(s,p.effects,p.title+' · skutek');log(s,'Konsekwencja wcześniejszej decyzji',p.title,'warn');}
    let possible=EVENTS.filter(e=>fits(s,e)&&!s.seenEvents.includes(e.id));
    if(!possible.length)possible=EVENTS.filter(e=>fits(s,e)&&e.id!==s.lastEvent);
    const urgent=possible.filter(e=>(e.category==='Płynność'&&s.companyCash<3000)||(e.category==='Energia'&&s.energy<40)||(e.category==='Realizacja'&&backlog(s)>ownerCapacity(s)*2));
    const choice=pick(s,urgent.length&&rand(s)<.55?urgent:possible);
    s.event={id:choice.id,resolved:false,choice:null};s.lastEvent=choice.id;
  },
  resolve(s,index){
    if(!s.event||s.event.resolved)return {ok:false,message:'Zdarzenie już rozstrzygnięto.'};
    const event=EVENTS.find(e=>e.id===s.event.id),choice=event?.choices[index];
    if(!choice)return {ok:false,message:'Nieprawidłowa decyzja.'};
    const observed=()=>({companyCash:s.companyCash,privateCash:s.privateCash,reputation:s.reputation,energy:s.energy,skills:s.skills,demand:s.demand,ownerCapacity:ownerCapacity(s),staffCapacity:staffCapacity(s),backlog:backlog(s),openLeads:s.leads.filter(l=>l.status==='open').length,overhead:monthlyOverhead(s)});
    const before=observed();
    applyEffects(s,choice.effects,event.title);
    const after=observed(),deltas=Object.fromEntries(Object.keys(before).map(k=>[k,Math.round((after[k]-before[k])*100)/100]).filter(([,v])=>v!==0));
    if(choice.delay)s.pending.push({week:s.week+choice.delay.weeks,title:event.title+' — '+choice.label,effects:choice.delay.effects});
    s.event={...s.event,resolved:true,choice:index,deltas};s.seenEvents.push(event.id);
    log(s,event.title,choice.explain,'info');s.decisions.push({week:s.week,type:'event',code:event.id,choice:index});
    return {ok:true,message:choice.explain,eventId:event.id};
  },
  turn(s,plan){
    const effects=ownerPlanEffects(s,plan);
    s.energy=effects.energy;
    s.skills=effects.skills;
    if(s.shield>0)s.shield--;
    const risk=(s.energy<35?.10:.025)*DIFFICULTIES[s.difficulty].volatility*(s.shield>0?.45:1);
    if(rand(s)<risk){const cost=int(s,120,440);spend(s,'Nieplanowany koszt operacyjny',cost);s.energy=clamp(s.energy-5,0,100);log(s,'Nieplanowany wydatek',`Usterka lub poprawka kosztuje ${cost} zł.`,'warn');}
    if(effects.admin.reputationRisk&&activeContracts(s).length>0){s.reputation=clamp(s.reputation-1,0,100);}
    return effects.used;
  }
};
export function readiness(s){
  const g=GOALS[s.goal];const recent=s.months.slice(-g.months);
  const reserve=s.privateCash/Math.max(1,s.living);
  const checks=[
    {label:`Zysk po obciążeniach ≥ ${g.income.toLocaleString('pl-PL')} zł przez ${g.months} mies.`,ok:recent.length===g.months&&recent.every(m=>m.net>=g.income)},
    {label:`Prywatna rezerwa ≥ ${g.reserve} mies.`,ok:reserve>=g.reserve},
    {label:`Praca właściciela ≤ ${g.hours} h tygodniowo`,ok:recent.length===g.months&&recent.every(m=>m.ownerHours<=g.hours)},
    {label:'Dodatnia gotówka firmy i brak opóźnionych należności / zobowiązań',ok:s.companyCash>0&&owed(s)===0&&!s.pending.some(p=>(p.effects.repay||0)>s.companyCash)},
    {label:'Firma jest podstawowym zajęciem',ok:s.employment==='fulltime'},
  ];
  if(g.employees)checks.push({label:`Co najmniej ${g.employees} pracowników`,ok:s.employees.length>=g.employees});
  return checks;
}
export const MentorAgent={
  assess(s){
    const recent=s.months.slice(-3);
    const avg=recent.length?recent.reduce((a,m)=>a+m.net,0)/recent.length:0;
    const forecast=CFOAgent.forecast(s);
    const min=Math.min(...forecast.map(x=>x.stress));
    const reserve=s.privateCash/Math.max(1,s.living);
    const monthly=monthlyOverhead(s)+weeklyPayroll(s)*52/12;
    const scores=[
      {label:'Sprzedaż',score:clamp(Math.round(s.stats.signed/Math.max(1,s.week-1)*65+s.reputation*.42),0,100)},
      {label:'Rentowność',score:clamp(Math.round(50+avg/160),0,100)},
      {label:'Płynność',score:clamp(Math.round(s.companyCash/Math.max(1,monthly)*30+(min>=0?20:0)-owed(s)/150),0,100)},
      {label:'Ryzyko',score:clamp(Math.round(reserve*12+(s.stats.defaults===0?14:0)+(min>=0?12:0)),0,100)},
      {label:'Organizacja',score:clamp(Math.round(40+s.efficiency*75+s.skills*.25-s.stats.lateDeliveries/Math.max(1,s.week)*25),0,100)},
      {label:'Równowaga',score:clamp(Math.round(s.energy),0,100)},
    ];
    const comments=[];
    if(min<0)comments.push('Prognoza stresowa wskazuje ujemną kasę. Ustal zaliczki, skróć terminy płatności albo ogranicz stałe koszty.');
    if(receivables(s)>s.companyCash*1.1&&receivables(s)>1000)comments.push('Należności są większe od gotówki. Faktura nie płaci rachunków — liczy się termin faktycznego przelewu.');
    if(reserve<3)comments.push('Rezerwa prywatna jest mniejsza niż trzy miesiące kosztów życia. Wypłaty właściciela i rezygnacja z etatu wymagają ostrożności.');
    if(s.energy<45)comments.push('Energia jest niska. Dodatkowe godziny nie zawsze zwiększają wynik; odpoczynek i delegowanie mogą ograniczyć koszty błędów.');
    if(backlog(s)>Math.max(1,ownerCapacity(s)+staffCapacity(s))*2)comments.push('Portfel pracy przewyższa najbliższe moce. Ustal kolejkę i nie obiecuj terminów bez sprawdzenia godzin.');
    if(s.stats.signed===0&&s.week>3)comments.push('Brak podpisanych kontraktów. Waliduj płatną ofertę przed większym zakupem sprzętu.');
    if(recent.length&&avg<0)comments.push('Ostatnie miesiące są nierentowne. Przelicz koszt realizacji i stałe wydatki — sama sprzedaż nie wystarczy.');
    if(s.employees.length&&backlog(s)<staffCapacity(s))comments.push('Zatrudnienie bez portfela pracy tworzy koszt. Porównuj wykorzystanie zespołu z wynagrodzeniami.');
    if(!comments.length)comments.push('Nie widać pilnego zagrożenia. Sprawdź wynik i przepływy w scenariuszu słabszego popytu; utrzymuj powtarzalną sprzedaż.');
    const score=Math.round(scores.reduce((a,x)=>a+x.score,0)/scores.length);
    return {score,scores,comments,checks:readiness(s)};
  }
};
