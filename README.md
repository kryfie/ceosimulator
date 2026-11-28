# CEO Simulator — Od etatu do firmy (v1.4.0)

Publiczna, przeglądarkowa gra strategiczno-ekonomiczna po polsku. Projekt oparty na praktycznej Akademii Przedsiębiorcy: przez 52 tury (12 miesięcy modelowych) gracz zarządza firmą, negocjuje, podejmuje ryzyko, pracuje z klientami i rozdziela budżet prywatny od firmowego. Nie ma płatnych API ani obowiązkowego konta.

## Aktualizacja z 1.0–1.3.1 do 1.4

- W ustawieniach gry wyeksportuj zapis na wszelki wypadek.
- Rozpakuj ZIP i podmień pliki w tym samym repozytorium. Zachowaj katalog `.github`, obecne ustawienia projektu Cloudflare, powiązanie D1 i sekrety. Plik `wrangler.example.toml` jest przykładem, nie zastępuje Twojej konfiguracji.
- Nie zmieniaj adresu strony: klucze LocalStorage i schemat zapisu pozostały takie same (1). Gra odczyta zapisy od v1.0 do v1.3.1 i będzie je zapisywać jako v1.4. Rozliczone cykle nie są przeliczane; nowe zasady dotyczą przyszłych rozliczeń i dotychczasowych opóźnień w otwartych cyklach. Dotychczasowe umowy zachowują terminy, liczbę cykli i stan. Stare cykle nadal zaczynają się tydzień po wykonaniu poprzedniego; nie są zamieniane na umowy bezterminowe. Nie potrzeba nowej migracji D1.
- Workflow testów i raportowania pozostały bez zmian. Jeśli raportowanie było skonfigurowane, kolejne raporty obejmą również nowe, ograniczone kody decyzji v1.2.

### Pulpit operacyjny

Plan tygodnia znajduje się nad decyzją i ofertami. Budżet czasu dotyczy właściciela. Moce realizacyjne = zaokrąglona suma godzin właściciela × jego wydajność oraz efektywnych godzin zespołu × wydajność zespołu. Wymagana koordynacja to 1 h + 1 h na pracownika; każda brakująca godzina to 15% mniej mocy zespołu (maks. 45%). Harmonogram najpierw realizuje zlecenia o najwcześniejszym terminie. Prognoza bieżącej tury odzwierciedla stan w chwili obliczenia; późniejsze decyzje mogą go zmienić. Kolejne 3 tygodnie zakładają powtórzenie aktualnego planu, wydajności i obecnych kontraktów, również cyklicznych, bez nowych wydarzeń i zrywania umów. Następna tura zachowuje ostatni przydział (w tym nadgodziny i wolny czas). Jeżeli limit się zmniejszy, przydziały są proporcjonalnie skracane; jeśli wzrośnie, dodatkowe godziny pozostają wolne. Zużyte godziny administracji nie mogą być odebrane w bieżącej turze.

Zmiana godzin sprzedaży aktualizuje szacowaną liczbę nowych ofert, zależną od obecnego popytu, wiedzy, reputacji, kanału i wolnych miejsc. Losowe zmiany popytu oraz zmiany reputacji podczas realizacji mogą przesunąć wynik. W razie niedoboru przycisk przesuwa najpierw wolne godziny, następnie niezbędną część sprzedaży do realizacji, bez nadpisywania innych zajęć.

**Podpowiedzi w planie (od 1.3.1):** wartości pod polami aktualizują się w miarę zmiany godzin. Nauka pokazuje przyrost i przewidywane kompetencje (limit 100), administracja — efekty wolnych godzin po odjęciu wykonanych kontaktów, odpoczynek — przewidywaną energię po turze z uwzględnieniem całego planu i nadgodzin oraz konsekwencje niskiej energii. Nie uwzględniają zdarzeń losowych; nie zmieniają mechaniki gry.

### Balans i skalowanie firmy (1.4.0)

