import { supabase } from '../services/supabase';

const SUFFISSO = '(da Contabilità)';

export const descrizioneTasse = (anno: number) => `Tasse maturate nell'anno ${anno} ${SUFFISSO}`;
export const isSpesaTasseAutomatica = (descrizione?: string | null) => !!descrizione?.endsWith(SUFFISSO);

// Allinea in Spese il totale tasse di Contabilità per l'anno in corso e i successivi
let inCorso: Promise<void> | null = null;

export const sincronizzaTasseInSpese = (userId: string): Promise<void> => {
  if (!inCorso) {
    inCorso = eseguiSync(userId).finally(() => { inCorso = null; });
  }
  return inCorso;
};

const eseguiSync = async (userId: string): Promise<void> => {
  const annoCorrente = new Date().getFullYear();

  const { data: fatture, error } = await supabase
    .from('fatture')
    .select('anno_fattura, tasse')
    .eq('user_id', userId)
    .gte('anno_fattura', annoCorrente);
  if (error) throw error;

  const totali = new Map<number, number>([[annoCorrente, 0]]);
  (fatture || []).forEach((f) => {
    totali.set(f.anno_fattura, (totali.get(f.anno_fattura) || 0) + (Number(f.tasse) || 0));
  });

  for (const [anno, totale] of totali) {
    const importo = Math.round(totale * 100) / 100;
    const descrizione = descrizioneTasse(anno);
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
      if (Number(esistente.spese) === importo) continue;
      const { error: errUpd } = await supabase.from('scadenze').update({ spese: importo }).eq('id', esistente.id).eq('user_id', userId);
      if (errUpd) throw errUpd;
    } else if (importo > 0) {
      const { error: errIns } = await supabase
        .from('scadenze')
        .insert([{ descrizione, spese: importo, pagamento: false, pagamento_pronto: false }]);
      if (errIns) throw errIns;
    }
  }
};
