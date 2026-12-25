export const TEXTS = {
  ask: 'Zapytaj',
  asking: 'Szukam…',
  searching: 'Szukam odpowiedzi w dokumentach.',
  source: 'Źródło',
  sources: 'Źródła',
  paragraph: (number) => `punkt ${number}`,
  notFound: 'Tego nie ma w dokumentach, więc asystent nie zgaduje.',
  forManager: 'Pytanie do przekazania kierownikowi:',
  library: 'Dokumenty wypożyczalni',
  allDocuments: 'Wszystkie dokumenty',
  backToAnswer: 'Wróć do odpowiedzi',
};

const TRY_SAMPLES = 'Gotowe pytania poniżej działają dalej.';

/** What to tell the visitor about each code the server may answer with. */
export const ERRORS = {
  emptyQuestion: 'Wpisz najpierw pytanie.',
  questionTooLong: 'To pytanie jest za długie. Zmieść je w 400 znakach.',
  tooFast: 'Za dużo pytań w jednej minucie. Odczekaj chwilę i zapytaj ponownie.',
  dayUsedUp: `Na dziś wyczerpał się limit własnych pytań w tym demie. ${TRY_SAMPLES}`,
  notVerified: `Nie udało się sprawdzić, że pytanie zadaje człowiek. Odśwież stronę i spróbuj ponownie. ${TRY_SAMPLES}`,
  offline: 'Brak połączenia. Sprawdź internet i zapytaj ponownie.',
  unavailable: `Asystent teraz nie odpowiada. Spróbuj za kilka minut. ${TRY_SAMPLES}`,
};
