import {contractKind,contractType,recurring,intervalOf,cycleLabel,serviceName,maxDuration,subcontractCost,subcontractAvailable,breakFee,agreementFee,cancellationRefund,extensionChance,agreementChance,currentDiscount,missedWeeks,cancellationRisk} from './contracts.js';
import {POLICIES,policyChoice,costBreakdown,adminUsed,adminRemaining,adminEffects,mentorMode,MENTOR_MODES} from './policies.js';
import {deadlineFor,planCapacity,projectSchedule,salesForecast,alleviate} from './planning.js';
import {ownerPlanEffects,disruptionForecast,teamEfficiency,staffEffectiveCapacity,STAFF_ROLES,employeeCost,onboardingFactor,privateShortfall} from './agents.js';
import {VERSION,INDUSTRIES,DIFFICULTIES,GOALS,EVENTS,SEGMENTS,FEEDBACK} from './data.js';
import {newGame,act,endTurn,continueCampaign,defaultPlan,planTotal,updatePlan,fitPlan,monthlyReview,ownerCapacity,staffCapacity,efficiency,monthlyOverhead,weeklyPayroll,receivables,backlog,owed,activeContracts,openInvoices,monthOf,snapshot,upgradeCatalog,academyProgress,ACHIEVEMENTS,MentorAgent,readiness} from './engine.js';
import {serialize, parseSave, saveGame, readGame, clearGame, download} from './storage.js';
import {optedIn,setConsent,record,flush,eraseRun,feedback} from './telemetry.js';
const $=s=>document.querySelector(s), app=$('#app'), dialog=$('#dialog'), header=$('#header-state'), importFile=$('#import-file'), toast=$('#toast');
let state=null,tab='dashboard',saveOk=true,planDraft=null,toastTimer,imported=null,stored=readGame();
let activeMillis=0, timerStarted=null;
function pauseTiming(){if(timerStarted!==null){activeMillis+=performance.now()-timerStarted;timerStarted=null;}}
function startTiming(reset=false){pauseTiming();if(reset)activeMillis=0;if(state?.status==='playing'&&document.visibilityState!=='hidden')timerStarted=performance.now();}
function timingCode(){pauseTiming();return activeMillis<60000?'under_1m':activeMillis<180000?'1_3m':activeMillis<600000?'3_10m':'10m_plus';}
document.addEventListener('visibilitychange',()=>document.visibilityState==='hidden'?pauseTiming():startTiming());
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const format=n=>Math.round(n||0).toLocaleString('pl-PL');
const cash=n=>format(n)+' zł', pct=n=>Math.round(n)+'%', sign=n=>n>=0?'positive':'negative';
const academyHelp=()=>mentorMode(state)==='academy';
const statusLabel={active:'W realizacji',scheduled:'Kolejny cykl',complete:'Zakończony',cancelled:'Zerwany',open:'Oczekuje',paid:'Opłacona',writtenoff:'Nieściągalna'};
const careerLabel={employed:'Etat + firma',notice:'Okres wypowiedzenia',fulltime:'Na własny rachunek'};
const reasons={company_cash:'Firma utraciła płynność',private_cash:'Zabrakło pieniędzy na życie',goal_met:'Cel kariery osiągnięty',goal_unmet:'Rok zakończony'};
const nav=[['dashboard','⌂','Pulpit'],['market','◎','Rynek i klienci'],['contracts','▤','Kontrakty'],['finance','₿','Finanse'],['team','♟','Zespół i rozwój'],['academy','◈','Akademia'],['log','≡','Dziennik'],['settings','⚙','Ustawienia']];
function btn(label,action,attrs='',kind=''){return `<button type="button" class="btn ${kind}" data-action="${action}" ${attrs}>${label}</button>`;}
function pill(txt,color=''){return `<span class="pill ${color}">${esc(txt)}</span>`;}
function panel(title,body,extra='',className=''){return `<section class="panel ${className}"><div class="panel-header"><h3>${title}</h3>${extra}</div>${body}</section>`;}
const metric=(label,value,meta='',color='')=>`<div class="panel kpi"><span class="kpi-label">${label}</span><strong class="kpi-value ${color}">${value}</strong><span class="kpi-meta">${meta}</span></div>`;
const progress=(label,n)=>`<div><div class="metric-line"><span>${esc(label)}</span><strong>${format(n)}/100</strong></div><progress value="${n}" max="100" class="${n<35?'danger':n<60?'warning':''}" aria-label="${esc(label)}"></progress></div>`;
const checkRows=checks=>checks.map(x=>`<div class="goal-check ${x.ok?'done':''}"><span class="mark">${x.ok?'✓':'○'}</span><span>${esc(x.label)}</span></div>`).join('');
const note=(message,type='')=>`<div class="notice ${type}">${message}</div>`;
function showToast(message,type='good'){
  if(!message)return;toast.textContent=message;toast.className='toast '+type;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.textContent='';},4400);
}
function commit(backup=false){const r=saveGame(state,{backup});saveOk=r.ok;if(!r.ok)showToast('Nie udało się zapisać w przeglądarce. Wyeksportuj plik zapisu.','error');}
function modal(title,body){
  dialog.innerHTML=`<div class="dialog-content"><div class="dialog-title"><h2>${title}</h2><button class="dialog-close" data-action="close-dialog" aria-label="Zamknij">×</button></div>${body}</div>`;
  if(!dialog.open)dialog.showModal();
}
function closeModal(){if(dialog.open)dialog.close();}
function confirmModal(title,body,action,label='Potwierdź',attrs='',danger=false){
  modal(title,`<p>${body}</p><div class="dialog-actions">${btn('Anuluj','close-dialog','','ghost')}${btn(label,action,attrs,danger?'danger':'primary')}</div>`);
}
function currentSave(){
  stored=readGame();return stored;
}
function welcome(){
  const saved=currentSave(),backup=readGame(true);
  header.innerHTML='<div class="header-state"><span class="small">Gra bez konta · zapis na urządzeniu</span></div>';
  app.innerHTML=`<main class="welcome"><section class="intro"><div class="eyebrow">Symulator przedsiębiorcy · kampania 52 tygodnie</div><h1>Zbuduj firmę na własnych zasadach.</h1><p class="hero-lead">Zdobywaj klientów, negocjuj, licz marżę i przepływy, zatrudniaj ludzi. Rynek ma własne zasady, a Twoje decyzje mają konsekwencje.</p></section>
  ${saved.ok?`<div class="panel panel-pad resume"><div><div class="eyebrow">Automatyczny zapis</div><h2>${esc(saved.state.name)}</h2><p class="muted">Tydzień ${saved.state.week} / ${saved.state.horizon} · ${esc(INDUSTRIES[saved.state.industry].name)} · ${cash(saved.state.companyCash)} w firmie</p></div>${btn('Kontynuuj rozgrywkę','resume','','primary')}</div>`:saved.error?note('Zapis główny jest nieczytelny. Możesz spróbować kopii zapasowej albo wczytać plik.','warning'):''}
  ${backup.ok?`<div class="row">${btn('Przywróć poprzedni tydzień','restore-backup','','ghost')}<span class="small">Kopia bezpieczeństwa: T${backup.state.week}</span></div>`:''}
  <form id="setup" class="panel panel-pad stack">
    <div class="row between"><div><div class="eyebrow">Nowa kariera</div><h2>Wybierz swoją drogę</h2></div>${pill('Bez logowania','green')}</div>
    <div><h3>1. Branża</h3><div class="choice-grid">${Object.entries(INDUSTRIES).map(([id,i],j)=>`<label class="choice"><input type="radio" name="industry" value="${id}" ${j===0?'checked':''}><div class="industry-icon">${i.icon}</div><strong>${esc(i.name)}</strong><p>${esc(i.desc)}</p><p>Start: ${cash(i.setup)} · koszty podstawowe: ${cash(i.overhead)}/mies.</p></label>`).join('')}</div></div>
    <div class="grid2"><label class="field"><span>2. Poziom trudności</span><select name="difficulty" id="difficulty">${Object.entries(DIFFICULTIES).map(([id,d])=>`<option value="${id}" ${id==='normal'?'selected':''}>${esc(d.name)} — ${id==='custom'?'własne parametry':cash(d.savings)+' kapitału'}</option>`).join('')}</select><span class="small" id="difficulty-desc"></span></label>
    <label class="field"><span>Nazwa firmy (opcjonalnie)</span><input name="name" placeholder="Np. Nova Studio" maxlength="50"><span class="small">Pozostaje wyłącznie w lokalnym zapisie.</span></label></div>
    <div id="custom-fields" hidden><div class="details grid2"><label class="field"><span>Oszczędności ogółem (zł)</span><input type="number" name="savings" min="1000" max="1000000" value="20000"></label><label class="field"><span>Kapitał wniesiony do firmy (zł)</span><input type="number" name="investment" min="400" max="1000000" value="7000"></label><label class="field"><span>Pensja netto (zł/mies.)</span><input type="number" name="salary" min="0" max="30000" value="5000"></label><label class="field"><span>Życie prywatne (zł/mies.)</span><input type="number" name="living" min="500" max="30000" value="4000"></label><label class="field"><span>Czas na firmę przy etacie (h/tydz.)</span><input type="number" name="ownerHours" min="8" max="30" value="18"></label></div><p class="small">Nie podawaj realnych danych, jeśli nie chcesz — to gra.</p></div>
    <label class="field"><span>3. Cel kariery</span><select name="goal" id="goal">${Object.entries(GOALS).map(([id,g])=>`<option value="${id}" ${id==='survival'?'selected':''}>${esc(g.name)}</option>`).join('')}</select><span class="small" id="goal-desc"></span></label>
    <label class="checkbox"><input type="checkbox" name="analytics" ${optedIn()?'checked':''}><span>Dobrowolnie udostępniam statystyki rozgrywki, aby pomóc rozwijać grę. Nie obejmują nazwy firmy, realnych finansów, adresu e-mail ani pełnego zapisu. <a href="./privacy.html" target="_blank" rel="noopener">Zasady prywatności</a>.</span></label>
    <div class="row between"><button type="submit" class="btn primary">Rozpocznij nową karierę →</button>${btn('Wczytaj zapis z pliku','import','','secondary')}</div>
    <p class="small">Gra jest fikcyjną symulacją. Podatki i obciążenia to parametry modelowe, nie aktualne polskie przepisy.</p>
  </form></main>`;
  setupFields();
}
function setupFields(){
  const form=$('#setup');if(!form)return;
  const d=DIFFICULTIES[form.difficulty.value];$('#custom-fields').hidden=form.difficulty.value!=='custom';
  $('#difficulty-desc').textContent=form.difficulty.value==='custom'?'Ustaw kapitał i dostępny czas.':`Pensja ${cash(d.salary)}/mies. · życie ${cash(d.living)}/mies. · ${d.ownerHours}h/tydz. na firmę`;
  $('#goal-desc').textContent=GOALS[form.goal.value].desc;
}
function launch(opts){
  state=newGame(opts);tab='dashboard';planDraft=null;setConsent(!!opts.analytics);clearGame();commit();record(state,'start','new');render();startTiming(true);showToast('Powodzenia! Twój pierwszy tydzień właśnie się rozpoczął.');
}
function kpis(){
  const s=state;return `<div class="grid4">
  ${metric('Gotówka firmy',cash(s.companyCash),'Dostępne środki · nie przychód',sign(s.companyCash))}
  ${metric('Należności',cash(receivables(s)),owed(s)?'Po terminie: '+cash(owed(s)):'Oczekiwane przelewy',owed(s)?'warn':'')}
  ${metric('Budżet prywatny',cash(s.privateCash),Math.max(0,s.privateCash/s.living).toFixed(1).replace('.',',')+' mies. rezerwy',sign(s.privateCash))}
  <div class="panel kpi"><span class="kpi-label">Energia właściciela</span><strong class="kpi-value ${s.energy<40?'warn':''}">${format(s.energy)}<small>/100</small></strong><progress value="${s.energy}" max="100" aria-label="Energia" class="${s.energy<35?'danger':s.energy<60?'warning':''}"></progress><span class="kpi-meta">Reputacja ${format(s.reputation)}/100</span></div></div>`;
}
function chart(data,title='Prognoza gotówki',history=false){
  if(!data.length)return '<div class="empty">Brak danych do wykresu.</div>';
  const values=data.flatMap(x=>history?[x.cash,x.private]:[x.cash,x.stress]);
  const min=Math.min(0,...values),max=Math.max(min+1000,...values);
  const W=340,H=188,L=43,R=9,T=12,B=26,w=W-L-R,h=H-T-B;
  const x=i=>L+i*w/Math.max(1,data.length-1), y=v=>T+h-(v-min)/(max-min)*h;
  const line=k=>data.map((d,i)=>`${i?'L':'M'}${x(i).toFixed(2)} ${y(d[k]).toFixed(2)}`).join(' ');
  let grid='';
  for(let j=0;j<=4;j++){let value=min+(max-min)*j/4;grid+=`<line class="gridline" x1="${L}" y1="${y(value)}" x2="${W-R}" y2="${y(value)}"/><text x="${L-5}" y="${y(value)+3}" text-anchor="end">${(value/1000).toFixed(Math.abs(value)>=10000?0:1)}k</text>`;}
  const skip=Math.max(1,Math.ceil(data.length/7));data.forEach((d,i)=>{if(i%skip===0||i===data.length-1)grid+=`<text x="${x(i)}" y="${H-8}" text-anchor="middle">T${d.week}</text>`;});
  return `<div class="chart-wrap"><svg role="img" aria-label="${esc(title)}" viewBox="0 0 ${W} ${H}" class="chart" xmlns="http://www.w3.org/2000/svg">${grid}<path d="${line(history?'private':'stress')}" fill="none" stroke="${history?'#9eb6c3':'#edba62'}" stroke-width="2" stroke-dasharray="${history?'none':'5 4'}" stroke-linejoin="round"/><path d="${line('cash')}" fill="none" stroke="#a6d08d" stroke-width="2.8" stroke-linejoin="round"/>${data.map((d,i)=>`<circle cx="${x(i)}" cy="${y(d.cash)}" r="2.7" fill="#a6d08d"/>`).join('')}</svg><div class="legend"><span><i style="background:#a6d08d"></i>Firma ${history?'':'(bazowy)'}</span><span><i style="background:${history?'#9eb6c3':'#edba62'}"></i>${history?'Budżet prywatny':'Stresowy'}</span></div></div>`;
}
function eventDeltaText(deltas){
 const names={companyCash:['Gotówka firmy',' zł'],privateCash:['Budżet prywatny',' zł'],reputation:['Reputacja',' pkt'],energy:['Energia',' pkt'],skills:['Kompetencje',' pkt'],demand:['Popyt',' p.p.'],ownerCapacity:['Czas właściciela',' h'],staffCapacity:['Moce zespołu',' h'],backlog:['Pozostała praca',' h'],openLeads:['Otwarte oferty',''],overhead:['Koszty stałe',' zł/mies.']};
 if(!deltas)return '';
 return Object.entries(deltas).filter(([k,v])=>Object.hasOwn(names,k)&&Number.isFinite(v)).map(([k,v])=>names[k][0]+' '+(v>0?'+':'')+format(k==='demand'?v*100:v)+names[k][1]).join(' · ');
}
function eventPanel(){
  const ev=EVENTS.find(e=>e.id===state.event.id);if(!ev)return '';
  return panel('Decyzja tygodnia',`<div class="event-body"><div class="row between"><h2>${esc(ev.title)}</h2>${pill(ev.category,'amber')}</div><p>${esc(ev.body)}</p>
  ${state.event.resolved?`<div class="notice success"><strong>✓ ${esc(ev.choices[state.event.choice].label)}</strong>${mentorMode(state)!=='veteran'?'<p>'+esc(ev.choices[state.event.choice].explain)+'</p>':''}${eventDeltaText(state.event.deltas)?'<p class="small">'+esc(eventDeltaText(state.event.deltas))+'</p>':''}${ev.choices[state.event.choice].delay?'<p class="small">Ta decyzja ma również odroczone konsekwencje.</p>':''}</div>`:`<div class="event-options">${ev.choices.map((c,i)=>`<button class="event-option" data-action="event" data-index="${i}"><span class="letter">${'ABC'[i]}</span><span>${esc(c.label)}</span></button>`).join('')}</div>`}</div>`,pill(state.event.resolved?'Rozstrzygnięte':'Wymagana decyzja',state.event.resolved?'green':'amber'),'event');
}
function leadsPanel(limit=99){
  const leads=state.leads.filter(l=>l.status==='open');
  return panel('Oferty na biurku',leads.length?table(['Zlecenie / klient','Wartość','Praca','Realizacja do','Zaliczka',''],leads.slice(0,limit).map(l=>[
  `<strong>${esc(serviceName(l))}</strong><div class="small">${esc(SEGMENTS[l.segment].name)}${l.repeatOf?' · Powracający klient':''} · #${esc(l.id)}${' · '+contractType(l)} · oferta do T${l.expires}</div>`,
  `<strong class="mono">${cash(l.price)}</strong>`,l.hours+' h',`<strong>Kon. T${deadlineFor(state.week,l.duration)}</strong><div class="small">${l.duration} tyg.</div>`,pct(l.advance*100),btn('Otwórz →','lead',`data-id="${esc(l.id)}"`,'small secondary')])):'<div class="empty">Brak ofert. Sprzedaż i zadowoleni klienci przynoszą nowe zapytania.</div>',`<div class="row"><span class="small">${leads.length} / 12 otwartych</span>${leads.length>limit?btn('Wszystkie','nav','data-tab="market"','small ghost'):''}</div>`);
}
function timeline(limit=12){
  return `<div class="timeline">${state.log.slice(0,limit).map(l=>`<div class="event-line ${esc(l.level)}"><div class="log-head"><span class="small">T${l.week}</span><strong>${esc(l.title)}</strong></div><p>${esc(l.body)}</p></div>`).join('')||'<div class="empty">Brak zdarzeń.</div>'}</div>`;
}
const planFields=[['sales','Sprzedaż i pozyskiwanie'],['delivery','Realizacja zleceń'],['learning','Nauka i rozwój'],['admin','Administracja i zespół'],['rest','Odpoczynek']];
const leadRange=r=>r.min===r.max?String(r.min):r.min+'–'+r.max;
function planPreview(p){
  const cap=planCapacity(state,p),rows=projectSchedule(state,p).rows,now=rows[0],sales=salesForecast(state,p),fix=alleviate(state,p);
  const delta=fix.delivery-p.delivery,fromSales=p.sales-fix.sales;
  const total=planTotal(p);
  const after=salesForecast(state,fix),admin=adminEffects(state,p),disturbance=disruptionForecast(state,p,cap.delivery);
  return `<div class="capacity-summary">
   <div><span class="small">Moce realizacji T${state.week}</span><strong class="capacity-number">${cap.delivery}<small> h</small></strong><span class="small">${p.delivery} h × ${pct(cap.multiplier*100)} właściciel + ${cap.staff} h × ${pct(cap.teamMultiplier*100)} zespół</span></div>
   <div><span class="small">Do wykonania do końca T${state.week}</span><strong class="capacity-number">${now.dueHours}<small> h</small></strong><span class="small">Łącznie z zaległościami · portfel ${now.backlog} h</span></div>
   <div class="${now.shortfall?'capacity-alert':'capacity-ok'}"><span class="small">${now.shortfall?'Brakuje do terminu':'Nadwyżka względem terminów'}</span><strong class="capacity-number">${now.shortfall||Math.max(0,cap.delivery-now.dueHours)}<small> h</small></strong><span class="small">${now.shortfall?'Zlecenia zagrożone opóźnieniem':'Wcześniejsza realizacja kolejnych zleceń'}</span></div>
  </div>
  <div class="utilization"><div class="util-track" role="img" aria-label="Podział czasu właściciela">${planFields.map(([key,label])=>`<span class="time-${key}" title="${label}: ${p[key]} h" style="width:${100*p[key]/Math.max(1,cap.owner)}%"></span>`).join('')}</div><div class="util-legend">${planFields.map(([key,label])=>`<span><i class="time-${key}"></i>${label.split(' ')[0]} ${p[key]} h</span>`).join('')}<span>Wolne ${Math.max(0,cap.owner-total)} h</span></div></div>
  <div class="sales-insight"><div><span class="small">Pozyskiwanie po tej turze</span><strong>${leadRange(sales)} nowych ofert</strong><span class="small">Szacunek dla ${p.sales} h sprzedaży · ${sales.slots} wolnych miejsc · limit nowych klientów wg reputacji: ${sales.commercialLimit}${sales.repeats?' · w tym powracający: '+sales.repeats:''}</span></div>${now.shortfall&&delta?btn('Przesuń '+delta+' h na realizację','rebalance','','small secondary'):''}${now.shortfall&&delta?`<p class="small">Przesunięcie: ${delta-fromSales} h wolnego czasu + ${fromSales} h sprzedaży. Prognoza ofert: ${leadRange(sales)} → ${leadRange(after)}.</p>`:''}${academyHelp()&&now.shortfall&&!delta?'<p class="small">Brak wolnego czasu i czasu sprzedaży do przeniesienia. Rozważ inne przydziały, nadgodziny, zespół lub mniej kontraktów.</p>':''}</div>
  ${admin.teamPenalty?note('Za mało koordynacji: '+admin.available+'/'+admin.required+' h. Zespół traci '+pct(admin.teamLoss*100)+' mocy.','warning'):''}
  ${disturbance.chance>0?`<div class="risk-strip ${now.dueHours>cap.delivery-disturbance.max?'risk':''}"><div><strong>Ryzyko zakłócenia: ${pct(disturbance.chance*100)}</strong><span class="small">Możliwa strata ${disturbance.min}–${disturbance.max} h po zakończeniu planowania</span></div><div><strong>Rezerwa: ${Math.max(0,cap.delivery-now.dueHours)} h</strong><span class="small">Wariant po zakłóceniu: ${cap.delivery-disturbance.max} h mocy</span></div></div>`:''}
  ${state.employees.length?`<div class="small">Planowane wykorzystanie mocy firmy: <strong>${pct(cap.delivery?now.used/cap.delivery*100:0)}</strong> · całkowity tygodniowy koszt zespołu: <strong>${cash(weeklyPayroll(state))}</strong> niezależnie od obłożenia.</div>`:''}
  <div class="schedule-heading"><strong>Harmonogram realizacji</strong><span class="small">kolejność według terminu</span></div>
  <div class="schedule-list">${rows.map((r,j)=>`<div class="schedule-row ${j===0?'current':''}"><span class="week-label">T${r.week} ${j===0?'<small>TERAZ</small>':''}</span><div><div class="load-track" role="img" aria-label="${r.used} z ${r.capacity} h wykorzystane"><span style="width:${r.capacity?100*r.used/r.capacity:0}%" class="${r.shortfall?'overload':'load-fill'}"></span></div><span class="small">${r.used}/${r.capacity} h pracy · do terminu ${r.dueHours} h</span></div><strong class="${r.shortfall?'negative':'positive'}">${r.shortfall?'−'+r.shortfall+' h':'✓ '+r.free+' h wolne'}</strong></div>${r.missed.length?`<div class="missed-list">${r.missed.map(c=>`<span>#${esc(c.id)} ${esc(serviceName(c))} · ${c.hours} h po terminie T${c.deadline}</span>`).join('')}</div>`:''}`).join('')}</div>
  <p class="small">T${state.week}: aktualne moce i podpisane umowy. Kolejne tygodnie: gdyby powtórzyć obecny plan i wydajność. Bez nowych ofert, zmian morale, zakłóceń i zrywania umów. Wdrażani pracownicy stopniowo uzyskują pełną wydajność. Cykle zgodnie z umową; wydłużenie realizacji może przesunąć następny start. W przyszłych tygodniach administracja nie obejmuje dzisiejszych zużytych godzin. Oferty to szacunek, nie gwarancja.</p>`;
}
const explainedFields=['learning','admin','rest'];
const oneDecimal=n=>Number(n.toFixed(1)).toLocaleString('pl-PL',{minimumFractionDigits:0,maximumFractionDigits:1});
const signedPoints=n=>{const v=Number(n.toFixed(1));return (v>0?'+':v<0?'−':'')+oneDecimal(Math.abs(v));};
function planEffectsText(s,p){
  const e=ownerPlanEffects(s,p),a=e.admin;
  const learningApplied=Math.min(e.learningGain,Math.max(0,100-s.skills));
  const learning=s.skills>=100?'Kompetencje 100/100 · maksimum':
    (learningApplied>0?'+'+oneDecimal(learningApplied)+' pkt z nauki':'Brak przyrostu z nauki')+
    ' · po turze '+oneDecimal(e.skills)+'/100'+(a.skillBonus?' (z administracją)':'');
  const adminDetails=[
    a.paymentBonus?'Wpłaty +6 p.p.':'Brak bonusu wpłat',
    ...(a.skillBonus&&s.skills+learningApplied<100?['premia nauki +'+oneDecimal(Math.min(a.skillBonus,100-s.skills-learningApplied))]:[]),
    ...(a.required?['koordynacja '+a.available+'/'+a.required+' h']:[]),
    ...(a.teamPenalty?['zespół −'+pct(a.teamLoss*100)+' mocy']:[]),
    ...(a.moraleDelta?['morale '+(a.moraleDelta>0?'+1':'−2')]:[]),
    ...(a.reputationRisk?['−1 reputacji, jeśli po turze pozostaną umowy']:[]),
    ...(a.manualContacts?['do '+a.manualContacts+(a.manualContacts===1?' przypomnienia':' przypomnień')]:[]),
    ...(adminUsed(s)?['wolne '+a.available+' h']:[]),
  ];
  const delta=e.energy-s.energy,limited=Math.abs(delta-e.energyPotential)>.001;
  const rest='Energia '+oneDecimal(s.energy)+' → '+oneDecimal(e.energy)+' ('+signedPoints(delta)+' pkt)'+
    (limited?' · limit '+oneDecimal(e.energy)+' (potencjał '+signedPoints(e.energyPotential)+')':'')+
    (e.capacityFactor<1?' · czas pracy × '+pct(e.capacityFactor*100):'')+
    (e.higherCostRisk?' · ryzyko kosztów ×4':'');
  return {
    learning:{text:learning,color:learningApplied>0?'positive':''},
    admin:{text:adminDetails.join(' · '),color:a.teamPenalty||a.reputationRisk||a.moraleDelta<0?'negative':a.paymentBonus?'positive':''},
    rest:{text:rest,color:delta<-.001||e.capacityFactor<1?'negative':delta>.001?'positive':''}
  };
}
function planEffectsMarkup(id,effects){
  const v=effects[id];return `<div id="plan-effect-${id}" class="plan-effect ${v.color}">${esc(v.text)}</div>`;
}
function refreshEffects(p,good){
  const effects=good?planEffectsText(state,p):null;
  for(const id of explainedFields){
    const el=$('#plan-effect-'+id);if(!el)continue;
    const v=effects?.[id];el.textContent=v?.text||'—';el.className='plan-effect '+(v?.color||'');
  }
}
function planPanel(){
  let p=planDraft||state.plan,cap=ownerCapacity(state)+(p.overtime?10:0);
  const effects=planEffectsText(state,state.plan);
  return panel('01 / Plan tygodnia i moce przerobowe',`<div class="planning-workspace"><form id="plan" class="plan-form"><div class="plan-title">Czas właściciela <strong id="capacity">${cap} h</strong></div>
  ${planFields.map(([id,label])=>`<div class="plan-row"><label for="plan-${id}"><i class="time-${id}"></i>${label}</label><input id="plan-${id}" type="number" min="${id==='admin'?adminUsed(state):0}" max="100" step="1" name="${id}" value="${p[id]}" inputmode="numeric" aria-label="${label}"${explainedFields.includes(id)?' aria-describedby="plan-effect-'+id+'"':''}></div>${explainedFields.includes(id)?planEffectsMarkup(id,effects):''}`).join('')}
  <label class="checkbox"><input type="checkbox" name="overtime" ${p.overtime?'checked':''}> +10 h nadgodzin (kosztem energii)</label><div id="plan-remaining" class="plan-remaining"><span>Nieprzydzielone godziny</span><strong>${cap-planTotal(p)} h</strong></div>
  <div class="row">${btn('Balans','preset','data-preset="balanced"','small ghost')}${btn('Sprzedaż','preset','data-preset="sales"','small ghost')}${btn('Realizacja','preset','data-preset="delivery"','small ghost')}${btn('Odpoczynek','preset','data-preset="rest"','small ghost')}</div>
  ${adminUsed(state)?note('Wykorzystano już '+adminUsed(state)+' h administracji na przypomnienia o fakturach.'): ''}<p class="small plan-forecast-note">Prognozy przed zdarzeniami losowymi. Kompetencje wspierają wydajność, sprzedaż i płatności. Przypomnienia zużywają godziny administracji.</p><p class="small">Godziny są Twoim budżetem: sprzedaż nie realizuje zamówień. Zespół pracuje dodatkowo. Przydział przechodzi na kolejny tydzień. Jeśli zmaleje limit, plan zostanie proporcjonalnie skrócony.</p></form><div class="plan-preview" id="plan-preview" aria-live="polite">${planPreview(state.plan)}</div></div>`,`<span class="week-marker">TYDZIEŃ ${state.week}</span>`,'planning');
}
function dashboard(){
  const snap=snapshot(state),last=state.months.at(-1);
  const forecastMin=Math.min(...snap.forecast.map(x=>x.stress));
  let risk=state.negativeStreak?note('Ujemne saldo. Dwa takie tygodnie z rzędu kończą rozgrywkę.','danger'):forecastMin<0?note('Prognoza stresowa schodzi poniżej zera: '+cash(forecastMin)+'.','warning'):academyHelp()?note('Wskazówka CFO: należności ≠ gotówka. Każda faktura ma termin zapłaty.'):'';

  return `<div class="titlebar"><div><div class="eyebrow">Twoja firma · miesiąc ${monthOf(state.week)}</div><h2>${esc(state.name)}</h2></div><div class="row">${pill(careerLabel[state.employment],'blue')}${pill('Kompetencje '+format(state.skills)+'/100')}${pill('Popyt '+pct(state.demand*100),state.demand<.85?'amber':'green')}</div></div>${kpis()}
  ${state.status!=='playing'?endPanel():`${privateShortfall(state)>0?note('Budżet prywatny: prognozowany niedobór '+cash(privateShortfall(state))+' po tej turze. '+btn('Finanse','nav','data-tab="finance"','small secondary'),'warning'):''}${state.week===1?note('<strong>Pierwsza tura:</strong> wybierz decyzję tygodnia, przejrzyj oferty i podpisz maksymalnie tyle pracy, ile możesz dostarczyć. Ustal plan godzin, a potem kliknij Zakończ tydzień.'):''}${planPanel()}<div class="operations-lower">${eventPanel()}${leadsPanel(5)}</div><div class="dashboard-lower">${panel('Prognoza gotówki',chart(snap.forecast)+'<p class="small panel-pad">8 tygodni, znane należności i stałe koszty. W stresie wpłaty są opóźnione i pomniejszone. Nie zakłada nowych kontraktów ani nieznanego podatku.</p>')}${panel('Dziennik zdarzeń',timeline(6),btn('Pełny','nav','data-tab="log"','small ghost'))}</div>${risk}`}${last?panel('Ostatni zamknięty miesiąc',`<div class="grid3 panel-pad"><div><span class="small">Przychód</span><h2>${cash(last.revenue)}</h2></div><div><span class="small">Zysk po modelowym podatku</span><h2 class="${sign(last.net)}">${cash(last.net)}</h2></div><div><span class="small">Wypłaty właściciela</span><h2>${cash(last.draws)}</h2></div></div>`,btn('Raport mentora','nav','data-tab="academy"','small ghost')):''}`;
}
function endPanel(){
  const win=state.reason==='goal_met',crash=state.status==='bankrupt';
  return `<section class="panel end-box"><div class="eyebrow">${crash?'Koniec rozgrywki':'Koniec kampanii'}</div><h2 class="${crash?'negative':'positive'}">${esc(reasons[state.reason]||'Wyniki kariery')}</h2><p>${crash?'Dwa kolejne tygodnie z ujemnym saldem. Sprawdź dziennik i finanse, aby znaleźć przyczyny.':win?'Gratulacje — spełniłeś warunki zwycięstwa.':'Przetrwałeś rok. Nie wszystkie warunki celu zostały osiągnięte.'}</p><div class="panel panel-pad" style="text-align:left">${checkRows(readiness(state))}</div><div class="row" style="justify-content:center">${btn('Raport mentora','nav','data-tab="academy"','primary')}${crash?btn('Wczytaj kopię zapasową','restore-backup','','secondary'):btn('Kontynuuj kolejny rok','continue-year','','secondary')}${btn('Menu główne','home','','ghost')}</div></section>`;
}
function market(){
  const i=INDUSTRIES[state.industry];const available=state.status==='playing';
  return `<div class="titlebar"><div><div class="eyebrow">Market Agent</div><h2>Rynek i klienci</h2></div>${pill('Popyt '+pct(state.demand*100),state.demand>=1?'green':'amber')}</div><div class="grid3">
  ${metric('Reputacja',format(state.reputation)+'/100','Wpływa na liczbę ofert, ceny i zaliczki')}
  ${metric('Podpisane kontrakty',format(state.stats.signed),'Zrealizowane cykle: '+state.stats.completed)}
  ${metric('Otwarty pipeline',state.leads.filter(l=>l.status==='open').length,'Oferty od powracających: '+(state.stats.repeatOffers||0))}</div>
  ${panel('Kanał pozyskiwania',`<div class="panel-pad stack"><p class="muted">Wybierz sposób dotarcia do potencjalnych klientów. Sprzedaż generuje nowe oferty. Zadowoleni klienci mogą wrócić z kolejną ofertą bez dodatkowych godzin sprzedaży.</p><div class="row">${i.channels.map((c,j)=>btn(esc(c),'channel',`data-channel="${j}" ${available?'':'disabled'}`,state.channel===j?'primary':'secondary')).join('')}</div><p class="small">Popyt zależy od branży, sezonu, reputacji, wiedzy i czasu. Obecny plan: ${state.plan.sales} h sprzedaży → ok. ${leadRange(salesForecast(state))} nowych zapytań. Zmień czas na pulpicie.</p></div>`)}
  ${leadsPanel()}
  ${panel('Historia sprzedaży',table(['Usługa','Segment','Cena za cykl','Status'],state.leads.slice().reverse().slice(0,40).map(l=>[esc(serviceName(l)),esc(SEGMENTS[l.segment].name)+(l.repeatOf?' · Powracający':''),cash(l.price),pill(({open:'Otwarta',won:'Podpisana',rejected:'Odrzucona',lost:'Wycofana',expired:'Wygasła'})[l.status]||l.status,l.status==='won'?'green':'')])))}
  `;
}
function table(headers,rows,empty='Brak danych.'){
  if(!rows.length)return `<div class="empty">${esc(empty)}</div>`;
  return `<div class="table-wrap"><table><thead><tr>${headers.map(t=>`<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function recurrenceSummary(c){
  if(!recurring(c))return 'Jednorazowy · bez odnowienia';
  const type=contractKind(c);
  if(type==='legacy')return 'Cykliczny (dotychczasowa umowa) · '+c.cycles+' cykle, kolejny po wykonaniu';
  return contractType(c)+' · '+(type==='ongoing'?'do wypowiedzenia':c.cycles+' cykle')+' · wypowiedzenie 4 tyg.';
}
function contractStatus(c){
  if(c.noticeEnd!=null&&['active','scheduled'].includes(c.status))return (c.clientNotice?'Klient wypowiedział do T':'Wypowiedzenie do T')+(c.noticeEnd-1);
  if(c.endReason==='agreement')return 'Porozumienie';
  if(c.endReason==='breach')return 'Zerwany';
  if(c.endReason==='client')return 'Klient zrezygnował';
  if(c.status==='complete'&&c.noticeEnd!=null)return c.clientNotice?'Wypowiedziany przez klienta':'Wypowiedziany';
  return c.status==='scheduled'?'Oczekuje na cykl':c.status==='active'&&c.late?'Po terminie':statusLabel[c.status];
}
function contracts(){
  const active=activeContracts(state),s=state,late=active.filter(c=>c.status==='active'&&c.deadline<s.week);
  return `<div class="titlebar"><div><div class="eyebrow">Customer Agent</div><h2>Kontrakty i faktury</h2></div></div>
  <div class="grid3">${metric('Pozostała praca',format(backlog(s))+' h','Najbliższe cykle umów')}${metric('Należności',cash(receivables(s)),'Środki jeszcze nie wpłynęły')}${metric('Po terminie teraz',late.length,late.reduce((n,c)=>n+c.remaining,0)+' h · '+s.stats.lateDeliveries+' tygodni opóźnień narastająco',late.length?'warn':'')}</div>
  ${panel('Aktywne kontrakty',active.length?`<div class="panel-pad grid2">${active.slice().sort((a,b)=>a.deadline-b.deadline).map(c=>`<article class="list-card"><div class="row between"><strong>${esc(serviceName(c))} <span class="small">#${esc(c.id)}</span></strong>${pill(contractStatus(c),c.late||c.noticeEnd!=null?'amber':'blue')}</div><span class="small">${esc(recurrenceSummary(c))}</span><div class="metric-line"><span>Cena / cykl</span><strong>${cash(c.price)}</strong></div><div class="metric-line"><span>Do wykonania</span><strong>${c.remaining} h / ${c.hours} h</strong></div><progress value="${Math.max(0,c.hours-c.remaining)}" max="${c.hours}" aria-label="Wykonanie"></progress><div class="metric-line"><span>${c.status==='scheduled'?'Kolejny start / termin':'Termin realizacji'}</span><strong>${c.status==='scheduled'?'T'+c.nextCycle+' / ':''}koniec T${c.deadline}${recurring(c)?' · '+cycleLabel(c):''}</strong></div>${c.status==='active'&&missedWeeks(c)>0?`<div class="small negative">Rabat ${pct(currentDiscount(c)*100)} · ryzyko zerwania przy kolejnym niedotrzymaniu terminu: ${pct(cancellationRisk(c)*100)}</div>`:''}<div class="row between"><span class="small">Płatność reszty ${c.pay*7} dni po wykonaniu</span>${btn('Zarządzaj →','manage-contract',`data-id="${esc(c.id)}" ${s.status==='playing'?'':'disabled'}`,'small secondary')}</div></article>`).join('')}</div>`:'<div class="empty">Nie masz aktywnych kontraktów.</div>')}
  ${panel('Faktury i należności',table(['Usługa','Pozostała kwota','Zapłata','Status','Akcja'],s.invoices.slice().reverse().slice(0,70).map(i=>[esc(serviceName(i))+' <span class="small">#'+esc(i.contractId)+'</span>',cash(i.amount),i.status==='paid'?'T'+(i.paidWeek||i.due):'T'+i.due+(i.firstDue!==i.due?' (pierw. T'+i.firstDue+')':''),pill(i.status==='open'&&i.firstDue<s.week?'Po terminie':statusLabel[i.status],i.status==='paid'?'green':i.status==='writtenoff'?'red':i.firstDue<=s.week?'amber':''),i.status==='open'&&i.firstDue<=s.week&&s.status==='playing'?btn(i.lastFollowup===s.week?'Kontakt wykonany':'Przypomnij…','invoice-dialog',`data-id="${esc(i.id)}" ${i.lastFollowup===s.week?'disabled':''}`,'small secondary'):'—']), 'Faktura powstaje po zakończeniu usługi. Zaliczka wpływa wcześniej.'))}
  ${panel('Historia kontraktów',table(['Usługa','Typ','Cena / cykl','Cykle ukończone','Status'],s.contracts.filter(c=>!['active','scheduled'].includes(c.status)).slice().reverse().map(c=>[esc(serviceName(c))+' #'+esc(c.id),esc(contractType(c)),cash(c.price),contractKind(c)==='ongoing'?c.completedCycles:c.completedCycles+'/'+c.cycles,pill(contractStatus(c),c.status==='complete'?'green':'red')])))}
  `;
}
function contractDetails(id){
 const c=activeContracts(state).find(x=>x.id===id);if(!c)return closeModal();
 const active=c.status==='active',attrs=`data-id="${esc(id)}"`,refund=cancellationRefund(c),discount=active?currentDiscount(c):0,exit=breakFee(c)+refund,mutual=agreementFee(c)+refund;
 modal(esc(serviceName(c))+' · #'+esc(id),`<p class="small">${esc(recurrenceSummary(c))} · ${contractStatus(c)}</p>
 <div class="terms-block"><div class="metric-line"><span>Pozostała praca</span><strong>${c.remaining} h</strong></div><div class="metric-line"><span>Termin wykonania</span><strong>koniec T${c.deadline}</strong></div><div class="metric-line"><span>Cena po dotychczasowym rabacie</span><strong>${cash(Math.max(active?c.advancePaid||0:0,Math.round(c.price*(1-discount))))}</strong></div>
 ${active&&discount>0?`<div class="metric-line"><span>Rabat w bieżącym cyklu</span><strong>${pct(discount*100)}</strong></div>`:''}
 ${active&&c.remaining>0?`<p class="small">Każdy niedotrzymany tydzień: rosnący rabat do 20%, −3 pkt reputacji lub rezygnacja klienta (−10 pkt i zwrot zaliczki). Przy kolejnym niedotrzymanym tygodniu ryzyko rezygnacji: ${pct(cancellationRisk(c)*100)}. Piąty niedotrzymany tydzień oznacza zerwanie.</p>`:''}
 <div class="metric-line"><span>Zaliczka do zwrotu przy zerwaniu</span><strong>${cash(refund)}</strong></div>${c.noticeEnd!=null?note('Nie rozpocznie się żaden cykl od T'+c.noticeEnd+'. Rozpoczęte zlecenie pozostaje do wykonania.'):''}</div>
 ${active&&c.remaining>0?`<div class="section-label">REALIZACJA</div><div class="action-list"><div><div><strong>Uzgodnij nowy termin</strong><p>Klient może odmówić. W razie zgody: rabat minimum 5% za cykl. Wcześniejsze kary pozostają. Jedna próba na cykl.</p></div>${btn('Negocjuj','extend-dialog',attrs+(c.extensionUsed?' disabled':''),'secondary small')}</div><div><div><strong>Podwykonawca</strong><p>Dostępność podwykonawców: ${subcontractAvailable(state)} h w tej turze. Koszt gotówkowy, bez godzin Twoich i pracowników.</p></div>${btn('Zleć pracę','subcontract-dialog',attrs+(subcontractAvailable(state)<1?' disabled':''),'secondary small')}</div></div>`:''}
 <div class="section-label">ZAKOŃCZENIE WSPÓŁPRACY</div><div class="action-list">
 ${recurring(c)?`<div><div><strong>Wypowiedzenie umowy</strong><p>4 tygodnie, bez kary; realizujesz cykle rozpoczęte przed końcem okresu.</p></div>${btn('Wypowiedz','notice-dialog',attrs+(c.noticeEnd!=null?' disabled':''),'secondary small')}</div>`:''}
 <div><div><strong>Porozumienie stron</strong><p>Jeśli klient się zgodzi: koszt ${cash(mutual)} (rekompensata 5% + zwrot zaliczki), −1 pkt reputacji.</p></div>${btn('Zaproponuj','mutual-dialog',attrs+(c.agreementOffered?' disabled':''),'secondary small')}</div>
 <div><div><strong>Natychmiastowe zerwanie</strong><p>Koszt ${cash(exit)} (kara 15% + zwrot zaliczki), −10 pkt reputacji.</p></div>${btn('Zerwij','break-dialog',attrs,'danger small')}</div></div>
 <p class="small">Zakończenie umowy nie anuluje już wystawionych faktur. Poniesione koszty nie wracają.</p>`);
}
function invoiceDetails(id){
 const i=state.invoices.find(x=>x.id===id&&x.status==='open');if(!i)return closeModal();
 const attrs=`data-id="${esc(id)}"`,unavailable=i.lastFollowup===state.week||i.firstDue>state.week;
 modal('Przypomnienie o fakturze',`<div class="terms-block"><div class="metric-line"><span>Należność #${esc(id)}</span><strong>${cash(i.amount)}</strong></div><div class="metric-line"><span>Wolna administracja w tym tygodniu</span><strong>${adminRemaining(state)} h</strong></div></div>
 <div class="action-list"><div><div><strong>Telefon lub e-mail</strong><p>Bez kosztu gotówkowego, zużywa 1 h przydzielonej administracji; 45% szans na wpłatę od razu. Limit 8 takich kontaktów w tygodniu.</p></div>${btn('Kontakt własny','followup',attrs+' data-method="manual" '+(unavailable||adminRemaining(state)<1||adminUsed(state)>=8?'disabled':''),'secondary small')}</div>
 <div><div><strong>Zewnętrzna obsługa należności</strong><p>40 zł; bez godzin właściciela; 60% szans natychmiastowej wpłaty.</p></div>${btn('Zleć · 40 zł','followup',attrs+' data-method="paid" '+(unavailable||state.companyCash<40?'disabled':''),'secondary small')}</div></div>
 <p class="small">Jedno przypomnienie na fakturę w tygodniu. Własny kontakt zużywa czas administracji, który nie będzie dostępny na koordynację zespołu.</p>`);
}
const costNames={setup:'Uruchomienie firmy',direct:'Bezpośrednia realizacja',fixed:'Koszty stałe',public:'Składki i opłaty',marketing:'Marketing',payroll:'Wynagrodzenia zespołu',team_support:'Zaplecze i koszty zatrudnienia',subcontract:'Podwykonawcy',contract_exit:'Rekompensaty i kary',investment:'Inwestycje',writeoff:'Nieściągalne faktury',tax:'Podatek modelowy',operating:'Inne koszty operacyjne'};
function costPanel(){
 const s=state,breakdown=costBreakdown(s),month=monthOf(s.week),groups=Object.create(null);
 for(const e of s.ledger.filter(e=>e.month===month&&e.account==='company'&&e.expense>0))groups[e.category]=(groups[e.category]||0)+e.expense;
 const pending=Object.entries(s.pendingPolicies||{});
 return panel('Struktura kosztów',`<div class="panel-pad cost-grid"><div><div class="section-label">ZAKSIĘGOWANE W MIESIĄCU ${month}</div>${Object.entries(groups).sort((a,b)=>b[1]-a[1]).map(([key,value])=>`<div class="metric-line cost-line"><span>${esc(Object.hasOwn(costNames,key)?costNames[key]:key)}</span><strong>${cash(value)}</strong></div>`).join('')||'<p class="small">Brak zaksięgowanych kosztów.</p>'}<div class="metric-line cost-total"><strong>Razem</strong><strong>${cash(Object.values(groups).reduce((a,b)=>a+b,0))}</strong></div></div>
 <div><div class="section-label">STAŁE OBCIĄŻENIA NA KONIEC MIESIĄCA</div>${breakdown.rows.map(r=>`<div class="metric-line cost-line"><span>${esc(r.label)}</span><strong>${cash(r.amount)}</strong></div>`).join('')}<div class="metric-line cost-total"><strong>Razem stałe</strong><strong>${cash(breakdown.total)}</strong></div>
 <p class="small">Dodatkowo całkowite koszty zespołu ${cash(weeklyPayroll(s))}/tydz. i modelowy podatek 15% dodatniego wyniku. Kwoty składek są fikcyjne, nie odzwierciedlają prawa.</p></div></div>
 <div class="panel-pad cost-footer row between"><span class="small">${pending.length?'Zaplanowane od kolejnego miesiąca: '+pending.map(([k,v])=>esc(POLICIES[k].name)+': '+esc(POLICIES[k].options[v].label)).join(' · '):'Zmieniaj wydatki przez decyzje, nie dowolne kwoty.'}</span>${btn('Ustaw budżet…','cost-dialog',s.status==='playing'?'':'disabled','secondary')}</div>`);
}
function policyDetails(){
 modal('Budżet na kolejny miesiąc',`<p class="small">Obecne ustawienia obowiązują do zamknięcia miesiąca. Nowe wybory wchodzą w życie od następnego miesiąca modelowego. Oferta przyjęta wcześniej zachowuje swój koszt i jakość.</p>
 ${Object.entries(POLICIES).map(([key,cfg])=>`<div class="terms-block"><div class="row between"><strong>${esc(cfg.name)}</strong>${pill('Teraz: '+cfg.options[policyChoice(state,key)].label)}</div><div class="policy-options">${Object.entries(cfg.options).map(([value,option])=>`<div class="policy-option ${value===(state.pendingPolicies?.[key]||policyChoice(state,key))?'selected':''}"><div><strong>${esc(option.label)}</strong><p class="small">${esc(option.description)}</p></div>${btn(value===(state.pendingPolicies?.[key]||policyChoice(state,key))?'Wybrano':'Wybierz','policy-select',`data-key="${key}" data-value="${value}" ${value===(state.pendingPolicies?.[key]||policyChoice(state,key))?'disabled':''}`,'small secondary')}</div>`).join('')}</div></div>`).join('')}
 <div class="dialog-actions">${btn('Gotowe','close-dialog','','primary')}</div>`);
}
function finance(){
  const s=state,snap=snapshot(s),p=s.status==='playing';
  return `<div class="titlebar"><div><div class="eyebrow">CFO Agent</div><h2>Finanse przedsiębiorstwa</h2></div>${pill('Miesiąc '+snap.month,'blue')}</div>${kpis()}
  <div class="grid3">${metric('Przychód w bież. miesiącu',cash(snap.revenue),'Po zrealizowaniu usług')}${metric('Koszty w bież. miesiącu',cash(snap.expense),'Bez nadchodzących kosztów')}${metric('Wynik bieżący',cash(snap.revenue-snap.expense),'Przed zamknięciem miesiąca',sign(snap.revenue-snap.expense))}</div>
  ${costPanel()}
  <div class="grid2">${panel('Prognoza 8 tygodni',chart(snap.forecast)+`<p class="small panel-pad">Znane należności, płace, zaplanowane skutki i stałe koszty. Nie uwzględnia przyszłej sprzedaży, przyszłych zaliczek ani nieznanych podatków. Wariant stresowy przesuwa wpływy o 2 tygodnie i pomniejsza je o 15%.</p>`)}${panel('Historia salda',chart(s.history.slice(-26),'Historia salda',true))}</div>
  ${panel('Budżety i zobowiązania',`<div class="panel-pad stack"><div class="grid3"><div><span class="small">Koszty stałe + obciążenia + marketing / mies.</span><h3>${cash(monthlyOverhead(s))}</h3></div><div><span class="small">Wynagrodzenia zespołu / tydz.</span><h3>${cash(weeklyPayroll(s))}</h3></div><div><span class="small">Koszty życia / mies.</span><h3>${cash(s.living)}</h3></div></div>
  <div class="row">${btn('Wpłać kapitał prywatny','transfer-dialog','data-direction="inject" '+(!p?'disabled':''),'secondary')}${btn('Wypłać z firmy','transfer-dialog','data-direction="withdraw" '+(!p?'disabled':''),'secondary')}${btn('Finansowanie pomostowe','loan-dialog',!p||s.pending.some(x=>x.kind==='loan')?'disabled':'','secondary')}</div>
  <div><strong>Zaplanowane spłaty finansowania</strong><p class="small">${s.pending.filter(x=>x.effects.repay).map(x=>'T'+x.week+' · '+cash(x.effects.repay-(x.effects.cash||0))).join(' | ')||'Brak aktywnych pożyczek.'}</p></div>
  ${note('Prywatny budżet jest oddzielony od firmowego. Wypłata właściciela nie jest kosztem operacyjnym. Składki i podatek są uproszczone.')}</div>`)}
  ${panel('Zamknięte miesiące',table(['Miesiąc','Przychód','Koszty bez podatku','Podatek modelowy','Zysk netto','Gotówka','Wypłaty właściciela'],s.months.slice().reverse().map(m=>['M'+m.month,cash(m.revenue),cash(m.expense),cash(m.tax),`<strong class="${sign(m.net)}">${cash(m.net)}</strong>`,cash(m.cash),cash(m.draws)]),'Miesiąc zamyka się automatycznie zgodnie z kalendarzem 52 tygodni / 12 miesięcy.'))}
  ${panel('Księga przepływów i kosztów',table(['Tydz.','Opis','Budżet','Przepływ','Przychód','Koszt'],s.ledger.slice().reverse().slice(0,70).map(e=>['T'+e.week,esc(e.label),e.account==='private'?'Prywatny':'Firma',`<span class="${sign(e.delta)}">${e.delta?cash(e.delta):'—'}</span>`,e.revenue?cash(e.revenue):'—',e.expense?cash(e.expense):'—'])),btn('Eksport raportu','export-report','','small ghost'))}`;
}
function team(){
 const s=state,p=s.status==='playing',cap=ownerCapacity(s),staff=staffCapacity(s),effective=Math.round(staffEffectiveCapacity(s,s.plan)*teamEfficiency(s)),payroll=weeklyPayroll(s);
 const baseline=INDUSTRIES[s.industry].rate*(1-INDUSTRIES[s.industry].costRatio);
 const minHours=Math.ceil(payroll/baseline);
 return `<div class="titlebar"><div><div class="eyebrow">HR Agent · automatyzacja</div><h2>Zespół i rozwój</h2></div>${pill(careerLabel[s.employment],'blue')}</div>
 <div class="grid3">${metric('Czas właściciela',cap+' h','Na tydzień, bez nadgodzin')}${metric('Moce zespołu',effective+' h',staff+' h po morale i wdrożeniu · '+s.employees.length+' pracowników')}${metric('Wydajność właściciela / zespołu',pct(efficiency(s)*100)+' / '+pct(teamEfficiency(s)*100),'Oddzielne mnożniki realizacji','positive')}</div>
 ${panel('Zarządzanie zespołem',`<div class="panel-pad stack"><p class="muted">Pracownicy generują moce, ale kosztują także w tygodniu bez zamówień. Pierwsze dwa tygodnie to 65% i 85% ich normalnych mocy. Koordynacja: 1 h plus 1 h na osobę.</p>
 ${s.employees.length?`<div class="terms-block"><div class="metric-line"><span>Całkowity koszt zespołu / tydzień</span><strong>${cash(payroll)}</strong></div><div class="metric-line"><span>Koszt 1 h dostępnej mocy zespołu</span><strong>${effective?cash(payroll/effective):'—'}</strong></div><div class="metric-line"><span>Szacunkowe minimum pracy na pokrycie zespołu*</span><strong>${minHours} h</strong></div><p class="small">* Przy bazowej marży usług branży, bez pozostałych kosztów firmy. Rzeczywista rentowność zależy od wyceny i obłożenia.</p></div>`:''}
 <div class="grid2"><article class="list-card"><h3>Część etatu</h3><p>16 h / tydzień (nominalnie)</p><p><strong>${cash(employeeCost(STAFF_ROLES.part))} / tydzień</strong> · wdrożenie ${cash(STAFF_ROLES.part.setup)}</p>${btn('Zatrudnij','hire-dialog',`data-type="part" ${!p||s.week<4?'disabled':''}`,'primary')}</article><article class="list-card"><h3>Pełny etat</h3><p>32 h / tydzień (nominalnie)</p><p><strong>${cash(employeeCost(STAFF_ROLES.full))} / tydzień</strong> · wdrożenie ${cash(STAFF_ROLES.full.setup)}</p>${btn('Zatrudnij','hire-dialog',`data-type="full" ${!p||s.week<4?'disabled':''}`,'primary')}</article></div>
 ${s.week<4?'<p class="small">Zatrudnianie odblokuje się w 4. tygodniu.</p>':''}
 ${s.employees.map((e,j)=>`<div class="list-card"><div class="row between"><strong>Pracownik ${j+1} · ${esc(e.name)}</strong>${pill(cash(employeeCost(e))+'/tydz.')}</div>${progress('Morale',e.morale)}<div class="row between"><span class="small">${e.hours} nominalnych godzin · wdrożenie ${pct(onboardingFactor(s,e)*100)}</span>${btn('Zakończ współpracę','dismiss-dialog',`data-id="${esc(e.id)}" ${!p?'disabled':''}`,'small ghost')}</div></div>`).join('')||'<p class="small">Nie masz jeszcze pracowników.</p>'}</div>`)}
 ${panel('Inwestycje i automatyzacje',`<div class="panel-pad grid2">${upgradeCatalog(s).map(u=>`<article class="list-card"><div class="row between"><strong>${esc(u.name)}</strong>${s.upgrades.includes(u.id)?pill('Wdrożono','green'):pill(cash(u.cost))}</div><p class="small">${esc(u.desc)}</p>${btn(s.upgrades.includes(u.id)?'Wdrożono':'Kup i wdróż','upgrade-dialog',`data-id="${u.id}" ${!p||s.upgrades.includes(u.id)||s.week<3?'disabled':''}`,'secondary')}</article>`).join('')}</div>`,s.week<3?pill('Od T3','amber'):'')}
 ${panel('Etat i własna działalność',`<div class="panel-pad stack"><div class="row between"><strong>${esc(careerLabel[s.employment])}</strong>${pill(s.employment==='fulltime'?'Bez pensji etatowej':cash(s.salary)+'/mies.','blue')}</div>
 ${s.employment==='employed'?'<p>Wypowiedzenie trwa w symulacji 4 tygodnie. Po nim dostępne jest 40 h tygodniowo, ale znika pensja. Sprawdź warunki gotowości poniżej.</p>':s.employment==='notice'?'<p>Pełna działalność od tygodnia '+s.noticeUntil+'.</p>':'<p>Firma jest Twoim głównym źródłem dochodu.</p>'}
 ${checkRows(readiness(s))}${s.employment==='employed'?btn('Złóż wypowiedzenie (w grze)','resign-dialog',!p?'disabled':'','danger'):''}</div>`)}`;
}
function reviewBody(report){
 if(!report)return '<div class="panel-pad small">Pierwszy raport pojawi się po zamknięciu miesiąca.</div>';
 return `<div class="month-review"><div class="row between"><strong>Miesiąc ${report.month}</strong><strong class="${sign(report.net)}">${cash(report.net)} wyniku</strong></div><div class="metric-line"><span>Podpisane kontrakty / czas sprzedaży</span><strong>${report.signed} / ${report.sales} h</strong></div><div class="metric-line"><span>Zrealizowane godziny / dostępne moce</span><strong>${report.done} / ${report.capacity==null?'brak danych':report.capacity} h</strong></div><p>${esc(report.insight)}</p><p class="small"><strong>Pytanie mentora:</strong> ${esc(report.question)}</p></div>`;
}
function academy(){
 const s=state,m=MentorAgent.assess(s),modules=academyProgress(s);
 return `<div class="titlebar"><div><div class="eyebrow">Mentor Agent</div><h2>Akademia przedsiębiorcy</h2></div>${pill(modules.filter(x=>x.done).length+'/10 modułów','green')}</div>
 <div class="grid2">${panel('Ocena kondycji firmy',`<div class="panel-pad stack"><div class="row between"><span class="small">Ocena pomocnicza, nie wynik zwycięstwa</span><strong class="kpi-value ${m.score>=65?'positive':'warn'}">${m.score}/100</strong></div><div class="mentor-scores">${m.scores.map(x=>progress(x.label,x.score)).join('')}</div></div>`)}${panel(academyHelp()?'Informacje zwrotne':'Raport miesiąca',academyHelp()?`<div class="panel-pad stack">${m.comments.map(x=>note(esc(x),x.includes('ujemną')?'warning':'')).join('')}${reviewBody(monthlyReview(s))}</div>`:mentorMode(s)==='veteran'?'<div class="panel-pad small">Tryb Weteran: bez wskazówek. Dane finansowe znajdziesz w Finansach.</div>':reviewBody(monthlyReview(s)))}</div>
 ${panel('Cel kariery: '+esc(GOALS[s.goal].name),`<div class="panel-pad stack"><p class="muted">${esc(GOALS[s.goal].desc)}</p>${checkRows(m.checks)}</div>`)}
 ${panel('Dziesięć modułów Akademii',`<div class="panel-pad grid2">${modules.map(x=>`<div class="achievement ${x.done?'done':''}"><span class="symbol">${x.done?'✓':x.id}</span><div><strong>${esc(x.title)}</strong><p>${esc(x.desc)}</p><p>${x.done?'Doświadczenie zdobyte':'W trakcie rozgrywki'}</p></div></div>`).join('')}</div>`)}
 ${panel('Osiągnięcia',`<div class="panel-pad grid3">${ACHIEVEMENTS.map(([id,name,desc])=>`<div class="achievement ${s.achievements.includes(id)?'done':''}"><span class="symbol">${s.achievements.includes(id)?'★':'☆'}</span><div><strong>${esc(name)}</strong><p>${esc(desc)}</p></div></div>`).join('')}</div>`,pill(s.achievements.length+'/'+ACHIEVEMENTS.length))}
 ${panel('Jak działa mentor?',`<div class="panel-pad"><p class="muted">Mentor oblicza ocenę z liczby kontraktów, zysków, salda, rezerwy, portfela pracy, efektywności i energii. Nie nagradza odgadywania wariantu ABC. Decyzje są rejestrowane, a wyniki zależą od modelu i rynku.</p></div>`)}`;
}
function journal(){
 return `<div class="titlebar"><div><div class="eyebrow">Chronologia</div><h2>Dziennik przedsiębiorcy</h2></div>${btn('Pobierz raport lokalny','export-report','','primary')}</div>
 ${panel('Ostatnie zdarzenia',timeline(350))}
 ${panel('Decyzje z opóźnionymi skutkami',table(['Tydzień','Źródło decyzji'],state.pending.map(x=>['T'+x.week,esc(x.title)]),'Brak zaplanowanych konsekwencji.'))}
 ${panel('Historia tur',table(['Tydz.','Gotówka firmy','Prywatna','Należności','Godziny właściciela','Energia','Nowe zapytania'],state.history.slice().reverse().slice(0,75).map(h=>['T'+h.week,cash(h.cash),cash(h.private),cash(h.receivables),h.hours,format(h.energy),h.leads])))}
 `;
}
function settings(){
 return `<div class="titlebar"><div><div class="eyebrow">Bez konta · local-first</div><h2>Ustawienia i zapisy</h2></div>${pill('v'+VERSION)}</div>
 <div class="settings-grid">${panel('Zapis gry',`<div class="panel-pad stack"><p>${saveOk?'✓ Gra zapisywana lokalnie po każdej decyzji i turze.':'⚠ Zapis lokalny nie działa. Eksportuj grę.'}</p><p class="small">Zapis jest dostępny w tej samej przeglądarce, urządzeniu i pod tą samą domeną. Wyczyszczenie danych może go usunąć.</p><div class="row">${btn('Eksportuj zapis','export','','primary')}${btn('Importuj zapis','import','','secondary')}${btn('Przywróć kopię bezpieczeństwa','restore-backup','','secondary')}</div>${btn('Menu główne','home','','ghost')}</div>`)}
 ${panel('Tryb informacji zwrotnej',`<div class="panel-pad stack"><label class="field"><span>Styl rozgrywki</span><select id="mentor-mode">${Object.entries(MENTOR_MODES).map(([k,v])=>`<option value="${k}" ${mentorMode(state)===k?'selected':''}>${v}</option>`).join('')}</select></label><span class="small"><strong>Akademia</strong> — wskazówki i raporty. <strong>Przedsiębiorca</strong> — dane i miesięczny raport mentora. <strong>Weteran</strong> — dane i konsekwencje, bez podpowiedzi. Tryb nie zmienia ekonomii.</span></div>`)}
 ${panel('Game Analyst',`<div class="panel-pad stack"><label class="checkbox"><input type="checkbox" id="analytics-consent" ${optedIn()?'checked':''}><span>Zgadzam się wysyłać pseudonimowe statystyki tej gry z tego urządzenia. Zgoda jest dobrowolna i możesz ją wycofać w każdej chwili.</span></label>
 <p class="small">Wysyłane są wyłącznie typy decyzji, wersja gry, branża, poziom, numer tury, przedział czasu tury i losowy identyfikator rozgrywki. Własne kwoty, nazwa i pełny zapis nie są wysyłane. <a href="./privacy.html" target="_blank" rel="noopener">Więcej informacji</a>.</p>
 ${btn('Usuń wysłane statystyki tej rozgrywki','erase-telemetry','','small secondary')}
 <label class="field"><span>Jak oceniasz grę?</span><select id="feedback-code">${Object.entries(FEEDBACK).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
 ${btn('Wyślij opinię','feedback','','secondary')}</div>`)}
 ${panel('Diagnostyka rozgrywki',`<div class="panel-pad stack"><p class="muted">Pobierz lokalny raport z historią decyzji i wynikami. Możesz przekazać go twórcy albo ChatGPT, jeżeli chcesz przeanalizować strategię.</p>${btn('Pobierz raport JSON','export-report','','primary')}<p class="small">Raport lokalny zawiera dane z tej gry, w tym nazwę i kwoty symulacji. Sam decydujesz, czy go udostępnisz.</p></div>`)}
 ${panel('Nowa rozgrywka',`<div class="panel-pad stack"><p class="muted">Nowa kariera zastępuje obecny lokalny zapis. Wyeksportuj go wcześniej, jeśli chcesz wrócić.</p>${btn('Zapisz i przejdź do menu','home','','secondary')}</div>`)}</div>`;
}
function render(){
 if(!state){welcome();return;}
 const playing=state.status==='playing';
 header.innerHTML=`<div class="header-state"><span class="small company-name">${esc(state.name)}</span>${pill('Tydzień '+state.week+' / '+state.horizon,'blue')}<span class="small ${saveOk?'positive':'negative'}">${saveOk?'✓ Zapisano':'⚠ Zapis niedostępny'}</span>${playing?btn('Zakończ tydzień →','end-turn','','primary'):pill('Kampania zakończona',state.status==='bankrupt'?'red':'green')}</div>`;
 const sections={dashboard,market,contracts,finance,team,academy,log:journal,settings};
 app.innerHTML=`<div class="layout"><nav class="sidebar" aria-label="Główne menu"><div class="sidebar-company"><span class="small">Twoja firma</span><strong>${esc(state.name)}</strong><span class="small">${esc(INDUSTRIES[state.industry].name)}</span></div>${nav.map(([id,icon,label])=>`<button type="button" data-action="nav" data-tab="${id}" ${tab===id?'aria-current="page"':''}><span class="nav-icon" aria-hidden="true">${icon}</span>${label}</button>`).join('')}<div class="sidebar-bottom"><div class="small">Rok ${Math.ceil(state.week/52)} · ${esc(DIFFICULTIES[state.difficulty].name)}</div><progress value="${state.week}" max="${state.horizon}" aria-label="Postęp kampanii"></progress><div class="small">52 tygodnie = 12 miesięcy</div></div></nav>
 <main class="main">${(sections[tab]||dashboard)()}</main></div>`;
 if(tab==='dashboard'&&playing)refreshPlan();
}
function offerRisk(l){
  const deadline=deadlineFor(state.week,l.duration),weeks=Math.max(recurring(l)?12:4,l.duration);
  const before=projectSchedule(state,state.plan,null,weeks),after=projectSchedule(state,state.plan,{...l,id:'candidate'},weeks);
  const due=after.rows[l.duration-1],earlier=before.rows[l.duration-1];
  const wanted=after.completions.find(c=>c.id==='candidate'&&c.cycle===1);
  const firstMiss=after.rows.find(row=>row.missed.some(c=>c.id==='candidate'));
  const worsens=after.rows.some((row,j)=>row.shortfall>before.rows[j].shortfall||row.missed.some(c=>c.id!=='candidate'&&c.hours>(before.rows[j].missed.find(x=>x.id===c.id&&x.cycle===c.cycle)?.hours||0)));
  const risk=!!firstMiss||worsens;
  return `<div class="offer-forecast ${risk?'risk':'safe'}"><div class="row between"><strong>${risk?'Ryzyko portfela po podpisaniu':'Prognoza portfela po podpisaniu'}</strong><strong>${wanted?'Wykonanie T'+wanted.week:'Nieukończone w horyzoncie'}</strong></div>
  <div class="small">Termin: koniec T${deadline} · moce ${due.capacity} h/tydz. · zaległa praca w T${deadline}: ${earlier.shortfall} → ${due.shortfall} h.</div>
  ${risk?'<div>Przy obecnym planie zlecenie może spóźnić się lub opóźnić inne umowy. Opóźnienia obniżają cenę i reputację, a klient może zrezygnować.</div>':'<div>Nowe zlecenie mieści się w prognozowanych mocach. Możesz nadal mieć wcześniejsze zaległości.</div>'}
  ${recurring(l)?`<div class="small">Prognoza kolejnych cykli na ${weeks} tygodni · ${firstMiss?'ryzyko niedoboru od T'+firstMiss.week:'brak przewidywanego opóźnienia nowej umowy'}</div>`:''}
  <div class="small">Symulacja według ostatniego poprawnego planu, bez nowych umów, zakłóceń i rezygnacji klientów. Pozostaw rezerwę na ryzyko.</div></div>`;
}
function leadDetails(id,message=''){
  const l=state.leads.find(x=>x.id===id&&x.status==='open');
  if(!l){closeModal();render();return;}
  const margin=l.price-l.cost;
  modal(esc(serviceName(l))+' · #'+esc(l.id),`<div class="row between"><span class="small">${esc(SEGMENTS[l.segment].name)}${l.repeatOf?' · Powracający klient':''} · oferta ważna do końca T${l.expires}${' · '+contractType(l)}</span><strong class="week-marker">TYDZIEŃ ${state.week}</strong></div>
  <section class="terms-block"><div class="section-label">1 / OBOWIĄZUJĄCE WARUNKI OFERTY</div><div class="grid2 terms-highlight"><div><span class="small">Cena za cykl</span><h2>${cash(l.price)}</h2><span class="small">Koszt bezpośredni ${cash(l.cost)} · nadwyżka ${cash(margin)} (${cash(margin/l.hours)}/h) przed kosztami zespołu i stałymi</span></div><div><span class="small">Termin wykonania przy podpisaniu teraz</span><h2>koniec T${deadlineFor(state.week,l.duration)}</h2><span class="small">${l.duration} tyg. (T${state.week} to pierwszy tydzień)</span></div></div>
  <div class="metric-line"><span>Typ umowy</span><strong>${esc(recurrenceSummary(l))}</strong></div>${recurring(l)?`<div class="metric-line"><span>Planowana wartość / 4 tyg. *</span><strong>${cash(l.price*(contractKind(l)==='weekly'?4:contractKind(l)==='legacy'?Math.min(4,l.cycles):1))}</strong></div><div class="small">* Szacunek przy terminowej realizacji i aktywnej umowie, nie gwarancja wpłaty. Rezerwacja pracy: ${l.hours} h na każdy cykl. Wypowiedzenie 4 tyg., porozumienie lub zerwanie z rekompensatą.</div>`: ''}<div class="metric-line"><span>Praca na cykl</span><strong>${l.hours} h</strong></div><div class="metric-line"><span>Zaliczka na początku cyklu</span><strong>${cash(l.price*l.advance)} (${pct(l.advance*100)})</strong></div><div class="metric-line"><span>Płatność reszty (po wykonaniu, nie od podpisania)</span><strong>${l.pay} tyg. później</strong></div><div class="metric-line"><span>Natychmiastowa zmiana gotówki</span><strong class="${sign(l.price*l.advance-l.cost)}">${cash(l.price*l.advance-l.cost)}</strong></div></section>
  ${offerRisk(l)}
  ${state.companyCash+l.price*l.advance-l.cost<0?note('Może zabraknąć gotówki na koszt bezpośredni.','danger'):''}
  ${message?note(esc(message),message.startsWith('Klient przyjął')?'success':'warning'):''}
  ${state.status==='playing'?`<form class="negotiation-block stack" id="negotiation" data-id="${esc(l.id)}"><div class="section-label">2 / KONTRPROPOZYCJA (OPCJONALNA)</div>
  <p class="small">${l.negotiated?'Wykorzystano jedną rundę negocjacji. Powyżej widzisz warunki klienta.':'Edycja pól nie zmienia oferty klienta. Wyślij kontrpropozycję i poczekaj na odpowiedź. Następnie podpisz zaakceptowane warunki albo zrezygnuj. Klient może odmówić lub wycofać ofertę.'}</p>
  <div class="form-row"><label class="field"><span>Proponowana cena (zł)</span><input name="price" type="number" min="${Math.ceil(l.basePrice*.65)}" max="${Math.floor(l.basePrice*1.5)}" value="${l.price}" required ${l.negotiated?'disabled':''}></label><label class="field"><span>Proponowana zaliczka (%)</span><input name="advance" type="number" min="0" max="80" value="${Math.round(l.advance*100)}" required ${l.negotiated?'disabled':''}></label><label class="field"><span>Płatność po wykonaniu (tyg.)</span><input name="pay" type="number" min="1" max="12" value="${l.pay}" required ${l.negotiated?'disabled':''}></label><label class="field"><span>Proponowana realizacja (tyg.)</span><input name="duration" type="number" min="1" max="${maxDuration(l)}" value="${l.duration}" required ${l.negotiated?'disabled':''}></label></div>
  <div id="draft-risk" hidden></div><div id="negotiation-status" class="small" role="status">${l.negotiated?'Brak kolejnej rundy negocjacji.':'Możesz podpisać obecne warunki lub je negocjować.'}</div><div class="row"><button id="send-proposal" type="submit" class="btn secondary" disabled>${l.negotiated?'Negocjacja zakończona':'Wyślij kontrpropozycję'}</button>${!l.negotiated?btn('Cofnij zmiany','reset-proposal',`data-id="${esc(l.id)}" id="reset-proposal" disabled`,'small ghost'):''}</div></form>
  <div class="dialog-actions"><span class="small action-label">3 / PODPISANIE</span>${btn('Odrzuć','reject',`data-id="${esc(l.id)}"`,'ghost')}${btn('Podpisz kontrakt · koniec T'+deadlineFor(state.week,l.duration),'accept',`data-id="${esc(l.id)}" id="accept-contract"`,'primary')}</div>`:'<p class="small">Rozgrywka zakończona.</p>'}`);
  refreshNegotiation();
}
function proposalStatus(){
 const f=$('#negotiation');if(!f)return null;
 const l=state.leads.find(x=>x.id===f.dataset.id&&x.status==='open');
 if(!l||l.negotiated)return null;
 const d=Object.fromEntries(new FormData(f));
 const terms={price:Number(d.price),advance:Number(d.advance),pay:Number(d.pay),duration:Number(d.duration)};
 const incomplete=['price','advance','pay','duration'].some(k=>d[k]==null||d[k]==='');
 const dirty=incomplete||terms.price!==l.price||terms.advance!==Math.round(l.advance*100)||terms.pay!==l.pay||terms.duration!==l.duration;
 const valid=!incomplete&&Object.values(terms).every(Number.isInteger)&&terms.price>=Math.ceil(l.basePrice*.65)&&terms.price<=Math.floor(l.basePrice*1.5)&&terms.advance>=0&&terms.advance<=80&&terms.pay>=1&&terms.pay<=12&&terms.duration>=1&&terms.duration<=maxDuration(l);
 return {dirty,valid,terms,l};
}
function refreshNegotiation(){
 const status=proposalStatus();if(!status)return;
 const {dirty,valid,terms,l}=status;
 const accept=$('#accept-contract'),send=$('#send-proposal'),reset=$('#reset-proposal'),el=$('#negotiation-status');
 const draft=$('#draft-risk');
 if(draft){draft.hidden=!(dirty&&valid&&terms.duration!==l.duration);draft.innerHTML=draft.hidden?'':`<div class="section-label">PROGNOZA PROPONOWANEGO TERMINU · NIEUZGODNIONA</div>${offerRisk({...l,duration:terms.duration})}`;}
 if(accept)accept.disabled=dirty;
 if(send)send.disabled=!dirty||!valid;
 if(reset)reset.disabled=!dirty;
 if(el){
   el.className=dirty?'proposal-pending':'small';
   el.textContent=dirty?(valid?'NIEWYSŁANA PROPOZYCJA · koniec T'+deadlineFor(state.week,terms.duration)+'. Aby podpisać, wyślij propozycję lub cofnij zmiany.':'Sprawdź pola. Podpisanie zablokowane do cofnięcia lub wysłania poprawnej propozycji.'):'Możesz podpisać obecną ofertę do końca T'+deadlineFor(state.week,l.duration)+'.';
 }
}
function refreshPlan(){
 const form=$('#plan');if(!form)return;
 const d=Object.fromEntries(new FormData(form));const p={overtime:form.overtime.checked};
 for(const [id] of planFields)p[id]=d[id]===''?NaN:Number(d[id]);
 planDraft=p;const cap=ownerCapacity(state)+(p.overtime?10:0),remaining=cap-planTotal(p);
 const good=Number.isFinite(remaining)&&remaining>=0&&p.admin>=adminUsed(state)&&planFields.every(([id])=>Number.isInteger(p[id])&&p[id]>=0&&p[id]<=cap);
 $('#capacity').textContent=cap+' h';
 const el=$('#plan-remaining');el.className='plan-remaining '+(good?'valid':'invalid');el.innerHTML=`<span>${good?'Pozostałe godziny':'Sprawdź przydział'}</span><strong>${Number.isFinite(remaining)?remaining+' h':'—'}</strong>`;
 if(good&&JSON.stringify(p)!==JSON.stringify(state.plan)){updatePlan(state,p);commit();}
 refreshEffects(p,good);
 const preview=$('#plan-preview');
 if(preview)preview.innerHTML=good?planPreview(p):note('Sprawdź limit czasu i wartości. Administracja nie może być niższa niż już zużyte '+adminUsed(state)+' h.','warning');

}
function applyPreset(name){
 const overtime=!!(planDraft||state.plan).overtime;const cap=ownerCapacity(state)+(overtime?10:0);
 let p=defaultPlan(state,overtime);
 if(name!=='balanced'){
   p={sales:0,delivery:0,learning:0,admin:Math.min(Math.max(2,state.employees.length+1),Math.floor(cap*.25)),rest:Math.min(3,Math.floor(cap*.18)),overtime};
   if(name==='sales'){p.sales=Math.floor(cap*.65);p.delivery=cap-planTotal(p);}
   if(name==='delivery'){p.delivery=Math.floor(cap*.73);p.sales=cap-planTotal(p);}
   if(name==='rest'){p.rest=Math.floor(cap*.55);p.learning=Math.floor(cap*.15);p.sales=cap-planTotal(p);}
 }
 if(updatePlan(state,fitPlan(state,p)).ok){planDraft=null;commit();render();}
}
function perform(type,payload={},close=true){
 const r=act(state,type,payload);
 if(!r.ok){showToast(r.message,'error');return r;}
 if(type==='event')record(state,'event',r.eventId+':'+payload.index);
 else {const d=state.decisions.at(-1);if(d)record(state,'action',d.type+':'+d.code);}
 if(state.status==='playing'&&planTotal(state.plan)>ownerCapacity(state)+(state.plan.overtime?10:0)){state.plan=fitPlan(state);r.message=(r.message||'')+' Limit spadł — przydział czasu skrócono proporcjonalnie.';}
 planDraft=null;commit();if(close)closeModal();render();showToast(r.message||'Decyzja zapisana.');return r;
}
function finishWeek(confirmed=false){
 if(tab==='dashboard')refreshPlan();const p=planDraft||state.plan;
 const shortage=privateShortfall(state);
 if(!confirmed&&state.event?.resolved&&shortage>0){
   modal('Uwaga: prywatna płynność',`<p>Po tej turze budżet prywatny może być ujemny o <strong>${cash(shortage)}</strong>. Firma ma ${cash(state.companyCash)}. Dwa tygodnie z ujemnym saldem kończą kampanię.</p><p class="small">Wypłata właściciela zmniejszy gotówkę firmy, ale nie zmieni jej zysku. To Ty decydujesz, ile wypłacić i ile pozostawić na zobowiązania.</p><div class="dialog-actions">${btn('Anuluj','close-dialog','','ghost')}${btn('Kontynuuj mimo ryzyka','end-turn-confirm','','danger')}${btn('Przejdź do finansów','private-finance','','secondary')}${state.companyCash>=shortage?btn('Wypłać '+cash(shortage),'private-cover','','primary'):''}</div>`);return;
 }
 const r=endTurn(state,p);
 if(!r.ok){tab='dashboard';render();showToast(r.message,'error');if(!state.event.resolved)document.querySelector('.event')?.scrollIntoView({behavior:'smooth',block:'center'});return;}
 record({...state,week:r.week},'turn','end');
 record({...state,week:r.week},'timing',timingCode());
 if(r.status!=='playing')record(state,'end',r.reason);
 commit(true);planDraft=null;tab='dashboard';render();startTiming(true);
 const hist=state.history.at(-1),prev=state.history.at(-2),entries=state.log.filter(l=>l.week===r.week).slice(0,7);
 modal('Tydzień '+r.week+' · podsumowanie',`<div class="grid2"><div class="list-card"><span class="small">Gotówka firmy</span><h2 class="${sign(hist.cash)}">${cash(hist.cash)}</h2><span class="small">${prev?'Zmiana od poprzedniego tygodnia: '+cash(hist.cash-prev.cash):'Pierwsza tura'}</span></div><div class="list-card"><span class="small">Nowe zapytania</span><h2>${hist.leads}</h2><span class="small">Sprzedaż: ${hist.plan.sales} h · wykonano ${hist.delivered} z ${hist.deliveryCapacity??hist.delivered} h mocy</span></div></div>
 ${hist.disruptionHours?note('Zakłócenie: planowane '+hist.plannedCapacity+' h, faktyczne '+hist.deliveryCapacity+' h (−'+hist.disruptionHours+' h).','warning'):''}
 ${hist.shortfall?note('Do terminu zabrakło <strong>'+hist.shortfall+' h</strong> pracy. Wymagane: '+hist.dueHours+' h; dostępne: '+hist.deliveryCapacity+' h.','warning'):note('Brak brakujących godzin względem terminów przypadających na tę turę.','success')}
 ${r.month?note('Miesiąc '+r.month.month+' zamknięty · wynik po podatku modelowym: <strong>'+cash(r.month.net)+'</strong>',r.month.net>=0?'success':'warning'):''}
 ${r.month&&mentorMode(state)!=='veteran'?reviewBody(monthlyReview(state,r.month)):''}
 <div class="stack">${entries.map(e=>`<div class="event-line ${esc(e.level)}"><strong>${esc(e.title)}</strong><p>${esc(e.body)}</p></div>`).join('')}</div>
 <div class="dialog-actions">${btn(r.status==='playing'?'Rozpocznij tydzień '+state.week:'Zobacz podsumowanie','close-dialog','','primary')}</div>`);
}
function exportReport(){
 const s=state;
 const report={format:'CEO_SIMULATOR_LOCAL_REPORT',version:VERSION,generatedAt:new Date().toISOString(),name:s.name,industry:s.industry,difficulty:s.difficulty,seed:s.seed,goal:s.goal,week:s.week,status:s.status,reason:s.reason,stats:s.stats,mentorMode:mentorMode(s),policies:s.policies||{},pendingPolicies:s.pendingPolicies||{},contracts:s.contracts,mentor:MentorAgent.assess(s),months:s.months,decisions:s.decisions,history:s.history,ledger:s.ledger,log:s.log,achievements:s.achievements};
 download('ceo-raport-lokalny-T'+s.week+'.json',JSON.stringify(report,null,2));
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action,id=b.dataset.id;
 try{
  if(a==='close-dialog'){closeModal();return;}
  if(a==='resume'){const r=currentSave();if(r.ok){state=r.state;saveOk=true;tab='dashboard';planDraft=null;render();startTiming(true);record(state,'start','resume');}else showToast('Brak prawidłowego zapisu.','error');return;}
  if(a==='import'){importFile.click();return;}
  if(a==='restore-backup'){const r=readGame(true);if(!r.ok){showToast('Brak kopii bezpieczeństwa.','error');return;}confirmModal('Przywrócić kopię?',`Cofniesz się do T${r.state.week}. Aktualny stan zostanie zastąpiony. Najpierw możesz wyeksportować bieżącą grę.`,'restore-confirm','Przywróć','',true);return;}
  if(a==='restore-confirm'){const r=readGame(true);if(r.ok){state=r.state;planDraft=null;tab='dashboard';commit();closeModal();render();startTiming(true);showToast('Przywrócono kopię.');}return;}
  if(a==='launch-confirm'){if(imported?.opts){const opts=imported.opts;imported=null;closeModal();launch(opts);}return;}
  if(a==='import-confirm'){if(imported?.state){state=imported.state;imported=null;planDraft=null;tab='dashboard';commit();closeModal();render();startTiming(true);showToast('Wczytano zapis gry.');}return;}
  if(!state)return;
  if(a==='home'){commit();pauseTiming();state=null;planDraft=null;tab='dashboard';closeModal();render();window.scrollTo(0,0);return;}
  if(a==='nav'){if(tab==='dashboard'&&b.dataset.tab!=='dashboard')planDraft=null;tab=nav.some(x=>x[0]===b.dataset.tab)?b.dataset.tab:'dashboard';render();window.scrollTo(0,0);return;}
  if(a==='end-turn'){finishWeek();return;}
  if(a==='end-turn-confirm'){closeModal();finishWeek(true);return;}
  if(a==='private-finance'){closeModal();tab='finance';planDraft=null;render();return;}
  if(a==='private-cover'){const amount=privateShortfall(state);if(amount>0)perform('transfer',{direction:'withdraw',amount});return;}
  if(a==='event'){perform('event',{index:Number(b.dataset.index)},false);return;}
  if(a==='lead'){leadDetails(id);return;}
  if(a==='accept'||a==='reject'){
    if(a==='accept'&&proposalStatus()?.dirty){showToast('Najpierw wyślij kontrpropozycję lub cofnij zmiany.','error');return;}
    perform(a,{id});return;
  }
  if(a==='reset-proposal'){leadDetails(id);return;}
  if(a==='rebalance'){const p=alleviate(state,state.plan);if(updatePlan(state,p).ok){planDraft=null;commit();render();}return;}
  if(a==='preset'){applyPreset(b.dataset.preset);return;}
  if(a==='channel'){perform('channel',{channel:b.dataset.channel});return;}
  if(a==='transfer-dialog'){
    const direction=b.dataset.direction;
    modal(direction==='inject'?'Wpłać własny kapitał':'Wypłata właściciela',`<p>Dostępne: ${cash(direction==='inject'?state.privateCash:state.companyCash)}. Transfer nie jest przychodem ani kosztem firmy.</p><form id="transfer" data-direction="${direction}" class="stack"><label class="field"><span>Kwota (zł)</span><input type="number" min="1" max="${Math.max(1,direction==='inject'?state.privateCash:state.companyCash)}" name="amount" required></label><div class="dialog-actions"><button class="btn primary" type="submit">Wykonaj transfer</button></div></form>`);return;}
  if(a==='loan-dialog'){confirmModal('Finansowanie pomostowe','Firma otrzyma teraz 2 500 zł. Za 6 tygodni automatycznie spłaci 2 750 zł. To fikcyjny instrument gry.','loan','Zaciągnij finansowanie','',true);return;}
  if(a==='loan'){perform('loan');return;}
  if(a==='hire-dialog'){const role=STAFF_ROLES[b.dataset.type==='full'?'full':'part'];confirmModal('Zatrudnienie',`Wdrożenie ${cash(role.setup)}, następnie ${cash(employeeCost(role))} co tydzień (płace ${cash(role.pay)} + zaplecze ${cash(employeeCost(role)-role.pay)}), niezależnie od sprzedaży. Pierwsze dwa tygodnie: 65% i 85% normalnej wydajności.`,'hire','Zatrudnij',`data-type="${b.dataset.type}"`);return;}
  if(a==='hire'){perform('hire',{type:b.dataset.type});return;}
  if(a==='dismiss-dialog'){const em=state.employees.find(x=>x.id===id);if(em)confirmModal('Zakończyć współpracę?',`Koszt symulacji: ${cash(em.pay*2)}. Zespół przestanie generować moce realizacji.`,'dismiss','Zakończ',`data-id="${esc(id)}"`,true);return;}
  if(a==='dismiss'){perform('dismiss',{id});return;}
  if(a==='upgrade-dialog'){const u=upgradeCatalog(state).find(x=>x.id===id);if(u)confirmModal('Inwestycja',`${esc(u.name)} · ${cash(u.cost)}. ${esc(u.desc)}`,'upgrade','Zainwestuj',`data-id="${esc(id)}"`);return;}
  if(a==='upgrade'){perform('upgrade',{id});return;}
  if(a==='resign-dialog'){confirmModal('Złożyć wypowiedzenie w grze?','Po 4 tygodniach stracisz pensję etatową i uzyskasz pełne 40 h tygodniowo na firmę. Sprawdź poduszkę i wpływy. Decyzja dotyczy wyłącznie symulacji.','resign','Złóż wypowiedzenie','',true);return;}
  if(a==='resign'){perform('resign');return;}
  if(a==='manage-contract'){contractDetails(id);return;}
  if(a==='invoice-dialog'){invoiceDetails(id);return;}
  if(a==='followup'){perform('followup',{id,method:b.dataset.method});return;}
  if(a==='cost-dialog'){policyDetails();return;}
  if(a==='policy-select'){const r=perform('set_policy',{key:b.dataset.key,value:b.dataset.value},false);if(r.ok)policyDetails();return;}
  if(['extend-dialog','subcontract-dialog','notice-dialog','mutual-dialog','break-dialog'].includes(a)){
    const c=activeContracts(state).find(x=>x.id===id);if(!c)return;
    const attrs=`data-id="${esc(id)}"`,refund=cancellationRefund(c);
    if(a==='extend-dialog'){modal('Uzgodnij nowy termin · '+esc(serviceName(c)),`<p>W razie zgody rabat minimum 5% za ten cykl; dotychczasowe rabaty i opóźnienia nie znikają. Klient może odmówić. Próba tylko raz na cykl.</p><form id="extend" data-id="${esc(id)}" class="stack"><label class="field"><span>Proponowany termin</span><select name="weeks">${[1,2,3].map(w=>`<option value="${w}">koniec T${Math.max(state.week,c.deadline)+w} · szansa ok. ${pct(extensionChance(state,c,w)*100)}</option>`).join('')}</select></label><div class="dialog-actions">${btn('Wróć','manage-contract',attrs,'ghost')}<button class="btn primary" type="submit">Wyślij prośbę</button></div></form>`);return;}
    if(a==='subcontract-dialog'){const maxH=Math.min(c.remaining,subcontractAvailable(state)),hrs=Math.max(1,Math.min(maxH,8));if(maxH<1)return;modal('Podwykonawca · '+esc(serviceName(c)),`<p>Podwykonawca wykona wybraną część pracy teraz. Rozliczenie ukończonego cyklu nastąpi przy zakończeniu tygodnia. Koszt ponosisz teraz.</p><form id="subcontract" data-id="${esc(id)}" class="stack"><label class="field"><span>Godziny pracy (maks. ${maxH})</span><input name="hours" type="number" min="1" max="${maxH}" value="${hrs}" required></label><div id="subcontract-estimate" class="notice">Koszt: ${cash(subcontractCost(c,hrs))} · pozostała gotówka: ${cash(state.companyCash-subcontractCost(c,hrs))}</div><div class="dialog-actions">${btn('Wróć','manage-contract',attrs,'ghost')}<button class="btn primary" type="submit">Zleć wykonanie</button></div></form>`);return;}
    if(a==='notice-dialog'){confirmModal('Wypowiedzieć kontrakt?','Umowa wiąże do końca T'+(state.week+3)+'. Cykl rozpoczęty przed tym terminem musi zostać ukończony. Nie ma kary umownej.','notice_contract','Wypowiedz',attrs);return;}
    if(a==='mutual-dialog'){confirmModal('Zaproponować porozumienie?','Szansa zgody ok. '+pct(agreementChance(state,c)*100)+'. Po zgodzie zapłacisz '+cash(agreementFee(c)+refund)+' (rekompensata i ewentualny zwrot zaliczki). Reputacja −1 pkt. Po odmowie umowa trwa.','mutual_end','Złóż propozycję',attrs);return;}
    if(a==='break-dialog'){confirmModal('Zerwać natychmiast?','Zapłacisz '+cash(breakFee(c)+refund)+' (kara i ewentualny zwrot zaliczki). Reputacja −10 pkt. Wcześniejsze faktury nie znikną.','break_contract','Zerwij umowę',attrs,true);return;}
  }
  if(['notice_contract','mutual_end','break_contract'].includes(a)){perform(a,{id});return;}
  if(a==='continue-year'){const r=continueCampaign(state);if(r.ok){commit();planDraft=null;render();record(state,'start','continue');startTiming(true);showToast(r.message);}return;}
  if(a==='export'){download('ceo-zapis-T'+state.week+'.json',serialize(state));return;}
  if(a==='export-report'){exportReport();return;}
  if(a==='feedback'){if(!optedIn()){showToast('Najpierw włącz dobrowolną zgodę na statystyki.','error');return;}feedback(state,$('#feedback-code').value);showToast('Opinia dodana do kolejki wysyłki.');return;}
  if(a==='erase-telemetry'){confirmModal('Usunięcie statystyk','Wyłączymy zgodę i poprosimy serwer o usunięcie zdarzeń przypisanych do tej rozgrywki. Zagregowane raporty nie mogą być przypisane do jednej gry.','erase-confirm','Wyłącz i usuń','',true);return;}
  if(a==='erase-confirm'){setConsent(false);const ok=await eraseRun(state);closeModal();render();showToast(ok?'Zdarzenia tej rozgrywki usunięto.':'Zgoda wyłączona. Nie udało się skontaktować z serwerem — możesz spróbować ponownie.',ok?'good':'error');return;}
 }catch(error){console.error(error);if(state)record(state,'error','ui_error');showToast('Wystąpił problem. Zapisuj pliki kopii bezpieczeństwa.','error');}
});
document.addEventListener('submit',e=>{
 const f=e.target;
 if(f.id==='setup'){
  e.preventDefault();const data=Object.fromEntries(new FormData(f));data.analytics=f.analytics.checked;
  if(data.difficulty==='custom'&&(Number(data.investment)>Number(data.savings)||Number(data.investment)<INDUSTRIES[data.industry].setup)){showToast('Kapitał firmy musi mieścić się w oszczędnościach i pokrywać koszt startu.','error');return;}
  if(currentSave().ok||readGame(true).ok){imported={opts:data};confirmModal('Rozpocząć nową karierę?','Obecny lokalny zapis i jego kopia zostaną zastąpione. Jeśli chcesz je zachować, wróć do rozgrywki i wyeksportuj plik.','launch-confirm','Rozpocznij nową grę','',true);}else launch(data);
 }
 if(f.id==='negotiation'){e.preventDefault();const proposal=proposalStatus();if(!proposal?.dirty||!proposal.valid)return;const payload={id:f.dataset.id,...Object.fromEntries(new FormData(f))};const r=perform('negotiate',payload,false);if(r.ok)leadDetails(payload.id,r.message);}
 if(f.id==='extend'){e.preventDefault();perform('extend_contract',{id:f.dataset.id,...Object.fromEntries(new FormData(f))});}
 if(f.id==='subcontract'){e.preventDefault();perform('subcontract',{id:f.dataset.id,...Object.fromEntries(new FormData(f))});}
 if(f.id==='transfer'){e.preventDefault();perform('transfer',{direction:f.dataset.direction,...Object.fromEntries(new FormData(f))});}
});
document.addEventListener('input',e=>{if(e.target.closest('#plan'))refreshPlan();if(e.target.closest('#negotiation'))refreshNegotiation();if(e.target.closest('#subcontract')){const f=$('#subcontract'),c=activeContracts(state).find(x=>x.id===f.dataset.id),h=Number(Object.fromEntries(new FormData(f)).hours),el=$('#subcontract-estimate');if(c&&el)el.textContent=Number.isInteger(h)&&h>=1&&h<=Math.min(c.remaining,subcontractAvailable(state))?'Koszt: '+cash(subcontractCost(c,h))+' · gotówka po zleceniu: '+cash(state.companyCash-subcontractCost(c,h)):'Podaj poprawną liczbę godzin.';}});
document.addEventListener('change',e=>{
 if(e.target.closest('#setup'))setupFields();
 if(e.target.id==='mentor-mode'&&Object.hasOwn(MENTOR_MODES,e.target.value)){state.mentorMode=e.target.value;commit();showToast('Zmieniono tryb informacji zwrotnej.');render();}
 if(e.target.id==='analytics-consent'){setConsent(e.target.checked);if(e.target.checked)record(state,'start','resume');showToast(e.target.checked?'Statystyki włączone.':'Statystyki wyłączone.');}
});
importFile.addEventListener('change',async()=>{
 const file=importFile.files[0];importFile.value='';if(!file)return;
 try{
   if(file.size>8000000)throw new Error('Zapis jest zbyt duży.');
   imported=parseSave(await file.text());
   if(state||currentSave().ok){confirmModal('Wczytać zapis?',`Firma <strong>${esc(imported.state.name)}</strong> · T${imported.state.week}. Aktualny zapis zostanie zastąpiony.`,'import-confirm','Wczytaj');}
   else{state=imported.state;imported=null;tab='dashboard';planDraft=null;commit();render();startTiming(true);showToast('Wczytano zapis.');}
 }catch(error){showToast('Nie udało się wczytać: '+error.message,'error');}
});
window.addEventListener('error',()=>{if(state)record(state,'error','ui_error');});
window.addEventListener('unhandledrejection',()=>{if(state)record(state,'error','promise_error');});
window.addEventListener('focus',flush);
welcome();flush();
