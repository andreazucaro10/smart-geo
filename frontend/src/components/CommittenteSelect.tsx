import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { supabase } from '../services/supabase';

const TABELLE = ['varie', 'ape', 'comune_catasto'] as const;

export const caricaNascosti = async () => {
  const { data } = await supabase.from('committenti_nascosti').select('nome');
  return new Set((data || []).map((r) => r.nome.trim().toLowerCase()));
};

type Campo = 'committente' | 'citta' | 'indirizzo' | 'nominativo';

const caricaValori = async (campo: Campo) => {
  if (campo === 'nominativo') {
    const { data } = await supabase.from('rubrica').select('nominativo').limit(10000);
    const nomi = new Map((data || []).map((r) => [(r.nominativo || '').trim().toLowerCase(), (r.nominativo || '').trim()]));
    return [...nomi.values()].filter(Boolean).sort((a, b) => a.localeCompare(b, 'it', { sensitivity: 'base' }));
  }
  const [risultati, esclusi] = await Promise.all([
    Promise.all(TABELLE.map((t) => supabase.from(t).select(campo).not(campo, 'is', null).limit(10000))),
    campo === 'committente' ? caricaNascosti() : Promise.resolve(new Set<string>()),
  ]);
  const mappa = new Map<string, string>();
  risultati.forEach(({ data }) =>
    (data || []).forEach((r: Record<string, string | null>) => {
      const nome = (r[campo] || '').trim();
      if (/[a-z0-9]/i.test(nome) && !esclusi.has(nome.toLowerCase()) && !mappa.has(nome.toLowerCase())) mappa.set(nome.toLowerCase(), nome);
    })
  );
  return [...mappa.values()].sort((a, b) => a.localeCompare(b, 'it', { sensitivity: 'base', numeric: true }));
};

interface Props {
  value: string;
  onChange: (v: string) => void;
  testId: string;
  placeholder?: string;
  campo?: Campo;
}

export const CommittenteSelect: React.FC<Props> = ({ value, onChange, testId, placeholder = 'Nome committente', campo = 'committente' }) => {
  const [opzioni, setOpzioni] = useState<string[]>([]);
  const [aperto, setAperto] = useState(false);
  const [filtro, setFiltro] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    caricaValori(campo).then(setOpzioni);
  }, [campo]);

  useEffect(() => {
    const chiudi = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setAperto(false);
    };
    document.addEventListener('mousedown', chiudi);
    return () => document.removeEventListener('mousedown', chiudi);
  }, []);

  const visibili = filtro ? opzioni.filter((o) => o.toLowerCase().includes(filtro.toLowerCase())) : opzioni;

  return (
    <div className="relative" ref={box}>
      <input
        type="text"
        required
        value={value}
        onChange={(e) => { onChange(e.target.value); setFiltro(e.target.value); setAperto(true); }}
        onFocus={() => { setFiltro(''); setAperto(true); }}
        placeholder={placeholder}
        className="input w-full pr-9"
        autoComplete="off"
        data-testid={testId}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => { setFiltro(''); setAperto((a) => !a); }}
        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
        data-testid={`${testId}-toggle`}
      >
        <ChevronDown className={`h-4 w-4 transition-transform ${aperto ? 'rotate-180' : ''}`} />
      </button>
      {aperto && visibili.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg dark:border-gray-600 dark:bg-gray-800" data-testid={`${testId}-lista`}>
          {visibili.map((o) => (
            <li key={o}>
              <button
                type="button"
                onClick={() => { onChange(o); setAperto(false); }}
                className={`block w-full px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700 ${o === value ? 'font-semibold' : ''}`}
              >
                {o}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
