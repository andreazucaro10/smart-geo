import { supabase } from '../services/supabase';
import { calcolaCompenso, colonne, impostaPianoDisponibile, pianoDi, pianoDisponibile, type RataPiano } from './compensoPratica';

export type TabellaPratica = 'comune_catasto' | 'ape' | 'varie';
export interface PraticaCollegabile { tabella: TabellaPratica; id: number; sezione: string; cliente: string; immobile: string; onorario: number | null; spese: number | null; sanzione: number; pagato: number; totale: number; rate: number; piano: RataPiano[]; importiRate: number[]; personalizzato: boolean }

export const SEZIONI: Record<TabellaPratica, string> = { comune_catasto: 'Comunale/Catastale', ape: 'APE', varie: 'Varia' };

const verso = (tabella: TabellaPratica, r: any): PraticaCollegabile => {
  const c = calcolaCompenso(r.onorario, r.spese_anticipate, new Date(r.created_at).getFullYear(), r.rate, r.piano_rate, r.sanzione);
  return {
    tabella, id: r.id, sezione: SEZIONI[tabella], cliente: r.proprieta || r.committente || '-',
    immobile: [r.indirizzo, r.citta].filter(Boolean).join(', '),
    onorario: r.onorario, spese: r.spese_anticipate, sanzione: Number(r.sanzione) || 0, pagato: Number(r.acconto_importo) || 0, rate: pianoDi(r.rate, r.piano_rate).length, piano: pianoDi(r.rate, r.piano_rate),
    totale: c.fatturato, importiRate: c.rate.map((x) => x.fatturato), personalizzato: c.personalizzato,
  };
};
const CAMPI_BASE = 'id, created_at, committente, proprieta, proprieta2, indirizzo, citta, onorario, spese_anticipate, acconto_importo';
const STATO_PAGAMENTO = (t: TabellaPratica) => (t === 'ape' ? ', pagamento' : ', acconto, saldo');
const EXTRA = (t: TabellaPratica) => (t === 'ape' ? (colonne.apeRate ? ', rate, piano_rate' : '') : `, rate${pianoDisponibile() ? ', piano_rate' : ''}${t === 'comune_catasto' && colonne.sanzione ? ', sanzione' : ''}`);
const CAMPI = (t: TabellaPratica) => CAMPI_BASE + STATO_PAGAMENTO(t) + EXTRA(t);
// Ancora da fatturare: non segnata come saldata e con un importo residuo (o senza importi inseriti)
const daFatturare = (r: { saldo?: boolean; pagamento?: boolean }, p: PraticaCollegabile) => !r.saldo && !r.pagamento && (!p.totale || p.pagato < p.totale - 0.01);

// Le colonne nuove esistono solo dopo l'aggiornamento del database: si controlla una volta
let controllo: Promise<boolean> | null = null;
const esiste = async (t: string, c: string) => !(await supabase.from(t).select(c).limit(1)).error;
export const controllaColonnaPiano = () => (controllo ??= (async () => {
  const [piano, apeRate, sanzione, rataFattura, fattSanzione] = await Promise.all([esiste('varie', 'piano_rate'), esiste('ape', 'piano_rate'), esiste('comune_catasto', 'sanzione'), esiste('fatture', 'pratica_rata'), esiste('fatture', 'sanzione')]);
  impostaPianoDisponibile(piano);
  Object.assign(colonne, { apeRate, sanzione, rataFattura, fattSanzione });
  return piano;
})());

export const campiExtra = EXTRA;

