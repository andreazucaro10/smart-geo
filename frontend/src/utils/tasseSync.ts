import { supabase } from '../services/supabase';

const RE_AUTOMATICHE = /^(Saldo tasse|Contributo integrativo) maturat[oe] nell'anno \d{4}$/;
const RE_ACCONTI = /^[12]° acconto tasse maturate nell'anno \d{4}$/;
// Acconti automatici (50% delle tasse dell'anno precedente) solo dal 2027
const PRIMO_ANNO_ACCONTI = 2027;

// Voci di Spese calcolate dai totali di Contabilità (saldo = tasse dell'anno meno acconti pagati)
const VOCE_SALDO = (anno: number) => `Saldo tasse maturate nell'anno ${anno}`;
const VOCE_CONTRIBUTO = (anno: number) => `Contributo integrativo maturato nell'anno ${anno}`;
const VOCE_ACCONTO = (n: 1 | 2, anno: number) => `${n}° acconto tasse maturate nell'anno ${anno}`;
const arrotonda = (n: number) => Math.round(n * 100) / 100;

export const isSpesaTasseAutomatica = (descrizione?: string | null) => {
  if (!descrizione) return false;
  const anno = Number(descrizione.slice(-4));
  if (RE_ACCONTI.test(descrizione)) return anno >= PRIMO_ANNO_ACCONTI && anno >= new Date().getFullYear();
  return RE_AUTOMATICHE.test(descrizione) && anno >= new Date().getFullYear();
};

// Acconti dal 2027 visibili solo dall'anno in cui vanno pagati
export const isAccontoFuturo = (descrizione?: string | null) =>
  !!descrizione && RE_ACCONTI.test(descrizione) && Number(descrizione.slice(-4)) > new Date().getFullYear();

export type CategoriaSpesa = 'variabili' | 'fissi';

export const categoriaSpesa = (s: { descrizione?: string | null; categoria?: string | null }): CategoriaSpesa => {
  if (s.categoria === 'fissi' || s.categoria === 'variabili') return s.categoria;
  const d = (s.descrizione || '').toLowerCase();
  return d.includes('tasse') || d.includes('contributo integrativo') ? 'variabili' : 'fissi';
};

let inCorso: Promise<void> | null = null;

// Allinea in Spese tasse e contributo integrativo dell'anno in corso e dei successivi
export const sincronizzaTasseInSpese = (userId: string): Promise<void> => {
  if (!inCorso) {
    inCorso = eseguiSync(userId).finally(() => { inCorso = null; });
  }
  return inCorso;
};

const allineaVoce = async (userId: string, descrizione: string, importo: number) => {
  const { data: esistenti, error: errCerca } = await supabase
    .from('scadenze')
    .select('id, spese')
    .eq('user_id', userId)
    .eq('descrizione', descrizione)
    .order('id', { ascending: true });
  if (errCerca) throw errCerca;

  const [esistente, ...doppioni] = esistenti || [];
  if (doppioni.length > 0) {
    const { error: errDel } = await supabase.from('scadenze').delete().in('id', doppioni.map((d) => d.id)).eq('user_id', userId);
    if (errDel) throw errDel;
  }
  if (esistente) {
    if (Number(esistente.spese) === importo) return;
    const { error: errUpd } = await supabase.from('scadenze').update({ spese: importo }).eq('id', esistente.id).eq('user_id', userId);
    if (errUpd) throw errUpd;
  } else if (importo > 0) {
    const { error: errIns } = await supabase
      .from('scadenze')
      .insert([{ descrizione, spese: importo, categoria: 'variabili', pagamento: false, pagamento_pronto: false }]);
    if (errIns) throw errIns;
  }
};

const eseguiSync = async (userId: string): Promise<void> => {
  const annoCorrente = new Date().getFullYear();

  const { data: fatture, error } = await supabase
    .from('fatture')
    .select('anno_fattura, tasse, onorario')
    .eq('user_id', userId)
    .gte('anno_fattura', annoCorrente - 1);
  if (error) throw error;

  const totaleAnno = (anno: number, campo: 'tasse' | 'onorario') =>
    (fatture || []).filter((f) => f.anno_fattura === anno).reduce((s, f) => s + (Number(f[campo]) || 0), 0);

  const anni = new Set<number>([annoCorrente, ...(fatture || []).map((f) => f.anno_fattura).filter((a) => a >= annoCorrente)]);

  // 1° e 2° acconto: 50% delle tasse dell'anno precedente (anno in corso e successivo)
  for (const anno of [annoCorrente, annoCorrente + 1]) {
    if (anno < PRIMO_ANNO_ACCONTI) continue;
    const acconto = Math.round(Math.round(totaleAnno(anno - 1, 'tasse') * 100) / 2) / 100;
    await allineaVoce(userId, VOCE_ACCONTO(1, anno), acconto);
    await allineaVoce(userId, VOCE_ACCONTO(2, anno), acconto);
  }

  for (const anno of anni) {
    // Contributo integrativo: 5% dell'onorario dell'anno, da versare l'anno successivo
    await allineaVoce(userId, VOCE_CONTRIBUTO(anno), arrotonda(totaleAnno(anno, 'onorario') * 0.05));

    const { data: acconti, error: errAcc } = await supabase
      .from('scadenze')
      .select('spese')
      .eq('user_id', userId)
      .eq('pagamento', true)
      .in('descrizione', [VOCE_ACCONTO(1, anno), VOCE_ACCONTO(2, anno)]);
    if (errAcc) throw errAcc;
    const accontiPagati = (acconti || []).reduce((s, a) => s + (Number(a.spese) || 0), 0);
    await allineaVoce(userId, VOCE_SALDO(anno), Math.max(0, arrotonda(totaleAnno(anno, 'tasse') - accontiPagati)));
  }
};
