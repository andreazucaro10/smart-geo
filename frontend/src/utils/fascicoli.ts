import { supabase } from '../services/supabase';
import { cercaPratiche } from './collegamentoPratica';
import { cfg, salvaVista } from '../services/impostazioni';

export type TabellaFascicolo = 'comune_catasto' | 'varie';
export interface Membro { tabella: TabellaFascicolo; id: number; cliente: string; immobile: string; fascicolo: string | null; note?: string | null }
export const SEZIONE_FASCICOLO: Record<TabellaFascicolo, { nome: string; rotta: string }> = {
  comune_catasto: { nome: 'Comunale/Catastale', rotta: '/comune-catasto' },
  varie: { nome: 'Varia', rotta: '/varie' },
};
const TABELLE: TabellaFascicolo[] = ['comune_catasto', 'varie'];
const CAMPI = 'id, proprieta, committente, indirizzo, citta, fascicolo, note';
const verso = (tabella: TabellaFascicolo, r: any): Membro => ({ tabella, id: r.id, cliente: r.proprieta || r.committente || '-', immobile: [r.indirizzo, r.citta].filter(Boolean).join(', '), fascicolo: r.fascicolo, note: r.note });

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

// Pratica principale del fascicolo (scelta dall'utente), salvata nelle impostazioni
export const chiavePratica = (tabella: TabellaFascicolo, id: number) => `${tabella}:${id}`;
export const ePrincipale = (codice: string | null | undefined, tabella: TabellaFascicolo, id: number) => !!codice && cfg().viste.principali[codice] === chiavePratica(tabella, id);
export const impostaPrincipale = (codice: string, tabella: TabellaFascicolo, id: number) => salvaVista({ principali: { ...cfg().viste.principali, [codice]: chiavePratica(tabella, id) } });

export type Ruolo = 'capo' | 'sotto' | null;

// Fasi create insieme alla pratica principale: pagamenti solo sulla principale
export const eFase = (tabella: TabellaFascicolo, id: number) => (cfg().viste.fasi || []).includes(chiavePratica(tabella, id));
export const creaFasi = async (principale: { id: number; fascicolo?: string | null } & Record<string, unknown>, nomi: string[]) => {
  const codice = principale.fascicolo || `F${Date.now().toString(36).toUpperCase()}`;
  if (!principale.fascicolo) {
    const { error } = await supabase.from('comune_catasto').update({ fascicolo: codice }).eq('id', principale.id);
    if (error) throw error;
  }
  const { id: _id, created_at: _c, updated_at: _u, ...base } = principale;
  const righe = nomi.map((nome) => ({
    ...base, fascicolo: codice, note: nome, comune: false, catasto: false, fine_lavori: false,
    onorario: null, spese_anticipate: null, acconto_importo: null, acconto: false, saldo: false, omaggio: false, rate: null, piano_rate: null,
  }));
  const { data, error: e2 } = await supabase.from('comune_catasto').insert(righe).select('id');
  if (e2) throw e2;
  const v = cfg().viste;
  await salvaVista({
    principali: v.principali[codice] ? v.principali : { ...v.principali, [codice]: chiavePratica('comune_catasto', principale.id) },
    fasi: [...(v.fasi || []), ...(data || []).map((r) => chiavePratica('comune_catasto', r.id))],
  });
};

// Aggiunge fasi a una pratica comunale/catastale già salvata
export const aggiungiFasi = async (id: number, nomi: string[]) => {
  const { data, error } = await supabase.from('comune_catasto').select('*').eq('id', id).single();
  if (error) throw error;
  await creaFasi(data, nomi);
};
// Pratiche dello stesso fascicolo vicine: prima la principale, le altre solo se il fascicolo è aperto
export const righeFascicoli = <T extends { id: number; fascicolo?: string | null }>(righe: T[], tabella: TabellaFascicolo, aperti: Set<string>) => {
  const visti = new Set<string>();
  return righe.flatMap((r): { riga: T; ruolo: Ruolo; altre: number }[] => {
    const codice = r.fascicolo;
    if (!codice) return [{ riga: r, ruolo: null, altre: 0 }];
    if (visti.has(codice)) return [];
    visti.add(codice);
    const gruppo = righe.filter((x) => x.fascicolo === codice);
    if (gruppo.length < 2) return [{ riga: r, ruolo: null, altre: 0 }];
    const capo = gruppo.find((x) => ePrincipale(codice, tabella, x.id)) || gruppo[0];
    const resto = gruppo.filter((x) => x !== capo).sort((a, b) => a.id - b.id);
    return [{ riga: capo, ruolo: 'capo', altre: resto.length }, ...(aperti.has(codice) ? resto.map((x) => ({ riga: x, ruolo: 'sotto' as Ruolo, altre: 0 })) : [])];
  });
};
