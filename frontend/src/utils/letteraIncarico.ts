import { jsPDF } from 'jspdf';
import { supabase } from '../services/supabase';
import { cfg } from '../services/impostazioni';
import { caricaLogo, intestazioneSu, piedeSu, pulisciTesto } from './preventivoPdf';
import { nomeFileLettera, titoloDestinatario } from './saluto';
import type { Preventivo } from './preventivi';

export interface Polizza { numero: string; compagnia: string; dal: string; al: string; massimale: string }
export interface DatiLettera {
  data: string; luogoCitta: string; luogoIndirizzo: string;
  titolo: string; nome: string; nascitaCitta: string; nascitaProv: string; nascitaData: string; cf: string; piva: string;
  sedeCitta: string; sedeProv: string; sedeIndirizzo: string; qualita: string;
  immCitta: string; immProv: string; immIndirizzo: string; catasto: string;
  prestazioni: string; polizza: Polizza;
}
export interface Lettera { id?: number; created_at?: string; data: string; destinatario: string; preventivo_id: number | null; dati: DatiLettera }

const oggi = () => new Date().toISOString().slice(0, 10);
export const letteraVuota = (): DatiLettera => ({
  data: oggi(), luogoCitta: 'San Mauro Torinese', luogoIndirizzo: 'Via Monte Grappa n° 10',
  titolo: 'Sig.', nome: '', nascitaCitta: '', nascitaProv: '', nascitaData: '', cf: '', piva: '',
  sedeCitta: '', sedeProv: '', sedeIndirizzo: '', qualita: 'proprietario',
  immCitta: '', immProv: '', immIndirizzo: '', catasto: '', prestazioni: '', polizza: { ...cfg().polizza },
});

// Dal preventivo: cliente, recapito, immobile e prestazioni
export const daPreventivo = (d: DatiLettera, p: Preventivo): DatiLettera => {
  const nome = (p.cliente || '').split('\n').map((s) => s.trim()).filter(Boolean).join(' e ');
  return {
    ...d, nome: nome || d.nome, titolo: titoloDestinatario(p.cliente || nome), cf: p.codice_fiscale_cliente || d.cf,
    sedeIndirizzo: p.indirizzo_cliente || d.sedeIndirizzo, sedeCitta: p.citta_cliente || d.sedeCitta, sedeProv: p.provincia_cliente || d.sedeProv,
    immIndirizzo: p.indirizzo_immobile || d.immIndirizzo, immCitta: p.citta_immobile || d.immCitta,
    prestazioni: (p.voci || []).map((v) => v.descrizione.trim()).filter(Boolean).join('; ') || d.prestazioni,
  };
};

// Ultimi dati noti del cliente: lettere precedenti, poi la pratica comunale/catastale col suo immobile
export const datiNoti = async (nome: string): Promise<Partial<DatiLettera>> => {
  const n = nome.trim();
  if (n.length < 3) return {};
  const { data: prec } = await supabase.from('lettere_incarico').select('dati').ilike('destinatario', n).order('created_at', { ascending: false }).limit(1);
  if (prec?.[0]) {
    const { nascitaCitta, nascitaProv, nascitaData, cf, piva, sedeCitta, sedeProv, sedeIndirizzo, immCitta, immProv, immIndirizzo, catasto } = (prec[0] as { dati: DatiLettera }).dati;
    return { nascitaCitta, nascitaProv, nascitaData, cf, piva, sedeCitta, sedeProv, sedeIndirizzo, immCitta, immProv, immIndirizzo, catasto };
  }
  const { data: pr } = await supabase.from('comune_catasto').select('indirizzo, citta').or(`proprieta.ilike.${n},proprieta2.ilike.${n},committente.ilike.${n}`).order('created_at', { ascending: false }).limit(1);
  return pr?.[0] ? { immIndirizzo: pr[0].indirizzo || '', immCitta: pr[0].citta || '' } : {};
};

const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const it = (s: string) => (s ? s.split('-').reverse().join('/') : '');
const pr = (p: string) => (p ? ` (${p})` : '');
const vuoto = (s: string, segnaposto: string) => s.trim() || segnaposto;

