export const VERSION = '1.0.0';
export const SAVE_SCHEMA = 1;
export const INDUSTRIES = {
  digital: {
    name: 'Agencja cyfrowa', icon: '◈', desc: 'Strony WWW, AI i automatyzacje. Niski kapitał startowy, duża konkurencja, możliwość abonamentów.',
    setup: 400, overhead: 300, rate: 130, costRatio: .10, demand: 1.1, minHours: 12,
    services: ['Strona firmowa', 'Automatyzacja procesu', 'Audyt cyfrowy', 'Miesięczna obsługa IT', 'Integracja systemów'],
    channels: ['Polecenia i networking', 'Kontakt bezpośredni', 'Treści edukacyjne'],
    equipment: 'Licencje i zestaw narzędzi AI', upgrade: 2200,
  },
  craft: {
    name: 'Pracownia rzemieślnicza', icon: '▧', desc: 'Renowacja, produkcja i warsztaty. Więcej materiałów i sprzętu, klienci cenią jakość.',
    setup: 1000, overhead: 520, rate: 145, costRatio: .27, demand: .95, minHours: 10,
    services: ['Renowacja mebli', 'Mebel na zamówienie', 'Warsztaty stolarskie', 'Naprawa wyposażenia', 'Seria produktów'],
    channels: ['Lokalne polecenia', 'Portfolio realizacji', 'Partnerstwa z pracowniami'],
    equipment: 'Lepsze elektronarzędzia i stanowisko', upgrade: 3400,
  },
  cleaning: {
    name: 'Firma sprzątająca', icon: '✦', desc: 'Sprzątanie mieszkań i biur. Stałe kontrakty, koszty środków i presja czasu.',
    setup: 700, overhead: 420, rate: 105, costRatio: .18, demand: 1.18, minHours: 8,
    services: ['Sprzątanie mieszkania', 'Obsługa biura', 'Sprzątanie po remoncie', 'Stały kontrakt B2B', 'Mycie okien'],
    channels: ['Lokalne polecenia', 'Współpraca z administratorami', 'Ogłoszenia lokalne'],
    equipment: 'Profesjonalny sprzęt i wózek', upgrade: 2600,
  }
};
export const DIFFICULTIES = {
  easy: {name:'Łatwy', savings:50000, salary:7000, living:3500, skills:30, rep:28, ownerHours:22, volatility:.78},
  normal:{name:'Normalny', savings:20000, salary:5000, living:4000, skills:20, rep:15, ownerHours:18, volatility:1},
  hard:{name:'Trudny', savings:5000, salary:0, living:4000, skills:10, rep:8, ownerHours:40, volatility:1.23},
  custom:{name:'Własny', savings:20000, salary:5000, living:4000, skills:20, rep:15, ownerHours:18, volatility:1}
};
export const GOALS = {
  freedom:{name:'Wolność i stabilność', desc:'3 ostatnie miesiące: min. 8 000 zł zysku netto/mies., rezerwa prywatna 6 mies., maks. 35 h pracy właściciela/tydz., bez zaległości.', income:8000, reserve:6,hours:35, months:3},
  growth:{name:'Rozwój i zespół', desc:'3 ostatnie miesiące: min. 12 000 zł netto/mies., rezerwa 3 mies., co najmniej 2 pracowników, bez zaległości.', income:12000,reserve:3,hours:45, employees:2, months:3},
  survival:{name:'Bezpieczny start', desc:'Dodatnia gotówka firmy, 3 mies. zysku min. 3 000 zł/mies., rezerwa prywatna 3 mies., zero zaległości.', income:3000,reserve:3,hours:45, months:3}
};
export const MODULES = [
  ['01','Z etatu do biznesu','Poduszka, budżet domowy, koszt alternatywny.'],
  ['02','Weryfikacja pomysłu','Płatne zlecenie to mocniejszy dowód niż deklaracja.'],
  ['03','Model biznesowy','Cena, koszt wykonania, marża i pojemność.'],
  ['04','Sprzedaż','Kontakt, oferty, negocjacje i polecenia.'],
  ['05','Finanse','Przychód, zysk, gotówka, faktury i rezerwy.'],
  ['06','Ryzyko','Prognozy, opóźnienia, plany awaryjne.'],
  ['07','Firma w Polsce','Uproszczone zobowiązania i koszty formalne.'],
  ['08','Realizacja','Zakres, zaliczka, termin, jakość i reklamacje.'],
  ['09','Skalowanie','Zespół, automatyzacja, produktywność.'],
  ['10','Odejście z etatu','Warunki GO/NO-GO i koszt życia.']
];
export const SEGMENTS = {
  private:{name:'Klient indywidualny', pay:[1,2], hours:[.7,1.5], advance:[.2,.4], price:[.85,1.15], reliability:.87,sensitivity:.85},
  local:{name:'Lokalna firma',pay:[1,3],hours:[1.2,2.5],advance:[.2,.5],price:[.9,1.25],reliability:.92,sensitivity:.65},
  corp:{name:'Duży kontrahent',pay:[4,9],hours:[2.5,5.5],advance:[0,.15],price:[.92,1.35],reliability:.95,sensitivity:.55},
  referral:{name:'Klient z polecenia',pay:[1,2],hours:[.8,2.2],advance:[.3,.5],price:[1.0,1.35],reliability:.97,sensitivity:.45}
};
// Events are deliberately stable IDs for anonymised aggregate analysis.
// Effects are simulation units, not real-life financial advice.
const e=(id,title,body,category,min,req,choices)=>({id,title,body,category,min,req,choices});
const c=(label,explain,effects,delay)=>({label,explain,effects,delay});
export const EVENTS = [
 e('first-lead','Pierwsze zapytanie','Ktoś prosi o natychmiastową ofertę, ale nie potrafi określić zakresu.','Sprzedaż',1,'any',[
 c('Umów krótką rozmowę','Ustalasz potrzeby zamiast zgadywać cenę.',{energy:-3,skill:2,lead:1}),
 c('Wyślij orientacyjny cennik','Szybko kwalifikujesz klienta, ale rozmowa może wygasnąć.',{rep:-1,demand:0.02}),
 c('Odmów bez jasnego briefu','Chronisz czas kosztem potencjalnej okazji.',{energy:3,demand:-0.03})]),
 e('friendly-opinion','Znajomi zachwyceni pomysłem','Pięciu znajomych deklaruje, że kupiłoby usługę. Nie ma żadnej płatności.','Walidacja',1,'any',[
 c('Zaproponuj płatny pilotaż','Zamieniasz deklaracje na dowody.',{lead:1,skill:2}),
 c('Kup materiały dla wszystkich','Podejmujesz ryzyko przed zamówieniem.',{cash:-650},{weeks:2,effects:{demand:0.04}}),
 c('Zrób ankietę o problemie','Zdobywasz informacje bez dużych wydatków.',{skill:3,energy:-2})]),
 e('landing','Strona internetowa','Masz szansę wydać na profesjonalną stronę zamiast prostego opisu oferty.','Walidacja',1,'any',[
 c('Zbuduj prostą stronę testową','Mały koszt i szybki test.',{cash:-120,demand:.05,skill:2}),
 c('Zamów rozbudowaną stronę','Większy koszt, efekt dopiero później.',{cash:-1800},{weeks:3,effects:{demand:.14,rep:3}}),
 c('Rozmawiaj z klientami','Najpierw testujesz sprzedaż bez strony.',{lead:1,energy:-3})]),
 e('discount-first','Klient pyta o rabat','Potencjalny klient sugeruje promocję dla pierwszego zlecenia.','Sprzedaż',2,'any',[
 c('Rabat za mniejszy zakres','Chronisz marżę i uczysz się negocjować.',{skill:3,lead:1}),
 c('Rabat bez warunków','Łatwiej o kontakt, ale obniżasz kotwicę cenową.',{demand:.1,rep:-1}),
 c('Cena bez zmian','Selekcjonujesz rynek, zachowujesz pozycję.',{skill:1,demand:-.04})]),
 e('photo','Pierwsze zdjęcia realizacji','Możesz udokumentować pracę i przygotować krótkie studium przypadku.','Sprzedaż',2,'any',[
 c('Zrób opis przed i po','Dowód jakości będzie przyciągać klientów.',{energy:-4,rep:4},{weeks:2,effects:{demand:.08,lead:1}}),
 c('Zatrudnij fotografa','Płacisz za lepszy materiał.',{cash:-450,rep:5},{weeks:1,effects:{demand:.12}}),
 c('Nie teraz','Skupiasz się na bieżącej pracy.',{energy:3})]),
 e('networking','Spotkanie lokalnych przedsiębiorców','Bilet kosztuje 120 zł. Możesz poznać potencjalnych klientów.','Sprzedaż',2,'any',[
 c('Idź z konkretną ofertą','Rozmowy mają konkretny cel.',{cash:-120,energy:-5,lead:2,skill:2}),
 c('Wyślij wizytówki zdalnie','Tańsza i słabsza interakcja.',{cash:-30,demand:.03}),
 c('Odpuść','Zachowujesz czas i gotówkę.',{energy:2})]),
 e('competitor','Konkurent obniża ceny','Na Twoim rynku pojawia się oferta 20% tańsza.','Rynek',3,'any',[
 c('Wyjaśnij różnicę jakości','Budujesz specjalizację, nie wojnę cenową.',{rep:3,skill:2,demand:-.04}),
 c('Zaoferuj wersję podstawową','Uczysz się segmentować ofertę.',{skill:3,demand:.07}),
 c('Obniż ceny komunikacji','Popyt rośnie, ale presja na ceny wróci.',{demand:.13},{weeks:3,effects:{demand:-.15,rep:-2}})]),
 e('niche','Nisza z wysokimi wymaganiami','Grupa klientów ma trudniejszy problem i większy budżet.','Walidacja',3,'any',[
 c('Test małego zakresu','Sprawdzasz apetyt rynku.',{cash:-180,lead:1,skill:3}),
 c('Zainwestuj w specjalizację','Szkolenie daje przewagę później.',{cash:-850},{weeks:4,effects:{skill:8,demand:.12}}),
 c('Pozostań przy obecnej ofercie','Nie rozpraszasz się.',{energy:2})]),
 e('terms','Wzór umowy','Dostajesz propozycję przygotowania standardu zamówień i odbioru.','Formalności',3,'any',[
 c('Kup konsultację','Wzmacniasz proces kontraktowania.',{cash:-450,skill:5,rep:2}),
 c('Przygotuj listę kontrolną','Pracujesz nad zakresem samodzielnie.',{energy:-5,skill:3}),
 c('Polegaj na ustaleniach ustnych','Oszczędzasz teraz, rośnie ryzyko sporu.',{energy:2},{weeks:3,effects:{rep:-3,cash:-250}})]),
 e('accounting','Pierwsze formalności','Czas uporządkować dokumenty, koszty i rezerwę na rozliczenia.','Formalności',3,'any',[
 c('Konsultacja z księgowym','Lepszy porządek i planowanie.',{cash:-300,skill:5}),
 c('Samodzielna lista terminów','Zwiększasz wiedzę mniejszym kosztem.',{skill:3,energy:-4}),
 c('Zostaw na później','Ryzykujesz dodatkowy koszt administracyjny.',{energy:2},{weeks:4,effects:{cash:-350,energy:-4}})]),
 e('scope','Dodatkowa prośba klienta','Klient chciałby dopisać kilka rzeczy do uzgodnionego zakresu.','Realizacja',3,'active',[
 c('Wyceń zmianę osobno','Wzmacniasz granice i marżę.',{skill:3,rep:1}),
 c('Zrób wszystko gratis','Zadowolenie dziś, mniej czasu jutro.',{rep:4,backlog:6}),
 c('Odmów bez wyjaśnienia','Oszczędzasz czas, ryzykujesz reputację.',{rep:-3,energy:2})]),
 e('supplier','Podwyżka dostawcy','Materiały i narzędzia drożeją.','Koszty',4,'any',[
 c('Porównaj trzy oferty','Mały koszt czasu, niższy narzut później.',{energy:-4,skill:3},{weeks:2,effects:{costMod:-.025}}),
 c('Kup zapas','Zamrażasz gotówkę w zamian za stabilność kosztów.',{cash:-900,costMod:-.035}),
 c('Zaakceptuj podwyżkę','Proste, ale marża spada.',{costMod:.035})]),
 e('bad-review','Krytyczna opinia','W internecie pojawia się niezadowolony komentarz.','Realizacja',4,'completed',[
 c('Odpowiedz i napraw konkretny problem','Koszt działania, lecz odzyskujesz zaufanie.',{cash:-220,rep:5,skill:2}),
 c('Wyjaśnij fakty spokojnie','Nie obiecujesz rzeczy bez dowodów.',{rep:1,skill:1}),
 c('Zignoruj','Może zniechęcić kolejnych klientów.',{rep:-5,demand:-.05})]),
 e('referral','Polecenie od zadowolonego klienta','Klient proponuje kontakt do dwóch znajomych.','Sprzedaż',4,'completed',[
 c('Poproś o przedstawienie','Budujesz pipeline poleceń.',{lead:2,rep:3}),
 c('Oferuj mały bonus za polecenie','Zwiększasz skuteczność za koszt.',{cash:-180,lead:3,rep:2}),
 c('Podziękuj i nie ponawiaj','Osobista relacja pozostaje dobra.',{rep:1})]),
 e('late-invoice','Faktura zagrożona opóźnieniem','Kontrahent mówi, że nie zdąży z przelewem.','Płynność',4,'receivable',[
 c('Ustal częściową płatność teraz','Odzyskujesz część gotówki i porządkujesz termin.',{invoicePart:.35,skill:3}),
 c('Zgódź się na dwa tygodnie','Chronisz relację, ale gotówka się oddala.',{invoiceDelay:2,rep:2}),
 c('Przypomnij o ustaleniach','Stanowczo, bez agresji.',{invoiceDelay:1,skill:1,rep:-1})]),
 e('health-day','Gorszy tydzień','Czujesz, że brakuje energii na pracę i życie prywatne.','Energia',4,'any',[
 c('Odpocznij i zmniejsz obciążenie','Odzyskujesz zasoby.',{energy:12,ownerPenalty:5}),
 c('Zaplanuj delegowanie','Inwestujesz w organizację.',{energy:5,cash:-180,skill:3}),
 c('Pracuj mimo zmęczenia','Krótkoterminowa dostępność, późniejszy koszt.',{energy:-13},{weeks:2,effects:{energy:-5,rep:-2}})]),
 e('tool-break','Awaria narzędzia','Podstawowe narzędzie lub sprzęt przestał działać.','Ryzyko',4,'any',[
 c('Naprawa','Mniej gotówki, zachowujesz zdolność realizacji.',{cash:-550,energy:-2}),
 c('Wynajmij rozwiązanie zastępcze','Mniejszy koszt i krótszy przestój.',{cash:-220,ownerPenalty:3}),
 c('Przełóż pracę','Gotówka nie wychodzi dziś, pogarszasz terminy.',{ownerPenalty:8,rep:-3})]),
 e('subscription','Abonament czy jednorazowo?','Część klientów chce powtarzalnej obsługi.','Model biznesowy',5,'any',[
 c('Przetestuj pakiet miesięczny','Sprawdzasz realny popyt i zakres.',{lead:2,skill:3}),
 c('Rozbuduj usługę w ciemno','Koszt budowy przed potwierdzeniem sprzedaży.',{cash:-950},{weeks:3,effects:{lead:2,demand:.08}}),
 c('Zostań przy zleceniach','Prościej, ale nie budujesz powtarzalności.',{energy:2})]),
 e('advertising','Kampania reklamowa','Agencja proponuje płatne dotarcie do 1000 potencjalnych odbiorców.','Sprzedaż',5,'any',[
 c('Test za 150 zł z miernikiem','Niewielki eksperyment, mierzalny wynik.',{cash:-150,lead:1,skill:3}),
 c('Pełna kampania','Duży koszt; wynik zależy od oferty.',{cash:-1300,lead:3},{weeks:2,effects:{demand:.09}}),
 c('Skup się na poleceniach','Nie zamrażasz budżetu.',{rep:1})]),
 e('big-client','Duża szansa B2B','Firma chce szybko poznać ofertę na większy projekt.','Kontrakty',5,'any',[
 c('Przygotuj ofertę z etapami','Duży klient, ale zabezpieczasz ryzyko.',{lead:1,skill:3,energy:-5}),
 c('Obiecaj wszystko do piątku','Łatwiej dostać kontakt, presja na realizację.',{lead:2,energy:-8},{weeks:2,effects:{rep:-3}}),
 c('Odmów, jeśli nie masz mocy','Chronisz obecne kontrakty.',{energy:4,rep:1})]),
 e('cash-forecast','Prognoza na osiem tygodni','Widzisz, że należności i terminy kosztów nie są zsynchronizowane.','Płynność',5,'any',[
 c('Zrób plan ostrożny','Uczysz się cash flow.',{skill:5,energy:-3}),
 c('Załóż wszystkie płatności w terminie','Oszczędzasz czas, ignorujesz niepewność.',{energy:2,skill:-1}),
 c('Odłóż gotówkę na ryzyko','Zmieniasz akcent z wzrostu na bezpieczeństwo.',{skill:3,rep:1})]),
 e('social-proof','Prośba o referencję','Masz okazję otrzymać udokumentowaną rekomendację.','Sprzedaż',5,'completed',[
 c('Poproś o konkretny efekt','Wiarygodna rekomendacja przyciąga klientów.',{rep:5,lead:1}),
 c('Poproś o krótką ocenę','Mniejszy wysiłek, mniejszy efekt.',{rep:2}),
 c('Nie zawracaj głowy','Nie wykorzystujesz okazji.',{energy:2})]),
 e('market-season','Słabszy sezon','Chwilowo mniej osób szuka Twoich usług.','Rynek',6,'any',[
 c('Zaoferuj inny bezpieczny pakiet','Dostosowujesz ofertę do rynku.',{skill:3,demand:-.03,lead:1}),
 c('Zwiększ reklamę','Walczysz o mniejszy rynek.',{cash:-450,demand:.04}),
 c('Ogranicz wydatki','Chronisz płynność.',{demand:-.12,energy:5})]),
 e('urgent','Pilne zlecenie','Klient potrzebuje natychmiastowej realizacji.','Kontrakty',6,'any',[
 c('Ustal dopłatę i termin','Rozróżniasz wartość od pośpiechu.',{lead:1,skill:3}),
 c('Weź bez dopłaty','Wzrasta presja na zasoby.',{lead:1,energy:-9}),
 c('Ustaw się jako alternatywa','Odmowa z zachowaniem relacji.',{rep:2})]),
 e('training','Szkolenie branżowe','Możesz poświęcić kilka godzin na konkretną umiejętność.','Rozwój',6,'any',[
 c('Ucz się problemu klienta','Kompetencja wspiera sprzedaż i jakość.',{cash:-300,skill:6,ownerPenalty:3}),
 c('Kup nagrania na zapas','Wydatek bez natychmiastowej praktyki.',{cash:-600},{weeks:4,effects:{skill:4}}),
 c('Ucz się na zleceniu','Mniej kosztów, większa presja.',{skill:3,energy:-3})]),
 e('rent','Oferta wynajmu stanowiska','Stały lokal mógłby zwiększyć wygodę, ale obciąży budżet.','Inwestycje',6,'any',[
 c('Wynajmuj doraźnie','Elastyczny koszt zamiast zobowiązania.',{cash:-180,skill:2}),
 c('Podpisz dłuższą umowę','Stały koszt i być może lepszy popyt.',{cash:-850,overhead:300,demand:.12}),
 c('Pracuj w dotychczasowych warunkach','Pilnujesz kosztów stałych.',{energy:-1})]),
 e('insurance','Ubezpieczenie działalności','Możesz ograniczyć skutki niektórych nieprzewidzianych zdarzeń.','Ryzyko',7,'any',[
 c('Wykup adekwatną ochronę','Koszt bieżący i niższe ryzyko awarii.',{cash:-250,shield:8,skill:2}),
 c('Zbuduj własną rezerwę','Nie płacisz składki, lecz ponosisz ryzyko.',{skill:2}),
 c('Ignoruj temat','Brak zabezpieczenia.',{energy:1})]),
 e('time-audit','Audyt czasu','Masz poczucie, że tydzień znika w mało ważnych zadaniach.','Organizacja',7,'any',[
 c('Mierz czas na projekty','Wiesz, gdzie ucieka marża.',{skill:5,energy:-2}),
 c('Automatyzuj jedno zadanie','Koszt z realnym zastosowaniem.',{cash:-220,efficiency:.04}),
 c('Pracuj dłużej','Szybki efekt kosztem energii.',{energy:-7})]),
 e('admin-simplify','Dokumentacja się rozrasta','Powtarzasz te same czynności przy każdym kontrakcie.','Organizacja',7,'any',[
 c('Zbuduj checklistę','Powtarzalny proces oszczędzi czas.',{energy:-4,skill:4,efficiency:.025}),
 c('Kup system do zarządzania','Płacisz więcej, zyskujesz porządek.',{cash:-350,overhead:60,efficiency:.05}),
 c('Pozostań przy notatkach','Brak wydatku, mniej porządku.',{energy:-2})]),
 e('complaint','Reklamacja','Klient zauważa błąd w dostarczonej usłudze.','Realizacja',8,'completed',[
 c('Napraw w uzgodnionym zakresie','Ponosisz koszt, zachowujesz reputację.',{cash:-300,rep:4,skill:2}),
 c('Zaproponuj częściową rekompensatę','Gotówka znika, ale zamykasz konflikt.',{cash:-450,rep:2}),
 c('Odrzuć bez weryfikacji','Ryzykujesz eskalację.',{rep:-7},{weeks:2,effects:{cash:-250,demand:-.08}})]),
 e('employee-candidate','Dobry kandydat','Ktoś chętnie dołączyłby do firmy, choć nie masz jeszcze pewnego obłożenia.','Zespół',8,'any',[
 c('Zaproponuj próbne podwykonawstwo','Sprawdzasz współpracę bez stałego zobowiązania.',{cash:-350,skill:3,ownerPenalty:-4}),
 c('Przygotuj się do zatrudnienia','Weryfikujesz budżet, zanim podpiszesz umowę.',{skill:4,energy:-2}),
 c('Odpuść na razie','Pilnujesz obłożenia i kosztów.',{energy:2})]),
 e('handover','Przekazanie zlecenia','Pracownik lub podwykonawca potrzebuje jasnych instrukcji.','Zespół',9,'staff',[
 c('Stwórz standard jakości','Mniej swobody dziś, lepszy proces jutro.',{energy:-5,staffMorale:5,efficiency:.04}),
 c('Pozwól działać samodzielnie','Szybko, z większym ryzykiem błędu.',{staffMorale:3},{weeks:2,effects:{rep:-3}}),
 c('Wykonaj wszystko sam','Zespół traci motywację.',{energy:-8,staffMorale:-7})]),
 e('staff-raise','Rozmowa o podwyżce','Pracownik oczekuje lepszych warunków.','Zespół',10,'staff',[
 c('Podwyżka i cele','Wyższe koszty, wyższa retencja.',{staffPay:100,staffMorale:10}),
 c('Uzgodnij premię za wynik','Jednorazowy koszt i uczciwe oczekiwania.',{cash:-300,staffMorale:6,skill:2}),
 c('Odłóż rozmowę','Spada zaangażowanie i wydajność.',{staffMorale:-12})]),
 e('staff-sick','Nieobecność pracownika','Członek zespołu jest niedostępny w tym tygodniu.','Zespół',10,'staff',[
 c('Przeorganizuj kolejkę','Realistycznie komunikujesz terminy.',{staffPenalty:12,rep:1,skill:3}),
 c('Wynajmij zastępstwo','Zachowujesz moce za dodatkowy koszt.',{cash:-450,staffPenalty:3}),
 c('Nadrób sam','Zwiększasz własne obciążenie.',{staffPenalty:8,energy:-12})]),
 e('ai-tools','Narzędzia AI','Nowe narzędzie może skrócić przygotowanie ofert lub dokumentów.','Automatyzacja',9,'any',[
 c('Pilotaż na jednym procesie','Mierzysz efekt przed skalowaniem.',{cash:-160,skill:4,efficiency:.035}),
 c('Kup cały pakiet','Duży wydatek, efekt niepewny.',{cash:-950,overhead:140},{weeks:2,effects:{efficiency:.06}}),
 c('Nie wdrażaj bez potrzeby','Zostawiasz kapitał na sprzedaż.',{energy:2})]),
 e('data-loss','Utrata plików','Awaria urządzenia grozi przerwą w pracy.','Ryzyko',9,'any',[
 c('Odtwarzanie i kopie','Kosztujesz dziś, zabezpieczasz przyszłość.',{cash:-350,shield:5,skill:3}),
 c('Odtwórz ręcznie','Czas i energia.',{ownerPenalty:5,energy:-6}),
 c('Zignoruj kopie','Większe ryzyko powtórki.',{rep:-3},{weeks:4,effects:{cash:-400}})]),
 e('collection','Windykacja polubowna','Nieopłacona faktura wymaga kolejnego kontaktu.','Płynność',9,'receivable',[
 c('Uzgodnij harmonogram spłaty','Część środków odzyskujesz od razu.',{invoicePart:.45,skill:3}),
 c('Skorzystaj z pomocy specjalisty','Koszt może przyspieszyć odzyskanie.',{cash:-220,invoicePart:.55}),
 c('Czekaj','Chronisz relację, tracisz czas.',{invoiceDelay:2,energy:-2})]),
 e('workshop','Pomysł na warsztaty','Ktoś chce kupić wiedzę praktyczną, którą już posiadasz.','Model biznesowy',10,'any',[
 c('Zorganizuj mały płatny test','Weryfikujesz popyt.',{cash:-200,lead:2,skill:3}),
 c('Wynajmij salę i sprzęt','Więcej wydatków przed sprzedażą.',{cash:-1400},{weeks:2,effects:{lead:3,rep:3}}),
 c('Skup się na podstawowej usłudze','Nie rozpraszasz zasobów.',{energy:4})]),
 e('fixed-cost','Rosnące koszty stałe','Drobne abonamenty i usługi zaczynają się sumować.','Koszty',10,'any',[
 c('Anuluj zbędne subskrypcje','Oszczędzasz miesięcznie.',{overhead:-120,skill:3}),
 c('Negocjuj pakiet','Małe oszczędności i koszt czasu.',{overhead:-70,energy:-3}),
 c('Nie zmieniaj','Wygoda kosztem wydatków.',{overhead:80})]),
 e('tax-reserve','Rezerwa na zobowiązania','Nadszedł czas, by oddzielić pieniądze na przyszłe rozliczenia.','Formalności',10,'any',[
 c('Przejrzyj rezerwę i prognozę','Uczysz się różnicy między zyskiem a gotówką.',{skill:5}),
 c('Konsultuj konkretne liczby','Koszt dodatkowej weryfikacji.',{cash:-200,skill:5}),
 c('Zignoruj planowanie','Dodatkowe ryzyko kosztów.',{skill:-1},{weeks:4,effects:{cash:-250}})]),
 e('local-partner','Lokalne partnerstwo','Inna firma chce wzajemnie polecać sobie klientów.','Sprzedaż',11,'any',[
 c('Ustal wspólne zasady','Potencjalne polecenia oraz czytelne oczekiwania.',{lead:2,rep:2}),
 c('Opłać wyłączność','Droższy dostęp, zależność od partnera.',{cash:-600,demand:.12}),
 c('Pozostań niezależny','Brak ryzyka zależności.',{energy:2})]),
 e('supplier-credit','Kredyt kupiecki','Dostawca proponuje zapłacić za zakupy później przy dodatkowej opłacie.','Płynność',11,'any',[
 c('Negocjuj krótszy okres i niską opłatę','Zyskujesz kilka tygodni oddechu.',{funding:500},{weeks:3,effects:{repay:500,cash:-30}}),
 c('Wybierz duże odroczenie','Gotówka dziś, duże zobowiązanie potem.',{funding:1600},{weeks:4,effects:{repay:1600,cash:-160}}),
 c('Odmów','Nie zwiększasz zobowiązań.',{skill:1})]),
 e('owner-holiday','Weekend bez komputera','Rodzina planuje wspólny czas. Klienci będą chcieli statusu.','Życie',11,'any',[
 c('Ustal zastępstwo i terminy','Odpoczywasz, zachowując odpowiedzialność.',{energy:10,skill:2,ownerPenalty:3}),
 c('Odpocznij bez planu','Regeneracja, ale słabsza komunikacja.',{energy:13,rep:-2}),
 c('Pracuj w weekend','Krótkoterminowo dostępny, długoterminowy koszt.',{energy:-10,ownerPenalty:-3})]),
 e('copycat','Ktoś kopiuje Twoją ofertę','Konkurencja publikuje bardzo podobne pakiety.','Rynek',12,'any',[
 c('Wzmocnij dowody jakości','Koncentracja na realnym wyróżniku.',{rep:4,skill:2}),
 c('Zmień całą ofertę','Więcej pracy i dezorientacja klientów.',{cash:-300,energy:-5,demand:-.03}),
 c('Ignoruj','Zachowujesz zasoby, ale popyt lekko spada.',{demand:-.03})]),
 e('job-conflict','Napięcia na etacie','Przełożony oczekuje nagle większej dostępności.','Etat',12,'employed',[
 c('Ustal granice i priorytety','Chronisz źródło dochodu i swój czas.',{energy:-3,skill:3}),
 c('Ogranicz działalność w tym tygodniu','Mniej czasu dla firmy, więcej stabilności.',{ownerPenalty:8,energy:4}),
 c('Rozważ odejście po sprawdzeniu liczb','Nie działasz w emocjach.',{skill:5,energy:-2})]),
 e('market-expansion','Nowy obszar sprzedaży','W sąsiednim mieście pojawiają się potencjalni klienci.','Rynek',12,'any',[
 c('Przetestuj jedno zlecenie','Zbierasz informacje o kosztach i popycie.',{cash:-200,lead:2,skill:3}),
 c('Od razu reklamuj nowy region','Drogi test bez gwarancji.',{cash:-1000,lead:3}),
 c('Umocnij lokalną pozycję','Utrzymujesz koncentrację.',{rep:2})]),
 e('repeat-contract','Klient chce cyklicznego kontraktu','Płatna obsługa przez kilka miesięcy mogłaby ustabilizować firmę.','Model biznesowy',13,'completed',[
 c('Zaproponuj ograniczony zakres próbny','Mierzysz prawdziwy koszt obsługi.',{lead:2,skill:4}),
 c('Daj duży rabat za długość umowy','Zyskujesz kontakt, ale rośnie presja na marżę.',{lead:2,demand:.06,skill:-1}),
 c('Pozostań przy zleceniach','Utrzymujesz elastyczność.',{energy:3})]),
 e('capacity-limit','Zbyt dużo zobowiązań','Kalendarz robi się pełny. Nowi klienci nadal pytają.','Realizacja',13,'active',[
 c('Ustal kolejkę i realne terminy','Zachowujesz zaufanie, nie obiecujesz niemożliwego.',{rep:3,skill:3}),
 c('Zleć część pracy podwykonawcy','Płacisz za dodatkowe moce.',{cash:-400,ownerPenalty:-7}),
 c('Bierz kolejne bez zmian','Ryzyko zaległości i przemęczenia.',{lead:2,energy:-9,backlog:4})]),
 e('security','Podejrzana wiadomość','Ktoś podszywa się pod klienta i prosi o zmianę rachunku.','Ryzyko',14,'any',[
 c('Zweryfikuj innym kanałem','Unikasz straty i budujesz procedurę.',{skill:4,energy:-2}),
 c('Skontaktuj się z bankiem / wsparciem','Koszt czasu, lepsza pewność.',{ownerPenalty:2,skill:2}),
 c('Nie sprawdzaj szczegółów','Ryzyko błędnego przelewu.',{cash:-650,rep:-2})]),
 e('price-audit','Czy godziny się zwracają?','Zauważasz, że niektóre oferty mają wysoką cenę, lecz niską marżę na godzinę.','Finanse',14,'any',[
 c('Policz koszt całej realizacji','Lepsze decyzje cenowe.',{skill:5,energy:-2}),
 c('Podnieś ceny na wybrane typy prac','Mniejszy wolumen, większa wartość.',{demand:-.05,skill:3,rep:2}),
 c('Patrz tylko na przychód','Oszczędzasz analizę, nie uczysz się.',{skill:-2})]),
 e('client-silence','Klient przestaje odpowiadać','Po pozytywnej rozmowie następuje cisza.','Sprzedaż',14,'any',[
 c('Wyślij jeden konkretny follow-up','Pytasz o decyzję bez nacisku.',{lead:1,skill:3}),
 c('Pisz codziennie','Marnujesz czas i reputację.',{energy:-5,rep:-3}),
 c('Przenieś kontakt do archiwum','Koncentrujesz się na innych szansach.',{energy:3})]),
 e('payment-method','Zaliczki i etapy','Wielu nowych klientów negocjuje warunki zapłaty.','Płynność',15,'any',[
 c('Promuj zaliczki i odbiory etapów','Wzmacniasz wiedzę o przepływach.',{skill:5,lead:1}),
 c('Oferuj zniżkę za szybką płatność','Koszt niższej ceny, potencjalnie lepsza płynność.',{cash:-100,invoicePart:.25}),
 c('Zostaw odległe terminy','Brak zmiany, większa ekspozycja.',{skill:-1})]),
 e('team-training','Szkolenie zespołu','Zespół może uczyć się wspólnego standardu realizacji.','Zespół',15,'staff',[
 c('Szkolenie na realnym zleceniu','Mniej mocy dziś, większa produktywność później.',{cash:-300,staffPenalty:6,staffMorale:5},{weeks:2,effects:{efficiency:.05}}),
 c('Kup kurs wideo','Tańsze, słabszy transfer praktyczny.',{cash:-180,staffMorale:2},{weeks:2,effects:{efficiency:.025}}),
 c('Odkładaj','Większe ryzyko nierównej jakości.',{staffMorale:-4})]),
 e('reviews','Niespodziewana dobra ocena','Klient publikuje pochwałę bez proszenia.','Reputacja',15,'completed',[
 c('Podziękuj i pokaż za zgodą','Budujesz dowód społeczny.',{rep:4,lead:2}),
 c('Podziękuj prywatnie','Dobre relacje.',{rep:2}),
 c('Nic nie rób','Nie wykorzystujesz okazji.',{})]),
 e('demand-boom','Nagły wzrost popytu','W tym okresie rynek szuka więcej usług niż zwykle.','Rynek',16,'any',[
 c('Zwiększ sprzedaż z limitami','Wykorzystujesz okazję bez nadmiernych obietnic.',{demand:.12,lead:2,skill:2}),
 c('Bierz wszystko','Ryzyko przeciążenia.',{lead:4,energy:-8}),
 c('Trzymaj obecne tempo','Stabilność zamiast wzrostu.',{rep:1,energy:3})]),
 e('personal-bill','Nieprzewidziany wydatek domowy','Prywatny sprzęt wymaga naprawy. To nie koszt firmy.','Życie',16,'any',[
 c('Zapłać z prywatnej rezerwy','Oddzielasz dom od firmy.',{private:-450,skill:2}),
 c('Rozłóż koszt w czasie','Mniejszy wydatek dziś, reszta później.',{private:-180},{weeks:3,effects:{private:-300}}),
 c('Zaakceptuj tańsze rozwiązanie','Mniejszy koszt i więcej organizacji.',{private:-280,energy:-3})]),
 e('legal-change','Zmiana zasad rozliczeń','Pojawiły się nowe obowiązki administracyjne w świecie symulacji.','Formalności',17,'any',[
 c('Zweryfikuj obowiązki z księgowym','Nie opierasz się na plotkach.',{cash:-250,skill:5}),
 c('Przeczytaj materiały i przygotuj plan','Mniej gotówki, więcej czasu.',{ownerPenalty:3,skill:4}),
 c('Nic nie zmieniaj','Ryzykujesz kosztem poprawiania błędów.',{skill:-2},{weeks:4,effects:{cash:-300}})]),
 e('software-change','Zmiana cen narzędzi','Dostawca narzędzi podniósł abonament.','Koszty',17,'any',[
 c('Przejdź na alternatywę','Koszt migracji, niższe stałe koszty.',{cash:-180,overhead:-60,skill:2}),
 c('Negocjuj','Wkładasz czas, unikając części wzrostu.',{energy:-3,overhead:30}),
 c('Zaakceptuj','Zachowujesz wygodę.',{overhead:100})]),
 e('slow-pay-cycle','Długi cykl sprzedażowy','Kilka kontraktów czeka na akceptację w organizacjach klientów.','Sprzedaż',18,'any',[
 c('Buduj równoległy pipeline','Nie polegasz na jednej decyzji.',{lead:2,energy:-4,skill:3}),
 c('Czekaj na najwięcej wartą ofertę','Wiele zależy od jednego klienta.',{demand:-.05,energy:3}),
 c('Test mniejszej usługi','Szybciej otrzymujesz sygnał rynkowy.',{cash:-120,lead:1})]),
 e('candidate-specialist','Specjalista kontraktowy','Ekspert może wykonać trudniejszą część pracy.','Zespół',19,'active',[
 c('Kup precyzyjnie wyceniony fragment','Oszczędzasz czas, ponosisz koszt.',{cash:-450,ownerPenalty:-8,skill:2}),
 c('Ucz się sam','Wydłużasz wykonanie, rosną kompetencje.',{ownerPenalty:3,skill:6}),
 c('Przełóż zadanie','Bez wydatku, ryzykujesz termin.',{backlog:5,rep:-2})]),
 e('fraud-warning','Sprawdzenie kontrahenta','Nowy klient oczekuje dużego kredytu kupieckiego.','Ryzyko',19,'any',[
 c('Sprawdź i wymagaj zabezpieczenia','Koszt mały w stosunku do ekspozycji.',{cash:-70,skill:5}),
 c('Zaproponuj mniejszy płatny etap','Nie blokujesz pełnej realizacji.',{lead:1,skill:3}),
 c('Zaufaj deklaracji','Większa ekspozycja na stratę.',{lead:1,skill:-2},{weeks:3,effects:{cash:-350}})]),
 e('holiday-season','Sezon urlopowy','Mniej klientów i potencjalnie mniej pracy.','Rynek',20,'any',[
 c('Skup się na procesach i nauce','Wykorzystujesz przestój.',{demand:-.08,skill:5,efficiency:.02}),
 c('Wydaj na promocję','Walka o uwagę w słabym okresie.',{cash:-350,lead:1}),
 c('Odpocznij','Regeneracja i mniej zapytań.',{energy:10,demand:-.08})]),
 e('partnership-risk','Partner prosi o wyłączność','W zamian za gwarantowane kontakty oczekuje, że nie będziesz współpracować z innymi.','Ryzyko',21,'any',[
 c('Negocjuj brak wyłączności','Rozpraszasz ryzyko.',{skill:4,lead:1}),
 c('Zgódź się na okres próbny','Więcej szans teraz, mniej elastyczności.',{lead:3},{weeks:4,effects:{demand:-.11}}),
 c('Odmów','Chronisz niezależność.',{rep:1})]),
 e('lean-process','Powtarzalne błędy','Kilka zadań wraca do poprawy przez niewłaściwe przekazanie informacji.','Organizacja',21,'any',[
 c('Przeanalizuj przyczynę','Proces staje się odporniejszy.',{skill:5,efficiency:.035,energy:-3}),
 c('Dodaj kontrolę jakości','Więcej pracy dziś, mniej reklamacji.',{ownerPenalty:3,rep:3,skill:2}),
 c('Napraw tylko objawy','Ryzyko powtórki.',{cash:-120},{weeks:3,effects:{rep:-3}})]),
 e('loan-offer','Oferta finansowania','Finansowanie umożliwiłoby szybki wzrost, ale generuje spłaty.','Finanse',22,'any',[
 c('Policz koszt i przepływy','Nie przyjmujesz długu bez modelu.',{skill:5}),
 c('Sfinansuj mały test z długiem','Gotówka z kosztem później.',{funding:1000},{weeks:5,effects:{repay:1000,cash:-130}}),
 c('Odmów i oszczędzaj','Wolniej, mniej zobowiązań.',{skill:2})]),
 e('firing','Niska wydajność w zespole','Pracownik popełnia błędy, a koszty rosną.','Zespół',23,'staff',[
 c('Ustal jasne standardy i rozmowę','Poprawiasz proces i motywację.',{staffMorale:7,skill:4,ownerPenalty:3}),
 c('Szkolenie i kontrola','Koszt teraz i większa wydajność później.',{cash:-400,staffPenalty:5},{weeks:2,effects:{efficiency:.04}}),
 c('Ignoruj','Błędy mogą się utrwalać.',{staffMorale:-8,rep:-3})]),
 e('rising-rep','Większa rozpoznawalność','Twoja marka coraz częściej pojawia się w rozmowach klientów.','Reputacja',24,'any',[
 c('Zbuduj uporządkowany proces zapytań','Skalujesz bez chaosu.',{rep:3,lead:2,skill:3}),
 c('Zwiększ kampanię','Więcej zapytań za koszt.',{cash:-550,lead:3}),
 c('Pozostań przy selekcji','Skupiasz się na dobrych zleceniach.',{energy:3,rep:2})]),
 e('retention','Utrata stałego klienta','Ważny klient zmienia dostawcę, mimo dotychczasowej współpracy.','Rynek',24,'completed',[
 c('Zrozum powód i odbuduj pipeline','Dowiadujesz się, co zmienić.',{rep:-2,lead:1,skill:5}),
 c('Zaoferuj dużą promocję','Możliwe utrzymanie kontaktu kosztem marży.',{cash:-200,lead:1}),
 c('Przejdź dalej','Akceptujesz utratę bez długiej walki.',{demand:-.05,energy:2})]),
 e('vacation-plan','Dwa tygodnie urlopu','Czy firma da sobie radę, kiedy nie będziesz dostępny?','Życie',25,'any',[
 c('Przygotuj procedury i zastępstwo','Uczysz się niezależności od właściciela.',{cash:-200,skill:5,efficiency:.025,energy:4}),
 c('Odpoczynek z telefonem','Regeneracja tylko częściowa.',{energy:5,ownerPenalty:2}),
 c('Odłóż urlop','Więcej dostępności, mniej energii.',{energy:-8})]),
 e('recession','Spowolnienie gospodarcze','Popyt słabnie, klienci stają się ostrożniejsi.','Rynek',26,'any',[
 c('Dostosuj koszty i ofertę','Chronisz gotówkę i nadal sprzedajesz.',{demand:-.1,overhead:-70,skill:4}),
 c('Potężna kampania','Próbujesz zdobyć udział w mniejszym rynku.',{cash:-1200,lead:3,demand:-.08}),
 c('Pozostań bez zmian','Rynek sam zadecyduje.',{demand:-.2})]),
 e('contract-renewal','Negocjacja odnowienia','Klient prosi o utrzymanie warunków przez kolejne miesiące.','Kontrakty',27,'completed',[
 c('Zaktualizuj cenę wraz z zakresem','Chronisz rentowność i transparentność.',{lead:2,skill:4}),
 c('Zgódź się na wszystko','Mniej ryzyka utraty klienta, więcej obciążenia.',{lead:2,energy:-5}),
 c('Zaproponuj alternatywę','Zachowujesz elastyczność.',{lead:1,rep:2})]),
 e('delegation','Przestań być wąskim gardłem','Właściciel zatwierdza każde drobne działanie.','Organizacja',28,'staff',[
 c('Deleguj decyzje w granicach budżetu','Zwiększasz autonomię i morale.',{staffMorale:7,efficiency:.05,energy:5}),
 c('Deleguj jedno zadanie','Mały bezpieczny krok.',{staffMorale:3,efficiency:.025}),
 c('Kontroluj wszystko','Rosną obciążenie i frustracja.',{energy:-9,staffMorale:-6})]),
 e('big-purchase','Okazja na duży zakup','Sprzedawca oferuje sprzęt z rabatem dostępnym tylko dziś.','Inwestycje',29,'any',[
 c('Policz okres zwrotu przed decyzją','Nie mylisz rabatu z rentownością.',{skill:5}),
 c('Kup bo okazja','Zamrażasz znaczną gotówkę.',{cash:-2200,efficiency:.05}),
 c('Wynajmij na próbę','Weryfikujesz wartość przy małym koszcie.',{cash:-250,skill:3})]),
 e('exit-plan','Czas na decyzję zawodową','Czy firma daje stabilność wystarczającą do utrzymania właściciela?','Etat',30,'employed',[
 c('Sprawdź próg GO/NO-GO','Analizujesz ostatnie miesiące i poduszkę.',{skill:6}),
 c('Ustal etap przejściowy','Nie uzależniasz przyszłości od emocji.',{skill:3,energy:3}),
 c('Pomijaj analizę','Energia chwilowo rośnie, wiedza nie.',{energy:4,skill:-2})]),
 e('demand-shift','Zmiana preferencji klientów','Nowy typ usługi zyskuje popularność.','Walidacja',31,'any',[
 c('Testuj mały eksperyment','Zbierasz dane przy ograniczonym ryzyku.',{cash:-220,lead:2,skill:4}),
 c('Przebuduj cały biznes','Koszt i ryzyko rozproszenia.',{cash:-1900},{weeks:3,effects:{demand:.13,lead:2}}),
 c('Zignoruj trend','Nie tracisz zasobów, rynek może się zmienić.',{demand:-.09})]),
 e('year-audit','Audyt firmy','Przygotowujesz się do końca roku i oceny wyników.','Finanse',36,'any',[
 c('Porównaj zysk, gotówkę i czas','Ocena wielowymiarowa, a nie sam przychód.',{skill:6,energy:-2}),
 c('Sprawdź tylko sprzedaż','Proste, ale możesz pominąć zagrożenia.',{skill:1}),
 c('Zaplanuj rezerwę i następny kwartał','Budujesz odporność.',{skill:5,rep:1})]),
 e('crisis-drill','Symulacja awarii','Co stanie się podczas dwóch tygodni bez sprzedaży?','Ryzyko',38,'any',[
 c('Przeprowadź stres-test','Rozumiesz, ile gotówki potrzebujesz.',{skill:6,shield:4}),
 c('Zbuduj plan awaryjny','Mniej chaosu w kryzysie.',{skill:4,shield:2,energy:-2}),
 c('Nie zmieniaj niczego','Nie testujesz odporności.',{energy:1})])
];
export const EVENT_CATEGORIES = [...new Set(EVENTS.map(x=>x.category))];
export const FEEDBACK = {
  'too_easy':'Za łatwa', 'too_hard':'Za trudna', 'confusing':'Nie rozumiem mechaniki',
  'repetitive':'Zbyt powtarzalna', 'more_events':'Więcej zdarzeń i negocjacji',
  'more_industries':'Więcej branż', 'bug':'Problem techniczny', 'enjoyed':'Wciągnęła mnie',
};
