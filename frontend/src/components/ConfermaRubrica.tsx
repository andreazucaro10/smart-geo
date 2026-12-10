import { useState } from 'react';
import { BookUser } from 'lucide-react';
import { supabase } from '../services/supabase';
import type { ContattiValori, RubricaFlags } from './ContattiPratica';

type Esistente = { telefono: string | null; email: string | null };
type Candidato = { n: 1 | 2; nome: string; esistente: Esistente | null };
export type SceltaRubrica = RubricaFlags & { nuovo1?: boolean; nuovo2?: boolean };
type Richiesta = { candidati: Candidato[]; flags: RubricaFlags; resolve: (f: SceltaRubrica | null) => void };
// aggiungi = nome nuovo da aggiungere; stesso / diverso = nome già in rubrica
type Risposta = 'aggiungi' | 'non_aggiungere' | 'stesso' | 'diverso';

const chiave = (n: 1 | 2) => (n === 1 ? 'p1' : 'p2');
const escapeLike = (s: string) => s.replace(/[%_\\]/g, (c) => `\\${c}`);

const cercaInRubrica = async (nome: string): Promise<Esistente | null | undefined> => {
  const { data, error } = await supabase.from('rubrica').select('telefono, email').ilike('nominativo', escapeLike(nome)).limit(1);
  if (error) return undefined;
  return data?.[0] || null;
};

// Alla creazione: chiede se aggiungere un nome nuovo e, se il nome esiste già, se è la stessa persona
export const useConfermaRubrica = () => {
  const [richiesta, setRichiesta] = useState<Richiesta | null>(null);
  const [risposte, setRisposte] = useState<Record<string, Risposta>>({});

  const chiedi = async (v: Pick<ContattiValori, 'proprieta' | 'proprieta2' | 'telefono' | 'mail' | 'telefono2' | 'mail2'>, flags: RubricaFlags): Promise<SceltaRubrica | null> => {
    const candidati: Candidato[] = [];
    // Senza telefono né mail il contatto non va in rubrica: nessuna domanda
    const contatti: [1 | 2, string, string, string][] = [[1, v.proprieta, v.telefono, v.mail], [2, v.proprieta2, v.telefono2, v.mail2]];
    for (const [n, nome, tel, mail] of contatti) {
      const pulito = (nome || '').trim();
      if (!pulito || (!(tel || '').trim() && !(mail || '').trim())) continue;
      const esistente = await cercaInRubrica(pulito);
      if (esistente === undefined) continue;
      if (esistente || !flags[chiave(n)]) candidati.push({ n, nome: pulito, esistente });
    }
    if (candidati.length === 0) return flags;
    return new Promise((resolve) => {
      setRisposte(Object.fromEntries(candidati.map((c) => [chiave(c.n), c.esistente ? 'stesso' : 'aggiungi'])));
      setRichiesta({ candidati, flags, resolve });
    });
  };

  const chiudi = (risultato: SceltaRubrica | null) => {
    richiesta?.resolve(risultato);
    setRichiesta(null);
  };

  const conferma = () => {
    if (!richiesta) return;
    const finali: SceltaRubrica = { ...richiesta.flags };
    richiesta.candidati.forEach((c) => {
      const r = risposte[chiave(c.n)];
      finali[chiave(c.n)] = r === 'aggiungi' || r === 'diverso' || (r === 'stesso' && richiesta.flags[chiave(c.n)]);
      if (r === 'diverso') finali[c.n === 1 ? 'nuovo1' : 'nuovo2'] = true;
    });
    chiudi(finali);
  };

  const opzione = (c: Candidato, valore: Risposta, testo: string) => (
    <label className="flex items-center gap-2 text-sm text-ink-700 dark:text-gray-200 cursor-pointer">
      <input
        type="radio"
        name={`rubrica-${c.n}`}
        checked={risposte[chiave(c.n)] === valore}
        onChange={() => setRisposte((s) => ({ ...s, [chiave(c.n)]: valore }))}
        className="w-4 h-4 accent-ink-800"
        data-testid={`conferma-rubrica-${c.n}-${valore}`}
      />
      {testo}
    </label>
  );

  const dialog = richiesta && (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" data-testid="conferma-rubrica-dialog">
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-ink-100 border border-ink-200 shadow-xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-ink-100 flex items-center justify-center">
            <BookUser className="w-5 h-5 text-ink-700" />
          </div>
          <h3 className="text-lg font-bold text-ink-700">Rubrica</h3>
        </div>
        <div className="space-y-3">
          {richiesta.candidati.map((c) => (
            <div key={c.n} className="space-y-2 rounded-md border border-ink-200 px-3 py-3" data-testid={`conferma-rubrica-${c.n}`}>
              <p className="text-sm text-ink-700">
                <span className="text-ink-500">Proprietario {c.n}:</span> <strong>{c.nome}</strong>
              </p>
              {c.esistente ? (
                <>
                  <p className="text-xs text-ink-500" data-testid={`conferma-rubrica-${c.n}-esistente`}>
                    In rubrica c'è già un contatto con questo nome
                    {(c.esistente.telefono || c.esistente.email) && ` (${[c.esistente.telefono, c.esistente.email].filter(Boolean).join(' · ')})`}.
                  </p>
                  {opzione(c, 'stesso', 'È la stessa persona')}
                  {opzione(c, 'diverso', 'È una persona diversa: aggiungila come nuovo contatto')}
                </>
              ) : (
                <>
                  <p className="text-xs text-ink-500">Non è in rubrica e non hai spuntato la casella.</p>
                  {opzione(c, 'aggiungi', 'Aggiungi in rubrica')}
                  {opzione(c, 'non_aggiungere', 'Non aggiungere')}
                </>
              )}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" onClick={() => chiudi(null)} className="btn btn-ghost" data-testid="conferma-rubrica-annulla">
            Torna alla pratica
          </button>
          <button type="button" onClick={conferma} className="btn btn-primary" data-testid="conferma-rubrica-salva">
            Salva pratica
          </button>
        </div>
      </div>
    </div>
  );

  return { chiedi, dialog };
};
