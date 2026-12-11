import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { FONT, PESI, pocoLeggibile, type Elemento, type Modalita, type Stile } from '../../utils/temaPersonalizzato';

const RigaColore: React.FC<{ label: string; valore?: string; base: string; onChange: (v?: string) => void; testId: string }> = ({ label, valore, base, onChange, testId }) => (
  <div className="flex items-center justify-between gap-3" data-testid={testId}>
    <span className="text-sm text-ink-600">{label}</span>
    <div className="flex items-center gap-2">
      <input type="color" value={valore || base} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-ink-300 bg-transparent p-0.5" data-testid={`${testId}-picker`} />
      <input value={valore || ''} placeholder="Predefinito" onChange={(e) => onChange(/^#[0-9a-f]{6}$/i.test(e.target.value) ? e.target.value : e.target.value ? valore : undefined)} className="input h-8 w-28 font-mono text-xs" data-testid={`${testId}-codice`} />
      {valore && <button type="button" onClick={() => onChange(undefined)} className="text-ink-400 hover:text-ink-700" title="Predefinito" data-testid={`${testId}-reset`}><RotateCcw className="h-3.5 w-3.5" /></button>}
    </div>
  </div>
);

const ControlliTesto: React.FC<{ s: Stile; set: (p: Partial<Stile>) => void; testId: string }> = ({ s, set, testId }) => (
  <div className="space-y-3">
    <div className="grid grid-cols-2 gap-3">
      <label className="text-xs text-ink-500">Font
        <select value={s.font || ''} onChange={(e) => set({ font: e.target.value || undefined })} className="input mt-1 h-9 text-sm" data-testid={`${testId}-font`}>
          <option value="">Predefinito</option>
          {FONT.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
        </select>
      </label>
      <label className="text-xs text-ink-500">Grassetto
        <select value={s.peso || ''} onChange={(e) => set({ peso: Number(e.target.value) || undefined })} className="input mt-1 h-9 text-sm" data-testid={`${testId}-peso`}>
          <option value="">Predefinito</option>
          {PESI.map((p) => <option key={p.v} value={p.v}>{p.t}</option>)}
        </select>
      </label>
    </div>
    <div className="flex items-center gap-3">
      <span className="w-24 text-xs text-ink-500">Dimensione {s.dimensione ? `${s.dimensione}px` : '(predef.)'}</span>
      <input type="range" min={10} max={32} value={s.dimensione || 14} onChange={(e) => set({ dimensione: Number(e.target.value) })} className="flex-1 accent-current" data-testid={`${testId}-dimensione`} />
      {s.dimensione && <button type="button" onClick={() => set({ dimensione: undefined })} className="text-ink-400 hover:text-ink-700" title="Predefinito"><RotateCcw className="h-3.5 w-3.5" /></button>}
    </div>
    <label className="flex items-center gap-2 text-sm text-ink-600">
      <input type="checkbox" checked={!!s.corsivo} onChange={(e) => set({ corsivo: e.target.checked || undefined })} data-testid={`${testId}-corsivo`} /> Corsivo
    </label>
  </div>
);

export const EditorElemento: React.FC<{ el: Elemento; zona: string; stile: Stile; modalita: Modalita; base?: string; onChange: (s: Stile) => void }> = ({ el, zona, stile, modalita, base, onChange }) => {
  const set = (p: Partial<Stile>) => onChange(Object.fromEntries(Object.entries({ ...stile, ...p }).filter(([, v]) => v !== undefined && v !== '')) as Stile);
  const scuro = modalita === 'scuro';
  const sfondoEsempio = stile.sfondo || (scuro ? '#1F1F1F' : '#FFFFFF');
  const testoEsempio = stile.testo || (el.p === 'c' ? '#FFFFFF' : scuro ? '#D6D6D6' : '#262626');
  const tid = `aspetto-editor-${el.id.replace(/:/g, '-')}`;
  return (
    <div className="space-y-4" data-testid={tid}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">{zona} · {scuro ? 'Modalità scura' : 'Modalità chiara'}</p>
          <h3 className="text-base font-semibold text-ink-800">{el.label}</h3>
        </div>
        <button type="button" onClick={() => onChange({})} className="btn btn-outline h-8 gap-1.5 px-3 text-xs" data-testid={`${tid}-ripristina`}><RotateCcw className="h-3.5 w-3.5" /> Ripristina</button>
      </div>
      <div className="rounded-lg border p-4" style={{ background: scuro ? '#141414' : '#F5F5F5', borderColor: scuro ? '#333' : '#E5E5E5' }}>
        <div className="rounded-md px-4 py-3" style={{ background: el.p === 'c' ? stile.sfondo || base : sfondoEsempio, color: testoEsempio, border: `1px solid ${stile.bordo || 'transparent'}`, fontFamily: stile.font ? `'${stile.font}', sans-serif` : undefined, fontSize: stile.dimensione, fontWeight: stile.peso, fontStyle: stile.corsivo ? 'italic' : undefined }} data-testid={`${tid}-anteprima`}>
          {el.p === 'c' ? el.label : 'Esempio di testo · 1.250,00 €'}
        </div>
      </div>
      {pocoLeggibile(stile.testo, stile.sfondo) && <p className="flex items-center gap-2 text-xs font-medium text-amber-700" data-testid={`${tid}-poco-leggibile`}><AlertTriangle className="h-4 w-4" /> Poco leggibile: testo e sfondo sono troppo simili</p>}
      <div className="space-y-2.5">
        {el.p.includes('c') && <RigaColore label="Colore" valore={stile.sfondo} base={base || '#888888'} onChange={(v) => set({ sfondo: v })} testId={`${tid}-colore`} />}
        {el.p.includes('t') && <RigaColore label="Colore del testo" valore={stile.testo} base={scuro ? '#D6D6D6' : '#262626'} onChange={(v) => set({ testo: v })} testId={`${tid}-testo`} />}
        {el.p.includes('s') && <RigaColore label="Colore di sfondo" valore={stile.sfondo} base={scuro ? '#1F1F1F' : '#FFFFFF'} onChange={(v) => set({ sfondo: v })} testId={`${tid}-sfondo`} />}
        {el.p.includes('b') && <RigaColore label="Colore del bordo" valore={stile.bordo} base={scuro ? '#363636' : '#D4D4D4'} onChange={(v) => set({ bordo: v })} testId={`${tid}-bordo`} />}
      </div>
      {el.p.includes('f') && <ControlliTesto s={stile} set={set} testId={tid} />}
    </div>
  );
};
