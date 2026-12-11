import { useSyncExternalStore } from 'react';
import { cfg, useImpostazioni } from '../services/impostazioni';

export type Modalita = 'chiaro' | 'scuro';
export interface Stile { testo?: string; sfondo?: string; bordo?: string; font?: string; dimensione?: number; peso?: number; corsivo?: boolean }
export type Tema = Record<Modalita, Record<string, Stile>>;
export interface Elemento { id: string; label: string; sel: string; p: string }
export interface Zona { id: string; titolo: string; elementi: Elemento[] }

export const FONT = ['IBM Plex Sans', 'Manrope', 'Source Sans 3', 'Lato', 'Open Sans', 'Nunito Sans', 'Work Sans', 'Montserrat', 'Merriweather', 'IBM Plex Mono'];
export const PESI = [{ v: 400, t: 'Normale' }, { v: 500, t: 'Medio' }, { v: 700, t: 'Grassetto' }, { v: 800, t: 'Molto grassetto' }];

const e = (id: string, label: string, sel: string, p = 'tf'): Elemento => ({ id, label, sel, p });

// Elenco degli elementi personalizzabili; p = proprietà: t testo, s sfondo, b bordo, f font/dimensione/peso/corsivo
export const ZONE: Zona[] = [
  { id: 'generale', titolo: 'Generale', elementi: [
    e('sfondo-pagine', 'Sfondo delle pagine', '.app-sfondo', 's'),
    e('testo-normale', 'Testo normale', 'main .text-ink-600, main .text-ink-700, main .text-gray-700, main .text-gray-900, main .text-ink-800'),
    e('testo-secondario', 'Testo secondario', 'main .text-ink-500, main .text-ink-400, main .text-gray-500, main .text-gray-600'),
    e('titoli-pagina', 'Titoli di pagina', 'main h1'),
    e('sottotitoli', 'Sottotitoli', 'main h1 + p'),
    e('link', 'Link', 'main a:not(.btn):not([class*="card"])', 't'),
    e('selezione', 'Testo selezionato con il mouse', '::selection', 'ts'),
  ] },
  { id: 'barre', titolo: 'Barra laterale e barra in alto', elementi: [
    e('sidebar-sfondo', 'Barra laterale: sfondo', 'aside', 's'),
    e('sidebar-voci', 'Voci del menu', '.sidebar-item', 'tf'),
    e('sidebar-attiva', 'Voce attiva', '.sidebar-item-active', 'tsf'),
    e('sidebar-gruppi', 'Titoli dei gruppi', 'aside nav span.uppercase', 'tf'),
    e('sidebar-studio', 'Nome dello studio', 'aside .font-display', 'tf'),
    e('header-sfondo', 'Barra in alto: sfondo', 'header', 'sb'),
    e('ricerca', 'Ricerca', 'header input', 'tsbf'),
  ] },
  { id: 'pulsanti', titolo: 'Pulsanti', elementi: [
    e('btn-principale', 'Principale', '.btn-primary', 'tsbf'),
    e('btn-secondario', 'Secondario (Prestazioni, Sposta alla settimana dopo)', '.btn-secondary', 'tsbf'),
    e('btn-contorno', 'Contorno', '.btn-outline', 'tsbf'),
    e('btn-elimina', 'Eliminazione', '.btn-danger', 'tsbf'),
  ] },
  { id: 'campi', titolo: 'Campi di scrittura', elementi: [
    e('campo-sfondo', 'Sfondo dei campi', '.input, main select, .modal select, main textarea, .modal textarea', 's'),
    e('campo-testo', 'Testo dei campi', '.input, main select, .modal select, main textarea, .modal textarea', 'tf'),
    e('campo-bordo', 'Bordo', '.input, main select, .modal select, main textarea, .modal textarea', 'b'),
    e('campo-focus', 'Bordo quando si scrive', '.input:focus, select:focus, textarea:focus', 'b'),
    e('etichette', 'Etichette', 'main label, .modal label'),
    e('suggerimenti', 'Suggerimenti', '.tendina', 'tsbf'),
  ] },
  { id: 'tabelle', titolo: 'Tabelle', elementi: [
    e('tab-intestazione', 'Intestazione delle colonne', 'thead th', 'tsf'),
    e('tab-righe', 'Righe', 'tbody tr', 's'),
    e('tab-hover', 'Riga sotto il mouse', 'tbody tr:hover', 's'),
    e('tab-bordi', 'Bordi', 'tbody tr, tbody td, thead th', 'b'),
    e('tab-totali', 'Totali', 'tfoot td, tfoot th', 'tsf'),
    e('tab-celle', 'Testo delle celle', 'tbody td', 'tf'),
  ] },
  { id: 'popup', titolo: 'Popup e finestre', elementi: [
    e('popup-sfondo', 'Sfondo', '.modal, .modal-overlay > *, .fixed.inset-0.bg-black\\/50 > *', 's'),
    e('popup-titolo', 'Titolo', '.modal h2, .modal h3, .fixed.inset-0 h2', 'tf'),
    e('popup-bordo', 'Bordo', '.modal, .fixed.inset-0.bg-black\\/50 > *', 'b'),
    e('popup-dietro', 'Sfondo scurito dietro', '.modal-overlay, .fixed.inset-0.bg-black\\/50', 's'),
  ] },
  { id: 'riquadri', titolo: 'Riquadri e schede', elementi: [
    e('card-sfondo', 'Sfondo', '.card', 's'),
    e('card-bordo', 'Bordo', '.card', 'b'),
    e('card-titoli', 'Titoli dei riquadri', '.card h2, .card h3', 'tf'),
  ] },
  { id: 'flag', titolo: 'Flag e pagamenti', elementi: [
    e('flag-completato', 'Completato', '[data-flag="completato"]', 'tsb'),
    e('flag-pronto', 'Pronto non inviato', '[data-testid="flag-pronto"]', 'tsb'),
    e('flag-dafare', 'Da fare', '[data-flag="dafare"], button[data-stato="0"]', 'tsb'),
    e('flag-nonprevisto', 'Non previsto', '[title^="Non previsto"]', 't'),
    e('flag-acconto', 'Acconto', 'button[data-stato="1"]', 'b'),
    e('flag-saldato', 'Saldato', 'button[data-stato="2"]', 'tsb'),
    e('flag-omaggio', 'Omaggio', '[title^="Pratica in omaggio"]', 'tf'),
  ] },
  { id: 'dashboard', titolo: 'Dashboard', elementi: [
    e('kpi-numeri', 'Numeri dei riquadri', '[data-testid^="kpi-"] .font-mono, [data-testid^="kpi-"] [class*="text-3xl"]', 'tf'),
    e('barra-prec', 'Barre anno precedente', '.barra-prec', 's'),
    e('barra-anno', 'Barre anno corrente', '.barra-anno', 's'),
    e('grafico-importo', "Riquadro dell'importo", '.grafico-tooltip', 'tsf'),
    e('crea-rapida', 'Pulsanti di creazione rapida', '[data-testid="dashboard"] a[href*="nuov"], [data-testid="dashboard"] button[data-testid^="crea"]', 'tsb'),
  ] },
  { id: 'agenda', titolo: 'Agenda settimanale', elementi: [
    e('agenda-giorni', 'Intestazione dei giorni', '[data-agenda="giorno"]', 'tsf'),
    e('agenda-oggi', 'Giorno di oggi', '[data-agenda="oggi"]', 'tsf'),
    e('agenda-attivita', 'Schede delle attività', '[data-agenda="attivita"]', 'tsbf'),
    e('agenda-completate', 'Attività completate', '[data-agenda="completata"]', 'tsbf'),
  ] },
  { id: 'contabilita', titolo: 'Contabilità', elementi: [
    e('conta-tasse', 'Tasse', 'td.conta-tasse'),
    e('conta-netto', 'Guadagno netto', 'td.guadagno-netto'),
    e('conta-totali', 'Totali', '[data-testid="totale-anno-row"], [data-testid="totale-anno-row"] td', 'tsf'),
    e('conta-mesi', 'Mesi', '[data-testid^="totale-mese-"]', 'tsf'),
  ] },
  { id: 'preventivi', titolo: 'Preventivi', elementi: [
    e('prev-stati', 'Pulsanti degli stati', '[role="radiogroup"] button', 'tf'),
    e('prev-righe', 'Righe', '[data-testid^="preventivo-riga-"]', 'sf'),
  ] },
];

