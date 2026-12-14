import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { RotateCcw, Trash2, Search } from 'lucide-react';
import { eliminaPerSempre, GIORNI_CESTINO, leggiCestino, ripristina, SEZIONI_CESTINO, svuotaCestino, type VoceCestino } from '../utils/cestino';

const giorniRimasti = (d: string) => Math.max(0, GIORNI_CESTINO - Math.floor((Date.now() - new Date(d).getTime()) / 86400000));

const SQL = `create table if not exists cestino (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  tabella text not null,
  record_id text not null,
  titolo text,
  dati jsonb not null,
  eliminato_il timestamptz not null default now()
);
alter table cestino enable row level security;
create policy "cestino_proprio" on cestino for all using (user_id = auth.uid()) with check (user_id = auth.uid());`;

export const Cestino: React.FC = () => {
  const [voci, setVoci] = useState<VoceCestino[] | null | undefined>(undefined);
  const [sezione, setSezione] = useState('');
  const [cerca, setCerca] = useState('');
  const [conferma, setConferma] = useState(false);
  const carica = () => { leggiCestino().then(setVoci); };
  useEffect(() => { carica(); }, []);

  const recupera = async (v: VoceCestino) => {
    try { await ripristina(v); toast.success('Elemento ripristinato'); carica(); }
    catch { toast.error('Ripristino non riuscito: forse esiste già un elemento uguale'); }
  };
  const cancella = async (v: VoceCestino) => {
    if (!confirm(`Eliminare per sempre «${v.titolo || SEZIONI_CESTINO[v.tabella]?.nome}»? Non sarà più recuperabile.`)) return;
    const { error } = await eliminaPerSempre(v.id);
    if (error) toast.error('Eliminazione non riuscita'); else { toast.success('Eliminato per sempre'); carica(); }
  };

  const svuota = async () => {
    setConferma(false);
    const { error } = await svuotaCestino();
    if (error) toast.error('Svuotamento non riuscito'); else { toast.success('Cestino svuotato'); carica(); }
  };

  if (voci === null) return (
    <div className="card space-y-3 p-6" data-testid="cestino-da-attivare">
      <h1 className="text-2xl font-bold text-ink-900 dark:text-white">Cestino</h1>
      <p className="text-sm text-ink-600">Il cestino va attivato una volta nel database: su Supabase apri SQL Editor, incolla queste righe e premi Run.</p>
      <pre className="overflow-x-auto rounded-lg bg-ink-900 p-4 text-xs text-white">{SQL}</pre>
    </div>
  );

  const filtrate = (voci || []).filter((v) => (!sezione || v.tabella === sezione) && (!cerca || v.titolo?.toLowerCase().includes(cerca.toLowerCase())));
  return (
    <div className="space-y-6" data-testid="cestino">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-900 dark:text-white">Cestino</h1>
          <p className="mt-1 text-sm text-ink-500">Pratiche, clienti, documenti e attività eliminati. Restano qui {GIORNI_CESTINO} giorni, poi si cancellano per sempre.</p>
        </div>
        <button type="button" onClick={() => setConferma(true)} disabled={!voci?.length} className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-40 dark:bg-gray-800" data-testid="cestino-svuota"><Trash2 className="h-4 w-4" /> Svuota cestino</button>
      </div>
      {conferma && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-testid="cestino-svuota-conferma">
          <div className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
            <h2 className="text-lg font-semibold text-ink-900 dark:text-white">Svuotare il cestino?</h2>
            <p className="text-sm text-ink-600">Verranno eliminati per sempre tutti i {voci?.length} elementi presenti. Non sarà più possibile recuperarli.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConferma(false)} className="btn btn-ghost" data-testid="cestino-svuota-annulla">Annulla</button>
              <button type="button" onClick={svuota} className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700" data-testid="cestino-svuota-ok"><Trash2 className="h-4 w-4" /> Elimina tutto per sempre</button>
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="Cerca nel cestino" className="input w-full pl-9" data-testid="cestino-cerca" />
        </div>
        {[['', 'Tutto'], ...Object.entries(SEZIONI_CESTINO).map(([k, s]) => [k, s.nome])].map(([k, n]) => (
          <button key={k} type="button" onClick={() => setSezione(k)} className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${sezione === k ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'}`} data-testid={`cestino-filtro-${k || 'tutto'}`}>{n}</button>
        ))}
      </div>
      <div className="card overflow-hidden">
        {voci === undefined ? <p className="p-6 text-sm text-ink-500">Caricamento…</p> : filtrate.length === 0 ? <p className="p-6 text-sm text-ink-500" data-testid="cestino-vuoto">Il cestino è vuoto.</p> : (
          <ul className="divide-y divide-ink-100 dark:divide-gray-700">
            {filtrate.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 px-5 py-3" data-testid={`cestino-voce-${v.id}`}>
                <span className="w-52 shrink-0 text-xs text-ink-500">{SEZIONI_CESTINO[v.tabella]?.nome || v.tabella}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-900 dark:text-white">{v.titolo || '(senza nome)'}</span>
                <span className="text-xs tabular-nums text-ink-500">Eliminato il {new Date(v.eliminato_il).toLocaleDateString('it-IT')} · ancora {giorniRimasti(v.eliminato_il)} gg</span>
                <button type="button" onClick={() => recupera(v)} className="btn btn-primary inline-flex items-center gap-1.5 text-xs" data-testid={`cestino-ripristina-${v.id}`}><RotateCcw className="h-3.5 w-3.5" /> Ripristina</button>
                <button type="button" onClick={() => cancella(v)} className="rounded p-2 text-ink-400 hover:bg-red-50 hover:text-red-600" title="Elimina per sempre" data-testid={`cestino-elimina-${v.id}`}><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
