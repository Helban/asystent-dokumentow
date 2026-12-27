const TRY_SAMPLES = 'Gotowe pytania poniżej działają dalej.';

export default {
  // For lists: "3 i 4".
  locale: 'pl',
  ask: 'Zapytaj',
  asking: 'Szukam…',
  searching: 'Szukam odpowiedzi w dokumentach.',
  marked: 'Na żółto to, co pochodzi z dokumentów.',
  noSource: 'Ta odpowiedź nie pochodzi z dokumentów.',
  source: 'Źródło',
  sources: 'Źródła',
  paragraph: 'punkt',
  paragraphs: 'punkty',
  notFound: 'Nie znalazłem tego w dokumentach, więc nie będę zgadywać.',
  nearest: 'Najbliżej tematu:',
  restNotFound: 'Reszty nie znalazłem w dokumentach. Możesz wysłać kierownikowi takie pytanie:',
  forManager: 'Możesz wysłać kierownikowi takie pytanie:',
  library: 'Dokumenty wypożyczalni',
  allDocuments: 'Wszystkie dokumenty',
  backToAnswer: 'Wróć do odpowiedzi',
  openBeside: '(otwarty obok)',
  // On its shelf every card would begin with the same words.
  cardPrefix: 'Karta sprzętu: ',
  // What a number is kept on one line with.
  units: ['zł', 'm²', 'm³', 'km', 'cm', 'mm', 'kg', 'kW', 'm', 'l', '°C'],
  /** What to tell the visitor about each code the server may answer with. */
  errors: {
    emptyQuestion: 'Wpisz najpierw pytanie.',
    questionTooLong: 'To pytanie jest za długie. Zmieść je w 400 znakach.',
    tooFast: 'Za dużo pytań w jednej minucie. Odczekaj chwilę i zapytaj ponownie.',
    dayUsedUp: `Na dziś wyczerpał się limit własnych pytań w tym demie. ${TRY_SAMPLES}`,
    notVerified: `Nie udało się sprawdzić, czy pytanie zadaje człowiek. Odśwież stronę i spróbuj ponownie. ${TRY_SAMPLES}`,
    offline: 'Brak połączenia. Sprawdź internet i zapytaj ponownie.',
    unavailable: `Asystent teraz nie odpowiada. Spróbuj za kilka minut. ${TRY_SAMPLES}`,
  },
};
