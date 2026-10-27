import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { caricaImpostazioni } from '../../services/impostazioni';

export const AppLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    caricaImpostazioni().catch((e) => console.error('Errore impostazioni:', e)).finally(() => setPronto(true));
  }, []);

  if (!pronto) {
    return (
      <div className="flex h-screen items-center justify-center bg-ink-50">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-signal-500" />
      </div>
    );
  }

  return (
    <div className="flex h-screen max-h-screen overflow-hidden bg-ink-50">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-ink-50">
          <div className="w-full mx-auto px-4 py-3">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
