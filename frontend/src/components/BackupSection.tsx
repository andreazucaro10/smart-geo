import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, ShieldCheck, History } from 'lucide-react';
import { registraEvento } from '../services/sicurezza';
import { creaCopia, elencoCopie, salvaCopia, scaricaCopiaSalvata, scaricaFile, type CopiaSalvata } from '../utils/backup';

const SQL = `create table if not exists backup_copie (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  creato_il timestamptz not null default now(),
  record int,
  dati jsonb not null
);
alter table backup_copie enable row level security;
create policy "backup_propri" on backup_copie for all using (user_id = auth.uid()) with check (user_id = auth.uid());`;

export const BackupSection: React.FC = () => {
  const [stato, setStato] = useState('');
  const [copie, setCopie] = useState<CopiaSalvata[] | null | undefined>(undefined);
  const aggiorna = () => { elencoCopie().then(setCopie); };
  useEffect(() => { aggiorna(); }, []);

  const scarica = async () => {
    const { dati, record, errori } = await creaCopia((t) => setStato(`Sto leggendo: ${t}…`));
    scaricaFile(dati, `copia-gestionale-${new Date().toISOString().split('T')[0]}.json`);
    registraEvento('download_dati');
    setStato(`Copia scaricata: ${record} record${errori.length ? ` · non lette: ${errori.join(', ')}` : ''}`);
    if (errori.length) toast.error(`Alcune tabelle non sono state lette: ${errori.join(', ')}`);
    else toast.success('Copia di tutti i dati scaricata');
  };
  const copiaOra = async () => {
    setStato('Sto salvando una copia…');
    try { await salvaCopia(); toast.success('Copia salvata'); setStato(''); aggiorna(); }
    catch { toast.error('Copia non riuscita'); setStato(''); }
  };
  const scaricaSalvata = async (c: CopiaSalvata) => {
    try { await scaricaCopiaSalvata(c); registraEvento('download_dati'); } catch { toast.error('Download non riuscito'); }
  };

  return (
    <div className="card space-y-5 p-6" data-testid="backup-section">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 text-emerald-600" />
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Copia di sicurezza dei dati</h2>
            <p className="text-sm text-ink-500">Scarica in un unico file completo tutti i dati del gestionale: pratiche, rubrica, fatture, spese, preventivi, agenda, parametri e impostazioni. Conservalo su una chiavetta o sul NAS.</p>
            {stato && <p className="mt-1 text-xs text-ink-600" data-testid="backup-stato">{stato}</p>}
          </div>
        </div>
        <button type="button" onClick={scarica} className="btn-primary inline-flex items-center gap-2" data-testid="backup-scarica">
          <Download className="h-4 w-4" /> Scarica tutti i dati
        </button>
      </div>

      <div className="border-t border-ink-100 pt-5 dark:border-gray-700" data-testid="backup-automatici">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-ink-500" />
            <div>
              <h3 className="font-semibold text-ink-900 dark:text-white">Copie automatiche</h3>
              <p className="text-xs text-ink-500">Ogni giorno, al primo accesso, il gestionale salva da solo una copia completa. Restano le ultime 7.</p>
            </div>
          </div>
          {copie && <button type="button" onClick={copiaOra} className="btn btn-secondary text-xs" data-testid="backup-copia-ora">Fai una copia adesso</button>}
        </div>
        {copie === null ? (
          <div className="space-y-2" data-testid="backup-da-attivare">
            <p className="text-sm text-ink-600">Le copie automatiche vanno attivate una volta nel database: su Supabase apri SQL Editor, incolla queste righe e premi Run.</p>
            <pre className="overflow-x-auto rounded-lg bg-ink-900 p-4 text-xs text-white">{SQL}</pre>
          </div>
        ) : !copie?.length ? <p className="text-sm text-ink-500">{copie ? 'Ancora nessuna copia salvata.' : 'Caricamento…'}</p> : (
          <ul className="divide-y divide-ink-100 rounded-lg border border-ink-100 dark:divide-gray-700 dark:border-gray-700">
            {copie.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm" data-testid={`backup-copia-${c.id}`}>
                <span className="flex-1 text-ink-900 dark:text-white">{new Date(c.creato_il).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                <span className="text-xs tabular-nums text-ink-500">{c.record} record</span>
                <button type="button" onClick={() => scaricaSalvata(c)} className="rounded p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900" title="Scarica questa copia" data-testid={`backup-scarica-${c.id}`}><Download className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
