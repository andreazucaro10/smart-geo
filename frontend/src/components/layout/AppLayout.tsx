import { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { creaSolleciti } from '../../utils/solleciti';
import { controllaColonnaPiano } from '../../utils/collegamentoPratica';
import { copiaGiornaliera } from '../../utils/backup';
import { avviaSessione, SOLO_TITOLARE } from '../../services/ruolo';
import { Navigate } from 'react-router-dom';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { caricaImpostazioni, useImpostazioni } from '../../services/impostazioni';
import { TabelleMobili } from './TabelleMobili';
import { fontUsati, generaCss, useTemaAttivo } from '../../utils/temaPersonalizzato';

// Applica colori, dimensione del testo e titolo scelti in Parametri
const StileImpostazioni: React.FC = () => {
  const { aspetto } = useImpostazioni();
  useEffect(() => {
    document.documentElement.style.fontSize = `${aspetto.dimensioneTesto || 100}%`;
    document.title = aspetto.titoloScheda;
  }, [aspetto.dimensioneTesto, aspetto.titoloScheda]);
  return (
    <style>{`html:not(.dark) .btn-primary{background-color:${aspetto.coloreBottoni}!important;border-color:${aspetto.coloreBottoni}!important}
html:not(.dark) .app-sfondo{background-color:${aspetto.coloreSfondo}!important}`}</style>
  );
};

// Aspetto personalizzato da Parametri → Aspetto (bozza in anteprima o valori salvati)
const StileTema: React.FC = () => {
  const tema = useTemaAttivo();
  const font = fontUsati(tema);
  return (
    <>
      {font.map((f) => <link key={f} rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:ital,wght@0,400;0,700;1,400&display=swap`} />)}
      <style data-testid="stile-tema-personalizzato">{generaCss(tema)}</style>
    </>
  );
};

export const AppLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const [pronto, setPronto] = useState(false);
  const userId = useAuthStore((s) => s.user?.id);
  const collaboratore = useAuthStore((s) => !!s.user?.collaboratore);

  useEffect(() => {
    if (userId) {
      creaSolleciti(userId);
      controllaColonnaPiano();
      if (!collaboratore) copiaGiornaliera();
    }
  }, [userId, collaboratore, location.pathname]);

  useEffect(() => {
    if (!userId) return;
    let chiudi: () => void = () => undefined;
    let attivo = true;
    avviaSessione().then((c) => { if (attivo) chiudi = c; else c(); });
    return () => { attivo = false; chiudi(); };
  }, [userId]);

  useEffect(() => {
    caricaImpostazioni().catch((e) => console.error('Errore impostazioni:', e)).finally(() => setPronto(true));
  }, []);

  if (!pronto) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-ink-50">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-signal-500" />
      </div>
    );
  }

  if (collaboratore && SOLO_TITOLARE.some((p) => location.pathname.startsWith(p))) return <Navigate to="/" replace />;

  return (
    <div className="app-sfondo flex h-[100dvh] max-h-[100dvh] overflow-hidden bg-ink-50">
      <StileImpostazioni />
      <StileTema />
      <TabelleMobili />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="app-sfondo flex-1 overflow-y-auto overflow-x-hidden bg-ink-50">
          <div key={location.pathname} className="pagina-entra w-full mx-auto px-4 py-3">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
