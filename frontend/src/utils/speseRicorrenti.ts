import { supabase } from '../services/supabase';
import { categoriaSpesa } from './tasseSync';

type SpesaBase = { descrizione?: string | null; data_scadenza?: string | null; created_at?: string | null };

// Anno in cui la spesa va pagata
export const annoSpesa = (s: SpesaBase) => {
  if (s.data_scadenza) return Number(s.data_scadenza.slice(0, 4));
  const m = /^[12]° acconto tasse maturate nell'anno (\d{4})$/.exec(s.descrizione || '');
  if (m) return Number(m[1]);
  return s.created_at ? Number(s.created_at.slice(0, 4)) : new Date().getFullYear();
};

const annoSuccessivo = (data: string) => {
  const md = data.slice(5) === '02-29' ? '02-28' : data.slice(5);
  return `${Number(data.slice(0, 4)) + 1}-${md}`;
};

// Ripropone nell'anno in corso i costi fissi dell'anno precedente
export const riproponiCostiFissi = async (userId: string) => {
  const anno = new Date().getFullYear();
  const { data, error } = await supabase.from('scadenze').select('*').eq('user_id', userId);
  if (error || !data) return;
  const fissi = data.filter((s) => categoriaSpesa(s) === 'fissi');
  const presenti = new Set(fissi.filter((s) => annoSpesa(s) === anno).map((s) => s.descrizione.trim().toLowerCase()));
  const nuovi = fissi
    .filter((s) => annoSpesa(s) === anno - 1 && !presenti.has(s.descrizione.trim().toLowerCase()))
    .map((s) => ({
      descrizione: s.descrizione,
      spese: s.spese,
      data_scadenza: s.data_scadenza ? annoSuccessivo(s.data_scadenza) : null,
      categoria: 'fissi',
      pagamento: false,
      pagamento_pronto: false,
      data_pagamento: null,
    }));
  if (nuovi.length > 0) await supabase.from('scadenze').insert(nuovi);
};
