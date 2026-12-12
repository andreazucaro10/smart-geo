import React, { useEffect, useRef, useState } from 'react';
import { Check, Columns3 } from 'lucide-react';

// Menu per mostrare o nascondere le colonne di una tabella
export const SceltaColonne: React.FC<{ colonne: { chiave: string; nome: string }[]; nascoste: string[]; onChange: (nascoste: string[]) => void }> = ({ colonne, nascoste, onChange }) => {
  const [aperto, setAperto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chiudi = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAperto(false); };
    document.addEventListener('mousedown', chiudi);
    return () => document.removeEventListener('mousedown', chiudi);
  }, []);
  const cambia = (chiave: string) => onChange(nascoste.includes(chiave) ? nascoste.filter((c) => c !== chiave) : [...nascoste, chiave]);

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setAperto(!aperto)} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${nascoste.length ? 'bg-ink-800 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'}`} data-testid="colonne-pulsante">
        <Columns3 className="h-3.5 w-3.5" /> Colonne{nascoste.length ? ` · ${nascoste.length} nascoste` : ''}
      </button>
      {aperto && (
        <div className="absolute left-0 z-40 mt-1 w-56 rounded-lg border border-ink-200 bg-white p-1 shadow-lg dark:border-gray-600 dark:bg-gray-800" data-testid="colonne-menu">
          <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-400">Colonne visibili</p>
          {colonne.map((c) => {
            const visibile = !nascoste.includes(c.chiave);
            return (
              <button key={c.chiave} type="button" onClick={() => cambia(c.chiave)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-ink-700 hover:bg-ink-50 dark:text-gray-200 dark:hover:bg-gray-700" data-testid={`colonna-${c.chiave}`}>
                <span className={`flex h-4 w-4 items-center justify-center rounded border ${visibile ? 'border-ink-800 bg-ink-800 text-white' : 'border-ink-300'}`}>{visibile && <Check className="h-3 w-3" />}</span>
                {c.nome}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
