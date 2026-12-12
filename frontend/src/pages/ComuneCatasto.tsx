import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTonoColore } from '../utils/coloriTema';
import { useSearchParams } from 'react-router-dom';
import { useApriDaRicerca } from '../hooks/useApriDaRicerca';
import { useFiltroDashboard, filtroDashboardInUrl } from '../hooks/useFiltroDashboard';
import { Plus, ChevronDown, Edit, Trash2, Check, X, Minus, Clock, Copy, ArrowRightCircle, User, Search, MapPin, FileText, ListChecks, StickyNote } from 'lucide-react';
import { SezioneForm } from '../components/SezioneForm';
import { EtichettaFascicolo, FascicoloModale, FascicoloPannello } from '../components/FascicoloPratica';
import { creaFasi, eFase, ePrincipale, fascicoliAttivi, impostaPrincipale, membriFascicoli, righeFascicoli, type Membro } from '../utils/fascicoli';
import { FasiNuovaPratica } from '../components/FasiNuovaPratica';
import { FolderOpen, CornerDownRight, Star } from 'lucide-react';
import { SceltaColonne } from '../components/SceltaColonne';
import { StatoRapido } from '../components/StatoRapido';
import { CompensoPratica } from '../components/CompensoPratica';
import { COMPENSO_VUOTO, compensoDaForm, compensoInForm, importiPagamento, prossimoPagamento } from '../utils/compensoPratica';
import { CommittenteSelect } from '../components/CommittenteSelect';
import { PagamentoToggle, statoPagamento } from '../components/PagamentoToggle';
import { supabase } from '../services/supabase';
import { cfg, salvaImpostazioni, salvaVista, useImpostazioni } from '../services/impostazioni';

const COLONNE_CC = [
  { chiave: 'stato', nome: 'Stato', larghezza: '8.5rem' }, { chiave: 'committente', nome: 'Committente', larghezza: '12%' },
  { chiave: 'proprieta', nome: 'Proprietà', larghezza: '11%' }, { chiave: 'citta', nome: 'Città', larghezza: '7%' },
  { chiave: 'indirizzo', nome: 'Indirizzo', larghezza: '13%' }, { chiave: 'note', nome: 'Note', larghezza: '22%' },
  { chiave: 'tipo_incarico', nome: 'Tipo incarico', larghezza: '11%' }, { chiave: 'tipo_pratica', nome: 'Tipo pratica', larghezza: '9%' },
  { chiave: 'comune', nome: 'Comune', larghezza: '4.5rem' }, { chiave: 'catasto', nome: 'Catasto', larghezza: '4.5rem' },
  { chiave: 'fine_lavori', nome: 'Fine lavori', larghezza: '4.5rem' }, { chiave: 'pagamento', nome: 'Pagamento', larghezza: '9rem' },
];
import { useAuthStore } from '../store/authStore';
import { syncRubricaFromPratica } from '../utils/rubricaSync';
import { conMail2, mail2Opzionale } from '../utils/mail2';
import { ContattiPratica, RUBRICA_DEFAULT, type RubricaFlags } from '../components/ContattiPratica';
import { useConfermaRubrica } from '../components/ConfermaRubrica';
import { ContextMenu } from '../components/ContextMenu';
import type { ComuneCatasto, StatoGenerale, TipoIncarico, TipoPratica } from '../types';
import toast from 'react-hot-toast';
import { ContattiPraticaModal } from '../components/ContattiPraticaModal';

const TriStateFilter = ({ value, onChange, testId }: {
  value: 'all' | 'yes' | 'no';
  onChange: (v: 'all' | 'yes' | 'no') => void;
  testId: string;
}) => (
  <div className="relative">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as 'all' | 'yes' | 'no')}
      className="w-full min-w-[100px] text-xs pl-1.5 py-1.5 border border-ink-300 rounded-md bg-white text-ink-700 appearance-none pr-5 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
      data-testid={testId}
    >
      <option value="all">Tutti</option>
      <option value="yes">Completato</option>
      <option value="no">Non completato</option>
    </select>
    <ChevronDown className="absolute right-1.5 top-1/2 transform -translate-y-1/2 w-3 h-3 text-ink-400 pointer-events-none" />
  </div>
);

