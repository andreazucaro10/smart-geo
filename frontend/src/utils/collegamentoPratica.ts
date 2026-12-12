import { supabase } from '../services/supabase';
import { calcolaCompenso, impostaPianoDisponibile, pianoDi, pianoDisponibile, type RataPiano } from './compensoPratica';

export type TabellaPratica = 'comune_catasto' | 'ape' | 'varie';
export interface PraticaCollegabile { tabella: TabellaPratica; id: number; sezione: string; cliente: string; immobile: string; onorario: number | null; spese: number | null; pagato: number; totale: number; rate: number; piano: RataPiano[] }

export const SEZIONI: Record<TabellaPratica, string> = { comune_catasto: 'Comunale/Catastale', ape: 'APE', varie: 'Varia' };

const verso = (tabella: TabellaPratica, r: any): PraticaCollegabile => ({
  tabella, id: r.id, sezione: SEZIONI[tabella], cliente: r.proprieta || r.committente || '-',
  immobile: [r.indirizzo, r.citta].filter(Boolean).join(', '),
  onorario: r.onorario, spese: r.spese_anticipate, pagato: Number(r.acconto_importo) || 0, rate: pianoDi(r.rate, r.piano_rate).length, piano: pianoDi(r.rate, r.piano_rate),
  totale: calcolaCompenso(r.onorario, r.spese_anticipate, new Date(r.created_at).getFullYear(), r.rate, r.piano_rate).fatturato,
});
const CAMPI_BASE = 'id, created_at, committente, proprieta, proprieta2, indirizzo, citta, onorario, spese_anticipate, acconto_importo';
const CAMPI = (t: TabellaPratica) => (t === 'ape' ? CAMPI_BASE : `${CAMPI_BASE}, rate${pianoDisponibile() ? ', piano_rate' : ''}`);

// La colonna piano_rate esiste solo dopo l'aggiornamento del database: si controlla una volta
let controllo: Promise<boolean> | null = null;
export const controllaColonnaPiano = () => (controllo ??= Promise.resolve(supabase.from('varie').select('piano_rate').limit(1)).then(({ error }) => { impostaPianoDisponibile(!error); return !error; }));

export const cercaPratiche = async (testo: string): Promise<PraticaCollegabile[]> => {
  const t = testo.trim().replace(/[%,()]/g, '');
  if (t.length < 2) return [];
  const filtro = ['proprieta', 'proprieta2', 'committente', 'indirizzo'].map((c) => `${c}.ilike.%${t}%`).join(',');
  const parti = await Promise.all((Object.keys(SEZIONI) as TabellaPratica[]).map(async (tab) => {
    const { data } = await supabase.from(tab).select(CAMPI(tab)).or(filtro).eq('omaggio', false).order('created_at', { ascending: false }).limit(6);
    return (data || []).map((r) => verso(tab, r));
  }));
  return parti.flat();
};

export const caricaPratica = async (tabella: TabellaPratica, id: number) => {
  const { data } = await supabase.from(tabella).select(CAMPI(tabella)).eq('id', id).maybeSingle();
  return data ? verso(tabella, data) : null;
};

// Ricalcola acconto/saldo della pratica dalla somma delle fatture collegate e incassate
export const aggiornaPagamentoPratica = async (tabella: TabellaPratica, id: number) => {
  const [{ data: fatture }, { data: p }] = await Promise.all([
    supabase.from('fatture').select('onorario, spese, fatturato, incassata').eq('pratica_tabella', tabella).eq('pratica_id', id),
    supabase.from(tabella).select(tabella === 'ape' ? 'created_at, onorario, spese_anticipate' : `created_at, onorario, spese_anticipate, rate${pianoDisponibile() ? ', piano_rate' : ''}`).eq('id', id).maybeSingle(),
  ]);
  if (!p) return null;
  const pr = p as { created_at: string; onorario: number | null; spese_anticipate: number | null; rate?: number | null; piano_rate?: RataPiano[] | null };
  const incassate = (fatture || []).filter((f) => f.incassata !== false);
  const pagato = Math.round(incassate.reduce((t, f) => t + (Number(f.fatturato) || 0), 0) * 100) / 100;
  const dati: Record<string, unknown> = {};
  if (pr.onorario == null && fatture?.length) {
    dati.onorario = fatture.reduce((t, f) => t + (Number(f.onorario) || 0), 0);
    dati.spese_anticipate = fatture.reduce((t, f) => t + (Number(f.spese) || 0), 0) || null;
  }
  const rate = pr.onorario == null ? 1 : pianoDi(pr.rate, pr.piano_rate).length;
  const totale = calcolaCompenso(dati.onorario ?? pr.onorario, dati.spese_anticipate ?? pr.spese_anticipate, new Date(pr.created_at).getFullYear(), rate, pr.onorario == null ? null : pr.piano_rate).fatturato;
  const saldata = pagato > 0 && (pagato >= totale - 0.01 || (rate > 1 && incassate.length >= rate));
  dati.acconto_importo = pagato || null;
  if (tabella === 'ape') dati.pagamento = saldata;
  else Object.assign(dati, { acconto: pagato > 0, saldo: saldata });
  const { error } = await supabase.from(tabella).update(dati).eq('id', id);
  if (error) throw error;
  return { pagato, totale, saldata };
};
