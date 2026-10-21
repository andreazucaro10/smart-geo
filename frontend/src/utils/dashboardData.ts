import { supabase } from '../services/supabase';
import { annoSpesa } from './speseRicorrenti';
import { categoriaSpesa } from './tasseSync';

export type Sezione = 'comune' | 'varie' | 'ape';

export interface PraticaDash {
  id: number;
  sezione: Sezione;
  committente: string;
  proprieta: string;
  indirizzo: string;
  citta: string;
  stato: string;
  created_at: string;
  acconto: boolean;
}

export interface DashboardData {
  daFare: number;
  inIstruttoria: number;
  fatturatoAnno: number;
  fatturatoMesi: { anno: number[]; precedente: number[] };
  fiscale: { tasse: number; cassa: number; costiFissi: number; nettoStimato: number };
  daIncassare: PraticaDash[];
  ultime: PraticaDash[];
  apeDaRegistrare: PraticaDash[];
}

export const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

const STATI_CC: Record<number, string> = { 1: 'Da fare', 2: 'Lavori in corso', 3: 'Completata', 4: 'Saltata', 5: 'In istruttoria', 6: 'Lavori terminati' };
const STATI_VARIE: Record<number, string> = { 1: 'Da fare', 2: 'In attesa', 3: 'Completata', 4: 'Saltata', 5: 'In istruttoria' };
const STATI_APE: Record<number, string> = { 1: 'Da fare', 2: 'Pronta', 3: 'Completata', 4: 'Annullata' };

type Riga = Record<string, any>;

const mappa = (r: Riga, sezione: Sezione, statoId: number, etichette: Record<number, string>): PraticaDash => ({
  id: r.id,
  sezione,
  committente: r.committente || '-',
  proprieta: r.proprieta || '-',
  indirizzo: r.indirizzo || '-',
  citta: r.citta || '',
  stato: etichette[statoId] || '-',
  created_at: r.created_at,
  acconto: !!r.acconto,
});

const somma = (righe: Riga[], campo: string) => righe.reduce((t, r) => t + (Number(r[campo]) || 0), 0);

export const caricaDashboard = async (userId: string): Promise<DashboardData> => {
  const anno = new Date().getFullYear();
  const campi = 'id, committente, proprieta, indirizzo, citta, created_at, omaggio';
  const [cc, varie, ape, fatture, spese] = await Promise.all([
    supabase.from('comune_catasto').select(`${campi}, stato, acconto, saldo`).eq('user_id', userId).limit(10000),
    supabase.from('varie').select(`${campi}, registrazione, acconto, saldo`).eq('user_id', userId).limit(10000),
    supabase.from('ape').select(`${campi}, registrazione, pagamento`).eq('user_id', userId).limit(10000),
    supabase.from('fatture').select('anno_fattura, mese_fattura, fatturato, tasse, cassa_geometri, guadagno_netto').eq('user_id', userId).gte('anno_fattura', anno - 1).limit(10000),
    supabase.from('scadenze').select('descrizione, spese, data_scadenza, created_at, categoria').eq('user_id', userId),
  ]);

  const rCC = (cc.data || []).map((r) => ({ r, p: mappa(r, 'comune', r.stato, STATI_CC) }));
  const rVarie = (varie.data || []).map((r) => ({ r, p: mappa(r, 'varie', r.registrazione, STATI_VARIE) }));
  const rApe = (ape.data || []).map((r) => ({ r, p: mappa(r, 'ape', r.registrazione, STATI_APE) }));
  const tutte = [...rCC, ...rVarie, ...rApe];

  const fattAnno = (fatture.data || []).filter((f) => f.anno_fattura === anno);
  const perMese = (a: number) => MESI.map((m) => somma((fatture.data || []).filter((f) => f.anno_fattura === a && f.mese_fattura === m), 'fatturato'));
  const costiFissi = somma((spese.data || []).filter((s) => categoriaSpesa(s) === 'fissi' && annoSpesa(s) === anno), 'spese');

  const daIncassare = [
    ...rCC.filter(({ r }) => r.stato === 3 && !r.saldo && !r.omaggio),
    ...rVarie.filter(({ r }) => r.registrazione === 3 && !r.saldo && !r.omaggio),
    ...rApe.filter(({ r }) => r.registrazione === 3 && !r.pagamento && !r.omaggio),
  ].map(({ p }) => p).sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    daFare: tutte.filter(({ p }) => p.stato === 'Da fare').length,
    inIstruttoria: tutte.filter(({ p }) => p.stato === 'In istruttoria').length,
    fatturatoAnno: somma(fattAnno, 'fatturato'),
    fatturatoMesi: { anno: perMese(anno), precedente: perMese(anno - 1) },
    fiscale: {
      tasse: somma(fattAnno, 'tasse'),
      cassa: somma(fattAnno, 'cassa_geometri'),
      costiFissi,
      nettoStimato: somma(fattAnno, 'guadagno_netto') - costiFissi,
    },
    daIncassare,
    ultime: tutte.map(({ p }) => p).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8),
    apeDaRegistrare: rApe.filter(({ r }) => r.registrazione === 1 || r.registrazione === 2).map(({ p }) => p),
  };
};