- Wydajność właściciela jest ograniczona do 120%, zespołu do 110%. Korzyści z kolejnych punktów kompetencji maleją i nie zwiększają wydajności pracowników. Usprawnienia procesów i zaplecza działają w ramach tych limitów.
- Całkowity tygodniowy koszt zatrudnienia: 905 zł (część etatu, 560 płace + 345 zaplecze) lub 1700 zł (pełny etat, 1050 płace + 650 zaplecze); wdrożenie odpowiednio 550/950 zł. W pierwszych dwóch tygodniach: 65% i 85% normalnej wydajności. Dotychczasowym pracownikom naliczamy nowy koszt zaplecza od kolejnej tury, bez zmiany ich zapisanej płacy i bez ponownego wdrożenia.
- Oferta klienta uwzględnia konkurencję cenową; bezpośrednie koszty zależą od zakresu pracy, nie proponowanej ceny. Umowy już podpisane i otwarte oferty zachowują ceny, koszty i terminy.
- Limit nowych kontaktów z aktywnego pozyskiwania zależy od reputacji: 2 poniżej 35, 3 od 35, 4 od 60, 5 od 85. Nowi duzi kontrahenci pojawiają się od reputacji 60. Powracający klienci i szczególne zdarzenia mają własne zasady; limit wszystkich zwykłych ofert w turze pozostaje 5 i limit otwartych 12.
- Po zatwierdzeniu planu czasem wystąpi jedno zakłócenie, zabierające 10–25% nominalnych efektywnych godzin (zaokrąglone). Szansa zależy od poziomu trudności, liczby pracowników, energii, koordynacji, nadgodzin i ochrony; przy braku pracy nie jest losowane. Pulpit pokazuje ryzyko i rezerwę, podsumowanie rzeczywiste moce oraz niedobór.
- Klient z umową bezterminową może wypowiedzieć ją nawet po terminowym wykonaniu, z czterotygodniowym wypowiedzeniem. Tylko przyszłe cykle są objęte zakończeniem; wcześniejsze faktury i rozpoczęte cykle pozostają. Umowy terminowe zachowują dotychczasowe zasady.
- Ujemny prywatny budżet lub przewidywany niedobór po zamknięciu miesiąca wyświetla ostrzeżenie przed końcem tury. Wystarczająca gotówka firmy umożliwia świadomą wypłatę brakującej kwoty. Gra nie przenosi środków automatycznie i nie umarza długu.

Wszystkie kwoty są fikcyjnymi parametrami gry. Celem jest nauczenie związku marży, wykorzystania zasobów, płynności, obsługi klientów i ryzyka, nie odtworzenie faktycznych stawek rynkowych. Zachowano schemat zapisu i istniejące workflow.

Test porównawczy: `node scripts/stress-test.js 100` (syntetyczna firma w T34, dwa warianty strategii, ten sam punkt startowy dla każdej pary, 16 tygodni). Test nie odtwarza konkretnego zapisu gracza.

### Negocjacje i terminy

Jeśli w T3 podpiszesz kontrakt na 1 tydzień, termin upływa z końcem T3; na 3 tygodnie — z końcem T5. Termin zapłaty reszty liczy się od faktycznego wykonania, nie od podpisania. W formularzu negocjacji edycja pól jest tylko szkicem. Wyślij kontrpropozycję, sprawdź odpowiedź klienta i dopiero potem podpisz. Podpisanie jest niedostępne, dopóki zmieniony szkic nie zostanie wysłany lub cofnięty. Ryzyko przeciążenia nie blokuje podpisania zaakceptowanych warunków: to wybór strategiczny.

### Umowy i zarządzanie zleceniami (1.2)

Nowe oferty mają jawny typ umowy:
- Jednorazowa — kończy się po wykonaniu usługi.
- Tygodniowa — cztery cykle, po jednym na tydzień.
- Abonament 4-tygodniowy — trzy cykle, planowany kolejny start co cztery tygodnie.
- Bezterminowa — cykl co cztery tygodnie, do wypowiedzenia lub rozwiązania.

