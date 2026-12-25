// Every paragraph is one citable block, so a citation points at a numbered point of a document.
const EVERYONE = ['klient', 'lada', 'kierownik'];
const STAFF = ['lada', 'kierownik'];
const MANAGER_ONLY = ['kierownik'];

export const DOCUMENTS = [
  {
    id: 'regulamin',
    title: 'Regulamin wypożyczalni',
    version: 'obowiązuje od 1 marca 2026',
    readers: EVERYONE,
    paragraphs: [
      '§ 1. Regulamin określa zasady wynajmu narzędzi i maszyn w Wypożyczalni Borsuk. Najemcą może być osoba pełnoletnia albo firma.',
      '§ 2. Przy pierwszym wynajmie osoba prywatna pokazuje dowód osobisty lub paszport. Firma podaje NIP, a osoba odbierająca sprzęt okazuje pisemne upoważnienie. Nie kserujemy ani nie fotografujemy dokumentów tożsamości, spisujemy tylko dane do umowy.',
      '§ 3. Doba wynajmu trwa 24 godziny i liczy się od godziny wydania sprzętu wpisanej w protokole.',
      '§ 4. Zwrot do 60 minut po czasie nie powoduje dopłaty. Zwrot spóźniony o więcej niż 60 minut, ale nie więcej niż 4 godziny, kosztuje połowę stawki za 1 dobę z cennika. Powyżej 4 godzin naliczamy pełną stawkę za 1 dobę.',
      '§ 5. Wynajem można przedłużyć telefonicznie, najpóźniej 2 godziny przed końcem umówionego czasu, jeżeli nikt inny nie zarezerwował sprzętu.',
      '§ 6. Kaucję pobieramy przed wydaniem sprzętu i oddajemy przy zwrocie, po sprawdzeniu sprzętu. Kaucję wpłaconą kartą zwracamy na tę samą kartę.',
      '§ 7. Rezerwację można odwołać bez kosztów do godziny 16:00 dnia poprzedzającego odbiór. Później zatrzymujemy 30% stawki za pierwszą dobę.',
      '§ 8. Sprzętu nie wolno podnajmować ani wywozić poza granice Polski.',
      '§ 9. Najemca zwraca sprzęt oczyszczony. Za czyszczenie sprzętu zwróconego w stanie wymagającym mycia doliczamy opłatę z cennika.',
      '§ 10. Podnośnik nożycowy wynajmujemy tylko osobie, która okaże ważne zaświadczenie kwalifikacyjne UDT.',
    ],
  },
  {
    id: 'cennik-2026',
    title: 'Cennik wynajmu 2026',
    version: 'obowiązuje od 1 marca 2026',
    readers: EVERYONE,
    paragraphs: [
      'Ceny brutto za dobę. Umowy zawarte przed 1 marca 2026 rozliczamy według cennika z dnia ich zawarcia.',
      'Wiertarka udarowa: 1 doba 45 zł, od 3 dób 38 zł za dobę, kaucja 200 zł.',
      'Młot wyburzeniowy 15 kg: 1 doba 120 zł, od 3 dób 100 zł za dobę, kaucja 500 zł.',
      'Zagęszczarka gruntu 90 kg: 1 doba 110 zł, od 3 dób 95 zł za dobę, kaucja 600 zł.',
      'Szlifierka do gipsu z odkurzaczem: 1 doba 95 zł, od 3 dób 80 zł za dobę, kaucja 400 zł.',
      'Agregat prądotwórczy 5 kW: 1 doba 130 zł, od 3 dób 110 zł za dobę, kaucja 800 zł.',
      'Osuszacz powietrza: 1 doba 60 zł, od 7 dób 52 zł za dobę, kaucja 400 zł.',
      'Podnośnik nożycowy 8 m: 1 doba 320 zł, od 3 dób 280 zł za dobę, kaucja 2000 zł.',
      'Czyszczenie sprzętu zwróconego w stanie wymagającym mycia: 50 zł, dla zagęszczarki i podnośnika 120 zł.',
      'Weekend: odbiór w piątek po 14:00 i zwrot w poniedziałek do 9:00 liczymy jak 2 doby.',
    ],
  },
  {
    id: 'cennik-2025',
    title: 'Cennik wynajmu 2025 (archiwalny)',
    version: 'obowiązywał do 28 lutego 2026',
    readers: STAFF,
    paragraphs: [
      'Cennik archiwalny. Stosujemy go wyłącznie do umów zawartych przed 1 marca 2026.',
      'Wiertarka udarowa: 1 doba 40 zł, kaucja 150 zł.',
      'Młot wyburzeniowy 15 kg: 1 doba 105 zł, kaucja 400 zł.',
      'Zagęszczarka gruntu 90 kg: 1 doba 95 zł, kaucja 500 zł.',
      'Agregat prądotwórczy 5 kW: 1 doba 115 zł, kaucja 700 zł.',
      'Weekend liczyliśmy jak 2,5 doby.',
    ],
  },
  {
    id: 'dostawa',
    title: 'Dostawa i odbiór sprzętu',
    version: 'obowiązuje od 1 kwietnia 2026',
    readers: EVERYONE,
    paragraphs: [
      'Sprzęt dowozimy od poniedziałku do piątku między 7:00 a 17:00. W soboty wydajemy tylko na miejscu, od 8:00 do 13:00. W niedzielę jest nieczynne.',
      'Dostawa do 10 km od wypożyczalni kosztuje 60 zł w jedną stronę. Każdy kolejny rozpoczęty kilometr to 4 zł. Nie jeździmy dalej niż 50 km.',
      'Przy wynajmie za co najmniej 1000 zł brutto dostawa do 10 km jest bezpłatna w obie strony.',
      'Podnośnik nożycowy i agregat dowozimy zawsze sami, klient nie może zabrać ich własnym autem.',
      'Klient musi zapewnić dojazd dla auta o długości 7 m i kogoś, kto podpisze protokół. Gdy nikogo nie ma, kierowca czeka 15 minut i wraca, a kurs jest płatny.',
    ],
  },
  {
    id: 'uszkodzenia',
    title: 'Uszkodzenia, awarie i kradzież',
    version: 'obowiązuje od 1 marca 2026',
    readers: EVERYONE,
    paragraphs: [
      'Awaria z przyczyn technicznych: klient przestaje używać sprzętu i dzwoni. Wymieniamy sprzęt na sprawny w ciągu 4 godzin roboczych albo oddajemy pieniądze za niewykorzystany czas.',
      'Uszkodzenie z winy klienta: klient płaci za naprawę według faktury serwisu, nie więcej niż wartość sprzętu wpisana w protokole. Do czasu wyceny zatrzymujemy kaucję, najdłużej 14 dni.',
      'Normalne zużycie, na przykład starte szczotki silnika albo tępe wiertło, nie jest uszkodzeniem i nic nie kosztuje.',
      'Kradzież: klient zgłasza ją na policję i w ciągu 24 godzin przekazuje nam potwierdzenie zgłoszenia. Bez potwierdzenia naliczamy dalszy wynajem.',
      'Zalanie silnika wodą i praca agregatu bez oleju to zawsze uszkodzenie z winy klienta.',
    ],
  },
  {
    id: 'wydanie',
    title: 'Instrukcja dla lady: wydanie i zwrot',
    version: 'wersja 4, maj 2026',
    readers: STAFF,
    paragraphs: [
      'Przed wydaniem uruchom sprzęt przy kliencie na co najmniej minutę i wpisz do protokołu stan licznika godzin, jeżeli sprzęt go ma.',
      'Zrób cztery zdjęcia sprzętu, po jednym z każdej strony, i dołącz je do protokołu. Przy zwrocie zrób takie same.',
      'Umowę na podnośnik nożycowy podpisz tylko z osobą, która okaże ważne zaświadczenie kwalifikacyjne UDT. Numer zaświadczenia wpisz do umowy. Bez zaświadczenia nie ma wynajmu, nawet dla stałego klienta. Podnośnik zawozi kierowca.',
      'Do młota wyburzeniowego i szlifierki dodaj ochronniki słuchu i okulary. Są bezpłatne, ale trzeba je zwrócić.',
      'Agregat wydajemy z pełnym bakiem i z pełnym bakiem przyjmujemy. Brakujące paliwo rozliczamy po 9 zł za litr.',
      'Jeżeli przy zwrocie widzisz uszkodzenie, nie oceniaj winy przy kliencie. Zrób zdjęcia, wpisz opis do protokołu i zawołaj kierownika.',
      'Rabat do 5% możesz dać bez pytania. O większy zapytaj kierownika.',
    ],
  },
  {
    id: 'faktury',
    title: 'Płatności i faktury',
    version: 'obowiązuje od 1 marca 2026',
    readers: EVERYONE,
    paragraphs: [
      'Przyjmujemy gotówkę, kartę i BLIK. Wynajem opłaca się z góry za cały umówiony czas.',
      'Fakturę wystawiamy w dniu zwrotu sprzętu. NIP trzeba podać przed wystawieniem paragonu.',
      'Przelewem z odroczonym terminem płaci tylko firma, która ma podpisaną umowę ramową. Termin to 14 dni od wystawienia faktury.',
      'Umowę ramową może podpisać firma, która wynajęła u nas sprzęt co najmniej trzy razy i zapłaciła w terminie.',
    ],
  },
  {
    id: 'agregat',
    title: 'Karta sprzętu: agregat prądotwórczy 5 kW',
    version: 'wersja 2, luty 2026',
    readers: EVERYONE,
    paragraphs: [
      'Moc ciągła 5 kW, moc chwilowa 5,5 kW. Dwa gniazda 230 V, bez gniazda 400 V.',
      'Paliwo: benzyna 95. Zbiornik 25 litrów wystarcza na około 9 godzin przy połowie obciążenia.',
      'Agregat pracuje wyłącznie na zewnątrz, co najmniej 3 metry od okien i drzwi. Spaliny zawierają tlenek węgla.',
      'Olej sprawdza się przed każdym uruchomieniem, na zimnym silniku. Olej uzupełnia klient, butelka jest w zestawie.',
      'Nie tankuje się przy pracującym ani gorącym silniku. Po wyłączeniu trzeba odczekać 15 minut.',
    ],
  },
  {
    id: 'osuszacz',
    title: 'Karta sprzętu: osuszacz powietrza',
    version: 'wersja 1, styczeń 2026',
    readers: EVERYONE,
    paragraphs: [
      'Jeden osuszacz wystarcza na pomieszczenie do 80 m². Przy większej powierzchni potrzebne są dwa.',
      'Zbiornik na wodę ma 6 litrów i przy pełnym wyłącza urządzenie. Do pracy ciągłej podłącz wąż do odpływu, wąż 5 m jest w zestawie.',
      'Okna i drzwi muszą być zamknięte. Osuszacz działa w temperaturze od 5 do 32 °C.',
      'Po przewożeniu na boku osuszacz musi postać pionowo 4 godziny, zanim się go włączy.',
    ],
  },
  {
    id: 'rabaty',
    title: 'Rabaty i należności, tylko dla kierownika',
    version: 'obowiązuje od 1 kwietnia 2026',
    readers: MANAGER_ONLY,
    paragraphs: [
      'Pracownik lady może dać rabat do 5%, a kierownik do 15%. Powyżej 15% decyduje właściciel.',
      'Firmie z umową ramową przysługuje stały rabat 10%. Nie łączy się go z innymi rabatami.',
      'Po 7 dniach od terminu płatności wysyłamy przypomnienie, po 21 dniach wezwanie do zapłaty, a po 30 dniach wstrzymujemy wynajem dla tej firmy.',
      'Z kaucji można zrezygnować tylko wobec firmy z umową ramową i tylko przy sprzęcie z kaucją do 800 zł.',
    ],
  },
];

export const documentsFor = (role) => DOCUMENTS.filter((entry) => entry.readers.includes(role));
