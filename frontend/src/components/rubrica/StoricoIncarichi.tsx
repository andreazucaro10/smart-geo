import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { supabase } from '../../services/supabase';
import { useTonoColore } from '../../utils/coloriTema';

type Tipo = 'comune_catasto' | 'ape' | 'varie';
interface Incarico { id: number; tipo: Tipo; data: string; immobile: string; descrizione: string; stato: string; colore: string; chiave: string; pagamento: 0 | 1 | 2 | 'omaggio' | 'nessuno'; simile?: string }

const TIPI: Record<Tipo, { label: string; rotta: string; classe: string; prefisso: string }> = {
  comune_catasto: { label: 'Comunali e catastali', rotta: '/comune-catasto', classe: 'bg-ink-900 text-white dark:bg-gray-200 dark:text-gray-900', prefisso: 'cc' },
  ape: { label: 'APE', rotta: '/ape', classe: 'bg-emerald-100 text-emerald-800', prefisso: 'ape' },
  varie: { label: 'Varie', rotta: '/varie', classe: 'bg-sky-100 text-sky-800', prefisso: 'varie' },
};
const SELECT: Record<Tipo, string> = {
  comune_catasto: 'id, created_at, committente, proprieta, proprieta2, indirizzo, citta, acconto, saldo, omaggio, stato_info:stati_generali(id, descrizione, colore), tipo_pratica_info:tipi_pratica(descrizione)',
  ape: 'id, created_at, committente, proprieta, proprieta2, indirizzo, citta, pagamento, omaggio, progressivo, registrazione_info:stati_ape(id, descrizione, colore)',
  varie: 'id, created_at, committente, proprieta, proprieta2, indirizzo, citta, acconto, saldo, omaggio, tipo_incarico, registrazione_info:stati_varie(id, descrizione, colore)',
};

const chiaveNome = (s?: string) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[\s,.;-]+/).filter(Boolean).sort().join(' ');
// 2 = stesso nome, 1 = un nome contiene tutte le parole dell'altro (es. «Sorbo» e «Sorbo Domenico»)
const somiglianza = (a: string, b?: string) => {
  const kb = chiaveNome(b);
  if (!kb) return 0;
  if (kb === a) return 2;
  const pa = a.split(' '), pb = kb.split(' ');
  const [corto, lungo] = pa.length <= pb.length ? [pa, pb] : [pb, pa];
  return corto.every((p) => lungo.includes(p)) ? 1 : 0;
};
const STATO_CHIUSO = /saltat|annullat/i;

const mappa = (tipo: Tipo, r: any): Incarico => {
  const s = r.stato_info || r.registrazione_info || {};
  const pag = r.omaggio ? 'omaggio' : STATO_CHIUSO.test(s.descrizione || '') ? 'nessuno' : tipo === 'ape' ? (r.pagamento ? 2 : 0) : r.saldo ? 2 : r.acconto ? 1 : 0;
  return {
    id: r.id, tipo, data: r.created_at, immobile: [r.indirizzo, r.citta].filter(Boolean).join(', ') || '-',
    descrizione: tipo === 'comune_catasto' ? r.tipo_pratica_info?.descrizione || r.committente : tipo === 'ape' ? `APE${r.progressivo ? ` n. ${r.progressivo}` : ''}` : r.tipo_incarico || r.committente,
    stato: s.descrizione || '-', colore: s.colore || '#a1a1aa', chiave: `${TIPI[tipo].prefisso}:${s.id}`, pagamento: pag,
  };
};

const carica = async (nome: string): Promise<Incarico[]> => {
  const chiave = chiaveNome(nome);
  const parole = chiave.split(' ').filter((p) => p.length > 1);
  if (!parole.length) return [];
  const filtro = parole.flatMap((p) => ['committente', 'proprieta', 'proprieta2'].map((c) => `${c}.ilike.%${p.replace(/[%_,()]/g, '')}%`)).join(',');
  const risultati = await Promise.all((Object.keys(SELECT) as Tipo[]).map(async (t) => {
    const { data } = await supabase.from(t).select(SELECT[t]).or(filtro).limit(1000);
    return (data || []).map((r: any) => ({ r, m: Math.max(...[r.committente, r.proprieta, r.proprieta2].map((v) => somiglianza(chiave, v))) }))
      .filter((x) => x.m > 0).map(({ r, m }) => ({ ...mappa(t, r), simile: m === 1 ? [r.proprieta, r.proprieta2, r.committente].find((v) => somiglianza(chiave, v) === 1) : undefined }));
  }));
  return risultati.flat().sort((a, b) => b.data.localeCompare(a.data));
};