Cztery tygodnie to uproszczony okres umowny, nie miesiąc kalendarzowy. Zaliczka i koszt bezpośredni księgowane są na początku każdego cyklu, faktura za resztę po wykonaniu. Jeżeli wykonanie się opóźni, następny cykl zaczyna najwcześniej w kolejnym tygodniu; cykle nie nakładają się. Prognoza portfela w ofercie cyklicznej obejmuje 12 tygodni i nie gwarantuje wpłat.

Kliknij **Kontrakty → Zarządzaj** przy konkretnej umowie. Dla aktywnego cyklu możesz negocjować nowy termin raz (1–3 tygodnie od późniejszej z dat: aktualnej tury i dotychczasowego terminu; w razie zgody rabat minimum 5% za cykl; dotychczasowe opóźnienia pozostają). Podwykonawca realizuje wybrany zakres od razu, płatny 68% modelowej stawki godzinowej kontraktu; łączny limit 24 h na firmę i turę. Rozliczenie zakończonej pracy następuje przy końcu tury. Wypowiedzenie umów cyklicznych trwa cztery tygodnie od aktualnej tury (włącznie), bez kary, ale nie zwalnia z ukończenia rozpoczętych cykli. Porozumienie stron wymaga zgody klienta, opłaty 5% ceny cyklu i ewentualnego zwrotu zaliczki. Zerwanie natychmiastowe kosztuje 15% ceny cyklu, zwrot aktualnej zaliczki (tylko aktywny cykl) i 10 pkt reputacji. Faktury za wcześniejsze wykonane cykle nie znikają. Automatyczna rezygnacja klienta może nastąpić wcześniej, a przy piątym niedotrzymanym tygodniu jest pewna.

**Faktury → Przypomnij…**: masz wybór własnego kontaktu (1 h zaplanowanej administracji, 45% szans natychmiastowej wpłaty, maks. 8 własnych kontaktów tygodniowo) lub zewnętrznej obsługi (40 zł, 60% szans). Nie można ponawiać kontaktu dla tej samej faktury w tej samej turze. Zużyte godziny nie liczą się jako czas koordynacji zespołu.

### Konsekwencje opóźnień i powracający klienci (1.3)

| Niedotrzymany tydzień | Rabat za cykl | Ryzyko rezygnacji (lokalna firma) |
|---|---|---|
| 1 | 5% | 5% |
| 2 | 10% | 15% |
| 3 | 15% | 30% |
| 4 | 20% | 50% |
| 5 | Kontrakt zerwany | 100% |

Ryzyko jest warunkowe: testowane tylko wtedy, gdy praca nadal nie jest ukończona w tygodniu terminu lub później. Duży kontrahent ma mnożnik 1,2; klient indywidualny 0,8; z polecenia 0,7. Piąty przypadek zawsze oznacza zerwanie. Przy rezygnacji klient odzyskuje zaliczkę, firma traci poniesione koszty i nie uzyskuje przychodu za dany cykl. Reputacja spada o 3 pkt za każdy niedotrzymany tydzień bez zerwania lub o 10 pkt w tygodniu zerwania. Terminowy cykl daje bazowo +1 pkt, skorygowane o jakość materiałów; opóźnione wykonanie nie przywraca reputacji. Uzgodnione przed terminem przedłużenie chroni reputację, lecz daje rabat minimum 5%. Przedłużenie po terminie nie zeruje zgromadzonych opóźnień. Nowy cykl zaczyna z czystym licznikiem.

Reputacja wpływa wyraźniej na szacowaną liczbę nowych zapytań, ceny i wysokość zaliczek nowych ofert. Po terminowym zakończeniu całej umowy bez zaległości i wypowiedzenia klient może wrócić z nowym zamówieniem na tę samą usługę za 2–5 tygodni (szansa 15–45% zależnie od reputacji). Oferta nie wymaga godzin sprzedaży, ale zajmuje miejsce w standardowym limicie ofert. To normalna oferta, nie automatycznie podpisana umowa. Rozgrywka nie blokuje podpisywania ryzykownych kontraktów — konsekwencje wynikają z decyzji. Wszystkie wartości są parametrami symulacji, a nie rynkowymi statystykami.

