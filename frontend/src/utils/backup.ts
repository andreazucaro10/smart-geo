import { supabase } from '../services/supabase';

export const TABELLE_BACKUP = [
  'comune_catasto', 'ape', 'varie', 'rubrica', 'fatture', 'scadenze', 'preventivi', 'prestazioni',
  'planner_tasks', 'planner_categories', 'parametri_azienda', 'parametri_fatturazione', 'tipi_incarico',
  'tipi_incarico_varie', 'tipi_pratica', 'stati_ape', 'stati_generali', 'stati_varie', 'stati_scadenze',
  'committenti_nascosti', 'impostazioni', 'profiles', 'fatture_non_contabilizzate', 'tipologia_contatti', 'tipologie_appartenenza',
];
const COPIE_DA_TENERE = 7;

const leggiTutto = async (tabella: string) => {
  const righe: unknown[] = [];
  for (let da = 0; ; da += 1000) {
    const { data, error } = await supabase.from(tabella).select('*').range(da, da + 999);
    if (error) throw error;
    righe.push(...(data || []));
    if (!data || data.length < 1000) return righe;
  }
};

export const creaCopia = async (avanzamento?: (t: string) => void) => {
  const tabelle: Record<string, unknown[]> = {};
  const errori: string[] = [];
  for (const t of TABELLE_BACKUP) {
    avanzamento?.(t);
    try { tabelle[t] = await leggiTutto(t); } catch { errori.push(t); }
  }
  const record = Object.values(tabelle).reduce((s, r) => s + r.length, 0);
  return { dati: { creato_il: new Date().toISOString(), tabelle }, record, errori };
};

export interface CopiaSalvata { id: number; creato_il: string; record: number }
export const elencoCopie = async (): Promise<CopiaSalvata[] | null> => {
  const { data, error } = await supabase.from('backup_copie').select('id, creato_il, record').order('creato_il', { ascending: false });
  return error ? null : data;
};

export const salvaCopia = async () => {
  const { dati, record } = await creaCopia();
  const { error } = await supabase.from('backup_copie').insert({ dati, record });
  if (error) throw error;
  const copie = await elencoCopie();
  const vecchie = (copie || []).slice(COPIE_DA_TENERE).map((c) => c.id);
  if (vecchie.length) await supabase.from('backup_copie').delete().in('id', vecchie);
};

// Una copia automatica al giorno, al primo accesso
let fatto = false;
export const copiaGiornaliera = async () => {
  if (fatto) return;
  fatto = true;
  const { data, error } = await supabase.from('backup_copie').select('creato_il').order('creato_il', { ascending: false }).limit(1);
  if (error) return;
  const oggi = new Date().toDateString();
  if (data?.[0] && new Date(data[0].creato_il).toDateString() === oggi) return;
  try { await salvaCopia(); } catch (e) { console.error('Copia giornaliera non riuscita:', e); }
};

export const scaricaFile = (contenuto: unknown, nome: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(contenuto, null, 2)], { type: 'application/json' }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

export const scaricaCopiaSalvata = async (c: CopiaSalvata) => {
  const { data, error } = await supabase.from('backup_copie').select('dati').eq('id', c.id).single();
  if (error) throw error;
  scaricaFile(data.dati, `copia-gestionale-${c.creato_il.slice(0, 10)}.json`);
};
