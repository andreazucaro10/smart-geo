import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  testId: string;
  placeholder?: string;
  aggiungi?: string;
  sottovoci?: boolean;
}

// Le righe dopo una voce che termina con ":" sono sottovoci (a, b, c…), come nel PDF
const numera = (righe: string[]) => {
  let n = 0;
  let s = -1;
  return righe.map((r) => {
    if (s >= 0) return { sotto: true, etichetta: `${String.fromCharCode(97 + s++)})` };
    if (r.trim().endsWith(':')) s = 0;
    return { sotto: false, etichetta: `${++n}.` };
  });
};

// Attività "consistente in": una riga per voce, salvate come testo separato da a capo
export const RigheEditor: React.FC<Props> = ({ value, onChange, testId, placeholder = 'descrizione attività', aggiungi = 'Aggiungi attività', sottovoci = false }) => {
  const dividi = (v: string) => (v === '' ? [] : v.split('\n'));
  const [righe, setRighe] = useState(() => dividi(value));
  useEffect(() => {
    setRighe((r) => (r.join('\n') === value ? r : dividi(value)));
  }, [value]);
  const salva = (r: string[]) => {
    setRighe(r);
    onChange(r.join('\n'));
  };
  const etichette = sottovoci ? numera(righe) : righe.map((_, i) => ({ sotto: false, etichetta: `${i + 1}.` }));

  return (
    <div className="space-y-1" data-testid={testId}>
      {righe.map((r, i) => (
        <div key={i} className={`flex items-center gap-1.5 ${etichette[i].sotto ? 'pl-8' : ''}`} data-testid={`${testId}-voce-${i}${etichette[i].sotto ? '-sotto' : ''}`}>
          <span className="w-5 shrink-0 text-right text-xs tabular-nums text-ink-400">{etichette[i].etichetta}</span>
          <input value={r} onChange={(e) => salva(righe.map((x, k) => (k === i ? e.target.value : x)))} placeholder={placeholder} className="input h-8 min-w-0 flex-1 px-2 py-1 text-sm" data-testid={`${testId}-riga-${i}`} />
          <button type="button" onClick={() => salva(righe.filter((_, k) => k !== i))} className="text-red-400 hover:text-red-600" title="Elimina riga" data-testid={`${testId}-elimina-${i}`}><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <button type="button" onClick={() => salva([...righe, ''])} className="ml-6 inline-flex items-center gap-1 text-xs font-semibold text-ink-600 hover:text-ink-900" data-testid={`${testId}-aggiungi`}>
        <Plus className="h-3.5 w-3.5" /> {aggiungi}
      </button>
    </div>
  );
};
