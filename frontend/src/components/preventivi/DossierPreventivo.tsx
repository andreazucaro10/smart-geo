import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, FileText, Paperclip, Plus, X } from 'lucide-react';
import { supabase } from '../../services/supabase';
import { useAuthStore } from '../../store/authStore';
import type { Dossier } from '../../utils/preventivi';
import { COPERTINE } from '../../utils/copertine';

export const BUCKET_ALLEGATI = 'allegati-preventivi';
const sposta = <T,>(a: T[], i: number, d: number) => { const n = [...a]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; };

// Copertina, relazione tecnica preliminare ed elaborati grafici del preventivo completo
export const DossierPreventivo: React.FC<{ dossier: Dossier; onChange: (d: Dossier) => void }> = ({ dossier, onChange }) => {
  const studio = useAuthStore((s) => s.user?.id);
  const [caricando, setCaricando] = useState(false);
  const set = <K extends keyof Dossier>(k: K, v: Dossier[K]) => onChange({ ...dossier, [k]: v });

  const carica = async (files: FileList | null) => {
    const pdf = [...(files || [])].filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (!pdf.length) return toast.error('Puoi allegare solo file PDF');
    setCaricando(true);
    const nuovi = [];
    for (const f of pdf) {
      const percorso = `${studio}/${Date.now()}-${f.name.replace(/[^\w.-]+/g, '_')}`;
      const { error } = await supabase.storage.from(BUCKET_ALLEGATI).upload(percorso, f, { contentType: 'application/pdf' });
      if (error) { toast.error(`Caricamento non riuscito: ${f.name}`); continue; }
      nuovi.push({ nome: f.name.replace(/\.pdf$/i, ''), percorso });
    }
    setCaricando(false);
    if (nuovi.length) { set('allegati', [...dossier.allegati, ...nuovi]); toast.success(`${nuovi.length} elaborat${nuovi.length === 1 ? 'o allegato' : 'i allegati'}`); }
  };

  return (
    <div className="space-y-5 rounded-xl border border-ink-200 bg-ink-50/50 p-5 dark:border-gray-700 dark:bg-gray-800/40" data-testid="dossier-preventivo">
      <div>
        <label className="label">Stile della copertina</label>
        <select value={dossier.copertina || 1} onChange={(e) => set('copertina', Number(e.target.value))} className="input w-full" data-testid="dossier-copertina">
          {COPERTINE.map((nome, i) => <option key={nome} value={i + 1}>{i + 1}. {nome}</option>)}
        </select>
      </div>

      <div>
        <label className="label">Titolo del lavoro in copertina</label>
        <input value={dossier.titolo} onChange={(e) => set('titolo', e.target.value)} placeholder="Es. Regolarizzazione edilizia e catastale dell'unità immobiliare" className="input w-full" data-testid="dossier-titolo" />
        <p className="mt-1 text-xs text-ink-500">Se lo lasci vuoto in copertina va l&apos;oggetto del preventivo.</p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-white"><FileText className="h-4 w-4" /> Relazione tecnica preliminare</div>
        {dossier.paragrafi.map((par, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-ink-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800" data-testid={`dossier-paragrafo-${i}`}>
            <div className="flex items-center gap-2">
              <span className="w-5 text-sm font-semibold text-ink-400">{i + 1}.</span>
              <input value={par.titolo} onChange={(e) => set('paragrafi', dossier.paragrafi.map((x, j) => (j === i ? { ...x, titolo: e.target.value } : x)))} placeholder="Titolo del paragrafo" className="input flex-1 font-medium" data-testid={`dossier-paragrafo-titolo-${i}`} />
              <button type="button" disabled={i === 0} onClick={() => set('paragrafi', sposta(dossier.paragrafi, i, -1))} className="rounded p-1.5 text-ink-400 hover:bg-ink-100 disabled:opacity-30" title="Sposta su"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" disabled={i === dossier.paragrafi.length - 1} onClick={() => set('paragrafi', sposta(dossier.paragrafi, i, 1))} className="rounded p-1.5 text-ink-400 hover:bg-ink-100 disabled:opacity-30" title="Sposta giù"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" onClick={() => set('paragrafi', dossier.paragrafi.filter((_, j) => j !== i))} className="rounded p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600" title="Togli paragrafo" data-testid={`dossier-paragrafo-togli-${i}`}><X className="h-4 w-4" /></button>
            </div>
            <textarea value={par.testo} onChange={(e) => set('paragrafi', dossier.paragrafi.map((x, j) => (j === i ? { ...x, testo: e.target.value } : x)))} rows={5} placeholder="Scrivi il testo. Una riga vuota crea un nuovo capoverso; le righe che iniziano con - diventano un elenco." className="input min-h-[8rem] w-full resize-y" data-testid={`dossier-paragrafo-testo-${i}`} />
          </div>
        ))}
        <button type="button" onClick={() => set('paragrafi', [...dossier.paragrafi, { titolo: '', testo: '' }])} className="inline-flex items-center gap-1 text-xs font-semibold text-ink-700 hover:underline dark:text-gray-200" data-testid="dossier-paragrafo-aggiungi"><Plus className="h-3.5 w-3.5" /> Aggiungi paragrafo</button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-white"><Paperclip className="h-4 w-4" /> Elaborati grafici (PDF)</div>
        {dossier.allegati.map((a, i) => (
          <div key={a.percorso} className="flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800" data-testid={`dossier-allegato-${i}`}>
            <span className="w-5 text-sm font-semibold text-ink-400">{i + 1}.</span>
            <input value={a.nome} onChange={(e) => set('allegati', dossier.allegati.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))} className="input flex-1" title="Nome dell'elaborato" data-testid={`dossier-allegato-nome-${i}`} />
            <button type="button" onClick={async () => { const { data } = await supabase.storage.from(BUCKET_ALLEGATI).createSignedUrl(a.percorso, 300); if (data) window.open(data.signedUrl, '_blank'); }} className="text-xs font-medium text-ink-600 hover:underline" data-testid={`dossier-allegato-apri-${i}`}>Apri</button>
            <button type="button" disabled={i === 0} onClick={() => set('allegati', sposta(dossier.allegati, i, -1))} className="rounded p-1.5 text-ink-400 hover:bg-ink-100 disabled:opacity-30" title="Sposta su"><ArrowUp className="h-4 w-4" /></button>
            <button type="button" disabled={i === dossier.allegati.length - 1} onClick={() => set('allegati', sposta(dossier.allegati, i, 1))} className="rounded p-1.5 text-ink-400 hover:bg-ink-100 disabled:opacity-30" title="Sposta giù"><ArrowDown className="h-4 w-4" /></button>
            <button type="button" onClick={() => set('allegati', dossier.allegati.filter((_, j) => j !== i))} className="rounded p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-600" title="Togli dal preventivo" data-testid={`dossier-allegato-togli-${i}`}><X className="h-4 w-4" /></button>
          </div>
        ))}
        <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-dashed border-ink-300 px-3 py-2 text-xs font-semibold text-ink-700 hover:bg-white dark:text-gray-200 ${caricando ? 'pointer-events-none opacity-60' : ''}`} data-testid="dossier-allegato-carica">
          <Plus className="h-3.5 w-3.5" /> {caricando ? 'Caricamento\u2026' : 'Allega elaborati PDF'}
          <input type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={(e) => { carica(e.target.files); e.target.value = ''; }} data-testid="dossier-allegato-input" />
        </label>
      </div>
      <p className="text-xs text-ink-500">Ordine del PDF: copertina, relazione tecnica preliminare, elaborati grafici, preventivo di spesa.</p>
    </div>
  );
};
