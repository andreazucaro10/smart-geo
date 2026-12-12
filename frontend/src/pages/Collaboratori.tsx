import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { UserPlus, Users, Clock, Activity } from 'lucide-react';
import { supabase } from '../services/supabase';
import { SQL_COLLABORATORI } from '../utils/sqlCollaboratori';
import { SEZIONI_CESTINO } from '../utils/cestino';

interface Membro { user_id: string; email: string; nome: string | null; attivo: boolean; creato_il: string }
interface Sessione { id: number; email: string; dispositivo: string; inizio: string; ultimo_segnale: string; fine: string | null }
interface Voce { id: number; email: string; azione: string; tabella: string; record_id: string; descrizione: string; creato_il: string }

const dataOra = (d: string) => new Date(d).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const durata = (s: Sessione) => { const m = Math.max(1, Math.round((new Date(s.fine || s.ultimo_segnale).getTime() - new Date(s.inizio).getTime()) / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const inCorso = (s: Sessione) => !s.fine && Date.now() - new Date(s.ultimo_segnale).getTime() < 3 * 60000;
const dispositivo = (ua: string) => `${/Mobi|Android|iPhone/.test(ua) ? 'Telefono' : 'Computer'} · ${/Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser'}`;
const AZIONI: Record<string, string> = { insert: 'Ha creato', update: 'Ha modificato', delete: 'Ha eliminato' };

const AggiungiCollaboratore: React.FC<{ onFatto: () => void }> = ({ onFatto }) => {
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const collega = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data, error } = await supabase.rpc('aggiungi_collaboratore', { p_email: email, p_nome: nome });
    if (error) return toast.error('Collegamento non riuscito');
    if (data === 'non_trovato') return toast.error('Nessun account con questa email: crealo prima su Supabase (passo 1)');
    if (data === 'sei_tu') return toast.error('Questa \u00e8 la tua email');
    toast.success(`${nome || email} ora pu\u00f2 accedere al gestionale`);
    setEmail(''); setNome(''); onFatto();
  };
  return (
    <form onSubmit={collega} className="card space-y-4 p-6" data-testid="collaboratori-aggiungi">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-ink-900 dark:text-white"><UserPlus className="h-5 w-5" /> Aggiungi un collaboratore</h2>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-600">
        <li>Su Supabase apri <b>Authentication &rarr; Users &rarr; Add user &rarr; Create new user</b>: scrivi email e password provvisoria e lascia spuntato <b>Auto Confirm User</b>.</li>
        <li>Qui sotto scrivi la stessa email e il nome, poi premi Collega. Comunica tu email e password al collaboratore.</li>
      </ol>
      <div className="flex flex-wrap gap-3">
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome e cognome" className="input min-w-[12rem] flex-1" data-testid="collaboratore-nome" />
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="input min-w-[14rem] flex-1" data-testid="collaboratore-email" />
        <button type="submit" className="btn btn-primary" data-testid="collaboratore-collega">Collega</button>
      </div>
    </form>
  );
};

export const Collaboratori: React.FC = () => {
  const [membri, setMembri] = useState<Membro[] | null | undefined>(undefined);
  const [sessioni, setSessioni] = useState<Sessione[]>([]);
  const [log, setLog] = useState<Voce[]>([]);
  const [persona, setPersona] = useState('collaboratori');
  const carica = async () => {
    const m = await supabase.from('membri').select('*').order('creato_il');
    if (m.error) return setMembri(null);
    setMembri(m.data);
    const [s, l] = await Promise.all([
      supabase.from('sessioni').select('*').order('inizio', { ascending: false }).limit(100),
      supabase.from('attivita_log').select('*').order('creato_il', { ascending: false }).limit(300),
    ]);
    setSessioni(s.data || []); setLog(l.data || []);
  };
  useEffect(() => { carica(); }, []);

  const cambia = async (m: Membro, attivo: boolean) => {
    const { error } = await supabase.from('membri').update({ attivo }).eq('user_id', m.user_id);
    if (error) toast.error('Modifica non riuscita'); else { toast.success(attivo ? 'Accesso riattivato' : 'Accesso sospeso'); carica(); }
  };
  const rimuovi = async (m: Membro) => {
    if (!confirm(`Togliere ${m.nome || m.email} dai collaboratori? Non potr\u00e0 pi\u00f9 vedere i dati dello studio.`)) return;
    const { error } = await supabase.from('membri').delete().eq('user_id', m.user_id);
    if (error) toast.error('Rimozione non riuscita'); else carica();
  };

  if (membri === null) return (
    <div className="card space-y-3 p-6" data-testid="collaboratori-da-attivare">
      <h1 className="text-2xl font-bold text-ink-900 dark:text-white">Collaboratori</h1>
      <p className="text-sm text-ink-600">Gli account dei collaboratori vanno attivati una volta nel database: su Supabase apri SQL Editor, incolla queste righe e premi Run.</p>
      <button type="button" onClick={() => navigator.clipboard.writeText(SQL_COLLABORATORI).then(() => toast.success('Testo copiato: ora incollalo in SQL Editor'))} className="btn btn-primary" data-testid="collaboratori-copia-sql">Copia il testo</button>
      <pre className="max-h-96 overflow-auto rounded-lg bg-ink-900 p-4 text-xs text-white">{SQL_COLLABORATORI}</pre>
    </div>
  );

  const emails = new Set((membri || []).map((m) => m.email));
  const filtra = <T extends { email: string }>(r: T[]) => r.filter((x) => persona === 'tutti' || (persona === 'collaboratori' ? emails.has(x.email) : x.email === persona));
  const nomeDi = (email: string) => membri?.find((m) => m.email === email)?.nome || email;
  return (
    <div className="space-y-6" data-testid="collaboratori">
      <div>
        <h1 className="text-2xl font-bold text-ink-900 dark:text-white">Collaboratori</h1>
        <p className="mt-1 text-sm text-ink-500">Account dei collaboratori, sessioni e registro delle attivit&agrave;. Questa pagina la vedi solo tu: i collaboratori non hanno accesso a Parametri, Sicurezza, Spese, Cestino e Collaboratori.</p>
      </div>
      <AggiungiCollaboratore onFatto={carica} />

      <div className="card overflow-hidden" data-testid="collaboratori-elenco">
        <h2 className="flex items-center gap-2 border-b border-ink-100 px-6 py-4 font-semibold text-ink-900 dark:border-gray-700 dark:text-white"><Users className="h-5 w-5" /> Collaboratori ({membri?.length || 0})</h2>
        {!membri?.length ? <p className="p-6 text-sm text-ink-500">Nessun collaboratore ancora.</p> : membri.map((m) => (
          <div key={m.user_id} className="flex flex-wrap items-center gap-3 border-b border-ink-100 px-6 py-3 last:border-0 dark:border-gray-700" data-testid={`collaboratore-${m.email}`}>
            <span className="min-w-0 flex-1"><span className="font-medium text-ink-900 dark:text-white">{m.nome || m.email}</span> <span className="text-sm text-ink-500">{m.email}</span></span>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${m.attivo ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>{m.attivo ? 'Attivo' : 'Sospeso'}</span>
            <button type="button" onClick={() => cambia(m, !m.attivo)} className="btn btn-secondary text-xs" data-testid={`collaboratore-sospendi-${m.email}`}>{m.attivo ? 'Sospendi accesso' : 'Riattiva'}</button>
            <button type="button" onClick={() => rimuovi(m)} className="text-xs text-red-600 hover:underline" data-testid={`collaboratore-rimuovi-${m.email}`}>Rimuovi</button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-500">Mostra:</span>
        <select value={persona} onChange={(e) => setPersona(e.target.value)} className="input w-auto" data-testid="collaboratori-filtro-persona">
          <option value="collaboratori">Tutti i collaboratori</option>
          <option value="tutti">Tutti, anche io</option>
          {membri?.map((m) => <option key={m.email} value={m.email}>{m.nome || m.email}</option>)}
        </select>
      </div>

      <div className="card overflow-hidden" data-testid="collaboratori-sessioni">
        <h2 className="flex items-center gap-2 border-b border-ink-100 px-6 py-4 font-semibold text-ink-900 dark:border-gray-700 dark:text-white"><Clock className="h-5 w-5" /> Sessioni</h2>
        {!filtra(sessioni).length ? <p className="p-6 text-sm text-ink-500">Nessuna sessione registrata.</p> : (
          <table className="w-full text-sm"><tbody>
            {filtra(sessioni).map((s) => (
              <tr key={s.id} className="border-b border-ink-100 last:border-0 dark:border-gray-700" data-testid={`sessione-${s.id}`}>
                <td className="px-6 py-2.5 font-medium text-ink-900 dark:text-white">{nomeDi(s.email)}</td>
                <td className="px-3 py-2.5 tabular-nums text-ink-600">{dataOra(s.inizio)}</td>
                <td className="px-3 py-2.5 tabular-nums text-ink-900 dark:text-white">{inCorso(s) ? <span className="font-semibold text-emerald-600">In corso · {durata(s)}</span> : durata(s)}</td>
                <td className="px-3 py-2.5 text-ink-500">{dispositivo(s.dispositivo || '')}</td>
              </tr>
            ))}
          </tbody></table>
        )}
      </div>

      <div className="card overflow-hidden" data-testid="collaboratori-attivita">
        <h2 className="flex items-center gap-2 border-b border-ink-100 px-6 py-4 font-semibold text-ink-900 dark:border-gray-700 dark:text-white"><Activity className="h-5 w-5" /> Registro attivit&agrave;</h2>
        {!filtra(log).length ? <p className="p-6 text-sm text-ink-500">Nessuna attivit&agrave; registrata.</p> : (
          <ul className="divide-y divide-ink-100 dark:divide-gray-700">
            {filtra(log).map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 px-6 py-2.5 text-sm" data-testid={`attivita-${v.id}`}>
                <span className="w-36 shrink-0 tabular-nums text-xs text-ink-500">{dataOra(v.creato_il)}</span>
                <span className="font-medium text-ink-900 dark:text-white">{nomeDi(v.email)}</span>
                <span className={v.azione === 'delete' ? 'text-red-600' : 'text-ink-600'}>{AZIONI[v.azione] || v.azione}</span>
                <span className="text-ink-500">{SEZIONI_CESTINO[v.tabella]?.nome || v.tabella}</span>
                <span className="min-w-0 flex-1 truncate text-ink-900 dark:text-white">{v.descrizione}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
