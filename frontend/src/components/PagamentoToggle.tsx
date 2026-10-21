export type StatoPagamento = 0 | 1 | 2;

export const statoPagamento = (acconto?: boolean, saldo?: boolean): StatoPagamento => (saldo ? 2 : acconto ? 1 : 0);

const ETICHETTE = ['Da pagare', 'Acconto versato', 'Saldato'];
const PROSSIMO = ['clic per segnare l\'acconto', 'clic per segnare il saldo', 'clic per azzerare'];

interface PagamentoToggleProps {
  stato: StatoPagamento;
  omaggio?: boolean;
  onClick: () => void;
  testId: string;
}

const Cerchio = ({ stato }: { stato: StatoPagamento }) => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill={stato === 2 ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.75" />
    {stato === 1 && <path d="M12 3 A9 9 0 0 0 12 21 Z" fill="currentColor" />}
  </svg>
);

export const PagamentoToggle = ({ stato, omaggio, onClick, testId }: PagamentoToggleProps) => {
  if (omaggio) {
    return (
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400" title="Pratica in omaggio: nessun pagamento" data-testid={testId}>
        Omaggio
      </span>
    );
  }
  const colore = stato === 0 ? 'text-ink-300 hover:text-ink-500' : 'text-signal-600 hover:text-signal-700';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-full transition-colors duration-150 ${colore}`}
      title={`${ETICHETTE[stato]} \u2014 ${PROSSIMO[stato]}`}
      aria-label={ETICHETTE[stato]}
      data-testid={testId}
      data-stato={stato}
    >
      <Cerchio stato={stato} />
    </button>
  );
};
