import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, Eye, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { cfg, salvaImpostazioni } from '../../services/impostazioni';
import { anteprimaLettera, CHIUSURA_PIU, CHIUSURA_SINGOLO, letteraVuota, MODELLO_PREDEFINITO, modelloAttuale, SEGNAPOSTO, type Blocco, type TipoBlocco } from '../../utils/letteraIncarico';

const TIPI: [TipoBlocco, string][] = [['titolo', 'Titolo'], ['centro', 'Scritta centrata'], ['art', 'Titolo articolo'], ['par', 'Paragrafo'], ['voce', 'Punto elenco']];

const RigaBlocco: React.FC<{ b: Blocco; i: number; n: number; on: (b: Blocco) => void; sposta: (d: number) => void; togli: () => void }> = ({ b, i, n, on, sposta, togli }) => (
  <div className="rounded-lg border border-ink-200 p-3" data-testid={`modello-blocco-${i}`}>
    <div className="mb-2 flex flex-wrap items-center gap-2">
      {b.t === 'committenti'
        ? <span className="text-xs font-semibold text-ink-600">Committenti (compilati in automatico, uno per paragrafo)</span>
        : <select value={b.t} onChange={(e) => on({ ...b, t: e.target.value as TipoBlocco })} className="input w-auto py-1 text-xs" data-testid={`modello-tipo-${i}`}>{TIPI.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
      {b.t === 'voce' && <input value={b.l || ''} onChange={(e) => on({ ...b, l: e.target.value })} className="input w-14 py-1 text-xs" placeholder="a)" data-testid={`modello-lettera-${i}`} />}
      <div className="ml-auto flex gap-1">
        <button onClick={() => sposta(-1)} disabled={i === 0} className="rounded p-1 hover:bg-ink-100 disabled:opacity-30" title="Sposta su" data-testid={`modello-su-${i}`}><ArrowUp className="h-4 w-4" /></button>
        <button onClick={() => sposta(1)} disabled={i === n - 1} className="rounded p-1 hover:bg-ink-100 disabled:opacity-30" title="Sposta giù" data-testid={`modello-giu-${i}`}><ArrowDown className="h-4 w-4" /></button>
        {b.t !== 'committenti' && <button onClick={togli} className="rounded p-1 text-red-600 hover:bg-red-50" title="Elimina" data-testid={`modello-togli-${i}`}><Trash2 className="h-4 w-4" /></button>}
      </div>
    </div>
    {b.t === 'committenti' && <div className="space-y-2">
      <label className="block text-xs text-ink-600">Con un solo committente, la frase continua dopo «in qualità di proprietario» con:
        <textarea value={b.s || CHIUSURA_SINGOLO} onChange={(e) => on({ ...b, s: e.target.value })} rows={2} className="input mt-1 w-full text-sm" data-testid={`modello-chiusura-singolo-${i}`} /></label>
      <label className="block text-xs text-ink-600">Con più committenti, dopo l’elenco segue il paragrafo:
        <textarea value={b.l || CHIUSURA_PIU} onChange={(e) => on({ ...b, l: e.target.value })} rows={2} className="input mt-1 w-full text-sm" data-testid={`modello-chiusura-piu-${i}`} /></label>
    </div>}
    {b.t !== 'committenti' && <textarea value={b.s} onChange={(e) => on({ ...b, s: e.target.value })} rows={b.t === 'par' || b.t === 'voce' ? 3 : 1} className="input w-full text-sm" data-testid={`modello-testo-${i}`} />}
  </div>
);

// Modello della lettera: articoli e paragrafi modificabili; vale per le nuove lettere
export const ModelloLettera: React.FC<{ onChiudi: () => void }> = ({ onChiudi }) => {
  const [blocchi, setBlocchi] = useState<Blocco[]>(() => structuredClone(modelloAttuale()).filter((b, i, a) => !(a[i - 1]?.t === 'committenti' && b.t === 'par' && b.s.includes('{immobile}') && /^relativamente/i.test(b.s.trim()))));
  const cambia = (i: number, b: Blocco) => setBlocchi(blocchi.map((x, j) => (j === i ? b : x)));
  const sposta = (i: number, d: number) => { const n = [...blocchi]; [n[i], n[i + d]] = [n[i + d], n[i]]; setBlocchi(n); };
  const salva = async () => {
    try { await salvaImpostazioni({ ...cfg(), lettere: { modello: blocchi } }); } catch { toast.error('Modello non salvato: riprova'); return; }
    toast.success('Modello salvato: verrà usato per le nuove lettere');
    onChiudi();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" data-testid="modello-lettera">
      <div className="w-full max-w-3xl space-y-4 rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-ink-900">Modello della lettera d’incarico</h2><button onClick={onChiudi} className="rounded p-1 hover:bg-ink-100" data-testid="modello-chiudi"><X className="h-5 w-5" /></button></div>
        <p className="text-xs text-ink-600">Le modifiche valgono per le lettere nuove: quelle già salvate restano come sono. Nel testo puoi usare questi campi, che si riempiono da soli:</p>
        <div className="flex flex-wrap gap-1.5">{SEGNAPOSTO.map(([k, l]) => <span key={k} title={l} className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[11px] text-ink-700">{k}</span>)}</div>
        <div className="space-y-2">
          {blocchi.map((b, i) => <RigaBlocco key={i} b={b} i={i} n={blocchi.length} on={(x) => cambia(i, x)} sposta={(d) => sposta(i, d)} togli={() => setBlocchi(blocchi.filter((_, j) => j !== i))} />)}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setBlocchi([...blocchi, { t: 'art', s: `Art. ${blocchi.filter((b) => b.t === 'art').length + 1} - ` }, { t: 'par', s: '' }])} className="btn btn-ghost inline-flex items-center gap-1" data-testid="modello-aggiungi-articolo"><Plus className="h-4 w-4" /> Aggiungi articolo</button>
          <button onClick={() => setBlocchi([...blocchi, { t: 'par', s: '' }])} className="btn btn-ghost inline-flex items-center gap-1" data-testid="modello-aggiungi-paragrafo"><Plus className="h-4 w-4" /> Aggiungi paragrafo</button>
          <button onClick={() => setBlocchi(structuredClone(MODELLO_PREDEFINITO))} className="btn btn-ghost inline-flex items-center gap-1" data-testid="modello-ripristina"><RotateCcw className="h-4 w-4" /> Ripristina il modello originale</button>
        </div>
        <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
          <button onClick={onChiudi} className="btn btn-ghost" data-testid="modello-annulla">Annulla</button>
          <button onClick={() => anteprimaLettera({ ...letteraVuota(), modello: blocchi })} className="btn btn-ghost inline-flex items-center gap-1" data-testid="modello-anteprima"><Eye className="h-4 w-4" /> Anteprima</button>
          <button onClick={salva} className="btn btn-primary" data-testid="modello-salva">Salva modello</button>
        </div>
      </div>
    </div>
  );
};
