import { supabase } from '../services/supabase';
import { aliquotaTasse } from './aliquotaTasse';

export interface VocePreventivo {
  descrizione: string;
  dettagli: string;
  onorario: number;
}

export type CategoriaSpesaInterna = 'comune' | 'catasto' | 'regione' | 'varie';

export interface SpesaInterna {
  categoria: CategoriaSpesaInterna;
  descrizione: string;
  importo: number;
}

export type StatoPreventivo = 'bozza' | 'inviato' | 'accettato' | 'rifiutato';

export interface Preventivo {
  id?: number;
  numero: string;
  data: string;
  cliente: string;
  saluto: string;
  indirizzo_cliente: string;
  codice_fiscale_cliente: string;
  email_cliente: string;
  oggetto: string;
  indirizzo_immobile: string;
  citta_immobile: string;
  voci: VocePreventivo[];
  spese_interne: SpesaInterna[];
  bollo: number;
  note: string;
  stato: StatoPreventivo;
}

export const STATI_PREVENTIVO: { id: StatoPreventivo; label: string; classe: string }[] = [
  { id: 'bozza', label: 'Bozza', classe: 'bg-ink-100 text-ink-700' },
  { id: 'inviato', label: 'Inviato', classe: 'bg-blue-100 text-blue-800' },
  { id: 'accettato', label: 'Accettato', classe: 'bg-emerald-100 text-emerald-800' },
  { id: 'rifiutato', label: 'Rifiutato', classe: 'bg-red-100 text-red-700' },
];

export const CATEGORIE_SPESE: { id: CategoriaSpesaInterna; label: string }[] = [
  { id: 'comune', label: 'Comune' },
  { id: 'catasto', label: 'Catasto' },
  { id: 'regione', label: 'Regione' },
  { id: 'varie', label: 'Varie' },
];

export const NOTE_PREDEFINITE = [
  'suddetto preventivo di spesa ha una validità temporanea pari a trenta giorni;',
  'sono previsti un acconto pari al 50 % ed un saldo a conclusione delle prestazioni;',
  'dal presente preventivo di spesa sono da intendersi esclusi:',
  '- sanzione amministrativa minima pari a 516,00 € per opere riconducibili ad abusi (soggetta ad eventuale conguaglio a seguito di istruttoria);',
  '- possibili richieste aggiuntive da parte degli enti preposti che non siano imputabili alla parte;',
  '- particolari prestazioni professionali non elencate.',
].join('\n');

const n = (v: unknown) => Number(v) || 0;
const arrotonda = (v: number) => Math.round(v * 100) / 100;

// Tasse = (onorario + bollo) × 78% × aliquota dell'anno; spese al cliente arrotondate all'euro superiore
export const calcolaTotali = (p: Pick<Preventivo, 'voci' | 'spese_interne' | 'bollo' | 'data'>) => {
  const onorario = arrotonda(p.voci.reduce((t, v) => t + n(v.onorario), 0));
  const bollo = n(p.bollo);
  const cassa = arrotonda(onorario * 0.05);
  const anno = Number((p.data || '').slice(0, 4)) || new Date().getFullYear();
  const tasse = arrotonda((onorario + bollo) * 0.78 * aliquotaTasse(anno));
  const perCategoria = Object.fromEntries(CATEGORIE_SPESE.map((c) => [c.id, arrotonda((p.spese_interne || []).filter((s) => s.categoria === c.id).reduce((t, s) => t + n(s.importo), 0))])) as Record<CategoriaSpesaInterna, number>;
  const speseEsatte = arrotonda(Object.values(perCategoria).reduce((t, v) => t + v, 0) + tasse);
  const spese = Math.ceil(speseEsatte - 0.0001);
  return { onorario, cassa, bollo, tasse, perCategoria, speseEsatte, spese, totale: arrotonda(onorario + cassa + spese + bollo) };
};

export const prossimoNumero = async (userId: string, anno: number) => {
  const { data } = await supabase.from('preventivi').select('numero').eq('user_id', userId).like('numero', `%/${anno}`);
  const max = (data || []).reduce((m, r) => Math.max(m, parseInt(r.numero, 10) || 0), 0);
  return `${max + 1}/${anno}`;
};

export const preventivoVuoto = (numero: string): Preventivo => ({
  numero,
  data: new Date().toISOString().split('T')[0],
  cliente: '',
  saluto: '',
  indirizzo_cliente: '',
  codice_fiscale_cliente: '',
  email_cliente: '',
  oggetto: '',
  indirizzo_immobile: '',
  citta_immobile: '',
  voci: [],
  spese_interne: [],
  bollo: 4,
  note: NOTE_PREDEFINITE,
  stato: 'bozza',
});
