import { supabase } from '../services/supabase';
import { cfg } from '../services/impostazioni';
import { aliquotaTasse } from './aliquotaTasse';

export interface VocePreventivo {
  descrizione: string;
  dettagli: string;
  onorario: number;
}

export type CategoriaSpesaInterna = 'comune' | 'catasto' | 'varie';

export interface SpesaInterna {
  categoria: CategoriaSpesaInterna;
  descrizione: string;
  importo: number;
}

export type StatoPreventivo = 'bozza' | 'inviato' | 'accettato' | 'rifiutato' | 'non_necessario';

export interface Preventivo {
  id?: number;
  created_at?: string;
  numero: string;
  data: string;
  cliente: string;
  saluto: string;
  indirizzo_cliente: string;
  codice_fiscale_cliente: string;
  cap_cliente?: string;
  citta_cliente?: string;
  provincia_cliente?: string;
  paese_cliente?: string;
  email_cliente: string;
  oggetto: string;
  indirizzo_immobile: string;
  citta_immobile: string;
  voci: VocePreventivo[];
  spese_interne: SpesaInterna[];
  bollo: number;
  sconto?: number;
  note: string;
  stato: StatoPreventivo;
  dossier?: Dossier | null;
}

// Preventivo completo: copertina, relazione tecnica preliminare, elaborati grafici in PDF, poi il preventivo
export interface Allegato { nome: string; percorso: string }
export interface Paragrafo { titolo: string; testo: string }
export interface Dossier { attivo: boolean; copertina?: number; titolo: string; paragrafi: Paragrafo[]; allegati: Allegato[] }
export const dossierVuoto = (): Dossier => ({ attivo: true, titolo: '', paragrafi: [{ titolo: 'Stato di fatto', testo: '' }, { titolo: 'Difformità riscontrate e soluzioni', testo: '' }, { titolo: 'Iter da seguire', testo: '' }], allegati: [] });

export const STATI_PREVENTIVO: { id: StatoPreventivo; label: string; classe: string }[] = [
  { id: 'bozza', label: 'Bozza', classe: 'bg-ink-100 text-ink-700' },
  { id: 'inviato', label: 'Inviato', classe: 'bg-[#e0f2fe] text-[#075985] dark:bg-[#0c4a6e]/50 dark:text-[#bae6fd]' },
  { id: 'accettato', label: 'Accettato', classe: 'bg-emerald-100 text-emerald-800' },
  { id: 'rifiutato', label: 'Rifiutato', classe: 'bg-red-100 text-red-700' },
  { id: 'non_necessario', label: 'Non necessario', classe: 'bg-ink-200 text-ink-600' },
];

export const CATEGORIE_SPESE: { id: CategoriaSpesaInterna; label: string }[] = [
  { id: 'comune', label: 'Comune' },
  { id: 'catasto', label: 'Catasto' },
  { id: 'varie', label: 'Varie' },
];

export const notePredefinite = () => cfg().preventivi.note;

// Segnaposto in spese_interne: il preventivo non conteggia le tasse
const SENZA_TASSE = 'senza_tasse';
export const tasseEscluse = (righe: SpesaInterna[] = []) => righe.some((s) => (s.categoria as string) === SENZA_TASSE);
export const impostaTasse = (righe: SpesaInterna[], escludi: boolean): SpesaInterna[] =>
  escludi ? [...righe.filter((s) => (s.categoria as string) !== SENZA_TASSE), { categoria: SENZA_TASSE as CategoriaSpesaInterna, descrizione: '', importo: 0 }] : righe.filter((s) => (s.categoria as string) !== SENZA_TASSE);

// Segnaposto in spese_interne: nel PDF compare l'onorario di ogni singola prestazione
const CON_PARZIALI = 'mostra_parziali';
export const parzialiVisibili = (righe: SpesaInterna[] = []) => righe.some((s) => (s.categoria as string) === CON_PARZIALI);
export const impostaParziali = (righe: SpesaInterna[], mostra: boolean): SpesaInterna[] =>
  mostra ? [...righe.filter((s) => (s.categoria as string) !== CON_PARZIALI), { categoria: CON_PARZIALI as CategoriaSpesaInterna, descrizione: '', importo: 0 }] : righe.filter((s) => (s.categoria as string) !== CON_PARZIALI);

// Numerazione revisioni: 5/2026 -> 5.1/2026, 5.2/2026...
const parti = (numero: string) => { const [n, anno] = numero.split('/'); return { base: n.split('.')[0], anno }; };
export const numeroBase = (numero: string) => { const { base, anno } = parti(numero); return `${base}/${anno}`; };
export const revisione = (numero: string) => Number(numero.split('/')[0].split('.')[1]) || 0;
export const prossimaRevisione = async (numero: string) => {
  const { base, anno } = parti(numero);
  const { data } = await supabase.from('preventivi').select('numero').like('numero', `${base}.%/${anno}`);
  const max = (data || []).filter((r) => parti(r.numero).base === base).reduce((m, r) => Math.max(m, revisione(r.numero)), 0);
  return `${base}.${max + 1}/${anno}`;
};