export const cercaPratiche = async (testo: string): Promise<PraticaCollegabile[]> => {
  const t = testo.trim().replace(/[%,()]/g, '');
  if (t.length < 2) return [];
  await controllaColonnaPiano();
  const filtro = ['proprieta', 'proprieta2', 'committente', 'indirizzo'].map((c) => `${c}.ilike.%${t}%`).join(',');
  const parti = await Promise.all((Object.keys(SEZIONI) as TabellaPratica[]).map(async (tab) => {
    const { data } = await supabase.from(tab).select(CAMPI(tab)).or(filtro).eq('omaggio', false).order('created_at', { ascending: false }).limit(30);
    return (data || []).map((r) => ({ r, p: verso(tab, r) })).filter(({ r, p }) => daFatturare(r as { saldo?: boolean; pagamento?: boolean }, p)).slice(0, 6).map(({ p }) => p);
  }));
  return parti.flat();
};

export const caricaPratica = async (tabella: TabellaPratica, id: number) => {
  await controllaColonnaPiano();
  const { data } = await supabase.from(tabella).select(CAMPI(tabella)).eq('id', id).maybeSingle();
  return data ? verso(tabella, data) : null;
};

// Quanto risulta incassato senza fattura (es. pagato col flag): va conservato quando si ricalcola dalle fatture
export const incassatoSenzaFattura = async (tabella: TabellaPratica, id: number) => {
  const [{ data: fatture }, { data: p }] = await Promise.all([
    supabase.from('fatture').select('fatturato, incassata').eq('pratica_tabella', tabella).eq('pratica_id', id),
    supabase.from(tabella).select('acconto_importo').eq('id', id).maybeSingle(),
  ]);
  const somma = (fatture || []).filter((f) => f.incassata !== false).reduce((t, f) => t + (Number(f.fatturato) || 0), 0);
  return Math.max(0, Math.round(((Number((p as { acconto_importo?: number } | null)?.acconto_importo) || 0) - somma) * 100) / 100);
};

// Ricalcola acconto/saldo della pratica dalla somma delle fatture collegate e incassate
export const aggiornaPagamentoPratica = async (tabella: TabellaPratica, id: number, senzaFattura = 0) => {
  await controllaColonnaPiano();
  const [{ data: fatture }, { data: p }] = await Promise.all([
    supabase.from('fatture').select(colonne.fattSanzione ? 'onorario, spese, sanzione, fatturato, incassata' : 'onorario, spese, fatturato, incassata').eq('pratica_tabella', tabella).eq('pratica_id', id),
    supabase.from(tabella).select(`created_at, onorario, spese_anticipate${EXTRA(tabella)}`).eq('id', id).maybeSingle(),
  ]);
  if (!p) return null;
  const pr = p as { created_at: string; onorario: number | null; spese_anticipate: number | null; rate?: number | null; piano_rate?: RataPiano[] | null; sanzione?: number | null };
  const incassate = (fatture || []).filter((f) => f.incassata !== false);
  const pagato = Math.round((incassate.reduce((t, f) => t + (Number(f.fatturato) || 0), 0) + senzaFattura) * 100) / 100;
  const dati: Record<string, unknown> = {};
  if (pr.onorario == null && fatture?.length) {
    dati.onorario = fatture.reduce((t, f) => t + (Number(f.onorario) || 0), 0);
    dati.spese_anticipate = fatture.reduce((t, f) => t + (Number(f.spese) || 0), 0) || null;
  }
  const rate = pr.onorario == null ? 1 : pianoDi(pr.rate, pr.piano_rate).length;
  const totale = calcolaCompenso(dati.onorario ?? pr.onorario, dati.spese_anticipate ?? pr.spese_anticipate, new Date(pr.created_at).getFullYear(), rate, pr.onorario == null ? null : pr.piano_rate, pr.sanzione).fatturato;
  const saldata = pagato > 0 && (pagato >= totale - 0.01 || (rate > 1 && incassate.length >= rate));
  dati.acconto_importo = pagato || null;
  if (tabella === 'ape') dati.pagamento = saldata;
  else Object.assign(dati, { acconto: pagato > 0, saldo: saldata });
  const { error } = await supabase.from(tabella).update(dati).eq('id', id);
  if (error) throw error;
  return { pagato, totale, saldata };
};
