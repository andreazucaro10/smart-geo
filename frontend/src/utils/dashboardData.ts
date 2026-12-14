import { supabase } from '../services/supabase';
import { calcolaTotali, type Preventivo, type StatoPreventivo } from './preventivi';
import type { Scadenza } from '../types';
import { cfg } from '../services/impostazioni';
import { aImporti, colonne, pianoDisponibile, type RataPiano } from './compensoPratica';
import { controllaColonnaPiano } from './collegamentoPratica';

// Pratiche con «Importi personalizzati»: le loro fatture non entrano nel fatturato
const praticheAImporti = async () => {
  await controllaColonnaPiano();
  const tab = [...(pianoDisponibile() ? ['comune_catasto', 'varie'] : []), ...(colonne.apeRate ? ['ape'] : [])];
  const parti = await Promise.all(tab.map(async (t) => {
    const { data } = await supabase.from(t).select('id, piano_rate').not('piano_rate', 'is', null).limit(10000);
    return ((data || []) as { id: number; piano_rate: RataPiano[] }[]).filter((r) => aImporti(r.piano_rate)).map((r) => `${t}:${r.id}`);
  }));
  return new Set(parti.flat());
};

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
  giorniFermo: number;
  gruppo: string;
}

export type Conteggi = Record<Sezione, number> & { totale: number };

export interface DashboardData {
  daFare: Conteggi;
  inIstruttoria: Conteggi;
  daIncassare: Conteggi;
  fatturatoAnno: number;
  onorarioAnno: number;
  nettoAnno: number;
  fatturatoMesi: { anno: number[]; precedente: number[] };
  ferme: PraticaDash[];
  preventivi: { conteggi: Record<StatoPreventivo, number>; accettatiAnno: number; inAttesa: number };
  scadenze: Scadenza[];
}

export const giorniFermo = () => cfg().pagine.giorniFermo;
export const giorniScadenze = () => cfg().pagine.giorniScadenzeDashboard;
const giorniDa = (d?: string) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / 86400000) : 0);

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
  giorniFermo: giorniDa(r.updated_at || r.created_at),
  gruppo: sezione === 'varie' ? 'Pratiche varie' : sezione === 'ape' ? 'Attestati di prestazione energetica' : 'Pratiche comunali e catastali',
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
  const limiteScadenze = new Date(Date.now() + giorniScadenze() * 86400000).toISOString().split('T')[0];
  const [cc, varie, ape, fatture, prev, scad, aImporto] = await Promise.all([
    supabase.from('comune_catasto').select(`${campi}, updated_at, stato, acconto, saldo`).eq('user_id', userId).limit(10000),
    supabase.from('varie').select(`${campi}, registrazione, acconto, saldo`).eq('user_id', userId).limit(10000),
    supabase.from('ape').select(`${campi}, updated_at, registrazione, pagamento`).eq('user_id', userId).limit(10000),
    supabase.from('fatture').select('anno_fattura, mese_fattura, fatturato, onorario, guadagno_netto, pratica_tabella, pratica_id').eq('user_id', userId).gte('anno_fattura', anno - 1).limit(10000),
    supabase.from('preventivi').select('id, data, stato, voci, spese_interne, bollo, sconto').eq('user_id', userId).limit(10000),
    supabase.from('scadenze').select('*').eq('user_id', userId).eq('pagamento', false).not('data_scadenza', 'is', null).lte('data_scadenza', limiteScadenze).order('data_scadenza', { ascending: true }),
    praticheAImporti(),
  ]);
  const preventivi = (prev.data || []) as Preventivo[];
  const conteggi = { bozza: 0, inviato: 0, accettato: 0, rifiutato: 0, non_necessario: 0 } as Record<StatoPreventivo, number>;
  preventivi.forEach((p) => { conteggi[p.stato] = (conteggi[p.stato] || 0) + 1; });
  const totale = (l: Preventivo[]) => l.reduce((t, p) => t + calcolaTotali(p).totale, 0);

  const rCC = (cc.data || []).map((r) => ({ r, p: mappa(r, 'comune', r.stato, STATI_CC) }));
  const rVarie = (varie.data || []).map((r) => ({ r, p: mappa(r, 'varie', r.registrazione, STATI_VARIE) }));
  const rApe = (ape.data || []).map((r) => ({ r, p: mappa(r, 'ape', r.registrazione, STATI_APE) }));
  const tutte = [...rCC, ...rVarie, ...rApe];

  const tutteFatture = fatture.data || [];
  const fattAnno = tutteFatture.filter((f) => f.anno_fattura === anno);
  // Fatturato e onorario senza le pratiche a importi personalizzati; il guadagno netto le comprende
  const nelFatturato = (f: { pratica_tabella?: string | null; pratica_id?: number | null }) => !f.pratica_id || !aImporto.has(`${f.pratica_tabella}:${f.pratica_id}`);
  const perMese = (a: number) => MESI.map((m) => somma(tutteFatture.filter((f) => f.anno_fattura === a && f.mese_fattura === m && nelFatturato(f)), 'fatturato'));

  // Stessa regola del filtro «Pagamento: Da pagare» di ogni sezione: qualsiasi stato tranne saltate/annullate e omaggi
  const daIncassare = [
    ...rCC.filter(({ r }) => r.stato !== 4 && !r.saldo && !r.omaggio),
    ...rVarie.filter(({ r }) => r.registrazione !== 4 && !r.saldo && !r.omaggio),
    ...rApe.filter(({ r }) => r.registrazione !== 4 && !r.pagamento && !r.omaggio),
  ].map(({ p }) => p);

  return {
    daFare: conta(tutte.filter(({ p }) => p.stato === 'Da fare').map(({ p }) => p)),
    inIstruttoria: conta(tutte.filter(({ p }) => p.stato === 'In istruttoria').map(({ p }) => p)),
    daIncassare: conta(daIncassare),
    fatturatoAnno: somma(fattAnno.filter(nelFatturato), 'fatturato'),
    onorarioAnno: somma(fattAnno.filter(nelFatturato), 'onorario'),
    nettoAnno: somma(fattAnno, 'guadagno_netto'),
    fatturatoMesi: { anno: perMese(anno), precedente: perMese(anno - 1) },
    ferme: tutte.map(({ p }) => p).filter((p) => (p.stato === 'Da fare' || p.stato === 'In istruttoria') && p.giorniFermo >= giorniFermo()).sort((a, b) => b.giorniFermo - a.giorniFermo),
    preventivi: {
      conteggi,
      accettatiAnno: totale(preventivi.filter((p) => p.stato === 'accettato' && p.data?.startsWith(String(anno)))),
      inAttesa: totale(preventivi.filter((p) => p.stato === 'inviato')),
    },
    scadenze: (scad.data || []) as Scadenza[],
  };
};
