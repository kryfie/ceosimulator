import {json,authorized,sameOrigin,utcPeriod} from '../../../server/shared.js';
const q=async(db,sql,p)=>{const r=await db.prepare(sql).bind(p.start,p.end).all();return r.results||[];};
export async function buildReport(db,period=utcPeriod()){
 const where='received_at>=? AND received_at<?';
 const [summary,versions,industries,difficulties,turns,ends,choices,actions,feedback,errors,progress,returning,suspected,timing]=await Promise.all([
  q(db,`SELECT COUNT(*) AS events, COUNT(DISTINCT run_id) AS active_runs, COUNT(DISTINCT CASE WHEN type='start' AND code='new' THEN run_id END) AS new_runs, COUNT(CASE WHEN type='turn' THEN 1 END) AS turn_events,COUNT(DISTINCT CASE WHEN type='end' AND code IN ('private_cash','company_cash') THEN run_id END) AS bankrupt_runs,COUNT(DISTINCT CASE WHEN type='end' AND code='goal_met' THEN run_id END) AS goal_runs FROM game_events WHERE ${where}`,period),
  q(db,`SELECT version,COUNT(*) AS events,COUNT(DISTINCT run_id) AS runs FROM game_events WHERE ${where} GROUP BY version ORDER BY runs DESC`,period),
  q(db,`SELECT industry, COUNT(DISTINCT run_id) AS runs, COUNT(CASE WHEN type='turn' THEN 1 END) AS turns FROM game_events WHERE ${where} GROUP BY industry ORDER BY runs DESC`,period),
  q(db,`SELECT difficulty, COUNT(DISTINCT run_id) AS runs, COUNT(CASE WHEN type='end' AND code IN ('private_cash','company_cash') THEN 1 END) AS bankrupt_events FROM game_events WHERE ${where} GROUP BY difficulty ORDER BY runs DESC`,period),
  q(db,`SELECT week,COUNT(DISTINCT run_id) AS runs,COUNT(*) AS turns FROM game_events WHERE ${where} AND type='turn' GROUP BY week ORDER BY week LIMIT 5200`,period),
  q(db,`SELECT code,industry,difficulty,COUNT(DISTINCT run_id) AS runs,COUNT(*) AS events FROM game_events WHERE ${where} AND type='end' GROUP BY code,industry,difficulty ORDER BY runs DESC`,period),
  q(db,`SELECT code,COUNT(*) AS choices FROM game_events WHERE ${where} AND type='event' GROUP BY code ORDER BY choices DESC LIMIT 240`,period),
  q(db,`SELECT code,COUNT(*) AS actions FROM game_events WHERE ${where} AND type='action' GROUP BY code ORDER BY actions DESC`,period),
  q(db,`SELECT code,COUNT(*) AS votes,COUNT(DISTINCT run_id) AS runs FROM game_events WHERE ${where} AND type='feedback' GROUP BY code ORDER BY votes DESC`,period),
  q(db,`SELECT code,version,COUNT(*) AS events FROM game_events WHERE ${where} AND type='error' GROUP BY code,version ORDER BY events DESC`,period),
  q(db,`SELECT max_week,COUNT(*) AS runs FROM (SELECT run_id,MAX(week) AS max_week FROM game_events WHERE ${where} GROUP BY run_id) GROUP BY max_week ORDER BY max_week`,period),
  q(db,`SELECT COUNT(*) AS multi_day_runs FROM (SELECT run_id FROM game_events WHERE ${where} GROUP BY run_id HAVING COUNT(DISTINCT date(received_at,'unixepoch'))>1)`,period),
  q(db,`SELECT last_week,COUNT(*) AS inactive_runs FROM (SELECT run_id,MAX(week) AS last_week,MAX(received_at) AS last_seen,MAX(CASE WHEN type='end' THEN 1 ELSE 0 END) AS ended FROM game_events WHERE ${where} GROUP BY run_id) WHERE last_seen<unixepoch()-259200 AND ended=0 GROUP BY last_week ORDER BY last_week`,period),
  q(db,`SELECT week,code,COUNT(*) AS turns FROM game_events WHERE ${where} AND type='timing' GROUP BY week,code ORDER BY week,code LIMIT 2000`,period)
 ]);
 const base=summary[0]||{};
 return {
  format:'CEO_SIMULATOR_WEEKLY_REPORT',schema:1,generatedAt:new Date().toISOString(),period:{from:period.startDate,toExclusive:period.endDate,timezone:'UTC'},summary:{...base,multi_day_runs:returning[0]?.multi_day_runs||0},
  byVersion:versions,byIndustry:industries,byDifficulty:difficulties,turnHistogram:turns,endingReasons:ends,eventChoices:choices,actions,feedback,technicalErrors:errors,furthestWeekInWindow:progress,inactiveCandidates:suspected,turnDurationBuckets:timing,
  interpretation:[
    'Run = losowy identyfikator rozgrywki, nie rzeczywista osoba. Dane tylko od osób, które wyraziły zgodę.',
    'Liczba zdarzeń nie oznacza unikalnych decyzji: przy wczytaniu wcześniejszej kopii gry możliwe są powtórki.',
    'Brak ruchu po tygodniu nie dowodzi porzucenia gry. InactiveCandidates to wskazówka do dalszej analizy.',
    'Daty oznaczają odbiór zdarzenia na serwerze, niekoniecznie dokładny czas decyzji. Przedziały czasu tury są przybliżone i liczą czas widocznej karty, w tym ewentualną bezczynność.',
    'Brak danych osobowych i kwot z gry. Tabele prezentują zagregowane wyniki; małe próby wymagają ostrożności.',
    'Prośba do ChatGPT: porównaj wersje, zweryfikuj balans, rozpoznaj problemy i zaproponuj zmiany wraz z testami. Nie interpretuj korelacji jako przyczynowości.'
  ]
 };
}
export async function onRequestPost({request,env}){
 if(!await authorized(request,env))return json({error:'Unauthorized'},401);
 if(!sameOrigin(request))return json({error:'Origin rejected'},403);
 if(!env.DB)return json({error:'DB binding missing'},503);
 try{
  const report=await buildReport(env.DB);
  await env.DB.prepare('INSERT INTO weekly_reports(period_start,period_end,generated_at,report_json) VALUES(?,?,unixepoch(),?) ON CONFLICT(period_start) DO UPDATE SET period_end=excluded.period_end,generated_at=excluded.generated_at,report_json=excluded.report_json').bind(report.period.from,report.period.toExclusive,JSON.stringify(report)).run();
  // Automatic retention maintenance runs alongside the private weekly report.
  await env.DB.batch([env.DB.prepare('DELETE FROM game_events WHERE received_at<unixepoch()-7776000'),env.DB.prepare('DELETE FROM weekly_reports WHERE generated_at<unixepoch()-31536000')]);
  return json(report);
 }catch{return json({error:'Report generation failed'},503);}
}
export async function onRequestGet({request,env}){
 if(!await authorized(request,env))return json({error:'Unauthorized'},401);
 if(!env.DB)return json({error:'DB binding missing'},503);
 try{
   const row=await env.DB.prepare('SELECT report_json FROM weekly_reports ORDER BY period_start DESC LIMIT 1').first();
   return row?json(JSON.parse(row.report_json)):json({error:'No reports yet'},404);
 }catch{return json({error:'Report unavailable'},503);}
}
