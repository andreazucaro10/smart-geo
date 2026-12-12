import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';

interface Stato { id: number; descrizione: string }

// Badge dello stato: al clic apre un menu con gli stati colorati e lo imposta subito
export const StatoRapido: React.FC<{ stati: Stato[]; attuale?: Stato; colore: (s?: Stato) => string; classe: string; onScegli: (id: number) => void; testId: string }> = ({ stati, attuale, colore, classe, onScegli, testId }) => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!pos) return;
    const chiudi = () => setPos(null);
    window.addEventListener('mousedown', chiudi);
    window.addEventListener('scroll', chiudi, true);
    return () => { window.removeEventListener('mousedown', chiudi); window.removeEventListener('scroll', chiudi, true); };
  }, [pos]);
  const apri = () => {
    const r = ref.current!.getBoundingClientRect();
    const altezza = stati.length * 34 + 12;
    setPos({ x: r.left, y: r.bottom + altezza > window.innerHeight ? r.top - altezza - 4 : r.bottom + 4 });
  };

  return (
    <>
      <button ref={ref} type="button" onClick={(e) => { e.stopPropagation(); if (pos) setPos(null); else apri(); }} title="Clicca per cambiare lo stato" aria-expanded={!!pos} data-testid={testId}
        className={`inline-flex whitespace-nowrap rounded px-2 py-1 text-xs font-semibold transition-[filter] hover:brightness-110 ${classe}`} style={{ backgroundColor: colore(attuale) }}>
        {attuale?.descrizione || 'N/A'}
      </button>
      {pos && createPortal(
        <div className="fixed z-[60] min-w-[11rem] rounded-lg border border-ink-200 bg-white p-1.5 shadow-xl dark:border-gray-600 dark:bg-gray-800" style={{ left: pos.x, top: pos.y }} onMouseDown={(e) => e.stopPropagation()} data-testid={`${testId}-menu`}>
          {stati.map((s) => (
            <button key={s.id} type="button" onClick={() => { setPos(null); if (s.id !== attuale?.id) onScegli(s.id); }} className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-ink-50 dark:hover:bg-gray-700" data-testid={`${testId}-opzione-${s.id}`}>
              <span className="inline-flex flex-1 rounded px-2 py-1 text-xs font-semibold text-white" style={{ backgroundColor: colore(s) }}>{s.descrizione}</span>
              <Check className={`h-3.5 w-3.5 shrink-0 ${s.id === attuale?.id ? 'text-ink-700 dark:text-gray-200' : 'text-transparent'}`} />
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
};
