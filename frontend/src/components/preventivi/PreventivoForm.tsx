import React, { useEffect, useState } from 'react';
import { X, Save, FileDown } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../../services/supabase';
import { calcolaTotali, STATI_PREVENTIVO, type Preventivo } from '../../utils/preventivi';
import { esportaPreventivoPdf } from '../../utils/preventivoPdf';
import { caricaPrestazioni, type Prestazione } from '../PrestazioniSection';
import { CommittenteSelect } from '../CommittenteSelect';
import { VociPreventivo } from './VociPreventivo';
import { SpeseInterne } from './SpeseInterne';

const euro = (v: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(v);

interface Props {
  iniziale: Preventivo;
  onClose: () => void;
  onSaved: () => void;
}

const Campo: React.FC<{ label: string; children: React.ReactNode; className?: string }> = ({ label, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block text-xs font-medium text-ink-600 dark:text-gray-300">{label}</span>
    {children}
  </label>
);

export const PreventivoForm: React.FC<Props> = ({ iniziale, onClose, onSaved }) => {
  const [p, setP] = useState<Preventivo>(iniziale);
  const [prestazioni, setPrestazioni] = useState<Prestazione[]>([]);
  const [salvando, setSalvando] = useState(false);
  const t = calcolaTotali(p);

  useEffect(() => {
    caricaPrestazioni().then(setPrestazioni);
  }, []);

  const set = <K extends keyof Preventivo>(k: K, v: Preventivo[K]) => setP((prev) => ({ ...prev, [k]: v }));
  const input = (k: 'codice_fiscale_cliente' | 'indirizzo_immobile' | 'citta_immobile', placeholder = '') => (
    <input value={p[k]} onChange={(e) => set(k, e.target.value)} placeholder={placeholder} className="input w-full" data-testid={`preventivo-${k}-input`} />
  );

  const salva = async (poiPdf = false) => {
    if (!p.cliente.trim()) return toast.error('Inserisci il cliente');
    if (p.voci.length === 0) return toast.error('Aggiungi almeno una prestazione');
    setSalvando(true);
    const { id, ...dati } = p;
    const payload = { ...dati, updated_at: new Date().toISOString() };
    const { data, error } = id
      ? await supabase.from('preventivi').update(payload).eq('id', id).select().single()
      : await supabase.from('preventivi').insert([payload]).select().single();
    setSalvando(false);
    if (error) return toast.error('Errore nel salvataggio del preventivo');
    toast.success('Preventivo salvato');
    if (poiPdf) await esportaPreventivoPdf(data as Preventivo);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-2 sm:p-6" data-testid="preventivo-form">
      <div className="w-full max-w-5xl rounded-xl bg-white shadow-xl dark:bg-gray-800">
        <header className="flex items-center justify-between border-b border-ink-100 px-6 py-4 dark:border-gray-700">
          <h2 className="text-lg font-bold text-ink-900 dark:text-white">{p.id ? `Preventivo ${p.cliente}` : 'Nuovo preventivo'}</h2>
          <button onClick={onClose} className="text-ink-400 hover:text-ink-700" data-testid="preventivo-chiudi"><X className="h-6 w-6" /></button>
        </header>

        <div className="space-y-6 px-6 py-5">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Campo label="Data"><input type="date" value={p.data} onChange={(e) => set('data', e.target.value)} className="input w-full" data-testid="preventivo-data-input" /></Campo>
            <Campo label="Stato" className="col-span-2 md:col-span-3">
              <div className="flex flex-wrap gap-1" role="radiogroup">
                {STATI_PREVENTIVO.map((s) => (
                  <button key={s.id} type="button" onClick={() => set('stato', s.id)} className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${p.stato === s.id ? s.classe + ' ring-1 ring-current' : 'text-ink-500 ring-1 ring-ink-200 hover:bg-ink-50'}`} data-testid={`preventivo-stato-${s.id}`}>{s.label}</button>
                ))}
              </div>
            </Campo>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Campo label="Cliente *"><CommittenteSelect campo="nominativo" value={p.cliente} onChange={(v) => set('cliente', v)} testId="preventivo-cliente-input" placeholder="Cliente dalla rubrica" /></Campo>
            <Campo label="Indirizzo cliente (una riga per voce)">
              <textarea rows={2} value={p.indirizzo_cliente} onChange={(e) => set('indirizzo_cliente', e.target.value)} placeholder={'VIA PO N° 4\n10099 SAN MAURO TORINESE TO'} className="input w-full text-sm" data-testid="preventivo-indirizzo_cliente-input" />
            </Campo>
            <Campo label="Codice fiscale / P.IVA cliente">{input('codice_fiscale_cliente')}</Campo>
            <Campo label="Saluto nella lettera">
              <div className="flex gap-1" role="radiogroup">
                {['Gentile Signore', 'Gentile Signora'].map((s) => (
                  <button key={s} type="button" onClick={() => set('saluto', s)} className={`flex-1 rounded-md px-3 py-2 text-sm font-medium ring-1 transition-colors ${p.saluto === s ? 'bg-ink-900 text-white ring-ink-900' : 'text-ink-600 ring-ink-200 hover:bg-ink-50'}`} data-testid={`preventivo-saluto-${s.split(' ')[1].toLowerCase()}`}>{s}</button>
                ))}
              </div>
            </Campo>
            <Campo label="Immobile: indirizzo"><CommittenteSelect campo="indirizzo" value={p.indirizzo_immobile} onChange={(v) => set('indirizzo_immobile', v)} testId="preventivo-immobile-input" placeholder="Indirizzo immobile" /></Campo>
            <Campo label="Immobile: città"><CommittenteSelect campo="citta" value={p.citta_immobile} onChange={(v) => set('citta_immobile', v)} testId="preventivo-citta-input" placeholder="Città" /></Campo>
            <Campo label="Oggetto" className="md:col-span-3"><input value={p.oggetto} onChange={(e) => set('oggetto', e.target.value)} placeholder="Lascia vuoto per: prestazioni professionali relative all'immobile sito in città, via" className="input w-full" data-testid="preventivo-oggetto-input" /></Campo>
          </div>

          <VociPreventivo voci={p.voci} prestazioni={prestazioni} onChange={(v) => set('voci', v)} />

          <SpeseInterne righe={p.spese_interne} onChange={(r) => set('spese_interne', r)} perCategoria={t.perCategoria} tasse={t.tasse} speseEsatte={t.speseEsatte} spese={t.spese} />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Campo label="Note e condizioni (compaiono nel PDF)">
              <textarea rows={5} value={p.note} onChange={(e) => set('note', e.target.value)} placeholder="Es. Validità 30 giorni. Pagamento: 50% all'incarico, saldo a fine lavori." className="input w-full" data-testid="preventivo-note-input" />
            </Campo>
            <div className="rounded-xl bg-ink-50 p-4 text-sm dark:bg-gray-700/50" data-testid="preventivo-riepilogo">
              {[['Onorario', t.onorario], ['C.I.P.A.G. 5%', t.cassa], ['Spese anticipate per Vs conto', t.spese]].map(([l, v]) => (
                <div key={l as string} className="flex justify-between py-1 text-ink-600 dark:text-gray-300"><span>{l}</span><span className="tabular-nums">{euro(v as number)}</span></div>
              ))}
              <div className="flex items-center justify-between py-1 text-ink-600 dark:text-gray-300">
                <span>Imposta di bollo</span>
                <input type="number" step="0.01" min="0" value={p.bollo} onChange={(e) => set('bollo', parseFloat(e.target.value) || 0)} className="input w-24 py-1 text-right text-sm tabular-nums" data-testid="preventivo-bollo-input" />
              </div>
              <div className="mt-2 flex justify-between border-t border-ink-200 pt-2 text-base font-bold text-ink-900 dark:text-white"><span>Totale prestazione</span><span className="tabular-nums" data-testid="preventivo-totale">{euro(t.totale)}</span></div>
            </div>
          </div>
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-ink-100 px-6 py-4 dark:border-gray-700">
          <button onClick={onClose} className="btn btn-secondary" data-testid="preventivo-annulla">Annulla</button>
          <button onClick={() => salva(true)} disabled={salvando} className="btn btn-secondary flex items-center gap-2" data-testid="preventivo-salva-pdf"><FileDown className="h-4 w-4" /> Salva ed esporta PDF</button>
          <button onClick={() => salva()} disabled={salvando} className="btn btn-primary flex items-center gap-2" data-testid="preventivo-salva"><Save className="h-4 w-4" /> Salva</button>
        </footer>
      </div>
    </div>
  );
};
