import { jsPDF } from 'jspdf';
import { supabase } from '../services/supabase';
import { cfg } from '../services/impostazioni';
import { caricaLogo, intestazioneSu, piedeSu, pulisciTesto, studio } from './preventivoPdf';
import { nomeFileLettera, soggetti, titoloDestinatario } from './saluto';
import type { Preventivo } from './preventivi';

export interface Polizza { numero: string; compagnia: string; dal: string; al: string; massimale: string }
export interface Soggetto {
  titolo: string; nome: string; nascitaCitta: string; nascitaProv: string; nascitaData: string; cf: string; piva: string;
  sedeCitta: string; sedeProv: string; sedeIndirizzo: string; qualita: string;
}
export interface DatiLettera {
  data: string; luogoCitta: string; luogoIndirizzo: string; committenti: Soggetto[];
  immCitta: string; immProv: string; immIndirizzo: string; prestazioni: string; polizza: Polizza; modello?: Blocco[];
}
export interface Lettera { id?: number; created_at?: string; data: string; destinatario: string; preventivo_id: number | null; dati: DatiLettera }

const oggi = () => new Date().toISOString().slice(0, 10);
// «proprietario» / «proprietaria» secondo il titolo, se non è stata scritta un'altra qualità
export const qualitaPer = (titolo: string, attuale = '') => (!attuale.trim() || /^proprietari[oa]$/i.test(attuale.trim()) ? (titolo === 'Sig.' ? 'proprietario' : 'proprietaria') : attuale);
export const soggettoVuoto = (nome = '', titolo = 'Sig.'): Soggetto => ({
  titolo, nome, nascitaCitta: '', nascitaProv: '', nascitaData: '', cf: '', piva: '', sedeCitta: '', sedeProv: '', sedeIndirizzo: '', qualita: qualitaPer(titolo),
});
export const letteraVuota = (): DatiLettera => ({
  data: oggi(), luogoCitta: 'San Mauro Torinese', luogoIndirizzo: 'Via Monte Grappa n° 10', committenti: [soggettoVuoto()],
  immCitta: '', immProv: '', immIndirizzo: '', prestazioni: '', polizza: { ...cfg().polizza },
});

// Lettere salvate col vecchio formato (un solo committente nei campi piatti)
export const normalizzaDati = (d: DatiLettera): DatiLettera => {
  if (Array.isArray(d.committenti)) return d;
  const v = d as unknown as Soggetto;
  return { ...d, committenti: [{ ...soggettoVuoto(), ...Object.fromEntries(Object.keys(soggettoVuoto()).map((k) => [k, (v as unknown as Record<string, string>)[k] || ''])) } as Soggetto] };
};

const genere = (nome: string) => (titoloDestinatario(nome) === 'Sig.ra' ? 'Sig.ra' : 'Sig.');
export const daPreventivo = (d: DatiLettera, p: Preventivo): DatiLettera => {
  const nomi = soggetti(p.cliente || '');
  const soc = titoloDestinatario(p.cliente || '') === 'Spett.le';
  const base = { sedeIndirizzo: p.indirizzo_cliente || '', sedeCitta: p.citta_cliente || '', sedeProv: p.provincia_cliente || '' };
  const grezzo = (p.codice_fiscale_cliente || '').toUpperCase();
  const cfs = grezzo.match(/[A-Z0-9]{16}/g) || [];
  const committenti = (nomi.length ? nomi : ['']).map((n, i) => ({ ...soggettoVuoto(n, soc ? 'Spett.le' : genere(n)), ...base, cf: cfs[i] || (i === 0 && !cfs.length ? grezzo.trim() : '') }));
  return {
    ...d, committenti, immIndirizzo: p.indirizzo_immobile || d.immIndirizzo, immCitta: p.citta_immobile || d.immCitta,
    prestazioni: elencoPrestazioni((p.voci || []).map((v) => formattaPrestazione(v.descrizione)).filter(Boolean)) || d.prestazioni,
  };
};

