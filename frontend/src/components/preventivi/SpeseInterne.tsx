import React from 'react';
import { Plus, Trash2, EyeOff } from 'lucide-react';
import { COLONNE_SPESE, rigaSpesaVuota, totaleRigaSpesa, type SpesaInterna } from '../../utils/preventivi';

const euro = (v: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(v);
const ETICHETTE: Record<typeof COLONNE_SPESE[number], string> = { comune: 'Comune', catasto: 'Catasto', regione: 'Regione', varie: 'Varie', tasse: 'Tasse' };

interface Props {
  righe: SpesaInterna[];
  onChange: (r: SpesaInterna[]) => void;
  perColonna: Record<typeof COLONNE_SPESE[number], number>;
  totale: number;
}

// Calcolo spese ad uso interno: non viene stampato nel PDF, nel preventivo compare solo il totale
export const SpeseInterne: React.FC<Props> = ({ righe, onChange, perColonna, totale }) => {
  const aggiorna = (i: number, campo: keyof SpesaInterna, valore: string) =>
    onChange(righe.map((r, k) => (k === i ? { ...r, [campo]: campo === 'descrizione' ? valore : parseFloat(valore) || 0 } : r)));

  return (
    <section className="rounded-xl border-2 border-dashed border-amber-300 bg-amber-50/50 p-4 dark:border-amber-700 dark:bg-amber-900/10" data-testid="preventivo-spese-interne">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <EyeOff className="h-4 w-4 text-amber-700" />
          <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">Calcolo spese · uso interno</h3>
          <span className="text-xs text-amber-800/80">Non compare nel PDF: al cliente arriva solo il totale come "Spese anticipate"</span>
        </div>
        <button type="button" onClick={() => onChange([...righe, rigaSpesaVuota()])} className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100" data-testid="spese-interne-aggiungi">
          <Plus className="h-3.5 w-3.5" /> Aggiungi riga
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-amber-900/70">
              <th className="py-1.5 pr-2 font-semibold">Descrizione</th>
              {COLONNE_SPESE.map((c) => <th key={c} className="w-24 px-1 py-1.5 text-right font-semibold">{ETICHETTE[c]}</th>)}
              <th className="w-24 px-1 py-1.5 text-right font-semibold">Totale</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {righe.length === 0 && (
              <tr><td colSpan={8} className="py-3 text-center text-xs text-amber-800/70">Nessuna spesa: aggiungi diritti, bolli, visure o altri costi da anticipare.</td></tr>
            )}
            {righe.map((r, i) => (
              <tr key={i} data-testid={`spesa-interna-riga-${i}`}>
                <td className="py-1 pr-2">
                  <input value={r.descrizione} onChange={(e) => aggiorna(i, 'descrizione', e.target.value)} placeholder="Es. Diritti di segreteria" className="input w-full py-1.5 text-sm" data-testid={`spesa-interna-descrizione-${i}`} />
                </td>
                {COLONNE_SPESE.map((c) => (
                  <td key={c} className="px-1 py-1">
                    <input type="number" step="0.01" min="0" value={r[c] || ''} onChange={(e) => aggiorna(i, c, e.target.value)} placeholder="0" className="input w-full py-1.5 text-right text-sm tabular-nums" data-testid={`spesa-interna-${c}-${i}`} />
                  </td>
                ))}
                <td className="px-1 py-1 text-right font-semibold tabular-nums">{euro(totaleRigaSpesa(r))}</td>
                <td className="py-1 text-right">
                  <button type="button" onClick={() => onChange(righe.filter((_, k) => k !== i))} className="text-red-500 hover:text-red-700" title="Rimuovi" data-testid={`spesa-interna-rimuovi-${i}`}><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
          {righe.length > 0 && (
            <tfoot>
              <tr className="border-t border-amber-300 font-semibold text-amber-950 dark:text-amber-100">
                <td className="py-2 pr-2 text-right text-xs uppercase tracking-wider">Totali</td>
                {COLONNE_SPESE.map((c) => <td key={c} className="px-1 py-2 text-right tabular-nums">{euro(perColonna[c])}</td>)}
                <td className="px-1 py-2 text-right tabular-nums" data-testid="spese-interne-totale">{euro(totale)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
};
