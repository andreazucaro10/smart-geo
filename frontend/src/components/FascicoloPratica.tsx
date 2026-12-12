import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderOpen, Search, Unlink, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { cercaCollegabili, collegaPratiche, leggiMembro, membriFascicoli, scollegaPratica, SEZIONE_FASCICOLO, type Membro, type TabellaFascicolo } from '../utils/fascicoli';

// Pratiche del fascicolo e ricerca per collegarne altre dello stesso cliente
export const FascicoloPannello: React.FC<{ tabella: TabellaFascicolo; id: number; onCambio?: () => void }> = ({ tabella, id, onCambio }) => {
  const [io, setIo] = useState<Membro | null>(null);
  const [membri, setMembri] = useState<Membro[]>([]);
  const [testo, setTesto] = useState('');
  const [risultati, setRisultati] = useState<Awaited<ReturnType<typeof cercaCollegabili>>>([]);
  const navigate = useNavigate();

  const ricarica = async () => {
    const m = await leggiMembro(tabella, id);
    setIo(m);
    setMembri(m?.fascicolo ? (await membriFascicoli([m.fascicolo]))[m.fascicolo] || [] : []);
  };
  useEffect(() => { ricarica(); }, [tabella, id]);
  useEffect(() => {
    const t = setTimeout(() => { cercaCollegabili(testo).then((r) => setRisultati(r.filter((p) => !(p.tabella === tabella && p.id === id)))); }, 250);
    return () => clearTimeout(t);
  }, [testo]);

  const collega = async (p: { tabella: TabellaFascicolo; id: number }) => {
    try {
      await collegaPratiche({ tabella, id }, p);
      toast.success('Pratica aggiunta al fascicolo');
      setTesto(''); setRisultati([]);
      await ricarica(); onCambio?.();
    } catch { toast.error('Non \u00e8 stato possibile collegare le pratiche'); }
  };
  const togli = async () => {
    if (!io) return;
    await scollegaPratica(io);
    toast.success('Pratica tolta dal fascicolo');
    await ricarica(); onCambio?.();
  };
  const altri = membri.filter((m) => !(m.tabella === tabella && m.id === id));

  return (
    <div className="space-y-3" data-testid="fascicolo-pannello">
      {altri.length > 0 ? (
        <ul className="divide-y divide-ink-100 rounded-lg border border-ink-200 dark:divide-gray-700 dark:border-gray-700">
          {altri.map((m) => (
            <li key={`${m.tabella}-${m.id}`}>
              <button type="button" onClick={() => navigate(`${SEZIONE_FASCICOLO[m.tabella].rotta}?apri=${m.id}`)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-ink-50 dark:hover:bg-gray-700/50" data-testid={`fascicolo-membro-${m.tabella}-${m.id}`}>
                <FolderOpen className="h-4 w-4 shrink-0 text-ink-400" />
                <span className="w-32 shrink-0 text-xs text-ink-500">{SEZIONE_FASCICOLO[m.tabella].nome}</span>
                <span className="min-w-0 flex-1 truncate"><span className="font-medium text-ink-900 dark:text-white">{m.cliente}</span> <span className="text-ink-500">{m.immobile}</span></span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-xs text-ink-500">Questa pratica non fa parte di un fascicolo.</p>}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <input value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Collega un'altra pratica: cerca cliente o indirizzo..." className="input pl-9" data-testid="fascicolo-cerca" />
        {risultati.length > 0 && (
          <ul className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-ink-200 bg-white shadow-lg dark:border-gray-600 dark:bg-gray-800">
            {risultati.map((p) => (
              <li key={`${p.tabella}-${p.id}`}>
                <button type="button" onClick={() => collega(p)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-ink-50 dark:hover:bg-gray-700" data-testid={`fascicolo-risultato-${p.tabella}-${p.id}`}>
                  <span className="w-32 shrink-0 text-xs text-ink-500">{p.sezione}</span>
                  <span className="min-w-0 flex-1 truncate"><span className="font-medium text-ink-900 dark:text-white">{p.cliente}</span> <span className="text-ink-500">{p.immobile}</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {io?.fascicolo && (
        <button type="button" onClick={togli} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50" data-testid="fascicolo-togli"><Unlink className="h-3.5 w-3.5" /> Togli questa pratica dal fascicolo</button>
      )}
    </div>
  );
};

export const FascicoloModale: React.FC<{ tabella: TabellaFascicolo; id: number; titolo: string; onClose: () => void }> = ({ tabella, id, titolo, onClose }) => (
  <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={onClose} data-testid="fascicolo-modale">
    <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl dark:bg-gray-800" onClick={(e) => e.stopPropagation()}>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-semibold text-ink-900 dark:text-white">Fascicolo · {titolo}</h3>
        <button onClick={onClose} className="rounded p-1 text-ink-500 hover:bg-ink-100" data-testid="fascicolo-chiudi"><X className="h-5 w-5" /></button>
      </div>
      <FascicoloPannello tabella={tabella} id={id} onCambio={() => window.dispatchEvent(new Event('fascicoli-aggiornati'))} />
    </div>
  </div>
);

export const EtichettaFascicolo: React.FC<{ membri?: Membro[]; onClick: () => void; testId: string }> = ({ membri, onClick, testId }) => {
  if (!membri || membri.length < 2) return null;
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onClick(); }} onDoubleClick={(e) => e.stopPropagation()} className="ml-2 inline-flex shrink-0 items-center gap-1 rounded bg-ink-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-600 hover:bg-ink-200 dark:bg-gray-700 dark:text-gray-200" title={membri.map((m) => `${SEZIONE_FASCICOLO[m.tabella].nome}: ${m.cliente} ${m.immobile}`).join('\n')} data-testid={testId}>
      <FolderOpen className="h-3 w-3" /> <span className="etichetta-testo">Fascicolo · </span>{membri.length}
    </button>
  );
};
