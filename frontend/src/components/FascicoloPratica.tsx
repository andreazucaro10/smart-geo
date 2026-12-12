import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, FolderOpen, Plus, Search, Star, Unlink, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useImpostazioni } from '../services/impostazioni';
import { aggiungiFasi, cercaCollegabili, collegaPratiche, eFase, ePrincipale, impostaPrincipale, leggiMembro, membriFascicoli, scollegaPratica, SEZIONE_FASCICOLO, type Membro, type TabellaFascicolo } from '../utils/fascicoli';

// Pratiche del fascicolo e ricerca per collegarne altre dello stesso cliente
export const FascicoloPannello: React.FC<{ tabella: TabellaFascicolo; id: number; onCambio?: () => void }> = ({ tabella, id, onCambio }) => {
  const [io, setIo] = useState<Membro | null>(null);
  const [membri, setMembri] = useState<Membro[]>([]);
  const [testo, setTesto] = useState('');
  const [nuovaFase, setNuovaFase] = useState('');
  const [salvaFase, setSalvaFase] = useState(false);
  const [risultati, setRisultati] = useState<Awaited<ReturnType<typeof cercaCollegabili>>>([]);
  const navigate = useNavigate();
  useImpostazioni();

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
  const creaFase = async () => {
    const nome = nuovaFase.trim();
    if (!nome) return;
    setSalvaFase(true);
    try {
      await aggiungiFasi(id, [nome]);
      toast.success(`Fase «${nome}» aggiunta al fascicolo`);
      setNuovaFase('');
      await ricarica(); onCambio?.();
    } catch { toast.error('Non è stato possibile aggiungere la fase'); }
    finally { setSalvaFase(false); }
  };
  const rendiPrincipale = async () => {
    try { await impostaPrincipale(io!.fascicolo!, tabella, id); toast.success('Ora è la pratica principale del fascicolo'); }
    catch { toast.error('Salvataggio non riuscito'); }
  };

  return (
    <div className="space-y-3" data-testid="fascicolo-pannello">
      {altri.length > 0 ? (
        <ul className="divide-y divide-ink-100 rounded-lg border border-ink-200 dark:divide-gray-700 dark:border-gray-700">
          {altri.map((m) => (
            <li key={`${m.tabella}-${m.id}`}>
              <button type="button" onClick={() => navigate(`${SEZIONE_FASCICOLO[m.tabella].rotta}?apri=${m.id}`)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-ink-50 dark:hover:bg-gray-700/50" data-testid={`fascicolo-membro-${m.tabella}-${m.id}`}>
                <FolderOpen className="h-4 w-4 shrink-0 text-ink-400" />
                <span className="w-32 shrink-0 text-xs text-ink-500">{SEZIONE_FASCICOLO[m.tabella].nome}</span>
                <span className="min-w-0 flex-1 truncate"><span className="font-medium text-ink-900 dark:text-white">{m.cliente}</span> <span className="text-ink-500">{m.immobile}</span>{eFase(m.tabella, m.id) && m.note && <span className="ml-1 font-medium text-ink-700 dark:text-gray-200" data-testid={`fascicolo-fase-nome-${m.id}`}>· Fase: {m.note}</span>}</span>
                {ePrincipale(m.fascicolo, m.tabella, m.id) && <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-600"><Star className="h-3 w-3 fill-current" /> Principale</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-xs text-ink-500">Questa pratica non fa parte di un fascicolo.</p>}
      {io?.fascicolo && altri.length > 0 && (ePrincipale(io.fascicolo, tabella, id)
        ? <p className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600" data-testid="fascicolo-e-principale"><Star className="h-3.5 w-3.5 fill-current" /> Questa è la pratica principale: in tabella le altre stanno sotto, nel menu a tendina</p>
        : <button type="button" onClick={rendiPrincipale} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-ink-100 dark:text-gray-200 dark:hover:bg-gray-700" data-testid="fascicolo-rendi-principale"><Star className="h-3.5 w-3.5" /> Rendi questa la pratica principale</button>)}
      {tabella === 'comune_catasto' && (
        <div className="flex items-center gap-2" data-testid="fascicolo-nuova-fase">
          <input value={nuovaFase} onChange={(e) => setNuovaFase(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); creaFase(); } }} placeholder="Nuova fase, es. Autorizzazione paesaggistica" className="input flex-1" data-testid="fascicolo-nuova-fase-input" />
          <button type="button" onClick={creaFase} disabled={!nuovaFase.trim() || salvaFase} className="btn btn-secondary inline-flex shrink-0 items-center gap-1 text-xs disabled:opacity-50" data-testid="fascicolo-nuova-fase-aggiungi"><Plus className="h-3.5 w-3.5" /> Aggiungi fase</button>
        </div>
      )}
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

export const EtichettaFascicolo: React.FC<{ membri?: Membro[]; onClick: () => void; testId: string; aperto?: boolean; espandibile?: boolean }> = ({ membri, onClick, testId, aperto, espandibile }) => {
  if (!membri || membri.length < 2) return null;
  const elenco = membri.map((m) => `${SEZIONE_FASCICOLO[m.tabella].nome}: ${m.cliente} ${m.immobile}`).join('\n');
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onClick(); }} onDoubleClick={(e) => e.stopPropagation()} className={`ml-2 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-colors ${aperto ? 'bg-ink-800 text-white dark:bg-gray-200 dark:text-gray-900' : 'bg-ink-100 text-ink-600 hover:bg-ink-200 dark:bg-gray-700 dark:text-gray-200'}`} title={espandibile ? `${aperto ? 'Chiudi' : 'Apri'} il fascicolo\n${elenco}` : elenco} aria-expanded={espandibile ? !!aperto : undefined} data-testid={testId}>
      {espandibile ? <ChevronRight className={`h-3 w-3 transition-transform ${aperto ? 'rotate-90' : ''}`} /> : <FolderOpen className="h-3 w-3" />} <span className="etichetta-testo">Fascicolo · </span>{membri.length}
    </button>
  );
};
