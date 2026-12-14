import { cfg } from '../services/impostazioni';
import { aliquotaTasse, coefficienteRedditivita, quotaCassa } from './aliquotaTasse';

export interface CompensoForm { onorario: string; spese_anticipate: string; acconto_importo: string; rate: string; piano: RataPiano[] | null; sanzione?: string }
export interface RataPiano { nome: string; perc: number; importo?: number }
export const COMPENSO_VUOTO: CompensoForm = { onorario: '', spese_anticipate: '', acconto_importo: '', rate: '1', piano: null };
export const PIANI_PAGAMENTO = [
  { rate: 1, label: 'Unica soluzione' },
  { rate: 2, label: 'Acconto + saldo' },
  { rate: 3, label: '2 acconti + saldo' },
];
export const nomeRata = (k: number, n: number) => (k === n ? 'Saldo' : n === 2 ? 'Acconto' : k === 1 ? 'Primo acconto' : k === 2 ? 'Secondo acconto' : `${k}° acconto`);

// Elenco delle rate: piano personalizzato in percentuale oppure parti uguali
export const pianoDi = (rateV: unknown, piano?: RataPiano[] | null): RataPiano[] => {
  if (piano && piano.length) return piano.map((r, i) => ({ nome: r.nome?.trim() || nomeRata(i + 1, piano.length), perc: i === piano.length - 1 ? Math.max(0, tondo(100 - piano.slice(0, -1).reduce((t, x) => t + (Number(x.perc) || 0), 0))) : Number(r.perc) || 0 }));
  const n = Math.max(1, Math.round(Number(rateV)) || 1);
  return Array.from({ length: n }, (_, i) => ({ nome: nomeRata(i + 1, n), perc: 100 / n }));
};

const num = (v: unknown) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const tondo = (n: number) => Math.round(n * 100) / 100;

// Importi personalizzati: rate in euro, senza cassa, bolli e tasse; l'ultima rata prende il resto
export const aImporti = (piano?: RataPiano[] | null) => !!piano?.length && piano.every((r) => r.importo !== undefined && r.importo !== null);
export const pianoImporti = (piano: RataPiano[], totale: number): RataPiano[] => {
  const altre = tondo(piano.slice(0, -1).reduce((t, r) => t + (Number(r.importo) || 0), 0));
  return piano.map((r, i) => {
    const importo = i === piano.length - 1 ? Math.max(0, tondo(totale - altre)) : Number(r.importo) || 0;
    return { nome: r.nome, importo, perc: totale ? tondo((importo / totale) * 100) : 0 };
  });
};

export const pianoSfora = (f: CompensoForm) => {
  if (!f.piano?.length) return false;
  const altre = f.piano.slice(0, -1).reduce((t, r) => t + (Number(aImporti(f.piano) ? r.importo : r.perc) || 0), 0);
  return tondo(altre) > (aImporti(f.piano) ? tondo(num(f.onorario) + num(f.spese_anticipate)) : 100);
};

let pianoOk = false;
// Colonne aggiunte dopo: rate negli APE, sanzione nelle comunali, rata nelle fatture
export const colonne = { apeRate: false, sanzione: false, rataFattura: false };
export const pianoDisponibile = () => pianoOk;
export const impostaPianoDisponibile = (v: boolean) => { pianoOk = v; };

// Onorario e spese della rata k (1..n) secondo le percentuali; l'ultima prende gli arrotondamenti
export const importiRata = (onorarioV: unknown, speseV: unknown, k: number, piano: RataPiano[], sanzioneV: unknown = 0) => {
  const on = num(onorarioV), sp = num(speseV), n = piano.length;
  const quota = (tot: number, i: number) => tondo(tot * piano[i].perc / 100);
  const parte = (tot: number) => (k === n ? tondo(tot - piano.slice(0, n - 1).reduce((t, _, i) => t + quota(tot, i), 0)) : quota(tot, k - 1));
  return { onorario: parte(on), spese: tondo(parte(sp) + (k === 1 ? num(sanzioneV) : 0)) };
};

