// Lightweight DOM contract test. A real-browser smoke test remains advisable before publication.
import test from 'node:test';
import assert from 'node:assert/strict';
test('UI handlers render setup, create a game, resolve event, accept a contract, advance, navigate and resume',async()=>{
 const store=new Map(), listeners={},windowEvents={};
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const fake=()=>({innerHTML:'',textContent:'',className:'',checked:false,hidden:false,open:false,addEventListener(){},scrollIntoView(){},click(){},showModal(){this.open=true;},close(){this.open=false;}});
 const elements=Object.fromEntries(['#app','#header-state','#dialog','#toast','#import-file','#custom-fields','#difficulty-desc','#goal-desc','#capacity','#plan-remaining'].map(id=>[id,fake()]));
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
 globalThis.document={querySelector:s=>s==='#setup'?setup:s==='#plan'?plan:elements[s]||null,addEventListener:(name,fn)=>{listeners[name]=fn;},visibilityState:'visible'};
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
  let saved=JSON.parse([...store.entries()].find(([k])=>k==='ceo-simulator-save-v1')[1]).state;
  await click('lead',{id:saved.leads[0].id});assert.equal(elements['#dialog'].open,true);assert.match(elements['#dialog'].innerHTML,/Podpisz kontrakt/);
  await click('accept',{id:saved.leads[0].id});await click('end-turn');assert.match(elements['#header-state'].innerHTML,/Tydzień 2 \/ 52/);
  await click('close-dialog');
  for(const tab of ['market','contracts','finance','team','academy','log','settings']){await click('nav',{tab});assert.match(html,/<main class="main">/);assert.ok(html.length>1500);}
  await click('home');assert.match(html,/Kontynuuj rozgrywkę/);await click('resume');assert.match(elements['#header-state'].innerHTML,/Tydzień 2 \/ 52/);
  assert.ok(store.has('ceo-simulator-backup-v1'));
  await click('nav',{tab:'settings'});assert.match(html,/Eksportuj zapis/);
 }finally{globalThis.FormData=OriginalFormData;}
});