export const ComuneCatastoPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [pratiche, setPratiche] = useState<ComuneCatasto[]>([]);
  const [stati, setStati] = useState<StatoGenerale[]>([]);
  const [tipiIncarico, setTipiIncarico] = useState<TipoIncarico[]>([]);
  const [tipiPratica, setTipiPratica] = useState<TipoPratica[]>([]);
  const [loading, setLoading] = useState(true);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [lastUpdateTime, setLastUpdateTime] = useState<Date | null>(null);
  const [columnFilters, setColumnFilters] = useState<{
    stato: string;
    committente: string;
    proprieta: string;
    indirizzo: string;
    citta: string;
    note: string;
    tipo_incarico: string;
    tipo_pratica: string;
    comune: 'all' | 'yes' | 'no';
    catasto: 'all' | 'yes' | 'no';
    fine_lavori: 'all' | 'yes' | 'no';
    acconto: 'all' | 'yes' | 'no';
    saldo: 'all' | 'yes' | 'no';
  }>({
    stato: '',
    committente: '',
    proprieta: '',
    indirizzo: '',
    citta: '',
    note: '',
    tipo_incarico: '',
    tipo_pratica: '',
    comune: 'all',
    catasto: 'all',
    fine_lavori: 'all',
    acconto: 'all',
    saldo: 'all'
  });
  const [presetFilters, setPresetFilters] = useState({
    nonCompletati: false,
    nonPagate: false,
    omaggio: false
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [recordsPerPage, setRecordsPerPage] = useState(() => {
    const saved = localStorage.getItem('comune-catasto-records-per-page-v2');
    if (saved) {
      const parsed = parseInt(saved);
      if ([25, 50, 100, 200, 500, 1000].includes(parsed)) {
        return parsed;
      }
    }
    return cfg().pagine.righePratiche;
  });
  const [totalRecords, setTotalRecords] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [editingPratica, setEditingPratica] = useState<ComuneCatasto | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; pratica: ComuneCatasto | null }>({ x: 0, y: 0, pratica: null });
  const [showContextMenuActionModal, setShowContextMenuActionModal] = useState<'status' | 'contatto' | null>(null);
  const [selectedPraticaForContextMenu, setSelectedPraticaForContextMenu] = useState<ComuneCatasto | null>(null);
  const [newStatusForContextMenu, setNewStatusForContextMenu] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    committente: '',
    stato: '',
    proprieta: '',
    proprieta2: '',
    indirizzo: '',
    citta: '',
    telefono: '',
    telefono2: '',
    mail: '',
    mail2: '',
    tipo_incarico: '',
    tipo_pratica: '',
    comune: false,
    catasto: false,
    fine_lavori: false,
    acconto: false,
    saldo: false,
    omaggio: false,
    note: ''
  });
  const { user } = useAuthStore();

  const activeFilterCount = Object.entries(columnFilters).filter(([key, val]) => {
    if (key === 'comune' || key === 'catasto' || key === 'fine_lavori' || key === 'acconto' || key === 'saldo') {
      return val !== 'all';
    }
    return val !== '';
  }).length + Object.values(presetFilters).filter(Boolean).length;

  useEffect(() => {
    const filter = searchParams.get('filter');
    if (!filter || !user?.id) return;

    const newPresetFilters = { ...presetFilters };
    if (filter === 'non_completati') {
      newPresetFilters.nonCompletati = true;
    }

    setPresetFilters(newPresetFilters);
    setCurrentPage(1);
    fetchData({ presetFilters: newPresetFilters, page: 1 });
  }, [searchParams, user?.id]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (showModal && (event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        if (!submitting) {
          const form = document.querySelector('form') as HTMLFormElement;
          if (form) {
            form.requestSubmit();
          }
        }
      }
    };
    if (showModal) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showModal, submitting]);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      if (event.filename && (
        event.filename.includes('chrome-extension://') ||
        event.filename.includes('moz-extension://') ||
        event.filename.includes('safari-extension://') ||
        event.message?.includes('UltraWide') ||
        event.message?.includes('newValue')
      )) {
        event.preventDefault();
        event.stopPropagation();
        return false;
      }
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (event.reason && typeof event.reason === 'string' && (
        event.reason.includes('chrome-extension://') ||
        event.reason.includes('UltraWide') ||
        event.reason.includes('newValue')
      )) {
        event.preventDefault();
        return false;
      }
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  useEffect(() => {
    if (!contextMenu.pratica) return;

    const handleClick = () => setContextMenu({ x: 0, y: 0, pratica: null });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu({ x: 0, y: 0, pratica: null });
    };

    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [contextMenu.pratica]);

  const ultimaRichiesta = React.useRef(0);
  const fetchData = async (customFilters?: {
    columnFilters?: typeof columnFilters;
    presetFilters?: typeof presetFilters;
    page?: number;
    perPage?: number;
    silenzioso?: boolean;
  }) => {
    const mia = ++ultimaRichiesta.current;
    try {
      if (!customFilters?.silenzioso) setLoading(true);

      const currentFilters = customFilters?.columnFilters ?? columnFilters;
      const currentPresetFilters = customFilters?.presetFilters ?? presetFilters;
      const currentPageParam = customFilters?.page ?? currentPage;
      const currentPerPage = customFilters?.perPage ?? recordsPerPage;

      let countQuery = supabase
        .from('comune_catasto')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user?.id);

      let query = supabase
        .from('comune_catasto')
        .select(`
          *,
          stato_info:stati_generali(id, descrizione, colore, ordinamento),
          tipo_incarico_info:tipi_incarico(id, descrizione, comune, catasto),
          tipo_pratica_info:tipi_pratica(id, descrizione, blocco_fine_lavori)
        `)
        .eq('user_id', user?.id)
        .order('stato_info(ordinamento)', { ascending: true })
        .order('stato_modificato_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });

      const searchParts: string[] = [];
      if (currentFilters.committente.trim()) {
        searchParts.push(`committente.ilike.%${currentFilters.committente}%`);
      }
      if (currentFilters.proprieta.trim()) {
        searchParts.push(`proprieta.ilike.%${currentFilters.proprieta}%,proprieta2.ilike.%${currentFilters.proprieta}%`);
      }
      if (currentFilters.indirizzo.trim()) {
        searchParts.push(`indirizzo.ilike.%${currentFilters.indirizzo}%`);
      }
      if (currentFilters.citta.trim()) {
        searchParts.push(`citta.ilike.%${currentFilters.citta}%`);
      }
      if (currentFilters.note.trim()) {
        searchParts.push(`note.ilike.%${currentFilters.note}%`);
      }
      if (searchParts.length > 0) {
        const searchFilter = searchParts.join(',');
        countQuery = countQuery.or(searchFilter);
        query = query.or(searchFilter);
      }

      if (currentFilters.stato) {
        countQuery = countQuery.eq('stato', parseInt(currentFilters.stato));
        query = query.eq('stato', parseInt(currentFilters.stato));
      }

      if (currentFilters.tipo_incarico) {
        countQuery = countQuery.eq('tipo_incarico', parseInt(currentFilters.tipo_incarico));
        query = query.eq('tipo_incarico', parseInt(currentFilters.tipo_incarico));
      }

      if (currentFilters.tipo_pratica) {
        countQuery = countQuery.eq('tipo_pratica', parseInt(currentFilters.tipo_pratica));
        query = query.eq('tipo_pratica', parseInt(currentFilters.tipo_pratica));
      }

      if (currentFilters.comune === 'yes') {
        countQuery = countQuery.eq('comune', true);
        query = query.eq('comune', true);
      } else if (currentFilters.comune === 'no') {
        // Solo le pratiche che prevedono il Comune (escluse le saltate)
        const ids = tipiIncarico.filter(t => t.comune).map(t => t.id);
        countQuery = countQuery.eq('comune', false).neq('stato', 4);
        query = query.eq('comune', false).neq('stato', 4);
        if (ids.length) { countQuery = countQuery.in('tipo_incarico', ids); query = query.in('tipo_incarico', ids); }
      }

      if (currentFilters.catasto === 'yes') {
        countQuery = countQuery.eq('catasto', true);
        query = query.eq('catasto', true);
      } else if (currentFilters.catasto === 'no') {
        const ids = tipiIncarico.filter(t => t.catasto).map(t => t.id);
        countQuery = countQuery.eq('catasto', false).neq('stato', 4);
        query = query.eq('catasto', false).neq('stato', 4);
        if (ids.length) { countQuery = countQuery.in('tipo_incarico', ids); query = query.in('tipo_incarico', ids); }
      }

      if (currentFilters.fine_lavori === 'yes') {
        countQuery = countQuery.eq('fine_lavori', true);
        query = query.eq('fine_lavori', true);
      } else if (currentFilters.fine_lavori === 'no') {
        // Fine lavori prevista solo con Comune spuntato e tipo pratica non Sanatoria/Tolleranze
        const ids = tipiPratica.filter(t => !t.blocco_fine_lavori).map(t => t.id);
        countQuery = countQuery.eq('fine_lavori', false).eq('comune', true).neq('stato', 4);
        query = query.eq('fine_lavori', false).eq('comune', true).neq('stato', 4);
        if (ids.length) { countQuery = countQuery.in('tipo_pratica', ids); query = query.in('tipo_pratica', ids); }
      }

      if (currentFilters.acconto === 'yes') {
        countQuery = countQuery.eq('acconto', true);
        query = query.eq('acconto', true);
      } else if (currentFilters.acconto === 'no') {
        // Da pagare: escluse omaggio e saltate
        countQuery = countQuery.eq('acconto', false).not('omaggio', 'is', true).neq('stato', 4);
        query = query.eq('acconto', false).not('omaggio', 'is', true).neq('stato', 4);
      }

      if (currentFilters.saldo === 'yes') {
        countQuery = countQuery.eq('saldo', true);
        query = query.eq('saldo', true);
      } else if (currentFilters.saldo === 'no') {
        // Da pagare (anche con solo acconto): escluse omaggio e saltate
        countQuery = countQuery.eq('saldo', false).not('omaggio', 'is', true).neq('stato', 4);
        query = query.eq('saldo', false).not('omaggio', 'is', true).neq('stato', 4);
      }

      if (currentPresetFilters.omaggio) {
        countQuery = countQuery.eq('omaggio', true);
        query = query.eq('omaggio', true);
      }

      if (currentPresetFilters.nonCompletati) {
        countQuery = countQuery.neq('stato', 3);
        query = query.neq('stato', 3);
      }

      if (currentPresetFilters.nonPagate) {
        const { data: statiNonPagata } = await supabase
          .from('stati_generali')
          .select('id')
          .eq('filtro_non_pagata', 1);
        const ids = (statiNonPagata || []).map(s => s.id);
        countQuery = countQuery.eq('saldo', false).not('omaggio', 'is', true).neq('stato', 4);
        query = query.eq('saldo', false).not('omaggio', 'is', true).neq('stato', 4);
        if (ids.length > 0) {
          countQuery = countQuery.in('stato', ids);
          query = query.in('stato', ids);
        }
      }

      const { count, error: countError } = await countQuery;
      if (countError) {
        console.error('Errore nel conteggio:', countError);
      } else {
        if (mia === ultimaRichiesta.current) setTotalRecords(count || 0);
      }

      const from = (currentPageParam - 1) * currentPerPage;
      const to = from + currentPerPage - 1;
      query = query.range(from, to);

      const { data: praticheData, error: praticheError } = await query;

      if (praticheError) {
        console.error('Errore nel caricamento pratiche:', praticheError);
        toast.error('Errore nel caricamento delle pratiche');
        return;
      }

      if (stati.length === 0 || tipiIncarico.length === 0 || tipiPratica.length === 0) {
        const [statiResult, tipiResult, tipiPraticaResult] = await Promise.all([
          supabase.from('stati_generali').select('*').order('ordinamento'),
          supabase.from('tipi_incarico').select('*').order('descrizione'),
          supabase.from('tipi_pratica').select('*').order('descrizione')
        ]);

        if (!statiResult.error) setStati(statiResult.data || []);
        if (!tipiResult.error) setTipiIncarico(tipiResult.data || []);
        if (!tipiPraticaResult.error) setTipiPratica(tipiPraticaResult.data || []);
      }

      // una risposta più vecchia non deve sovrascrivere quella dell'ultimo filtro scelto
      if (mia !== ultimaRichiesta.current) return;
      setPratiche(praticheData || []);
    } catch (error) {
      console.error('Errore:', error);
      toast.error('Errore nel caricamento dei dati');
    } finally {
      setLoading(false);
    }
  };

  const daDashboard = React.useRef(filtroDashboardInUrl());
  useEffect(() => {
    if (user?.id && !daDashboard.current) {
      fetchData();
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel('comune-catasto-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'comune_catasto',
          filter: `user_id=eq.${user.id}`
        },
        async (payload) => {
          setLastUpdateTime(new Date());

          if (payload.eventType === 'INSERT') {
            const { data: newRecord, error } = await supabase
              .from('comune_catasto')
              .select(`
                *,
                stato_info:stati_generali(id, descrizione, colore),
                tipo_incarico_info:tipi_incarico(id, descrizione, comune, catasto),
                tipo_pratica_info:tipi_pratica(id, descrizione, blocco_fine_lavori)
              `)
              .eq('id', payload.new.id)
              .single();

            if (!error && newRecord) {
              setPratiche(prev => {
                if (prev.some(p => p.id === newRecord.id)) {
                  return prev;
                }
                return [newRecord, ...prev];
              });
              setTotalRecords(prev => prev + 1);
              toast.success('Nuova pratica aggiunta');
            }
          }
          else if (payload.eventType === 'UPDATE') {
            const { data: updatedRecord, error } = await supabase
              .from('comune_catasto')
              .select(`
                *,
                stato_info:stati_generali(id, descrizione, colore),
                tipo_incarico_info:tipi_incarico(id, descrizione, comune, catasto),
                tipo_pratica_info:tipi_pratica(id, descrizione, blocco_fine_lavori)
              `)
              .eq('id', payload.new.id)
              .single();

            if (!error && updatedRecord) {
              setPratiche(prev =>
                prev.map(pratica =>
                  pratica.id === updatedRecord.id ? updatedRecord : pratica
                )
              );

              const oldPratica = payload.old as ComuneCatasto;
              const messaggiToast: string[] = [];

              if (oldPratica.comune !== updatedRecord.comune) {
                messaggiToast.push(updatedRecord.comune ? 'Comune marcato come completato' : 'Comune marcato come non completato');
              }
              if (oldPratica.catasto !== updatedRecord.catasto) {
                messaggiToast.push(updatedRecord.catasto ? 'Catasto marcato come completato' : 'Catasto marcato come non completato');
              }
              if (oldPratica.fine_lavori !== updatedRecord.fine_lavori) {
                messaggiToast.push(updatedRecord.fine_lavori ? 'Fine lavori marcato come completato' : 'Fine lavori marcato come non completato');
              }
              if (oldPratica.acconto !== updatedRecord.acconto) {
                messaggiToast.push(updatedRecord.acconto ? 'Acconto marcato come ricevuto' : 'Acconto marcato come non ricevuto');
              }
              if (oldPratica.saldo !== updatedRecord.saldo) {
                messaggiToast.push(updatedRecord.saldo ? 'Saldo marcato come ricevuto' : 'Saldo marcato come non ricevuto');
              }
              if (oldPratica.omaggio !== updatedRecord.omaggio) {
                messaggiToast.push(updatedRecord.omaggio ? 'Omaggio marcato come consegnato' : 'Omaggio marcato come non consegnato');
              }
              if (oldPratica.stato !== updatedRecord.stato) {
                const oldStato = stati.find(s => s.id === oldPratica.stato)?.descrizione || 'N/A';
                const newStato = stati.find(s => s.id === updatedRecord.stato)?.descrizione || 'N/A';
                messaggiToast.push(`Stato cambiato da "${oldStato}" a "${newStato}"`);
              }

              if (messaggiToast.length > 0) {
                if (messaggiToast.length === 1) {
                  toast.success(messaggiToast[0]);
                } else {
                  toast.success(messaggiToast[0]);
                }
              }
            }
          }
          else if (payload.eventType === 'DELETE') {
            const deletedId = payload.old.id;
            setPratiche(prev => prev.filter(pratica => pratica.id !== deletedId));
            setTotalRecords(prev => Math.max(0, prev - 1));
            toast.success('Pratica eliminata');
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeConnected(true);
        }
      });

    return () => {
      supabase.removeChannel(channel);
      setRealtimeConnected(false);
    };
  }, [user?.id, stati, tipiIncarico, tipiPratica]);

  const fetchRef = useRef<typeof fetchData>();
  fetchRef.current = fetchData;
  const timerFiltro = useRef<ReturnType<typeof setTimeout>>();
  // Filtra mentre si scrive, senza premere Invio
  const handleColumnFilterChange = useCallback((key: keyof typeof columnFilters, value: string | 'all' | 'yes' | 'no') => {
    setColumnFilters(prev => {
      const next = { ...prev, [key]: value };
      clearTimeout(timerFiltro.current);
      timerFiltro.current = setTimeout(() => fetchRef.current?.({ columnFilters: next, page: 1, silenzioso: true }), 300);
      return next;
    });
    setCurrentPage(1);
  }, []);

  const handleResetFilters = () => {
    const defaultFilters: typeof columnFilters = {
      stato: '', committente: '', proprieta: '', indirizzo: '', citta: '', note: '',
      tipo_incarico: '', tipo_pratica: '',
      comune: 'all', catasto: 'all', fine_lavori: 'all', acconto: 'all', saldo: 'all'
    };
    const defaultPresetFilters = { nonCompletati: false, nonPagate: false, omaggio: false };
    setColumnFilters(defaultFilters);
    setPresetFilters(defaultPresetFilters);
    setCurrentPage(1);
    fetchData({ columnFilters: defaultFilters, presetFilters: defaultPresetFilters, page: 1 });
  };

  const handleApplyFilter = (overrides: Partial<typeof columnFilters>) => {
    const newFilters = { ...columnFilters, ...overrides };
    setColumnFilters(newFilters);
    setCurrentPage(1);
    fetchData({ columnFilters: newFilters, page: 1 });
  };

  // Filtro Pagamento: «Omaggio» usa il filtro rapido omonimo
  const filtraPagamento = (v: string) => {
    const newFilters = {
      ...columnFilters,
      ...(v === 'saldato' ? { acconto: 'all', saldo: 'yes' }
        : v === 'acconto' ? { acconto: 'yes', saldo: 'no' }
        : v === 'da_pagare' ? { acconto: 'all', saldo: 'no' }
        : { acconto: 'all', saldo: 'all' }),
    } as typeof columnFilters;
    const newPresetFilters = { ...presetFilters, omaggio: v === 'omaggio' };
    setColumnFilters(newFilters);
    setPresetFilters(newPresetFilters);
    setCurrentPage(1);
    fetchData({ columnFilters: newFilters, presetFilters: newPresetFilters, page: 1 });
  };

  const handlePresetFilterToggle = (filterName: keyof typeof presetFilters) => {
    const newPresetFilters = {
      ...presetFilters,
      [filterName]: !presetFilters[filterName]
    };
    setPresetFilters(newPresetFilters);
    setCurrentPage(1);
    fetchData({ presetFilters: newPresetFilters, page: 1 });
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    fetchData({ page });
  };

  const handleRecordsPerPageChange = (newRecordsPerPage: number) => {
    setRecordsPerPage(newRecordsPerPage);
    localStorage.setItem('comune-catasto-records-per-page-v2', newRecordsPerPage.toString());
    setCurrentPage(1);
    fetchData({ perPage: newRecordsPerPage, page: 1 });
  };

  const getTotalPages = () => {
    return Math.ceil(totalRecords / recordsPerPage);
  };

  const handleToggleField = async (pratica: ComuneCatasto, field: 'comune' | 'catasto' | 'fine_lavori' | 'acconto' | 'saldo' | 'omaggio') => {
    if (eSaltata(pratica.stato)) {
      toast.error('Le pratiche saltate non hanno spunte');
      return;
    }
    if (!isFlagAbilitatoInTabella(pratica, field)) {
      toast.error(`Il campo ${field} non può essere modificato per questo tipo di incarico`);
      return;
    }

    // Tre passaggi: vuoto → pronto (non ancora inviato) → inviato → vuoto
    const invio = field === 'comune' || field === 'catasto' || field === 'fine_lavori';
    if (invio && !pratica[field] && !isPronto(pratica.id, field)) {
      await segnaPronto(pratica.id, field, true);
      return;
    }
    if (invio && !pratica[field]) await segnaPronto(pratica.id, field, false);

    try {
      const newValue = !pratica[field];

      const updateData: any = { [field]: newValue };
      if (field === 'comune' && !newValue) {
        updateData.fine_lavori = false;
      }
      if (field === 'saldo') {
        if (newValue) {
          updateData.acconto = true;
        }
      }
      if (field === 'omaggio' && newValue) {
        updateData.acconto = false;
        updateData.saldo = false;
      }

      const praticaAggiornata = { ...pratica, ...updateData };
      // I pagamenti non cambiano mai lo stato della pratica
      const statoCompletata = ['comune', 'catasto', 'fine_lavori'].includes(field) ? await verificaEAggiornaStatoCompletata(praticaAggiornata) : null;
      if (statoCompletata) {
        updateData.stato = statoCompletata;
      }

      const { error } = await supabase
        .from('comune_catasto')
        .update(updateData)
        .eq('id', pratica.id)
        .eq('user_id', user?.id);

      if (error) {
        toast.error(`Errore nell'aggiornamento del campo ${field}`);
        return;
      }

      setPratiche(prev =>
        prev.map(p =>
          p.id === pratica.id
            ? {
              ...p,
              ...updateData,
              ...(statoCompletata ? {
                stato: statoCompletata,
                stato_info: stati.find(s => s.id === statoCompletata) || p.stato_info
              } : {})
            }
            : p
        )
      );

      if (statoCompletata) {
        const statoAggiornato = stati.find(s => s.id === statoCompletata);
        if (statoAggiornato?.descrizione.toLowerCase().includes('completata')) {
          toast.success(`Campo ${field} aggiornato e pratica marcata come completata!`);
        } else if (statoAggiornato?.descrizione.toLowerCase().includes('corso')) {
          toast.success(`Campo ${field} aggiornato e pratica riportata in corso`);
        } else {
          toast.success(`Campo ${field} aggiornato e stato cambiato in ${statoAggiornato?.descrizione}`);
        }
      } else {
        toast.success(`Campo ${field} aggiornato con successo`);
      }
    } catch (error) {
      console.error('Errore:', error);
      toast.error('Errore nell\'aggiornamento');
    }
  };

  const handleCiclaPagamento = async (pratica: ComuneCatasto) => {
    if (pratica.omaggio || eSaltata(pratica.stato)) return;
    const { dati: updateData, messaggio } = prossimoPagamento(pratica);

    const { error } = await supabase
      .from('comune_catasto')
      .update(updateData)
      .eq('id', pratica.id)
      .eq('user_id', user?.id);

    if (error) {
      toast.error('Errore nell\'aggiornamento del pagamento');
      return;
    }

    setPratiche(prev => prev.map(p => (p.id === pratica.id ? { ...p, ...updateData } : p)));
    toast.success(messaggio);
  };

  const verificaEAggiornaStatoCompletata = async (pratica: ComuneCatasto): Promise<number | null> => {
    // Le fasi del fascicolo hanno stati parziali scelti a mano: i flag non li cambiano
    if (eFase('comune_catasto', pratica.id)) return null;
    const tipoIncarico = pratica.tipo_incarico_info;
    if (!tipoIncarico) return null;

    const statoCompletata = stati.find(stato =>
      stato.descrizione.toLowerCase().includes('completata') ||
      stato.descrizione.toLowerCase().includes('completato')
    );

    const statoInCorso = stati.find(stato =>
      stato.descrizione.toLowerCase().includes('in corso') ||
      stato.descrizione.toLowerCase().includes('corso') ||
      stato.descrizione.toLowerCase().includes('lavorazione')
    );

    if (!statoCompletata || !statoInCorso) return null;

    // Sanatoria/Tolleranze "In istruttoria": nessun cambio di stato automatico, si completano a mano
    const statoIstruttoria = stati.find(stato => stato.descrizione.toLowerCase().includes('istruttoria'));
    if (statoIstruttoria && Number(pratica.stato) === statoIstruttoria.id && pratica.tipo_pratica_info?.blocco_fine_lavori) return null;

    let tuttiIFlagCompletati = true;

    if (tipoIncarico.comune && !pratica.comune) {
      tuttiIFlagCompletati = false;
    }

    if (tipoIncarico.catasto && !pratica.catasto) {
      tuttiIFlagCompletati = false;
    }

    if (tipoIncarico.comune && !pratica.tipo_pratica_info?.blocco_fine_lavori && !pratica.fine_lavori) {
      tuttiIFlagCompletati = false;
    }

    if (tuttiIFlagCompletati && pratica.stato !== statoCompletata.id) {
      return statoCompletata.id;
    }

    if (!tuttiIFlagCompletati && pratica.stato === statoCompletata.id) {
      return statoInCorso.id;
    }

    return null;
  };

  // Stato «pronto» (preparato ma non ancora inviato), salvato nelle impostazioni
  const impostazioni = useImpostazioni();
  const isPronto = (id: number, campo: string) => (impostazioni.pronti?.[id] || '').split(',').includes(campo);
  const segnaPronto = async (id: number, campo: string, attivo: boolean) => {
    const attuali = (cfg().pronti?.[id] || '').split(',').filter(c => c && c !== campo);
    if (attivo) attuali.push(campo);
    const pronti = { ...(cfg().pronti || {}) };
    if (attuali.length) pronti[id] = attuali.join(','); else delete pronti[id];
    try {
      await salvaImpostazioni({ ...cfg(), pronti });
    } catch {
      toast.error('Errore nel salvataggio dello stato «pronto»');
    }
  };
  const idSaltata = stati.find(s => s.descrizione.toLowerCase().includes('saltat'))?.id;
  const eSaltata = (s?: number | string | null) => !!idSaltata && Number(s) === idSaltata;
  const FLAG_AZZERATI = { comune: false, catasto: false, fine_lavori: false, acconto: false, saldo: false, omaggio: false };

  const isFlagAbilitatoInTabella = (pratica: ComuneCatasto, flagName: 'comune' | 'catasto' | 'fine_lavori' | 'acconto' | 'saldo' | 'omaggio') => {
    const tipoIncarico = pratica.tipo_incarico_info;
    if (eSaltata(pratica.stato)) return false;

    switch (flagName) {
      case 'comune':
        return tipoIncarico?.comune === true;
      case 'catasto':
        return tipoIncarico?.catasto === true;
      case 'fine_lavori':
        return pratica.comune === true && !pratica.tipo_pratica_info?.blocco_fine_lavori;
      case 'acconto':
        return !pratica.omaggio && pratica.saldo !== true; // Disabilita acconto se saldo o omaggio
      case 'saldo':
        return !pratica.omaggio;
      case 'omaggio':
        return true;
      default:
        return false;
    }
  };

  const handleDeletePratica = async (id: number) => {
    if (!confirm('Sei sicuro di voler eliminare questa pratica?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('comune_catasto')
        .delete()
        .eq('id', id)
        .eq('user_id', user?.id);

      if (error) {
        toast.error('Errore nell\'eliminazione della pratica');
        return;
      }

      toast.success('Pratica eliminata con successo');
      if (cfg().pronti?.[id]) {
        const pronti = { ...cfg().pronti };
        delete pronti[id];
        salvaImpostazioni({ ...cfg(), pronti }).catch(() => {});
      }
      fetchData();
    } catch (error) {
      console.error('Errore:', error);
      toast.error('Errore nell\'eliminazione');
    }
  };

  const formatTelefono = (value: string): string => {
    const numericValue = value.replace(/\D/g, '');
    const limitedValue = numericValue.slice(0, 10);

    if (limitedValue.length <= 3) {
      return limitedValue;
    } else if (limitedValue.length <= 6) {
      return `${limitedValue.slice(0, 3)} ${limitedValue.slice(3)}`;
    } else {
      return `${limitedValue.slice(0, 3)} ${limitedValue.slice(3, 6)} ${limitedValue.slice(6)}`;
    }
  };

  const combineProprieta = (proprieta1: string | null | undefined, proprieta2: string | null | undefined): React.ReactNode => {
    if (!proprieta1 && !proprieta2) return '';
    if (!proprieta2) return proprieta1 || '';
    if (!proprieta1) return proprieta2 || '';

    return <><span className="block">{proprieta1}</span><span className="block">{proprieta2}</span></>;
  };

  const handleContextMenu = (e: React.MouseEvent, pratica: ComuneCatasto) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, pratica });
  };

  const handleContextMenuAction = (action: 'edit' | 'status' | 'contact' | 'duplicate' | 'delete', pratica: ComuneCatasto) => {
    setContextMenu({ x: 0, y: 0, pratica: null });
    if (action === 'edit') {
      openModal(pratica);
    } else if (action === 'status') {
      setSelectedPraticaForContextMenu(pratica);
      setNewStatusForContextMenu(pratica.stato?.toString() || '');
      setShowContextMenuActionModal('status');
    } else if (action === 'contact') {
      setSelectedPraticaForContextMenu(pratica);
      setShowContextMenuActionModal('contatto');
    } else if (action === 'duplicate') {
      handleDuplicatePratica(pratica);
    } else if (action === 'delete') {
      handleDeletePratica(pratica.id);
    }
  };

  const cambiaStatoRapido = async (pratica: ComuneCatasto, stato: number) => {
    const { error } = await supabase
      .from('comune_catasto')
      .update({ stato, ...(eSaltata(String(stato)) ? FLAG_AZZERATI : {}) })
      .eq('id', pratica.id)
      .eq('user_id', user?.id);
    if (error) { toast.error('Errore nel cambio stato'); return; }
    toast.success(`Stato: ${stati.find((s) => s.id === stato)?.descrizione}`);
    fetchData();
  };

  const handleChangeStatusFromContextMenu = async () => {
    if (!selectedPraticaForContextMenu || !newStatusForContextMenu) return;
    
    const { error } = await supabase
      .from('comune_catasto')
      .update({ stato: parseInt(newStatusForContextMenu), ...(eSaltata(newStatusForContextMenu) ? FLAG_AZZERATI : {}) })
      .eq('id', selectedPraticaForContextMenu.id)
      .eq('user_id', user?.id);
      
    if (error) {
      toast.error('Errore nel cambio stato');
    } else {
      toast.success('Stato aggiornato con successo');
      setShowContextMenuActionModal(null);
      setSelectedPraticaForContextMenu(null);
      fetchData();
    }
  };

  const handleDuplicatePratica = async (pratica: ComuneCatasto) => {
    try {
      // Esclude id, timestamp, progressivo e campi joined (non sono colonne di comune_catasto)
      const {
        id: _id,
        created_at: _createdAt,
        updated_at: _updatedAt,
        progressivo: _progressivo,
        stato_info: _statoInfo,
        tipo_incarico_info: _tipoIncaricoInfo,
        tipo_pratica_info: _tipoPraticaInfo,
        ...praticaData
      } = pratica as ComuneCatasto & { progressivo?: string };

      const duplicatedData = {
        ...praticaData,
        committente: `${praticaData.committente}`,
        stato: 1,
        acconto: false,
        saldo: false,
        omaggio: false,
        created_at: new Date().toISOString(),
        user_id: user?.id
      };

      const { error } = await supabase
        .from('comune_catasto')
        .insert([duplicatedData]);

      if (error) {
        console.error('Errore duplicazione pratica:', error);
        toast.error('Errore nella duplicazione della pratica');
        return;
      }

      await fetchData();
      toast.success('Pratica duplicata con successo');
    } catch (error) {
      console.error('Errore:', error);
      toast.error('Errore nella duplicazione della pratica');
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    if (!e || !e.target) {
      return;
    }

    const { name, value, type } = e.target;

    if (!name) {
      return;
    }

    let processedValue = value;

    if (name === 'telefono' && type !== 'checkbox') {
      processedValue = formatTelefono(value);
    }

    if (name === 'telefono2' && type !== 'checkbox') {
      processedValue = formatTelefono(value);
    }

    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : processedValue
    }));
  };

  const [rubricaFlags, setRubricaFlags] = useState<RubricaFlags>(RUBRICA_DEFAULT);
  const { chiedi: chiediConfermaRubrica, dialog: dialogRubrica } = useConfermaRubrica();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const saltata = eSaltata(formData.stato);

    if (!saltata && !formData.committente.trim()) {
      toast.error('Il campo committente è obbligatorio');
      return;
    }

    const tipoIncSel = tipiIncarico.find(t => t.id === parseInt(formData.tipo_incarico));
    const soloCatasto = !!tipoIncSel?.catasto && !tipoIncSel.comune;
    const campiMancanti = [
      !formData.stato && 'Stato',
      !formData.proprieta?.trim() && 'Proprietario 1',
      !formData.indirizzo?.trim() && 'Indirizzo',
      !formData.citta?.trim() && 'Città',
      !formData.tipo_incarico && 'Tipo Incarico',
      !formData.tipo_pratica && !soloCatasto && 'Tipo Pratica',
    ].filter(Boolean);
    if (!saltata && campiMancanti.length > 0) {
      toast.error(`Campi obbligatori mancanti: ${campiMancanti.join(', ')}`);
      return;
    }

    // La richiesta rubrica compare solo alla creazione della pratica
    const flagsRubrica = saltata || editingPratica ? rubricaFlags : await chiediConfermaRubrica(formData, rubricaFlags);
    if (!flagsRubrica) return;
    setRubricaFlags(flagsRubrica);

    setSubmitting(true);
    try {
      const dataToSave = conMail2({
        ...formData,
        stato: formData.stato ? parseInt(formData.stato) : null,
        tipo_incarico: formData.tipo_incarico ? parseInt(formData.tipo_incarico) : null,
        tipo_pratica: formData.tipo_pratica && !soloCatasto ? parseInt(formData.tipo_pratica) : null,
        ...(saltata ? FLAG_AZZERATI : {}),
        ...compensoDaForm(compenso, formData.omaggio || saltata, true),
        user_id: user?.id
      }, editingPratica?.mail2);

      const tipoPraticaSelezionata = dataToSave.tipo_pratica
        ? tipiPratica.find(t => t.id === dataToSave.tipo_pratica)
        : null;
      if (tipoPraticaSelezionata?.blocco_fine_lavori) {
        dataToSave.fine_lavori = false;
      }

      const tipoIncaricoSelezionato = getTipoIncaricoSelezionato();
      if (tipoIncaricoSelezionato) {
        const praticaSimulata = {
          id: editingPratica?.id || 0,
          committente: formData.committente,
          stato: dataToSave.stato || undefined,
          proprieta: formData.proprieta,
          proprieta2: formData.proprieta2,
          indirizzo: formData.indirizzo,
          citta: formData.citta,
          telefono: formData.telefono,
          telefono2: formData.telefono2,
          mail: formData.mail,
          tipo_incarico: dataToSave.tipo_incarico || undefined,
          comune: formData.comune,
          catasto: formData.catasto,
          fine_lavori: formData.fine_lavori,
          acconto: formData.acconto,
          saldo: formData.saldo,
          omaggio: formData.omaggio,
          note: formData.note,
          created_at: editingPratica?.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
          stato_info: stati.find(s => s.id === dataToSave.stato),
          tipo_incarico_info: tipoIncaricoSelezionato,
          tipo_pratica_info: tipoPraticaSelezionata || undefined
        } as ComuneCatasto;

        // Lo stato segue solo le spunte comune/catasto/fine lavori, mai i pagamenti
        const spunteCambiate = !editingPratica || ['comune', 'catasto', 'fine_lavori'].some(
          (k) => !!editingPratica[k as 'comune'] !== !!praticaSimulata[k as 'comune']
        ) || editingPratica.tipo_incarico !== dataToSave.tipo_incarico || editingPratica.tipo_pratica !== dataToSave.tipo_pratica;
        const statoCompletata = spunteCambiate ? await verificaEAggiornaStatoCompletata(praticaSimulata) : null;
        if (statoCompletata) {
          dataToSave.stato = statoCompletata;
        }
      }

      if (editingPratica) {
        const { error } = await supabase
          .from('comune_catasto')
          .update(dataToSave)
          .eq('id', editingPratica.id)
          .eq('user_id', user?.id);

        if (error) {
          console.error('Errore modifica:', error);
          toast.error('Errore nella modifica della pratica');
          return;
        }

        if (dataToSave.stato !== undefined) {
          setPratiche(prev =>
            prev.map(p =>
              p.id === editingPratica.id
                ? {
                  ...p,
                  stato: dataToSave.stato || undefined,
                  stato_info: dataToSave.stato ? stati.find(s => s.id === dataToSave.stato) : undefined,
                  tipo_incarico: dataToSave.tipo_incarico || undefined,
                  tipo_incarico_info: dataToSave.tipo_incarico ? tipiIncarico.find(t => t.id === dataToSave.tipo_incarico) : undefined,
                  tipo_pratica: dataToSave.tipo_pratica ?? undefined,
                  tipo_pratica_info: dataToSave.tipo_pratica ? tipiPratica.find(t => t.id === dataToSave.tipo_pratica) : undefined,
                  committente: dataToSave.committente,
                  proprieta: dataToSave.proprieta || null,
                  proprieta2: dataToSave.proprieta2 || null,
                  indirizzo: dataToSave.indirizzo || null,
                  citta: dataToSave.citta || null,
                  telefono: dataToSave.telefono || null,
                  telefono2: dataToSave.telefono2 || null,
                  mail: dataToSave.mail || null,
                  comune: dataToSave.comune,
                  catasto: dataToSave.catasto,
                  fine_lavori: dataToSave.fine_lavori,
                  acconto: dataToSave.acconto,
                  saldo: dataToSave.saldo,
                  omaggio: dataToSave.omaggio,
                  note: dataToSave.note || null,
                  updated_at: new Date().toISOString()
                } as ComuneCatasto
                : p
            )
          );
        }

        let messaggioSuccesso = 'Pratica modificata con successo';
        if (dataToSave.stato) {
          const statoAggiornato = stati.find(s => s.id === dataToSave.stato);
          if (statoAggiornato?.descrizione.toLowerCase().includes('completata')) {
            messaggioSuccesso = 'Pratica modificata e marcata come completata!';
          } else if (statoAggiornato?.descrizione.toLowerCase().includes('corso')) {
            messaggioSuccesso = 'Pratica modificata e riportata in corso';
          }
        }
        toast.success(messaggioSuccesso);
      } else {
        const { data: creata, error } = await supabase
          .from('comune_catasto')
          .insert([dataToSave])
          .select('*')
          .single();

        if (error) {
          console.error('Errore inserimento:', error);
          toast.error('Errore nel salvataggio della pratica');
          return;
        }

        let messaggioSuccesso = 'Pratica creata con successo';
        if (dataToSave.stato) {
          const statoAggiornato = stati.find(s => s.id === dataToSave.stato);
          if (statoAggiornato?.descrizione.toLowerCase().includes('completata')) {
            messaggioSuccesso = 'Pratica creata e marcata come completata!';
          } else if (statoAggiornato?.descrizione.toLowerCase().includes('corso')) {
            messaggioSuccesso = 'Pratica creata e impostata in corso';
          }
        }
        toast.success(messaggioSuccesso);

        const nomiFasi = fasiNuove.map((f) => f.trim()).filter(Boolean);
        if (nomiFasi.length && creata) {
          try {
            await creaFasi(creata, nomiFasi);
            toast.success(`Fascicolo creato con ${nomiFasi.length} ${nomiFasi.length === 1 ? 'fase' : 'fasi'}`);
          } catch (e) {
            console.error('Errore creazione fasi:', e);
            toast.error('Pratica creata, ma non è stato possibile creare le fasi');
          }
        }

        if (tipoIncaricoSelezionato?.ape) {
          try {
            const { error: apeError } = await supabase
              .from('ape')
              .insert([{
                committente: formData.committente.trim(),
                proprieta: formData.proprieta.trim() || null,
                proprieta2: formData.proprieta2.trim() || null,
                indirizzo: formData.indirizzo.trim() || null,
                citta: formData.citta.trim() || null,
                mail: formData.mail.trim() || null,
                telefono: formData.telefono.trim() || null,
                telefono2: formData.telefono2.trim() || null,
                ...mail2Opzionale(formData.mail2),
                note: formData.note.trim() || null,
                registrazione: 1,
                progressivo: '',
                user_id: user?.id
              }]);

            if (apeError) {
              console.error('Errore creazione pratica APE:', apeError);
              toast.error('Pratica creata ma errore nella creazione della pratica APE');
            } else {
              toast.success('Pratica APE creata automaticamente');
            }
          } catch (apeError) {
            console.error('Errore creazione pratica APE:', apeError);
          }
        }
      }

      await syncRubricaFromPratica(formData, flagsRubrica, editingPratica);

      closeModal();
      fetchData();
    } catch (error) {
      console.error('Errore:', error);
      toast.error('Errore nel salvataggio');
    } finally {
      setSubmitting(false);
    }
  };

  useApriDaRicerca<ComuneCatasto>('comune_catasto', (r) => openModal(r));
  useFiltroDashboard(!!user?.id, ({ stato, incassare, nuovo }) => {
    if (nuovo) {
      openModal();
      return;
    }
    const cf = { ...columnFilters, stato, ...(incassare ? { acconto: 'all', saldo: 'no' } : {}) };
    const pf = { ...presetFilters, nonPagate: false, omaggio: false };
    setColumnFilters(cf);
    setPresetFilters(pf);
    setCurrentPage(1);
    fetchData({ columnFilters: cf, presetFilters: pf, page: 1 });
  });

  const [compenso, setCompenso] = useState(COMPENSO_VUOTO);
  const [fascicoli, setFascicoli] = useState<Record<string, Membro[]>>({});
  const [fascicoloAperto, setFascicoloAperto] = useState<{ id: number; titolo: string } | null>(null);
  const [fascicoliEspansi, setFascicoliEspansi] = useState<Set<string>>(new Set());
  const [fasiNuove, setFasiNuove] = useState<string[]>([]);
  const espandiFascicolo = (codice: string) => setFascicoliEspansi((s) => { const n = new Set(s); if (n.has(codice)) n.delete(codice); else n.add(codice); return n; });
  const colonneNascoste = useImpostazioni().viste.colonneNascosteCC;
  const cambiaColonne = (nascoste: string[]) => { salvaVista({ colonneNascosteCC: nascoste }).catch(() => toast.error('Salvataggio colonne non riuscito')); };
  useEffect(() => {
    membriFascicoli(pratiche.map((p) => p.fascicolo || '')).then(setFascicoli);
  }, [pratiche]);
  useEffect(() => {
    const aggiorna = () => { fetchRef.current?.({ silenzioso: true }); };
    window.addEventListener('fascicoli-aggiornati', aggiorna);
    return () => window.removeEventListener('fascicoli-aggiornati', aggiorna);
  }, []);
  const openModal = (pratica?: ComuneCatasto) => {
    setFasiNuove([]);
    setCompenso(pratica ? compensoInForm(pratica) : COMPENSO_VUOTO);
    if (pratica) {
      setEditingPratica(pratica);
      const editFormData = {
        committente: pratica.committente,
        stato: pratica.stato?.toString() || '',
        proprieta: pratica.proprieta || '',
        proprieta2: pratica.proprieta2 || '',
        indirizzo: pratica.indirizzo || '',
        citta: pratica.citta || '',
        telefono: pratica.telefono || '',
        telefono2: pratica.telefono2 || '',
        mail: pratica.mail || '',
        mail2: pratica.mail2 || '',
        tipo_incarico: pratica.tipo_incarico?.toString() || '',
        tipo_pratica: pratica.tipo_pratica?.toString() || '',
        comune: pratica.comune,
        catasto: pratica.catasto,
        fine_lavori: pratica.tipo_pratica_info?.blocco_fine_lavori ? false : pratica.fine_lavori,
        acconto: pratica.acconto,
        saldo: pratica.saldo,
        omaggio: pratica.omaggio,
        note: pratica.note || ''
      };

      setFormData(editFormData);
    } else {
      setEditingPratica(null);
      const newFormData = {
        committente: '',
        stato: '',
        proprieta: '',
        proprieta2: '',
        indirizzo: '',
        citta: '',
        telefono: '',
        telefono2: '',
        mail: '',
        mail2: '',
        tipo_incarico: '',
        tipo_pratica: '',
        comune: false,
        catasto: false,
        fine_lavori: false,
        acconto: false,
        saldo: false,
        omaggio: false,
        note: ''
      };

      setFormData(newFormData);
    }

    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingPratica(null);
    setFormData({
      committente: '',
      stato: '',
      proprieta: '',
      proprieta2: '',
      indirizzo: '',
      citta: '',
      telefono: '',
      telefono2: '',
      mail: '',
      mail2: '',
      tipo_incarico: '',
      tipo_pratica: '',
      comune: false,
      catasto: false,
      fine_lavori: false,
      acconto: false,
      saldo: false,
      omaggio: false,
      note: ''
    });
  };

  const getTipoIncaricoSelezionato = () => {
    if (!formData.tipo_incarico) return null;
    return tipiIncarico.find(tipo => tipo.id === parseInt(formData.tipo_incarico));
  };

  const getTipoPraticaSelezionata = () => {
    if (!formData.tipo_pratica) return null;
    return tipiPratica.find(tipo => tipo.id === parseInt(formData.tipo_pratica));
  };

  const tipoIncaricoForm = getTipoIncaricoSelezionato();
  const tipoPraticaDisabilitato = !!tipoIncaricoForm?.catasto && !tipoIncaricoForm.comune;
  const formSaltata = eSaltata(formData.stato);
  useEffect(() => {
    if (formSaltata) setFormData(prev => ({ ...prev, ...FLAG_AZZERATI }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formSaltata]);

  const isFlagAbilitato = (flagName: 'comune' | 'catasto' | 'fine_lavori' | 'acconto' | 'saldo' | 'omaggio') => {
    const tipoSelezionato = getTipoIncaricoSelezionato();
    const tipoPraticaSelezionata = getTipoPraticaSelezionata();
    if (eSaltata(formData.stato)) return false;

    switch (flagName) {
      case 'comune':
        return tipoSelezionato?.comune === true;
      case 'catasto':
        return tipoSelezionato?.catasto === true;
      case 'fine_lavori':
        return formData.comune === true && !tipoPraticaSelezionata?.blocco_fine_lavori;
      case 'acconto':
        return !formData.omaggio && formData.saldo !== true; // Disabilita acconto se saldo o omaggio
      case 'saldo':
        return !formData.omaggio;
      case 'omaggio':
        return true;
      default:
        return false;
    }
  };

  const handleTipoIncaricoChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nuovoTipoIncarico = e.target.value;
    const tipoSelezionato = tipiIncarico.find(tipo => tipo.id === parseInt(nuovoTipoIncarico));

    setFormData(prev => {
      const nuovoFormData = {
        ...prev,
        tipo_incarico: nuovoTipoIncarico
      };

      if (!tipoSelezionato?.comune) {
        nuovoFormData.comune = false;
        nuovoFormData.fine_lavori = false;
      }

      if (!tipoSelezionato?.catasto) {
        nuovoFormData.catasto = false;
      }

      if (tipoSelezionato?.catasto && !tipoSelezionato.comune) {
        nuovoFormData.tipo_pratica = '';
      }

      return nuovoFormData;
    });
  };

  const handleTipoPraticaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nuovoTipoPratica = e.target.value;
    const tipoSelezionato = tipiPratica.find(tipo => tipo.id === parseInt(nuovoTipoPratica));

    setFormData(prev => ({
      ...prev,
      tipo_pratica: nuovoTipoPratica,
      fine_lavori: tipoSelezionato?.blocco_fine_lavori ? false : prev.fine_lavori
    }));
  };

  const handleComuneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nuovoComune = e.target.checked;
    const tipoPraticaSelezionata = getTipoPraticaSelezionata();

    setFormData(prev => ({
      ...prev,
      comune: nuovoComune,
      fine_lavori: (nuovoComune && !tipoPraticaSelezionata?.blocco_fine_lavori) ? prev.fine_lavori : false
    }));
  };

  const handleSaldoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nuovoSaldo = e.target.checked;

    setFormData(prev => ({
      ...prev,
      saldo: nuovoSaldo,
      acconto: nuovoSaldo ? true : prev.acconto
    }));
  };

  const handleOmaggioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nuovoOmaggio = e.target.checked;

    setFormData(prev => ({
      ...prev,
      omaggio: nuovoOmaggio,
      acconto: nuovoOmaggio ? false : prev.acconto,
      saldo: nuovoOmaggio ? false : prev.saldo
    }));
  };

  const getStatoStyle = (stato: StatoGenerale | undefined) => {
    if (!stato || !stato.colore) return 'bg-ink-100 text-ink-800';
    return 'text-white';
  };

  const tono = useTonoColore();
  const getStatoBackgroundColor = (stato: StatoGenerale | undefined) => {
    if (!stato || !stato.colore) return '#6b7280';
    return tono(stato.colore, `cc:${stato.id}`);
  };

  const renderToggleButton = (value: boolean, enabled: boolean = true, pronto = false) => {
    // Non flaggabile: nessun cerchio, solo un trattino tenue
    if (!enabled) {
      return (
        <div className="inline-flex h-8 w-8 items-center justify-center rounded-full cursor-not-allowed" data-testid="flag-non-disponibile">
          <Minus className="h-4 w-4 text-ink-400 dark:text-gray-500" strokeWidth={2} />
        </div>
      );
    }
    if (!value && pronto) {
      return (
        <div className="relative inline-flex items-center justify-center w-8 h-8 rounded-full transition-all duration-150 hover:scale-105 border-[1.5px] bg-amber-50 hover:bg-amber-100 border-amber-500 dark:bg-amber-500/10" title="Pronto, non ancora inviato" data-testid="flag-pronto">
          <Clock className="w-4 h-4 text-amber-600" strokeWidth={2.25} />
        </div>
      );
    }
    return (
      <div
        data-flag={value ? 'completato' : 'dafare'}
        className={`relative inline-flex items-center justify-center w-8 h-8 rounded-full transition-all duration-150 hover:scale-105 border-[1.5px] ${value
            ? 'bg-topo-100 hover:bg-topo-200 border-topo-500'
            : 'bg-white hover:bg-ink-100 border-ink-500 dark:bg-gray-800'
          }`}
      >
        {value ? (
          <Check className="w-4 h-4 text-topo-600" strokeWidth={2.5} />
        ) : (
          <X className="w-4 h-4 text-ink-600 dark:text-gray-300" strokeWidth={2} />
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col">

      <div className="gap-3 flex-1 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-display font-bold text-ink-700">Comune e Catasto</h1>
            <p className="text-ink-500">Gestione pratiche</p>
            {realtimeConnected && (
              <div className="flex items-center gap-2 mt-1">
                <div className="w-2 h-2 bg-topo-500 rounded-full animate-pulse"></div>
                <span className="text-xs text-topo-600">
                  Aggiornamenti in tempo reale attivi
                  {lastUpdateTime && (
                    <span className="ml-1 text-ink-400">
                      (ultimo: {lastUpdateTime.toLocaleTimeString('it-IT')})
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-ink-600 bg-ink-100 rounded-md hover:bg-ink-200 transition-colors"
              >
                <X className="w-4 h-4" />
                Reset filtri
                <span className="bg-signal-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">
                  {activeFilterCount}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openModal()}
              className="btn btn-primary flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Nuova Pratica
            </button>
          </div>
        </div>

        {/* Filtri preimpostati */}
        <div className="flex flex-wrap gap-3">
          <label className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-all duration-150 ${
            presetFilters.nonCompletati
              ? 'bg-signal-500 text-white shadow-md'
              : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
          }`}>
            <input
              type="checkbox"
              checked={presetFilters.nonCompletati}
              onChange={() => handlePresetFilterToggle('nonCompletati')}
              className="sr-only"
            />
            Non completati
          </label>

          <label className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-all duration-150 ${
            presetFilters.nonPagate
              ? 'bg-red-500 text-white shadow-md'
              : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
          }`}>
            <input
              type="checkbox"
              checked={presetFilters.nonPagate}
              onChange={() => handlePresetFilterToggle('nonPagate')}
              className="sr-only"
            />
            Non pagate
          </label>
          <label className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-all duration-150 ${
            presetFilters.omaggio
              ? 'bg-blue-500 text-white shadow-md'
              : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
          }`}>
            <input
              type="checkbox"
              checked={presetFilters.omaggio}
              onChange={() => handlePresetFilterToggle('omaggio')}
              className="sr-only"
            />
            Omaggio
          </label>
          <SceltaColonne colonne={COLONNE_CC.slice(1)} nascoste={colonneNascoste} onChange={cambiaColonne} />
        </div>

        {/* Tabella - Container con altezza flessibile e scroll interno */}
        <div className="card card-flush p-0 flex-1" style={{ height: 'calc(100vh - 300px)', overflow: 'hidden' }}>
          <div className="overflow-x-auto h-full overflow-y-auto">
            <style>{COLONNE_CC.map((c, i) => colonneNascoste.includes(c.chiave) ? `.tabella-cc tr > :nth-child(${i + 1}) { display: none !important; }` : '').join('\n')}</style>
            <table className="w-full table tabella-distesa tabella-adatta tabella-cc" style={{ minHeight: '400px' }}>
              <colgroup className="max-lg:hidden">
                {COLONNE_CC.filter((c) => !colonneNascoste.includes(c.chiave)).map((c) => <col key={c.chiave} style={{ width: c.larghezza }} />)}
              </colgroup>
              <thead className="table-header">
                <tr>
                  <th className="table-cell text-left">
                    Stato
                  </th>
                  <th className="table-cell text-left">
                    Committente
                  </th>
                  <th className="table-cell text-left">
                    Proprietà
                  </th>
                  <th className="table-cell text-left">
                    Città
                  </th>
                  <th className="table-cell text-left">
                    Indirizzo
                  </th>
                  <th className="table-cell text-left">
                    Note
                  </th>
                  <th className="table-cell text-left">
                    Tipo Incarico
                  </th>
                  <th className="table-cell text-left">
                    Tipo Pratica
                  </th>
                  <th className="table-cell text-center">
                    Comune
                  </th>
                  <th className="table-cell text-center">
                    Catasto
                  </th>
                  <th className="table-cell text-center">
                    Fine Lavori
                  </th>
                  <th className="table-cell text-center">
                    Pagamento
                  </th>
                </tr>
                {/* Riga filtri inline */}
                <tr className="bg-ink-100 border-b border-ink-200">
                  <td className="px-2 py-1.5">
                    <div className="relative">
                      <select
                        value={columnFilters.stato}
                        onChange={(e) => handleApplyFilter({ stato: e.target.value })}
                        className="w-full text-xs px-2 py-1.5 border border-ink-300 rounded-md bg-white text-ink-700 appearance-none pr-6 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
                      >
                        <option value="" className="bg-white">Tutti</option>
                        {stati.map((stato) => (
                          <option key={stato.id} value={stato.id} className="bg-white">
                            {stato.descrizione}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-1.5 top-1/2 transform -translate-y-1/2 w-3 h-3 text-ink-400 pointer-events-none" />
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="relative">
                      <input
                        type="text"
                        value={columnFilters.committente}
                        onChange={(e) => handleColumnFilterChange('committente', e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.target as HTMLInputElement).blur();
                            handleApplyFilter({ committente: (e.target as HTMLInputElement).value });
                          }
                        }}
                        placeholder="Cerca..."
                        className="w-full text-xs px-2 py-1.5 pr-7 border border-ink-300 rounded-md bg-white text-ink-700 placeholder-ink-400 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyFilter({ committente: columnFilters.committente })}
                        className="absolute right-1 top-1/2 -translate-y-1/2 p-0.5 rounded text-ink-400 hover:text-ink-600 hover:bg-ink-200 transition-colors"
                        title="Cerca"
                      >
                        <Search className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="relative">
                      <input
                        type="text"
                        value={columnFilters.proprieta}
                        onChange={(e) => handleColumnFilterChange('proprieta', e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.target as HTMLInputElement).blur();
                            handleApplyFilter({ proprieta: (e.target as HTMLInputElement).value });
                          }
                        }}
                        placeholder="Cerca..."
                        className="w-full text-xs px-2 py-1.5 pr-7 border border-ink-300 rounded-md bg-white text-ink-700 placeholder-ink-400 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyFilter({ proprieta: columnFilters.proprieta })}
                        className="absolute right-1 top-1/2 -translate-y-1/2 p-0.5 rounded text-ink-400 hover:text-ink-600 hover:bg-ink-200 transition-colors"
                        title="Cerca"
                      >
                        <Search className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="relative">
                      <input
                        type="text"
                        value={columnFilters.citta}
                        onChange={(e) => handleColumnFilterChange('citta', e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.target as HTMLInputElement).blur();
                            handleApplyFilter({ citta: (e.target as HTMLInputElement).value });
                          }
                        }}
                        placeholder="Cerca..."
                        className="w-full text-xs px-2 py-1.5 pr-7 border border-ink-300 rounded-md bg-white text-ink-700 placeholder-ink-400 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyFilter({ citta: columnFilters.citta })}
                        className="absolute right-1 top-1/2 -translate-y-1/2 p-0.5 rounded text-ink-400 hover:text-ink-600 hover:bg-ink-200 transition-colors"
                        title="Cerca"
                      >
                        <Search className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="relative">
                      <input
                        type="text"
                        value={columnFilters.indirizzo}
                        onChange={(e) => handleColumnFilterChange('indirizzo', e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.target as HTMLInputElement).blur();
                            handleApplyFilter({ indirizzo: (e.target as HTMLInputElement).value });
                          }
                        }}
                        placeholder="Cerca..."
                        className="w-full text-xs px-2 py-1.5 pr-7 border border-ink-300 rounded-md bg-white text-ink-700 placeholder-ink-400 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyFilter({ indirizzo: columnFilters.indirizzo })}
                        className="absolute right-1 top-1/2 -translate-y-1/2 p-0.5 rounded text-ink-400 hover:text-ink-600 hover:bg-ink-200 transition-colors"
                        title="Cerca"
                      >
                        <Search className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="relative">
                      <input
                        type="text"
                        value={columnFilters.note}
                        onChange={(e) => handleColumnFilterChange('note', e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            (e.target as HTMLInputElement).blur();
                            handleApplyFilter({ note: (e.target as HTMLInputElement).value });
                          }
                        }}
                        placeholder="Cerca..."
                        className="w-full text-xs px-2 py-1.5 pr-7 border border-ink-300 rounded-md bg-white text-ink-700 placeholder-ink-400 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyFilter({ note: columnFilters.note })}
                        className="absolute right-1 top-1/2 -translate-y-1/2 p-0.5 rounded text-ink-400 hover:text-ink-600 hover:bg-ink-200 transition-colors"
                        title="Cerca"
                      >
                        <Search className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="relative">
                      <select
                        value={columnFilters.tipo_incarico}
                        onChange={(e) => handleApplyFilter({ tipo_incarico: e.target.value })}
                        className="w-full text-xs px-2 py-1.5 border border-ink-300 rounded-md bg-white text-ink-700 appearance-none pr-6 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
                      >
                        <option value="" className="bg-white">Tutti</option>
                        {tipiIncarico.map((tipo) => (
                          <option key={tipo.id} value={tipo.id} className="bg-white">
                            {tipo.descrizione}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-1.5 top-1/2 transform -translate-y-1/2 w-3 h-3 text-ink-400 pointer-events-none" />
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="relative">
                      <select
                        value={columnFilters.tipo_pratica}
                        onChange={(e) => handleApplyFilter({ tipo_pratica: e.target.value })}
                        className="w-full text-xs px-2 py-1.5 border border-ink-300 rounded-md bg-white text-ink-700 appearance-none pr-6 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
                      >
                        <option value="" className="bg-white">Tutti</option>
                        {tipiPratica.map((tipo) => (
                          <option key={tipo.id} value={tipo.id} className="bg-white">
                            {tipo.descrizione}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-1.5 top-1/2 transform -translate-y-1/2 w-3 h-3 text-ink-400 pointer-events-none" />
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <TriStateFilter
                      value={columnFilters.comune}
                      onChange={(v) => handleApplyFilter({ comune: v })}
                      testId="filtro-comune-select"
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <TriStateFilter
                      value={columnFilters.catasto}
                      onChange={(v) => handleApplyFilter({ catasto: v })}
                      testId="filtro-catasto-select"
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <TriStateFilter
                      value={columnFilters.fine_lavori}
                      onChange={(v) => handleApplyFilter({ fine_lavori: v })}
                      testId="filtro-fine-lavori-select"
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <div className="relative">
                    <select
                      value={presetFilters.omaggio ? 'omaggio' : columnFilters.saldo === 'yes' ? 'saldato' : columnFilters.acconto === 'yes' ? 'acconto' : columnFilters.saldo === 'no' ? 'da_pagare' : 'all'}
                      onChange={(e) => filtraPagamento(e.target.value)}
                      className="w-full min-w-[84px] text-xs px-2 py-1.5 border border-ink-300 rounded-md bg-white text-ink-700 appearance-none pr-6 focus:outline-none focus:ring-2 focus:ring-signal-500/20 focus:border-signal-500"
                      data-testid="filtro-pagamento-select"
                    >
                      <option value="all">Tutti</option>
                      <option value="da_pagare">Da pagare</option>
                      <option value="acconto">Acconto</option>
                      <option value="saldato">Saldo</option>
                      <option value="omaggio">Omaggio</option>
                    </select>
                    <ChevronDown className="absolute right-1.5 top-1/2 transform -translate-y-1/2 w-3 h-3 text-ink-400 pointer-events-none" />
                    </div>
                  </td>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-ink-100">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="px-6 py-8 text-center text-ink-500">
                      <div className="flex items-center justify-center">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-signal-500"></div>
                        <span className="ml-2">Caricamento...</span>
                      </div>
                    </td>
                  </tr>
                ) : pratiche.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="px-6 py-8 text-center text-ink-500">
                      Nessuna pratica trovata
                    </td>
                  </tr>
                ) : (
                  righeFascicoli(pratiche, 'comune_catasto', fascicoliEspansi).map(({ riga: pratica, ruolo, altre }) => (
                    <tr key={pratica.id} className={`table-row cursor-pointer hover:bg-ink-50 ${ruolo === 'sotto' ? 'riga-sottopratica bg-ink-50/70 dark:bg-gray-800/60' : ''}`} onContextMenu={(e) => handleContextMenu(e, pratica)} onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('button, a, input, select, textarea')) openModal(pratica); }} title="Doppio clic per modificare" data-testid={`riga-pratica-${pratica.id}`}>
                      <td className="px-4 py-3">
                        <StatoRapido
                          stati={stati}
                          attuale={pratica.stato_info}
                          colore={getStatoBackgroundColor}
                          classe={getStatoStyle(pratica.stato_info)}
                          onScegli={(id) => cambiaStatoRapido(pratica, id)}
                          testId={`stato-pratica-${pratica.id}`}
                        />
                      </td>
                      <td className="table-cell text-ink-600" title={pratica.committente}>
                        <div className="flex min-w-0 items-center">{ruolo === 'sotto' && <CornerDownRight className="mr-1.5 h-3.5 w-3.5 shrink-0 text-ink-400" data-testid={`sottopratica-${pratica.id}`} />}<span className="truncate">{pratica.committente}</span>
                        <EtichettaFascicolo membri={fascicoli[pratica.fascicolo || '']} espandibile={ruolo === 'capo'} aperto={fascicoliEspansi.has(pratica.fascicolo || '')} onClick={() => ruolo === 'capo' ? espandiFascicolo(pratica.fascicolo!) : setFascicoloAperto({ id: pratica.id, titolo: pratica.proprieta || pratica.committente })} testId={`fascicolo-etichetta-${pratica.id}`} />{ruolo === 'capo' && <span className="sr-only">{altre} pratiche nel fascicolo</span>}</div>
                      </td>
                      <td className="table-cell text-ink-600">
                        {combineProprieta(pratica.proprieta, pratica.proprieta2)}
                      </td>
                      <td className="table-cell text-ink-600" title={pratica.citta || ''}>
                        {pratica.citta || ''}
                      </td>
                      <td className="table-cell text-ink-600" title={pratica.indirizzo || ''}>
                        {pratica.indirizzo || ''}
                      </td>
                      <td className="table-cell text-ink-600 cella-note" title={pratica.note || ''} data-testid={`note-pratica-${pratica.id}`}>
                        {pratica.note || ''}
                      </td>
                      <td className="table-cell text-ink-600" title={pratica.tipo_incarico_info?.descrizione || ''}>
                        {pratica.tipo_incarico_info?.descrizione || ''}
                      </td>
                      <td className="table-cell text-ink-600">
                        {pratica.tipo_incarico_info && !pratica.tipo_incarico_info.comune
                          ? <span className="inline-flex align-middle" title="Non previsto per il catasto" data-testid={`tipo-pratica-non-previsto-${pratica.id}`}><Minus className="h-4 w-4 text-ink-400 dark:text-gray-500" strokeWidth={2} /></span>
                          : pratica.tipo_pratica_info?.descrizione || ''}
                      </td>
                      <td className="table-cell text-center">
                        <button
                          onClick={() => handleToggleField(pratica, 'comune')}
                          disabled={!isFlagAbilitatoInTabella(pratica, 'comune')}
                          className={`transition-colors ${isFlagAbilitatoInTabella(pratica, 'comune')
                              ? 'cursor-pointer'
                              : 'cursor-not-allowed'
                            }`}
                          title={
                            isFlagAbilitatoInTabella(pratica, 'comune')
                              ? 'Clicca per cambiare stato'
                              : 'Non abilitato per questo tipo di incarico'
                          }
                        >
                          {renderToggleButton(pratica.comune, isFlagAbilitatoInTabella(pratica, 'comune'), isPronto(pratica.id, 'comune'))}
                        </button>
                      </td>
                      <td className="table-cell text-center">
                        <button
                          onClick={() => handleToggleField(pratica, 'catasto')}
                          disabled={!isFlagAbilitatoInTabella(pratica, 'catasto')}
                          className={`transition-colors ${isFlagAbilitatoInTabella(pratica, 'catasto')
                              ? 'cursor-pointer'
                              : 'cursor-not-allowed'
                            }`}
                          title={
                            isFlagAbilitatoInTabella(pratica, 'catasto')
                              ? 'Clicca per cambiare stato'
                              : 'Non abilitato per questo tipo di incarico'
                          }
                        >
                          {renderToggleButton(pratica.catasto, isFlagAbilitatoInTabella(pratica, 'catasto'), isPronto(pratica.id, 'catasto'))}
                        </button>
                      </td>
                      <td className="table-cell text-center">
                        <button
                          onClick={() => handleToggleField(pratica, 'fine_lavori')}
                          disabled={!isFlagAbilitatoInTabella(pratica, 'fine_lavori')}
                          className={`transition-colors ${isFlagAbilitatoInTabella(pratica, 'fine_lavori')
                              ? 'cursor-pointer'
                              : 'cursor-not-allowed'
                            }`}
                          title={
                            isFlagAbilitatoInTabella(pratica, 'fine_lavori')
                              ? 'Clicca per cambiare stato'
                              : pratica.tipo_pratica_info?.blocco_fine_lavori
                                ? 'Bloccato dal tipo pratica'
                                : 'Abilitato solo se Comune è attivo'
                          }
                        >
                          {renderToggleButton(pratica.fine_lavori, isFlagAbilitatoInTabella(pratica, 'fine_lavori'), isPronto(pratica.id, 'fine_lavori'))}
                        </button>
                      </td>
                      <td className="table-cell text-center">
                        {eFase('comune_catasto', pratica.id) ? <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-400" title="Fase del fascicolo: i pagamenti sono sulla pratica principale" data-testid={`pagamento-fase-${pratica.id}`}>Sulla principale</span> : eSaltata(pratica.stato) ? renderToggleButton(false, false) : (
                        <PagamentoToggle
                          stato={statoPagamento(pratica.acconto, pratica.saldo)}
                          omaggio={pratica.omaggio}
                          onClick={() => handleCiclaPagamento(pratica)}
                          testId={`pagamento-${pratica.id}`}
                          importi={importiPagamento({ ...pratica, pagamento: undefined })}
                        />
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Controlli Paginazione */}
          {pratiche.length > 0 && (
            <div className="px-6 py-4 border-t border-ink-200 bg-ink-50">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="text-sm text-ink-500">
                  Mostrando {Math.min((currentPage - 1) * recordsPerPage + 1, totalRecords)} - {Math.min(currentPage * recordsPerPage, totalRecords)} di {totalRecords} pratiche
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-ink-500">Record:</span>
                    <select
                      value={recordsPerPage}
                      onChange={(e) => handleRecordsPerPageChange(parseInt(e.target.value))}
                      className="input py-1 px-2 text-sm"
                    >
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value={200}>200</option>
                      <option value={500}>500</option>
                      <option value={1000}>1000</option>
                    </select>
                  </div>

                  {getTotalPages() > 1 && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handlePageChange(1)}
                        disabled={currentPage === 1}
                        className="px-3 py-1 text-sm border border-ink-300 rounded-md hover:bg-ink-100 disabled:opacity-50 disabled:cursor-not-allowed text-ink-600"
                      >
                        ««
                      </button>

                      <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="px-3 py-1 text-sm border border-ink-300 rounded-md hover:bg-ink-100 disabled:opacity-50 disabled:cursor-not-allowed text-ink-600"
                      >
                        ‹
                      </button>

                      {Array.from({ length: Math.min(5, getTotalPages()) }, (_, i) => {
                        let pageNum;
                        if (getTotalPages() <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= getTotalPages() - 2) {
                          pageNum = getTotalPages() - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }

                        return (
                          <button
                            key={pageNum}
                            onClick={() => handlePageChange(pageNum)}
                            className={`px-3 py-1 text-sm border rounded-md ${currentPage === pageNum
                                ? 'bg-signal-500 text-white border-signal-500'
                                : 'border-ink-300 hover:bg-ink-100 text-ink-600'
                              }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}

                      <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === getTotalPages()}
                        className="px-3 py-1 text-sm border border-ink-300 rounded-md hover:bg-ink-100 disabled:opacity-50 disabled:cursor-not-allowed text-ink-600"
                      >
                        ›
                      </button>

                      <button
                        onClick={() => handlePageChange(getTotalPages())}
                        disabled={currentPage === getTotalPages()}
                        className="px-3 py-1 text-sm border border-ink-300 rounded-md hover:bg-ink-100 disabled:opacity-50 disabled:cursor-not-allowed text-ink-600"
                      >
                        »»
                      </button>
                    </div>
                  )}
                </div>

                {getTotalPages() > 1 && (
                  <div className="text-sm text-ink-500">
                    Pagina {currentPage} di {getTotalPages()}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Nuova Pratica */}
        {dialogRubrica}
        {showModal && (
          <div className="modal-overlay">
            <div className="modal w-full max-w-4xl modal-scroll-container">
              <div className="modal-header">
                <h2 className="text-xl font-display font-bold text-ink-700">
                  {editingPratica ? 'Modifica Pratica' : 'Nuova Pratica'}
                </h2>
                <button
                  type="button"
                  onClick={closeModal}
                  className="p-2 rounded-md text-ink-400 hover:text-ink-600 hover:bg-ink-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="modal-body">
                <ContattiPratica
                  className="mb-6"
                  valori={formData}
                  onInputChange={handleInputChange}
                  onPatch={(patch) => setFormData(prev => ({ ...prev, ...patch }))}
                  rubrica={rubricaFlags}
                  onRubricaChange={setRubricaFlags}
                  facoltativo={formSaltata}
                />
                <div className="space-y-6">
                  <SezioneForm titolo="Immobile" icona={MapPin} testId="pratica-sezione-immobile">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-ink-500 uppercase tracking-wider mb-1">
                        Indirizzo {!formSaltata && '*'}
                      </label>
                      <CommittenteSelect
                        campo="indirizzo"
                        obbligatorio={!formSaltata}
                        value={formData.indirizzo}
                        onChange={(v) => setFormData((prev) => ({ ...prev, indirizzo: v }))}
                        onCitta={(c) => setFormData((prev) => ({ ...prev, citta: c }))}
                        testId="pratica-indirizzo-input"
                        placeholder="Indirizzo"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ink-500 uppercase tracking-wider mb-1">
                        Città {!formSaltata && '*'}
                      </label>
                      <CommittenteSelect
                        campo="citta"
                        obbligatorio={!formSaltata}
                        value={formData.citta}
                        onChange={(v) => setFormData((prev) => ({ ...prev, citta: v }))}
                        testId="pratica-citta-input"
                        placeholder="Città"
                      />
                    </div>
                  </div>
                  </SezioneForm>

                  <SezioneForm titolo="Pratica" icona={FileText} testId="pratica-sezione-dati">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-ink-500 uppercase tracking-wider mb-1">
                        Committente {!formSaltata && '*'}
                      </label>
                      <CommittenteSelect
                        value={formData.committente}
                        onChange={(v) => setFormData((prev) => ({ ...prev, committente: v }))}
                        testId="comune-committente-input"
                        obbligatorio={!formSaltata}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ink-500 uppercase tracking-wider mb-1">
                        Stato *
                      </label>
                      <div className="relative">
                        <select
                          name="stato"
                          value={formData.stato}
                          onChange={handleInputChange}
                          required
                          data-testid="pratica-stato-select"
                          className="input w-full pr-8 appearance-none"
                        >
                          <option value="">-- Seleziona stato --</option>
                          {stati.map((stato) => (
                            <option key={stato.id} value={stato.id}>
                              {stato.descrizione}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-ink-400" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ink-500 uppercase tracking-wider mb-1">
                        Tipo Incarico {!formSaltata && '*'}
                      </label>
                      <div className="relative">
                        <select
                          name="tipo_incarico"
                          value={formData.tipo_incarico}
                          onChange={handleTipoIncaricoChange}
                          required={!formSaltata}
                          data-testid="pratica-tipo-incarico-select"
                          className="input w-full pr-8 appearance-none"
                        >
                          <option value="">-- Seleziona tipo incarico --</option>
                          {tipiIncarico.map((tipo) => (
                            <option key={tipo.id} value={tipo.id}>
                              {tipo.descrizione}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-ink-400" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-ink-500 uppercase tracking-wider mb-1">
                        Tipo Pratica {!tipoPraticaDisabilitato && !formSaltata && '*'}
                      </label>
                      <div className="relative">
                        <select
                          name="tipo_pratica"
                          value={tipoPraticaDisabilitato ? '' : formData.tipo_pratica}
                          onChange={handleTipoPraticaChange}
                          required={!tipoPraticaDisabilitato && !formSaltata}
                          disabled={tipoPraticaDisabilitato}
                          data-testid="pratica-tipo-pratica-select"
                          className="input w-full pr-8 appearance-none disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-400"
                        >
                          <option value="">{tipoPraticaDisabilitato ? 'Non previsto per Catasto' : '-- Seleziona tipo pratica --'}</option>
                          {tipiPratica.map((tipo) => (
                            <option key={tipo.id} value={tipo.id}>
                              {tipo.descrizione}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-ink-400" />
                      </div>
                    </div>

                  </div>
                  </SezioneForm>

                  <SezioneForm titolo="Avanzamento e pagamenti" icona={ListChecks} testId="pratica-sezione-avanzamento">
                    {formSaltata && <p className="text-xs font-medium text-ink-600 dark:text-gray-300" data-testid="pratica-saltata-avviso">Pratica saltata: nessuna spunta e nessun campo obbligatorio</p>}
                    <fieldset disabled={formSaltata} className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${formSaltata ? 'pointer-events-none opacity-40' : ''}`} data-testid="pratica-spunte">
                      <div className="grid grid-cols-3 gap-3">
                        <label className={`flex items-center gap-3 px-4 py-3 rounded-md transition-all duration-150 border-2 ${!isFlagAbilitato('comune')
                            ? 'opacity-30 cursor-not-allowed bg-ink-100 border-ink-300 text-ink-400 border-dashed'
                            : formData.comune
                              ? 'bg-signal-50 border-signal-500 text-signal-700 cursor-pointer'
                              : 'bg-ink-50 border-ink-200 text-ink-600 hover:bg-ink-100 cursor-pointer'
                          }`}>
                          <input
                            type="checkbox"
                            name="comune"
                            checked={formData.comune}
                            onChange={handleComuneChange}
                            disabled={!isFlagAbilitato('comune')}
                            className="sr-only"
                          />
                          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-150 ${formData.comune
                              ? 'border-signal-500 bg-signal-500'
                              : 'border-ink-300 bg-transparent'
                            }`}>
                            {formData.comune && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                          <span className="text-sm font-medium">Comune</span>
                        </label>

                        <label className={`flex items-center gap-3 px-4 py-3 rounded-md transition-all duration-150 border-2 ${!isFlagAbilitato('catasto')
                            ? 'opacity-30 cursor-not-allowed bg-ink-100 border-ink-300 text-ink-400 border-dashed'
                            : formData.catasto
                              ? 'bg-info-50 border-info-500 text-info-700 cursor-pointer'
                              : 'bg-ink-50 border-ink-200 text-ink-600 hover:bg-ink-100 cursor-pointer'
                          }`}>
                          <input
                            type="checkbox"
                            name="catasto"
                            checked={formData.catasto}
                            onChange={handleInputChange}
                            disabled={!isFlagAbilitato('catasto')}
                            className="sr-only"
                          />
                          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-150 ${formData.catasto
                              ? 'border-info-500 bg-info-500'
                              : 'border-ink-300 bg-transparent'
                            }`}>
                            {formData.catasto && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                          <span className="text-sm font-medium">Catasto</span>
                        </label>

                        <label className={`flex items-center gap-3 px-4 py-3 rounded-md transition-all duration-150 border-2 ${!isFlagAbilitato('fine_lavori')
                            ? 'opacity-30 cursor-not-allowed bg-ink-100 border-ink-300 text-ink-400 border-dashed'
                            : formData.fine_lavori
                              ? 'bg-topo-50 border-topo-500 text-topo-700 cursor-pointer'
                              : 'bg-ink-50 border-ink-200 text-ink-600 hover:bg-ink-100 cursor-pointer'
                          }`}>
                          <input
                            type="checkbox"
                            name="fine_lavori"
                            checked={formData.fine_lavori}
                            onChange={handleInputChange}
                            disabled={!isFlagAbilitato('fine_lavori')}
                            className="sr-only"
                          />
                          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-150 ${formData.fine_lavori
                              ? 'border-topo-500 bg-topo-500'
                              : 'border-ink-300 bg-transparent'
                            }`}>
                            {formData.fine_lavori && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                          <span className="text-sm font-medium">Fine Lavori</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <label className={`flex items-center gap-3 px-4 py-3 rounded-md transition-all duration-150 border-2 ${formData.acconto
                            ? 'bg-info-50 border-info-500 text-info-700 cursor-pointer'
                            : (formData.saldo || formData.omaggio)
                            ? 'bg-ink-50 border-ink-200 text-ink-400 cursor-not-allowed opacity-50'
                            : 'bg-ink-50 border-ink-200 text-ink-600 hover:bg-ink-100 cursor-pointer'
                          }`}>
                          <input
                            type="checkbox"
                            name="acconto"
                            checked={formData.acconto}
                            onChange={handleInputChange}
                            disabled={formData.saldo || formData.omaggio}
                            className="sr-only"
                          />
                          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-150 ${formData.acconto
                              ? 'border-info-500 bg-info-500'
                              : 'border-ink-300 bg-transparent'
                            }`}>
                            {formData.acconto && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                          <span className="text-sm font-medium">Acconto</span>
                        </label>

                        <label className={`flex items-center gap-3 px-4 py-3 rounded-md transition-all duration-150 border-2 ${formData.saldo
                            ? 'bg-topo-50 border-topo-500 text-topo-700 cursor-pointer'
                            : formData.omaggio
                            ? 'bg-ink-50 border-ink-200 text-ink-400 cursor-not-allowed opacity-50'
                            : 'bg-ink-50 border-ink-200 text-ink-600 hover:bg-ink-100 cursor-pointer'
                          }`}>
                          <input
                            type="checkbox"
                            name="saldo"
                            checked={formData.saldo}
                            onChange={handleSaldoChange}
                            disabled={formData.omaggio}
                            className="sr-only"
                          />
                          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-150 ${formData.saldo
                              ? 'border-topo-500 bg-topo-500'
                              : 'border-ink-300 bg-transparent'
                            }`}>
                            {formData.saldo && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                          <span className="text-sm font-medium">Saldo</span>
                        </label>

                        <label className={`flex items-center gap-3 px-4 py-3 rounded-md transition-all duration-150 border-2 ${formData.omaggio
                            ? 'bg-warning-50 border-warning-500 text-warning-700 cursor-pointer'
                            : 'bg-ink-50 border-ink-200 text-ink-600 hover:bg-ink-100 cursor-pointer'
                          }`}>
                          <input
                            type="checkbox"
                            name="omaggio"
                            checked={formData.omaggio}
                            onChange={handleOmaggioChange}
                            className="sr-only"
                          />
                          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-150 ${formData.omaggio
                              ? 'border-warning-500 bg-warning-500'
                              : 'border-ink-300 bg-transparent'
                            }`}>
                            {formData.omaggio && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                          <span className="text-sm font-medium">Omaggio</span>
                        </label>
                      </div>
                    </fieldset>
                    {!formData.omaggio && !formSaltata && <CompensoPratica value={compenso} onChange={setCompenso} acconto={formData.acconto} saldato={formData.saldo} conRate anno={editingPratica ? new Date(editingPratica.created_at).getFullYear() : undefined} />}
                  </SezioneForm>

                  {editingPratica && fascicoliAttivi() && (
                    <SezioneForm titolo="Fascicolo" icona={FolderOpen} testId="pratica-sezione-fascicolo">
                      <FascicoloPannello tabella="comune_catasto" id={editingPratica.id} onCambio={() => window.dispatchEvent(new Event('fascicoli-aggiornati'))} />
                    </SezioneForm>
                  )}

                  {!editingPratica && fascicoliAttivi() && (
                    <SezioneForm titolo="Fasi del fascicolo" icona={FolderOpen} testId="pratica-sezione-fasi">
                      <FasiNuovaPratica fasi={fasiNuove} onChange={setFasiNuove} />
                    </SezioneForm>
                  )}

                  <SezioneForm titolo="Note" icona={StickyNote} testId="pratica-sezione-note">
                    <textarea
                      name="note"
                      value={formData.note}
                      onChange={handleInputChange}
                      placeholder="Note aggiuntive"
                      rows={3}
                      className="input w-full resize-none"
                    />
                  </SezioneForm>
                </div>
                
                <div className="flex items-center justify-between mt-6 pt-4 border-t border-ink-200">
                  <div className="text-sm text-ink-500">
                    <p>* Campo obbligatorio</p>
                    <p className="mt-1">
                      <kbd className="px-2 py-1 text-xs font-semibold text-ink-600 bg-ink-100 border border-ink-200 rounded-md">
                        {navigator.platform.includes('Mac') ? 'Cmd' : 'Ctrl'}
                      </kbd>
                      {' + '}
                      <kbd className="px-2 py-1 text-xs font-semibold text-ink-600 bg-ink-100 border border-ink-200 rounded-md">
                        Invio
                      </kbd>
                      {' per salvare'}
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={closeModal}
                      disabled={submitting}
                      className="btn btn-ghost"
                    >
                      Annulla
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn btn-primary"
                    >
                      {submitting ? (
                        <div className="flex items-center gap-2">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          {editingPratica ? 'Modifica...' : 'Salvataggio...'}
                        </div>
                      ) : (
                        editingPratica ? 'Modifica' : 'Salva'
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Menu Contestuale */}
      {fascicoloAperto && <FascicoloModale tabella="comune_catasto" id={fascicoloAperto.id} titolo={fascicoloAperto.titolo} onClose={() => setFascicoloAperto(null)} />}
      {contextMenu.pratica && (
        <ContextMenu x={contextMenu.x} y={contextMenu.y}>
          <button
            onClick={() => handleContextMenuAction('contact', contextMenu.pratica!)}
            className="context-menu-item"
          >
            <User className="w-4 h-4 text-info-500" />
            Contatto
          </button>
          {fascicoliAttivi() && <button
            onClick={() => { const p = contextMenu.pratica!; setContextMenu({ x: 0, y: 0, pratica: null }); setFascicoloAperto({ id: p.id, titolo: p.proprieta || p.committente }); }}
            className="context-menu-item"
            data-testid="menu-fascicolo"
          >
            <FolderOpen className="w-4 h-4 text-ink-500" />
            Collega a fascicolo
          </button>}
          {fascicoliAttivi() && contextMenu.pratica?.fascicolo && (fascicoli[contextMenu.pratica.fascicolo]?.length || 0) > 1 && !ePrincipale(contextMenu.pratica.fascicolo, 'comune_catasto', contextMenu.pratica.id) && <button
            onClick={() => { const p = contextMenu.pratica!; setContextMenu({ x: 0, y: 0, pratica: null }); impostaPrincipale(p.fascicolo!, 'comune_catasto', p.id).then(() => toast.success('Pratica principale del fascicolo aggiornata'), () => toast.error('Salvataggio non riuscito')); }}
            className="context-menu-item"
            data-testid="menu-fascicolo-principale"
          >
            <Star className="w-4 h-4 text-ink-500" />
            Rendi principale del fascicolo
          </button>}
          <div className="context-menu-separator" />
          <button
            onClick={() => handleContextMenuAction('duplicate', contextMenu.pratica!)}
            className="context-menu-item"
          >
            <Copy className="w-4 h-4 text-topo-500" />
            Duplica
          </button>
          <div className="context-menu-separator" />
          <button
            onClick={() => handleContextMenuAction('delete', contextMenu.pratica!)}
            className="context-menu-item context-menu-danger"
          >
            <Trash2 className="w-4 h-4" />
            Elimina
          </button>
        </ContextMenu>
      )}

      {/* Modal Cambia Stato da Menu Contestuale */}
      {showContextMenuActionModal === 'status' && selectedPraticaForContextMenu && (
        <div className="modal-overlay">
          <div className="modal w-full max-w-sm">
            <div className="modal-header">
              <h3 className="text-lg font-display font-semibold text-ink-700">
                Cambia Stato - {selectedPraticaForContextMenu.proprieta || selectedPraticaForContextMenu.committente}{eFase('comune_catasto', selectedPraticaForContextMenu.id) && selectedPraticaForContextMenu.note ? ` · ${selectedPraticaForContextMenu.note}` : ''}
              </h3>
            </div>
            <div className="modal-body">
              <select
                value={newStatusForContextMenu}
                onChange={(e) => setNewStatusForContextMenu(e.target.value)}
                className="input w-full"
                data-testid="cambia-stato-select"
              >
                <option value="">Seleziona stato</option>
                {stati.map((stato) => (
                  <option key={stato.id} value={stato.id}>
                    {stato.descrizione}
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                onClick={() => {
                  setShowContextMenuActionModal(null);
                  setSelectedPraticaForContextMenu(null);
                }}
                className="btn btn-ghost"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleChangeStatusFromContextMenu}
                disabled={!newStatusForContextMenu}
                className="btn btn-primary"
                data-testid="cambia-stato-conferma"
              >
                Conferma
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Contatto da Menu Contestuale */}
      {showContextMenuActionModal === 'contatto' && selectedPraticaForContextMenu && (
        <ContattiPraticaModal pratica={selectedPraticaForContextMenu} onClose={() => { setShowContextMenuActionModal(null); setSelectedPraticaForContextMenu(null); }} />
      )}
    </div>
  );
};
