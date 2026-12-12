import { supabase } from './supabase';

export interface Ruolo { studio_id: string | null; collaboratore: boolean; attivo: boolean }

// Sezioni riservate al titolare: i collaboratori non le vedono nel menu e non possono aprirle
export const SOLO_TITOLARE = ['/parametri', '/sicurezza', '/cestino', '/spese', '/collaboratori'];

// Se la funzione non esiste ancora nel database, l'utente è il titolare
export const leggiRuolo = async (): Promise<Ruolo> => {
  const { data, error } = await supabase.rpc('mio_ruolo');
  if (error || !data) return { studio_id: null, collaboratore: false, attivo: true };
  return data as Ruolo;
};

// Sessione nel gestionale: si apre all'avvio e manda un segnale ogni minuto
export const avviaSessione = async () => {
  const { data, error } = await supabase.rpc('apri_sessione', { p_dispositivo: navigator.userAgent.slice(0, 200) });
  if (error || !data) return () => undefined;
  const id = data as number;
  const segnale = (fine = false) => supabase.rpc('segnale_sessione', { p_id: id, p_fine: fine });
  const timer = window.setInterval(() => { if (document.visibilityState === 'visible') segnale(); }, 60000);
  const chiudi = () => { segnale(true); };
  window.addEventListener('pagehide', chiudi);
  return () => { window.clearInterval(timer); window.removeEventListener('pagehide', chiudi); chiudi(); };
};
