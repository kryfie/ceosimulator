import {INDUSTRIES} from './data.js';
export const POLICIES={
  materials:{name:'Materiały / narzędzia',options:{
    lean:{label:'Oszczędnie',cost:-.03,quality:-1,description:'Nowe oferty: −3 p.p. kosztu bezpośredniego, przy terminowej realizacji o 1 pkt mniej reputacji.'},
    standard:{label:'Standard',cost:0,quality:0,description:'Standardowe koszty i jakość.'},
    premium:{label:'Wyższa jakość',cost:.03,quality:1,description:'Nowe oferty: +3 p.p. kosztu bezpośredniego, przy terminowej realizacji +1 pkt reputacji.'}
  }},
  workspace:{name:'Zaplecze firmy',options:{
    lean:{label:'Minimalne',factor:.85,efficiency:-.05,description:'−15% kosztów stałych branży, −5 p.p. produktywności.'},
    standard:{label:'Standard',factor:1,efficiency:0,description:'Bez dodatkowych zmian kosztów i wydajności.'},
    premium:{label:'Rozbudowane',factor:1.2,efficiency:.05,description:'+20% kosztów stałych branży, +5 p.p. produktywności.'}
  }},
  marketing:{name:'Marketing płatny',options:{
    none:{label:'Bez budżetu',monthly:0,factor:1,description:'Pozyskiwanie klientów przez własną sprzedaż.'},
    standard:{label:'Podstawowy',monthly:150,factor:1.1,description:'+150 zł/mies., ok. +10% oczekiwanych zapytań z czasu sprzedaży.'},
    premium:{label:'Rozszerzony',monthly:350,factor:1.25,description:'+350 zł/mies., ok. +25% oczekiwanych zapytań z czasu sprzedaży.'}
  }}
};
export const DEFAULT_POLICIES={materials:'standard',workspace:'standard',marketing:'none'};
export const policyChoice=(s,key)=>Object.hasOwn(POLICIES[key].options,s.policies?.[key])?s.policies[key]:DEFAULT_POLICIES[key];
export const policy=(s,key)=>POLICIES[key].options[policyChoice(s,key)];
export const adminUsed=s=>Math.max(0,s.adminUsed||0);
export const adminRemaining=(s,p=s.plan)=>Math.max(0,p.admin-adminUsed(s));
// Shared by the actual turn and the interactive plan preview. Contacts already made use up hours.
export function adminEffects(s,p=s.plan){
  const available=adminRemaining(s,p),staff=s.employees.length,required=staff?staff+1:0;
  const missing=Math.max(0,required-available),teamLoss=Math.min(.45,missing*.15);
  return {available,required,teamLoss,paymentBonus:available>=2?.06:0,skillBonus:available>=3?.5:0,
    teamPenalty:teamLoss>0,moraleDelta:staff?(missing===0?1:-2):0,
    manualContacts:Math.max(0,Math.min(available,8-adminUsed(s))),
    reputationRisk:available===0};
}
export function costBreakdown(s){
  const raw=INDUSTRIES[s.industry].overhead+s.overheadMod,operating=Math.max(100,Math.round(raw*policy(s,'workspace').factor));
  const labels={digital:['Administracja i księgowość','Hosting i licencje','Łączność i utrzymanie'],craft:['Administracja i księgowość','Pracownia i energia','Utrzymanie narzędzi'],cleaning:['Administracja i księgowość','Transport i eksploatacja','Utrzymanie sprzętu']}[s.industry];
  const first=Math.round(operating*.35),second=Math.round(operating*.45);
  const rows=[{label:labels[0],amount:first,category:'fixed'},{label:labels[1],amount:second,category:'fixed'},{label:labels[2],amount:operating-first-second,category:'fixed'},
    {label:'Składki i opłaty modelowe',amount:s.employment==='fulltime'?1100:420,category:'public'},
    {label:'Marketing płatny',amount:policy(s,'marketing').monthly,category:'marketing'}];
  return {rows,operating,total:rows.reduce((n,r)=>n+r.amount,0)};
}
export const mentorMode=s=>['academy','entrepreneur','veteran'].includes(s.mentorMode)?s.mentorMode:'entrepreneur';
export const MENTOR_MODES={academy:'Akademia',entrepreneur:'Przedsiębiorca',veteran:'Weteran'};
