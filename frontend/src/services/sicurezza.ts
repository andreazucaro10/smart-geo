import { supabase } from './supabase';

export type TipoEvento = 'accesso' | 'apertura' | 'uscita' | 'uscita_ovunque' | 'download_dati';

export interface EventoSicurezza {
  id: string;
  data: string;
  tipo: TipoEvento | 'tentativo_fallito' | 'non_autorizzato';
  email: string;
  ip: string;
  dispositivo: string;
  nuovo_dispositivo: boolean;
}

const intestazioni = async () => {
  const { data } = await supabase.auth.getSession();
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` };
};

// Il registro vive sul server del gestionale: restituisce false se l'email non è tra quelle autorizzate
export const registraEvento = async (tipo: TipoEvento): Promise<boolean> => {
  try {
    const r = await fetch('/api/sicurezza/evento', { method: 'POST', headers: await intestazioni(), body: JSON.stringify({ tipo }) });
    if (!r.ok) return true;
    return (await r.json()).autorizzato !== false;
  } catch {
    return true;
  }
};

export const registraTentativoFallito = (email: string) =>
  fetch('/api/sicurezza/tentativo-fallito', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }).catch(() => undefined);

export const caricaEventi = async (): Promise<EventoSicurezza[]> => {
  const r = await fetch('/api/sicurezza/eventi', { headers: await intestazioni() });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
