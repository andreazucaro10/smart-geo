import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, CheckCircle2, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { supabase } from '../services/supabase';
import { caricaEventi, registraEvento, type EventoSicurezza } from '../services/sicurezza';

const ETICHETTE: Record<EventoSicurezza['tipo'], { testo: string; classe: string }> = {
  accesso: { testo: 'Accesso', classe: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  apertura: { testo: 'Apertura', classe: 'bg-[#e0f2fe] text-[#075985] ring-[#bae6fd]' },
  uscita: { testo: 'Uscita', classe: 'bg-ink-100 text-ink-600 ring-ink-200' },
  uscita_ovunque: { testo: 'Uscita ovunque', classe: 'bg-ink-100 text-ink-600 ring-ink-200' },
  download_dati: { testo: 'Download dati', classe: 'bg-amber-50 text-amber-800 ring-amber-200' },
  tentativo_fallito: { testo: 'Password errata', classe: 'bg-red-50 text-red-700 ring-red-200' },
  non_autorizzato: { testo: 'Non autorizzato', classe: 'bg-red-100 text-red-800 ring-red-300' },
};
const FILTRI: { id: string; testo: string; tipi?: string[] }[] = [
  { id: 'tutti', testo: 'Tutti' },
  { id: 'accessi', testo: 'Accessi', tipi: ['accesso', 'apertura'] },
  { id: 'sospetti', testo: 'Sospetti', tipi: ['tentativo_fallito', 'non_autorizzato'] },
  { id: 'download', testo: 'Download dati', tipi: ['download_dati'] },
];
const quando = (iso: string) => new Date(iso).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

const Numero: React.FC<{ label: string; valore: number; allarme?: boolean; testId: string }> = ({ label, valore, allarme, testId }) => (
  <div className="card" data-testid={testId}>
    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">{label}</p>
    <p className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${allarme && valore > 0 ? 'text-red-600' : 'text-ink-800'}`}>{valore}</p>
  </div>
);

const StatoRegistrazioni: React.FC = () => {
  const [aperte, setAperte] = useState<boolean | null>(null);
  useEffect(() => {
    fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY } })
      .then((r) => r.json()).then((d) => setAperte(!d.disable_signup)).catch(() => setAperte(null));
  }, []);
  if (aperte === null) return null;
  return aperte ? (
    <div className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" data-testid="sicurezza-registrazioni-aperte">
      <AlertTriangle className="h-5 w-5 shrink-0" />
      <div>
        <p className="font-semibold">La registrazione di nuovi utenti su Supabase è ancora aperta</p>
        <p className="mt-1">Il gestionale fa già uscire chi non usa la tua email, ma per chiuderla del tutto: Supabase → il tuo progetto → Authentication → Sign In / Providers → disattiva «Allow new users to sign up» → Save.</p>
      </div>
    </div>
  ) : (
    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" data-testid="sicurezza-registrazioni-chiuse">
      <CheckCircle2 className="h-4 w-4" /> Registrazione di nuovi utenti chiusa: nessuno può crearsi un account.
    </div>
  );
};

const RigaEvento: React.FC<{ e: EventoSicurezza }> = ({ e }) => (
  <tr className="table-row" data-testid={`sicurezza-evento-${e.id}`}>
    <td className="table-cell whitespace-nowrap font-mono text-xs tabular-nums">{quando(e.data)}</td>
    <td className="table-cell"><span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${ETICHETTE[e.tipo]?.classe}`}>{ETICHETTE[e.tipo]?.testo || e.tipo}</span></td>
    <td className="table-cell text-sm">{e.email}</td>
    <td className="table-cell text-sm">{e.dispositivo}{e.nuovo_dispositivo && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800">nuovo</span>}</td>
    <td className="table-cell whitespace-nowrap font-mono text-xs">{e.ip}</td>
  </tr>
);

export default function Sicurezza() {
  const [eventi, setEventi] = useState<EventoSicurezza[]>([]);
  const [filtro, setFiltro] = useState('tutti');
  const [caricamento, setCaricamento] = useState(true);

  const ricarica = () => {
    setCaricamento(true);
    caricaEventi().then(setEventi).catch(() => toast.error('Registro non disponibile')).finally(() => setCaricamento(false));
  };
  useEffect(() => {
    ricarica();
  }, []);

  const mese = useMemo(() => eventi.filter((e) => Date.now() - new Date(e.data).getTime() < 30 * 864e5), [eventi]);
  const accessi = mese.filter((e) => e.tipo === 'accesso' || e.tipo === 'apertura');
  const visibili = eventi.filter((e) => !FILTRI.find((f) => f.id === filtro)?.tipi || FILTRI.find((f) => f.id === filtro)!.tipi!.includes(e.tipo));

  const esciOvunque = async () => {
    if (!confirm('Vuoi chiudere il gestionale su tutti i dispositivi, compreso questo? Dovrai rifare l\'accesso.')) return;
    await registraEvento('uscita_ovunque');
    sessionStorage.removeItem('az-sessione-registrata');
    await supabase.auth.signOut({ scope: 'global' });
  };

  return (
    <div className="space-y-6" data-testid="pagina-sicurezza">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-800">Sicurezza e accessi</h1>
          <p className="text-sm text-ink-500">Chi entra nel gestionale, quando, da quale dispositivo e indirizzo IP. Gli avvisi sospetti arrivano anche per email.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={ricarica} className="btn btn-outline gap-2" data-testid="sicurezza-aggiorna"><RefreshCw className={`h-4 w-4 ${caricamento ? 'animate-spin' : ''}`} /> Aggiorna</button>
          <button onClick={esciOvunque} className="btn btn-primary gap-2" data-testid="sicurezza-esci-ovunque"><LogOut className="h-4 w-4" /> Esci da tutti i dispositivi</button>
        </div>
      </div>
      <StatoRegistrazioni />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Numero label="Accessi ultimi 30 giorni" valore={accessi.length} testId="sicurezza-num-accessi" />
        <Numero label="Dispositivi diversi" valore={new Set(accessi.map((e) => e.dispositivo)).size} testId="sicurezza-num-dispositivi" />
        <Numero label="Indirizzi IP diversi" valore={new Set(accessi.map((e) => e.ip)).size} testId="sicurezza-num-ip" />
        <Numero label="Eventi sospetti" valore={mese.filter((e) => e.tipo === 'tentativo_fallito' || e.tipo === 'non_autorizzato').length} allarme testId="sicurezza-num-sospetti" />
      </div>
      <div className="card p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-ink-200 p-3">
          <ShieldCheck className="h-4 w-4 text-ink-500" />
          {FILTRI.map((f) => (
            <button key={f.id} onClick={() => setFiltro(f.id)} className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${filtro === f.id ? 'bg-ink-800 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'}`} data-testid={`sicurezza-filtro-${f.id}`}>{f.testo}</button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="table tabella-mobile">
            <thead><tr className="table-header"><th className="table-cell">Data e ora</th><th className="table-cell">Evento</th><th className="table-cell">Email</th><th className="table-cell">Dispositivo</th><th className="table-cell">Indirizzo IP</th></tr></thead>
            <tbody>
              {visibili.map((e) => <RigaEvento key={e.id} e={e} />)}
              {!caricamento && visibili.length === 0 && <tr><td colSpan={5} className="px-6 py-10 text-center text-sm text-ink-500">Nessun evento registrato</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
