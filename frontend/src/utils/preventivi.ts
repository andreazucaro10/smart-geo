import { supabase } from '../services/supabase';

export interface VocePreventivo {
  descrizione: string;
  onorario: number;
}

export interface SpesaInterna {
  descrizione: string;
  comune: number;
  catasto: number;
  regione: number;
  varie: number;
  tasse: number;
}

export type StatoPreventivo = 'bozza' | 'inviato' | 'accettato' | 'rifiutato';

export interface Preventivo {
  id?: number;
  numero: string;
  data: string;
  cliente: string;
  indirizzo_cliente: string;
  email_cliente: string;
  oggetto: string;
  indirizzo_immobile: string;
  citta_immobile: string;
  voci: VocePreventivo[];
  spese_interne: SpesaInterna[];
  note: string;
  stato: StatoPreventivo;
}

export const STATI_PREVENTIVO: { id: StatoPreventivo; label: string; classe: string }[] = [
  { id: 'bozza', label: 'Bozza', classe: 'bg-ink-100 text-ink-700' },
  { id: 'inviato', label: 'Inviato', classe: 'bg-blue-100 text-blue-800' },
  { id: 'accettato', label: 'Accettato', classe: 'bg-emerald-100 text-emerald-800' },
  { id: 'rifiutato', label: 'Rifiutato', classe: 'bg-red-100 text-red-700' },
];

export const COLONNE_SPESE = ['comune', 'catasto', 'regione', 'varie', 'tasse'] as const;

export const rigaSpesaVuota = (): SpesaInterna => ({ descrizione: '', comune: 0, catasto: 0, regione: 0, varie: 0, tasse: 0 });

const n = (v: unknown) => Number(v) || 0;
const arrotonda = (v: number) => Math.round(v * 100) / 100;

export const totaleRigaSpesa = (r: SpesaInterna) => COLONNE_SPESE.reduce((t, c) => t + n(r[c]), 0);

// Stesse regole di Contabilità: Cassa 5% dell'onorario, bollo 2 € oltre 77,47 €
export const calcolaTotali = (p: Pick<Preventivo, 'voci' | 'spese_interne'>) => {
  const onorario = arrotonda(p.voci.reduce((t, v) => t + n(v.onorario), 0));
  const spese = arrotonda(p.spese_interne.reduce((t, r) => t + totaleRigaSpesa(r), 0));
  const cassa = arrotonda(onorario * 0.05);
  const bollo = onorario + spese + cassa > 77.47 ? 2 : 0;
  const perColonna = Object.fromEntries(COLONNE_SPESE.map((c) => [c, arrotonda(p.spese_interne.reduce((t, r) => t + n(r[c]), 0))])) as Record<typeof COLONNE_SPESE[number], number>;
  return { onorario, spese, cassa, bollo, totale: arrotonda(onorario + cassa + spese + bollo), perColonna };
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
  indirizzo_cliente: '',
  email_cliente: '',
  oggetto: '',
  indirizzo_immobile: '',
  citta_immobile: '',
  voci: [],
  spese_interne: [],
  note: '',
  stato: 'bozza',
});