const Pagamento: React.FC<{ p: Incarico['pagamento'] }> = ({ p }) => {
  if (p === 'omaggio') return <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">Omaggio</span>;
  if (p === 'nessuno') return <span className="text-xs text-ink-400">-</span>;
  const cl = ['bg-white border-ink-500 dark:bg-gray-800', 'pagamento-acconto border-topo-500', 'bg-topo-100 border-topo-500'][p];
  return (
    <span className={`relative inline-flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border-[1.5px] ${cl}`} title={['Da pagare', 'Acconto versato', 'Saldato'][p]}>
      {p === 0 && <X className="h-3.5 w-3.5 text-ink-500" />}
      {p === 1 && <span className="absolute inset-y-0 left-1/2 w-px bg-topo-500" />}
      {p === 2 && <Check className="h-3.5 w-3.5 text-topo-600" strokeWidth={2.5} />}
    </span>
  );
};

const Riquadro: React.FC<{ label: string; valore: number; testId: string }> = ({ label, valore, testId }) => (
  <div className="rounded-lg border border-ink-200 px-3 py-2 dark:border-gray-700" data-testid={testId}>
    <div className="text-[11px] font-medium text-ink-500">{label}</div>
    <div className="text-xl font-bold tabular-nums text-ink-900 dark:text-white">{valore}</div>
  </div>
);

export const StoricoIncarichi: React.FC<{ nominativo: string }> = ({ nominativo }) => {
  const [lista, setLista] = useState<Incarico[] | null>(null);
  const [filtro, setFiltro] = useState<Tipo | ''>('');
  const navigate = useNavigate();
  const tono = useTonoColore();

  useEffect(() => {
    setLista(null);
    carica(nominativo).then(setLista);
  }, [nominativo]);

  const conta = (t: Tipo) => (lista || []).filter((i) => i.tipo === t).length;
  const visibili = (lista || []).filter((i) => !filtro || i.tipo === filtro);

  return (
    <div className="border-t border-gray-200 p-6 dark:border-gray-700" data-testid="storico-incarichi">
      <h3 className="mb-3 text-base font-semibold text-gray-900 dark:text-white">Storico incarichi</h3>
      {lista === null ? <p className="text-sm text-ink-500">Caricamento...</p> : !lista.length ? (
        <p className="text-sm text-ink-500" data-testid="storico-vuoto">Nessun incarico trovato per questo cliente.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Riquadro label="Totale" valore={lista.length} testId="storico-totale" />
            <Riquadro label="Comunali e catastali" valore={conta('comune_catasto')} testId="storico-cc" />
            <Riquadro label="APE" valore={conta('ape')} testId="storico-ape" />
            <Riquadro label="Varie" valore={conta('varie')} testId="storico-varie" />
            <Riquadro label="Da incassare" valore={lista.filter((i) => i.pagamento === 0 || i.pagamento === 1).length} testId="storico-da-incassare" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {[['', 'Tutti'], ...Object.entries(TIPI).map(([k, v]) => [k, v.label])].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setFiltro(k as Tipo | '')} className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${filtro === k ? 'bg-ink-900 text-white ring-ink-900' : 'text-ink-600 ring-ink-200 hover:bg-ink-50'}`} data-testid={`storico-filtro-${k || 'tutti'}`}>{l}</button>
            ))}
          </div>
          <ul className="mt-3 divide-y divide-ink-100 rounded-lg border border-ink-200 dark:divide-gray-700 dark:border-gray-700">
            {visibili.map((i) => (
              <li key={`${i.tipo}-${i.id}`}>
                <button type="button" onClick={() => navigate(`${TIPI[i.tipo].rotta}?apri=${i.id}`)} className="flex w-full flex-col gap-2 px-3 py-2.5 text-left hover:bg-ink-50 sm:flex-row sm:items-center dark:hover:bg-gray-700/50" data-testid={`storico-incarico-${i.tipo}-${i.id}`}>
                  <span className={`w-fit shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${TIPI[i.tipo].classe}`}>{TIPI[i.tipo].label}</span>
                  <span className="w-20 shrink-0 text-xs tabular-nums text-ink-500">{new Date(i.data).toLocaleDateString('it-IT')}</span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate font-medium text-ink-900 dark:text-white">{i.immobile}</span>
                    <span className="block truncate text-xs text-ink-500">{i.descrizione}{i.simile && <span className="ml-1 text-amber-700 dark:text-amber-400">· intestata a «{i.simile}»</span>}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="rounded-full px-2 py-0.5 text-xs font-medium text-white" style={{ backgroundColor: tono(i.colore, i.chiave) }}>{i.stato}</span>
                    <Pagamento p={i.pagamento} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};
