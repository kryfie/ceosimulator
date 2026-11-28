import {download} from './storage.js';
const $=id=>document.getElementById(id);let report=null;
async function load(method){
 const token=$('token').value.trim(),status=$('admin-status');
 if(token.length<32){status.textContent='Podaj poprawny token (min. 32 znaki).';return;}
 $('generate').disabled=true;$('latest').disabled=true;status.textContent='Ładowanie…';
 try{
  const response=await fetch('/api/admin/report',{method,headers:{Authorization:'Bearer '+token},cache:'no-store'});
  const result=await response.json();
  if(!response.ok)throw new Error(response.status===401?'Nieprawidłowy token.':response.status===404?'Nie ma zapisanego raportu. Wygeneruj pierwszy.':result.error||'API niedostępne.');
  report=result;$('report-panel').hidden=false;
  const summary=$('report-summary');summary.replaceChildren();
  for(const [label,key] of [['Aktywne rozgrywki','active_runs'],['Zakończone tury','turn_events'],['Rozgrywki z bankructwem','bankrupt_runs']]){
    const el=document.createElement('div');el.className='list-card';const sm=document.createElement('span');sm.className='small';sm.textContent=label;const h=document.createElement('h2');h.textContent=String(result.summary?.[key]||0);el.append(sm,h);summary.append(el);
  }
  $('report-data').textContent=JSON.stringify(result,null,2);status.textContent='Gotowe: '+result.period.from+' – '+result.period.toExclusive+' (data końcowa wyłączna).';
 }catch(e){status.textContent=e.message||'Nie udało się połączyć z serwerem.';}
 finally{$('generate').disabled=false;$('latest').disabled=false;}
}
$('generate').addEventListener('click',()=>load('POST'));$('latest').addEventListener('click',()=>load('GET'));
$('download-report').addEventListener('click',()=>{if(report)download('ceo-raport-'+report.period.from+'.json',JSON.stringify(report,null,2));});