// Una prestazione da sola; dalla seconda in su virgole e « e » prima dell'ultima, senza virgola davanti
export const elencoPrestazioni = (v: string[]) => (v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} e ${v[v.length - 1]}`);

// Ultimi dati noti di un committente dalle lettere precedenti
export const datiNoti = async (nome: string): Promise<Partial<Soggetto>> => {
  const n = nome.trim().toLowerCase();
  if (n.length < 3) return {};
  const { data } = await supabase.from('lettere_incarico').select('dati').ilike('destinatario', `%${n}%`).order('created_at', { ascending: false }).limit(5);
  for (const r of data || []) {
    const s = normalizzaDati((r as { dati: DatiLettera }).dati).committenti.find((c) => c.nome.trim().toLowerCase() === n);
    if (s) { const { titolo: _t, nome: _n, ...resto } = s; return resto; }
  }
  return {};
};

// Dal codice fiscale: comune, provincia (se italiana), data di nascita e sesso
export const daCodiceFiscale = async (cf: string): Promise<Partial<Soggetto> | null> => {
  if (!/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(cf)) return null;
  const { CodiceFiscale } = await import('codice-fiscale-js');
  if (!CodiceFiscale.check(cf)) return null;
  try {
    const x = CodiceFiscale.computeInverse(cf);
    return { nascitaCitta: capitalizza(accenta(x.birthplace)), nascitaProv: x.birthplaceProvincia === 'EE' ? '' : x.birthplaceProvincia, nascitaData: x.birthday, titolo: x.gender === 'F' ? 'Sig.ra' : 'Sig.' };
  } catch { return null; }
};
export const nataAllEstero = (cf: string) => cf.length === 16 && cf[11] === 'Z';
// Codice fiscale valido (per le società anche 11 cifre)
export const validaCodiceFiscale = async (cf: string, societa = false) => (societa && /^\d{11}$/.test(cf)) || !!(await daCodiceFiscale(cf));

// Nell'elenco dei comuni le lettere accentate finali sono scritte con l'apostrofo (CANTU')
const accenta = (s: string) => s.replace(/([AEIOU])'(?=\s|$)/gi, (_, v: string) => ({ a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù' } as Record<string, string>)[v.toLowerCase()]);
const normComune = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").toUpperCase().replace(/\s+/g, ' ').trim().replace(/'$/, '');
// Provincia di un comune italiano attivo; vuota se il nome non esiste o è ambiguo
export const provinciaDi = async (citta: string) => {
  const n = normComune(citta);
  if (n.length < 2) return '';
  const { COMUNI } = await import('codice-fiscale-js/src/lista-comuni.js');
  const prov = new Set(COMUNI.filter((c) => c[3] === 1 && normComune(c[2]) === n).map((c) => c[1]));
  return prov.size === 1 ? [...prov][0] : '';
};

const SIGLE: Record<string, string> = {
  CILAS: 'comunicazione inizio lavori asseverata per il superbonus', CILA: 'comunicazione inizio lavori asseverata', CIL: 'comunicazione inizio lavori',
  SCIA: 'segnalazione certificata di inizio attività', SCA: 'segnalazione certificata di agibilità', PDC: 'permesso di costruire', DIA: 'denuncia di inizio attività',
  DOCFA: 'aggiornamento catasto dei fabbricati', PREGEO: 'aggiornamento catastale dei terreni', APE: 'attestato di prestazione energetica', AQE: 'attestato di qualificazione energetica',
  CDU: 'certificato di destinazione urbanistica', SUE: 'sportello unico per l’edilizia', SUAP: 'sportello unico per le attività produttive', CSE: 'coordinamento della sicurezza in fase di esecuzione',
  CSP: 'coordinamento della sicurezza in fase di progettazione', DL: 'direzione lavori', PSC: 'piano di sicurezza e coordinamento', IMU: 'imposta municipale propria',
};
// Prestazioni dal preventivo: tutto minuscolo, sigle sostituite dalla dicitura per esteso
export const formattaPrestazione = (s: string) => {
  const senzaSigle = s.trim()
    .replace(/\s*\((?:[A-Z]\.?){2,}\)/g, '')
    .replace(/\b(?:[A-Z]\.){2,}(?![A-Za-z])|\b[A-Z]{2,}\b/g, (m) => SIGLE[m.replace(/\./g, '')] ?? m.replace(/\./g, ''));
  return senzaSigle.toLowerCase().replace(/\s+/g, ' ').replace(/[\s.;]+$/, '');
};

// Campi obbligatori mancanti, come chiavi "0.nome" o "immCitta"
export const campiMancanti = (d: DatiLettera) => {
  const out: string[] = [];
  d.committenti.forEach((s, i) => {
    const soc = s.titolo === 'Spett.le';
    const req: (keyof Soggetto)[] = ['titolo', 'nome', 'cf', 'sedeCitta', 'sedeProv', 'sedeIndirizzo', 'qualita'];
    if (!soc) req.push('nascitaCitta', 'nascitaData', ...(nataAllEstero(s.cf) ? [] : ['nascitaProv' as const]));
    req.forEach((k) => { if (!s[k].trim()) out.push(`${i}.${k}`); });
  });
  (['immCitta', 'immProv', 'immIndirizzo', 'prestazioni'] as const).forEach((k) => { if (!d[k].trim()) out.push(k); });
  return out;
};

const PICCOLE = new Set(['di', 'del', 'della', 'dello', 'dei', 'degli', 'delle', 'da', 'dal', 'dalla', 'e', 'ed', 'al', 'alla', 'allo', 'ai', 'agli', 'alle', 'in', 'nel', 'nella', 'sul', 'sulla', 'n°', 'n.', 'snc', 'sul']);
const ROMANO = /^(x{1,3}(ix|iv|v?i{0,3})|ix|iv|v?i{1,3}|v)$/i;
// Nomi propri, città e indirizzi: iniziali maiuscole, preposizioni minuscole
export const capitalizza = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase().split(' ').map((w, i) => {
  if (i > 0 && PICCOLE.has(w)) return w;
  if (ROMANO.test(w) && w.length > 1) return w.toUpperCase();
  return w.replace(/(^|['’\-.(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}).join(' ');

const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const UNITA = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove'];
const DECINE = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
const sotto100 = (n: number): string => {
  if (n < 20) return UNITA[n];
  const d = DECINE[Math.floor(n / 10)], u = n % 10;
  if (!u) return d;
  return (u === 1 || u === 8 ? d.slice(0, -1) : d) + (u === 3 ? 'tré' : UNITA[u]);
};
const sotto1000 = (n: number): string => {
  const c = Math.floor(n / 100), r = n % 100;
  if (!c) return r ? sotto100(r) : '';
  const cento = c === 1 ? 'cento' : `${UNITA[c]}cento`;
  if (!r) return cento;
  const resto = sotto100(r);
  return (Math.floor(r / 10) === 8 || r === 8 ? cento.slice(0, -1) : cento) + resto;
};
// Numero in lettere (fino a 9999), es. 2026 → duemilaventisei
export const inLettere = (n: number) => {
  const m = Math.floor(n / 1000), r = n % 1000;
  const migliaia = !m ? '' : m === 1 ? 'mille' : `${sotto100(m)}mila`;
  return migliaia + sotto1000(r) || 'zero';
};
const numerica = (s: string) => s.split('-').reverse().join('/');
const giornoInLettere = (g: number) => (g === 1 ? 'primo' : inLettere(g));
// Primo paragrafo: «quattordici», «duemilaventisei»; altrove la data resta GG/MM/AAAA come nel modello originale
const cifre = (s: string) => (s ? numerica(s) : '__/__/____');
const lunga = (s: string) => { const [a, m, g] = s.split('-'); return `${Number(g)} ${MESI[Number(m) - 1]} ${a}`; };
const pr = (p: string) => (p.trim() ? ` (${p.trim().toUpperCase()})` : '');
const vuoto = (s: string, segnaposto = '______') => s.trim() || segnaposto;
const ARTICOLO: Record<string, string> = { 'Sig.': 'Il Sig.', 'Sig.ra': 'La Sig.ra', 'Spett.le': 'La società' };

const persona = (s: Soggetto) => {
  const soc = s.titolo === 'Spett.le', f = s.titolo === 'Sig.ra';
  const parti = [`${ARTICOLO[s.titolo] || 'Il Sig.'} ${capitalizza(vuoto(s.nome, '__________'))}`];
  if (!soc) parti.push(`${f ? 'nata' : 'nato'} in ${capitalizza(vuoto(s.nascitaCitta))}${pr(s.nascitaProv)} il ${cifre(s.nascitaData)}`);
  parti.push(`C.F. ${vuoto(s.cf.toUpperCase(), '________________')}`);
  if (s.piva.trim()) parti.push(`P.IVA ${s.piva.trim()}`);
  parti.push(`${soc ? 'con sede legale in' : 'residente in'} ${capitalizza(vuoto(s.sedeCitta))}${pr(s.sedeProv)}, ${capitalizza(vuoto(s.sedeIndirizzo))}`);
  return parti.join(', ');
};
// Un committente: un solo paragrafo con qualifica e immobile; più committenti: un paragrafo ciascuno, poi l'immobile
const denominazione = (cc: Soggetto[]) => {
  const femm = (s: Soggetto) => s.titolo !== 'Sig.';
  if (cc.length === 1) return femm(cc[0]) ? 'denominata' : 'denominato';
  return cc.every(femm) ? 'denominate' : 'denominati';
};
export const CHIUSURA_SINGOLO = 'dell’immobile sito in {immobile}, di seguito {denominato} “Committente”;';
export const CHIUSURA_PIU = 'relativamente all’immobile sito in {immobile}, di seguito {denominato} “Committente”.';
// Testo predefinito precedente, col plurale «Committenti»: si usa quello nuovo
const CHIUSURA_PIU_VECCHIA = 'relativamente all’immobile sito in {immobile}, di seguito {denominato} “Committenti”.';
export const chiusuraPiu = (l = '') => (!l.trim() || l.trim() === CHIUSURA_PIU_VECCHIA ? CHIUSURA_PIU : l.trim());
const qual = (s: Soggetto) => vuoto(s.qualita.trim().toLowerCase(), 'proprietario');
const blocchiCommittenti = (d: DatiLettera, b: Blocco, riempi: (s: string) => string): Blocco[] => (d.committenti.length === 1
  ? [{ t: 'par', s: `${persona(d.committenti[0])}, in qualità di ${qual(d.committenti[0])} ${riempi(b.s.trim() || CHIUSURA_SINGOLO)}` }]
  : [...d.committenti.flatMap((s, i) => [
    ...(i ? [{ t: 'spazio' as const, s: '' }] : []),
    { t: 'riga' as const, s: `${persona(s)}, in qualità di ${qual(s)},` },
  ]), { t: 'spazio', s: '' }, { t: 'par', s: riempi(chiusuraPiu(b.l)) }]);

export type TipoBlocco = 'titolo' | 'centro' | 'art' | 'par' | 'voce' | 'committenti' | 'riga' | 'spazio';
export interface Blocco { t: TipoBlocco; s: string; l?: string }
export const SEGNAPOSTO: [string, string][] = [
  ['{giorno}', 'giorno della lettera in lettere'], ['{mese}', 'mese della lettera'], ['{anno}', 'anno in lettere'], ['{data}', 'data GG/MM/AAAA'],
  ['{luogo_citta}', 'città dello studio'], ['{luogo_indirizzo}', 'indirizzo dello studio'], ['{immobile}', 'città (PR), indirizzo dell’immobile'],
  ['{denominato}', '«denominato», «denominata», «denominati» o «denominate»'], ['{prestazioni}', 'prestazioni richieste'], ['{polizza_numero}', 'numero polizza'],
  ['{polizza_compagnia}', 'compagnia'], ['{polizza_dal}', 'inizio polizza'], ['{polizza_al}', 'fine polizza'], ['{polizza_massimale}', 'massimale'],
];
export const MODELLO_PREDEFINITO: Blocco[] = [
    { t: 'titolo', s: 'SCRITTURA PRIVATA PER IL CONFERIMENTO DELL’INCARICO PROFESSIONALE' },
    { t: 'par', s: 'Il giorno {giorno} del mese di {mese} dell’anno {anno} ({data}), presso i locali siti in {luogo_citta}, {luogo_indirizzo}, con la presente scrittura privata, da valere ad ogni effetto di legge,' },
    { t: 'centro', s: 'TRA' },
    { t: 'committenti', s: CHIUSURA_SINGOLO, l: CHIUSURA_PIU },
    { t: 'centro', s: 'ED' },
    { t: 'par', s: 'Il Geom. Andrea Zucaro, nato a Torino il 10/04/2000, C.F. ZCRNDR00D10L219O, P.IVA 12658470013, iscritto al Collegio dei Geometri e dei Geometri Laureati di Torino e Provincia, al n. 10347, di seguito denominato “Geometra”.' },
    { t: 'art', s: 'Art. 1 - Conferimento ed oggetto dell’incarico' },
    { t: 'par', s: 'Il committente conferisce incarico professionale al Geometra di svolgere le prestazioni necessarie per “{prestazioni}”.' },
    { t: 'art', s: 'Art. 2 - Accettazione dell’incarico professionale' },
    { t: 'par', s: 'Il Geometra accetta l’incarico professionale garantendo la qualità della prestazione nell’esclusivo interesse del Committente.' },
    { t: 'art', s: 'Art. 3 - Modalità e tempi di svolgimento dell’incarico' },
    { t: 'par', s: 'Le parti convengono che:' },
    { t: 'voce', l: 'a)', s: 'nel rispetto del codice deontologico, il Geometra prima di proseguire l’esecuzione di prestazioni oggetto di incarico conferito ad un altro collega, dovrà preventivamente informare lo stesso;' },
    { t: 'voce', l: 'b)', s: 'il Geometra non ha l’obbligo di risultato riguardo alle istanze da lui presentate alla Pubblica Amministrazione nell’interesse del committente;' },
    { t: 'voce', l: 'c)', s: 'le prestazioni di cui all’articolo precedente non sono richieste con carattere d’urgenza;' },
    { t: 'voce', l: 'd)', s: 'eventuali impedimenti derivanti da situazioni non conosciute che si dovessero verificare durante l’espletamento dell’incarico non saranno attribuibili ad una o ad entrambe le parti;' },
    { t: 'voce', l: 'e)', s: 'il Geometra informa di aver stipulato assicurazione per la responsabilità civile contro i rischi derivanti dall’esercizio dell’attività professionale, con polizza n. {polizza_numero}, compagnia assicuratrice {polizza_compagnia}, dalle ore 24 del {polizza_dal} alle ore 24 del {polizza_al}, massimale {polizza_massimale} €.' },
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

export const modelloAttuale = (): Blocco[] => (cfg().lettere.modello.length ? cfg().lettere.modello : MODELLO_PREDEFINITO);
const testo = (d: DatiLettera): Blocco[] => {
  const [a, m, g] = d.data.split('-');
  const p = d.polizza;
  const valori: Record<string, string> = {
    giorno: giornoInLettere(Number(g)), mese: MESI[Number(m) - 1], anno: inLettere(Number(a)), data: numerica(d.data),
    luogo_citta: capitalizza(d.luogoCitta), luogo_indirizzo: capitalizza(d.luogoIndirizzo),
    immobile: `${capitalizza(vuoto(d.immCitta))}${pr(d.immProv)}, ${capitalizza(vuoto(d.immIndirizzo))}`,
    denominato: denominazione(d.committenti), prestazioni: vuoto(d.prestazioni, '__________'),
    polizza_numero: p.numero, polizza_compagnia: p.compagnia, polizza_dal: cifre(p.dal), polizza_al: cifre(p.al), polizza_massimale: p.massimale,
  };
  const riempi = (s: string) => s.replace(/\{(\w+)\}/g, (x, k: string) => valori[k] ?? x);
  const out: Blocco[] = [];
  const modello = d.modello?.length ? d.modello : MODELLO_PREDEFINITO;
  let salta = -1;
  modello.forEach((b, i) => {
    if (i === salta) return;
    if (b.t !== 'committenti') { out.push({ ...b, s: riempi(b.s) }); return; }
    out.push(...blocchiCommittenti(d, b, riempi));
    // La vecchia riga dell'immobile ora è compresa nel paragrafo dei committenti
    if (modello[i + 1]?.t === 'par' && modello[i + 1].s.includes('{immobile}') && /^relativamente/i.test(modello[i + 1].s.trim())) salta = i + 1;
  });
  return out;
};

const M = 16, W = 210, LARG = W - 2 * M, FONDO = 284, FONDO_PIEDE = 258, RIGA = 4.4;
export const creaPdfLettera = async (dati: DatiLettera, firmaDigitale = false) => {
  const d = normalizzaDati(dati);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let logo = '';
  try { logo = await caricaLogo(); } catch { /* senza logo */ }
  intestazioneSu(doc, logo);
  let y = 55;
  const nuovaPagina = () => { doc.addPage(); y = 20; };
  const spazio = (h: number) => { if (y + h > FONDO) nuovaPagina(); };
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
  const tieniInsieme = (s: string, w: number) => { doc.setFont('helvetica', 'normal').setFontSize(10); const n = (doc.splitTextToSize(pulisciTesto(s), w) as string[]).length; if (n <= 5) spazio(n * RIGA); };
  testo(d).forEach((b) => {
    if (b.t === 'voce') tieniInsieme(b.s, LARG - 9);
    else if (b.t === 'par' || b.t === 'riga') tieniInsieme(b.s, LARG);
    if (b.t === 'titolo') { sottolinea(scrivi(b.s, M, LARG, 'bolditalic', 'center'), M, true); y += 3; }
    else if (b.t === 'centro') { y += 1.5; sottolinea(scrivi(b.s, M, LARG, 'bold', 'center'), M, true); y += 1.5; }
    else if (b.t === 'art') { y += 2.5; spazio(RIGA * 3); sottolinea(scrivi(b.s, M, LARG, 'bolditalic', 'left'), M); }
    else if (b.t === 'voce') { spazio(RIGA); doc.setFont('helvetica', 'normal').text(b.l!, M + 3, y); scrivi(b.s, M + 9, LARG - 9, 'normal'); }
    else if (b.t === 'riga') scrivi(b.s, M, LARG, 'normal');
    else if (b.t === 'spazio') y += 3;
    else if (b.t !== 'committenti') { scrivi(b.s, M, LARG, 'normal'); y += 1.2; }
  });
  y += 4;
  if (y + 56 + (d.committenti.length - 1) * 14 > FONDO_PIEDE) nuovaPagina();
  piedeSu(doc);
  scrivi(`${capitalizza(d.luogoCitta)}, lì ${lunga(d.data)}`, M, LARG, 'normal', 'left');
  y += 8; doc.setFont('helvetica', 'bold').setFontSize(12).text('FIRMA PER ACCETTAZIONE', W / 2, y, { align: 'center' });
  y += 12; doc.setFont('helvetica', 'normal').setFontSize(10).text(d.committenti.length > 1 ? 'I committenti' : 'Il committente', W / 4 + 8, y, { align: 'center' }).text('Il professionista', (3 * W) / 4 - 8, y, { align: 'center' });
  const firme = Math.max(1, d.committenti.length);
  doc.setDrawColor(150, 150, 150).setLineWidth(0.2);
  for (let i = 0; i < firme; i++) doc.line(W / 4 - 16, y + 26 + i * 14, W / 4 + 32, y + 26 + i * 14);
  if (firmaDigitale) {
    doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(0, 0, 0).text('Firmato digitalmente', (3 * W) / 4 - 8, y + 20, { align: 'center' });
    doc.setFont('helvetica', 'bold').setFontSize(9).text(studio().firma, (3 * W) / 4 - 8, y + 24.5, { align: 'center' });
  } else doc.line((3 * W) / 4 - 32, y + 26, (3 * W) / 4 + 16, y + 26);
  return doc;
};

export const nomiDestinatari = (d: DatiLettera) => normalizzaDati(d).committenti.map((c) => capitalizza(c.nome)).filter(Boolean).join('\n');
export const stampaLettera = async (l: Lettera, firmaDigitale = false) => (await creaPdfLettera(l.dati, firmaDigitale)).save(`${nomeFileLettera(nomiDestinatari(l.dati) || l.destinatario)}.pdf`);
export const anteprimaLettera = async (dati: DatiLettera) => window.open((await creaPdfLettera(dati)).output('bloburl'), '_blank');
