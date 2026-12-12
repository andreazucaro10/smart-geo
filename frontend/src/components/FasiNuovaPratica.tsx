import React from 'react';
import { Plus, X } from 'lucide-react';

// Fasi da creare insieme alla nuova pratica (es. autorizzazione paesaggistica, titolo abilitativo)
export const FasiNuovaPratica: React.FC<{ fasi: string[]; onChange: (fasi: string[]) => void }> = ({ fasi, onChange }) => (
  <div className="space-y-2" data-testid="fasi-nuova-pratica">
    <p className="text-xs text-ink-500">
      Questa pratica sar&agrave; la principale (con onorario e pagamenti). Ogni fase diventa una pratica collegata nello stesso fascicolo, con gli stessi dati del cliente e stato e flag propri.
    </p>
    {fasi.map((f, i) => (
      <div key={i} className="flex items-center gap-2">
        <span className="w-6 shrink-0 text-right text-xs font-semibold text-ink-400">{i + 1}.</span>
        <input value={f} onChange={(e) => onChange(fasi.map((x, j) => (j === i ? e.target.value : x)))} placeholder="Nome della fase, es. Autorizzazione paesaggistica" className="input flex-1" autoFocus={i === fasi.length - 1 && !f} data-testid={`fase-input-${i}`} />
        <button type="button" onClick={() => onChange(fasi.filter((_, j) => j !== i))} className="rounded p-1.5 text-ink-400 hover:bg-ink-100 hover:text-red-600" title="Togli fase" data-testid={`fase-togli-${i}`}><X className="h-4 w-4" /></button>
      </div>
    ))}
    <button type="button" onClick={() => onChange([...fasi, ''])} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-ink-100 dark:text-gray-200 dark:hover:bg-gray-700" data-testid="fase-aggiungi">
      <Plus className="h-3.5 w-3.5" /> Aggiungi una fase
    </button>
  </div>
);
