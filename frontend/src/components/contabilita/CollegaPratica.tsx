import React, { useEffect, useState } from 'react';
import { Link2, Search, X } from 'lucide-react';
import { caricaPratica, cercaPratiche, type PraticaCollegabile, type TabellaPratica } from '../../utils/collegamentoPratica';

const euro = (n: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' } as Intl.NumberFormatOptions).format(n);
export type Collegamento = { tabella: TabellaPratica; id: number } | null;

// Scelta della pratica da collegare alla fattura: il pagamento si riporta da solo sulla pratica
export const CollegaPratica: React.FC<{ value: Collegamento; onChange: (p: PraticaCollegabile | null) => void }> = ({ value, onChange }) => {
  const [testo, setTesto] = useState('');
  const [risultati, setRisultati] = useState<PraticaCollegabile[]>([]);
  const [scelta, setScelta] = useState<PraticaCollegabile | null>(null);

  useEffect(() => {
    if (!value) { setScelta(null); return; }
    if (scelta?.tabella === value.tabella && scelta.id === value.id) return;
    caricaPratica(value.tabella, value.id).then(setScelta);
  }, [value]);

  useEffect(() => {
    const t = setTimeout(() => { cercaPratiche(testo).then(setRisultati); }, 250);
    return () => clearTimeout(t);
  }, [testo]);

  if (value && scelta) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-topo-500/40 bg-topo-100/40 px-3 py-2.5 dark:bg-gray-800" data-testid="fattura-pratica-collegata">
        <Link2 className="h-4 w-4 shrink-0 text-topo-600" />
        <div className="min-w-0 flex-1 text-sm">
          <div className="truncate font-medium text-ink-900 dark:text-white">{scelta.sezione} · {scelta.cliente}</div>
          <div className="truncate text-xs text-ink-500">{scelta.immobile}{scelta.totale ? ` · totale ${euro(scelta.totale)}, già incassato ${euro(scelta.pagato)}` : ''}</div>
        </div>
        <button type="button" onClick={() => onChange(null)} className="rounded p-1 text-ink-500 hover:bg-ink-100" title="Scollega" data-testid="fattura-pratica-scollega"><X className="h-4 w-4" /></button>
      </div>
    );
  }
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      <input value={testo} onChange={(e) => setTesto(e.target.value)} placeholder="Cerca per cliente o indirizzo..." className="input pl-9" data-testid="fattura-pratica-cerca" />
      {risultati.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-ink-200 bg-white shadow-lg dark:border-gray-600 dark:bg-gray-800">
          {risultati.map((p) => (
            <li key={`${p.tabella}-${p.id}`}>
              <button type="button" onClick={() => { setScelta(p); setTesto(''); setRisultati([]); onChange(p); }} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-ink-50 dark:hover:bg-gray-700" data-testid={`fattura-pratica-${p.tabella}-${p.id}`}>
                <span className="w-28 shrink-0 text-xs text-ink-500">{p.sezione}</span>
                <span className="min-w-0 flex-1 truncate"><span className="font-medium text-ink-900 dark:text-white">{p.cliente}</span> <span className="text-ink-500">{p.immobile}</span></span>
                {p.totale > 0 && <span className="shrink-0 text-xs tabular-nums text-ink-600">{euro(Math.max(0, p.totale - p.pagato))}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
