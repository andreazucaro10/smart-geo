import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FileSignature, Plus, Printer, Eye, Pencil, Trash2, ShieldCheck, X } from 'lucide-react';
import { supabase } from '../services/supabase';
import { cfg, salvaImpostazioni } from '../services/impostazioni';
import { normalizzaPreventivo, type Preventivo } from '../utils/preventivi';
import { titoloDestinatario } from '../utils/saluto';
import { apriLettera, daPreventivo, datiNoti, letteraVuota, stampaLettera, type DatiLettera, type Lettera, type Polizza } from '../utils/letteraIncarico';

const Campo: React.FC<{ l: string; v: string; on: (v: string) => void; id: string; tipo?: string; ampio?: boolean; onBlur?: () => void }> = ({ l, v, on, id, tipo, ampio, onBlur }) => (
  <label className={`block ${ampio ? 'sm:col-span-2' : ''}`}>
    <span className="mb-1 block text-xs font-medium text-ink-600">{l}</span>
    <input type={tipo || 'text'} value={v} onChange={(e) => on(e.target.value)} onBlur={onBlur} className="input w-full" data-testid={`lettera-${id}`} />
  </label>
);
const Gruppo: React.FC<{ t: string; children: React.ReactNode }> = ({ t, children }) => (
  <fieldset className="rounded-lg border border-ink-200 p-4"><legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-500">{t}</legend><div className="grid gap-3 sm:grid-cols-2">{children}</div></fieldset>
);

const CardPolizza: React.FC = () => {
  const [p, setP] = useState<Polizza>(cfg().polizza);
  const set = (k: keyof Polizza) => (v: string) => setP({ ...p, [k]: v });
  const salva = async () => { await salvaImpostazioni({ ...cfg(), polizza: p }); toast.success('Polizza salvata: verrà usata nelle nuove lettere'); };
  return (
    <div className="rounded-xl border border-ink-200 bg-white p-5 dark:bg-gray-800" data-testid="polizza-card">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink-900"><ShieldCheck className="h-4 w-4" /> Polizza assicurativa (Art. 3, lettera e) <span className="text-xs font-normal text-ink-500">· si rinnova il 31 marzo</span></div>
      <div className="grid gap-3 sm:grid-cols-5">
        <Campo l="Numero polizza" v={p.numero} on={set('numero')} id="polizza-numero" />
        <Campo l="Compagnia" v={p.compagnia} on={set('compagnia')} id="polizza-compagnia" />
        <Campo l="Dal" v={p.dal} on={set('dal')} id="polizza-dal" tipo="date" />
        <Campo l="Al" v={p.al} on={set('al')} id="polizza-al" tipo="date" />
        <Campo l="Massimale (€)" v={p.massimale} on={set('massimale')} id="polizza-massimale" />
      </div>
      <button onClick={salva} className="btn btn-primary mt-3" data-testid="polizza-salva">Salva polizza</button>
    </div>
  );
};

