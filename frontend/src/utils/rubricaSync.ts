import { supabase } from '../services/supabase';

type ContattoPratica = { nominativo: string; telefono: string | null; email: string | null; riferimento: string | null };

const normalizza = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const pulisci = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

const leggiTutto = async (tabella: string, campi: string, userId?: string) => {
  const righe: any[] = [];
  const pagina = 1000;
  for (let da = 0; ; da += pagina) {
    let query = supabase.from(tabella).select(campi).range(da, da + pagina - 1);
    if (userId) query = query.eq('user_id', userId);
    const { data, error } = await query;
    if (error) throw error;
    righe.push(...(data || []));
    if (!data || data.length < pagina) break;
  }
  return righe;
};

// Allinea la rubrica con i contatti inseriti in Comune/Catasto, APE e Varie
export const sincronizzaRubricaDaPratiche = async (): Promise<{ aggiunti: number; aggiornati: number }> => {
  const { data: { user } } = await supabase.auth.getUser();
  const campi = 'proprieta, proprieta2, telefono, telefono2, mail, committente';
  const leggiPratiche = async (tabella: string) => {
    try {
      return await leggiTutto(tabella, `${campi}, mail2`, user?.id);
    } catch {
      return await leggiTutto(tabella, campi, user?.id);
    }
  };
  const pratiche = [
    ...(await leggiPratiche('comune_catasto')),
    ...(await leggiPratiche('ape')),
    ...(await leggiPratiche('varie')),
  ];

  const daPratiche = new Map<string, ContattoPratica>();
  const aggiungi = (nome: string | null | undefined, telefono: string | null, email: string | null, riferimento: string | null) => {
    const nominativo = pulisci(nome);
    if (!nominativo) return;
    const chiave = normalizza(nominativo);
    const esistente = daPratiche.get(chiave);
    if (!esistente) {
      daPratiche.set(chiave, { nominativo: nominativo.replace(/\s+/g, ' '), telefono, email, riferimento });
      return;
    }
    esistente.telefono = esistente.telefono || telefono;
    esistente.email = esistente.email || email;
    esistente.riferimento = esistente.riferimento || riferimento;
  };

  pratiche.forEach((p) => {
    aggiungi(p.proprieta, pulisci(p.telefono), pulisci(p.mail), pulisci(p.committente));
    aggiungi(p.proprieta2, pulisci(p.telefono2), pulisci(p.mail2), pulisci(p.committente));
  });

  const rubrica = await leggiTutto('rubrica', 'id, nominativo, telefono, email, riferimento');
  const inRubrica = new Map<string, any>();
  rubrica.forEach((c) => c.nominativo && inRubrica.set(normalizza(c.nominativo), c));

  const nuovi: ContattoPratica[] = [];
  let aggiornati = 0;
  for (const [chiave, contatto] of daPratiche) {
    const esistente = inRubrica.get(chiave);
    if (!esistente) {
      if (contatto.telefono || contatto.email) nuovi.push(contatto);
      continue;
    }
    const update: Record<string, string> = {};
    if (!pulisci(esistente.telefono) && contatto.telefono) update.telefono = contatto.telefono;
    if (!pulisci(esistente.email) && contatto.email) update.email = contatto.email;
    if (!pulisci(esistente.riferimento) && contatto.riferimento) update.riferimento = contatto.riferimento;
    if (Object.keys(update).length === 0) continue;
    const { error } = await supabase.from('rubrica').update(update).eq('id', esistente.id);
    if (error) throw error;
    aggiornati++;
  }

  for (let i = 0; i < nuovi.length; i += 200) {
    const blocco = nuovi.slice(i, i + 200).map((c) => ({ ...c, disattivato: false }));
    const { error } = await supabase.from('rubrica').insert(blocco);
    if (error) throw error;
  }

  return { aggiunti: nuovi.length, aggiornati };
};

const escapeLike = (s: string) => s.replace(/[%_\\]/g, (c) => `\\${c}`);

const cercaContatto = async (nominativo: string) => {
  const { data, error } = await supabase
    .from('rubrica')
    .select('id, telefono, email, riferimento')
    .ilike('nominativo', escapeLike(nominativo))
    .limit(1);
  if (error) throw error;
  return data?.[0] || null;
};

