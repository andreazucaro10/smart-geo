import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FileSignature, Plus, Printer, Eye, Pencil, Trash2, ShieldCheck, X, UserPlus, FileCheck, FileText } from 'lucide-react';
import { ModelloLettera } from '../components/lettere/ModelloLettera';
import { supabase } from '../services/supabase';
import { cfg, salvaImpostazioni } from '../services/impostazioni';
import { normalizzaPreventivo, type Preventivo } from '../utils/preventivi';
import {
  anteprimaLettera, campiMancanti, capitalizza, daCodiceFiscale, daPreventivo, datiNoti, letteraVuota, nataAllEstero, nomiDestinatari, normalizzaDati,
  provinciaDi, qualitaPer, modelloAttuale, soggettoVuoto, validaCodiceFiscale, stampaLettera, type DatiLettera, type Lettera, type Polizza, type Soggetto,
} from '../utils/letteraIncarico';

type CampoProps = { l: string; v: string; on: (v: string) => void; id: string; tipo?: string; ampio?: boolean; onBlur?: () => void; obbl?: boolean; errore?: boolean };
const Campo: React.FC<CampoProps> = ({ l, v, on, id, tipo, ampio, onBlur, obbl, errore }) => (
  <label className={`block ${ampio ? 'sm:col-span-2' : ''}`}>
    <span className="mb-1 block text-xs font-medium text-ink-600">{l}{obbl ? <span className="text-red-600"> *</span> : <span className="text-ink-400"> (facoltativo)</span>}</span>
    <input type={tipo || 'text'} value={v} onChange={(e) => on(e.target.value)} onBlur={onBlur} className={`input w-full ${errore ? 'border-red-500 ring-1 ring-red-300' : ''}`} data-testid={`lettera-${id}`} />
  </label>
);
const Gruppo: React.FC<{ t: string; children: React.ReactNode; azione?: React.ReactNode }> = ({ t, children, azione }) => (
  <fieldset className="rounded-lg border border-ink-200 p-4">
    <legend className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-ink-500">{t}{azione}</legend>
    <div className="grid gap-3 sm:grid-cols-2">{children}</div>
  </fieldset>
);

const CardPolizza: React.FC = () => {
  const [p, setP] = useState<Polizza>(cfg().polizza);
  const set = (k: keyof Polizza) => (v: string) => setP({ ...p, [k]: v });
  const salva = async () => { await salvaImpostazioni({ ...cfg(), polizza: p }); toast.success('Polizza salvata: verrà usata nelle nuove lettere'); };
  return (
    <div className="rounded-xl border border-ink-200 bg-white p-5 dark:bg-gray-800" data-testid="polizza-card">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-900"><ShieldCheck className="h-4 w-4" /> Polizza assicurativa (Art. 3, lettera e) <span className="text-xs font-normal text-ink-500">· usata in tutte le nuove lettere · si rinnova il 31 marzo</span></div>
      <div className="grid gap-3 sm:grid-cols-5">
        <Campo l="Numero polizza" v={p.numero} on={set('numero')} id="polizza-numero" obbl />
        <Campo l="Compagnia" v={p.compagnia} on={set('compagnia')} id="polizza-compagnia" obbl />
        <Campo l="Dal" v={p.dal} on={set('dal')} id="polizza-dal" tipo="date" obbl />
        <Campo l="Al" v={p.al} on={set('al')} id="polizza-al" tipo="date" obbl />
        <Campo l="Massimale (€)" v={p.massimale} on={set('massimale')} id="polizza-massimale" obbl />
      </div>
      <button onClick={salva} className="btn btn-primary mt-3" data-testid="polizza-salva">Salva polizza</button>
    </div>
  );
};

