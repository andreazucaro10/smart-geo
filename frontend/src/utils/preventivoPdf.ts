import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { calcolaTotali, type Preventivo } from './preventivi';

// Dati dello studio stampati nel preventivo: sostituire i segnaposto tra parentesi quadre
export const STUDIO = {
  nome: 'Geom. Andrea Zucaro',
  righe: ['[Indirizzo studio]', '[Telefono] · [Email]', 'P.IVA [Partita IVA]'],
};

const euro = (v: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(v);
const dataIt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('it-IT');

const caricaLogo = async () => {
  const blob = await fetch('/logo-az.png').then((r) => r.blob());
  return new Promise<string>((res) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result as string);
    fr.readAsDataURL(blob);
  });
};

export const esportaPreventivoPdf = async (p: Preventivo) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const M = 18;
  const t = calcolaTotali(p);
  const scuro: [number, number, number] = [30, 41, 59];
  const grigio: [number, number, number] = [100, 116, 139];

  try {
    doc.addImage(await caricaLogo(), 'PNG', M, 14, 18, 18);
  } catch {
    /* logo non disponibile */
  }
  doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...scuro).text(STUDIO.nome, M + 22, 20);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...grigio);
  STUDIO.righe.forEach((r, i) => doc.text(r, M + 22, 25 + i * 4));

  doc.setFont('helvetica', 'bold').setFontSize(20).setTextColor(...scuro).text('PREVENTIVO', W - M, 21, { align: 'right' });
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...grigio);
  doc.text(`N. ${p.numero}`, W - M, 27, { align: 'right' });
  doc.text(`Data ${dataIt(p.data)}`, W - M, 31.5, { align: 'right' });

  doc.setDrawColor(203, 213, 225).setLineWidth(0.3).line(M, 40, W - M, 40);

  let y = 48;
  doc.setFontSize(8).setTextColor(...grigio).text('SPETT.LE', M, y);
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...scuro).text(p.cliente || '-', M, y + 5.5);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...grigio);
  [p.indirizzo_cliente, p.email_cliente].filter(Boolean).forEach((r, i) => doc.text(r, M, y + 10.5 + i * 4.5));

  if (p.indirizzo_immobile || p.citta_immobile) {
    doc.setFontSize(8).text('IMMOBILE', W / 2 + 10, y);
    doc.setFontSize(10).setTextColor(...scuro).text([p.indirizzo_immobile, p.citta_immobile].filter(Boolean).join(', '), W / 2 + 10, y + 5.5, { maxWidth: W / 2 - M - 10 });
  }

  y += 26;
  if (p.oggetto) {
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...scuro).text('Oggetto:', M, y);
    const righe = doc.setFont('helvetica', 'normal').splitTextToSize(p.oggetto, W - 2 * M - 18);
    doc.text(righe, M + 17, y);
    y += righe.length * 4.5 + 4;
  }

  const corpo: (string | number)[][] = p.voci.map((v) => [v.descrizione, euro(Number(v.onorario) || 0)]);
  if (t.spese > 0) corpo.push(['Spese, diritti e oneri anticipati', euro(t.spese)]);

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [['Descrizione prestazione', 'Importo']],
    body: corpo,
    theme: 'plain',
    headStyles: { fillColor: scuro, textColor: 255, fontStyle: 'bold', fontSize: 9, cellPadding: 3 },
    bodyStyles: { fontSize: 9.5, textColor: scuro, cellPadding: 3 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: { 1: { halign: 'right', cellWidth: 38 } },
    didParseCell: (d) => { if (d.section === 'head' && d.column.index === 1) d.cell.styles.halign = 'right'; },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  const riepilogo: [string, number][] = [
    ['Onorario', t.onorario],
    ['Cassa Geometri 5%', t.cassa],
    ...(t.spese > 0 ? [['Spese anticipate', t.spese] as [string, number]] : []),
    ...(t.bollo > 0 ? [['Marca da bollo', t.bollo] as [string, number]] : []),
  ];
  const x1 = W - M - 80;
  doc.setFontSize(9.5);
  riepilogo.forEach(([l, v]) => {
    doc.setFont('helvetica', 'normal').setTextColor(...grigio).text(l, x1, y);
    doc.setTextColor(...scuro).text(euro(v), W - M, y, { align: 'right' });
    y += 6;
  });
  doc.setFillColor(...scuro).rect(x1 - 4, y - 3, W - M - x1 + 4, 10, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(255).text('TOTALE', x1, y + 3.5);
  doc.text(euro(t.totale), W - M - 2, y + 3.5, { align: 'right' });
  y += 18;

  if (p.note) {
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(...scuro).text('Note e condizioni', M, y);
    const righe = doc.setFont('helvetica', 'normal').setTextColor(...grigio).splitTextToSize(p.note, W - 2 * M);
    doc.text(righe, M, y + 5);
    y += righe.length * 4.2 + 10;
  }

  const yFirma = Math.max(y + 10, 250);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...grigio);
  doc.text('Per accettazione', M, yFirma);
  doc.text(STUDIO.nome, W - M, yFirma, { align: 'right' });
  doc.setDrawColor(148, 163, 184).line(M, yFirma + 14, M + 60, yFirma + 14);
  doc.line(W - M - 60, yFirma + 14, W - M, yFirma + 14);

  doc.save(`Preventivo_${p.numero.replace('/', '-')}_${(p.cliente || 'cliente').replace(/[^\w]+/g, '_')}.pdf`);
};
