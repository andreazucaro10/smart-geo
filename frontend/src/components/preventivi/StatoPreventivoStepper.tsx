import React from 'react';
import { Ban, Check, PencilLine, Send, X } from 'lucide-react';
import type { StatoPreventivo } from '../../utils/preventivi';

const PASSI: { id: StatoPreventivo; label: string; Icona: typeof Check; attivo: string }[] = [
  { id: 'bozza', label: 'Bozza', Icona: PencilLine, attivo: 'bg-white text-ink-800 shadow-sm ring-1 ring-ink-300 dark:bg-gray-600 dark:text-white' },
  { id: 'inviato', label: 'Inviato', Icona: Send, attivo: 'bg-[#e0f2fe] text-[#075985] shadow-sm ring-1 ring-[#7dd3fc] dark:bg-[#0c4a6e]/50 dark:text-[#bae6fd] dark:ring-[#0369a1]' },
  { id: 'accettato', label: 'Accettato', Icona: Check, attivo: 'bg-emerald-50 text-emerald-800 shadow-sm ring-1 ring-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200' },
  { id: 'rifiutato', label: 'Rifiutato', Icona: X, attivo: 'bg-red-50 text-red-700 shadow-sm ring-1 ring-red-300 dark:bg-red-900/40 dark:text-red-200' },
  { id: 'non_necessario', label: 'Non necessario', Icona: Ban, attivo: 'bg-ink-200 text-ink-700 shadow-sm ring-1 ring-ink-400 dark:bg-gray-600 dark:text-gray-100' },
];

interface Props {
  valore: StatoPreventivo;
  onChange: (v: StatoPreventivo) => void;
  testId: string;
}

export const StatoPreventivoStepper: React.FC<Props> = ({ valore, onChange, testId }) => (
  <div className="inline-flex max-w-full flex-wrap md:flex-nowrap items-center gap-0.5 rounded-lg bg-ink-100 p-0.5 dark:bg-gray-700" role="radiogroup" data-testid={testId}>
    {PASSI.map(({ id, label, Icona, attivo }) => {
      const selezionato = valore === id;
      return (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={selezionato}
          onClick={() => !selezionato && onChange(id)}
          title={label}
          aria-label={label}
          data-testid={`${testId}-${id}`}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150 ${
            selezionato ? attivo : 'text-ink-500 hover:bg-white/60 hover:text-ink-800 dark:text-gray-400 dark:hover:text-white'
          }`}
        >
          <Icona className="h-3.5 w-3.5" strokeWidth={id === 'accettato' ? 3 : 2} />
          {selezionato ? label : <span className="hidden 2xl:inline">{label}</span>}
        </button>
      );
    })}
  </div>
);
