import React from 'react';
import { TrendingUp } from 'lucide-react';
import { Riquadro, euro } from './Widgets';
import type { VoceIncasso } from './IncassiInArrivo';

// Previsione dell'anno: fatture già emesse + quanto devono ancora pagare le pratiche non saldate
export const PrevisioneAnno: React.FC<{ anno: number; fatturato: number; onorario: number; netto: number; incassi: VoceIncasso[] | null }> = ({ anno, fatturato, onorario, netto, incassi }) => {
  if (!incassi) return null;
  // Gli importi personalizzati contano solo nel guadagno previsto, non in fatturato e onorario
  const arrivo = (k: 'lordo' | 'onorario' | 'netto') => incassi.filter((v) => k === 'netto' || !v.personalizzato).reduce((t, v) => t + v[k], 0);
  const righe = [
    { k: 'fatturato', label: 'Fatturato', fatto: fatturato, futuro: arrivo('lordo') },
    { k: 'onorario', label: 'Onorario', fatto: onorario, futuro: arrivo('onorario') },
    { k: 'netto', label: 'Guadagno netto', fatto: netto, futuro: arrivo('netto') },
  ];
  return (
    <Riquadro titolo={`Previsione ${anno}`} sottotitolo="Quanto hai già fatturato quest'anno più gli incassi in arrivo dai clienti" icona={TrendingUp} testId="previsione-anno">
      <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-3">
        {righe.map((r, i) => {
          const totale = r.fatto + r.futuro;
          const quota = totale ? (r.fatto / totale) * 100 : 0;
          return (
            <div key={r.k} className={`rounded-lg px-4 py-3 ${i === 0 ? 'bg-ink-900 text-white dark:bg-gray-700' : 'border border-ink-200 dark:border-gray-700'}`} data-testid={`previsione-${r.k}`}>
              <div className={`text-xs ${i === 0 ? 'opacity-70' : 'text-ink-500'}`}>{r.label} previsto</div>
              <div className={`text-2xl font-bold tabular-nums ${i === 0 ? '' : 'text-ink-900 dark:text-white'}`} data-testid={`previsione-${r.k}-totale`}>{euro(totale, 2)}</div>
              <div className={`mt-2 h-1.5 overflow-hidden rounded-full ${i === 0 ? 'bg-white/20' : 'bg-ink-100 dark:bg-gray-700'}`}>
                <div className={`h-full rounded-full ${i === 0 ? 'bg-white' : 'bg-ink-700 dark:bg-gray-300'}`} style={{ width: `${quota}%` }} />
              </div>
              <div className={`mt-1.5 flex justify-between text-xs tabular-nums ${i === 0 ? 'opacity-80' : 'text-ink-500'}`}>
                <span>Attualmente {euro(r.fatto, 2)}</span><span>In arrivo {euro(r.futuro, 2)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </Riquadro>
  );
};
