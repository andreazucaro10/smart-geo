import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { AvvisoScadenzeSpese } from '../components/AvvisoScadenzeSpese';
import { caricaDashboard, type DashboardData, type Conteggi } from '../utils/dashboardData';
import { Kpi, Riquadro, GraficoMesi, euro } from '../components/dashboard/Widgets';

const perSezione = (c: Conteggi) => [
  { label: 'Comunali e catastali', valore: c.comune },
  { label: 'Pratiche varie', valore: c.varie },
  { label: 'APE', valore: c.ape },
];

export const Dashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [dati, setDati] = useState<DashboardData | null>(null);
  const anno = new Date().getFullYear();

  useEffect(() => {
    if (user?.id) {
      caricaDashboard(user.id).then(setDati).catch((e) => console.error('Errore dashboard:', e));
    }
  }, [user?.id]);

  return (
    <div className="space-y-6" data-testid="dashboard">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-700">Bentornato, {user?.name || user?.username || 'Utente'}</h1>
        <p className="mt-1 capitalize text-ink-500">
          {new Date().toLocaleDateString('it-IT', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      <AvvisoScadenzeSpese userId={user?.id} />

      {!dati ? (
        <div className="flex items-center gap-2 py-12 text-sm text-ink-500" data-testid="dashboard-caricamento">
          <div className="h-5 w-5 animate-spin rounded-full border-b-2 border-signal-600" /> Caricamento dati...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Pratiche da fare" valore={dati.daFare.totale} dettaglio={perSezione(dati.daFare)} to="/comune-catasto" accento="bg-yellow-500" testId="kpi-da-fare" />
            <Kpi label="In istruttoria" valore={dati.inIstruttoria.totale} dettaglio={perSezione(dati.inIstruttoria)} to="/comune-catasto" accento="bg-red-600" testId="kpi-istruttoria" />
            <Kpi label="Da incassare" valore={dati.daIncassare.totale} dettaglio={perSezione(dati.daIncassare)} to="/varie" accento="bg-emerald-500" testId="kpi-da-incassare" />
            <Kpi
              label={`Fatturato ${anno}`}
              valore={euro(dati.fatturatoAnno)}
              dettaglio={[{ label: 'Onorario effettivo', valore: euro(dati.onorarioAnno, 2) }, { label: 'Fatturato totale', valore: euro(dati.fatturatoAnno, 2) }]}
              to="/contabilita"
              accento="bg-signal-500"
              testId="kpi-fatturato"
            />
          </div>

          <Riquadro titolo={`Fatturato mensile ${anno}`} azione={{ label: 'Contabilità', to: '/contabilita' }} testId="riquadro-fatturato">
            <GraficoMesi anno={dati.fatturatoMesi.anno} precedente={dati.fatturatoMesi.precedente} annoCorrente={anno} />
          </Riquadro>
        </>
      )}
    </div>
  );
};