// Stessa metodologia della Contabilità, ripetuta per ogni fattura (un bollo per fattura sopra soglia)
// La sanzione amministrativa va per intero sulla prima fattura, così com'è: niente cassa, tasse, non è guadagno
export const calcolaCompenso = (onorarioV: unknown, speseV: unknown, anno = new Date().getFullYear(), rateV: unknown = 1, pianoV?: RataPiano[] | null, sanzioneV: unknown = 0) => {
  const c = calcolaBase(onorarioV, speseV, anno, rateV, pianoV);
  const s = num(sanzioneV);
  if (s > 0 && c.rate.length) { c.rate[0] = { ...c.rate[0], fatturato: tondo(c.rate[0].fatturato + s) }; c.fatturato = tondo(c.fatturato + s); }
  return { ...c, sanzione: s };
};

const calcolaBase = (onorarioV: unknown, speseV: unknown, anno = new Date().getFullYear(), rateV: unknown = 1, pianoV?: RataPiano[] | null) => {
  if (aImporti(pianoV)) {
    const on = num(onorarioV), sp = num(speseV);
    const rate = pianoImporti(pianoV!, on + sp).map((r, i) => ({ nome: r.nome?.trim() || nomeRata(i + 1, pianoV!.length), perc: r.perc, fatturato: r.importo! }));
    return { onorario: on, spese: sp, cassa: 0, bolli: 0, tasse: 0, fatturato: on + sp, netto: on - sp, rate, personalizzato: true };
  }
  const piano = pianoDi(rateV, pianoV);
  const n = piano.length;
  const tot = { onorario: 0, spese: 0, cassa: 0, bolli: 0, tasse: 0, fatturato: 0, netto: 0, rate: [] as { nome: string; perc: number; fatturato: number }[] };
  for (let k = 1; k <= n; k++) {
    const { onorario, spese } = importiRata(onorarioV, speseV, k, piano);
    const cassa = onorario * quotaCassa();
    const bolli = onorario + spese + cassa > cfg().fisco.bolloSoglia ? cfg().fisco.bolloImporto : 0;
    const tasse = (onorario + bolli) * coefficienteRedditivita() * aliquotaTasse(anno);
    const fatturato = onorario + spese + bolli + cassa;
    Object.assign(tot, { onorario: tot.onorario + onorario, spese: tot.spese + spese, cassa: tot.cassa + cassa, bolli: tot.bolli + bolli, tasse: tot.tasse + tasse, fatturato: tot.fatturato + fatturato });
    tot.rate.push({ nome: piano[k - 1].nome, perc: piano[k - 1].perc, fatturato });
  }
  tot.netto = tot.fatturato - tot.tasse - tot.cassa - tot.bolli - tot.spese;
  return { ...tot, personalizzato: false };
};

type PraticaImporti = { onorario?: number | null; spese_anticipate?: number | null; acconto_importo?: number | null; rate?: number | null; piano_rate?: RataPiano[] | null; sanzione?: number | null; acconto?: boolean; saldo?: boolean; pagamento?: boolean; omaggio?: boolean; created_at?: string };
const compensoDi = (p: PraticaImporti) => calcolaCompenso(p.onorario, p.spese_anticipate, p.created_at ? new Date(p.created_at).getFullYear() : undefined, p.rate, p.piano_rate, p.sanzione);

// Quanto ha pagato il cliente e su quanto (null se la pratica non ha importi)
export const importiPagamento = (p: PraticaImporti) => {
  if (!num(p.onorario) && !num(p.spese_anticipate)) return null;
  const c = compensoDi(p);
  const pagato = p.saldo || p.pagamento ? c.fatturato : p.acconto || p.acconto === undefined ? num(p.acconto_importo) : 0;
  return { pagato, totale: c.fatturato };
};

