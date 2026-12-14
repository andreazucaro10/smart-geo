import toast from 'react-hot-toast';

// Nuova pratica con cliente senza telefono o email: chiede se completare prima di salvare (true = fermati)
export const fermaPerContattiMancanti = (nome?: string | null, telefono?: string | null, mail?: string | null) => {
  if (!nome?.trim()) return false;
  const mancano = [!telefono?.trim() && 'il numero di telefono', !mail?.trim() && "l'indirizzo e-mail"].filter(Boolean);
  if (!mancano.length) return false;
  const completa = window.confirm(`Il cliente ${nome.trim()} non ha ${mancano.join(' e ')}.\n\nVuoi aggiungere questi dati alla rubrica?\n\nOK = li inserisco ora · Annulla = salva senza`);
  if (completa) toast('Inserisci telefono ed e-mail nella scheda, spunta "Aggiungi in rubrica" se serve, poi salva di nuovo', { icon: '☎️' });
  return completa;
};
