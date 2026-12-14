import { useState } from 'react';
import { Phone } from 'lucide-react';

type Dati = { telefono: string; mail: string };
type Richiesta = { nome: string; manca: { tel: boolean; mail: boolean }; resolve: (d: Partial<Dati> | null) => void };

// Nuova pratica con cliente senza telefono o e-mail: finestra nella videata per completarli o salvare senza
export const useContattiMancanti = () => {
  const [richiesta, setRichiesta] = useState<Richiesta | null>(null);
  const [dati, setDati] = useState<Dati>({ telefono: '', mail: '' });

  const chiedi = (nome?: string | null, telefono?: string | null, mail?: string | null): Promise<Partial<Dati> | null> => {
    const manca = { tel: !telefono?.trim(), mail: !mail?.trim() };
    if (!nome?.trim() || (!manca.tel && !manca.mail)) return Promise.resolve({});
    setDati({ telefono: '', mail: '' });
    return new Promise((resolve) => setRichiesta({ nome: nome.trim(), manca, resolve }));
  };
  const chiudi = (r: Partial<Dati> | null) => { richiesta?.resolve(r); setRichiesta(null); };

  const testo = richiesta ? [richiesta.manca.tel && 'il numero di telefono', richiesta.manca.mail && "l'indirizzo e-mail"].filter(Boolean).join(' e ') : '';
  const compilati = (richiesta?.manca.tel && dati.telefono.trim()) || (richiesta?.manca.mail && dati.mail.trim());
  const dialog = richiesta && (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" data-testid="contatti-mancanti-dialog">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-ink-200 bg-white p-6 shadow-xl dark:bg-ink-100">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100"><Phone className="h-5 w-5 text-amber-700" /></div>
          <h3 className="text-base font-semibold text-ink-900">Mancano dei contatti</h3>
        </div>
        <p className="text-sm text-ink-700">Il cliente <strong>{richiesta.nome}</strong> non ha {testo} registrato. Vuoi aggiungere questi dati alla rubrica?</p>
        {richiesta.manca.tel && <input value={dati.telefono} onChange={(e) => setDati({ ...dati, telefono: e.target.value })} placeholder="Telefono" className="input w-full" autoFocus data-testid="contatti-mancanti-telefono" />}
        {richiesta.manca.mail && <input type="email" value={dati.mail} onChange={(e) => setDati({ ...dati, mail: e.target.value })} placeholder="E-mail" className="input w-full" autoFocus={!richiesta.manca.tel} data-testid="contatti-mancanti-mail" />}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" onClick={() => chiudi(null)} className="btn btn-ghost" data-testid="contatti-mancanti-indietro">Torna alla scheda</button>
          <button type="button" onClick={() => chiudi({})} className="btn btn-ghost" data-testid="contatti-mancanti-salta">Salva senza</button>
          <button type="button" disabled={!compilati} onClick={() => chiudi({ ...(dati.telefono.trim() ? { telefono: dati.telefono.trim() } : {}), ...(dati.mail.trim() ? { mail: dati.mail.trim() } : {}) })} className="btn btn-primary disabled:opacity-50" data-testid="contatti-mancanti-aggiungi">Aggiungi e salva</button>
        </div>
      </div>
    </div>
  );
  return { chiedi, dialog };
};