const Editor: React.FC<{ iniziale: Lettera; preventivi: Preventivo[]; onChiudi: () => void; onSalvata: () => void }> = ({ iniziale, preventivi, onChiudi, onSalvata }) => {
  const [l, setL] = useState<Lettera>(iniziale);
  const d = l.dati;
  const set = (k: keyof DatiLettera) => (v: string) => setL({ ...l, dati: { ...d, [k]: v } });
  const setPol = (k: keyof Polizza) => (v: string) => setL({ ...l, dati: { ...d, polizza: { ...d.polizza, [k]: v } } });
  const collega = (id: string) => {
    const p = preventivi.find((x) => String(x.id) === id);
    setL({ ...l, preventivo_id: p?.id ?? null, dati: p ? daPreventivo(d, p) : d });
  };
  const completaDaNome = async () => {
    const noti = await datiNoti(d.nome);
    const vuoti = Object.fromEntries(Object.entries(noti).filter(([k, v]) => v && !String(d[k as keyof DatiLettera] || '').trim()));
    setL((x) => ({ ...x, dati: { ...x.dati, ...vuoti, titolo: x.dati.titolo || titoloDestinatario(x.dati.nome) } }));
  };
  const salva = async (stampa: boolean) => {
    if (!d.nome.trim()) return toast.error('Inserisci il committente');
    const riga = { data: d.data, destinatario: d.nome.trim(), preventivo_id: l.preventivo_id, dati: d };
    const { data, error } = l.id ? await supabase.from('lettere_incarico').update(riga).eq('id', l.id).select().single() : await supabase.from('lettere_incarico').insert(riga).select().single();
    if (error) return toast.error('Lettera non salvata');
    toast.success('Lettera salvata');
    if (stampa) await stampaLettera(data as Lettera);
    onSalvata();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" data-testid="lettera-editor">
      <div className="w-full max-w-3xl space-y-4 rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-ink-900">{l.id ? 'Modifica lettera d’incarico' : 'Nuova lettera d’incarico'}</h2><button onClick={onChiudi} className="rounded p-1 hover:bg-ink-100" data-testid="lettera-chiudi"><X className="h-5 w-5" /></button></div>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-ink-600">Collega un preventivo (facoltativo): compila da solo cliente, immobile e prestazioni</span>
          <select value={l.preventivo_id ?? ''} onChange={(e) => collega(e.target.value)} className="input w-full" data-testid="lettera-preventivo">
            <option value="">Nessun preventivo</option>
            {preventivi.map((p) => <option key={p.id} value={p.id}>{p.numero} · {p.cliente.split('\n').join(', ')} · {p.citta_immobile} {p.indirizzo_immobile}</option>)}
          </select>
        </label>
        <Gruppo t="Data e luogo">
          <Campo l="Data della lettera" v={d.data} on={set('data')} id="data" tipo="date" />
          <Campo l="Città" v={d.luogoCitta} on={set('luogoCitta')} id="luogo-citta" />
          <Campo l="Indirizzo dei locali" v={d.luogoIndirizzo} on={set('luogoIndirizzo')} id="luogo-indirizzo" ampio />
        </Gruppo>
        <Gruppo t="Committente">
          <label className="block"><span className="mb-1 block text-xs font-medium text-ink-600">Titolo</span>
            <select value={d.titolo} onChange={(e) => set('titolo')(e.target.value)} className="input w-full" data-testid="lettera-titolo">{['Sig.', 'Sig.ra', 'Sigg.', 'Spett.le'].map((t) => <option key={t}>{t}</option>)}</select></label>
          <Campo l="Nome e cognome / denominazione" v={d.nome} on={(v) => setL({ ...l, dati: { ...d, nome: v, titolo: titoloDestinatario(v) } })} onBlur={completaDaNome} id="nome" />
          <Campo l="Nato/a a (città)" v={d.nascitaCitta} on={set('nascitaCitta')} id="nascita-citta" />
          <div className="grid grid-cols-2 gap-3"><Campo l="Prov." v={d.nascitaProv} on={set('nascitaProv')} id="nascita-prov" /><Campo l="Il" v={d.nascitaData} on={set('nascitaData')} id="nascita-data" tipo="date" /></div>
          <Campo l="Codice fiscale" v={d.cf} on={(v) => set('cf')(v.toUpperCase())} id="cf" />
          <Campo l="Partita IVA (se presente)" v={d.piva} on={set('piva')} id="piva" />
          <Campo l="Residenza / sede legale (città)" v={d.sedeCitta} on={set('sedeCitta')} id="sede-citta" />
          <Campo l="Prov." v={d.sedeProv} on={set('sedeProv')} id="sede-prov" />
          <Campo l="Indirizzo di residenza / sede" v={d.sedeIndirizzo} on={set('sedeIndirizzo')} id="sede-indirizzo" ampio />
          <Campo l="In qualità di" v={d.qualita} on={set('qualita')} id="qualita" />
        </Gruppo>
        <Gruppo t="Immobile">
          <Campo l="Città" v={d.immCitta} on={set('immCitta')} id="imm-citta" />
          <Campo l="Prov." v={d.immProv} on={set('immProv')} id="imm-prov" />
          <Campo l="Indirizzo" v={d.immIndirizzo} on={set('immIndirizzo')} id="imm-indirizzo" ampio />
          <Campo l="Dati catastali (facoltativi, es. N.C.E.U. Foglio 12, Particella 345, Sub. 6)" v={d.catasto} on={set('catasto')} id="catasto" ampio />
        </Gruppo>
        <label className="block"><span className="mb-1 block text-xs font-medium text-ink-600">Art. 1 · Prestazioni richieste</span>
          <textarea value={d.prestazioni} onChange={(e) => set('prestazioni')(e.target.value)} rows={3} className="input w-full" data-testid="lettera-prestazioni" /></label>
        <Gruppo t="Polizza (Art. 3 e) · ripresa dalle impostazioni, modificabile solo per questa lettera">
          <Campo l="Numero" v={d.polizza.numero} on={setPol('numero')} id="pol-numero" />
          <Campo l="Compagnia" v={d.polizza.compagnia} on={setPol('compagnia')} id="pol-compagnia" />
          <Campo l="Dal" v={d.polizza.dal} on={setPol('dal')} id="pol-dal" tipo="date" />
          <Campo l="Al" v={d.polizza.al} on={setPol('al')} id="pol-al" tipo="date" />
        </Gruppo>
        <div className="flex justify-end gap-2">
          <button onClick={onChiudi} className="btn btn-ghost" data-testid="lettera-annulla">Annulla</button>
          <button onClick={() => salva(false)} className="btn btn-ghost" data-testid="lettera-salva">Salva</button>
          <button onClick={() => salva(true)} className="btn btn-primary inline-flex items-center gap-1" data-testid="lettera-stampa"><Printer className="h-4 w-4" /> Stampa</button>
        </div>
      </div>
    </div>
  );
};