type SchedaProps = { s: Soggetto; i: number; n: number; err: (k: string) => boolean; onCambia: (s: Soggetto) => void; onTogli: () => void };
const SchedaSoggetto: React.FC<SchedaProps> = ({ s, i, n, err, onCambia, onTogli }) => {
  const set = (k: keyof Soggetto) => (v: string) => onCambia({ ...s, [k]: v });
  const soc = s.titolo === 'Spett.le';
  const id = (k: string) => `c${i}-${k}`;
  const [cfErrato, setCfErrato] = useState(false);
  const verificaCf = async (cf: string) => setCfErrato(!!cf && !(await validaCodiceFiscale(cf, soc)));
  useEffect(() => { if (s.cf.length >= 16 || !s.cf) { verificaCf(s.cf); } }, [s.cf, soc]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiaCf = async (v: string) => {
    const cf = v.toUpperCase().replace(/\s/g, '');
    onCambia({ ...s, cf });
    if (cf.length < 16) setCfErrato(false);
    const da = cf.length === 16 ? await daCodiceFiscale(cf) : null;
    const prima = !da && cf.length === 16 ? await daCodiceFiscale(s.cf) : null;
    if (prima && s.nascitaCitta === prima.nascitaCitta && s.nascitaData === prima.nascitaData) onCambia({ ...s, cf, nascitaCitta: '', nascitaProv: '', nascitaData: '' });
    if (da) { const titolo = soc ? s.titolo : da.titolo!; onCambia({ ...s, cf, ...da, titolo, qualita: qualitaPer(titolo, s.qualita) }); toast.success('Dati di nascita ricavati dal codice fiscale'); }
  };
  const completa = async () => {
    const noti = await datiNoti(s.nome);
    const vuoti = Object.fromEntries(Object.entries(noti).filter(([k, v]) => v && !String(s[k as keyof Soggetto] || '').trim()));
    if (Object.keys(vuoti).length) onCambia({ ...s, ...vuoti });
  };
  const provinciaSede = async () => { const p = await provinciaDi(s.sedeCitta); if (p) onCambia({ ...s, sedeProv: p }); };
  const titoli = n > 1 ? ['Sig.', 'Sig.ra'] : ['Sig.', 'Sig.ra', 'Spett.le'];
  return (
    <Gruppo t={n > 1 ? `Committente ${i + 1}` : 'Committente'} azione={n > 1 && <button onClick={onTogli} className="rounded p-0.5 text-red-600 hover:bg-red-50" title="Togli committente" data-testid={`lettera-${id('togli')}`}><Trash2 className="h-3.5 w-3.5" /></button>}>
      <label className="block"><span className="mb-1 block text-xs font-medium text-ink-600">Titolo<span className="text-red-600"> *</span></span>
        <select value={s.titolo} onChange={(e) => onCambia({ ...s, titolo: e.target.value, qualita: qualitaPer(e.target.value, s.qualita) })} className="input w-full" data-testid={`lettera-${id('titolo')}`}>{titoli.map((t) => <option key={t}>{t}</option>)}</select></label>
      <Campo l={soc ? 'Denominazione' : 'Nome e cognome'} v={s.nome} on={set('nome')} onBlur={completa} id={id('nome')} obbl errore={err(`${i}.nome`)} />
      <div>
        <Campo l={soc ? 'Codice fiscale' : 'Codice fiscale (compila da solo nascita e data)'} v={s.cf} on={cambiaCf} onBlur={() => verificaCf(s.cf)} id={id('cf')} obbl errore={err(`${i}.cf`) || cfErrato} />
        {cfErrato && <p className="mt-1 text-xs font-semibold text-red-600" data-testid={`lettera-${id('cf-errore')}`}>Codice fiscale non valido.</p>}
      </div>
      <Campo l="Partita IVA" v={s.piva} on={set('piva')} id={id('piva')} />
      {!soc && <>
        <Campo l="Nato/a a" v={s.nascitaCitta} on={set('nascitaCitta')} id={id('nascita-citta')} obbl errore={err(`${i}.nascitaCitta`)} />
        <div className="grid grid-cols-2 gap-3">
          <Campo l="Prov. di nascita" v={s.nascitaProv} on={(v) => set('nascitaProv')(v.toUpperCase())} id={id('nascita-prov')} obbl={!nataAllEstero(s.cf)} errore={err(`${i}.nascitaProv`)} />
          <Campo l="Data di nascita" v={s.nascitaData} on={set('nascitaData')} id={id('nascita-data')} tipo="date" obbl errore={err(`${i}.nascitaData`)} />
        </div>
      </>}
      <Campo l={soc ? 'Sede legale (città)' : 'Residenza (città)'} v={s.sedeCitta} on={set('sedeCitta')} onBlur={provinciaSede} id={id('sede-citta')} obbl errore={err(`${i}.sedeCitta`)} />
      <Campo l={soc ? 'Prov. della sede' : 'Prov. di residenza'} v={s.sedeProv} on={(v) => set('sedeProv')(v.toUpperCase())} id={id('sede-prov')} obbl errore={err(`${i}.sedeProv`)} />
      <Campo l={soc ? 'Indirizzo della sede' : 'Indirizzo di residenza'} v={s.sedeIndirizzo} on={set('sedeIndirizzo')} id={id('sede-indirizzo')} ampio obbl errore={err(`${i}.sedeIndirizzo`)} />
      <Campo l="In qualità di" v={s.qualita} on={set('qualita')} id={id('qualita')} obbl errore={err(`${i}.qualita`)} />
    </Gruppo>
  );
};

const Editor: React.FC<{ iniziale: Lettera; preventivi: Preventivo[]; onChiudi: () => void; onSalvata: () => void }> = ({ iniziale, preventivi, onChiudi, onSalvata }) => {
  const [l, setL] = useState<Lettera>({ ...iniziale, dati: normalizzaDati(iniziale.dati) });
  const [tentato, setTentato] = useState(false);
  const d = l.dati;
  const errori = tentato ? campiMancanti(d) : [];
  const aggiorna = (dati: DatiLettera) => setL((x) => ({ ...x, dati }));
  const set = (k: 'data' | 'luogoCitta' | 'luogoIndirizzo' | 'immCitta' | 'immProv' | 'immIndirizzo' | 'prestazioni') => (v: string) => aggiorna({ ...d, [k]: v });
  const setSoggetto = (i: number) => (s: Soggetto) => setL((x) => ({ ...x, dati: { ...x.dati, committenti: x.dati.committenti.map((c, j) => (j === i ? s : c)) } }));
  const collega = async (id: string) => {
    const p = preventivi.find((x) => String(x.id) === id);
    if (!p) return setL({ ...l, preventivo_id: null });
    const dati = daPreventivo(d, p);
    const committenti = await Promise.all(dati.committenti.map(async (c) => {
      const da = c.titolo !== 'Spett.le' && c.cf ? await daCodiceFiscale(c.cf) : null;
      const sedeProv = c.sedeProv || (await provinciaDi(c.sedeCitta));
      return da ? { ...c, ...da, sedeProv, qualita: qualitaPer(da.titolo!, c.qualita) } : { ...c, sedeProv };
    }));
    const immProv = (await provinciaDi(dati.immCitta)) || dati.immProv;
    setL((x) => ({ ...x, preventivo_id: p.id ?? null, dati: { ...dati, committenti, immProv } }));
  };
  const provinciaImmobile = async () => { const p = await provinciaDi(d.immCitta); if (p) setL((x) => ({ ...x, dati: { ...x.dati, immProv: p } })); };
  const err = (k: string) => errori.includes(k);
  const salva = async () => {
    const mancano = campiMancanti(d);
    setTentato(true);
    if (mancano.length) return toast.error(`Compila i campi obbligatori (${mancano.length} mancanti, evidenziati in rosso)`);
    const dati = { ...d, polizza: l.id ? d.polizza : { ...cfg().polizza }, modello: l.id ? d.modello : modelloAttuale() };
    const riga = { data: d.data, destinatario: nomiDestinatari(dati).split('\n').join(' e '), preventivo_id: l.preventivo_id, dati };
    const { error } = l.id ? await supabase.from('lettere_incarico').update(riga).eq('id', l.id).select().single() : await supabase.from('lettere_incarico').insert(riga).select().single();
    if (error) return toast.error('Lettera non salvata');
    toast.success('Lettera salvata');
    onSalvata();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" data-testid="lettera-editor">
      <div className="w-full max-w-3xl space-y-4 rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-ink-900">{l.id ? 'Modifica lettera d’incarico' : 'Nuova lettera d’incarico'}</h2><button onClick={onChiudi} className="rounded p-1 hover:bg-ink-100" data-testid="lettera-chiudi"><X className="h-5 w-5" /></button></div>
        <p className="text-xs text-ink-500"><span className="text-red-600">*</span> campo obbligatorio</p>
        {l.id && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="lettera-modello-archiviato">
            Lettera archiviata: usa il testo del modello di quando è stata creata, così resta com’era.
            <button onClick={() => aggiorna({ ...d, modello: structuredClone(modelloAttuale()) })} className="font-semibold underline" data-testid="lettera-usa-modello-attuale">Applica il modello attuale</button>
          </div>
        )}
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-ink-600">Collega un preventivo (facoltativo): compila da solo committenti, immobile e prestazioni</span>
          <select value={l.preventivo_id ?? ''} onChange={(e) => collega(e.target.value)} className="input w-full" data-testid="lettera-preventivo">
            <option value="">Nessun preventivo</option>
            {preventivi.map((p) => <option key={p.id} value={p.id}>{p.numero} · {p.cliente.split('\n').join(', ')} · {p.citta_immobile} {p.indirizzo_immobile}</option>)}
          </select>
        </label>
        <Gruppo t="Data e luogo">
          <Campo l="Data della lettera" v={d.data} on={set('data')} id="data" tipo="date" obbl />
          <Campo l="Città" v={d.luogoCitta} on={set('luogoCitta')} id="luogo-citta" obbl />
          <Campo l="Indirizzo dei locali" v={d.luogoIndirizzo} on={set('luogoIndirizzo')} id="luogo-indirizzo" ampio obbl />
        </Gruppo>
        {d.committenti.map((s, i) => (
          <SchedaSoggetto key={i} s={s} i={i} n={d.committenti.length} err={err} onCambia={setSoggetto(i)} onTogli={() => aggiorna({ ...d, committenti: d.committenti.filter((_, j) => j !== i) })} />
        ))}
        <button onClick={() => aggiorna({ ...d, committenti: [...d.committenti.map((c) => (c.titolo === 'Spett.le' ? { ...c, titolo: 'Sig.' } : c)), soggettoVuoto()] })} className="btn btn-ghost inline-flex items-center gap-1" data-testid="lettera-aggiungi-committente"><UserPlus className="h-4 w-4" /> Aggiungi committente</button>
        <Gruppo t="Immobile">
          <Campo l="Città" v={d.immCitta} on={set('immCitta')} onBlur={provinciaImmobile} id="imm-citta" obbl errore={err('immCitta')} />
          <Campo l="Provincia (si compila dalla città)" v={d.immProv} on={(v) => set('immProv')(v.toUpperCase())} id="imm-prov" obbl errore={err('immProv')} />
          <Campo l="Indirizzo dell’immobile" v={d.immIndirizzo} on={set('immIndirizzo')} id="imm-indirizzo" ampio obbl errore={err('immIndirizzo')} />
        </Gruppo>
        <label className="block"><span className="mb-1 block text-xs font-medium text-ink-600">Incarico · Prestazioni richieste (Art. 1)<span className="text-red-600"> *</span></span>
          <textarea value={d.prestazioni} onChange={(e) => set('prestazioni')(e.target.value)} rows={3} className={`input w-full ${err('prestazioni') ? 'border-red-500 ring-1 ring-red-300' : ''}`} data-testid="lettera-prestazioni" /></label>
        <div className="flex justify-end gap-2">
          <button onClick={onChiudi} className="btn btn-ghost" data-testid="lettera-annulla">Annulla</button>
          <button onClick={() => anteprimaLettera({ ...d, modello: l.id ? d.modello : modelloAttuale() })} className="btn btn-ghost inline-flex items-center gap-1" data-testid="lettera-anteprima"><Eye className="h-4 w-4" /> Anteprima</button>
          <button onClick={salva} className="btn btn-primary" data-testid="lettera-salva">Salva</button>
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
  const [modello, setModello] = useState(false);
  const carica = async () => {
    const { data, error } = await supabase.from('lettere_incarico').select('*').order('created_at', { ascending: false });
    if (error) { setManca(true); setLettere([]); return; }
    setLettere((data as Lettera[]).map((l) => ({ ...l, dati: normalizzaDati(l.dati) })));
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
  const titolo = (l: Lettera) => (l.dati.committenti.length > 1 ? 'Sigg.' : l.dati.committenti[0]?.titolo || '');
  return (
    <div className="space-y-6" data-testid="lettere-incarico-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink-900"><FileSignature className="h-6 w-6" /> Lettere d’incarico</h1>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setModello(true)} className="btn btn-ghost inline-flex items-center gap-1" data-testid="lettera-modello"><FileText className="h-4 w-4" /> Modifica modello</button>
          <button onClick={() => setAperta({ data: '', destinatario: '', preventivo_id: null, dati: letteraVuota() })} className="btn btn-primary inline-flex items-center gap-1" data-testid="lettera-nuova"><Plus className="h-4 w-4" /> Nuova lettera</button>
        </div>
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
                <td className="px-4 py-3 font-medium text-ink-900">{titolo(l)} {l.destinatario}</td>
                <td className="px-4 py-3 text-ink-600">{[l.dati.immIndirizzo, l.dati.immCitta].filter(Boolean).map(capitalizza).join(', ')}</td>
                <td className="px-4 py-3 text-ink-600">{numeroPrev(l.preventivo_id)}</td>
                <td className="px-4 py-3"><div className="flex justify-end gap-1.5">
                  {[
                    { azione: () => setAperta(l), label: 'Modifica', Icona: Pencil, id: 'modifica', stile: 'border-blue-200 text-blue-700 hover:bg-blue-50' },
                    { azione: () => anteprimaLettera(l.dati), label: 'Anteprima PDF', Icona: Eye, id: 'anteprima', stile: 'border-gray-300 text-gray-800 hover:bg-gray-100' },
                    { azione: () => stampaLettera(l, true), label: 'PDF con firma digitale', Icona: FileCheck, id: 'pdf-firmato', stile: 'border-gray-300 text-gray-800 hover:bg-gray-100' },
                    { azione: () => stampaLettera(l, false), label: 'PDF da firmare a mano', Icona: Printer, id: 'pdf-da-firmare', stile: 'border-gray-300 text-gray-800 hover:bg-gray-100' },
                    { azione: () => elimina(l), label: 'Elimina', Icona: Trash2, id: 'elimina', stile: 'border-red-200 text-red-600 hover:bg-red-50' },
                  ].map(({ azione, label, Icona, id, stile }) => (
                    <button key={id} onClick={azione} title={label} aria-label={label} className={`inline-flex items-center rounded-md border bg-white px-2 py-1.5 transition-colors dark:bg-gray-800 ${stile}`} data-testid={`lettera-${id}-${l.id}`}><Icona className="h-4 w-4" /></button>
                  ))}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {modello && <ModelloLettera onChiudi={() => setModello(false)} />}
      {aperta && <Editor iniziale={aperta} preventivi={preventivi} onChiudi={() => setAperta(null)} onSalvata={() => { setAperta(null); carica(); }} />}
    </div>
  );
}
