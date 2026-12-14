// Colori delle sezioni in Pratiche ferme e Incassi in arrivo: tutte nello stesso grigio
const GRIGIO = { punto: 'bg-ink-900 dark:bg-gray-200', testa: 'bg-ink-100 dark:bg-gray-700', bordo: 'border-l-ink-900 dark:border-l-gray-300' };
export const COLORI_SEZIONE: Record<string, typeof GRIGIO> = {
  'Pratiche comunali e catastali': GRIGIO,
  'Pratiche varie': GRIGIO,
  'Attestati di prestazione energetica': GRIGIO,
};