### Koszty i edukacja

W Finansach panel struktury kosztów pokazuje, co już zaksięgowano i jakie ryczałtowe wydatki zostaną naliczone na koniec miesiąca. Składki/opłaty i podatek są **fikcyjnymi uproszczeniami**, a nie odwzorowaniem polskich przepisów. Wartość kosztów stałych domyślnie pozostaje taka sama — rozbito ją na przejrzyste kategorie.

**Ustaw budżet…** umożliwia wybór jakości materiałów, zaplecza firmy i płatnego marketingu. Każda decyzja wpływa na powiązany parametr (koszt nowych zleceń, reputacja, wydajność, spodziewana sprzedaż lub koszt miesięczny). Zmiany zaczynają działać od następnego miesiąca; wcześniej zawarte umowy zachowują cenę, koszt i jakość oferty. To zapobiega wykorzystywaniu drogich usług w trakcie miesiąca i unikaniu kosztu na koniec.

W Ustawieniach wybierz tryb informacji zwrotnej: **Przedsiębiorca** (domyślnie): dane, skutki i raport po miesiącu; **Akademia**: dodatkowe podpowiedzi; **Weteran**: brak porad mentora. Tryby nie zmieniają ekonomii ani poziomu trudności. Raport miesiąca wykorzystuje dane z zakończonych tur; starsze zapisy bez zarejestrowanych mocy nie są uzupełniane fikcyjnymi liczbami.

## 1. Uruchom grę lokalnie

Wymagany Node.js **22.13+** (do testów potrzebny jest moduł SQLite dostępny w tej wersji). Wypakuj ZIP, otwórz terminal w katalogu zawierającym `package.json`.

```bash
npm run dev
```

W przeglądarce otwórz **http://localhost:8080**.

Nie musisz instalować zależności projektu. Nie otwieraj pliku index.html przez file://, ponieważ gra korzysta z modułów JavaScript i zapisu zależnego od adresu strony.

Tryb lokalny uruchamia całą grę. API statystyk nie działa w trybie lokalnego serwera statycznego; gra bez statystyk działa normalnie.

## 2. Jak grać

1. Wybierz branżę: agencja cyfrowa, pracownia rzemieślnicza albo firma sprzątająca.
2. Wybierz poziom i cel kariery. Presety są fikcyjne, nie są danymi konkretnej osoby. Tryb własny pozwala zmienić parametry.
3. Rozstrzygnij zdarzenie tygodnia.
4. Sprawdź oferty. Analizuj cenę, zaliczkę, koszt, czas, termin realizacji i termin płatności. Negocjuj lub odrzuć.
5. Rozdziel dostępne godziny właściciela na sprzedaż, realizację, administrację, naukę i odpoczynek.
6. Zakończ tydzień. Rynek reaguje, dostawy generują przychód, a płatności mogą nadejść dopiero później.
7. Kontroluj prywatny budżet, przepływy, zatrudnienie i inwestycje. Pieniądze na życie wypłać świadomie z firmy.
8. W Akademii śledź ocenę mentora, checklistę celu i 16 osiągnięć.

Przez 52 tygodnie zamyka się 12 miesięcy modelowych. Rok można zakończyć z wynikiem GO/NO-GO i kontynuować w kolejnym roku. Dwa kolejne tygodnie z ujemnym saldem firmy lub budżetu domowego kończą rozgrywkę. Masz szansę przywrócić płynność wcześniej.

Zapis działa w LocalStorage (ta sama domena, przeglądarka i profil). Automatyczny zapis po decyzjach i turach, kopia sprzed ostatniej tury, eksport/import pliku JSON. Nie ma synchronizacji między urządzeniami. Przed zmianą domeny lub usunięciem danych przeglądarki wyeksportuj zapis. Własne parametry, nazwa firmy i pełna historia nie są automatycznie przesyłane do serwera.

