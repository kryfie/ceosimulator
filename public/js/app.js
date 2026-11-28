import {VERSION,INDUSTRIES,DIFFICULTIES,GOALS,EVENTS,SEGMENTS,FEEDBACK} from './data.js';
import {newGame,act,endTurn,continueCampaign,defaultPlan,planTotal,updatePlan,ownerCapacity,staffCapacity,efficiency,monthlyOverhead,weeklyPayroll,receivables,backlog,owed,activeContracts,openInvoices,monthOf,snapshot,upgradeCatalog,academyProgress,ACHIEVEMENTS,MentorAgent,readiness} from './engine.js';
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
  return `<div class="chart-wrap"><svg role="img" aria-label="${esc(title)}" viewBox="0 0 ${W} ${H}" class="chart" xmlns="http://www.w3.org/2000/svg">${grid}<path d="${line(history?'private':'stress')}" fill="none" stroke="${history?'#7fc6ff':'#ffc56d'}" stroke-width="2" stroke-dasharray="${history?'none':'5 4'}" stroke-linejoin="round"/><path d="${line('cash')}" fill="none" stroke="#58e399" stroke-width="2.8" stroke-linejoin="round"/>${data.map((d,i)=>`<circle cx="${x(i)}" cy="${y(d.cash)}" r="2.7" fill="#58e399"/>`).join('')}</svg><div class="legend"><span><i style="background:#58e399"></i>Firma ${history?'':'(bazowy)'}</span><span><i style="background:${history?'#7fc6ff':'#ffc56d'}"></i>${history?'Budżet prywatny':'Stresowy'}</span></div></div>`;
}
function eventPanel(){
  const ev=EVENTS.find(e=>e.id===state.event.id);if(!ev)return '';
  return panel('Decyzja tygodnia',`<div class="event-body"><div class="row between"><h2>${esc(ev.title)}</h2>${pill(ev.category,'amber')}</div><p>${esc(ev.body)}</p>
  ${state.event.resolved?`<div class="notice success"><strong>✓ ${esc(ev.choices[state.event.choice].label)}</strong><p>${esc(ev.choices[state.event.choice].explain)}</p>${ev.choices[state.event.choice].delay?'<p class="small">Ta decyzja ma również odroczone konsekwencje.</p>':''}</div>`:`<div class="event-options">${ev.choices.map((c,i)=>`<button class="event-option" data-action="event" data-index="${i}"><span class="letter">${'ABC'[i]}</span><span>${esc(c.label)}</span></button>`).join('')}</div>`}</div>`,pill(state.event.resolved?'Rozstrzygnięte':'Wymagana decyzja',state.event.resolved?'green':'amber'),'event');
}
function leadCard(l){
  return `<article class="lead-card"><div class="row between">${pill(SEGMENTS[l.segment].name,'blue')}${l.cycles>1?pill(l.cycles+' cykle','green'):''}</div><h3>${esc(l.service)}</h3><div class="lead-price mono">${cash(l.price)}</div><div class="lead-meta"><span>${l.hours} h</span> · ${l.pay*7} dni do zapłaty · ${pct(l.advance*100)} zaliczki</div><div class="lead-meta">Koszt ${cash(l.cost)} · oferta do T${l.expires}</div>${btn('Szczegóły / negocjacje','lead',`data-id="${esc(l.id)}"`,'block')}</article>`;
}
function leadsPanel(limit=99){
  const leads=state.leads.filter(l=>l.status==='open');
  return panel('Nowe kontrakty',leads.length?`<div class="lead-grid">${leads.slice(0,limit).map(leadCard).join('')}</div>`:'<div class="empty">Brak nowych ofert. Przeznacz godziny na sprzedaż, aby rynek wygenerował zapytania.</div>',`<div class="row">${pill(leads.length+' ofert')}${leads.length>limit?btn('Wszystkie','nav','data-tab="market"','small ghost'):''}</div>`);
}
function timeline(limit=12){
  return `<div class="timeline">${state.log.slice(0,limit).map(l=>`<div class="event-line ${esc(l.level)}"><div class="log-head"><span class="small">T${l.week}</span><strong>${esc(l.title)}</strong></div><p>${esc(l.body)}</p></div>`).join('')||'<div class="empty">Brak zdarzeń.</div>'}</div>`;
}
const planFields=[['sales','Sprzedaż i pozyskiwanie'],['delivery','Realizacja zleceń'],['learning','Nauka i rozwój'],['admin','Administracja i zespół'],['rest','Odpoczynek']];
function planPanel(){
  let p=planDraft||state.plan,cap=ownerCapacity(state)+(p.overtime?10:0);
  return panel('Plan tygodnia',`<form id="plan" class="plan-form"><div class="small">Dostępne: <strong id="capacity">${cap} h</strong> właściciela · zespół: ok. ${staffCapacity(state)} h realizacji</div>
  ${planFields.map(([id,label])=>`<div class="plan-row"><label for="plan-${id}">${label}</label><input id="plan-${id}" type="number" min="0" max="100" step="1" name="${id}" value="${p[id]}" inputmode="numeric" aria-label="${label}"></div>`).join('')}
  <label class="checkbox"><input type="checkbox" name="overtime" ${p.overtime?'checked':''}> Dodatkowe 10 h kosztem energii</label><div id="plan-remaining" class="plan-remaining"><span>Pozostałe godziny</span><strong>${cap-planTotal(p)} h</strong></div>
  <div class="row">${btn('Zbalansuj','preset','data-preset="balanced"','small ghost')}${btn('Sprzedaż','preset','data-preset="sales"','small ghost')}${btn('Realizacja','preset','data-preset="delivery"','small ghost')}${btn('Odpoczynek','preset','data-preset="rest"','small ghost')}</div>
  <p class="small">Przydziel godziny; możesz zostawić część wolną. Zespół dostarcza dodatkowe godziny realizacji.</p></form>`,pill('T'+state.week));
}
function dashboard(){
  const snap=snapshot(state),last=state.months.at(-1);
  const forecastMin=Math.min(...snap.forecast.map(x=>x.stress));
  let risk=state.negativeStreak?note('Ujemne saldo. Przywróć płynność przed kolejną turą, inaczej grozi bankructwo.','danger'):forecastMin<0?note('CFO: prognoza stresowa schodzi poniżej zera. Zajrzyj do finansów, zanim zwiększysz koszty stałe.','warning'):note('Wskazówka CFO: należności ≠ gotówka. Każda faktura ma termin zapłaty.');
  return `<div class="titlebar"><div><div class="eyebrow">Twoja firma · miesiąc ${monthOf(state.week)}</div><h2>${esc(state.name)}</h2></div><div class="row">${pill(careerLabel[state.employment],'blue')}${pill('Kompetencje '+format(state.skills)+'/100')}${pill('Popyt '+pct(state.demand*100),state.demand<.85?'amber':'green')}</div></div>${kpis()}
  ${state.status!=='playing'?endPanel():`${state.week===1?note('<strong>Pierwsza tura:</strong> wybierz decyzję tygodnia, przejrzyj oferty i podpisz maksymalnie tyle pracy, ile możesz dostarczyć. Ustal plan godzin, a potem kliknij Zakończ tydzień.'):''}${eventPanel()}${leadsPanel(3)}<div class="dashboard-lower">${planPanel()}${panel('Prognoza gotówki',chart(snap.forecast)+'<p class="small panel-pad">8 tygodni, znane należności i stałe koszty. W stresie wpłaty są opóźnione i pomniejszone. Nie zakłada nowych kontraktów ani nieznanego podatku.</p>')}${panel('Dziennik zdarzeń',timeline(6),btn('Pełny','nav','data-tab="log"','small ghost'))}</div>${risk}`}${last?panel('Ostatni zamknięty miesiąc',`<div class="grid3 panel-pad"><div><span class="small">Przychód</span><h2>${cash(last.revenue)}</h2></div><div><span class="small">Zysk po modelowym podatku</span><h2 class="${sign(last.net)}">${cash(last.net)}</h2></div><div><span class="small">Wypłaty właściciela</span><h2>${cash(last.draws)}</h2></div></div>`,btn('Raport mentora','nav','data-tab="academy"','small ghost')):''}`;
}
function endPanel(){
  const win=state.reason==='goal_met',crash=state.status==='bankrupt';
  return `<section class="panel end-box"><div class="eyebrow">${crash?'Koniec rozgrywki':'Koniec kampanii'}</div><h2 class="${crash?'negative':'positive'}">${esc(reasons[state.reason]||'Wyniki kariery')}</h2><p>${crash?'Dwa kolejne tygodnie z ujemnym saldem. Sprawdź dziennik i finanse, aby znaleźć przyczyny.':win?'Gratulacje — spełniłeś warunki zwycięstwa.':'Przetrwałeś rok. Nie wszystkie warunki celu zostały osiągnięte.'}</p><div class="panel panel-pad" style="text-align:left">${checkRows(readiness(state))}</div><div class="row" style="justify-content:center">${btn('Raport mentora','nav','data-tab="academy"','primary')}${crash?btn('Wczytaj kopię zapasową','restore-backup','','secondary'):btn('Kontynuuj kolejny rok','continue-year','','secondary')}${btn('Menu główne','home','','ghost')}</div></section>`;
}
function market(){
  const i=INDUSTRIES[state.industry];const available=state.status==='playing';
  return `<div class="titlebar"><div><div class="eyebrow">Market Agent</div><h2>Rynek i klienci</h2></div>${pill('Popyt '+pct(state.demand*100),state.demand>=1?'green':'amber')}</div><div class="grid3">
  ${metric('Reputacja',format(state.reputation)+'/100','Więcej poleceń wraz z zaufaniem')}
  ${metric('Podpisane kontrakty',format(state.stats.signed),'Zrealizowane cykle: '+state.stats.completed)}
  ${metric('Otwarty pipeline',state.leads.filter(l=>l.status==='open').length,'Wygasłe zapytania: '+state.stats.expired)}</div>
  ${panel('Kanał pozyskiwania',`<div class="panel-pad stack"><p class="muted">Wybierz sposób dotarcia do potencjalnych klientów. Nowe oferty powstaną, gdy przeznaczysz godziny na sprzedaż w planie tygodnia.</p><div class="row">${i.channels.map((c,j)=>btn(esc(c),'channel',`data-channel="${j}" ${available?'':'disabled'}`,state.channel===j?'primary':'secondary')).join('')}</div><p class="small">Popyt zależy od branży, sezonu, reputacji, wiedzy i czasu.</p></div>`)}
  ${leadsPanel()}
  ${panel('Historia sprzedaży',table(['Usługa','Segment','Cena za cykl','Status'],state.leads.slice().reverse().slice(0,40).map(l=>[esc(l.service),esc(SEGMENTS[l.segment].name),cash(l.price),pill(({open:'Otwarta',won:'Podpisana',rejected:'Odrzucona',lost:'Wycofana',expired:'Wygasła'})[l.status]||l.status,l.status==='won'?'green':'')])))}
  `;
}
function table(headers,rows,empty='Brak danych.'){
  if(!rows.length)return `<div class="empty">${esc(empty)}</div>`;
  return `<div class="table-wrap"><table><thead><tr>${headers.map(t=>`<th scope="col">${esc(t)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function contracts(){
  const active=activeContracts(state),s=state;
  return `<div class="titlebar"><div><div class="eyebrow">Customer Agent</div><h2>Kontrakty i faktury</h2></div></div>
  <div class="grid3">${metric('Pozostała praca',format(backlog(s))+' h','Wszystkie aktywne cykle')}${metric('Należności',cash(receivables(s)),'Środki jeszcze nie wpłynęły')}${metric('Opóźnienia',s.stats.lateDeliveries,'Opóźnione płatności: '+s.stats.delayedPayments,'warn')}</div>
  ${panel('Aktywne kontrakty',active.length?`<div class="panel-pad grid2">${active.map(c=>`<article class="list-card"><div class="row between"><strong>${esc(c.service)}</strong>${pill(c.status==='scheduled'?'Oczekuje na cykl':c.late?'Po terminie':'W realizacji',c.late?'amber':'blue')}</div><div class="metric-line"><span>Cena / cykl</span><strong>${cash(c.price)}</strong></div><div class="metric-line"><span>Pozostało</span><strong>${c.remaining} h / ${c.hours} h</strong></div><progress value="${Math.max(0,c.hours-c.remaining)}" max="${c.hours}" aria-label="Wykonanie"></progress><div class="metric-line"><span>Termin</span><strong>T${c.deadline} · cykl ${c.cycle}/${c.cycles}</strong></div><span class="small">Zaliczka ${cash(c.advancePaid)} · płatność reszty ${c.pay*7} dni po wykonaniu</span></article>`).join('')}</div>`:'<div class="empty">Podpisz kontrakt z sekcji nowych ofert.</div>')}
  ${panel('Faktury i należności',table(['Usługa','Pozostała kwota','Zapłata','Status','Akcja'],s.invoices.slice().reverse().slice(0,70).map(i=>[esc(i.service),cash(i.amount),i.status==='paid'?'T'+(i.paidWeek||i.due):'T'+i.due+(i.firstDue!==i.due?' (pierw. T'+i.firstDue+')':''),pill(i.status==='open'&&i.firstDue<s.week?'Po terminie':statusLabel[i.status],i.status==='paid'?'green':i.status==='writtenoff'?'red':i.firstDue<=s.week?'amber':''),i.status==='open'&&i.firstDue<=s.week&&s.status==='playing'?btn('Przypomnij (40 zł)','followup',`data-id="${esc(i.id)}" ${i.lastFollowup===s.week?'disabled':''}`,'small'):'—']), 'Faktura powstaje po zakończeniu usługi. Zaliczka wpływa wcześniej.'))}
  ${panel('Historia kontraktów',table(['Usługa','Cena / cykl','Cykle ukończone','Status'],s.contracts.filter(c=>!['active','scheduled'].includes(c.status)).slice().reverse().map(c=>[esc(c.service),cash(c.price),c.completedCycles+'/'+c.cycles,pill(statusLabel[c.status],c.status==='complete'?'green':'red')])))}
  `;
}
function finance(){
  const s=state,snap=snapshot(s),p=s.status==='playing';
  return `<div class="titlebar"><div><div class="eyebrow">CFO Agent</div><h2>Finanse przedsiębiorstwa</h2></div>${pill('Miesiąc '+snap.month,'blue')}</div>${kpis()}
  <div class="grid3">${metric('Przychód w bież. miesiącu',cash(snap.revenue),'Po zrealizowaniu usług')}${metric('Koszty w bież. miesiącu',cash(snap.expense),'Bez nadchodzących kosztów')}${metric('Wynik bieżący',cash(snap.revenue-snap.expense),'Przed zamknięciem miesiąca',sign(snap.revenue-snap.expense))}</div>
  <div class="grid2">${panel('Prognoza 8 tygodni',chart(snap.forecast)+`<p class="small panel-pad">Znane należności, płace, zaplanowane skutki i stałe koszty. Nie uwzględnia przyszłej sprzedaży, przyszłych zaliczek ani nieznanych podatków. Wariant stresowy przesuwa wpływy o 2 tygodnie i pomniejsza je o 15%.</p>`)}${panel('Historia salda',chart(s.history.slice(-26),'Historia salda',true))}</div>
  ${panel('Budżety i zobowiązania',`<div class="panel-pad stack"><div class="grid3"><div><span class="small">Koszty stałe + opłaty modelowe / mies.</span><h3>${cash(monthlyOverhead(s))}</h3></div><div><span class="small">Wynagrodzenia zespołu / tydz.</span><h3>${cash(weeklyPayroll(s))}</h3></div><div><span class="small">Koszty życia / mies.</span><h3>${cash(s.living)}</h3></div></div>
  <div class="row">${btn('Wpłać kapitał prywatny','transfer-dialog','data-direction="inject" '+(!p?'disabled':''),'secondary')}${btn('Wypłać z firmy','transfer-dialog','data-direction="withdraw" '+(!p?'disabled':''),'secondary')}${btn('Finansowanie pomostowe','loan-dialog',!p||s.pending.some(x=>x.kind==='loan')?'disabled':'','secondary')}</div>
  <div><strong>Zaplanowane spłaty finansowania</strong><p class="small">${s.pending.filter(x=>x.effects.repay).map(x=>'T'+x.week+' · '+cash(x.effects.repay-(x.effects.cash||0))).join(' | ')||'Brak aktywnych pożyczek.'}</p></div>
  ${note('Model gry: podatek 15% dodatniego wyniku za miesiąc + ryczałtowe obciążenia 420 zł (etat) lub 1 100 zł (własna firma) i koszty branży. To nie system prawno-podatkowy Polski.')}</div>`)}
  ${panel('Zamknięte miesiące',table(['Miesiąc','Przychód','Koszty bez podatku','Podatek modelowy','Zysk netto','Gotówka','Wypłaty właściciela'],s.months.slice().reverse().map(m=>['M'+m.month,cash(m.revenue),cash(m.expense),cash(m.tax),`<strong class="${sign(m.net)}">${cash(m.net)}</strong>`,cash(m.cash),cash(m.draws)]),'Miesiąc zamyka się automatycznie zgodnie z kalendarzem 52 tygodni / 12 miesięcy.'))}
  ${panel('Księga przepływów i kosztów',table(['Tydz.','Opis','Budżet','Przepływ','Przychód','Koszt'],s.ledger.slice().reverse().slice(0,70).map(e=>['T'+e.week,esc(e.label),e.account==='private'?'Prywatny':'Firma',`<span class="${sign(e.delta)}">${e.delta?cash(e.delta):'—'}</span>`,e.revenue?cash(e.revenue):'—',e.expense?cash(e.expense):'—'])),btn('Eksport raportu','export-report','','small ghost'))}`;
}
function team(){
 const s=state,p=s.status==='playing',cap=ownerCapacity(s),staff=staffCapacity(s);
 return `<div class="titlebar"><div><div class="eyebrow">HR Agent · automatyzacja</div><h2>Zespół i rozwój</h2></div>${pill(careerLabel[s.employment],'blue')}</div>
 <div class="grid3">${metric('Czas właściciela',cap+' h','Na tydzień, bez nadgodzin')}${metric('Moce zespołu',staff+' h',s.employees.length+' pracowników')}${metric('Produktywność',pct(efficiency(s)*100),'Mnożnik godzin realizacji','positive')}</div>
 ${panel('Zarządzanie zespołem',`<div class="panel-pad stack"><p class="muted">Pracownicy generują moce na realizację, ale kosztują także w tygodniu bez zamówień. Bez czasu na zarządzanie ich wydajność spada.</p>
 <div class="grid2"><article class="list-card"><h3>Część etatu</h3><p>16 h / tydzień (nominalnie)</p><p><strong>560 zł / tydzień</strong> · wdrożenie 350 zł</p>${btn('Zatrudnij','hire-dialog',`data-type="part" ${!p||s.week<4?'disabled':''}`,'primary')}</article><article class="list-card"><h3>Pełny etat</h3><p>32 h / tydzień (nominalnie)</p><p><strong>1 050 zł / tydzień</strong> · wdrożenie 600 zł</p>${btn('Zatrudnij','hire-dialog',`data-type="full" ${!p||s.week<4?'disabled':''}`,'primary')}</article></div>
 ${s.week<4?'<p class="small">Zatrudnianie odblokuje się w 4. tygodniu.</p>':''}
 ${s.employees.map((e,j)=>`<div class="list-card"><div class="row between"><strong>Pracownik ${j+1} · ${esc(e.name)}</strong>${pill(cash(e.pay)+'/tydz.')}</div>${progress('Morale',e.morale)}<div class="row between"><span class="small">${e.hours} nominalnych godzin</span>${btn('Zakończ współpracę','dismiss-dialog',`data-id="${esc(e.id)}" ${!p?'disabled':''}`,'small ghost')}</div></div>`).join('')||'<p class="small">Nie masz jeszcze pracowników.</p>'}</div>`)}
 ${panel('Inwestycje i automatyzacje',`<div class="panel-pad grid2">${upgradeCatalog(s).map(u=>`<article class="list-card"><div class="row between"><strong>${esc(u.name)}</strong>${s.upgrades.includes(u.id)?pill('Wdrożono','green'):pill(cash(u.cost))}</div><p class="small">${esc(u.desc)}</p>${btn(s.upgrades.includes(u.id)?'Wdrożono':'Kup i wdróż','upgrade-dialog',`data-id="${u.id}" ${!p||s.upgrades.includes(u.id)||s.week<3?'disabled':''}`,'secondary')}</article>`).join('')}</div>`,s.week<3?pill('Od T3','amber'):'')}
 ${panel('Etat i własna działalność',`<div class="panel-pad stack"><div class="row between"><strong>${esc(careerLabel[s.employment])}</strong>${pill(s.employment==='fulltime'?'Bez pensji etatowej':cash(s.salary)+'/mies.','blue')}</div>
 ${s.employment==='employed'?'<p>Wypowiedzenie trwa w symulacji 4 tygodnie. Po nim dostępne jest 40 h tygodniowo, ale znika pensja. Sprawdź warunki gotowości poniżej.</p>':s.employment==='notice'?'<p>Pełna działalność od tygodnia '+s.noticeUntil+'.</p>':'<p>Firma jest Twoim głównym źródłem dochodu.</p>'}
 ${checkRows(readiness(s))}${s.employment==='employed'?btn('Złóż wypowiedzenie (w grze)','resign-dialog',!p?'disabled':'','danger'):''}</div>`)}`;
}
function academy(){
 const s=state,m=MentorAgent.assess(s),modules=academyProgress(s);
 return `<div class="titlebar"><div><div class="eyebrow">Mentor Agent</div><h2>Akademia przedsiębiorcy</h2></div>${pill(modules.filter(x=>x.done).length+'/10 modułów','green')}</div>
 <div class="grid2">${panel('Ocena kondycji firmy',`<div class="panel-pad stack"><div class="row between"><span class="small">Ocena pomocnicza, nie wynik zwycięstwa</span><strong class="kpi-value ${m.score>=65?'positive':'warn'}">${m.score}/100</strong></div><div class="mentor-scores">${m.scores.map(x=>progress(x.label,x.score)).join('')}</div></div>`)}${panel('Informacje zwrotne',`<div class="panel-pad stack">${m.comments.map(x=>note(esc(x),x.includes('ujemną')?'warning':'')).join('')}</div>`)}</div>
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
function leadDetails(id,message=''){
  const l=state.leads.find(x=>x.id===id&&x.status==='open');
  if(!l){closeModal();render();return;}
  const margin=l.price-l.cost,cap=ownerCapacity(state)+staffCapacity(state),estimated=Math.ceil((backlog(state)+l.hours)/(Math.max(1,Math.floor(cap*.6)*efficiency(state))));
  modal(esc(l.service),`<div class="row">${pill(SEGMENTS[l.segment].name,'blue')}${pill('Wygasa T'+l.expires)}${l.cycles>1?pill(l.cycles+' cykle'):''}</div>
  <div class="grid2"><div class="list-card"><span class="small">Cena / cykl</span><h2 class="positive">${cash(l.price)}</h2><span class="small">Bezpośredni koszt ${cash(l.cost)}</span></div><div class="list-card"><span class="small">Marża przed kosztami stałymi</span><h2>${cash(margin)}</h2><span class="small">${cash(margin/l.hours)}/h · ${pct(margin/l.price*100)} ceny</span></div></div>
  <div class="list-card"><div class="metric-line"><span>Godziny na cykl</span><strong>${l.hours} h</strong></div><div class="metric-line"><span>Zaliczka / cykl</span><strong>${cash(l.price*l.advance)} (${pct(l.advance*100)})</strong></div><div class="metric-line"><span>Termin reszty płatności</span><strong>${l.pay*7} dni po realizacji</strong></div><div class="metric-line"><span>Termin realizacji</span><strong>${l.duration} tyg.</strong></div><div class="metric-line"><span>Natychmiastowa zmiana gotówki</span><strong class="${sign(l.price*l.advance-l.cost)}">${cash(l.price*l.advance-l.cost)}</strong></div><div class="metric-line"><span>Przybliżona kolejka po przyjęciu</span><strong>${estimated} tyg.</strong></div></div>
  ${estimated>l.duration?note('Ryzyko terminu: obecny portfel i to zlecenie mogą wymagać większej liczby godzin.','warning'):''}
  ${state.companyCash+l.price*l.advance-l.cost<0?note('W momencie podpisania może zabraknąć środków na koszt bezpośredni.','danger'):''}
  ${message?note(esc(message),'success'):''}
  ${state.status==='playing'?`<form class="stack" id="negotiation" data-id="${esc(l.id)}"><h3>Negocjuj warunki</h3><p class="small">Jedna kontrpropozycja. Klient może ją przyjąć, pozostawić ofertę albo odejść. Negocjacja nie zmienia kosztu i zakresu godzin.</p><div class="form-row"><label class="field"><span>Cena za cykl (zł)</span><input name="price" type="number" min="${Math.ceil(l.basePrice*.65)}" max="${Math.floor(l.basePrice*1.5)}" value="${l.price}" required ${l.negotiated?'disabled':''}></label><label class="field"><span>Zaliczka (%)</span><input name="advance" type="number" min="0" max="80" value="${Math.round(l.advance*100)}" required ${l.negotiated?'disabled':''}></label><label class="field"><span>Termin zapłaty (tyg.)</span><input name="pay" type="number" min="1" max="12" value="${l.pay}" required ${l.negotiated?'disabled':''}></label><label class="field"><span>Termin realizacji (tyg.)</span><input name="duration" type="number" min="1" max="12" value="${l.duration}" required ${l.negotiated?'disabled':''}></label></div><button type="submit" class="btn secondary" ${l.negotiated?'disabled':''}>${l.negotiated?'Negocjacja wykorzystana':'Złóż kontrpropozycję'}</button></form>
  <div class="dialog-actions">${btn('Odrzuć','reject',`data-id="${esc(l.id)}"`,'ghost')}${btn('Podpisz kontrakt','accept',`data-id="${esc(l.id)}"`,'primary')}</div>`:'<p class="small">Rozgrywka jest zakończona.</p>'}`);
}
function refreshPlan(){
 const form=$('#plan');if(!form)return;
 const d=Object.fromEntries(new FormData(form));const p={overtime:form.overtime.checked};
 for(const [id] of planFields)p[id]=d[id]===''?NaN:Number(d[id]);
 planDraft=p;const cap=ownerCapacity(state)+(p.overtime?10:0),remaining=cap-planTotal(p);
 const good=Number.isFinite(remaining)&&remaining>=0&&planFields.every(([id])=>Number.isInteger(p[id])&&p[id]>=0&&p[id]<=cap);
 $('#capacity').textContent=cap+' h';
 const el=$('#plan-remaining');el.className='plan-remaining '+(good?'valid':'invalid');el.innerHTML=`<span>${good?'Pozostałe godziny':'Sprawdź przydział'}</span><strong>${Number.isFinite(remaining)?remaining+' h':'—'}</strong>`;
 if(good&&JSON.stringify(p)!==JSON.stringify(state.plan)){updatePlan(state,p);commit();}
}
function applyPreset(name){
 const overtime=!!(planDraft||state.plan).overtime;const cap=ownerCapacity(state)+(overtime?10:0);
 let p=defaultPlan(state,overtime);
 if(name!=='balanced'){
   p={sales:0,delivery:0,learning:0,admin:Math.min(3,Math.floor(cap*.15)),rest:Math.min(3,Math.floor(cap*.18)),overtime};
   if(name==='sales'){p.sales=Math.floor(cap*.65);p.delivery=cap-planTotal(p);}
   if(name==='delivery'){p.delivery=Math.floor(cap*.73);p.sales=cap-planTotal(p);}
   if(name==='rest'){p.rest=Math.floor(cap*.55);p.learning=Math.floor(cap*.15);p.sales=cap-planTotal(p);}
 }
 if(updatePlan(state,p).ok){planDraft=null;commit();render();}
}
function perform(type,payload={},close=true){
 const r=act(state,type,payload);
 if(!r.ok){showToast(r.message,'error');return r;}
 if(type==='event')record(state,'event',r.eventId+':'+payload.index);
 else {const d=state.decisions.at(-1);if(d)record(state,'action',d.type+':'+d.code);}
 if(state.status==='playing'&&planTotal(state.plan)>ownerCapacity(state)+(state.plan.overtime?10:0)){state.plan=defaultPlan(state);planDraft=null;}
 commit();if(close)closeModal();render();showToast(r.message||'Decyzja zapisana.');return r;
}
function finishWeek(){
 if(tab==='dashboard')refreshPlan();const p=planDraft||state.plan;
 const r=endTurn(state,p);
 if(!r.ok){tab='dashboard';render();showToast(r.message,'error');if(!state.event.resolved)document.querySelector('.event')?.scrollIntoView({behavior:'smooth',block:'center'});return;}
 record({...state,week:r.week},'turn','end');
 record({...state,week:r.week},'timing',timingCode());
 if(r.status!=='playing')record(state,'end',r.reason);
 commit(true);planDraft=null;tab='dashboard';render();startTiming(true);
 const hist=state.history.at(-1),prev=state.history.at(-2),entries=state.log.filter(l=>l.week===r.week).slice(0,7);
 modal('Tydzień '+r.week+' · podsumowanie',`<div class="grid2"><div class="list-card"><span class="small">Gotówka firmy</span><h2 class="${sign(hist.cash)}">${cash(hist.cash)}</h2><span class="small">${prev?'Zmiana od poprzedniego tygodnia: '+cash(hist.cash-prev.cash):'Pierwsza tura'}</span></div><div class="list-card"><span class="small">Nowe zapytania</span><h2>${hist.leads}</h2><span class="small">Wykonano ${hist.delivered} efektywnych godzin</span></div></div>
 ${r.month?note('Miesiąc '+r.month.month+' zamknięty · zysk po podatku modelowym: <strong>'+cash(r.month.net)+'</strong>','success'):''}
 <div class="stack">${entries.map(e=>`<div class="event-line ${esc(e.level)}"><strong>${esc(e.title)}</strong><p>${esc(e.body)}</p></div>`).join('')}</div>
 <div class="dialog-actions">${btn(r.status==='playing'?'Rozpocznij tydzień '+state.week:'Zobacz podsumowanie','close-dialog','','primary')}</div>`);
}
function exportReport(){
 const s=state;
 const report={format:'CEO_SIMULATOR_LOCAL_REPORT',version:VERSION,generatedAt:new Date().toISOString(),name:s.name,industry:s.industry,difficulty:s.difficulty,seed:s.seed,goal:s.goal,week:s.week,status:s.status,reason:s.reason,stats:s.stats,mentor:MentorAgent.assess(s),months:s.months,decisions:s.decisions,history:s.history,ledger:s.ledger,log:s.log,achievements:s.achievements};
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
  if(a==='nav'){tab=nav.some(x=>x[0]===b.dataset.tab)?b.dataset.tab:'dashboard';render();window.scrollTo(0,0);return;}
  if(a==='end-turn'){finishWeek();return;}
  if(a==='event'){perform('event',{index:Number(b.dataset.index)},false);return;}
  if(a==='lead'){leadDetails(id);return;}
  if(a==='accept'||a==='reject'){perform(a,{id});return;}
  if(a==='preset'){applyPreset(b.dataset.preset);return;}
  if(a==='channel'){perform('channel',{channel:b.dataset.channel});return;}
  if(a==='transfer-dialog'){
    const direction=b.dataset.direction;
    modal(direction==='inject'?'Wpłać własny kapitał':'Wypłata właściciela',`<p>Dostępne: ${cash(direction==='inject'?state.privateCash:state.companyCash)}. Transfer nie jest przychodem ani kosztem firmy.</p><form id="transfer" data-direction="${direction}" class="stack"><label class="field"><span>Kwota (zł)</span><input type="number" min="1" max="${Math.max(1,direction==='inject'?state.privateCash:state.companyCash)}" name="amount" required></label><div class="dialog-actions"><button class="btn primary" type="submit">Wykonaj transfer</button></div></form>`);return;}
  if(a==='loan-dialog'){confirmModal('Finansowanie pomostowe','Firma otrzyma teraz 2 500 zł. Za 6 tygodni automatycznie spłaci 2 750 zł. To fikcyjny instrument gry.','loan','Zaciągnij finansowanie','',true);return;}
  if(a==='loan'){perform('loan');return;}
  if(a==='hire-dialog'){confirmModal('Zatrudnienie',b.dataset.type==='full'?'Wdrożenie kosztuje 600 zł, potem 1 050 zł co tydzień niezależnie od sprzedaży.':'Wdrożenie kosztuje 350 zł, potem 560 zł co tydzień niezależnie od sprzedaży.','hire','Zatrudnij',`data-type="${b.dataset.type}"`);return;}
  if(a==='hire'){perform('hire',{type:b.dataset.type});return;}
  if(a==='dismiss-dialog'){const em=state.employees.find(x=>x.id===id);if(em)confirmModal('Zakończyć współpracę?',`Koszt symulacji: ${cash(em.pay*2)}. Zespół przestanie generować moce realizacji.`,'dismiss','Zakończ',`data-id="${esc(id)}"`,true);return;}
  if(a==='dismiss'){perform('dismiss',{id});return;}
  if(a==='upgrade-dialog'){const u=upgradeCatalog(state).find(x=>x.id===id);if(u)confirmModal('Inwestycja',`${esc(u.name)} · ${cash(u.cost)}. ${esc(u.desc)}`,'upgrade','Zainwestuj',`data-id="${esc(id)}"`);return;}
  if(a==='upgrade'){perform('upgrade',{id});return;}
  if(a==='resign-dialog'){confirmModal('Złożyć wypowiedzenie w grze?','Po 4 tygodniach stracisz pensję etatową i uzyskasz pełne 40 h tygodniowo na firmę. Sprawdź poduszkę i wpływy. Decyzja dotyczy wyłącznie symulacji.','resign','Złóż wypowiedzenie','',true);return;}
  if(a==='resign'){perform('resign');return;}
  if(a==='followup'){perform('followup',{id});return;}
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
 if(f.id==='negotiation'){e.preventDefault();const payload={id:f.dataset.id,...Object.fromEntries(new FormData(f))};const r=perform('negotiate',payload,false);if(r.ok)leadDetails(payload.id,r.message);}
 if(f.id==='transfer'){e.preventDefault();perform('transfer',{direction:f.dataset.direction,...Object.fromEntries(new FormData(f))});}
});
document.addEventListener('input',e=>{if(e.target.closest('#plan'))refreshPlan();});
document.addEventListener('change',e=>{
 if(e.target.closest('#setup'))setupFields();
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
