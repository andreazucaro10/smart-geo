import { jsPDF } from 'jspdf';

type RGB = [number, number, number];
const W = 210;
const H = 297;
const M = 16;
const PENDENZA = 0.46;
const GRAFITE: RGB = [26, 28, 32];
const ROSSO: RGB = [190, 26, 38];
const ARGENTO_S: RGB = [118, 120, 126];
const ARGENTO_C: RGB = [196, 198, 202];

export const COPERTINE = ['Aste oblique', 'Rosso studio', 'Argento', 'Taglio diagonale', 'Blueprint', 'Triangoli', 'Cornice', 'Fascia verticale', 'Curve di livello', 'Planimetria', 'Aste oblique a gradino', 'Aste oblique con vetro'];

const mix = (a: number[], b: number[], t: number) => a.map((c, k) => Math.round(c + (b[k] - c) * t)) as RGB;
const poly = (doc: jsPDF, pts: [number, number][], c: RGB) => {
  doc.setFillColor(...c).lines(pts.slice(1).map(([x, y], i) => [x - pts[i][0], y - pts[i][1]]), pts[0][0], pts[0][1], [1, 1], 'F', true);
};
const sfumato = (doc: jsPDF, da: RGB, a: RGB) => {
  for (let i = 0; i < 90; i++) doc.setFillColor(...mix(da, a, i / 89)).rect(0, (H * i) / 90, W, H - (H * i) / 90, 'F');
};
const trasparenza = (doc: jsPDF, opacity: number, disegna: () => void) => {
  const G = (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState;
  doc.saveGraphicsState();
  doc.setGState(new G({ opacity }));
  disegna();
  doc.restoreGraphicsState();
};
// Fascia obliqua con la stessa pendenza delle aste del logo, sfumata come il metallo
const fascia = (doc: jsPDF, xBase: number, larghezza: number, da: RGB, a: RGB, fine = H, svanisce?: [number, number]) => {
  const n = 24;
  const x = xBase + (H - fine) * PENDENZA;
  const pezzo = (xs: number, w: number, y0: number, y1: number, c: RGB) => {
    const xa = (y: number) => xs + (fine - y) * PENDENZA;
    poly(doc, [[xa(y1), y1], [xa(y1) + w, y1], [xa(y0) + w, y0], [xa(y0), y0]], c);
  };
  for (let i = 0; i < n; i++) {
    const x0 = x + (larghezza * i) / n;
    const w = larghezza / n + 0.15;
    const c = mix(da, a, Math.abs(i / (n - 1) - 0.5) * 2);
    if (!svanisce) { pezzo(x0, w, 0, fine, c); continue; }
    const [s0, s1] = svanisce;
    pezzo(x0, w, 0, s1, c);
    for (let k = 0; k < 40; k++) pezzo(x0, w, s0 + ((s1 - s0) * k) / 40, s1, mix(c, GRAFITE, ((k + 1) / 40) ** 2 * (3 - (2 * (k + 1)) / 40)));
  }
};
const argento = (doc: jsPDF, x: number, w: number, fine = H, sv?: [number, number]) => fascia(doc, x, w, ARGENTO_S, ARGENTO_C, fine, sv);
const rosso = (doc: jsPDF, x: number, w: number, fine = H, sv?: [number, number]) => fascia(doc, x, w, [140, 18, 26], [205, 32, 44], fine, sv);
// Logo con fondo trasparente e scritte chiare, direttamente sullo sfondo
const logoLibero = (doc: jsPDF, logo: string, logoChiaro: string, y: number) => {
  if (!logoChiaro) return tessera(doc, logo, W / 2, y);
  doc.addImage(logoChiaro, 'PNG', W / 2 - 41, y, 82, 78.4, 'logoChiaro', 'FAST');
};
const asteOblique = (doc: jsPDF, gradino: boolean) => {
  doc.setFillColor(...GRAFITE).rect(0, 0, W, H, 'F');
  const sv: [number, number] | undefined = gradino ? undefined : [150, 232];
  argento(doc, -150, 42, H, sv); rosso(doc, -92, 30, H, sv); argento(doc, -50, 5, H, sv);
  fascia(doc, 95, 6, [120, 18, 24], [180, 28, 38], gradino ? 222 : 232, sv);
  argento(doc, 108, 46, gradino ? 204 : 232, sv);
};
const tessera = (doc: jsPDF, logo: string, cx: number, y: number, w = 88, accento: RGB | null = ROSSO) => {
  const h = w * 1.07;
  doc.setFillColor(255, 255, 255).roundedRect(cx - w / 2, y, w, h, 3, 3, 'F');
  if (accento) doc.setFillColor(...accento).rect(cx - w / 2, y + h - 1.4, w, 1.4, 'F');
  if (logo) doc.addImage(logo, 'PNG', cx - w * 0.386, y + w * 0.09, w * 0.773, w * 0.739, 'logo', 'FAST');
};
const logoNudo = (doc: jsPDF, logo: string, cx: number, y: number, w: number) => { if (logo) doc.addImage(logo, 'PNG', cx - w / 2, y, w, w * 0.956, 'logo', 'FAST'); };
const intestazione = (doc: jsPDF, titolo: string, x: number, y: number, testo: RGB, etichetta: RGB, larghezza = W - 2 * M - 8, align: 'left' | 'center' = 'left') => {
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...etichetta).text('P R E V E N T I V O', x, y, { align });
  doc.setFont('helvetica', 'bold').setFontSize(17).setTextColor(...testo);
  doc.text(doc.splitTextToSize(titolo.toUpperCase(), larghezza) as string[], x, y + 10, { lineHeightFactor: 1.3, align });
};

