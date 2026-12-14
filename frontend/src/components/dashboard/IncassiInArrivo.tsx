import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import { COLORI_SEZIONE } from './coloriSezioni';
import { supabase } from '../../services/supabase';
import { aImporti, residuoCompenso } from '../../utils/compensoPratica';
import { campiExtra, controllaColonnaPiano } from '../../utils/collegamentoPratica';
import { Riquadro, euro } from './Widgets';

export interface VoceIncasso { id: number; rotta: string; sezione: string; cliente: string; immobile: string; lordo: number; netto: number; onorario: number; personalizzato: boolean }
type Voce = VoceIncasso;
const TAB = [
  { t: 'comune_catasto', rotta: '/comune-catasto', sezione: 'Pratiche comunali e catastali', singolare: 'Pratiche comunali e catastali', stato: 'stato_info:stati_generali(descrizione)', pag: 'acconto, saldo' },
  { t: 'varie', rotta: '/varie', sezione: 'Pratiche varie', singolare: 'Pratiche varie', stato: 'registrazione_info:stati_varie(descrizione)', pag: 'acconto, saldo' },
  { t: 'ape', rotta: '/ape', sezione: 'Attestati di prestazione energetica', singolare: 'Attestato di prestazione energetica', stato: 'registrazione_info:stati_ape(descrizione)', pag: 'pagamento' },
];
const ORDINE = TAB.map((x) => x.sezione);

export const caricaIncassi = async (): Promise<Voce[] | null> => {
  let mancano = false;
  await controllaColonnaPiano();
  const parti = await Promise.all(TAB.map(async (x) => {
    const { data, error } = await supabase.from(x.t).select(`id, created_at, committente, proprieta, indirizzo, citta, omaggio, onorario, spese_anticipate, acconto_importo, ${x.pag}${campiExtra(x.t as 'ape')}, ${x.stato}`).gt('onorario', 0).eq('omaggio', false);
    if (error) mancano = true;
    return (data || []).filter((r: any) => !/saltat|annullat/i.test((r.stato_info || r.registrazione_info)?.descrizione || '')).map((r: any) => {
      const res = residuoCompenso(r);
      return { id: r.id, rotta: x.rotta, sezione: x.sezione, cliente: r.proprieta || r.committente, immobile: [r.indirizzo, r.citta].filter(Boolean).join(', '), lordo: res.lordo, netto: res.netto, onorario: res.onorario, personalizzato: aImporti(r.piano_rate) };
    });
  }));
  if (mancano) return null;
  return parti.flat().filter((v) => v.lordo > 0).sort((a, b) => ORDINE.indexOf(a.sezione) - ORDINE.indexOf(b.sezione) || b.lordo - a.lordo);
};

const PRIME = 5;

// Un blocco per sezione: intestazione colorata con totali, poi le pratiche (le altre si aprono sotto, senza scorrimento interno)
const BloccoSezione: React.FC<{ x: (typeof TAB)[number]; voci: Voce[] }> = ({ x, voci }) => {
  const navigate = useNavigate();
  const [tutte, setTutte] = useState(false);
  const c = COLORI_SEZIONE[x.sezione];
  const somma = (k: 'lordo' | 'netto') => voci.reduce((t, v) => t + v[k], 0);
  return (
    <section className={`overflow-hidden rounded-lg border border-ink-200 border-l-4 dark:border-gray-700 ${c.bordo}`} data-testid={`incassi-${x.t}`}>
      <header className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 ${c.testa}`}>
        <span className="flex items-center gap-2 text-sm font-bold text-ink-900 dark:text-white"><span className={`h-2.5 w-2.5 rounded-full ${c.punto}`} />{x.sezione}<span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold tabular-nums text-ink-600 dark:bg-gray-800 dark:text-gray-300">{voci.length}</span></span>
        <span className="text-right text-sm font-bold tabular-nums text-ink-900 dark:text-white" data-testid={`incassi-${x.t}-totale`}>{euro(somma('lordo'), 2)} <span className="text-xs font-normal text-ink-500">· netto {euro(somma('netto'), 2)}</span></span>
      </header>
      <ul className="divide-y divide-ink-100 dark:divide-gray-700">
        {(tutte ? voci : voci.slice(0, PRIME)).map((v) => (
          <li key={`${v.rotta}-${v.id}`}>
            <button onClick={() => navigate(`${v.rotta}?apri=${v.id}`)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-ink-50 dark:hover:bg-gray-700/50" data-testid={`incasso-${v.rotta.slice(1)}-${v.id}`}>
              <span className="min-w-0 flex-1 truncate text-sm"><span className="font-medium text-ink-900 dark:text-white">{v.cliente}</span> <span className="text-ink-500">{v.immobile}</span></span>
              <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-ink-900 dark:text-white">{euro(v.lordo, 2)}<span className="block text-xs font-normal text-ink-500">netto {euro(v.netto, 2)}</span></span>
            </button>
          </li>
        ))}
      </ul>
      {voci.length > PRIME && (
        <button onClick={() => setTutte(!tutte)} className="w-full border-t border-ink-100 px-4 py-2 text-left text-xs font-semibold text-ink-700 hover:bg-ink-50 dark:border-gray-700 dark:text-gray-200" data-testid={`incassi-${x.t}-altre`}>
          {tutte ? 'Mostra meno' : `Mostra altre ${voci.length - PRIME}`}
        </button>
      )}
    </section>
  );
};

export const IncassiInArrivo: React.FC<{ voci: Voce[] | null }> = ({ voci }) => {
  if (!voci) return null;
  const somma = (k: 'lordo' | 'netto') => voci.reduce((t, v) => t + v[k], 0);
  const presenti = TAB.filter((x) => voci.some((v) => v.sezione === x.sezione));
  return (
    <Riquadro titolo="Incassi in arrivo dai clienti" sottotitolo="Pratiche a pagamento non ancora saldate, acconti già tolti" icona={Wallet} conteggio={voci.length} testId="incassi-in-arrivo">
      <div className="space-y-4 p-5" data-testid="incassi-elenco">
        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-ink-900 px-4 py-3 text-white dark:bg-gray-700">
          <span className="text-sm opacity-80">Totale da incassare</span>
          <span><span className="text-2xl font-bold tabular-nums" data-testid="incassi-lordo">{euro(somma('lordo'), 2)}</span> <span className="text-xs opacity-80">netto per te <span className="font-semibold tabular-nums" data-testid="incassi-netto">{euro(somma('netto'), 2)}</span></span></span>
        </div>
        {voci.length === 0 ? <p className="text-sm text-ink-500">Nessun incasso in sospeso: inserisci onorario e spese nelle pratiche a pagamento.</p>
          : presenti.map((x) => <BloccoSezione key={x.t} x={x} voci={voci.filter((v) => v.sezione === x.sezione)} />)}
      </div>
    </Riquadro>
  );
};
