import { cfg } from '../services/impostazioni';
import { aliquotaTasse, coefficienteRedditivita, quotaCassa } from './aliquotaTasse';

export interface CompensoForm { onorario: string; spese_anticipate: string; acconto_importo: string; rate: string }
export const COMPENSO_VUOTO: CompensoForm = { onorario: '', spese_anticipate: '', acconto_importo: '', rate: '1' };
export const PIANI_PAGAMENTO = [
  { rate: 1, label: 'Unica soluzione' },
  { rate: 2, label: 'Acconto + saldo' },
  { rate: 3, label: '2 acconti + saldo' },
];
export const nomeRata = (k: number, n: number) => (k === n ? 'Saldo' : n === 2 ? 'Acconto' : k === 1 ? 'Primo acconto' : 'Secondo acconto');

const num = (v: unknown) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const tondo = (n: number) => Math.round(n * 100) / 100;

// Onorario e spese della rata k su n, in parti uguali (l'ultima prende gli arrotondamenti)
export const importiRata = (onorarioV: unknown, speseV: unknown, k: number, n: number) => {
  const on = num(onorarioV), sp = num(speseV);
  const parte = (tot: number) => (k === n ? tondo(tot - tondo(tot / n) * (n - 1)) : tondo(tot / n));
  return { onorario: parte(on), spese: parte(sp) };
};

// Stessa metodologia della Contabilità, ripetuta per ogni fattura (un bollo per fattura sopra soglia)
export const calcolaCompenso = (onorarioV: unknown, speseV: unknown, anno = new Date().getFullYear(), rateV: unknown = 1) => {
  const n = Math.min(3, Math.max(1, Math.round(num(rateV)) || 1));
  const tot = { onorario: 0, spese: 0, cassa: 0, bolli: 0, tasse: 0, fatturato: 0, netto: 0, rate: [] as { nome: string; fatturato: number }[] };
  for (let k = 1; k <= n; k++) {
    const { onorario, spese } = importiRata(onorarioV, speseV, k, n);
    const cassa = onorario * quotaCassa();
    const bolli = onorario + spese + cassa > cfg().fisco.bolloSoglia ? cfg().fisco.bolloImporto : 0;
    const tasse = (onorario + bolli) * coefficienteRedditivita() * aliquotaTasse(anno);
    const fatturato = onorario + spese + bolli + cassa;
    Object.assign(tot, { onorario: tot.onorario + onorario, spese: tot.spese + spese, cassa: tot.cassa + cassa, bolli: tot.bolli + bolli, tasse: tot.tasse + tasse, fatturato: tot.fatturato + fatturato });
    tot.rate.push({ nome: nomeRata(k, n), fatturato });
  }
  tot.netto = tot.fatturato - tot.tasse - tot.cassa - tot.bolli - tot.spese;
  return tot;
};

type PraticaImporti = { onorario?: number | null; spese_anticipate?: number | null; acconto_importo?: number | null; rate?: number | null; acconto?: boolean; saldo?: boolean; pagamento?: boolean; omaggio?: boolean; created_at?: string };

// Quanto resta da incassare (lordo e netto) dato lo stato dei pagamenti
export const residuoCompenso = (p: PraticaImporti) => {
  const c = calcolaCompenso(p.onorario, p.spese_anticipate, p.created_at ? new Date(p.created_at).getFullYear() : undefined, p.rate);
  if (p.omaggio || p.saldo || p.pagamento || !c.fatturato) return { lordo: 0, netto: 0, totale: c.fatturato };
  const lordo = Math.max(0, c.fatturato - (p.acconto || p.acconto === undefined ? num(p.acconto_importo) : 0));
  return { lordo, netto: c.netto * (lordo / c.fatturato), totale: c.fatturato };
};

export const compensoDaForm = (f: CompensoForm, omaggio: boolean, conRate = false) => (!f.onorario && !f.spese_anticipate && !f.acconto_importo ? {} : {
  onorario: omaggio || !f.onorario ? null : num(f.onorario),
  spese_anticipate: omaggio || !f.spese_anticipate ? null : num(f.spese_anticipate),
  acconto_importo: omaggio || !f.acconto_importo ? null : num(f.acconto_importo),
  ...(conRate ? { rate: Number(f.rate) || 1 } : {}),
}) as Record<string, number | null>;

export const compensoInForm = (p: PraticaImporti): CompensoForm => ({
  onorario: p.onorario != null ? String(p.onorario) : '',
  spese_anticipate: p.spese_anticipate != null ? String(p.spese_anticipate) : '',
  acconto_importo: p.acconto_importo != null ? String(p.acconto_importo) : '',
  rate: String(p.rate || 1),
});