const stili: ((doc: jsPDF, logo: string, titolo: string, logoChiaro: string) => void)[] = [
  (doc, logo, t, chiaro) => {
    asteOblique(doc, false);
    logoLibero(doc, logo, chiaro, 52);
    intestazione(doc, t, M + 4, 262, [255, 255, 255], [200, 202, 206]);
  },
  (doc, logo, t) => {
    sfumato(doc, [168, 20, 32], [84, 8, 16]);
    trasparenza(doc, 0.13, () => { fascia(doc, -140, 70, [255, 255, 255], [255, 255, 255]); fascia(doc, 30, 16, [255, 255, 255], [255, 255, 255]); fascia(doc, 70, 80, [255, 255, 255], [255, 255, 255]); });
    trasparenza(doc, 0.35, () => fascia(doc, 55, 4, [0, 0, 0], [0, 0, 0]));
    tessera(doc, logo, W / 2, 50, 88, GRAFITE);
    doc.setFillColor(255, 255, 255).rect(M + 4, 248, 28, 0.8, 'F');
    intestazione(doc, t, M + 4, 260, [255, 255, 255], [245, 205, 208]);
  },
  (doc, logo, t) => {
    sfumato(doc, [240, 241, 243], [192, 194, 199]);
    fascia(doc, 95, 58, [34, 36, 40], [70, 72, 78]);
    rosso(doc, 160, 22);
    fascia(doc, 186, 3, [34, 36, 40], [34, 36, 40]);
    tessera(doc, logo, M + 44, 30, 88, null);
    doc.setFillColor(...ROSSO).rect(M + 4, 140, 28, 1, 'F');
    intestazione(doc, t, M + 4, 152, GRAFITE, [110, 112, 118], 125);
  },
  (doc, logo, t) => {
    doc.setFillColor(255, 255, 255).rect(0, 0, W, H, 'F');
    trasparenza(doc, 0.07, () => argento(doc, -110, 40));
    poly(doc, [[0, 205], [W, 125], [W, H], [0, H]], GRAFITE);
    poly(doc, [[0, 205], [W, 125], [W, 128], [0, 208]], ROSSO);
    poly(doc, [[0, 212], [W, 132], [W, 133], [0, 213]], ARGENTO_C);
    logoNudo(doc, logo, W / 2, 26, 82);
    intestazione(doc, t, M + 4, 250, [255, 255, 255], [200, 202, 206]);
  },
  (doc, logo, t) => {
    doc.setFillColor(14, 32, 60).rect(0, 0, W, H, 'F');
    for (let x = 0; x <= W; x += 5) doc.setDrawColor(...(x % 25 ? [28, 52, 88] : [48, 80, 124]) as RGB).setLineWidth(x % 25 ? 0.1 : 0.25).line(x, 0, x, H);
    for (let y = 0; y <= H; y += 5) doc.setDrawColor(...(y % 25 ? [28, 52, 88] : [48, 80, 124]) as RGB).setLineWidth(y % 25 ? 0.1 : 0.25).line(0, y, W, y);
    rosso(doc, -85, 16); argento(doc, -62, 5); argento(doc, 175, 30);
    doc.setDrawColor(150, 180, 220).setLineWidth(0.3).line(M + 4, 236, W - M - 4, 236);
    [M + 4, W - M - 4].forEach((x) => doc.line(x, 233, x, 239));
    tessera(doc, logo, W / 2, 48, 88);
    intestazione(doc, t, M + 4, 252, [255, 255, 255], [150, 180, 220]);
  },
  (doc, logo, t) => {
    doc.setFillColor(...GRAFITE).rect(0, 0, W, H, 'F');
    const s = 30;
    const accenti: Record<string, RGB> = { '5-1-0': ROSSO, '6-2-1': [160, 20, 30], '0-0-1': ARGENTO_C, '6-0-0': ARGENTO_S, '1-6-1': ROSSO, '5-6-0': ARGENTO_C, '0-4-0': [160, 20, 30], '6-5-1': ARGENTO_S };
    for (let r = 0; r < 10; r++) for (let c = 0; c < 7; c++) for (let k = 0; k < 2; k++) {
      const x = c * s; const y = r * s;
      const tono = 24 + ((r * 7 + c * 13 + k * 5) % 9) * 3;
      const pts: [number, number][] = k ? [[x + s, y], [x + s, y + s], [x, y + s]] : [[x, y], [x + s, y], [x, y + s]];
      poly(doc, pts, accenti[`${c}-${r}-${k}`] || [tono, tono + 2, tono + 6]);
    }
    tessera(doc, logo, W / 2, 50);
    trasparenza(doc, 0.85, () => doc.setFillColor(...GRAFITE).rect(0, 238, W, 59, 'F'));
    intestazione(doc, t, M + 4, 256, [255, 255, 255], [200, 202, 206]);
  },
  (doc, logo, t) => {
    doc.setFillColor(...GRAFITE).rect(0, 0, W, H, 'F');
    doc.setFillColor(244, 244, 245).rect(11, 11, W - 22, H - 22, 'F');
    trasparenza(doc, 0.06, () => { poly(doc, [[30, 230], [60, 230], [125, 70], [105, 40]], GRAFITE); poly(doc, [[110, 230], [180, 230], [160, 190]], ROSSO); });
    doc.setDrawColor(...ROSSO).setLineWidth(0.6).rect(15, 15, W - 30, H - 30);
    doc.setFillColor(...ROSSO).rect(W / 2 - 14, 168, 28, 1, 'F');
    tessera(doc, logo, W / 2, 50, 96, null);
    intestazione(doc, t, W / 2, 186, GRAFITE, [110, 112, 118], 150, 'center');
  },
  (doc, logo, t) => {
    doc.setFillColor(...GRAFITE).rect(0, 0, W, H, 'F');
    poly(doc, [[0, 0], [100, 0], [40, H], [0, H]], [176, 24, 36]);
    trasparenza(doc, 0.25, () => poly(doc, [[0, 0], [60, 0], [0, 300]], [100, 10, 18]));
    poly(doc, [[100, 0], [106, 0], [46, H], [40, H]], ARGENTO_C);
    trasparenza(doc, 0.08, () => argento(doc, 120, 40));
    tessera(doc, logo, 100, 46, 88);
    intestazione(doc, t, 76, 232, [255, 255, 255], [200, 202, 206], W - 76 - M);
  },
  (doc, logo, t) => {
    sfumato(doc, [40, 42, 48], [10, 11, 13]);
    trasparenza(doc, 0.35, () => {
      for (let r = 12; r < 260; r += 9) doc.setDrawColor(...(r % 45 < 9 ? ROSSO : ARGENTO_C)).setLineWidth(r % 45 < 9 ? 0.45 : 0.2).ellipse(178, 238, r * 1.15, r * 0.8);
      for (let r = 10; r < 90; r += 9) doc.setDrawColor(...ARGENTO_C).setLineWidth(0.2).ellipse(14, 30, r * 1.3, r);
    });
    tessera(doc, logo, W / 2, 50);
    trasparenza(doc, 0.75, () => doc.setFillColor(10, 11, 13).rect(0, 244, W, 53, 'F'));
    intestazione(doc, t, M + 4, 258, [255, 255, 255], [200, 202, 206]);
  },
  (doc, logo, t) => {
    doc.setFillColor(22, 24, 28).rect(0, 0, W, H, 'F');
    doc.setDrawColor(58, 62, 70).setLineWidth(1.2);
    [[8, 14, 120, 96], [128, 14, 74, 60], [128, 74, 74, 90], [8, 110, 64, 84], [72, 110, 56, 54], [8, 194, 194, 90]].forEach(([x, y, w, h]) => doc.rect(x, y, w, h));
    doc.setLineWidth(0.3);
    [[72, 140, 12], [128, 50, 12], [150, 164, 14]].forEach(([x, y, r]) => { doc.line(x, y, x + r, y); doc.lines([[r * 0.3, r * -0.05, r * 0.7, r * -0.4, r, r * -1]], x, y); });
    doc.setLineDashPattern([2, 1.5], 0).line(8, 104, 202, 104).setLineDashPattern([], 0);
    rosso(doc, 150, 14); argento(doc, 168, 4);
    tessera(doc, logo, W / 2, 50);
    trasparenza(doc, 0.9, () => doc.setFillColor(22, 24, 28).rect(0, 240, W, 57, 'F'));
    doc.setFillColor(...ROSSO).rect(0, 240, W, 1.2, 'F');
    intestazione(doc, t, M + 4, 258, [255, 255, 255], [200, 202, 206]);
  },
  (doc, logo, t, chiaro) => {
    asteOblique(doc, true);
    logoLibero(doc, logo, chiaro, 52);
    intestazione(doc, t, M + 4, 262, [255, 255, 255], [200, 202, 206]);
  },
  (doc, logo, t, chiaro) => {
    asteOblique(doc, false);
    trasparenza(doc, 0.06, () => doc.setFillColor(255, 255, 255).roundedRect(W / 2 - 50, 40, 100, 104, 6, 6, 'F'));
    trasparenza(doc, 0.45, () => doc.setDrawColor(...ARGENTO_C).setLineWidth(0.3).roundedRect(W / 2 - 50, 40, 100, 104, 6, 6));
    logoLibero(doc, logo, chiaro, 52);
    intestazione(doc, t, M + 4, 262, [255, 255, 255], [200, 202, 206]);
  },
];

export const disegnaCopertina = (doc: jsPDF, stile: number, logo: string, titolo: string, logoChiaro = '', firmaDigitale = false) => {
  (stili[stile] || stili[0])(doc, logo, titolo, logoChiaro);
  if (!firmaDigitale) return;
  const [x, y, w, h] = [W - M - 62, 14, 62, 26];
  trasparenza(doc, 0.4, () => doc.setFillColor(10, 11, 13).roundedRect(x, y, w, h, 2, 2, 'F'));
  trasparenza(doc, 0.7, () => doc.setDrawColor(...ARGENTO_C).setLineWidth(0.25).roundedRect(x, y, w, h, 2, 2));
  doc.setFont('helvetica', 'normal').setFontSize(6.5).setTextColor(...ARGENTO_C).text('F I R M A   D I G I T A L E', x + w / 2, y + 4.6, { align: 'center' });
};
