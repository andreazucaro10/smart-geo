export type StatoPagamento = 0 | 1 | 2;

export const statoPagamento = (acconto?: boolean, saldo?: boolean): StatoPagamento => (saldo ? 2 : acconto ? 1 : 0);

const ETICHETTE = ['Da pagare', 'Acconto', 'Saldata'];
const PROSSIMO = ['clic per segnare l\'acconto', 'clic per segnare il saldo', 'clic per azzerare'];
const euro = (n: number) => new Intl.NumberFormat('it-IT', { maximumFractionDigits: n % 1 ? 2 : 0, minimumFractionDigits: n % 1 ? 2 : 0, useGrouping: 'always' } as Intl.NumberFormatOptions).format(n);

interface PagamentoToggleProps {
  stato: StatoPagamento;
  omaggio?: boolean;
  onClick: () => void;
  testId: string;
  importi?: { pagato: number; totale: number } | null;
  prossimo?: string;
}

// Barra di avanzamento: quanto ha pagato il cliente e su quanto; senza importi mostra solo lo stato
export const PagamentoToggle = ({ stato, omaggio, onClick, testId, importi, prossimo }: PagamentoToggleProps) => {
  if (omaggio) {
    return (
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400" title="Pratica in omaggio: nessun pagamento" data-testid={testId}>
        Omaggio
      </span>
    );
  }
  const conImporti = !!importi && importi.totale > 0;
  const pagato = conImporti ? (stato === 2 ? importi!.totale : Math.min(importi!.pagato, importi!.totale)) : 0;
  const quota = conImporti ? pagato / importi!.totale : [0, 0.5, 1][stato];
  const saldata = stato === 2 || (conImporti && quota >= 0.999);
  const testo = saldata ? 'Saldata' : conImporti ? `${euro(pagato)} € di ${euro(importi!.totale)} €` : ETICHETTE[stato];
  const resto = conImporti && !saldata ? ` · restano ${euro(importi!.totale - pagato)} €` : '';
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex w-32 cursor-pointer flex-col items-stretch gap-1 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-ink-100 dark:hover:bg-gray-700/60"
      title={`${testo}${resto} — ${prossimo || (conImporti && !saldata ? 'clic per segnare la rata successiva' : PROSSIMO[saldata ? 2 : stato])}`}
      aria-label={`${testo}${resto}`}
      data-testid={testId}
      data-stato={stato}
    >
      <span className={`h-2.5 w-full overflow-hidden rounded-full border bg-white dark:bg-gray-800 ${quota > 0 ? 'border-topo-500' : 'border-ink-300 dark:border-gray-500'}`}>
        <span className="block h-full bg-topo-100 transition-[width] duration-300" style={{ width: `${Math.round(quota * 100)}%` }} />
      </span>
      <span className={`whitespace-nowrap text-[11px] font-medium tabular-nums ${saldata ? 'text-topo-600' : stato === 0 && !pagato ? 'text-ink-500' : 'text-ink-700 dark:text-gray-200'}`} data-testid={`${testId}-testo`}>
        {testo}
      </span>
    </button>
  );
};
