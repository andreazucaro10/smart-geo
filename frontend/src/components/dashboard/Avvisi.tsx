import React, { useEffect, useState } from 'react';
import { BellRing, Check, Plus, RotateCcw, Archive } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../../services/supabase';
import { cfg } from '../../services/impostazioni';

interface Avviso { id: number; testo: string; created_at: string; dismesso_il: string | null }
const data = (d: string) => new Date(d).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });

// Dal 28 marzo, se la polizza non è ancora stata rinnovata, crea una volta l'avviso per aggiornarla
const avvisoPolizza = async (righe: Avviso[]) => {
  const oggi = new Date(), anno = oggi.getFullYear();
  if (oggi < new Date(anno, 2, 28) || cfg().polizza.al > `${anno}-03-31`) return false;
  const testo = `Polizza ${anno}: aggiorna il numero della polizza assicurativa nelle Lettere d’incarico (scade il 31/03/${anno})`;
  if (righe.some((a) => a.testo.startsWith(`Polizza ${anno}:`))) return false;
  return !(await supabase.from('avvisi').insert({ testo })).error;
};

// Promemoria personali: si scrivono a mano, si dismettono e restano in archivio
export const Avvisi: React.FC = () => {
  const [avvisi, setAvvisi] = useState<Avviso[] | null>(null);
  const [manca, setManca] = useState(false);
  const [testo, setTesto] = useState('');
  const [archivio, setArchivio] = useState(false);

  const carica = async () => {
    const { data: righe, error } = await supabase.from('avvisi').select('id, testo, created_at, dismesso_il').order('created_at', { ascending: false });
    if (error) { setManca(true); setAvvisi([]); return; }
    if (await avvisoPolizza(righe as Avviso[])) return carica();
    setAvvisi(righe as Avviso[]);
  };
  useEffect(() => { carica(); }, []);

  const aggiungi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testo.trim()) return;
    const { error } = await supabase.from('avvisi').insert({ testo: testo.trim() });
    if (error) return toast.error('Avviso non salvato');
    setTesto('');
    carica();
  };
  const segna = async (a: Avviso, dismesso: boolean) => {
    const { error } = await supabase.from('avvisi').update({ dismesso_il: dismesso ? new Date().toISOString() : null }).eq('id', a.id);
    if (error) return toast.error('Operazione non riuscita');
    toast.success(dismesso ? 'Avviso archiviato' : 'Avviso riattivato');
    carica();
  };

  if (!avvisi || manca) return null;
  const attivi = avvisi.filter((a) => !a.dismesso_il);
  const dismessi = avvisi.filter((a) => a.dismesso_il);
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-900/20" data-testid="avvisi">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 px-5 py-3 dark:border-amber-800">
        <span className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200"><BellRing className="h-5 w-5" /> Avvisi {attivi.length > 0 && `(${attivi.length})`}</span>
        <button onClick={() => setArchivio(!archivio)} className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 hover:underline dark:text-amber-200" data-testid="avvisi-archivio-toggle">
          <Archive className="h-3.5 w-3.5" /> {archivio ? 'Nascondi archivio' : `Archivio (${dismessi.length})`}
        </button>
      </div>
      {attivi.length > 0 && (
        <ul className="divide-y divide-amber-200 dark:divide-amber-800">
          {attivi.map((a) => (
            <li key={a.id} className="flex items-start gap-3 px-5 py-2.5" data-testid={`avviso-${a.id}`}>
              <span className="min-w-0 flex-1 whitespace-pre-wrap text-sm font-medium text-amber-950 dark:text-amber-100">{a.testo}<span className="ml-2 text-xs font-normal text-amber-700 dark:text-amber-300">{data(a.created_at)}</span></span>
              <button onClick={() => segna(a, true)} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100 dark:text-amber-200" data-testid={`avviso-dismetti-${a.id}`}><Check className="h-3.5 w-3.5" /> Dismetti</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={aggiungi} className="flex gap-2 border-t border-amber-200 px-5 py-3 dark:border-amber-800">
        <input value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Scrivi un nuovo avviso..." className="input flex-1 bg-white" data-testid="avviso-nuovo-testo" />
        <button type="submit" disabled={!testo.trim()} className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50" data-testid="avviso-aggiungi"><Plus className="h-4 w-4" /> Aggiungi</button>
      </form>
      {archivio && (
        <ul className="divide-y divide-amber-200/70 border-t border-amber-200 bg-white/50 dark:divide-amber-800 dark:border-amber-800 dark:bg-transparent" data-testid="avvisi-archivio">
          {dismessi.length === 0 ? <li className="px-5 py-2.5 text-xs text-ink-500">Nessun avviso archiviato.</li> : dismessi.map((a) => (
            <li key={a.id} className="flex items-start gap-3 px-5 py-2" data-testid={`avviso-archiviato-${a.id}`}>
              <span className="min-w-0 flex-1 whitespace-pre-wrap text-sm text-ink-500 line-through decoration-ink-300">{a.testo}</span>
              <span className="shrink-0 text-xs text-ink-500">dismesso il {data(a.dismesso_il!)}</span>
              <button onClick={() => segna(a, false)} className="shrink-0 rounded p-1 text-ink-500 hover:bg-ink-100" title="Riattiva" data-testid={`avviso-riattiva-${a.id}`}><RotateCcw className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
