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

type SpesaFissa = SpesaBase & { descrizione: string; spese: number };

// Copia i costi fissi in ogni anno, dal primo registrato fino all'anno successivo a quello in corso
export const riproponiCostiFissi = async (userId: string) => {
  const ultimoAnno = new Date().getFullYear() + 1;
  const { data, error } = await supabase.from('scadenze').select('*').eq('user_id', userId);
  if (error || !data) return;
  const fissi: SpesaFissa[] = data.filter((s) => categoriaSpesa(s) === 'fissi');
  if (fissi.length === 0) return;
  const chiave = (s: SpesaFissa) => s.descrizione.trim().toLowerCase();
  const nuovi: (SpesaFissa & Record<string, unknown>)[] = [];
  for (let anno = Math.min(...fissi.map(annoSpesa)) + 1; anno <= ultimoAnno; anno++) {
    const tutti = [...fissi, ...nuovi];
    const presenti = new Set(tutti.filter((s) => annoSpesa(s) === anno).map(chiave));
    tutti
      .filter((s) => annoSpesa(s) === anno - 1 && !presenti.has(chiave(s)))
      .forEach((s) => nuovi.push({
        descrizione: s.descrizione,
        spese: s.spese,
        data_scadenza: s.data_scadenza ? annoSuccessivo(s.data_scadenza) : `${anno}-12-31`,
        categoria: 'fissi',
        pagamento: false,
        pagamento_pronto: false,
        data_pagamento: null,
      }));
  }
  if (nuovi.length > 0) await supabase.from('scadenze').insert(nuovi);
};
