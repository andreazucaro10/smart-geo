import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../services/supabase';

// Apre il record indicato da ?apri=<id> (arrivo dalla ricerca generale)
export const useApriDaRicerca = <T,>(tabella: string, apri: (record: T) => void) => {
  const [params, setParams] = useSearchParams();
  const id = params.get('apri');

  useEffect(() => {
    if (!id) {
      return;
    }
    supabase.from(tabella).select('*').eq('id', id).maybeSingle().then(({ data }) => {
      if (data) apri(data as T);
      const resto = new URLSearchParams(params);
      resto.delete('apri');
      setParams(resto, { replace: true });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, tabella]);
};
