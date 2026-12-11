import React from 'react';
import { calcolaTotali, STATI_PREVENTIVO, type Preventivo, type StatoPreventivo } from '../../utils/preventivi';

const PUNTO: Record<StatoPreventivo, string> = { bozza: 'bg-ink-400', inviato: 'bg-[#0284c7]', accettato: 'bg-emerald-500', rifiutato: 'bg-red-500', non_necessario: 'bg-ink-300' };
const euro = (v: number) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v);

export const ReportPreventivi: React.FC<{ lista: Preventivo[]; filtro: StatoPreventivo | ''; onFiltro: (s: StatoPreventivo | '') => void }> = ({ lista, filtro, onFiltro }) => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" data-testid="report-preventivi">
    {[{ id: '' as const, label: 'Totale' }, ...STATI_PREVENTIVO].map((s) => {
      const gruppo = s.id ? lista.filter((p) => p.stato === s.id) : lista;
      const attivo = filtro === s.id;
      return (
        <button key={s.id || 'tutti'} onClick={() => onFiltro(attivo ? '' : s.id)} className={`card text-left transition-shadow hover:shadow-md ${attivo && s.id ? 'ring-2 ring-ink-900 dark:ring-gray-300' : ''}`} data-testid={`report-preventivi-${s.id || 'totale'}`}>
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${s.id ? PUNTO[s.id] : 'bg-ink-900 dark:bg-white'}`} />
            <span className="text-sm font-semibold text-ink-800 dark:text-gray-100">{s.label}</span>
          </div>
          <div className="mt-3 text-3xl font-bold tabular-nums text-ink-900 dark:text-white" data-testid={`report-preventivi-${s.id || 'totale'}-conteggio`}>{gruppo.length}</div>
          <div className="mt-2 border-t border-ink-100 pt-2 text-xs tabular-nums text-ink-500 dark:border-gray-700" data-testid={`report-preventivi-${s.id || 'totale'}-importo`}>{euro(gruppo.reduce((t, p) => t + calcolaTotali(p).totale, 0))}</div>
        </button>
      );
    })}
  </div>
);