## 3. Wgraj projekt na GitHub

Utwórz nowe repozytorium (może być prywatne), a następnie wrzuć **zawartość katalogu po rozpakowaniu ZIP**, zachowując strukturę, także ukryty katalog `.github`.

Jeśli korzystasz z Git:

```bash
git init
git add .
git commit -m "CEO Simulator v1.0.0"
git branch -M main
git remote add origin https://github.com/TWOJ-LOGIN/TWOJE-REPO.git
git push -u origin main
```

W poleceniu zamień TWOJ-LOGIN i TWOJE-REPO na własne. GitHub może wymagać uwierzytelnienia. Nie umieszczaj żadnych tokenów w repozytorium.

Workflow `.github/workflows/tests.yml` testuje projekt i przeprowadza 180 kampanii symulacyjnych przy pushu i pull requeście.

## 4. Wdrożenie na Cloudflare Pages (bez statystyk)

W Cloudflare utwórz projekt **Pages**, wybierz import repozytorium GitHub i upoważnij Cloudflare do dostępu do tego repozytorium.

Ustawienia projektu:

| Parametr | Wartość |
|---|---|
| Production branch | main |
| Framework preset | None |
| Build command | puste (jeżeli wymagane: `exit 0`) |
| Build output directory | `public` |
| Root directory | katalog główny repozytorium |

Wdróż. Cloudflare udostępni publiczny adres *.pages.dev. Każdy push do gałęzi produkcyjnej będzie inicjował wdrożenie. Do działania samej gry wystarcza to ustawienie. D1 nie jest wymagane.

Połączona z repozytorium publikacja może działać niezależnie od wyniku testów GitHub Actions. Żeby ograniczyć ryzyko błędnych aktualizacji, testuj w osobnej gałęzi i po udanej kontroli scalaj zmiany do main; w repozytorium możesz też zabezpieczyć gałąź produkcyjną.

Dane osobiste ani prywatne raporty nie powinny trafiać do repozytorium, nawet jeśli jest prywatne.

## 5. Opcjonalnie: Game Analyst, baza D1 i panel prywatnych raportów

Ta funkcja służy wyłącznie ulepszaniu gry na podstawie dobrowolnych statystyk. Nie zbiera danych finansowych graczy, nazw firm ani pełnych zapisów.

### A. Baza i schemat

1. W Cloudflare utwórz bazę D1 o nazwie np. `ceo-simulator`.
2. Wykonaj zawartość `migrations/0001_analytics.sql` w konsoli D1 lub użyj Wrangler (po uwierzytelnieniu):

```bash
npx wrangler@latest login
npx wrangler@latest d1 execute ceo-simulator --remote --file=migrations/0001_analytics.sql
```

3. W ustawieniach projektu Pages dodaj powiązanie D1 (**D1 database binding**) o nazwie zmiennej **DB** wskazujące utworzoną bazę dla środowiska produkcyjnego. Jeżeli chcesz testować preview deployments, użyj oddzielnej bazy testowej.
4. W ustawieniach projektu Pages dodaj zaszyfrowany sekret **ADMIN_TOKEN** – własny losowy ciąg co najmniej 32 znaków. Nie udostępniaj go publicznie, w kodzie ani w URL. Możesz wygenerować go lokalnie poleceniem Node:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

5. Wdróż ponownie po zmianie powiązań i sekretów.

Plik `wrangler.example.toml` jest opcjonalnym szablonem konfiguracji dla osób używających Wrangler CLI. Nie jest automatycznie używany. Przy pracy przez panel Cloudflare nie musisz tworzyć właściwego wrangler.toml.

### B. Zweryfikuj raport

