import { supabase } from '../services/supabase';

type Riga = Record<string, any>;
const nome = (r: Riga) => r.proprieta || r.committente || r.nominativo || r.cliente || '';
export const SEZIONI_CESTINO: Record<string, { nome: string; rotta: string; titolo: (r: Riga) => string }> = {
  comune_catasto: { nome: 'Pratiche comunali e catastali', rotta: '/comune-catasto', titolo: (r) => [nome(r), [r.indirizzo, r.citta].filter(Boolean).join(', ')].filter(Boolean).join(' · ') },
  ape: { nome: 'Attestati di prestazione energetica', rotta: '/ape', titolo: (r) => [nome(r), [r.indirizzo, r.citta].filter(Boolean).join(', ')].filter(Boolean).join(' · ') },
  varie: { nome: 'Pratiche varie', rotta: '/varie', titolo: (r) => [nome(r), [r.indirizzo, r.citta].filter(Boolean).join(', ')].filter(Boolean).join(' · ') },
  rubrica: { nome: 'Rubrica', rotta: '/rubrica', titolo: (r) => [r.nominativo, r.telefono].filter(Boolean).join(' · ') },
  fatture: { nome: 'Fatture', rotta: '/contabilita', titolo: (r) => [`Fattura ${r.numero_fattura ?? ''}${r.anno_fattura ? `/${r.anno_fattura}` : ''}`, r.fatturato != null ? `${Number(r.fatturato).toFixed(2).replace('.', ',')} €` : ''].filter(Boolean).join(' · ') },
  scadenze: { nome: 'Spese', rotta: '/spese', titolo: (r) => [r.descrizione, r.spese != null ? `${Number(r.spese).toFixed(2).replace('.', ',')} €` : '', r.data_scadenza].filter(Boolean).join(' · ') },
  preventivi: { nome: 'Preventivi', rotta: '/preventivi', titolo: (r) => [`Preventivo n° ${r.numero}`, (r.cliente || '').split('\n')[0]].filter(Boolean).join(' · ') },
  planner_tasks: { nome: 'Agenda', rotta: '/planner', titolo: (r) => [r.description, r.week_start_date].filter(Boolean).join(' · ') },
};
export const GIORNI_CESTINO = 30;

// Copia la riga nel cestino e poi la elimina; se il cestino non esiste ancora elimina come prima
export const eliminaConCestino = async (tabella: string, id: number | string) => {
  const { data: riga, error: e1 } = await supabase.from(tabella).select('*').eq('id', id).single();
  if (e1) return { error: e1 };
  const { error: e2 } = await supabase.from('cestino').insert({ tabella, record_id: String(id), titolo: SEZIONI_CESTINO[tabella]?.titolo(riga) || '', dati: riga });
  if (e2 && !/cestino/.test(e2.message)) return { error: e2 };
  return supabase.from(tabella).delete().eq('id', id);
};

export interface VoceCestino { id: number; tabella: string; record_id: string; titolo: string; eliminato_il: string; dati: Riga }
export const leggiCestino = async (): Promise<VoceCestino[] | null> => {
  const limite = new Date(Date.now() - GIORNI_CESTINO * 86400000).toISOString();
  await supabase.from('cestino').delete().lt('eliminato_il', limite);
  const { data, error } = await supabase.from('cestino').select('*').order('eliminato_il', { ascending: false });
  return error ? null : data;
};

export const ripristina = async (v: VoceCestino) => {
  const { error } = await supabase.from(v.tabella).insert(v.dati);
  if (error) throw error;
  await supabase.from('cestino').delete().eq('id', v.id);
};

export const eliminaPerSempre = (id: number) => supabase.from('cestino').delete().eq('id', id);
export const svuotaCestino = () => supabase.from('cestino').delete().gte('id', 0);
