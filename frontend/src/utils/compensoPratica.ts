import { cfg } from '../services/impostazioni';
import { aliquotaTasse, coefficienteRedditivita, quotaCassa } from './aliquotaTasse';

export interface CompensoForm { onorario: string; spese_anticipate: string; acconto_importo: string }
export const COMPENSO_VUOTO: CompensoForm = { onorario: '', spese_anticipate: '', acconto_importo: '' };

const num = (v: unknown) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

// Stessa metodologia della Contabilità: cassa geometri, bolli, tasse, totale fattura e netto
export const calcolaCompenso = (onorarioV: unknown, speseV: unknown, anno = new Date().getFullYear()) => {
  const onorario = num(onorarioV), spese = num(speseV);
  const cassa = onorario * quotaCassa();
  const bolli = onorario + spese + cassa > cfg().fisco.bolloSoglia ? cfg().fisco.bolloImporto : 0;
  const tasse = (onorario + bolli) * coefficienteRedditivita() * aliquotaTasse(anno);
  const fatturato = onorario + spese + bolli + cassa;
  return { onorario, spese, cassa, bolli, tasse, fatturato, netto: fatturato - tasse - cassa - bolli - spese };
};

// Quanto resta da incassare (lordo e netto) dato lo stato dei pagamenti
export const residuoCompenso = (p: { onorario?: number | null; spese_anticipate?: number | null; acconto_importo?: number | null; acconto?: boolean; saldo?: boolean; pagamento?: boolean; omaggio?: boolean; created_at?: string }) => {
  const c = calcolaCompenso(p.onorario, p.spese_anticipate, p.created_at ? new Date(p.created_at).getFullYear() : undefined);
  if (p.omaggio || p.saldo || p.pagamento || !c.fatturato) return { lordo: 0, netto: 0, totale: c.fatturato };
  const lordo = Math.max(0, c.fatturato - (p.acconto || p.acconto === undefined ? num(p.acconto_importo) : 0));
  return { lordo, netto: c.netto * (lordo / c.fatturato), totale: c.fatturato };
};

export const compensoDaForm = (f: CompensoForm, omaggio: boolean) => (!f.onorario && !f.spese_anticipate && !f.acconto_importo ? {} : {
  onorario: omaggio || !f.onorario ? null : num(f.onorario),
  spese_anticipate: omaggio || !f.spese_anticipate ? null : num(f.spese_anticipate),
  acconto_importo: omaggio || !f.acconto_importo ? null : num(f.acconto_importo),
}) as Record<string, number | null>;

export const compensoInForm = (p: { onorario?: number | null; spese_anticipate?: number | null; acconto_importo?: number | null }): CompensoForm => ({
  onorario: p.onorario != null ? String(p.onorario) : '',
  spese_anticipate: p.spese_anticipate != null ? String(p.spese_anticipate) : '',
  acconto_importo: p.acconto_importo != null ? String(p.acconto_importo) : '',
});