const n = (v: unknown) => Number(v) || 0;
const arrotonda = (v: number) => Math.round(v * 100) / 100;

// Tasse = (onorario + bollo) × coefficiente × aliquota dell'anno; spese al cliente arrotondate all'euro superiore
export const calcolaTotali = (p: Pick<Preventivo, 'voci' | 'spese_interne' | 'bollo'> & { sconto?: number }) => {
  const { cassa: pCassa, coefficiente } = cfg().fisco;
  const quotaCassa = pCassa / 100;
  const onorarioLordo = arrotonda(p.voci.reduce((t, v) => t + n(v.onorario), 0));
  const scontoImporto = arrotonda(Math.min(onorarioLordo, Math.max(0, n(p.sconto))));
  const onorario = arrotonda(onorarioLordo - scontoImporto);
  const bollo = n(p.bollo);
  const cassa = arrotonda(onorario * quotaCassa);
  const tasse = tasseEscluse(p.spese_interne) ? 0 : arrotonda((onorario + bollo) * (coefficiente / 100) * aliquotaTasse(new Date().getFullYear()));
  const perCategoria = Object.fromEntries(CATEGORIE_SPESE.map((c) => [c.id, arrotonda((p.spese_interne || []).filter((s) => s.categoria === c.id).reduce((t, s) => t + n(s.importo), 0))])) as Record<CategoriaSpesaInterna, number>;
  const speseEsatte = arrotonda(Object.values(perCategoria).reduce((t, v) => t + v, 0) + tasse);
  const spese = Math.ceil(speseEsatte - 0.0001);
  const cassaLorda = arrotonda(onorarioLordo * quotaCassa);
  return { onorarioLordo, scontoImporto, cassaLorda, scontoCassa: arrotonda(cassaLorda - arrotonda(onorario * quotaCassa)), onorario, cassa, bollo, tasse, perCategoria, speseEsatte, spese, totale: arrotonda(onorario + cassa + spese + bollo) };
};

export const prossimoNumero = async (userId: string, anno: number) => {
  const { data } = await supabase.from('preventivi').select('numero').eq('user_id', userId).like('numero', `%/${anno}`);
  const max = (data || []).reduce((m, r) => Math.max(m, parseInt(r.numero, 10) || 0), 0);
  return `${max + 1}/${anno}`;
};

const RIGHE_SPESE_DEFAULT = [['comune', 6], ['catasto', 4], ['varie', 6]] as const;

// Sottovoci delle note marcate con "- "; le note vecchie senza marcatori: sottovoci dopo una riga con ":"
export const normalizzaPreventivo = (p: Preventivo): Preventivo => {
  const spese = [...(p.spese_interne || [])];
  RIGHE_SPESE_DEFAULT.forEach(([categoria, n]) => {
    for (let i = spese.filter((s) => s.categoria === categoria).length; i < n; i++) spese.push({ categoria, descrizione: '', importo: 0 });
  });
  const righe = (p.note || notePredefinite()).split('\n');
  let dopoDuePunti = false;
  const note = righe.some((r) => /^\s*-/.test(r)) ? righe.join('\n') : righe.map((r) => {
    const sotto = dopoDuePunti;
    if (r.trim().endsWith(':')) dopoDuePunti = true;
    return sotto && r.trim() ? `- ${r.trim()}` : r;
  }).join('\n');
  return { ...p, spese_interne: spese, note };
};

const SPESE_PREDEFINITE: [CategoriaSpesaInterna, string, number][] = [
  ['comune', 'accesso agli atti', 12.89],
  ['comune', 'accesso agli atti', 12.89],
  ['comune', 'accesso agli atti', 12.89],
  ['comune', 'diritti di segreteria CILA', 57.92],
  ['catasto', 'unità immobiliare', 70],
  ['catasto', 'unità immobiliare', 70],
  ['varie', 'diritti APE', 15],
  ['varie', 'benzina', 10],
  ['varie', 'stampa', 10],
];

export const preventivoVuoto = (numero: string): Preventivo => normalizzaPreventivo({
  numero,
  data: new Date().toISOString().split('T')[0],
  cliente: '',
  saluto: '',
  indirizzo_cliente: '',
  codice_fiscale_cliente: '',
  cap_cliente: '',
  citta_cliente: '',
  provincia_cliente: '',
  paese_cliente: 'ITALIA',
  email_cliente: '',
  oggetto: '',
  indirizzo_immobile: '',
  citta_immobile: '',
  voci: [],
  spese_interne: SPESE_PREDEFINITE.map(([categoria, descrizione, importo]) => ({ categoria, descrizione, importo })),
  bollo: cfg().preventivi.bollo,
  sconto: 0,
  note: notePredefinite(),
  stato: 'bozza',
});
