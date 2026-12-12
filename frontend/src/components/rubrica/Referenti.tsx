import React from 'react';
import { Plus, Trash2, UserRound } from 'lucide-react';

export interface Referente { nome: string; ruolo: string; telefono: string }

const RUOLI = ['Figlio/a', 'Nipote', 'Tutore', 'Delegato', 'Inquilino', 'Amministratore di sostegno', 'Coniuge'];

// Referenti che seguono le pratiche per conto del cliente (figli, nipoti, tutori...)
export const ReferentiEditor: React.FC<{ value: Referente[]; onChange: (v: Referente[]) => void }> = ({ value, onChange }) => {
  const set = (i: number, r: Partial<Referente>) => onChange(value.map((x, j) => (j === i ? { ...x, ...r } : x)));
  return (
    <div data-testid="referenti-editor">
      <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">Altri numeri utili</label>
      <p className="mb-2 text-xs text-ink-500">Figli, nipoti, tutori, delegati, inquilini... con il loro numero e chi sono per il cliente.</p>
      <datalist id="ruoli-referente">{RUOLI.map((r) => <option key={r} value={r} />)}</datalist>
      <div className="space-y-2">
        {value.map((r, i) => (
          <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border border-ink-200 p-2 sm:grid-cols-[1fr_10rem_10rem_auto] dark:border-gray-600">
            <input value={r.nome} onChange={(e) => set(i, { nome: e.target.value })} placeholder="Nome e cognome" className="input" data-testid={`referente-nome-${i}`} />
            <input value={r.ruolo} onChange={(e) => set(i, { ruolo: e.target.value })} placeholder="Chi è (es. inquilino)" list="ruoli-referente" className="input" data-testid={`referente-ruolo-${i}`} />
            <input value={r.telefono} onChange={(e) => set(i, { telefono: e.target.value })} placeholder="Telefono" type="tel" className="input" data-testid={`referente-telefono-${i}`} />
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="justify-self-end rounded p-2 text-ink-400 hover:bg-ink-100 hover:text-red-600" title="Elimina numero" data-testid={`referente-elimina-${i}`}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onChange([...value, { nome: '', ruolo: '', telefono: '' }])} className="mt-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-ink-100 dark:text-gray-200" data-testid="referente-aggiungi">
        <Plus className="h-3.5 w-3.5" /> Aggiungi numero
      </button>
    </div>
  );
};

export const ReferentiElenco: React.FC<{ referenti?: Referente[] | null; formatta: (t: string) => string }> = ({ referenti, formatta }) => {
  if (!referenti?.length) return null;
  return (
    <div className="mt-1.5 space-y-0.5" data-testid="referenti-elenco">
      {referenti.map((r, i) => (
        <div key={i} className="flex items-center gap-1.5 text-xs text-ink-500">
          <UserRound className="h-3.5 w-3.5 shrink-0 text-ink-400" />
          <span className="truncate">{r.nome}{r.ruolo ? ` (${r.ruolo})` : ''}</span>
          {r.telefono && <a href={`tel:${r.telefono}`} onClick={(e) => e.stopPropagation()} className="whitespace-nowrap text-blue-600 hover:text-blue-800 dark:text-blue-400">{formatta(r.telefono)}</a>}
        </div>
      ))}
    </div>
  );
};
