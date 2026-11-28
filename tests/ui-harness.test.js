// Lightweight DOM contract test. A real-browser smoke test remains advisable before publication.
import test from 'node:test';
import assert from 'node:assert/strict';
test('UI handlers render setup, create a game, resolve event, accept a contract, advance, navigate and resume',async()=>{
 const store=new Map(), listeners={},windowEvents={};
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const fake=()=>({innerHTML:'',textContent:'',className:'',checked:false,hidden:false,open:false,addEventListener(){},scrollIntoView(){},click(){},showModal(){this.open=true;},close(){this.open=false;}});
 const elements=Object.fromEntries(['#app','#header-state','#dialog','#toast','#import-file','#custom-fields','#difficulty-desc','#goal-desc','#capacity','#plan-remaining','#plan-preview','#plan-effect-learning','#plan-effect-admin','#plan-effect-rest','#accept-contract','#send-proposal','#reset-proposal','#negotiation-status','#draft-risk'].map(id=>[id,fake()]));
 let setup=null,plan=null,negotiation=null;
 const attr=(s,name)=>s.match(new RegExp(name+'="([^"]*)"'))?.[1];
 const parsePlans=html=>{
  if(html.includes('id="setup"'))setup={id:'setup',difficulty:{value:'normal'},goal:{value:'survival'},analytics:{checked:false},values:{industry:'digital',difficulty:'normal',goal:'survival',name:'Testowa firma'}};
  else setup=null;
  if(html.includes('id="plan"')){
    const values={};for(const match of html.matchAll(/<input id="plan-(\w+)"[^>]+>/g))values[match[1]]=attr(match[0],'value');
    plan={id:'plan',overtime:{checked:/name="overtime" checked/.test(html)},values};
  }else plan=null;
 };
 let html='';
 Object.defineProperty(elements['#app'],'innerHTML',{get:()=>html,set:v=>{html=v;parsePlans(v);}});
 let dialogHtml='';
 Object.defineProperty(elements['#dialog'],'innerHTML',{get:()=>dialogHtml,set:v=>{
  dialogHtml=v;
  if(v.includes('id="negotiation"')){
   const values={};for(const match of v.matchAll(/<input name="(price|advance|pay|duration)"[^>]+>/g))values[match[1]]=attr(match[0],'value');
   negotiation={id:'negotiation',dataset:{id:v.match(/id="negotiation" data-id="([^"]+)"/)?.[1]},values};
  }else negotiation=null;
 }});
 globalThis.document={querySelector:s=>s==='#setup'?setup:s==='#plan'?plan:s==='#negotiation'?negotiation:elements[s]||null,addEventListener:(name,fn)=>{listeners[name]=fn;},visibilityState:'visible'};
 globalThis.window={addEventListener:(name,fn)=>{windowEvents[name]=fn;},scrollTo(){}};
 const OriginalFormData=globalThis.FormData;
 globalThis.FormData=class {constructor(f){this.values=f.values||{};}[Symbol.iterator](){return Object.entries(this.values)[Symbol.iterator]();}};
 try{
  await import('../public/js/app.js');
  assert.match(html,/Rozpocznij nową karierę/);assert.ok(setup);
  listeners.submit({target:setup,preventDefault(){}});
  assert.match(html,/Testowa firma/);assert.match(html,/Decyzja tygodnia/);assert.match(elements['#header-state'].innerHTML,/Tydzień 1 \/ 52/);
  const click=async(action,ds={})=>listeners.click({target:{closest:()=>({dataset:{action,...ds}})}});
  await click('event',{index:'0'});assert.match(html,/Rozstrzygnięte/);
  assert.ok(html.indexOf('Plan tygodnia i moce przerobowe')<html.indexOf('Decyzja tygodnia'));
  assert.match(elements['#plan-preview'].innerHTML,/Harmonogram realizacji/);
  assert.match(html,/aria-describedby="plan-effect-learning"/);
  const refresh=()=>listeners.input({target:{closest:q=>q==='#plan'?plan:null}});
  for(const k of ['sales','delivery','learning','admin','rest'])plan.values[k]='0';
  plan.values.learning='2';plan.values.admin='2';plan.values.rest='3';refresh();
  assert.match(elements['#plan-effect-learning'].textContent,/\+1,1 pkt z nauki/);
  assert.match(elements['#plan-effect-admin'].textContent,/Wpłaty \+6 p.p./);
  const recovered=elements['#plan-effect-rest'].textContent;
  plan.values.rest='0';plan.values.admin='0';plan.values.learning='0';refresh();
  assert.match(elements['#plan-effect-learning'].textContent,/Brak przyrostu z nauki/);
  assert.match(elements['#plan-effect-admin'].textContent,/−1 reputacji/);
  assert.notEqual(elements['#plan-effect-rest'].textContent,recovered);
  plan.values.learning='100';refresh();
  assert.equal(elements['#plan-effect-learning'].textContent,'—');
  assert.equal(elements['#plan-effect-rest'].textContent,'—');
  plan.values.learning='0';refresh();
  assert.match(elements['#plan-effect-rest'].textContent,/Energia/);
  await click('preset',{preset:'balanced'});

  let saved=JSON.parse([...store.entries()].find(([k])=>k==='ceo-simulator-save-v1')[1]).state;
  await click('lead',{id:saved.leads[0].id});assert.equal(elements['#dialog'].open,true);assert.match(elements['#dialog'].innerHTML,/Podpisz kontrakt/);
  const originalDuration=Number(negotiation.values.duration);
  negotiation.values.duration=String(originalDuration+1);
  listeners.input({target:{closest:s=>s==='#negotiation'?negotiation:null}});
  assert.equal(elements['#accept-contract'].disabled,true);
  assert.match(elements['#negotiation-status'].textContent,/NIEWYSŁANA PROPOZYCJA/);
  assert.match(elements['#draft-risk'].innerHTML,/NIEUZGODNIONA/);
  await click('accept',{id:saved.leads[0].id});
  assert.equal(JSON.parse(store.get('ceo-simulator-save-v1')).state.contracts.length,0);
  await click('reset-proposal',{id:saved.leads[0].id});
  assert.equal(elements['#accept-contract'].disabled,false);
  assert.equal(Number(negotiation.values.duration),originalDuration);
  await click('accept',{id:saved.leads[0].id});
  const c=JSON.parse(store.get('ceo-simulator-save-v1')).state.contracts[0];
  await click('nav',{tab:'contracts'});assert.match(html,/Jednorazowy · bez odnowienia/);assert.match(html,/Zarządzaj/);
  await click('manage-contract',{id:c.id});assert.match(dialogHtml,/Podwykonawca/);assert.match(dialogHtml,/Natychmiastowe zerwanie/);
  await click('subcontract-dialog',{id:c.id});assert.match(dialogHtml,/id="subcontract"/);
  listeners.submit({target:{id:'subcontract',dataset:{id:c.id},values:{hours:'1'}},preventDefault(){}});
  assert.equal(JSON.parse(store.get('ceo-simulator-save-v1')).state.contracts[0].remaining,c.remaining-1);
  await click('nav',{tab:'finance'});assert.match(html,/Struktura kosztów/);assert.match(html,/Składki i opłaty modelowe/);
  await click('cost-dialog');assert.match(dialogHtml,/Budżet na kolejny miesiąc/);
  await click('policy-select',{key:'marketing',value:'premium'});assert.match(dialogHtml,/Wybrano/);
  assert.equal(JSON.parse(store.get('ceo-simulator-save-v1')).state.pendingPolicies.marketing,'premium');
  await click('close-dialog');
  await click('nav',{tab:'settings'});assert.match(html,/Tryb informacji zwrotnej/);
  listeners.change({target:{id:'mentor-mode',value:'veteran',closest:()=>null}});
  assert.equal(JSON.parse(store.get('ceo-simulator-save-v1')).state.mentorMode,'veteran');
  await click('nav',{tab:'dashboard'});
  for(const k of ['sales','delivery','learning','admin','rest'])plan.values[k]=String(k==='admin'?2:0);
  listeners.input({target:{closest:q=>q==='#plan'?plan:null}});
  await click('end-turn');
  const after=JSON.parse(store.get('ceo-simulator-save-v1')).state;assert.equal(after.plan.admin,2);assert.equal(after.plan.sales,0);assert.equal(after.subcontractUsed,0);assert.match(elements['#header-state'].innerHTML,/Tydzień 2 \/ 52/);
  await click('close-dialog');
  for(const tab of ['market','contracts','finance','team','academy','log','settings']){await click('nav',{tab});assert.match(html,/<main class="main">/);assert.ok(html.length>1500);}
  await click('home');assert.match(html,/Kontynuuj rozgrywkę/);const envelope=JSON.parse(store.get('ceo-simulator-save-v1'));
  envelope.state.invoices.push({id:'F888',contractId:c.id,service:'Test',amount:400,original:400,due:2,firstDue:2,status:'open',reliability:.9,delays:0});
  store.set('ceo-simulator-save-v1',JSON.stringify(envelope));
  await click('resume');assert.match(elements['#header-state'].innerHTML,/Tydzień 2 \/ 52/);
  await click('nav',{tab:'contracts'});assert.match(html,/Przypomnij…/);await click('invoice-dialog',{id:'F888'});assert.match(dialogHtml,/Telefon lub e-mail/);assert.match(dialogHtml,/45%/);
  await click('followup',{id:'F888',method:'manual'});assert.equal(JSON.parse(store.get('ceo-simulator-save-v1')).state.adminUsed,1);

  assert.ok(store.has('ceo-simulator-backup-v1'));
  await click('nav',{tab:'settings'});assert.match(html,/Eksportuj zapis/);
 }finally{globalThis.FormData=OriginalFormData;}
});
