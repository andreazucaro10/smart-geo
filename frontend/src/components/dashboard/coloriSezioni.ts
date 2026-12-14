// Un colore per sezione, usato in Pratiche ferme e Incassi in arrivo
export const COLORI_SEZIONE: Record<string, { punto: string; testa: string; bordo: string }> = {
  'Pratiche comunali e catastali': { punto: 'bg-ink-900 dark:bg-gray-200', testa: 'bg-ink-100 dark:bg-gray-700', bordo: 'border-l-ink-900 dark:border-l-gray-300' },
  'Pratiche varie': { punto: 'bg-sky-600', testa: 'bg-sky-50 dark:bg-sky-950/40', bordo: 'border-l-sky-600' },
  'Attestati di prestazione energetica': { punto: 'bg-emerald-600', testa: 'bg-emerald-50 dark:bg-emerald-950/40', bordo: 'border-l-emerald-600' },
};
