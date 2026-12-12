import React from 'react';
import { calcolaCompenso, PIANI_PAGAMENTO, pianoDisponibile, type CompensoForm, type RataPiano } from '../utils/compensoPratica';
import { Plus, Trash2 } from 'lucide-react';

const PIANO_ESEMPIO: RataPiano[] = [{ nome: 'Inizio lavori', perc: 30 }, { nome: 'Lavori in corso', perc: 30 }, { nome: 'Saldo', perc: 40 }];

// Rate in percentuale: quante se ne vogliono, con nome libero
const EditorPiano: React.FC<{ piano: RataPiano[]; onChange: (p: RataPiano[]) => void }> = ({ piano, onChange }) => {
  const somma = Math.round(piano.reduce((t, r) => t + (Number(r.perc) || 0), 0) * 100) / 100;
  const set = (i: number, r: Partial<RataPiano>) => onChange(piano.map((x, j) => (j === i ? { ...x, ...r } : x)));
  return (
    <div className="mt-3 space-y-2" data-testid="compenso-piano">
      {piano.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-6 text-xs tabular-nums text-ink-500">{i + 1}.</span>
          <input value={r.nome} onChange={(e) => set(i, { nome: e.target.value })} placeholder={i === piano.length - 1 ? 'Saldo' : `Rata ${i + 1}`} className="input flex-1" data-testid={`compenso-piano-nome-${i}`} />
          <div className="relative w-28">
            <input type="number" min="0" max="100" step="0.01" value={r.perc} onChange={(e) => set(i, { perc: parseFloat(e.target.value) || 0 })} className="input pr-7 tabular-nums" data-testid={`compenso-piano-perc-${i}`} />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-400">%</span>
          </div>
          <button type="button" disabled={piano.length <= 2} onClick={() => onChange(piano.filter((_, j) => j !== i))} className="rounded p-2 text-ink-400 hover:bg-ink-100 hover:text-red-600 disabled:opacity-30" title="Elimina rata" data-testid={`compenso-piano-elimina-${i}`}><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => onChange([...piano.slice(0, -1), { nome: '', perc: 0 }, piano[piano.length - 1]])} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-ink-700 hover:bg-ink-100" data-testid="compenso-piano-aggiungi"><Plus className="h-3.5 w-3.5" /> Aggiungi rata</button>
        <span className={`text-xs font-semibold tabular-nums ${somma === 100 ? 'text-topo-600' : 'text-red-600'}`} data-testid="compenso-piano-somma">Totale {somma}%{somma !== 100 ? ' · deve fare 100%' : ''}</span>
      </div>
    </div>
  );
};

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
export const CompensoPratica: React.FC<{ value: CompensoForm; onChange: (v: CompensoForm) => void; acconto: boolean; saldato: boolean; anno?: number; conRate?: boolean }> = ({ value, onChange, acconto, saldato, anno, conRate }) => {
  const c = calcolaCompenso(value.onorario, value.spese_anticipate, anno, conRate ? value.rate : 1, conRate ? value.piano : null);
  const accontoNum = acconto ? parseFloat(value.acconto_importo) || 0 : 0;
  const residuo = saldato ? 0 : Math.max(0, c.fatturato - accontoNum);
  const set = (k: keyof CompensoForm) => (v: string) => onChange({ ...value, [k]: v });
  return (
    <div className="mt-4 rounded-lg border border-ink-200 p-4 dark:border-gray-700" data-testid="compenso-pratica">
      {conRate && (
        <div className="mb-3">
          <span className="mb-1 block text-xs font-medium text-ink-600 dark:text-gray-300">Come verrà pagata</span>
          <div className="inline-flex flex-wrap gap-1 rounded-lg bg-ink-100 p-1 dark:bg-gray-700">
            {PIANI_PAGAMENTO.map((p) => (
              <button key={p.rate} type="button" onClick={() => onChange({ ...value, rate: String(p.rate), piano: null })} className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${!value.piano && value.rate === String(p.rate) ? 'bg-white text-ink-900 shadow-sm dark:bg-gray-900 dark:text-white' : 'text-ink-600 hover:text-ink-900 dark:text-gray-300'}`} data-testid={`compenso-rate-${p.rate}`}>{p.label}</button>
            ))}
            {pianoDisponibile() && <button type="button" onClick={() => onChange({ ...value, piano: value.piano || PIANO_ESEMPIO })} className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${value.piano ? 'bg-white text-ink-900 shadow-sm dark:bg-gray-900 dark:text-white' : 'text-ink-600 hover:text-ink-900 dark:text-gray-300'}`} data-testid="compenso-rate-percentuali">Percentuali personalizzate</button>}
          </div>
          {value.piano && <EditorPiano piano={value.piano} onChange={(piano) => onChange({ ...value, piano })} />}
        </div>
      )}
      <div className={`grid gap-3 ${acconto ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        <Campo label="Onorario" value={value.onorario} onChange={set('onorario')} testId="compenso-onorario" />
        <Campo label="Spese anticipate" value={value.spese_anticipate} onChange={set('spese_anticipate')} testId="compenso-spese" />
        {acconto && <Campo label="Acconto ricevuto" value={value.acconto_importo} onChange={set('acconto_importo')} testId="compenso-acconto" />}
      </div>
      <div className="mt-3 grid gap-x-8 border-t border-ink-100 pt-2 sm:grid-cols-2 dark:border-gray-700">
        <div>
          <Riga label="Cassa geometri" valore={c.cassa} testId="compenso-cassa" />
          <Riga label={c.rate.length > 1 ? `Bolli (${c.rate.length} fatture)` : 'Bolli'} valore={c.bolli} testId="compenso-bolli" />
          <Riga label="Tasse stimate" valore={c.tasse} testId="compenso-tasse" />
        </div>
        <div>
          <Riga label="Totale fattura" valore={c.fatturato} forte testId="compenso-totale" />
          <Riga label="Netto guadagnato" valore={c.netto} forte colore="text-topo-600" testId="compenso-netto" />
          <Riga label="Da incassare" valore={residuo} testId="compenso-residuo" />
        </div>
      </div>
      {c.rate.length > 1 && c.fatturato > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 border-t border-ink-100 pt-3 dark:border-gray-700" data-testid="compenso-elenco-rate">
          {c.rate.map((r) => (
            <span key={r.nome} className="rounded-full bg-ink-100 px-3 py-1 text-xs text-ink-700 dark:bg-gray-700 dark:text-gray-200">{r.nome} ({Math.round(r.perc * 100) / 100}%): <strong className="tabular-nums">{euro(r.fatturato)}</strong></span>
          ))}
        </div>
      )}
    </div>
  );
};
