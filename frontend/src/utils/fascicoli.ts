import { supabase } from '../services/supabase';
import { cercaPratiche } from './collegamentoPratica';

export type TabellaFascicolo = 'comune_catasto' | 'varie';
export interface Membro { tabella: TabellaFascicolo; id: number; cliente: string; immobile: string; fascicolo: string | null }
export const SEZIONE_FASCICOLO: Record<TabellaFascicolo, { nome: string; rotta: string }> = {
  comune_catasto: { nome: 'Comunale/Catastale', rotta: '/comune-catasto' },
  varie: { nome: 'Varia', rotta: '/varie' },
};
const TABELLE: TabellaFascicolo[] = ['comune_catasto', 'varie'];
const CAMPI = 'id, proprieta, committente, indirizzo, citta, fascicolo';
const verso = (tabella: TabellaFascicolo, r: any): Membro => ({ tabella, id: r.id, cliente: r.proprieta || r.committente || '-', immobile: [r.indirizzo, r.citta].filter(Boolean).join(', '), fascicolo: r.fascicolo });

// La colonna fascicolo esiste solo dopo l'aggiornamento del database: si controlla una volta
let attivi = false;
let controllo: Promise<boolean> | null = null;
export const fascicoliAttivi = () => attivi;
export const controllaFascicoli = () => (controllo ??= Promise.resolve(supabase.from('varie').select('fascicolo').limit(1)).then(({ error }) => { attivi = !error; return attivi; }));

// Tutte le pratiche (comunali/catastali e varie) dei fascicoli indicati
export const membriFascicoli = async (codici: string[]): Promise<Record<string, Membro[]>> => {
  const unici = [...new Set(codici.filter(Boolean))];
  if (!unici.length || !attivi) return {};
  const parti = await Promise.all(TABELLE.map(async (t) => ((await supabase.from(t).select(CAMPI).in('fascicolo', unici)).data || []).map((r) => verso(t, r))));
  return parti.flat().reduce<Record<string, Membro[]>>((acc, m) => ({ ...acc, [m.fascicolo!]: [...(acc[m.fascicolo!] || []), m] }), {});
};

export const leggiMembro = async (tabella: TabellaFascicolo, id: number) => {
  const { data } = await supabase.from(tabella).select(CAMPI).eq('id', id).maybeSingle();
  return data ? verso(tabella, data) : null;
};

export const cercaCollegabili = async (testo: string) => (await cercaPratiche(testo)).filter((p) => p.tabella !== 'ape') as unknown as { tabella: TabellaFascicolo; id: number; sezione: string; cliente: string; immobile: string }[];

// Unisce due pratiche nello stesso fascicolo (se entrambe ne hanno gi\u00e0 uno, i fascicoli si fondono)
export const collegaPratiche = async (a: { tabella: TabellaFascicolo; id: number }, b: { tabella: TabellaFascicolo; id: number }) => {
  const [ma, mb] = await Promise.all([leggiMembro(a.tabella, a.id), leggiMembro(b.tabella, b.id)]);
  if (!ma || !mb) throw new Error('Pratica non trovata');
  const codice = ma.fascicolo || mb.fascicolo || `F${Date.now().toString(36).toUpperCase()}`;
  const da = [ma.fascicolo, mb.fascicolo].filter((c): c is string => !!c && c !== codice);
  for (const t of TABELLE) {
    if (da.length) await supabase.from(t).update({ fascicolo: codice }).in('fascicolo', da);
  }
  for (const m of [ma, mb]) {
    const { error } = await supabase.from(m.tabella).update({ fascicolo: codice }).eq('id', m.id);
    if (error) throw error;
  }
  return codice;
};

// Toglie la pratica dal fascicolo; se resta una sola pratica il fascicolo si chiude
export const scollegaPratica = async (m: { tabella: TabellaFascicolo; id: number; fascicolo: string | null }) => {
  if (!m.fascicolo) return;
  await supabase.from(m.tabella).update({ fascicolo: null }).eq('id', m.id);
  const resto = (await membriFascicoli([m.fascicolo]))[m.fascicolo] || [];
  if (resto.length === 1) await supabase.from(resto[0].tabella).update({ fascicolo: null }).eq('id', resto[0].id);
};

// Ordina le righe tenendo vicine le pratiche dello stesso fascicolo
export const ordinaPerFascicolo = <T extends { id: number; fascicolo?: string | null }>(righe: T[]) => {
  const visti = new Set<string>();
  return righe.flatMap((r) => {
    if (!r.fascicolo) return [r];
    if (visti.has(r.fascicolo)) return [];
    visti.add(r.fascicolo);
    return righe.filter((x) => x.fascicolo === r.fascicolo);
  });
};