const committente = (d: DatiLettera) => {
  const f = d.titolo === 'Sig.ra', piu = d.titolo === 'Sigg.', soc = d.titolo === 'Spett.le';
  const art = soc ? 'La società' : piu ? 'I Sigg.' : f ? 'La Sig.ra' : 'Il Sig.';
  const parti = [`${art} ${vuoto(d.nome, '__________')}`];
  if (!soc && (d.nascitaCitta || d.nascitaData)) parti.push(`${piu ? 'nati' : f ? 'nata' : 'nato'} in ${vuoto(d.nascitaCitta, '______')}${pr(d.nascitaProv)} il ${vuoto(it(d.nascitaData), '__/__/____')}`);
  parti.push(`C.F. ${vuoto(d.cf, '________________')}`);
  if (d.piva.trim()) parti.push(`P.IVA ${d.piva.trim()}`);
  parti.push(`${soc ? 'con sede legale in' : piu ? 'residenti in' : 'residente in'} ${vuoto(d.sedeCitta, '______')}${pr(d.sedeProv)}, ${vuoto(d.sedeIndirizzo, '______')}`);
  const immobile = `${vuoto(d.immCitta, '______')}${pr(d.immProv)}, ${vuoto(d.immIndirizzo, '______')}${d.catasto.trim() ? `, censito al Catasto ${d.catasto.trim()}` : ''}`;
  return `${parti.join(', ')}, in proprio ed in qualità di ${vuoto(d.qualita, 'proprietario')} dell’immobile sito in ${immobile}, di seguito denominato “Committente”;`;
};

