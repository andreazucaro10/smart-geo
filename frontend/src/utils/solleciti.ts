import { supabase } from '../services/supabase';

const GIORNI = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const dataLocale = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

let inCorso = false;

// Crea in agenda (categoria Contabilità) il sollecito delle fatture non incassate da 7 giorni
export const creaSolleciti = async (userId: string) => {
  if (inCorso) return;
  inCorso = true;
  try {
    const limite = new Date(Date.now() - 7 * 86400000).toISOString();
    const { data: fatture, error } = await supabase.from('fatture').select('id, numero_fattura, anno_fattura, data_creazione')
      .eq('user_id', userId).eq('incassata', false).is('sollecito_task_id', null).lte('data_creazione', limite);
    if (error || !fatture?.length) return;
    const { data: categorie } = await supabase.from('planner_categories').select('id, name, slug');
    let categoria = (categorie || []).find((c) => /contabil/i.test(`${c.slug} ${c.name}`));
    if (!categoria) {
      const { data } = await supabase.from('planner_categories').insert({ name: 'Contabilità', slug: 'contabilita', color: '#0f766e', order_position: (categorie || []).length, user_id: userId }).select('id, name, slug').single();
      if (!data) return;
      categoria = data;
    }
    for (const f of fatture) {
      const scadenza = new Date(new Date(f.data_creazione).getTime() + 7 * 86400000);
      if (scadenza.getDay() === 0) scadenza.setDate(scadenza.getDate() + 1);
      const lunedi = new Date(scadenza);
      lunedi.setDate(scadenza.getDate() - ((scadenza.getDay() + 6) % 7));
      const { data: task } = await supabase.from('planner_tasks').insert({
        description: `Sollecito fattura numero ${f.numero_fattura}${f.anno_fattura ? `/${f.anno_fattura}` : ''}`,
        category: categoria.id, day: GIORNI[(scadenza.getDay() + 6) % 7], week_start_date: dataLocale(lunedi), order_position: 999, user_id: userId,
      }).select('id').single();
      if (task) await supabase.from('fatture').update({ sollecito_task_id: task.id }).eq('id', f.id);
    }
  } finally {
    inCorso = false;
  }
};
