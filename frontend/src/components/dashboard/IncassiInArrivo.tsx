import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { supabase } from '../../services/supabase';
import { residuoCompenso } from '../../utils/compensoPratica';
import { controllaColonnaPiano } from '../../utils/collegamentoPratica';
import { Riquadro, euro } from './Widgets';

export interface VoceIncasso { id: number; rotta: string; sezione: string; cliente: string; immobile: string; lordo: number; netto: number; onorario: number }
type Voce = VoceIncasso;
const TAB = [
  { t: 'comune_catasto', rotta: '/comune-catasto', sezione: 'Pratiche comunali e catastali', singolare: 'Pratiche comunali e catastali', stato: 'stato_info:stati_generali(descrizione)', pag: 'acconto, saldo, rate' },
  { t: 'varie', rotta: '/varie', sezione: 'Pratiche varie', singolare: 'Pratiche varie', stato: 'registrazione_info:stati_varie(descrizione)', pag: 'acconto, saldo, rate' },
  { t: 'ape', rotta: '/ape', sezione: 'Attestati di prestazione energetica', singolare: 'Attestato di prestazione energetica', stato: 'registrazione_info:stati_ape(descrizione)', pag: 'pagamento' },
];
const ORDINE = TAB.map((x) => x.sezione);

export const caricaIncassi = async (): Promise<Voce[] | null> => {
  let mancano = false;
  const parti = await Promise.all(TAB.map(async (x) => {
    const { data, error } = await supabase.from(x.t).select(`id, created_at, committente, proprieta, indirizzo, citta, omaggio, onorario, spese_anticipate, acconto_importo, ${x.pag}${x.t !== 'ape' && (await controllaColonnaPiano()) ? ', piano_rate' : ''}, ${x.stato}`).gt('onorario', 0).eq('omaggio', false);
    if (error) mancano = true;
    return (data || []).filter((r: any) => !/saltat|annullat/i.test((r.stato_info || r.registrazione_info)?.descrizione || '')).map((r: any) => {
      const res = residuoCompenso(r);
      return { id: r.id, rotta: x.rotta, sezione: x.sezione, cliente: r.proprieta || r.committente, immobile: [r.indirizzo, r.citta].filter(Boolean).join(', '), lordo: res.lordo, netto: res.netto, onorario: res.onorario };
    });
  }));
  if (mancano) return null;
  return parti.flat().filter((v) => v.lordo > 0).sort((a, b) => ORDINE.indexOf(a.sezione) - ORDINE.indexOf(b.sezione) || b.lordo - a.lordo);
};

export const IncassiInArrivo: React.FC<{ voci: Voce[] | null }> = ({ voci }) => {
  const navigate = useNavigate();
  if (!voci) return null;
  const somma = (k: 'lordo' | 'netto', s?: string) => voci.filter((v) => !s || v.sezione === s).reduce((t, v) => t + v[k], 0);
  const presenti = TAB.filter((x) => voci.some((v) => v.sezione === x.sezione));
  return (
    <Riquadro titolo="Incassi in arrivo dai clienti" sottotitolo="Pratiche a pagamento non ancora saldate, acconti già tolti" icona={Wallet} conteggio={voci.length} testId="incassi-in-arrivo">
      <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-5">
        <div className="col-span-2 rounded-lg bg-ink-900 px-4 py-3 text-white dark:bg-gray-700">
          <div className="text-xs opacity-70">Totale da incassare</div>
          <div className="text-2xl font-bold tabular-nums" data-testid="incassi-lordo">{euro(somma('lordo'), 2)}</div>
          <div className="text-xs opacity-80">Netto per te: <span className="font-semibold tabular-nums" data-testid="incassi-netto">{euro(somma('netto'), 2)}</span></div>
        </div>
        {presenti.map((x) => (
          <div key={x.t} className="rounded-lg border border-ink-200 px-3 py-3 dark:border-gray-700" data-testid={`incassi-${x.t}`}>
            <div className="text-xs text-ink-500">{x.sezione}</div>
            <div className="text-lg font-bold tabular-nums text-ink-900 dark:text-white">{euro(somma('lordo', x.sezione), 2)}</div>
            <div className="text-xs tabular-nums text-ink-500">netto {euro(somma('netto', x.sezione), 2)}</div>
          </div>
        ))}
      </div>
      {voci.length === 0 ? <p className="px-5 pb-5 text-sm text-ink-500">Nessun incasso in sospeso: inserisci onorario e spese nelle pratiche a pagamento.</p> : (
        <ul className="max-h-[28rem] divide-y divide-ink-100 overflow-y-auto border-t border-ink-100 dark:divide-gray-700 dark:border-gray-700" data-testid="incassi-elenco">
          {voci.map((v) => (
            <li key={`${v.rotta}-${v.id}`}>
              <button onClick={() => navigate(`${v.rotta}?apri=${v.id}`)} className="flex w-full flex-col gap-0.5 px-5 py-2.5 text-left hover:bg-ink-50 sm:flex-row sm:items-center sm:gap-3 dark:hover:bg-gray-700/50" data-testid={`incasso-${v.rotta.slice(1)}-${v.id}`}>
                <span className="shrink-0 text-xs text-ink-500 sm:w-56">{TAB.find((x) => x.sezione === v.sezione)?.singolare}</span>
                <span className="min-w-0 flex-1 truncate text-sm"><span className="font-medium text-ink-900 dark:text-white">{v.cliente}</span> <span className="text-ink-500">{v.immobile}</span></span>
                <span className="shrink-0 text-right text-sm tabular-nums font-semibold text-ink-900 dark:text-white">{euro(v.lordo, 2)}<span className="block text-xs font-normal text-ink-500">netto {euro(v.netto, 2)}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Riquadro>
  );
};