type Blocco = { t: 'titolo' | 'centro' | 'art' | 'par' | 'voce'; s: string; l?: string };
const testo = (d: DatiLettera): Blocco[] => {
  const [a, m, g] = d.data.split('-');
  const p = d.polizza;
  return [
    { t: 'titolo', s: 'SCRITTURA PRIVATA PER IL CONFERIMENTO DELL’INCARICO PROFESSIONALE' },
    { t: 'par', s: `Il giorno ${Number(g)} del mese di ${MESI[Number(m) - 1]} dell’anno ${a} (${g}/${m}/${a}), presso i locali siti in ${d.luogoCitta}, ${d.luogoIndirizzo}, con la presente scrittura privata, da valere ad ogni effetto di legge,` },
    { t: 'centro', s: 'TRA' },
    { t: 'par', s: committente(d) },
    { t: 'centro', s: 'ED' },
    { t: 'par', s: 'Il Geom. Andrea Zucaro, nato a Torino il 10/04/2000, C.F. ZCRNDR00D10L219O, P.IVA 12658470013, iscritto al Collegio dei Geometri e dei Geometri Laureati di Torino e Provincia, al n. 10347, di seguito denominato “Geometra”.' },
    { t: 'art', s: 'Art. 1 - Conferimento ed oggetto dell’incarico' },
    { t: 'par', s: `Il committente conferisce incarico professionale al Geometra di svolgere le prestazioni necessarie per “${vuoto(d.prestazioni, '__________')}”.` },
    { t: 'art', s: 'Art. 2 - Accettazione dell’incarico professionale' },
    { t: 'par', s: 'Il Geometra accetta l’incarico professionale garantendo la qualità della prestazione nell’esclusivo interesse del Committente.' },
    { t: 'art', s: 'Art. 3 - Modalità e tempi di svolgimento dell’incarico' },
    { t: 'par', s: 'Le parti convengono che:' },
    { t: 'voce', l: 'a)', s: 'nel rispetto del codice deontologico, il Geometra prima di proseguire l’esecuzione di prestazioni oggetto di incarico conferito ad un altro collega, dovrà preventivamente informare lo stesso;' },
    { t: 'voce', l: 'b)', s: 'il Geometra non ha l’obbligo di risultato riguardo alle istanze da lui presentate alla Pubblica Amministrazione nell’interesse del committente;' },
    { t: 'voce', l: 'c)', s: 'le prestazioni di cui all’articolo precedente non sono richieste con carattere d’urgenza;' },
    { t: 'voce', l: 'd)', s: 'eventuali impedimenti derivanti da situazioni non conosciute che si dovessero verificare durante l’espletamento dell’incarico non saranno attribuibili ad una o ad entrambe le parti;' },
    { t: 'voce', l: 'e)', s: `il Geometra informa di aver stipulato assicurazione per la responsabilità civile contro i rischi derivanti dall’esercizio dell’attività professionale, con polizza n. ${p.numero}, compagnia assicuratrice ${p.compagnia}, dalle ore 24 del ${it(p.dal)} alle ore 24 del ${it(p.al)}, massimale ${p.massimale} €.` },
    { t: 'art', s: 'Art. 4 - Obblighi del Geometra' },
    { t: 'par', s: 'Con l\'assunzione dell\'incarico il Geometra si impegna a prestare la propria opera usando la diligenza richiesta dalla natura dell\'attività da esercitare, dalle leggi e dalle norme deontologiche della professione del geometra.' },
    { t: 'par', s: 'Il Geometra, ai sensi dell\'art. 2235 c.c., custodisce la documentazione fornita dal Committente per il tempo strettamente necessario all’espletamento dell’incarico (salvo diversi accordi con il Committente) e per quello ulteriore eventualmente previsto dalla legge.' },
    { t: 'art', s: 'Art. 5 - Obblighi del Committente' },
    { t: 'par', s: 'Durante lo svolgimento delle prestazioni professionali il Committente si impegna:' },
    { t: 'voce', l: 'a)', s: 'a fornire al Geometra tutti i dati ed i documenti in suo possesso relativi all\'incarico in relazione all’incompletezza o non veridicità dei quali il Geometra è esonerato da ogni responsabilità per mancata o tardiva esecuzione del mandato dovuta a ritardo, incuria o inerzia da parte del Committente;' },
    { t: 'voce', l: 'b)', s: 'a comunicare formalmente al Geometra qualsiasi fatto o circostanza o variazione, la cui conoscenza possa risultare utile e inerente all’incarico conferito' },
    { t: 'art', s: 'Art. 6 - Compensi e modalità di pagamento' },
    { t: 'par', s: 'Per le prestazioni di cui sopra riportate, l’onorario spettante al Geometra, il contributo dovuto alla Cassa di Previdenza ed Assistenza Geometri, le spese e le modalità di pagamento sono stabilite su apposito preventivo firmato da entrambi le parti.' },
    { t: 'art', s: 'Art. 7 - Modalità specifiche di esecuzione dell’incarico' },
    { t: 'par', s: 'Il Committente autorizza espressamente fin da ora il Geometra all’utilizzo, a sua discrezione e nei limiti delle loro competenze, anche di tecnici e collaboratori interni del suo studio per lo svolgimento di compiti inerenti alle prestazioni convenute.' },
    { t: 'art', s: 'Art. 8 - Recesso' },
    { t: 'par', s: 'Il Committente può recedere dal presente contratto in qualsiasi momento, revocando il mandato conferito, senza alcun obbligo di motivazione. In tal caso, il Committente sarà comunque tenuto a rimborsare al Geometra le spese sostenute ed a pagare il compenso dovuto per l’opera già svolta.' },
    { t: 'par', s: 'Il Geometra può recedere dal presente contratto per giusta causa; in tale circostanza, egli ha diritto al rimborso delle spese sostenute ed all’onorario per l’opera svolta.' },
    { t: 'par', s: 'Il diritto di recedere dal presente contratto deve essere esercitato dal Geometra dando comunicazione per iscritto, a mezzo raccomandata a/r o mediante altra modalità legalmente riconosciuta, con un preavviso di 30 giorni.' },
    { t: 'art', s: 'Art. 9 - Varie' },
    { t: 'par', s: 'Il Geometra dichiara di non trovarsi, per l\'espletamento dell\'incarico, in alcuna condizione di incompatibilità ai sensi delle disposizioni di legge.' },
    { t: 'art', s: 'Art. 10 - Dichiarazione del Committente sulla conoscenza delle modalità di svolgimento dell’incarico professionale affidato al Geometra' },
    { t: 'par', s: 'Il Committente afferma di essere stato reso edotto dal Geometra, con dichiarazioni verbali comprensibili e dettagliate, di aver compreso l’entità delle procedure e degli adempimenti necessari per conseguire il risultato.' },
  ];
};