export default function LettereIncarico() {
  const [lettere, setLettere] = useState<Lettera[] | null>(null);
  const [manca, setManca] = useState(false);
  const [preventivi, setPreventivi] = useState<Preventivo[]>([]);
  const [aperta, setAperta] = useState<Lettera | null>(null);
  const carica = async () => {
    const { data, error } = await supabase.from('lettere_incarico').select('*').order('created_at', { ascending: false });
    if (error) { setManca(true); setLettere([]); return; }
    setLettere(data as Lettera[]);
  };
  useEffect(() => {
    carica();
    supabase.from('preventivi').select('*').order('created_at', { ascending: false }).limit(300).then(({ data }) => setPreventivi((data || []).map((p) => normalizzaPreventivo(p))));
  }, []);
  const elimina = async (l: Lettera) => {
    if (!confirm(`Eliminare la lettera di ${l.destinatario}?`)) return;
    await supabase.from('lettere_incarico').delete().eq('id', l.id!);
    carica();
  };
  const numeroPrev = (id: number | null) => preventivi.find((p) => p.id === id)?.numero || '';
  return (
    <div className="space-y-6" data-testid="lettere-incarico-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink-900"><FileSignature className="h-6 w-6" /> Lettere d’incarico</h1>
        <button onClick={() => setAperta({ data: '', destinatario: '', preventivo_id: null, dati: letteraVuota() })} className="btn btn-primary inline-flex items-center gap-1" data-testid="lettera-nuova"><Plus className="h-4 w-4" /> Nuova lettera</button>
      </div>
      {manca && <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Manca la tabella delle lettere nel database: esegui lo script SQL indicato.</p>}
      <CardPolizza />
      <div className="overflow-x-auto rounded-xl border border-ink-200 bg-white dark:bg-gray-800">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-ink-50 text-left text-xs uppercase text-ink-500"><tr><th className="px-4 py-3">Data</th><th className="px-4 py-3">Committente</th><th className="px-4 py-3">Immobile</th><th className="px-4 py-3">Preventivo</th><th className="px-4 py-3 text-right">Azioni</th></tr></thead>
          <tbody className="divide-y divide-ink-100">
            {(lettere || []).length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-ink-500">Nessuna lettera d’incarico ancora creata.</td></tr>}
            {(lettere || []).map((l) => (
              <tr key={l.id} data-testid={`lettera-riga-${l.id}`}>
                <td className="px-4 py-3 tabular-nums">{l.data.split('-').reverse().join('/')}</td>
                <td className="px-4 py-3 font-medium text-ink-900">{l.dati.titolo} {l.destinatario}</td>
                <td className="px-4 py-3 text-ink-600">{[l.dati.immIndirizzo, l.dati.immCitta].filter(Boolean).join(', ')}</td>
                <td className="px-4 py-3 text-ink-600">{numeroPrev(l.preventivo_id)}</td>
                <td className="px-4 py-3"><div className="flex justify-end gap-1">
                  <button onClick={() => apriLettera(l)} className="rounded p-1.5 hover:bg-ink-100" title="Apri PDF" data-testid={`lettera-apri-${l.id}`}><Eye className="h-4 w-4" /></button>
                  <button onClick={() => stampaLettera(l)} className="rounded p-1.5 hover:bg-ink-100" title="Scarica / stampa PDF" data-testid={`lettera-scarica-${l.id}`}><Printer className="h-4 w-4" /></button>
                  <button onClick={() => setAperta(l)} className="rounded p-1.5 hover:bg-ink-100" title="Modifica" data-testid={`lettera-modifica-${l.id}`}><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => elimina(l)} className="rounded p-1.5 text-red-600 hover:bg-red-50" title="Elimina" data-testid={`lettera-elimina-${l.id}`}><Trash2 className="h-4 w-4" /></button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {aperta && <Editor iniziale={aperta} preventivi={preventivi} onChiudi={() => setAperta(null)} onSalvata={() => { setAperta(null); carica(); }} />}
    </div>
  );
}