- Otwórz `https://TWOJA-GRA.pages.dev/admin.html`.
- Podaj ADMIN_TOKEN w chronionym formularzu. Nie zapisuje się w pamięci aplikacji.
- Kliknij **Wygeneruj raport**. Raport obejmuje siedem pełnych dni UTC, a więc NIE zawiera dzisiejszych danych. Na początku może być pusty.
- Kliknij **Pobierz JSON**.
- W razie problemu: sprawdź DB binding, wykonanie SQL i sekret; status 401 oznacza brak/niepoprawny token, 503 brak skonfigurowanego API lub problem z bazą.
- Gra zapisuje pseudonimowe statystyki po włączeniu zgody. Aby zrobić test integracji, zacznij testową grę z opt-in, rozegraj kilka tur; sprawdź rekordy tabeli game_events w D1. Raport pełnych dni zobaczy je od następnego dnia UTC. W panelu produkcyjnym nie publikuj surowych rekordów.

### C. Automatyczny raport w GitHub

W repozytorium: Settings → Secrets and variables → Actions.

- **Variables**: `GAME_URL` = adres produkcyjny HTTPS (np. https://twoja-gra.pages.dev).
- **Secrets**: `ADMIN_TOKEN` = ten sam sekret co w Cloudflare.

Workflow `.github/workflows/weekly-report.yml` jest ustawiony na poniedziałki o 07:15 UTC. Można go uruchomić ręcznie z zakładki Actions (Run workflow). Zapisuje zagregowany raport w D1 i wykonuje czyszczenie retencji. Harmonogram Actions może być opóźniony przez GitHub; monitoruj wyniki workflow.

**Raport nie jest commitowany do repozytorium ani publikowany jako publiczny artefakt.** Raz w tygodniu wejdź do prywatnego panelu, wybierz „Pobierz ostatni raport” i pobierz JSON.

### D. Prywatność i zabezpieczenia

- Telemetria jest domyślnie wyłączona. Zgodę można wyłączyć i poprosić o usunięcie zdarzeń bieżącej rozgrywki.
- Serwer akceptuje wyłącznie jawnie zdefiniowane typy i kody zdarzeń, schemat bez wolnego tekstu, ograniczony rozmiar żądania oraz losowe identyfikatory. Powtórki żądań są deduplikowane.
- Publiczny endpoint zbierający zdarzenia ma prosty limit na rozgrywkę, ale identyfikator po stronie klienta nie jest zabezpieczeniem przed złośliwym ruchem. Przed promocją gry na większą skalę skonfiguruj dodatkowe ograniczenia częstotliwości na brzegu Cloudflare, monitoruj koszty/limity i oddziel testowe środowisko od produkcji.
- Raporty wymagają autoryzacji. Nie umieszczaj surowej bazy, raportów ani sekretów w publicznym repozytorium.
- Surowe zdarzenia są kasowane po 90 dniach, raporty po 365 dniach, gdy działa cotygodniowy task. Jeżeli wyłączysz task, zapewnij inną retencję.
- Strona privacy.html opisuje model zbierania danych. Przed publicznym uruchomieniem telemetrii dostosuj informacje o administratorze i kontakcie, zbadaj obowiązki prywatności oraz warunki Cloudflare. Nie jest to pełna analiza prawna.
- Nie ma prawdziwych agentów LLM ani kluczy API. Agenci to moduły decyzyjne oparte na regułach. Koszty hostingu i D1 zależą od planów, limitów i użycia.

## 6. Cotygodniowy cykl ulepszania

Pobierz prywatny raport JSON i aktualną wersję źródeł (ZIP repozytorium albo zestaw zmienionych plików wraz z numerem wersji). Prześlij do ChatGPT z poleceniem:

> To raport Game Analyst i aktualny kod CEO Simulator. Przeanalizuj aktywność, rozgrywki kończące się utratą płynności, wybory, profil trudności, rozkład tygodni, przedziały czasu tury i opinie. Wskaż 3-5 najważniejszych hipotez, rozróżnij błędy, balans i problemy interfejsu. Zaimplementuj uzasadnione zmiany, zachowaj kompatybilność zapisów, dodaj testy, podnieś wersję i przygotuj nowy ZIP z changelogiem.

Raport zawiera liczbę pseudonimowych rozgrywek, nie liczbę ludzi. Brak aktywności nie jest dowodem porzucenia gry. Zmian w balansie nie należy opierać na pojedynczych zdarzeniach lub małych próbach.

Każdy zapis ma schema=1, wersję gry oraz id. Przy aktualizacji zachowuj identyfikatory zdarzeń i strukturę zapisu; jeśli format się zmienia, zaimplementuj i przetestuj jawną migrację w storage.js. Nie kasuj starego formatu bez migracji.

## 7. Architektura

```
public/
  index.html / style.css           interfejs gry
  admin.html / privacy.html       panel raportów, informacja o danych
  _headers / _routes.json         polityki hostingu i routing API
  js/data.js                       branże, cele, 77 zdarzeń × 3 wybory
  js/engine.js                     stan, tura, działania, osiągnięcia
  js/agents.js                     Market, Customer, CFO, Risk, HR, Mentor
  js/storage.js                    zapis i walidacja JSON
  js/telemetry.js                  opt-in, kolejka statystyk
  js/app.js / admin.js             obsługa interfejsów
functions/
  api/telemetry.js                 API zapisu zdarzeń
  api/telemetry-delete.js          usunięcie zdarzeń bieżącego run ID
  api/admin/report.js              Game Analyst: agregacja i raport
server/shared.js                   walidacja danych, auth, okres raportu
migrations/0001_analytics.sql       schemat D1
tests/                             testy silnika, API i logiki ekranów
scripts/                           lokalny serwer i symulacje balansu
.github/workflows/                 testy i cotygodniowy raport
```

Workflow tury: zdarzenie → decyzje → plan czasu → HR/płace → realizacja → należności → sprzedaż → ryzyko/energia → rozliczenie miesiąca → stan i nowe zdarzenie. Losowość gry jest deterministyczna po seedzie. Przechowywany jest także aktualny stan RNG, więc zapis/wczytanie nie zmienia przyszłych losowań.

## 8. Testowanie

```bash
npm test
npm run simulate -- --runs=360
```

Automatyczne testy sprawdzają m.in. zachowanie księgowe sald, zaliczki i przychód, terminy, opóźnienia, kredyt, etat, zatrudnianie, 52 tygodnie, zapis/wczytanie, API, autoryzację, deduplikację statystyk, retencję, raport i obsługę ekranów. Test UI korzysta z lekkiego mocka DOM, nie jest pełnym testem prawdziwej przeglądarki. Rzeczywiste wdrożenie Cloudflare wymaga konfiguracji i ręcznego smoke testu.

Symulacje nie dowodzą, że gra jest idealnie zbalansowana ani przyjemna dla ludzi. To jest pierwsza publiczna beta: realne opinie i raporty pozwolą korygować ekonomię, decyzje i tempo.

## 9. Ważne założenia

- To edukacyjna gra, nie kalkulator podatkowy: model zakłada 15% podatku od dodatniego miesięcznego wyniku i umowne obciążenia 420 / 1100 zł. Nie odtwarza aktualnych stawek ZUS, VAT, podatków, prawa pracy ani KSeF.
- Ceny, stawki, terminy, podwykonawstwo i zachowania klientów są fikcyjne. W grze wszystkie operacje finansowe są wirtualne.
- Bez kont, rankingu i synchronizacji między urządzeniami w wersji 1.0. Ulepszenia dodamy na podstawie realnego popytu.
- Nośnikiem publikacji jest repozytorium GitHub + Cloudflare Pages, a nie hostowany backend LLM.

Dokumentacja techniczna usług:
- Cloudflare Pages – https://developers.cloudflare.com/pages/configuration/git-integration/
- D1 bindings – https://developers.cloudflare.com/pages/functions/bindings/
- GitHub Actions – https://docs.github.com/en/actions
