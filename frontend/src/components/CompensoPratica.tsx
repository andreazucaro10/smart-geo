import React from 'react';
import { calcolaCompenso, type CompensoForm } from '../utils/compensoPratica';

const euro = (n: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' } as Intl.NumberFormatOptions).format(n);

const Campo: React.FC<{ label: string; value: string; onChange: (v: string) => void; testId: string }> = ({ label, value, onChange, testId }) => (
  <label className="block">
    <span className="mb-1 block text-xs font-medium text-ink-600 dark:text-gray-300">{label}</span>
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-400">€</span>
      <input type="number" step="0.01" min="0" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder="0,00" className="input pl-7 tabular-nums" data-testid={testId} />
    </div>
  </label>
);

const Riga: React.FC<{ label: string; valore: number; forte?: boolean; testId: string; colore?: string }> = ({ label, valore, forte, testId, colore = '' }) => (
  <div className={`flex items-center justify-between py-1.5 text-sm ${forte ? 'font-semibold text-ink-900 dark:text-white' : 'text-ink-600 dark:text-gray-300'}`}>
    <span>{label}</span>
    <span className={`tabular-nums ${colore}`} data-testid={testId}>{euro(valore)}</span>
  </div>
);

// Mini tabella compenso: onorario e spese, il resto si calcola da solo
export const CompensoPratica: React.FC<{ value: CompensoForm; onChange: (v: CompensoForm) => void; acconto: boolean; saldato: boolean; anno?: number }> = ({ value, onChange, acconto, saldato, anno }) => {
  const c = calcolaCompenso(value.onorario, value.spese_anticipate, anno);
  const accontoNum = acconto ? parseFloat(value.acconto_importo) || 0 : 0;
  const residuo = saldato ? 0 : Math.max(0, c.fatturato - accontoNum);
  const set = (k: keyof CompensoForm) => (v: string) => onChange({ ...value, [k]: v });
  return (
    <div className="mt-4 rounded-lg border border-ink-200 p-4 dark:border-gray-700" data-testid="compenso-pratica">
      <div className={`grid gap-3 ${acconto ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        <Campo label="Onorario" value={value.onorario} onChange={set('onorario')} testId="compenso-onorario" />
        <Campo label="Spese anticipate" value={value.spese_anticipate} onChange={set('spese_anticipate')} testId="compenso-spese" />
        {acconto && <Campo label="Acconto ricevuto" value={value.acconto_importo} onChange={set('acconto_importo')} testId="compenso-acconto" />}
      </div>
      <div className="mt-3 grid gap-x-8 border-t border-ink-100 pt-2 sm:grid-cols-2 dark:border-gray-700">
        <div>
          <Riga label="Cassa geometri" valore={c.cassa} testId="compenso-cassa" />
          <Riga label="Bolli" valore={c.bolli} testId="compenso-bolli" />
          <Riga label="Tasse stimate" valore={c.tasse} testId="compenso-tasse" />
        </div>
        <div>
          <Riga label="Totale fattura" valore={c.fatturato} forte testId="compenso-totale" />
          <Riga label="Netto guadagnato" valore={c.netto} forte colore="text-topo-600" testId="compenso-netto" />
          <Riga label="Da incassare" valore={residuo} testId="compenso-residuo" />
        </div>
      </div>
    </div>
  );
};
