import { supabase } from '../services/supabase';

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

export type Conteggi = Record<Sezione, number> & { totale: number };

export interface DashboardData {
  daFare: Conteggi;
  inIstruttoria: Conteggi;
  daIncassare: Conteggi;
  fatturatoAnno: number;
  onorarioAnno: number;
  fatturatoMesi: { anno: number[]; precedente: number[] };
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

const conta = (pratiche: PraticaDash[]): Conteggi => ({
  comune: pratiche.filter((p) => p.sezione === 'comune').length,
  varie: pratiche.filter((p) => p.sezione === 'varie').length,
  ape: pratiche.filter((p) => p.sezione === 'ape').length,
  totale: pratiche.length,
});

export const caricaDashboard = async (userId: string): Promise<DashboardData> => {
  const anno = new Date().getFullYear();
  const campi = 'id, committente, proprieta, indirizzo, citta, created_at, omaggio';
  const [cc, varie, ape, fatture] = await Promise.all([
    supabase.from('comune_catasto').select(`${campi}, stato, acconto, saldo`).eq('user_id', userId).limit(10000),
    supabase.from('varie').select(`${campi}, registrazione, acconto, saldo`).eq('user_id', userId).limit(10000),
    supabase.from('ape').select(`${campi}, registrazione, pagamento`).eq('user_id', userId).limit(10000),
    supabase.from('fatture').select('anno_fattura, mese_fattura, fatturato, onorario').eq('user_id', userId).gte('anno_fattura', anno - 1).limit(10000),
  ]);

  const rCC = (cc.data || []).map((r) => ({ r, p: mappa(r, 'comune', r.stato, STATI_CC) }));
  const rVarie = (varie.data || []).map((r) => ({ r, p: mappa(r, 'varie', r.registrazione, STATI_VARIE) }));
  const rApe = (ape.data || []).map((r) => ({ r, p: mappa(r, 'ape', r.registrazione, STATI_APE) }));
  const tutte = [...rCC, ...rVarie, ...rApe];

  const fattAnno = (fatture.data || []).filter((f) => f.anno_fattura === anno);
  const perMese = (a: number) => MESI.map((m) => somma((fatture.data || []).filter((f) => f.anno_fattura === a && f.mese_fattura === m), 'fatturato'));

  const daIncassare = [
    ...rCC.filter(({ r }) => r.stato === 3 && !r.saldo && !r.omaggio),
    ...rVarie.filter(({ r }) => r.registrazione === 3 && !r.saldo && !r.omaggio),
    ...rApe.filter(({ r }) => r.registrazione === 3 && !r.pagamento && !r.omaggio),
  ].map(({ p }) => p);

  return {
    daFare: conta(tutte.filter(({ p }) => p.stato === 'Da fare').map(({ p }) => p)),
    inIstruttoria: conta(tutte.filter(({ p }) => p.stato === 'In istruttoria').map(({ p }) => p)),
    daIncassare: conta(daIncassare),
    fatturatoAnno: somma(fattAnno, 'fatturato'),
    onorarioAnno: somma(fattAnno, 'onorario'),
    fatturatoMesi: { anno: perMese(anno), precedente: perMese(anno - 1) },
  };
};
