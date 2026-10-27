import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, ShieldCheck } from 'lucide-react';
import { supabase } from '../services/supabase';
import * as XLSX from 'xlsx';

const TABELLE = [
  'comune_catasto', 'ape', 'varie', 'rubrica', 'fatture', 'scadenze', 'preventivi', 'prestazioni',
  'planner_tasks', 'planner_categories', 'parametri_azienda', 'parametri_fatturazione', 'tipi_incarico',
  'tipi_incarico_varie', 'tipi_pratica', 'stati_ape', 'stati_generali', 'stati_varie', 'stati_scadenze',
  'committenti_nascosti', 'impostazioni', 'profiles', 'fatture_non_contabilizzate', 'tipologia_contatti', 'tipologie_appartenenza',
];

const leggiTutto = async (tabella: string) => {
  const righe: unknown[] = [];
  for (let da = 0; ; da += 1000) {
    const { data, error } = await supabase.from(tabella).select('*').range(da, da + 999);
    if (error) throw error;
    righe.push(...(data || []));
    if (!data || data.length < 1000) return righe;
  }
};

export const BackupSection: React.FC = () => {
  const [stato, setStato] = useState('');

  const scarica = async () => {
    const copia: Record<string, unknown[]> = {};
    const errori: string[] = [];
    for (const t of TABELLE) {
      setStato(`Sto leggendo: ${t}…`);
      try { copia[t] = await leggiTutto(t); } catch { errori.push(t); }
    }
    const oggi = new Date().toISOString().split('T')[0];
    const file = new Blob([JSON.stringify({ creato_il: new Date().toISOString(), tabelle: copia }, null, 2)], { type: 'application/json' });
    const scaricaFile = (blob: Blob, nome: string) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    scaricaFile(file, `copia-gestionale-${oggi}.json`);
    const wb = XLSX.utils.book_new();
    Object.entries(copia).forEach(([t, righe]) => {
      const celle = (righe as Record<string, unknown>[]).map((r) =>
        Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v !== null && typeof v === 'object' ? JSON.stringify(v) : v]))
      );
      XLSX.utils.book_append_sheet(wb, celle.length ? XLSX.utils.json_to_sheet(celle) : XLSX.utils.aoa_to_sheet([['(nessun dato)']]), t.slice(0, 31));
    });
    scaricaFile(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `copia-gestionale-${oggi}.xlsx`);
    const totale = Object.values(copia).reduce((s, r) => s + r.length, 0);
    setStato(`Copia scaricata: ${totale} record${errori.length ? ` · non lette: ${errori.join(', ')}` : ''}`);
    if (errori.length) toast.error(`Alcune tabelle non sono state lette: ${errori.join(', ')}`);
    else toast.success('Copia di tutti i dati scaricata');
  };

  return (
    <div className="card p-6" data-testid="backup-section">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 text-emerald-600" />
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Copia di sicurezza dei dati</h2>
            <p className="text-sm text-ink-500">Scarica in due file (Excel e .json) tutti i dati del gestionale: pratiche, rubrica, fatture, spese, preventivi, agenda e parametri. Ogni lunedì alle 9:00 la copia arriva anche via mail.</p>
            {stato && <p className="mt-1 text-xs text-ink-600" data-testid="backup-stato">{stato}</p>}
          </div>
        </div>
        <button type="button" onClick={scarica} className="btn-primary inline-flex items-center gap-2" data-testid="backup-scarica">
          <Download className="h-4 w-4" /> Scarica tutti i dati
        </button>
      </div>
    </div>
  );
};