const prefissa = (sel: string, m: Modalita) => {
  const p = m === 'chiaro' ? 'html:not(.dark)' : 'html.dark';
  return sel.split(/,\s*/).map((s) => (s.startsWith('::') ? `${p} ${s}` : `${p} ${s}`)).join(', ');
};

const dichiarazioni = (s: Stile, sel: string) => {
  const d: string[] = [];
  if (s.testo) d.push(`color:${s.testo}`);
  if (s.sfondo) d.push(sel.includes('selection') ? `background:${s.sfondo}` : `background-color:${s.sfondo}`, ...(sel.includes('selection') ? [] : ['background-image:none']));
  if (s.bordo) d.push(`border-color:${s.bordo}`);
  if (s.font) d.push(`font-family:'${s.font}',sans-serif`);
  if (s.dimensione) d.push(`font-size:${s.dimensione}px`);
  if (s.peso) d.push(`font-weight:${s.peso}`);
  if (s.corsivo) d.push('font-style:italic');
  return d.map((x) => `${x}!important`).join(';');
};

const INDICE = new Map(ZONE.flatMap((z) => z.elementi).map((el) => [el.id, el]));

export const generaCss = (tema: Tema) =>
  (['chiaro', 'scuro'] as Modalita[]).flatMap((m) =>
    Object.entries(tema[m] || {}).map(([id, s]) => {
      const el = INDICE.get(id);
      const d = el && dichiarazioni(s, el.sel);
      return d ? `${prefissa(el.sel, m)}{${d}}` : '';
    })).join('\n');

export const fontUsati = (tema: Tema) => [...new Set((['chiaro', 'scuro'] as Modalita[]).flatMap((m) => Object.values(tema[m] || {}).map((s) => s.font).filter(Boolean) as string[]))];

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const pocoLeggibile = (a?: string, b?: string) => {
  if (!a || !b || !/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return false;
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05) < 3;
};

// Bozza per l'anteprima dal vivo, prima del salvataggio
let bozza: Tema | null = null;
const ascolto = new Set<() => void>();
export const impostaBozza = (t: Tema | null) => { bozza = t; ascolto.forEach((f) => f()); };
const leggiBozza = () => bozza;
export const useTemaAttivo = (): Tema => {
  const b = useSyncExternalStore((f) => { ascolto.add(f); return () => { ascolto.delete(f); }; }, leggiBozza);
  const salvato = useImpostazioni().tema;
  return b || salvato;
};
export const temaSalvato = () => cfg().tema;
