import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { AvvisoScadenzeSpese } from '../components/AvvisoScadenzeSpese';
import { caricaDashboard, type DashboardData } from '../utils/dashboardData';
import { Kpi, Riquadro, GraficoMesi, ElencoPratiche, RigaFiscale, euro } from '../components/dashboard/Widgets';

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
            <Kpi label="Pratiche da fare" valore={dati.daFare} nota="In tutte le sezioni" to="/comune-catasto" accento="bg-yellow-500" testId="kpi-da-fare" />
            <Kpi label="In istruttoria" valore={dati.inIstruttoria} nota="Comunali/catastali e varie" to="/comune-catasto" accento="bg-red-600" testId="kpi-istruttoria" />
            <Kpi label={`Fatturato ${anno}`} valore={euro(dati.fatturatoAnno)} nota="Da Contabilità" to="/contabilita" accento="bg-signal-500" testId="kpi-fatturato" />
            <Kpi label="Da incassare" valore={dati.daIncassare.length} nota="Completate senza saldo" to="/varie" accento="bg-emerald-500" testId="kpi-da-incassare" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Riquadro titolo={`Fatturato mensile ${anno}`} azione={{ label: 'Contabilità', to: '/contabilita' }} testId="riquadro-fatturato" className="lg:col-span-2">
              <GraficoMesi anno={dati.fatturatoMesi.anno} precedente={dati.fatturatoMesi.precedente} annoCorrente={anno} />
            </Riquadro>
            <Riquadro titolo={`Riepilogo fiscale ${anno}`} azione={{ label: 'Spese', to: '/spese' }} testId="riquadro-fiscale">
              <div className="divide-y divide-ink-100 dark:divide-gray-700">
                <RigaFiscale label="Fatturato" valore={dati.fatturatoAnno} testId="fiscale-fatturato" />
                <RigaFiscale label="Tasse maturate" valore={dati.fiscale.tasse} testId="fiscale-tasse" />
                <RigaFiscale label="Contributo integrativo" valore={dati.fiscale.cassa} testId="fiscale-cassa" />
                <RigaFiscale label="Costi fissi" valore={dati.fiscale.costiFissi} testId="fiscale-costi-fissi" />
                <RigaFiscale label="Guadagno netto stimato" valore={dati.fiscale.nettoStimato} forte testId="fiscale-netto" />
              </div>
            </Riquadro>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Riquadro titolo={`Da incassare (${dati.daIncassare.length})`} testId="riquadro-da-incassare">
              <div className="max-h-96 overflow-y-auto">
                <ElencoPratiche pratiche={dati.daIncassare} vuoto="Nessuna pratica completata da incassare." testId="da-incassare" mostraPagamento />
              </div>
            </Riquadro>
            <Riquadro titolo="Ultime pratiche aggiunte" testId="riquadro-ultime">
              <ElencoPratiche pratiche={dati.ultime} vuoto="Nessuna pratica." testId="ultime" />
            </Riquadro>
            <Riquadro titolo={`APE da registrare (${dati.apeDaRegistrare.length})`} azione={{ label: 'APE', to: '/ape' }} testId="riquadro-ape">
              <div className="max-h-96 overflow-y-auto">
                <ElencoPratiche pratiche={dati.apeDaRegistrare} vuoto="Tutte le APE sono registrate." testId="ape-da-registrare" />
              </div>
            </Riquadro>
          </div>
        </>
      )}
    </div>
  );
};