// Clic sulla barra: segna la rata successiva (con importi) oppure cicla da pagare/acconto/saldo
export const prossimoPagamento = (p: PraticaImporti) => {
  const imp = importiPagamento({ ...p, pagamento: undefined });
  if (!imp) {
    const prossimo = ((p.saldo ? 2 : p.acconto ? 1 : 0) + 1) % 3;
    return { dati: { acconto: prossimo >= 1, saldo: prossimo === 2 }, messaggio: ['Pagamento azzerato', 'Acconto segnato', 'Saldo segnato'][prossimo] };
  }
  if (p.saldo) return { dati: { acconto: false, saldo: false, acconto_importo: null }, messaggio: 'Pagamento azzerato' };
  const c = compensoDi(p);
  // Con un incasso parziale (meno della prima rata) si completa prima la rata in corso
  let somma = 0, fatte = 0;
  for (const r of c.rate) { somma += r.fatturato; if (somma <= num(p.acconto_importo) + 0.01) fatte++; }
  const k = Math.min(fatte + 1, c.rate.length);
  if (k >= c.rate.length) return { dati: { acconto: true, saldo: true, acconto_importo: tondo(c.fatturato) }, messaggio: 'Saldo segnato' };
  const cumulato = tondo(c.rate.slice(0, k).reduce((t, r) => t + r.fatturato, 0));
  return { dati: { acconto: true, saldo: false, acconto_importo: cumulato }, messaggio: `${c.rate[k - 1].nome} segnato: ${cumulato.toFixed(2).replace('.', ',')} € di ${tondo(c.fatturato).toFixed(2).replace('.', ',')} €` };
};

// Rate già coperte da quanto incassato (per il flag diviso in parti)
export const rateCoperte = (p: PraticaImporti) => {
  const c = compensoDi(p);
  if (p.saldo) return { fatte: c.rate.length, n: c.rate.length };
  let somma = 0, fatte = 0;
  for (const r of c.rate) { somma += r.fatturato; if (somma <= num(p.acconto_importo) + 0.01) fatte++; }
  return { fatte: p.acconto && !fatte ? 1 : fatte, n: c.rate.length };
};

// Quanto resta da incassare (lordo e netto) dato lo stato dei pagamenti
export const residuoCompenso = (p: PraticaImporti) => {
  const c = compensoDi(p);
  if (p.omaggio || p.saldo || p.pagamento || !c.fatturato) return { lordo: 0, netto: 0, onorario: 0, totale: c.fatturato };
  const lordo = Math.max(0, c.fatturato - (p.acconto || p.acconto === undefined ? num(p.acconto_importo) : 0));
  return { lordo, netto: c.netto * (lordo / c.fatturato), onorario: c.onorario * (lordo / c.fatturato), totale: c.fatturato };
};

export const compensoDaForm = (f: CompensoForm, omaggio: boolean, conRate = false) => (!f.onorario && !f.spese_anticipate && !f.acconto_importo ? {} : {
  onorario: omaggio || !f.onorario ? null : num(f.onorario),
  spese_anticipate: omaggio || !f.spese_anticipate ? null : num(f.spese_anticipate),
  acconto_importo: omaggio || !f.acconto_importo ? null : num(f.acconto_importo),
  ...(conRate ? { rate: f.piano?.length || Number(f.rate) || 1, ...(pianoOk ? { piano_rate: !f.piano?.length ? null : aImporti(f.piano) ? pianoImporti(f.piano, num(f.onorario) + num(f.spese_anticipate)) : f.piano.map((r, i, a) => (i === a.length - 1 ? { ...r, perc: Math.max(0, tondo(100 - a.slice(0, -1).reduce((t, x) => t + (Number(x.perc) || 0), 0))) } : r)) } : {}) } : {}),
}) as Record<string, unknown>;

export const compensoInForm = (p: PraticaImporti): CompensoForm => ({
  onorario: p.onorario != null ? String(p.onorario) : '',
  spese_anticipate: p.spese_anticipate != null ? String(p.spese_anticipate) : '',
  acconto_importo: p.acconto_importo != null ? String(p.acconto_importo) : '',
  rate: String(p.rate || 1),
  piano: p.piano_rate?.length ? p.piano_rate : null,
  sanzione: p.sanzione != null ? String(p.sanzione) : '',
});
