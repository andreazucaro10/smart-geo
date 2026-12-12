// Allarga qualsiasi campo di testo quando il contenuto non entra nella casella.
const TIPI = ['text', 'search', 'email', 'url', 'tel', ''];
const setValore = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
const FOCUSABILI = 'input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';

const idoneo = (el: EventTarget | null): el is HTMLInputElement =>
  el instanceof HTMLInputElement && TIPI.includes(el.getAttribute('type') || '') && !el.readOnly && !el.disabled && !el.closest('[data-no-espandi]');

const sfondo = (el: HTMLElement): string => {
  for (let n: HTMLElement | null = el; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor;
    if (c && c !== 'transparent' && !c.startsWith('rgba(0, 0, 0, 0')) return c;
  }
  return '#fff';
};

let attivo: { el: HTMLInputElement; ta: HTMLTextAreaElement; raf: number } | null = null;

const chiudi = (rifocus = false) => {
  if (!attivo) return;
  const { el, ta, raf } = attivo;
  attivo = null;
  cancelAnimationFrame(raf);
  ta.remove();
  spostaLista(el, 0);
  if (rifocus && el.isConnected) el.focus();
};

const posiziona = (el: HTMLInputElement, ta: HTMLTextAreaElement) => {
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(ta);
  ta.style.left = `${r.left}px`;
  ta.style.top = `${r.top}px`;
  ta.style.width = `${r.width}px`;
  ta.style.height = 'auto';
  const bordi = parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth);
  ta.style.height = `${Math.max(r.height, ta.scrollHeight + bordi)}px`;
  spostaLista(el, ta.getBoundingClientRect().height - r.height);
};

const spostaLista = (el: HTMLInputElement, extra: number) => {
  el.parentElement?.querySelectorAll<HTMLElement>(':scope > ul, :scope > [role=listbox]').forEach((l) => {
    l.style.marginTop = extra > 0 ? `${extra + 4}px` : '';
  });
};

const vaiAlSuccessivo = (el: HTMLElement, indietro: boolean) => {
  const lista = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABILI)).filter((n) => n === el || (n.tabIndex >= 0 && n.offsetParent !== null));
  const i = lista.indexOf(el);
  lista[i + (indietro ? -1 : 1)]?.focus();
};

const apri = (el: HTMLInputElement) => {
  chiudi();
  const s = getComputedStyle(el);
  const ta = document.createElement('textarea');
  ta.dataset.campoEspanso = 'true';
  ta.setAttribute('data-testid', 'campo-espanso');
  ta.rows = 1;
  ta.value = el.value;
  ta.placeholder = el.placeholder;
  ta.spellcheck = el.spellcheck;
  Object.assign(ta.style, {
    position: 'fixed', zIndex: '10000', resize: 'none', overflow: 'hidden', boxSizing: 'border-box', margin: '0',
    font: s.font, letterSpacing: s.letterSpacing, textTransform: s.textTransform, color: s.color,
    lineHeight: s.lineHeight === 'normal' ? '1.4' : s.lineHeight,
    padding: s.padding, border: s.border, borderRadius: s.borderRadius,
    backgroundColor: sfondo(el), whiteSpace: 'pre-wrap', wordBreak: 'break-word', outline: 'none',
    boxShadow: '0 0 0 2px rgba(120,120,120,.35), 0 8px 24px rgba(0,0,0,.18)',
  });
  document.body.appendChild(ta);
  posiziona(el, ta);
  const cursore = el.selectionStart ?? el.value.length;
  ta.focus();
  ta.setSelectionRange(cursore, el.selectionEnd ?? cursore);

  ta.addEventListener('input', () => {
    let v = ta.value.replace(/\n/g, ' ');
    if (el.maxLength > 0) v = v.slice(0, el.maxLength);
    const pos = ta.selectionStart;
    setValore.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    if (ta.value !== el.value) { ta.value = el.value; ta.setSelectionRange(pos, pos); }
    posiziona(el, ta);
  });
  ta.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'Escape', 'Enter'].includes(e.key)) {
      const ev = new KeyboardEvent('keydown', { key: e.key, code: e.code, bubbles: true, cancelable: true, shiftKey: e.shiftKey });
      el.dispatchEvent(ev);
      if (e.key === 'Enter') {
        e.preventDefault();
        chiudi();
        if (!ev.defaultPrevented && el.form) el.form.requestSubmit();
      } else if (e.key === 'Escape') { chiudi(); }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      chiudi();
      vaiAlSuccessivo(el, e.shiftKey);
    }
  });
  ta.addEventListener('blur', () => setTimeout(() => { if (attivo?.ta === ta && document.activeElement !== ta) chiudi(); }, 0));

  const ciclo = () => {
    if (!attivo || attivo.ta !== ta) return;
    if (!el.isConnected || el.disabled) { chiudi(); return; }
    if (document.activeElement === ta && ta.value !== el.value) {
      const pos = Math.min(ta.selectionStart, el.value.length);
      ta.value = el.value;
      ta.setSelectionRange(pos, pos);
    }
    posiziona(el, ta);
    attivo.raf = requestAnimationFrame(ciclo);
  };
  attivo = { el, ta, raf: requestAnimationFrame(ciclo) };
};

const controlla = (el: EventTarget | null) => {
  if (!idoneo(el) || attivo?.el === el) return;
  if (el.scrollWidth > el.clientWidth + 1) apri(el);
};

const ALTEZZE = new WeakMap<HTMLTextAreaElement, string>();
const allargaArea = (t: HTMLTextAreaElement) => {
  if (t.dataset.campoEspanso || t.closest('[data-no-espandi]')) return;
  if (!ALTEZZE.has(t)) ALTEZZE.set(t, t.style.height);
  const prima = t.getBoundingClientRect().height;
  t.style.height = 'auto';
  const bordi = t.offsetHeight - t.clientHeight;
  t.style.height = `${Math.max(prima, t.scrollHeight + bordi)}px`;
};

export const attivaCampiEspandibili = () => {
  const suFocus = (e: FocusEvent) => {
    if (e.target instanceof HTMLTextAreaElement) allargaArea(e.target);
    else controlla(e.target);
  };
  const suInput = (e: Event) => {
    if (e.target instanceof HTMLTextAreaElement) allargaArea(e.target);
    else if (e.isTrusted) controlla(e.target);
  };
  let premuto = false;
  const giu = () => { premuto = true; };
  const su = () => { premuto = false; };
  // Con il mouse premuto si aspetta la fine del clic: se l'area si restringe subito il pulsante si sposta e il clic va perso
  const suBlur = (e: FocusEvent) => {
    const t = e.target;
    if (!(t instanceof HTMLTextAreaElement) || !ALTEZZE.has(t)) return;
    const ripristina = () => { if (document.activeElement !== t && ALTEZZE.has(t)) { t.style.height = ALTEZZE.get(t)!; ALTEZZE.delete(t); } };
    if (premuto) document.addEventListener('pointerup', () => setTimeout(ripristina, 0), { once: true });
    else ripristina();
  };
  document.addEventListener('pointerdown', giu, true);
  document.addEventListener('pointerup', su, true);
  document.addEventListener('focusin', suFocus);
  document.addEventListener('input', suInput);
  document.addEventListener('focusout', suBlur);
  return () => {
    document.removeEventListener('focusin', suFocus);
    document.removeEventListener('input', suInput);
    document.removeEventListener('focusout', suBlur);
    document.removeEventListener('pointerdown', giu, true);
    document.removeEventListener('pointerup', su, true);
    chiudi();
  };
};
