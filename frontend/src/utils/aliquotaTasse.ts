import { supabase } from '../services/supabase';
import { cfg } from '../services/impostazioni';

export const aliquotaTasse = (anno: number) => {
  const f = cfg().fisco;
  return (anno >= f.annoCambio ? f.aliquotaDal : f.aliquotaFino) / 100;
};
export const coefficienteRedditivita = () => cfg().fisco.coefficiente / 100;
export const quotaCassa = () => cfg().fisco.cassa / 100;

const arrotonda = (n: number) => Math.round(n * 100) / 100;

// Riallinea tasse e guadagno netto delle fatture dal 2022 alla regola dell'aliquota per anno
export const riallineaTasseFatture = async (userId: string) => {
  const { data, error } = await supabase
    .from('fatture')
    .select('id, anno_fattura, onorario, spese, bolli, cassa_geometri, fatturato, tasse, guadagno_netto')
    .eq('user_id', userId)
    .gte('anno_fattura', 2022);
  if (error || !data) return 0;

  const daAggiornare = data
    .map((f) => {
      const onorario = Number(f.onorario) || 0;
      const bolli = Number(f.bolli) || 0;
      const tasse = arrotonda((onorario + bolli) * coefficienteRedditivita() * aliquotaTasse(f.anno_fattura));
      const guadagno = arrotonda(
        (Number(f.fatturato) || 0) - tasse - (Number(f.cassa_geometri) || 0) - bolli - (Number(f.spese) || 0)
      );
      const diverso =
        Math.abs((Number(f.tasse) || 0) - tasse) > 0.005 || Math.abs((Number(f.guadagno_netto) || 0) - guadagno) > 0.005;
      return diverso ? { id: f.id, tasse, guadagno_netto: guadagno } : null;
    })
    .filter(Boolean) as { id: number; tasse: number; guadagno_netto: number }[];

  await Promise.all(
    daAggiornare.map((u) =>
      supabase.from('fatture').update({ tasse: u.tasse, guadagno_netto: u.guadagno_netto }).eq('id', u.id).eq('user_id', userId)
    )
  );
  return daAggiornare.length;
};