const syncContatto = async (
  nome: string | null | undefined,
  telefono: string | null | undefined,
  mail: string | null | undefined,
  committente: string | null | undefined,
  aggiungi: boolean,
  vecchioNome?: string | null,
  nuovo = false
): Promise<void> => {
  const nominativo = pulisci(nome)?.replace(/\s+/g, ' ');
  if (!nominativo) return;

  try {
    const dati = { telefono: pulisci(telefono), email: pulisci(mail), riferimento: pulisci(committente) };
    const completa = async (contatto: any, extra: Record<string, string> = {}) => {
      const update: Record<string, string> = { ...extra };
      if (!pulisci(contatto.telefono) && dati.telefono) update.telefono = dati.telefono;
      if (!pulisci(contatto.email) && dati.email) update.email = dati.email;
      if (!pulisci(contatto.riferimento) && dati.riferimento) update.riferimento = dati.riferimento;
      if (Object.keys(update).length === 0) return;
      const { error } = await supabase.from('rubrica').update(update).eq('id', contatto.id);
      if (error) console.error('Errore aggiornamento contatto in rubrica:', error);
    };

    const existing = nuovo ? null : await cercaContatto(nominativo);
    // Contatto già presente: completa solo i campi vuoti
    if (existing) {
      await completa(existing);
      return;
    }

    // Nome cambiato nella pratica: rinomina il contatto esistente invece di crearne uno nuovo
    const vecchio = pulisci(vecchioNome)?.replace(/\s+/g, ' ');
    if (!nuovo && vecchio && normalizza(vecchio) !== normalizza(nominativo)) {
      const precedente = await cercaContatto(vecchio);
      if (precedente) {
        await completa(precedente, { nominativo });
        return;
      }
    }

    if (!aggiungi || (!dati.telefono && !dati.email)) return;
    const { error: insertError } = await supabase
      .from('rubrica')
      .insert([{ nominativo, ...dati, disattivato: false }]);

    if (insertError) {
      console.error('Errore creazione contatto in rubrica:', insertError);
    }
  } catch (error) {
    console.error('Errore sync rubrica:', error);
  }
};

type PraticaContatti = {
  proprieta?: string | null; telefono?: string | null; mail?: string | null;
  proprieta2?: string | null; telefono2?: string | null; mail2?: string | null;
  committente?: string | null;
};

// Proprietario 1 -> telefono/mail, Proprietario 2 -> telefono2/mail2.
// aggiungi: spunte «Aggiungi in rubrica» (nuovo1/nuovo2 = omonimo, crea comunque un nuovo contatto); precedente: la pratica prima della modifica
export const syncRubricaFromPratica = async (
  p: PraticaContatti,
  aggiungi: { p1: boolean; p2: boolean; nuovo1?: boolean; nuovo2?: boolean },
  precedente?: PraticaContatti | null
): Promise<void> => {
  await syncContatto(p.proprieta, p.telefono, p.mail, p.committente, aggiungi.p1, precedente?.proprieta, aggiungi.nuovo1);
  await syncContatto(p.proprieta2, p.telefono2, p.mail2, p.committente, aggiungi.p2, precedente?.proprieta2, aggiungi.nuovo2);
};


// Modifica in rubrica: riporta nome, telefono ed email nelle pratiche con quel proprietario (1 o 2)
export const propagaContattoAPratiche = async (
  vecchioNome: string,
  nuovo: { nominativo: string; telefono: string | null; email: string | null }
): Promise<number> => {
  const nome = vecchioNome.trim().replace(/[%_]/g, (c) => `\\${c}`);
  if (!nome) return 0;
  let aggiornate = 0;
  for (const tabella of ['comune_catasto', 'ape', 'varie']) {
    for (const [campoNome, campoTel, campoMail] of [['proprieta', 'telefono', 'mail'], ['proprieta2', 'telefono2', 'mail2']]) {
      const dati: Record<string, string> = { [campoNome]: nuovo.nominativo };
      if (nuovo.telefono) dati[campoTel] = nuovo.telefono;
      if (nuovo.email) dati[campoMail] = nuovo.email;
      const { data, error } = await supabase.from(tabella).update(dati).ilike(campoNome, nome).select('id');
      if (error) throw error;
      aggiornate += data?.length || 0;
    }
  }
  return aggiornate;
};