const M = 16, W = 210, LARG = W - 2 * M, FONDO = 284, FONDO_PIEDE = 252, RIGA = 4.4;
export const creaPdfLettera = async (d: DatiLettera) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let logo = '';
  try { logo = await caricaLogo(); } catch { /* senza logo */ }
  const carta = () => { intestazioneSu(doc, logo); return 55; };
  let y = carta();
  const spazio = (h: number) => { if (y + h > FONDO) { doc.addPage(); y = carta(); } };
  const scrivi = (s: string, x: number, w: number, stile: string, align: 'justify' | 'left' | 'center' = 'justify') => {
    doc.setFont('helvetica', stile).setFontSize(10).setTextColor(0, 0, 0);
    const righe = doc.splitTextToSize(pulisciTesto(s), w) as string[];
    righe.forEach((r, i) => {
      spazio(RIGA);
      const ultima = i === righe.length - 1;
      if (align === 'center') doc.text(r, W / 2, y, { align: 'center' });
      else doc.text(r, x, y, ultima || align === 'left' ? {} : { align: 'justify', maxWidth: w });
      y += RIGA;
    });
    return righe;
  };
  const sottolinea = (righe: string[], x: number, centro = false) => righe.forEach((r, i) => {
    const w = doc.getTextWidth(r), yy = y - (righe.length - i) * RIGA + 0.9, x0 = centro ? W / 2 - w / 2 : x;
    doc.setLineWidth(0.2).line(x0, yy, x0 + w, yy);
  });
  testo(d).forEach((b) => {
    if (b.t === 'titolo') { sottolinea(scrivi(b.s, M, LARG, 'bolditalic', 'center'), M, true); y += 3; }
    else if (b.t === 'centro') { y += 1.5; sottolinea(scrivi(b.s, M, LARG, 'bold', 'center'), M, true); y += 1.5; }
    else if (b.t === 'art') { y += 2.5; spazio(RIGA * 3); sottolinea(scrivi(b.s, M, LARG, 'bolditalic', 'left'), M); }
    else if (b.t === 'voce') { spazio(RIGA); doc.setFont('helvetica', 'normal').text(b.l!, M + 3, y); scrivi(b.s, M + 9, LARG - 9, 'normal'); }
    else { scrivi(b.s, M, LARG, 'normal'); y += 1.2; }
  });
  const [a, m, g] = d.data.split('-');
  y += 4;
  if (y + 56 > FONDO_PIEDE) { doc.addPage(); y = carta(); }
  piedeSu(doc);
  scrivi(`${d.luogoCitta}, lì ${Number(g)} ${MESI[Number(m) - 1]} ${a}`, M, LARG, 'normal', 'left');
  y += 8; doc.setFont('helvetica', 'normal').setFontSize(12).text('FIRMA PER ACCETTAZIONE', W / 2, y, { align: 'center' });
  y += 12; doc.setFontSize(10).text('Il committente', W / 4 + 8, y, { align: 'center' }).text('Il professionista', (3 * W) / 4 - 8, y, { align: 'center' });
  y += 26; doc.setDrawColor(150, 150, 150).setLineWidth(0.2).line(W / 4 - 16, y, W / 4 + 32, y).line((3 * W) / 4 - 32, y, (3 * W) / 4 + 16, y);
  return doc;
};

export const stampaLettera = async (l: Lettera) => (await creaPdfLettera(l.dati)).save(`${nomeFileLettera(l.dati.nome || l.destinatario)}.pdf`);
export const apriLettera = async (l: Lettera) => window.open((await creaPdfLettera(l.dati)).output('bloburl'), '_blank');
