import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronDown, Moon, Palette, RotateCcw, Save, Search, Sun } from 'lucide-react';
import { supabase } from '../../services/supabase';
import { cfg, salvaImpostazioni } from '../../services/impostazioni';
import { coloreScuro } from '../../utils/coloriTema';
import { impostaBozza, ZONE, type Elemento, type Modalita, type Stile, type Tema, type Zona } from '../../utils/temaPersonalizzato';
import { EditorElemento } from './EditorElemento';
import { useThemeStore } from '../../store/themeStore';

type Colorato = { id: number; nome: string; colore: string };
const FONTI: { tabella: string; chiave: string; titolo: string; nome: string; colore: string }[] = [
  { tabella: 'stati_generali', chiave: 'cc', titolo: 'Stati Comune/Catasto', nome: 'descrizione', colore: 'colore' },
  { tabella: 'stati_ape', chiave: 'ape', titolo: 'Stati APE', nome: 'descrizione', colore: 'colore' },
  { tabella: 'stati_varie', chiave: 'varie', titolo: 'Stati Pratiche varie', nome: 'descrizione', colore: 'colore' },
  { tabella: 'planner_categories', chiave: 'cat', titolo: 'Categorie Agenda', nome: 'name', colore: 'color' },
];

// Stati e categorie diventano elementi con un solo colore, distinto per modalità
const useZoneColori = () => {
  const [zone, setZone] = useState<{ zona: Zona; base: Record<string, string> }[]>([]);
  useEffect(() => {
    Promise.all(FONTI.map((f) => supabase.from(f.tabella).select('*').then(({ data }) => ({ f, righe: (data || []).map((r: Record<string, unknown>) => ({ id: r.id, nome: r[f.nome], colore: r[f.colore] }) as Colorato) }))))
      .then((ris) => setZone(ris.map(({ f, righe }) => ({
        zona: { id: `colori-${f.chiave}`, titolo: f.titolo, elementi: righe.map((r) => ({ id: `colore:${f.chiave}:${r.id}`, label: r.nome, sel: '', p: 'c' })) },
        base: Object.fromEntries(righe.map((r) => [`colore:${f.chiave}:${r.id}`, r.colore])),
      }))));
  }, []);
  return zone;
};

const Schede: React.FC<{ modalita: Modalita; set: (m: Modalita) => void }> = ({ modalita, set }) => (
  <div className="grid grid-cols-2 gap-2" role="tablist">
    {([['chiaro', 'Modalità chiara', Sun, '#FFFFFF', '#171717', '#D4D4D4'], ['scuro', 'Modalità scura', Moon, '#171717', '#F5F5F5', '#404040']] as const).map(([id, testo, Icona, bg, fg, bd]) => (
      <button key={id} type="button" role="tab" aria-selected={modalita === id} onClick={() => set(id)} className={`flex items-center justify-center gap-2 rounded-lg border-2 px-4 py-3 text-sm font-semibold transition-[box-shadow,opacity] ${modalita === id ? 'shadow-md' : 'opacity-60 hover:opacity-90'}`} style={{ background: bg, color: fg, borderColor: modalita === id ? fg : bd }} data-testid={`aspetto-scheda-${id}`}>
        <Icona className="h-4 w-4" /> {testo}
      </button>
    ))}
  </div>
);

const ElencoZone: React.FC<{ zone: Zona[]; ricerca: string; aperte: Set<string>; apri: (id: string) => void; scelto?: string; scegli: (z: Zona, el: Elemento) => void; modificati: Record<string, Stile> }> = ({ zone, ricerca, aperte, apri, scelto, scegli, modificati }) => (
  <div className="space-y-1.5">
    {zone.map((z) => {
      const els = z.elementi.filter((el) => !ricerca || `${z.titolo} ${el.label}`.toLowerCase().includes(ricerca.toLowerCase()));
      if (!els.length) return null;
      const aperta = aperte.has(z.id) || !!ricerca;
      return (
        <div key={z.id} className="overflow-hidden rounded-lg border border-ink-200" data-testid={`aspetto-zona-${z.id}`}>
          <button type="button" onClick={() => apri(z.id)} className="flex w-full items-center justify-between bg-ink-50 px-3 py-2 text-left text-sm font-semibold text-ink-700" data-testid={`aspetto-zona-${z.id}-apri`}>
            {z.titolo}
            <ChevronDown className={`h-4 w-4 transition-transform ${aperta ? 'rotate-180' : ''}`} />
          </button>
          {aperta && els.map((el) => (
            <button key={el.id} type="button" onClick={() => scegli(z, el)} className={`flex w-full items-center justify-between border-t border-ink-100 px-3 py-2 text-left text-sm transition-colors ${scelto === el.id ? 'bg-ink-100 font-medium text-ink-800' : 'text-ink-600 hover:bg-ink-50'}`} data-testid={`aspetto-elemento-${el.id.replace(/:/g, '-')}`}>
              {ricerca ? `${z.titolo} → ${el.label}` : el.label}
              {modificati[el.id] && Object.keys(modificati[el.id]).length > 0 && <span className="h-2 w-2 rounded-full bg-amber-500" title="Personalizzato" />}
            </button>
          ))}
        </div>
      );
    })}
  </div>
);

