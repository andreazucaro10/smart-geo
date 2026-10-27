import { useEffect } from 'react';

const INTERATTIVI = 'button, a, input, select, textarea, label, [role="button"]';
const LARGHI = ['committente', 'propriet', 'indirizzo', 'note', 'descrizione'];

// Sul telefono: etichette per le tabelle a schede e tocco singolo per aprire la pratica
const etichetta = () => {
  document.querySelectorAll<HTMLTableElement>('table.tabella-distesa').forEach((t) => {
    const intestazioni: string[] = [];
    t.querySelectorAll('thead tr:first-child > th').forEach((th) => {
      const testo = (th.textContent || '').trim();
      for (let i = 0; i < ((th as HTMLTableCellElement).colSpan || 1); i++) intestazioni.push(testo);
    });
    t.querySelectorAll('thead tr:last-child > *').forEach((th, i) => {
      if (intestazioni[i] && th.getAttribute('data-label') !== intestazioni[i]) th.setAttribute('data-label', intestazioni[i]);
    });
    t.querySelectorAll('tbody tr.table-row').forEach((tr) => {
      Array.from(tr.children).forEach((td, i) => {
        const nome = intestazioni[i] || '';
        if (nome && td.getAttribute('data-label') !== nome) td.setAttribute('data-label', nome);
        if (LARGHI.some((l) => nome.toLowerCase().includes(l))) td.classList.add('campo-largo');
      });
    });
  });
};

export const TabelleMobili: React.FC = () => {
  useEffect(() => {
    let attesa = 0;
    const osserva = new MutationObserver(() => {
      cancelAnimationFrame(attesa);
      attesa = requestAnimationFrame(etichetta);
    });
    osserva.observe(document.body, { childList: true, subtree: true });
    etichetta();
    const tocco = (e: MouseEvent) => {
      if (window.innerWidth >= 768) return;
      const el = e.target as HTMLElement;
      const riga = el.closest('table.tabella-distesa tr.table-row');
      if (!riga || el.closest(INTERATTIVI) || /stato/i.test(el.closest('td')?.getAttribute('data-label') || '')) return;
      riga.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    };
    document.addEventListener('click', tocco);
    return () => { osserva.disconnect(); document.removeEventListener('click', tocco); };
  }, []);
  return null;
};
