import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { calcolaTotali, type Preventivo } from './preventivi';
import { nomeFilePreventivo, oggettoAutomatico, salutoAutomatico, soggetti } from './saluto';

export const STUDIO = {
  firma: 'Geom. Andrea ZUCARO',
  luogo: 'San Mauro Torinese',
  piede: [
    ['Geometra Andrea Zucaro', 'Via Monte Grappa n\u00b0 10', 'San Mauro Torinese (TO)'],
    ['C.F. ZCRNDR00D10L219O', 'Partita IVA: 12658470013', 'N\u00b0 iscrizione albo: 10347'],
    ['studio@geometrazucaro.it', 'andrea.zucaro@geopec.it', 'Cellulare: 371 361 7406'],
  ],
};

const importo = (v: number) => new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
const dataLunga = (d: string) => {
  const s = new Date(`${d}T00:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  return s.replace(/ (\p{L})/u, (_, c) => ` ${c.toUpperCase()}`);
};

const caricaLogo = async () => {
  const blob = await fetch('/logo-az.png').then((r) => r.blob());
  return new Promise<string>((res) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result as string);
    fr.readAsDataURL(blob);
  });
};

const NERO: [number, number, number] = [20, 20, 20];
// Helvetica standard non ha apostrofi tipografici
const pulisci = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...');
const GRIGIO: [number, number, number] = [120, 120, 120];
const W = 210;
const M = 16;
const FONDO = 262;
const DX = 6;

export const esportaPreventivoPdf = async (p: Preventivo) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const t = calcolaTotali(p);
  p = { ...p, cliente: pulisci(p.cliente), saluto: pulisci(p.saluto || ''), oggetto: pulisci(p.oggetto), note: pulisci(p.note), indirizzo_cliente: pulisci(p.indirizzo_cliente), voci: p.voci.map((v) => ({ ...v, descrizione: pulisci(v.descrizione), dettagli: pulisci(v.dettagli || '') })) };
  let logo = '';
  try { logo = await caricaLogo(); } catch { /* logo non disponibile */ }

  const piede = () => {
    doc.setDrawColor(190).setLineWidth(0.3).line(M, 272, W - M, 272);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...GRIGIO);
    STUDIO.piede.forEach((col, c) => col.forEach((r, i) => doc.text(r, M + 30 + c * 59, 278 + i * 5, { align: 'center' })));
  };
  const spazio = (h: number, y: number) => {
    if (y + h <= FONDO) return y;
    piede();
    doc.addPage();
    doc.setTextColor(...NERO).setDrawColor(...NERO);
    return 22;
  };

  if (logo) doc.addImage(logo, 'PNG', W / 2 - 13, 12, 26, 22);
  doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...GRIGIO).setCharSpace(1);
  doc.text('GEOMETRA', W / 2, 38, { align: 'center' });
  doc.text('ANDREA ZUCARO', W / 2, 42, { align: 'center' });
  doc.setCharSpace(0).setDrawColor(190).setLineWidth(0.3).line(M, 47, W - M, 47);

  doc.setFontSize(10).setTextColor(...NERO).text(`${STUDIO.luogo}, l\u00ec ${dataLunga(p.data)}`, M, 57);

  const nomi = soggetti(p.cliente).map((n) => n.toUpperCase());
  const localita = [p.cap_cliente, p.citta_cliente, p.provincia_cliente].map((x) => (x || '').trim()).filter(Boolean).join(' ');
  const datiCliente = [...p.indirizzo_cliente.split('\n'), localita];
  const paese = (p.paese_cliente || '').trim();
  const residenza = datiCliente.some((r) => r.trim())
    ? [...p.indirizzo_cliente.split('\n'), [localita, paese].filter(Boolean).join(' - ')]
    : [p.indirizzo_immobile, p.citta_immobile];
  const righeCliente = [...residenza, p.codice_fiscale_cliente].map((r) => r.trim().toUpperCase()).filter(Boolean);
  doc.setFont('helvetica', 'bolditalic').setFontSize(10);
  const largNomi = Math.max(0, ...nomi.map((n) => doc.getTextWidth(n)));
  doc.setFont('helvetica', 'italic').setFontSize(9);
  const largInd = Math.max(0, ...righeCliente.map((r) => doc.getTextWidth(r)));
  const xC = Math.max(M + 40, W - M - Math.max(largNomi, largInd));
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...NERO).text('Spett.le', xC - 4, 68, { align: 'right' });
  doc.setFont('helvetica', 'bolditalic');
  nomi.forEach((n, i) => {
    doc.text(n, xC, 68 + i * 5);
    doc.setLineWidth(0.2).setDrawColor(...NERO).line(xC, 69 + i * 5, xC + doc.getTextWidth(n), 69 + i * 5);
  });
  const yInd = 73.5 + (nomi.length - 1) * 5;
  doc.setFont('helvetica', 'italic').setFontSize(9);
  righeCliente.forEach((r, i) => doc.text(r, xC, yInd + i * 4.3));
  let y = Math.max(88, yInd + 3.5 + righeCliente.length * 4.3);

  const oggetto = oggettoAutomatico(p.citta_immobile, p.indirizzo_immobile);
  doc.setFont('helvetica', 'bold').setFontSize(10.5).text('Oggetto:', M, y);
  doc.setFont('helvetica', 'normal').setFontSize(9.5);
  const righeOgg = doc.splitTextToSize(oggetto, W - 2 * M - 18);
  righeOgg.forEach((r: string, i: number) => {
    doc.text(r, M + 17, y + i * 4.5);
    doc.line(M + 17, y + 0.8 + i * 4.5, M + 17 + doc.getTextWidth(r), y + 0.8 + i * 4.5);
  });
  y += righeOgg.length * 4.5 + 6;

  doc.setFont('helvetica', 'italic').setFontSize(9);
  const intro = doc.splitTextToSize(`${salutoAutomatico(p.cliente) ? `${salutoAutomatico(p.cliente)},\n` : ''}ringraziando per la gradita richiesta formulo di seguito la previsione di spesa comprensiva di onorario, cassa di previdenza e assistenza geometri e spese anticipate per Vs conto relativi a quanto riportato di seguito.`, W - 2 * M);
  doc.text(intro, M, y);
  y += intro.length * 4.2 + 6;

  p.voci.forEach((v) => {
    const dettagli = (v.dettagli || '').split('\n').map((r) => r.trim().replace(/[;.,:]+$/, '')).filter(Boolean).map((r, k, a) => r.charAt(0).toLowerCase() + r.slice(1) + (k === a.length - 1 ? '.' : ';'));
    y = spazio(8 + Math.min(dettagli.length, 3) * 4.6, y);
    const titolo = v.descrizione.toUpperCase();
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...NERO).text(titolo, M, y);
    const larghezza = doc.getTextWidth(titolo);
    if (dettagli.length) doc.setFont('helvetica', 'normal').setFontSize(9).text('consistente in:', M + larghezza + 2, y);
    y += 5.5;
    doc.setFont('helvetica', 'italic').setFontSize(8.8);
    dettagli.forEach((d) => {
      const righe = doc.splitTextToSize(d, W - 2 * M - 8);
      y = spazio(righe.length * 4.3, y);
      doc.setFillColor(...NERO).triangle(M + 1.2, y - 2.1, M + 1.2, y - 0.7, M + 2.4, y - 1.4, 'F');
      doc.text(righe, M + 7, y);
      y += righe.length * 4.3 + 0.6;
    });
    y += 4;
  });

  y = spazio(52, y + 4);
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['DESCRIZIONE', 'IMPORTO NETTO']],
    body: [['Onorario', importo(t.onorario)], ['C.I.P.A.G. 5%', importo(t.cassa)], ['Spese anticipate per Vs conto', importo(t.spese)], ['Imposta di bollo', importo(t.bollo)]],
    theme: 'plain',
    headStyles: { fillColor: NERO, textColor: 255, fontStyle: 'italic', fontSize: 9, cellPadding: { top: 1.6, bottom: 1.6, left: DX, right: DX } },
    bodyStyles: { fontStyle: 'italic', fontSize: 9.5, textColor: NERO, cellPadding: { top: 1.3, bottom: 1.3, left: DX, right: DX } },
    columnStyles: { 0: { cellWidth: 70, halign: 'left' }, 1: { cellWidth: 'auto', halign: 'right' } },
    didParseCell: (d) => { d.cell.styles.halign = d.column.index === 1 ? 'right' : 'left'; },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 2;
  doc.setLineWidth(0.5).setDrawColor(...NERO).rect(M, y, W - 2 * M, 7);
  doc.setFont('helvetica', 'bolditalic').setFontSize(10.5).text('TOTALE PRESTAZIONE', M + DX, y + 5);
  doc.text(importo(t.totale), W - M - DX, y + 5, { align: 'right' });
  doc.text('\u20ac', W - M - DX + 1.2, y + 5);
  y += 15;

  doc.setFont('helvetica', 'italic').setFontSize(8.8);
  let sottoVoci = false;
  const note = p.note.split('\n').map((r) => r.trim()).filter(Boolean).map((r) => {
    const sotto = r.startsWith('-') || sottoVoci;
    if (!sotto && r.endsWith(':')) sottoVoci = true;
    const x = sotto ? M + 18 : M + 8;
    return { sotto, x, righe: doc.splitTextToSize(sotto ? r.replace(/^-\s*/, '') : r, W - M - x) as string[] };
  });
  y = spazio(note.reduce((h, n) => h + n.righe.length * 4.2 + 0.8, 0), y);
  note.forEach(({ sotto, x, righe }) => {
    if (sotto) doc.text('-', x - 5, y);
    else doc.setFillColor(...NERO).rect(x - 5, y - 2.2, 1.4, 1.4, 'F');
    doc.text(righe, x, y);
    y += righe.length * 4.2 + 0.8;
  });

  y = spazio(48, y + 10);
  doc.setFont('helvetica', 'bold').setFontSize(10.5).text('FIRMA PER ACCETTAZIONE', W / 2, y, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(10);
  doc.text('Il committente', 65, y + 14, { align: 'center' });
  doc.text('Il professionista', 145, y + 14, { align: 'center' });
  doc.setFontSize(9.5).text('F.to digitalmente', 145, y + 30, { align: 'center' });
  doc.setFont('helvetica', 'bold').setFontSize(9).text(STUDIO.firma, 145, y + 34.5, { align: 'center' });
  doc.setLineWidth(0.3).line(36, y + 36, 94, y + 36).line(116, y + 36, 174, y + 36);

  piede();
  doc.save(`${nomeFilePreventivo(p.cliente)}.pdf`);
};