export const AspettoSection: React.FC = () => {
  const [modalita, setModalita] = useState<Modalita>(document.documentElement.classList.contains('dark') ? 'scuro' : 'chiaro');
  const [bozza, setBozza] = useState<Tema>(() => structuredClone(cfg().tema || { chiaro: {}, scuro: {} }));
  const [ricerca, setRicerca] = useState('');
  const [aperte, setAperte] = useState<Set<string>>(new Set(['generale']));
  const [scelto, setScelto] = useState<{ z: Zona; el: Elemento }>({ z: ZONE[0], el: ZONE[0].elementi[0] });
  const [salvo, setSalvo] = useState(false);
  const colori = useZoneColori();
  const { isDark, setTheme } = useThemeStore();
  const base = useMemo(() => Object.assign({}, ...colori.map((c) => c.base)) as Record<string, string>, [colori]);
  const zone = useMemo(() => [...ZONE, ...colori.map((c) => c.zona)], [colori]);

  useEffect(() => { impostaBozza(bozza); }, [bozza]);
  useEffect(() => () => { impostaBozza(null); }, []);

  const aggiorna = (id: string, s: Stile) => setBozza((b) => {
    const m = { ...b[modalita] };
    if (Object.keys(s).length) m[id] = s; else delete m[id];
    return { ...b, [modalita]: m };
  });
  const apri = (id: string) => setAperte((a) => { const n = new Set(a); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const salva = async () => {
    setSalvo(true);
    try {
      await salvaImpostazioni({ ...cfg(), tema: bozza });
      toast.success('Aspetto salvato (modalità chiara e scura)');
    } catch {
      toast.error('Salvataggio non riuscito');
    } finally {
      setSalvo(false);
    }
  };
  const baseColore = (id: string) => (base[id] ? (modalita === 'scuro' ? coloreScuro(base[id]) : base[id]) : undefined);

  return (
    <div className="card p-6" data-testid="aspetto-personalizzato">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Palette className="h-5 w-5 text-ink-500" />
          <div>
            <h2 className="text-lg font-semibold text-ink-800">Aspetto</h2>
            <p className="text-sm text-ink-500">Colori, font e dimensioni di ogni elemento, separati per modalità chiara e scura. Le modifiche si vedono subito; ricordati di salvare.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setBozza((b) => ({ ...b, [modalita]: {} }))} className="btn btn-outline gap-1.5" data-testid="aspetto-ripristina-modalita"><RotateCcw className="h-4 w-4" /> Ripristina tutta la modalità</button>
          <button type="button" onClick={salva} disabled={salvo} className="btn btn-primary gap-1.5" data-testid="aspetto-salva"><Save className="h-4 w-4" /> Salva</button>
        </div>
      </div>
      <Schede modalita={modalita} set={setModalita} />
      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-medium text-ink-700" data-testid="aspetto-modalita-attiva">Stai modificando: <strong>{modalita === 'scuro' ? 'Modalità scura' : 'Modalità chiara'}</strong>
        {(modalita === 'scuro') !== isDark && <button type="button" onClick={() => setTheme(modalita === 'scuro')} className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-medium text-ink-600 hover:bg-ink-200" data-testid="aspetto-mostra-modalita">Mostra il gestionale in {modalita === 'scuro' ? 'modalità scura' : 'modalità chiara'} per vedere le modifiche</button>}
      </p>
      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input value={ricerca} onChange={(e) => setRicerca(e.target.value)} placeholder="Cerca un elemento, es. guadagno" className="input pl-9" data-testid="aspetto-ricerca" />
          </div>
          <div className="max-h-[560px] overflow-y-auto pr-1">
            <ElencoZone zone={zone} ricerca={ricerca} aperte={aperte} apri={apri} scelto={scelto.el.id} scegli={(z, el) => setScelto({ z, el })} modificati={bozza[modalita] || {}} />
          </div>
        </div>
        <div className="rounded-lg border border-ink-200 p-4 lg:sticky lg:top-4 lg:self-start">
          <EditorElemento key={`${modalita}-${scelto.el.id}`} el={scelto.el} zona={scelto.z.titolo} stile={bozza[modalita]?.[scelto.el.id] || {}} modalita={modalita} base={baseColore(scelto.el.id)} onChange={(s) => aggiorna(scelto.el.id, s)} />
        </div>
      </div>
    </div>
  );
};
