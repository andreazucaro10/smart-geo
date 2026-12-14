import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';
import type { Tema } from '../utils/temaPersonalizzato';

export interface Impostazioni {
  fisco: { coefficiente: number; cassa: number; acconto: number; maternita: number; aliquotaFino: number; aliquotaDal: number; annoCambio: number; bolloImporto: number; bolloSoglia: number };
  scadenze: { acconto1: string; acconto2: string; saldo: string; integrativo: string; soggettivo: string };
  preventivi: { firma: string; luogo: string; piede: string[]; intro: string; note: string; bollo: number; logoPdf: string };
  pagine: { giorniFermo: number; giorniAvvisoSpese: number; giorniScadenzeDashboard: number; righePratiche: number; mappaLat: number; mappaLon: number };
  aspetto: { nome: string; sottotitolo: string; nomeCompleto: string; coloreBarra: string; logo: string; coloreBottoni: string; coloreSfondo: string; dimensioneTesto: number; titoloScheda: string };
  menu: Record<string, string>;
  pronti: Record<string, string>;
  tema: Tema;
  viste: { colonneNascosteCC: string[] };
  polizza: { numero: string; compagnia: string; dal: string; al: string; massimale: string };
  lettere: { modello: { t: import('../utils/letteraIncarico').TipoBlocco; s: string; l?: string }[] };
}

export const PREDEFINITE: Impostazioni = {
  fisco: { coefficiente: 78, cassa: 5, acconto: 50, maternita: 30, aliquotaFino: 5, aliquotaDal: 15, annoCambio: 2027, bolloImporto: 2, bolloSoglia: 77.47 },
  scadenze: { acconto1: '06-30', acconto2: '11-30', saldo: '06-30', integrativo: '09-30', soggettivo: '09-30' },
  preventivi: {
    firma: 'Geom. Andrea ZUCARO',
    luogo: 'San Mauro Torinese',
    piede: [
      'Geometra Andrea Zucaro\nVia Monte Grappa n° 10\nSan Mauro Torinese (TO)',
      'C.F: ZCRNDR00D10L219O\nPartita IVA: 12658470013\nN° iscrizione albo: 10347',
      'studio@geometrazucaro.it\nandrea.zucaro@geopec.it\nCellulare: 371 361 7406',
    ],
    intro: 'ringraziando per la gradita richiesta formulo di seguito la previsione di spesa comprensiva di onorario, cassa di previdenza e assistenza geometri e spese anticipate per Vs conto relativi a quanto riportato di seguito.',
    note: [
      'suddetto preventivo di spesa ha una validità temporanea pari a trenta giorni;',
      'sono previsti un acconto pari al 50 % ed un saldo a conclusione delle prestazioni;',
      'dal presente preventivo di spesa sono da intendersi esclusi:',
      '- sanzione amministrativa minima pari a 516,00 € per opere riconducibili ad abusi (soggetta ad eventuale conguaglio a seguito di istruttoria);',
      '- sanzione amministrativa pari a 1.000,00 € per opere riconducibili ad abusi;',
      '- possibili richieste aggiuntive da parte degli enti preposti che non siano imputabili alla parte;',
      '- particolari prestazioni professionali non elencate.',
    ].join('\n'),
    bollo: 4,
    logoPdf: '',
  },
  pagine: { giorniFermo: 60, giorniAvvisoSpese: 15, giorniScadenzeDashboard: 30, righePratiche: 1000, mappaLat: 45.0703, mappaLon: 7.6869 },
  aspetto: {
    nome: 'Andrea Zucaro', sottotitolo: 'Geometra', nomeCompleto: 'Andrea Zucaro Geometra', coloreBarra: '#171717', logo: '',
    coloreBottoni: '#262626', coloreSfondo: '#FAFAFA', dimensioneTesto: 100, titoloScheda: 'Andrea Zucaro Geometra · Gestionale Studio Tecnico',
  },
  menu: {
    gruppoPratiche: 'Lavoro', gruppoPrestazioni: 'Prestazioni professionali', gruppoAmministrazione: 'Amministrazione', gruppoConfigurazione: 'Configurazione',
    '/': 'Dashboard', '/planner': 'Agenda settimanale', '/comune-catasto': 'Pratiche comunali e catastali',
    '/ape': 'APE', '/varie': 'Pratiche varie', '/preventivi': 'Preventivi',
    '/contabilita': 'Contabilità', '/spese': 'Spese', '/rubrica': 'Rubrica', '/parametri': 'Parametri di sistema', '/sicurezza': 'Sicurezza e accessi', '/cestino': 'Cestino', '/collaboratori': 'Collaboratori',
  },
  pronti: {},
  tema: { chiaro: {}, scuro: {} },
  viste: { colonneNascosteCC: ['tipo_incarico', 'tipo_pratica'] },
  polizza: { numero: 'IFL0004942.093157', compagnia: 'AIG EUROPE S.A', dal: '2026-03-31', al: '2027-03-31', massimale: '250.000,00' },
  lettere: { modello: [] },
};

export const salvaVista = (modifica: Partial<Impostazioni['viste']>) => salvaImpostazioni({ ...cfg(), viste: { ...cfg().viste, ...modifica } });

const CHIAVE = 'impostazioni-gestionale';

const unisci = (dati: Partial<Record<keyof Impostazioni, object>> | null | undefined): Impostazioni => {
  const r = structuredClone(PREDEFINITE) as unknown as Record<string, Record<string, unknown>>;
  Object.entries(dati || {}).forEach(([g, v]) => { if (r[g] && v) Object.assign(r[g], v); });
  return r as unknown as Impostazioni;
};

const daCache = () => {
  try { return unisci(JSON.parse(localStorage.getItem(CHIAVE) || '{}')); } catch { return unisci(null); }
};

let corrente: Impostazioni = daCache();
const ascoltatori = new Set<() => void>();
const imposta = (nuove: Impostazioni) => {
  corrente = nuove;
  localStorage.setItem(CHIAVE, JSON.stringify(nuove));
  ascoltatori.forEach((f) => f());
};

export const cfg = () => corrente;

export const caricaImpostazioni = async () => {
  const { data } = await supabase.from('impostazioni').select('dati').maybeSingle();
  imposta(unisci(data?.dati));
};

export const salvaImpostazioni = async (nuove: Impostazioni) => {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from('impostazioni').upsert({ user_id: user?.id, dati: nuove, updated_at: new Date().toISOString() });
  if (error) throw error;
  imposta(nuove);
};

export const useImpostazioni = () =>
  useSyncExternalStore((f) => { ascoltatori.add(f); return () => { ascoltatori.delete(f); }; }, cfg);
