# Smart-Geo – PRD

## Original problem statement
"ho già un gestionale e lo voglio importare qui per usare quello come base e modificarlo"
Repository: https://github.com/andreazucaro10/smart-geo.git (pubblico)

## Architecture
- Frontend: React 18 + TypeScript + Vite + Tailwind + Zustand, in /app/frontend (servito da supervisor con `yarn start` -> vite su 0.0.0.0:3000)
- Backend/DB: Supabase esterno dell'utente (Postgres + Auth + Realtime), configurato via VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY in /app/frontend/.env
- /app/backend (FastAPI) non usato dal gestionale
- Node 20: yarn usa --ignore-engines (.yarnrc) per @supabase/supabase-js

## User personas
- Geometra / studio di geometri che gestisce pratiche, APE, contabilità, scadenze, rubrica

## Core requirements (static)
- Dashboard, Comune/Catasto, APE, Varie, Contabilità, Spese, Planner, Rubrica, Parametri, Login

## What's been implemented
- 2026-10-20: Avviso al salvataggio pratica: se un proprietario compilato non è in rubrica e la casella non è spuntata, finestra "Aggiungere in rubrica?" (components/ConfermaRubrica.tsx)
- 2026-10-20: Form pratiche: checkbox "Aggiungi Proprietario 1/2 in rubrica" (default non spuntate); il contatto va in rubrica solo se spuntato
- 2026-10-20: Sincronizzazione una tantum rubrica: aggiunti 151 contatti da Comune/Catasto, APE e Varie, 1 completato; colonna rubrica.telefono allargata a VARCHAR(100) (prima 20: i numeri lunghi facevano fallire il salvataggio in rubrica)
- 2026-10-20: Spese: voce automatica "Tasse maturate nell'anno X (da Contabilità)" = totale tasse fatture dell'anno, per anno corrente e futuri; sincronizzata al caricamento di Contabilità e Spese (utils/tasseSync.ts); importo/descrizione non modificabili a mano
- 2026-10-20: Logo AZ anche nella pagina di accesso e come favicon
- 2026-10-20: Sidebar: brand "Andrea Zucaro" / "Geometra" con logo AZ (public/logo-az.png, fornito dal cliente); voci "Pratiche comunali e catastali" e "Rubrica"
- 2026-10-21: Spese: "1°/2° acconto tasse maturate nell'anno X" automatici = 50% del totale tasse dell'anno X-1, solo dal 2027 (per scelta del cliente gli acconti 2026 restano 533 € manuali); le voci 2027 vengono create già nel 2026 e seguono le tasse 2026
- 2026-10-21: Spese: "Saldo tasse maturate nell'anno X" ora sincronizzato con il totale tasse annuo di Contabilità (sostituisce ed elimina la voce "Tasse maturate nell'anno X (da Contabilità)")
- 2026-10-21: Spese: anche "Contributo integrativo maturato nell'anno X" sincronizzato automaticamente con il totale cassa geometri delle fatture dell'anno (anno corrente e futuri), etichetta Automatica e importo non modificabile
- 2026-10-21: Pulizia dati omaggio (nuovo DB): tolti acconto/saldo dalle Varie e Comune/Catasto in omaggio e pagamento dalle APE in omaggio
- 2026-10-21: Comune/Catasto, APE, Varie: 1000 pratiche per pagina di default (opzioni fino a 1000, nuove chiavi localStorage *-records-per-page-v2); filtri Pagato/Acconto/Saldato escludono le pratiche omaggio
- 2026-10-21: Pagamento/omaggio esteso: Varie = colonna unica Pagamento (cerchio a 3 stati come Comune/Catasto) + filtro a tendina; APE = colonna Omaggio rimossa, Pagamento mostra "OMAGGIO" grigio per pratiche omaggio, filtro a tendina Tutti/Pagato/Da pagare (components/FiltroSelect.tsx)
- 2026-10-21: Comune/Catasto: filtri delle colonne Comune, Catasto e Fine lavori trasformati in menu a tendina (Tutti / Completato / Non completato) con lo stesso stile degli altri filtri
- 2026-10-21: Comune/Catasto: colonne Acconto e Saldo unite in "Pagamento" (stesso aspetto dei flag: grigio con X = da pagare, metà verde = acconto, verde con spunta = saldo; clic per passare allo stato successivo) con filtro Tutti/Da pagare/Acconto/Saldato; pratiche omaggio mostrano la scritta grigia "OMAGGIO" (components/PagamentoToggle.tsx)
- 2026-10-21: Comune/Catasto: rimossa colonna Omaggio; nelle pratiche omaggio le celle Acconto/Saldo mostrano un'etichetta "Omaggio" (non cliccabile); omaggio si imposta dal form; filtro rapido "Omaggio" in alto invariato
- 2026-10-21: Contabilità: riga totale anno azzurro medio (signal-200, un tono sopra i totali mensili signal-100) con testo blu scuro in grassetto pesante (grassetto 700 rinforzato con text-stroke 0.5px, 15px) ("Totale anno X"); record per pagina default 300 (opzioni 10-500, nuova chiave localStorage contabilita_records_per_page_v2)
- 2026-10-21: Contabilità: righe "Totale mese" più evidenti (fondo blu, bordo sinistro e bordi più marcati)
- 2026-10-21: Varie: elenco ordinato per stato secondo stati_varie.ordinamento (Da fare, In istruttoria, In attesa, Completata, Saltata), poi per data creazione (più recenti prima)
- 2026-10-21: Comune/Catasto: elenco ordinato per stato secondo stati_generali.ordinamento (Da fare, In istruttoria, Lavori in corso, Lavori terminati, Completata, Saltata), poi per data creazione
- 2026-10-21: Comune/Catasto: pratiche "In istruttoria" non passano più in automatico a "Completata" quando si spuntano i flag (anche dal form)
- 2026-10-21: Pulizia dati: tolto Fine lavori da 49 pratiche Sanatoria/Tolleranze (solo nuovo DB)
- 2026-10-21: Database separato: schema public + dati + utenti auth copiati dal vecchio Supabase (jmpzkrmuzjawpvdepkve) al nuovo (abnjvrcsruixbfepbtgz, eu-west-1); conteggi verificati identici; .env punta al nuovo progetto. Il gestionale originale resta sul vecchio DB
- 2026-10-21: Fix duplicazione pratica Varie (escluso campo join registrazione_info dall'insert) + refresh elenco dopo duplicazione
- 2026-10-21: Ripristinato tema blu istituzionale (pre-monocromatico) in light e dark; barra laterale resta nera (classi neutral-* in Sidebar.tsx e .sidebar-item)
- 2026-10-20: Tema monocromatico bianco/nero/grigi (signal, topo, info e blue di Tailwind rimappati su grigi; dark mode con pulsanti chiari); menu: "Comune e Catasto", "Attestati di Prestazione Energetica"; committente non in grassetto in Comune/Catasto e Varie
- 2026-10-20: Restyling professionale: palette blu istituzionale + neutri slate (light/dark), font Manrope/IBM Plex caricati, sidebar con brand "Studio Tecnico" e sezioni Pratiche/Amministrazione/Configurazione, voci menu e titoli rinominati, login in card, favicon, avatar con iniziale, title HTML in italiano
- 2026-10-20: Eseguita migrazione mail2 su Supabase (comune_catasto, ape, varie)
- 2026-10-20: Form pratiche (Comune/Catasto, APE, Varie): riquadro "Proprietari e contatti" con Proprietario 1/Telefono 1/Email 1 e Proprietario 2/Telefono 2/Email 2 (nuovo campo mail2, autocomplete rubrica su entrambi). Richiede SQL add_mail2.sql su Supabase; mail2 inviato solo se valorizzato
- 2026-10-20: Varie: Proprietario, Indirizzo, Città, Stato, Tipo Incarico resi obbligatori
- 2026-10-20: Salvataggio pratica (Comune/Catasto, APE, Varie) sincronizza in rubrica Proprietario->telefono/mail e Proprietario 2->telefono2; contatti esistenti: completati solo i campi vuoti
- 2026-10-20: APE: Proprietà, Indirizzo, Città, Stato Registrazione resi obbligatori
- 2026-10-20: Comune/Catasto: Stato, Proprietà, Indirizzo, Città, Tipo Incarico resi obbligatori (insieme a Committente e Tipo Pratica)
- 2026-10-20: Rubrica, pulsante "Sincronizza dalle pratiche": importa in rubrica i nominativi (proprieta/proprieta2) di Comune/Catasto, APE e Varie, completa telefono/email/riferimento mancanti
- 2026-10-20: Colonna Omaggio in tabella Comune/Catasto (blocca e azzera Acconto/Saldo, anche nel form) e in APE (blocca e azzera Pagamento, anche nel form)
- 2026-10-20: Import del repo GitHub in /app/frontend, adattato vite (porta 3000, allowedHosts, HMR 443), typecheck OK, pagina login renderizza su preview
- 2026-10-21: Contabilità — totali mensili calcolati su tutte le fatture filtrate (non solo pagina); aliquota tasse per fattura = (onorario+bolli)×78%×5% per 2022–2026, ×15% dal 2027 (utils/aliquotaTasse.ts); riallineamento automatico tasse/guadagno netto delle fatture esistenti dal 2022 all'apertura di Contabilità; salvataggio usa i valori ricalcolati
- Acconti tasse automatici in Spese dal 2027 (50% tasse anno precedente); acconti 2026 manuali a 533 €
- 2026-10-21: Spese — acconti tasse dal 2027 nascosti finché non arriva il loro anno (restano nel DB e sincronizzati); tabella divisa in Costi fissi / Costi variabili (variabili = voci con "tasse" o "contributo integrativo") con subtotali
- 2026-10-21: Spese — campo DB scadenze.categoria ('fissi'|'variabili'), scelta nel form; costi fissi dell'anno precedente riproposti in automatico nell'anno in corso (utils/speseRicorrenti.ts); filtro Anno (anno = data scadenza); colonne Pronta/Pagamento sostituite da StatoPagamentoStepper (Da pagare → Pronta → Pagata, data pagamento automatica)
- 2026-10-21: Dashboard — avviso spese non pagate con scadenza entro 15 giorni (incluse già scadute), componente AvvisoScadenzeSpese
- 2026-10-21: Varie — Tipo incarico diventa menu a tendina (9 voci, ordine alfabetico); valori storici non in elenco restano mostrati in modifica
- 2026-10-21: Dati Varie — rinominato "Accesso gli atti" → "Accesso agli atti" (272) e "Accesso gli atti catasto" → "Accesso agli atti catasto" (6)
- 2026-10-21: Committente in Varie/APE/Comune-Catasto — menu a tendina (CommittenteSelect) con tutti i committenti già usati nelle 3 sezioni, ordine alfabetico, filtrabile, ammette nuovi nomi
- 2026-10-21: CommittenteSelect — esclusi dal menu: Avalon, Avvocato Racco, Studio Alfieri, Studio Bove, Tempocasa San Mauro, Yari (dati pratiche invariati)
- 2026-10-21: Dati — committenti unificati: Tempocasa San Mauro → Tempocasa San Mauro Torinese (202 varie), Cliente Privato → Cliente privato (9), Immocity → ImmoCity (7)
- 2026-10-21: Rubrica — uniti doppioni ANSALDI e BUFFA/BUFFA\; riferimenti committente allineati ai nomi unificati
- 2026-10-21: Città in Varie/APE/Comune-Catasto — stesso menu a tendina (CommittenteSelect campo="citta"); elenchi ricaricati a ogni apertura del form, quindi i nuovi valori salvati compaiono subito
- 2026-10-21: Dati città — CHIERI → Chieri (2), Ronco CA → Ronco Canavese (1); Indirizzo in Varie/APE/Comune-Catasto con menu a tendina (CommittenteSelect campo="indirizzo")
- 2026-10-21: Comune/Catasto — con Tipo incarico "Catasto" il Tipo pratica è disattivato, non obbligatorio e salvato vuoto
- 2026-10-21: Dati — rimosso tipo pratica dall'unica pratica con incarico "Catasto"
- 2026-10-21: Varie — 6 tipi incarico "… + APE" (Accesso agli atti, Definizione di condono, Modello unico istanza, Perizia, R.R.E., Voltura): alla creazione genera anche la pratica APE
- 2026-10-21: Dashboard rifatta con dati reali (utils/dashboardData.ts, components/dashboard/Widgets.tsx): avviso spese, 4 KPI cliccabili, fatturato mensile vs anno precedente, riepilogo fiscale, da incassare (completate senza saldo, no omaggi), ultime 8 pratiche, APE da registrare
- 2026-10-21: Parametri di sistema — sezione "Tipi di Incarico Pratiche Varie" (tabella tipi_incarico_varie con flag ape) per aggiungere/modificare/eliminare le voci; il menu Varie e la creazione automatica APE leggono da lì
- 2026-10-21: Parametri di sistema — sezione "Committenti" (tabella committenti_nascosti): nascondi/mostra nel menu a tendina e rinomina su tutte le pratiche + riferimento rubrica
- 2026-10-21: Dashboard semplificata — tolti riepilogo fiscale e i 3 elenchi; KPI con dettaglio per sezione (da fare, in istruttoria, da incassare) e onorario effettivo nel riquadro fatturato; ordine: da fare, istruttoria, da incassare, fatturato
- 2026-10-21: Dashboard — etichette sezioni come menu laterale, solo "Onorario" nel riquadro fatturato; filtro "Non pagate" in Comune/Catasto, Varie, APE esclude omaggi e saltate (APE: annullate)
- 2026-10-21: Mobile — Agenda settimanale con vista giorno per giorno su smartphone (linguette giorno trascinabili, pressione prolungata per trascinare, tocco per modificare, cestino sempre visibile); celle tabelle più compatte e titoli ridotti sotto 640px
- 2026-10-21: Spese automatiche — saldo tasse anno = tasse Contabilità − acconti dell'anno già pagati (min 0); contributo integrativo anno = 5% onorario dell'anno (versato l'anno dopo); acconti = 50% tasse anno precedente dal 2027 (2026 manuali 533 €)
- 2026-10-21: Spese — voci variabili automatiche create ogni anno con l'anno corretto nella descrizione e data di scadenza ereditata dalla stessa voce degli anni precedenti (default 30/06, 30/11, 30/09); saldo/contributo dell'anno precedente restano aggiornati durante l'anno di pagamento (dal 2026); costi fissi riproposti ogni anno
- 2026-10-23: Flag circolari (Comune/Catasto/Fine lavori, Pagamento APE, PagamentoToggle) con bordo marcato (border-2 ink-400 / topo-500) e icone più spesse
- 2026-10-23: PagamentoToggle — linea verticale di divisione nello stato acconto; icone flag leggermente più sottili
- 2026-10-23: Contorni cerchi flag 1.5px e linea divisoria acconto 1px
- 2026-10-23: Sezione Preventivi (/preventivi; tabelle preventivi con RLS per utente e prestazioni): prestazioni con onorario preimpostato in Parametri ("Prestazioni e onorari"), voci modificabili, calcolo spese interno nascosto (colonne Comune/Catasto/Regione/Varie/Tasse, nel PDF solo il totale), Cassa 5% + bollo 2 € oltre 77,47 €, stati Bozza/Inviato/Accettato/Rifiutato, PDF con jsPDF (utils/preventivoPdf.ts, segnaposto dati studio in STUDIO)
- 2026-10-23: Preventivi rifatti sul modello dell'utente: prestazioni con elenco "consistente in", cliente con indirizzo multiriga + CF + saluto, spese interne a colonne (Comune/Catasto/Regione/Varie + Tasse automatiche = (onorario+bollo)×78%×aliquota), spese al cliente arrotondate all'euro superiore, bollo modificabile (default 4 €), condizioni predefinite, PDF con logo centrato, tabella DESCRIZIONE/IMPORTO NETTO, TOTALE PRESTAZIONE, firma e piè di pagina con dati studio
- 2026-10-23: Preventivi — numero nascosto (resta interno), cliente dalla Rubrica, saluto Gentile Signore/Signora + testo fisso, email cliente tolta, oggetto automatico "prestazioni professionali relative all'immobile sito in città, via"
- 2026-10-23: Saluto automatico (utils/saluto.ts): "Gentile Sig./Sig.ra Nome" dedotto dal nome di battesimo (elenco nomi italiani; se c'è solo il cognome → Sig.), più soggetti (separati da " - ", ",", "e", "&", "/") → "Gentili Sig. A, B e C"; campo modificabile nel form. Aggiunte 6 prestazioni (C.I.L.A., S.C.I.A., S.C.I.A. alternativa al P.D.C., D.O.C.F.A., Accesso ai documenti amministrativi, A.P.E.) con onorario 0 — in attesa delle voci standard per ciascuna dall'utente
- 2026-10-23: Righe di default ("consistente in", 9 attività) impostate per C.I.L.A., S.C.I.A., S.C.I.A. alt. P.D.C. e nuovo "Permesso di costruire (P.D.C.)"; in Parametri → Prestazioni e onorari le righe sono elencate numerate e modificabili (una per riga); nel preventivo vengono inserite in automatico e restano modificabili
- 2026-10-23: Attività "consistente in" gestite come righe separate con cestino e "Aggiungi attività" (components/preventivi/RigheEditor.tsx), sia in Parametri sia nel preventivo; ogni riga termina con ";" e l'ultima con "." (anche nel PDF in automatico). Spese interne: colonne Comune, Catasto, Varie, Tasse (Regione rimossa); Tasse = (onorario totale + bolli) × 78% × 5% fisso; totale spese arrotondato all'euro superiore inserito nel preventivo come "Spese anticipate per Vs conto"
- 2026-10-23: PDF: triangolini elenco più piccoli, attività sempre con iniziale minuscola (anche dati di default), tabella importi e TOTALE PRESTAZIONE centrati per colonna. Form: spese interne in griglia 4 colonne senza scorrimento orizzontale con riepilogo sotto; note e condizioni come righe singole modificabili/eliminabili (RigheEditor), testo dal fac-simile dell'utente
- 2026-10-23: Preventivi: fino a 4 clienti inseriti a mano (nessun suggerimento da Rubrica, nessun salvataggio, autocomplete off; salvati in `cliente` separati da a capo, mostrati con " - "); indirizzo/città immobile campi liberi; saluto "Gentile Sig./Sig.ra Nome" per ogni soggetto, con più soggetti "Gentili Sig. A e Sig.ra B"; PDF Spett.le con un nome per riga sottolineato. Note predefinite senza "- ": nel PDF le righe dopo una nota che termina con ":" diventano sotto-voci. Nuovo preventivo con righe spese vuote di default: 6 Comune, 4 Catasto, 6 Varie
- 2026-10-23: Saluto con più clienti "Gentili Sigg. A e B"; oggetto precompilato nel form "prestazioni professionali relative all'immobile sito in Città, Indirizzo." (si aggiorna cambiando città/indirizzo, resta modificabile); scelta Pagamento (Unica soluzione / Acconto + saldo / 2 acconti + saldo) che imposta il bollo a 2 / 4 / 6 € (dedotto dal valore del bollo, nessuna colonna nuova)
- 2026-10-23: Saluto con "Soc." → "Spett.le Soc. Nome" (più società: "Spett.li"); saluto e oggetto bloccati (sola lettura, sempre calcolati); PDF: blocco Spett.le allineato al margine destro (si sposta a sinistra se i nomi sono lunghi), tabella con DESCRIZIONE più a sinistra e IMPORTO NETTO allineato a destra, totale allineato agli importi con € a fianco; note tenute in un unico blocco (se non ci stanno vanno tutte alla pagina dopo) e colore testo ripristinato a nero dopo il cambio pagina (prima risultava grigio)
- 2026-10-23: normalizzaPreventivo (utils/preventivi.ts) all'apertura di ogni preventivo (nuovo, duplicato o esistente): garantisce minimo 6 righe Comune, 4 Catasto, 6 Varie e toglie "- " dalle note. Saluto vuoto senza clienti; se un nome inizia con "Soc" → "Spett.le ...". PDF: blocco cliente 12 mm dal margine destro; tabella con DESCRIZIONE a sinistra e IMPORTO NETTO a destra con stesso rientro (6 mm), numeri e totale allineati sotto "NETTO"
- 2026-10-23: Form preventivo riorganizzato in due riquadri: "1. Dati del cliente" (azzurro: nomi, residenza/sede, CF/P.IVA, tutti in MAIUSCOLO automatico) e "2. Immobile oggetto del preventivo" (giallo: città, indirizzo liberi). Oggetto vuoto finché non si inserisce città/indirizzo. Sezione "Prestazioni professionali" spostata in cima a Parametri e raggiungibile dal pulsante in Preventivi
- 2026-10-24: Fix "Aggiungi attività" su prestazione nuova (RigheEditor ora tiene stato locale: la prima riga vuota non spariva più); pulsanti Salva/Annulla con testo sotto le attività in Prestazioni professionali. Form preventivo: un solo campo cliente di default + "Aggiungi cliente" illimitato con cestino; tolti "(fino a 4)", "(una riga per voce)" e l'esempio in grigio della residenza
- 2026-10-26: "Aggiungi prestazione" nel preventivo: menu a tendina sostituito da pannello a due colonne (PrestazionePicker.tsx) "Comune" (C.I.L.A., S.C.I.A., S.C.I.A. alt. P.D.C., P.D.C., S.C.A., C.L.P., Accertamento compatibilità paesaggistica, Definizione di condono edilizio — riconosciute dalla sigla/descrizione) e "Varie" (tutte le altre), con onorario a fianco
- 2026-10-26: Città e indirizzo dell'immobile obbligatori (non salva/esporta senza). PDF: se la residenza/sede del cliente è vuota, nell'intestazione si usano indirizzo e città dell'immobile in MAIUSCOLO
- 2026-10-26: Stato preventivo: menu a tendina nell'elenco sostituito da pulsanti a segmenti (StatoPreventivoStepper: Bozza, Inviato, Accettato, Rifiutato) nello stile di Spese, usati anche nel form
- 2026-10-26: Elenco preventivi ordinato per data di creazione (più recente in cima); colonna "Oggetto" sostituita da "Immobile" con solo indirizzo e città dell'immobile
- 2026-10-26: Numero progressivo (n/anno, già generato in automatico) mostrato come prima colonna "N°" nell'elenco e nel titolo del form (non nel PDF). Fix: "Duplica" non copia più la data di creazione dell'originale
- 2026-10-26: Ricerca generale (Header, services/search.ts): placeholder "Ricerca generale"; cerca in Pratiche comunali/catastali, APE, Varie (committente, proprietari, indirizzo, città, telefoni, email, note, n° APE, tipo incarico), Rubrica (nominativo, telefono, email, riferimento), Preventivi (numero, clienti, residenza, immobile, CF) e Spese (descrizione). Cliccando un risultato si apre direttamente la scheda del record (hook useApriDaRicerca con ?apri=id). Preventivi: casella di ricerca per numero, cliente o immobile
- 2026-10-26: Nuovo preventivo con spese interne precompilate: Comune 3× accesso agli atti 12,89 € + diritti di segreteria CILA 57,92 €; Catasto 2× unità immobiliare 70 €; Varie diritti APE 15 €, benzina 10 €, stampa 10 € (più righe vuote fino a 6/4/6). Nuova nota predefinita tra la 4 e la 5: "sanzione amministrativa pari a 1.000,00 € per opere riconducibili ad abusi;"
- 2026-10-26: Spese interne: importi in formato italiano con due decimali (70,00 / 12,89) tramite ImportoInput.tsx; la casella descrizione si allarga in sovrapposizione quando è attiva e torna piccola all'uscita
- 2026-10-26: Dati cliente: dopo "Residenza / sede" aggiunti CAP, Città, Provincia, Paese (MAIUSCOLO; nuove colonne cap_cliente, citta_cliente, provincia_cliente, paese_cliente in preventivi). PDF: riga "CAP CITTÀ PROV" e riga paese sotto la residenza; se tutti vuoti si usa l'indirizzo dell'immobile
- 2026-10-26: Paese cliente precompilato "ITALIA" nei nuovi preventivi (modificabile); nel PDF il paese compare solo se è compilata la residenza/CAP/città del cliente, altrimenti resta il fallback all'indirizzo dell'immobile
- 2026-10-26: Nome file PDF "Preventivo Sig./Sig.ra/Sigg. Nome" o "Preventivo Soc. Nome" (nomeFilePreventivo in saluto.ts); CAP, città, provincia e paese su un'unica riga ("10099 SAN MAURO TORINESE TO ITALIA", solo spazio); nome cliente in grassetto non sottolineato; tutti i testi del PDF in nero puro; blocco Spett.le allineato al margine destro
- 2026-10-26: Azioni nell'elenco preventivi sostituite da pulsanti con icona + testo: Modifica (blu), PDF, Duplica, Elimina (rosso)
- 2026-10-26: PDF: intestazione copiata dal modello dello studio (logo estratto dal PDF dell'utente → public/logo-preventivo.png, linea sottile 20–190 mm) solo nella prima pagina; piè di pagina dello studio (linea + 3 colonne × 3 righe centrate) solo nell'ultima pagina
- 2026-10-26: Linee di intestazione e piè di pagina da margine a margine (16–194 mm); triangolini e quadratini 1,2 mm centrati sulla riga di testo; oggetto sottolineato fino al punto ("Oggetto:" in grassetto); interlinea uguale (4,6 mm) tra nomi e dati del cliente; firme: linee più sottili, una linea per il professionista, "I committenti" e una linea per ogni intestatario
- 2026-10-26: Piè di pagina: prima colonna allineata a sinistra sull'inizio della linea, terza colonna allineata a destra sulla fine della linea, colonna centrale centrata. Tabella importi tenuta nella stessa pagina delle prestazioni se c'è spazio (~42 mm), altrimenti spostata alla pagina successiva
- 2026-10-26: Piè di pagina: righe 2-3 della prima e terza colonna centrate rispetto alla prima riga (che resta allineata a inizio/fine linea). Oggetto sottolineato fino all'ultimo carattere (misura testo corretta per caratteri non ASCII, helper larg). Spazio in più tra blocco cliente e Oggetto
- 2026-10-26: Sconto onorario ora importo fisso in € (non %), applicato anche alla C.I.P.A.G. 5% (sconto cassa = 5% dello sconto); nel PDF colonna SCONTO con importi per Onorario e C.I.P.A.G., "-" per spese anticipate e bollo.
- 2026-10-26: (prima versione) Sconto onorario in % (colonna `sconto` in preventivi): nel form riga "Sconto onorario" con importo scontato; cassa, tasse e totale calcolati sull'onorario scontato. PDF: tabella DESCRIZIONE | PREZZO UNITARIO | SCONTO | IMPORTO NETTO centrata come nel modello dell'utente; colonna SCONTO nascosta se lo sconto è 0; totale centrato sotto IMPORTO NETTO
- 2026-10-26: Importo del TOTALE PRESTAZIONE nel PDF più grande (12 pt) rispetto agli importi della tabella (9,5 pt). Blocco cliente già in corsivo (nome grassetto corsivo, dati corsivo), "Spett.le" in tondo
- 2026-10-26: PDF senza sconto: tabella con sole colonne DESCRIZIONE e IMPORTO NETTO (prezzo unitario mostrato solo se c'è sconto)
- 2026-10-26: PDF senza sconto: DESCRIZIONE e IMPORTO NETTO nelle stesse posizioni della tabella a 4 colonne (colonne centrali vuote)
- 2026-10-26: PDF: fascia nera intestazione colonne più sottile (padding 0,9 mm) e riquadro TOTALE PRESTAZIONE più basso (5,8 mm)
































- 2026-10-27: Two PDF download variants for quotes. "PDF firmato" prints "F.to digitalmente" and the professional's name with no signature line. "PDF da firmare" prints only the professional's signature line. Both are available in the list and in the form (Salva e PDF firmato / Salva e PDF da firmare). The action buttons in the list now wrap so they fit the screen.
- 2026-10-27: PDF spacing between the bold service title and "consistente in:" is now uniform for every service. The width is measured without kerning, the old accent workaround is removed, and extra spaces in the title are trimmed. Titles that are too long now wrap onto a second line instead of running past the page margin.
- 2026-10-27: Quote list actions now sit on one horizontal row, in order: Modifica (icon), PDF firma digitale, PDF firma a mano, Duplica (icon), Elimina (icon). The form buttons use the same names. In the form editor, notes that follow a note ending with ":" appear as indented sub-items a), b), c), d), matching the PDF.
- 2026-10-27: All quote list actions are icon-only with tooltips. The two PDF buttons are "PDF con firma digitale" (shield icon) and "PDF da firmare a mano" (signature icon). In the conditions editor, "Aggiungi condizione" and "Aggiungi sottovoce" add rows, an arrow button switches a row between main condition and sub-item, drag and drop reorders rows, and long rows expand on focus. Sub-items are stored with a "- " prefix, and older quotes are converted automatically.
- 2026-10-27: In the PDF, the gap between an amount and "€" now looks the same as the gap after it (in Chrome/pdfium viewers the € glyph sat too close to the number). PDF button icons changed: digital signature uses a pen, hand signature uses a printer, in both the list and the form.
- 2026-10-27: The euro sign in the PDF has exactly one space before and one after ("516,00 € per"). The previous double space was removed, and the PDF also collapses any extra spaces around €. The digital signature button now uses a document-with-check icon (FileCheck), so it is distinct from the Modifica pencil.
- 2026-10-27: Quote PDF header logo replaced with the customer's higher-resolution "logo con nome" file (1240x1186 instead of 620x593), at the same size on the page. It is embedded with compression so the PDF stays around 290 KB.
- 2026-10-27: The visible "Smart-Geo" branding has been replaced with "Andrea Zucaro Geometra" on the login page, the header breadcrumb, the sidebar footer, the browser tab title and the meta description. The internal storage key names are unchanged so existing logins keep working.
- 2026-10-27: Dashboard work.
  - KPI section lines are underlined links that open the section with the dashboard filter applied: ?stato=, plus ?incassare=1 for the unpaid preset.
  - New dashboard boxes: Accesso rapido (?nuovo=1 opens the new-record form), Riepilogo preventivi, Spese in scadenza (30 days), and Pratiche ferme (>60 days in Da fare or In istruttoria). Pratiche ferme is grouped as Comunali / Comunali e catastali / Catastali / Varie / APE and sorted by days without changes.
  - Fixed the intermittent filter: an unfiltered load (initial or StrictMode double effect) could finish after the filtered one and overwrite it. fetchData now ignores stale responses through a request counter, and the initial load is skipped when the page is opened from the dashboard.
  - APE "Reset filtri" now also clears "Non pagate".


- 2026-10-27: Accesso rapido uses the same icons as the sidebar (Building2, FolderOpen, FileCheck, FileText). Pratiche ferme now has 3 groups (Comunali e catastali, Pratiche varie, APE) and no internal scroll, so the whole page scrolls.
- 2026-10-27: The weekly agenda has been redesigned.
  - A toggle switches between "Per giorno" (6 day columns, each task tagged with its category, an "Aggiungi" button per day) and "Per categoria" (the renewed category × day grid). The choice is saved in localStorage 'agenda-vista'.
  - Day headers show the date, and today is highlighted.
  - The weekly summary was later removed at the user's request.
  - Tasks are now added by double-clicking a cell (Per categoria) or a day column (Per giorno, first category). The "Aggiungi"/"+" buttons were removed on desktop; mobile keeps the + button.
  - Double-click now opens an inline quick-entry box instead of the modal. The cell's category and day are used automatically; Enter or clicking away saves, Esc cancels. In "Per giorno" the box shows category chips (default first category).
  - Completed tasks: new column planner_tasks.completata (boolean, default false). The round checkbox on each task toggles it. Completed tasks are faded, struck through and moved to the bottom; counters count only open tasks. "Sposta alla settimana dopo" moves only open tasks.
  - The checkbox clickable area is now 32px (16px circle with padding and a hover background). The week date range text in the header was removed at the user's request.
  - "Sposta alla settimana dopo" moves every remaining task to the next week, keeping day and category and appending them after the tasks already there.
- 2026-10-27: Comune/Catasto and Varie ordering inside each status group. New column stato_modificato_at on comune_catasto and varie, filled by a DB trigger on insert and whenever stato/registrazione changes; existing rows were backfilled with created_at. Lists order by status, then stato_modificato_at desc, then created_at desc, so a practice that changes status goes to the top of its new group.
- 2026-10-27: Comune/Catasto, APE and Varie right-click menu reduced to Contatto, Duplica, Elimina ("Modifica" and "Cambia stato" removed). Double-clicking a row opens the record editor; double-clicks on buttons or fields inside the row are ignored.
- 2026-10-27: Rubrica: double-clicking a contact opens it for editing. At the user's request, contacts with neither phone nor email were deleted: first 110 with empty fields, then those whose fields held only "-" placeholders. Deleted rows are backed up in /app/memory/backup_rubrica_senza_contatti.json and backup_rubrica_senza_contatti_2.json.
- 2026-10-27: Editing a contact in Rubrica (name, phone or email) now updates every practice in comune_catasto, ape and varie where that name is Proprietario 1 or 2. Matching ignores case, and phone/email are carried over only when filled in (propagaContattoAPratiche in rubricaSync.ts). Right-click > Contatto opens ContattiPraticaModal, with one card per owner (Proprietario 1 and, if present, Proprietario 2) and clickable phone/email. The RubricaAutocomplete dropdown now closes on blur.
- 2026-10-27: In the Comune/Catasto, APE and Varie lists, the two owners are shown on separate lines instead of "A / B". Every cell is on a single line (CSS class .tabella-distesa with nowrap and tighter padding); the table scrolls horizontally if needed.
- 2026-10-27: Owner data cleanup and table spacing.
  - Legacy owners stored as "A - B" in proprieta were split into proprieta/proprieta2 (6 Comune/Catasto practices); the phone and email of owner 2 were filled in from Rubrica.
  - CHIAREL was renamed to CHIAREL PAOLA FRANCA in 4 practices.
  - The changed rows are backed up in /app/memory/backup_pratiche_proprietari.json.
  - In the practice tables, flag columns are narrower, there is more space after Committente, and address and notes are no longer truncated.

- 2026-10-27: Rubrica shows a contact counter (data-testid rubrica-contatore). New invoices have a locked number field; the number is always auto-assigned on save, and when editing the existing number is kept. Tax preview uses the invoice year: (onorario + bolli) × 78% × 5% up to 2026 and × 15% from 2027 (aliquotaTasse).
- 2026-10-27: Address and city suggestions from the free OpenStreetMap map service (Photon), biased towards Torino (services/mappe.ts). They are built into CommittenteSelect for the indirizzo/citta fields of Comune/Catasto, APE, Varie and the Preventivo property fields. Picking a street keeps the house number already typed ("Via X n° 7") and fills in the city automatically. Addresses already used still appear under "Già usati".
- 2026-10-27: Map suggestions now also on the client's address and city in Preventivi. Text stays in capitals. Picking a suggestion fills in city, CAP and province (sigla). Place names are now always in Italian (lang=default: Torino, not Turin).
- 2026-10-27: Sidebar changed from near-black (neutral-900) to deep blue #16395a, with sky-tinted text and labels (Sidebar.tsx, index.css .sidebar-item), to match the light-blue theme.
- 2026-10-27: Sidebar back to black (neutral-900) at the user's request. Instead, the app theme now matches the sidebar: in tailwind.config.js and design-tokens.css the ink neutrals went from bluish slate to pure greys, and signal/blue/sky/indigo/info now map to the graphite scale (#262626/#171717). Buttons, links, chart and accents are black/grey. Dark mode not touched (still navy). Status colours (yellow/red/green), the amber property box and the green "Prestazioni professionali" button are unchanged.
- 2026-10-27: Dark mode reworked in soft graphite greys (canvas #1A1A1A, cards #222, headings #E0E0E0, not pure white) to match the sidebar. Gray palette made neutral. In dark mode primary buttons are light grey with dark text. Borders, table dividers and Contabilità monthly-total rows softened. Agenda: today's column is light grey instead of orange. In the "Per categoria" view the to-do counters are gone, both per day and per category.
- 2026-10-27: Variable costs in Spese reorganised (tasseSync.ts, Spese.tsx). Acconti are now automatic from 2026 (50% of the previous year's tax each), so 2026 is 980.20 each. Saldo = taxes for the year minus acconti paid. "Contributo integrativo e maternità maturati nell'anno X" = 5% of the year's onorario + maternità, stored in the new scadenze.maternita column (default 30, editable in the modal). "Contributo soggettivo maturato nell'anno X" is created automatically with 0 € for manual entry. Fixed order within Costi variabili: 1° acconto, 2° acconto, integrativo+maternità, soggettivo, saldo. The old combined 2025 item (3,626.30) was split into integrativo+maternità 2,531.44 and soggettivo 1,094.86.
- 2026-10-27 (rework): Variable costs restructured. "Contributo integrativo maturato nell'anno X" is now its own item: 5% of year X onorario, automatic from 2025, paid in X+1. "Contributo soggettivo e maternità maturati nell'anno X" is entered by hand, created automatically with 30 € maternità; the Maternità field in the modal updates the total. Every item recalculated from invoices (acconti, integrativo, saldo) shows the "Automatica" badge. Data: 2025 → integrativo 2,501.44 + soggettivo/maternità 1,124.86; 2026 → integrativo 3,104.25 + soggettivo/maternità 30.
- 2026-10-27: Spese rows open the editor on double click. Inside each group rows are always sorted by status (Da pagare → Pronta → Pagata), and Costi variabili then follow the fixed item order. Soggettivo e maternità now refers to the year it is paid in: the current-year item is created automatically, due 30/09 of the same year. Removed the duplicate 30 € items (ids 30 and 31).
- 2026-10-27: Saldo tasse for year X (paid in X+1) is also shown in the year X view of Spese, with the badge "Da accantonare · si paga nel X+1" and counted in that year's totals, so the money can be set aside. It still appears in the X+1 view as well.
- 2026-10-27: Removed the "Da accantonare" badge in Spese (the saldo is simply shown in both years). In Contabilità the invoice table scrolls inside its card (max-h calc(100vh-21rem)), with the column header pinned at the top and the "Totale anno" bar always pinned at the bottom.
- 2026-10-27: In the Soggettivo e maternità modal there are now two separate fields, "Contributo soggettivo" and "Maternità", with a live total line; the item amount saved = soggettivo + maternità. Fixed costs are copied automatically into every year, from the first recorded year up to next year (speseRicorrenti.riproponiCostiFissi): the 2027 rows have been created.
- 2026-10-27: Parametri → "Regole e testi del gestionale" (ImpostazioniSection.tsx; services/impostazioni.ts). Stored in the Supabase table `impostazioni` (jsonb per user, RLS), cached in localStorage and loaded in AppLayout before render. Each card has "Valori iniziali" (restore defaults) and "Salva".
  - Fiscal: coefficient, tax rates before/after the change year, change year, cassa, acconto %, maternità, invoice bollo and its threshold.
  - Deadline dates: acconto 1 and 2, saldo, integrativo, soggettivo.
  - Preventivi: place, signature, intro text, default conditions, footer (3 columns), default bollo, PDF logo.
  - Pages: days for a practice to count as "ferma", days for the expense alert, days for the dashboard "Spese in scadenza" box.
  - Look: sidebar name, subtitle, full name, sidebar colour, logo.
  Wired into tasseSync, aliquotaTasse, Contabilità, preventivi/PDF, SpeseInterne, Dashboard, Sidebar/Header/Login. NAS guide added in /app/GUIDA_NAS.md. Test: iteration_17 passed 7/7; the 3 hardcoded leftovers it flagged were fixed afterwards.
- 2026-10-27: More parameters.
  - Look: browser tab title, primary button colour, page background colour, text size (%).
  - New "Nomi del menu" card: labels for every sidebar item and group.
  - Pages: default number of rows in Comune/APE/Varie, centre (lat/lon) for map suggestions.
  - Parametri → "Copia di sicurezza dei dati" (BackupSection.tsx): downloads every Supabase table into copia-gestionale-YYYY-MM-DD.json.
  - Fixed a duplicate React key in the APE year rows.
- 2026-10-27: Backup in Excel and JSON.
  - The Parametri button downloads copia-gestionale-DATA.json + .xlsx (one sheet per table, via the xlsx library).
  - Weekly email: backend/backup_email.py reads every public Supabase table via SUPABASE_DB_URL (psycopg2), builds the xlsx (openpyxl) and json, and sends both as attachments to BACKUP_EMAIL_TO=studio@geometrazucaro.it through Emergent managed Resend.
  - Cron: .emergent/crons.yml, Monday 9:00 Europe/Rome → POST /api/cron/backup-settimanale (Bearer WEBHOOK_CRON_SECRET).
  - Test send 2026-10-27: 202 Accepted, 1815 records. Delivery of the attachments still has to be confirmed by the user.
  - The cron only runs once the app is deployed on Emergent.
- 2026-10-27: Following the user's choice, the weekly email and Excel export were removed. Removed .emergent/crons.yml and backend/backup_email.py; the email env keys are still in .env but unused. The Parametri button now downloads a single complete file copia-gestionale-DATA.json with all 25 Supabase tables.
- 2026-10-27: Phone fixes.
  - App root uses h-[100dvh], so every page scrolls to the bottom.
  - .modal has max-height calc(100dvh-2rem) with internal scroll; on mobile max-h-[90vh] modals become dvh, so Salva/Annulla are always reachable.
  - Comune/APE/Varie on mobile (<768px): tables become 2-column cards with labels from the header (TabelleMobili.tsx sets data-label, CSS @media at the end of index.css); filters sit in a labelled 2-column grid.
  - A single tap on a card opens the editor, but not on the status badge or buttons.
  - Contabilità mobile scroll box uses dvh.
  - Test: iteration_19, 2 issues fixed afterwards.
- 2026-10-27: Mobile cards extended to Preventivi, Contabilità, Spese and Rubrica (class tabella-mobile; TabelleMobili handles colspan, filter rows and tfoot). Contabilità annual total stays sticky at the bottom on mobile too. Global search works on the phone: the magnifier opens the field over the header. Test: iteration_20 100%.
- 2026-10-27: Spese: removed the overflow wrapper around the list (horizontal overflow only from md up), so only the page itself scrolls.
- 2026-10-27: Contabilità on mobile: no inner scroll box (the fatture-scroll max-height is removed under 768px), so the whole page scrolls. The "Totale anno" bar stays sticky at the bottom in a compact 3-column layout. Desktop unchanged.
- 2026-12-10: The old Supabase project (abnjvrcsruixbfepbtgz) no longer exists (DNS gone, pooler says "tenant not found"). At the user's request the frontend now points to jmpzkrmuzjawpvdepkve (VITE_SUPABASE_URL/ANON_KEY updated via secrets), which is also the original Smart-Geo app's project. It already had the impostazioni table and the scadenze.maternita column. Login works; data: comune_catasto 147, ape 436, varie 451, rubrica 529, fatture 409. Open issue: in Spese 2026 the old combined item 3626.30 sits alongside the automatic "Contributo integrativo maturato nell'anno 2025" 2501.44 (double count); waiting for the user's confirmation before touching it. SUPABASE_DB_URL still points to the old project.
- 2026-12-10: Renamed the "Attestati di Prestazione Energetica" section to "APE" in the sidebar, breadcrumb, Dashboard and default menu settings; the saved menu setting in the impostazioni table was updated too.
- 2026-12-10: Merged duplicate clients (committenti) in the jmpz project, keeping updated_at unchanged; rubrica.riferimento updated too.
  - Tempocasa San Mauro → Tempocasa San Mauro Torinese (399 practices in total).
  - Cliente Privato → Cliente privato (158).
  - Immocity → ImmoCity (82).
  - Possible duplicate left for the user to decide: Milazzo (2) vs Studio Milazzo (4).
  - Odd rubrica references found: "i" (2) and "TEST" (2).
- 2026-12-10: Merged "Milazzo" into "Studio Milazzo" (2 Varie practices; 6 in total, updated_at unchanged).
- 2026-12-10: Merged "Yari" into "ImmoCity" (2 Varie practices + 1 rubrica reference; ImmoCity now has 84).
- 2026-12-10: Rubrica (jmpz): deleted 257 contacts with neither a valid phone (at least 6 digits) nor a valid email (placeholder "-" counted as empty); 272 remain. Backup of all 529 contacts saved in /app/memory/backup_rubrica_jmpz_2026-12-10.json.
- 2026-12-10: Rubrica: removed placeholder dashes from empty email (20) and telefono (6) fields; they are now empty.
- 2026-12-10: Rubrica list: an empty phone or email now shows only its icon (no dash).
- 2026-12-10: Added an "Omaggio" option to the Pagamento column filter in Comune/Catasto, APE and Varie (filtraPagamento sets the omaggio preset filter, stays in sync with the "Omaggio" button).
- 2026-12-10: Reordered the Pagamento filter. Comune/Catasto and Varie: Tutti, Da pagare, Acconto, Saldo (renamed from Saldato), Omaggio. APE: Tutti, Da pagare, Pagato, Omaggio.
- 2026-12-10: Address and city fields in Comune/Catasto, APE and Varie no longer call the external map service: they only suggest addresses and cities already entered (CommittenteSelect has a new `conMappa` prop, default false). The map service is now off in Preventivi too, so no page uses it any more.

















  - Test: iteration_18 5/5.



















  - Drag and drop in "Per giorno" changes only the day.









- 2026-12-14: Lettere d'incarico (pagina /lettere-incarico, tabella Supabase lettere_incarico con RLS studio_tutti). Testo fedele al PDF modello, intestazione Preventivi su ogni pagina, piè di pagina solo sull'ultima, 2 pagine come l'originale. Date automatiche dalla data lettera; dati da preventivo collegato (facoltativo), da lettere precedenti e pratiche; tutto modificabile. Polizza (Art. 3 e) in impostazioni, copiata nella lettera al salvataggio (snapshot nei dati: le lettere vecchie non cambiano). Avviso automatico dal 28 marzo in Avvisi se la polizza non è rinnovata. Nome file: "Lettera d'incarico professionale – Sig. ...". Files: utils/letteraIncarico.ts, pages/LettereIncarico.tsx, components/dashboard/Avvisi.tsx.
- 2026-12-14 (2): Lettere d'incarico v2: più committenti (schede separate, «Aggiungi committente», «In qualità di» per ognuno; dal preventivo un soggetto per nominativo), campi obbligatori con * e controllo in rosso prima del PDF, tolti dati catastali e polizza dall'editor (polizza presa da impostazioni al salvataggio). Codice fiscale → comune, provincia (se italiana), data di nascita e Sig./Sig.ra (libreria codice-fiscale-js, caricata solo quando serve). PDF: date «14 dicembre 2026 (14/12/2026)» ovunque, nomi/città/indirizzi con iniziali maiuscole, CF maiuscolo, FIRMA PER ACCETTAZIONE in grassetto, intestazione solo prima pagina e piè solo ultima, una riga firma per committente.
- 2026-12-14 (3): Lettere: azioni come Preventivi (Modifica, Anteprima occhio, PDF firma digitale «Firmato digitalmente» + nome senza riga, PDF da firmare a mano); anteprima anche nell'editor. Preventivi: icona Anteprima (esportaPreventivoPdf(p, firma, anteprima)). Cestino: «Svuota cestino» con conferma in pagina (svuotaCestino). Qualità proprietario/proprietaria da titolo/CF. Date in lettere («quattordici Dicembre duemilaventisei (14/12/2026)», inLettere). Provincia immobile dalla città (elenco comuni di codice-fiscale-js, vuota se ambigua). Prestazioni dal preventivo in minuscolo con sigle per esteso (formattaPrestazione). CF multipli nel preventivo assegnati a ciascun committente e decodificati.
- 2026-12-14 (4): Lettere: date in lettere solo nel primo paragrafo; altrove GG/MM/AAAA e firma «lì 14 Dicembre 2026» come l'originale. Ogni committente in un paragrafo suo + riga «In qualità di: Proprietario/a», poi «relativamente all'immobile sito in {immobile}, di seguito {denominato} “Committente”;». Modello modificabile dal gestionale (pulsante «Modifica modello», components/lettere/ModelloLettera.tsx, salvato in impostazioni.lettere.modello, segnaposto {giorno} {mese} {anno} {data} {immobile} {prestazioni} {polizza_*}…); ogni nuova lettera salva una copia del modello in dati.modello. Provincia di residenza dalla città.
- 2026-12-14 (5): Nome file preventivi «Preventivo di spesa – Sig./Sig.ra/Sigg./Spett.le Nome» (nomeFilePreventivo, la lettera ne deriva). Codice fiscale: messaggio rosso «Codice fiscale non valido.» e i dati di nascita ricavati dal CF precedente vengono svuotati. Prestazioni dal preventivo unite con virgole e « e » prima dell'ultima (elencoPrestazioni), CILA → «comunicazione inizio lavori asseverata». Un solo committente: un unico paragrafo «…, in qualità di proprietaria, relativamente all'immobile …»; più committenti: un paragrafo ciascuno «…, in qualità di: Proprietario;».
- 2026-12-14 (6): Formula committenti: singolo «…, in qualità di proprietaria dell'immobile sito in …, di seguito denominata/denominato “Committente”;»; più committenti un paragrafo ciascuno «…, in qualità di proprietario,» poi «Relativamente all'immobile sito in …. Di seguito denominati/denominate “Committenti”.» (riga immobile del modello ora generata dal blocco committenti, la vecchia viene saltata). Prestazioni: due unite con « e », tre o più con virgole e « e ».
- 2026-12-14 (7): Chiusura committenti modificabile nel blocco «Committenti» del modello (s = un committente, l = più committenti; CHIUSURA_SINGOLO/CHIUSURA_PIU), «relativamente…» minuscolo, {denominato} = denominato/a/i/e. La vecchia riga «relativamente…{immobile}» salvata nel modello viene ignorata e nascosta nell'editor. Lettere archiviate: avviso + «Applica il modello attuale». Errore di salvataggio modello mostrato. Causa segnalazione anteprima: le lettere già salvate usano il loro modello (per non cambiare retroattivamente).
- 2026-12-14 (8): Menu laterale in 4 gruppi apribili/chiudibili (Lavoro: Dashboard, Agenda; Prestazioni professionali: Comune/Catasto, APE, Varie; Amministrazione; Configurazione). Stato aperto/chiuso salvato nel browser, il gruppo della pagina aperta resta visibile. Nuovo nome gruppo modificabile in Parametri (menu.gruppoPrestazioni).
- 2026-12-14 (9): Più committenti: «di seguito denominati “Committente”» (sempre singolare, parte contrattuale). Il vecchio testo col plurale salvato nel modello viene sostituito in automatico (chiusuraPiu).
- 2026-12-14 (10): Nuova fattura → collega pratica: mostra solo pratiche non saldate (saldo/pagamento falsi) e con residuo da fatturare (daFatturare in collegamentoPratica). Importi personalizzati: esclusi da Fatturato/Onorario (attuale: fatture collegate a pratiche a importi; previsto: incassi in arrivo con personalizzato) ma inclusi nel Guadagno netto previsto (dashboardData.praticheAImporti, VoceIncasso.personalizzato).
- 2026-12-14 (11): Agenda, vista per giorno (desktop): la griglia occupa l'altezza fino al fondo dello schermo, niente scorrimento; densità automatica 0-5 (normale → compatta con etichetta in riga → senza etichetta 11px → una riga → 2-3 colonne per giorno) scelta misurando lo sforamento (Planner.tsx, DENSITA_MAX). Testo completo nel tooltip.
- 2026-12-14 (12): Agenda per giorno rifatta a corsie: ogni categoria occupa le stesse righe in tutti i giorni (altezza corsia = massimo di quella categoria nella settimana, righe vuote negli altri giorni); riga fissa scelta tra 48/34/28/24 px secondo lo spazio, testo sempre 12px; intestazione pagina e navigazione settimana su una sola riga. Se non entra nemmeno a 24px la pagina scorre (leggibilità prima). Tolta la vecchia compressione a densità/colonne.
- 2026-12-14 (13): Tolta la vista «Per categoria» dell'agenda (e il selettore); resta la vista per giorno (desktop) e quella del telefono. Spazio tra le fasce di categoria portato a 16px.













## Prioritized backlog
- P0: modifiche richieste dall'utente (da definire)
- P1: spostare chiavi Supabase fuori dal repo pubblico

## Next tasks
- Raccogliere le modifiche desiderate dall'utente
- 2026-12-10: Agenda: mese mostrato (barra 'Dicembre 2026' + mese breve accanto a ogni giorno). Trascinando un'attività sul bordo destro/sinistro (64px) la settimana scorre ogni 0,7s con animazione; rilasciando su un giorno/cella la task cambia settimana+giorno (spostaInSettimana in Planner.tsx, collisione custom ai bordi).
- 2026-12-10: Pratiche 'Saltata' (Comune/Catasto, APE, Varie): spunte/pagamento disabilitati (trattino) e azzerati al salvataggio/cambio stato, nessun campo obbligatorio tranne lo stato, niente richiesta rubrica. Rubrica: syncRubricaFromPratica(pratica, flags, precedente) rinomina il contatto esistente quando cambia il nome del proprietario (niente duplicati).
- 2026-12-10: Dialogo rubrica (solo alla creazione): nome nuovo -> Aggiungi/Non aggiungere; nome già in rubrica -> 'stessa persona' o 'persona diversa' (crea nuovo contatto omonimo, flag nuovo1/nuovo2 in syncRubricaFromPratica).
- 2026-12-10: Comune/Catasto: cerchi Comune/Catasto/Fine lavori a tre passaggi (vuoto -> pronto arancio con orologio -> inviato verde -> vuoto). 'Pronto' salvato in impostazioni.dati.pronti {idPratica: 'comune,catasto'} (nessuna colonna DB: SUPABASE_DB_URL punta ancora al vecchio progetto, l'utente ha saltato l'aggiornamento). Pronto non conta per Completata.
- 2026-12-10: Rubrica: nessun contatto creato senza telefono né mail (pratiche, dialogo e sincronizzazione manuale). APE: ordinamento = senza progressivo in cima (più recenti prima), poi progressivo decrescente, saltate in fondo.
- 2026-12-10: Preventivi: stato 'non_necessario' salvato direttamente in DB (vincolo preventivi_stato_check aggiornato dall'utente via SQL Editor). SUPABASE_DB_URL salvato ha password non valida.
- 2026-12-10: Popup Nuova pratica (Comune/Catasto, APE, Varie) riordinati in riquadri: Proprietari e contatti, Immobile, Pratica, Avanzamento/Pagamenti, Note (components/SezioneForm.tsx). Preventivi: C.F: nel piè di pagina, casella 'Conteggia le tasse', campi cliente obbligatori sui nuovi.
- 2026-12-10: Nuovo look 'Carta tecnica e grafite' (index.css: bottoni, card, input, tabelle, barra laterale scura) + animazioni az-sfondo/az-pannello (popup), az-tendina (.tendina, .context-menu), az-pagina (solo opacità; mai transform sul contenitore pagina, altrimenti i popup fixed si spostano). Titoli in Manrope. Rispetta prefers-reduced-motion.
- 2026-12-10: Responsive: tabelle a schede fino a 1023px (tablet 4 colonne, TabelleMobili tocco <1024), stato preventivi a tutta larghezza nelle schede, stepper a capo su telefono, agenda colonne min 1020px, breadcrumb solo da xl. Sfocatura sfondo anche su popup .fixed.inset-0.bg-black/50 (Preventivi, conferme).
- 2026-12-10: Preventivi: doppio click sulla riga apre la modifica. Nuova pagina /sicurezza 'Sicurezza e accessi' (pages/Sicurezza.tsx, services/sicurezza.ts, backend sicurezza.py + emailer.py + email_guard.py, Mongo sicurezza_eventi/sicurezza_avvisi): registra accesso/apertura/uscita/uscita_ovunque/download_dati/tentativo_fallito/non_autorizzato con IP e dispositivo; avviso email a BACKUP_EMAIL_TO per nuovo dispositivo/IP, utente non autorizzato, >=3 tentativi falliti in 15 min (max 1 ogni 30 min per chiave). Allow-list ALLOWED_EMAILS (backend .env): chi non è autorizzato viene fatto uscire. Esci da tutti i dispositivi = signOut global. Da fare dall'utente: disattivare signup in Supabase.
- 2026-12-10: Dashboard 'Da incassare' allineato al filtro Pagamento 'Da pagare' delle sezioni (qualsiasi stato tranne 4 saltata/annullata, saldo/pagamento falso, no omaggio); i link aprono la sezione con quel filtro (incassare=1).
- 2026-12-11: APE: campo Progressivo in sola lettura (data-testid ape-progressivo-bloccato), assegnato solo in automatico con stato Completata; se nello stesso popup si torna a un altro stato, il progressivo appena generato viene tolto (ref progressivoAuto).
- 2026-12-11: Selezione testo grafite (chiaro #525252/testo bianco, scuro #A3A3A3/testo scuro). Modalità scura ammorbidita: token ink 200-700 e topo 50-200 più morbidi in design-tokens.css; filtro saturate(.78) brightness(.9) su elementi colorati (stati inline, flag, badge, btn-secondary) mai su .fixed/.modal; grafici solo saturate; badge emerald/amber/sky con sfondi scuri. Fasi 2-3 (intensità da Parametri, scuro automatico) in backlog.
- 2026-12-11: Cambio tema senza transizioni (classe cambio-tema in themeStore.applicaTema), tolto :has dal filtro scuro. Grafico Dashboard: classi barra-prec/barra-anno/grafico-tooltip con colori dedicati in scuro. Acconto: classe pagamento-acconto con var(--topo-100) come gli altri flag. Stato 'Lavori terminati' (stati_generali id 6) colore cambiato da #00b3d6 a #7e57c2 (viola) su richiesta.
- 2026-12-11: Ritocchi colore: scuro barre anno prec #9A9A9A, anno #E6E6E6, tooltip scuro testo bianco; guadagno netto in scuro = verde Completata (#0dbd00 + stesso filtro); stati: Lavori terminati #00b3d6 (ripristinato), Lavori in corso/Pronta/In attesa #005f9e. Acconto verificato identico al flag pieno (var --topo-100).
- 2026-12-11: Modalità scura: utils/coloriTema.ts riconduce ogni colore salvato (stati CC/APE/Varie, categorie Agenda) a una tinta unica per famiglia (giallo #8C8722, verde #2F8A2C, blu #24557E, azzurro #1F8098, rosso #8C2B24, arancio #A8661F, grigio, viola), così Da fare = VARIE agenda ecc. Tolto il filtro CSS sugli stili inline. btn-secondary scuro #1E6B63. Modalità chiara invariata.
- 2026-12-11: Parametri → Aspetto (components/aspetto/*, utils/temaPersonalizzato.ts): schede chiara/scura, ~70 elementi per zona + stati/categorie, colori testo/sfondo/bordo, font (10 Google Fonts), dimensione, peso, corsivo; anteprima dal vivo (bozza), ricerca, ripristina, Salva in impostazioni.dati.tema; CSS generato html:not(.dark)/html.dark con !important (StileTema in AppLayout). Colori stati/categorie: chiavi colore:cc|ape|varie|cat:<id> usate da useTonoColore; chip colore scuro nelle tabelle stati di Parametri (solo visualizzazione). data-flag, data-agenda, td.conta-tasse aggiunti come agganci. Backlog: fase 2 tocca-per-modificare, fase 3 temi salvati/export.
- 2026-12-11: Parametri → Testi dei preventivi: 'Condizioni predefinite' (con sottovoci) e 'Piè di pagina' colonne 0-2 (solo righe) usano RigheEditor (tipo 'elenco' in ImpostazioniSection). Testo salvato invariato (righe separate da a capo, sottovoci '- '). Dettagli prestazioni già ordinabili; sottovoci non attivate lì perché il PDF non gestisce i livelli nei dettagli.
- 2026-12-11: Login: sfondo grafite con 4 forme sfocate animate (30s, ferme con prefers-reduced-motion), grana SVG, riquadro vetro scuro fisso in entrambe le modalità (pages/login.css).
- 2026-12-11: Sidebar: voci, sezioni e nome su una riga (whitespace-nowrap); larghezza w-max con minimo 270px.
- 2026-12-11: Preventivi: report con 6 riquadri (Totale + 5 stati) con conteggio e importo totale; clic = filtro (components/preventivi/ReportPreventivi.tsx).
- 2026-12-11: Fatture: flag 'Non ancora incassata' + badge 'Da incassare' (clic = incassata). utils/solleciti.ts crea task 'Sollecito fattura numero N/anno' in categoria Contabilità al 7° giorno da data_creazione (eseguito da AppLayout). RICHIEDE SQL: fatture.incassata boolean default true, fatture.sollecito_task_id bigint. Pagata -> sollecito resta come da fare.
- 2026-12-11: Rubrica: 'Storico incarichi' nella scheda contatto (components/rubrica/StoricoIncarichi.tsx): match per nome normalizzato (ordine parole/maiuscole/accenti) su committente/proprieta/proprieta2 di comune_catasto, ape, varie; riepilogo conteggi + da incassare, filtri, clic apre ?apri=id. Le pratiche non hanno importi: niente totali in euro.
- 2026-12-12: Fix storico: match anche parziale (tutte le parole del nome più corto contenute nell'altro, es. 'SORBO' ↔ 'Sorbo Domenico'), con nota 'intestata a «...»'.
- 2026-12-12: Rubrica comanda: rinomina contatto -> propagaContattoAPratiche aggiorna proprieta/proprieta2 (+tel/mail) e committente con match normalizzato; nomi simili (parziali) chiesti con conferma.
- 2026-12-12: Eliminazione contatto rubrica non tocca le pratiche (verificato); messaggio di conferma lo spiega.
- 2026-12-12: Filtri di colonna di Comunali/APE/Varie applicati mentre si scrive (debounce 300ms); Rubrica, Spese, Preventivi erano già live.
- 2026-12-12: Filtri live senza ricarica: fetchData({silenzioso:true}) non mostra lo spinner, tabella e focus restano.
- 2026-12-12: Compenso pratica (CompensoPratica + utils/compensoPratica.ts) in CC/APE/Varie: onorario, spese anticipate, acconto ricevuto; calcolo cassa/bolli/tasse/totale/netto come Contabilità. Dashboard IncassiInArrivo (lordo+netto residuo). RICHIEDE SQL: onorario, spese_anticipate, acconto_importo numeric su comune_catasto, ape, varie. Senza colonne: salvataggi ok se campi vuoti, widget nascosto.
- 2026-12-12: Fattura collegata a pratica (CollegaPratica + utils/collegamentoPratica.ts): scelta pratica precompila onorario/spese (residuo), al salvataggio/incasso/eliminazione ricalcola acconto_importo, acconto/saldo (APE: pagamento) dalla somma fatture incassate. RICHIEDE SQL: fatture.pratica_tabella text, fatture.pratica_id bigint. Campo nascosto finché le colonne mancano. Testato: acconto, saldo, eliminazione; precompila onorario/spese meno quanto già fatturato.
- 2026-12-12: Piano di pagamento (rate 1/2/3, colonna rate su comune_catasto e varie): onorario e spese divisi in parti uguali, un bollo per fattura; in Contabilità scelta 'Cosa ha pagato' (primo/secondo acconto, saldo) con proposta della rata successiva; saldo automatico all'ultima rata. Testato su varie.
- 2026-12-12: Percentuali personalizzate (piano_rate jsonb, N rate con nome e %; richiede SQL su comune_catasto e varie, pulsante nascosto finché manca); flag a spicchi per pratiche con più di 2 rate (rateCoperte). Flag e percentuali testati (4 rate, fattura prima rata).
- 2026-12-12: Flag pagamento sostituito da barra di avanzamento (PagamentoToggle + importiPagamento) in CC, Varie e APE: 'X € di Y €' / 'Saldata' / stato senza importi; tooltip con 'restano'; clic cicla lo stato come prima. Spicchi rimossi.
- 2026-12-12: Clic sulla barra pagamenti (CC/Varie) con importi: segna la rata successiva (acconto_importo cumulato), all'ultima saldo, poi azzera (prossimoPagamento).
- 2026-12-12: Rubrica: 'Altri numeri utili' (nome, chi è, telefono; ex referenti) per contatto (components/rubrica/Referenti.tsx), mostrati sotto il telefono in tabella. RICHIEDE SQL: rubrica.referenti jsonb. Testato (2 referenti salvati e mostrati).
- 2026-12-12: Fascicoli (utils/fascicoli.ts + components/FascicoloPratica.tsx): unisce pratiche CC e Varie (anche tra loro) con codice condiviso; sezione 'Fascicolo' nella finestra (modifica), voce 'Collega a fascicolo' nel tasto destro, etichetta 'Fascicolo · N' e righe vicine con bordo. Colonne fascicolo create su Supabase; verificato collegamento CC↔Varie da tasto destro, etichetta, sezione nel modale e scollegamento.
- 2026-12-12: Comune/Catasto: tabella adattata alla larghezza dello schermo da 1024px in su (colonne a larghezza fissa, testi lunghi con '…' e testo completo al passaggio del mouse, etichetta fascicolo compatta con icona + numero). Telefono invariato.
- 2026-12-12: Fascicoli a tendina (CC e Varie): in tabella si vede solo la pratica principale; l'etichetta con freccia apre/chiude le altre (indentate sotto). Principale scelta dall'utente (tasto destro 'Rendi principale del fascicolo' o pulsante nella sezione Fascicolo), salvata in impostazioni.viste.principali. Comune/Catasto: pulsante 'Colonne' per nascondere colonne (impostazioni.viste.colonneNascosteCC, di default nascoste Tipo incarico e Tipo pratica). APE e Varie senza scelta colonne.
- 2026-12-12: Comune/Catasto: colonna Note più larga (22%) e testo delle note a capo per intero (niente '…').
- 2026-12-12: Comune/Catasto, nuova pratica: sezione 'Fasi del fascicolo' (nomi scritti a mano). Al salvataggio la pratica è la principale (onorario/pagamenti); ogni fase diventa una pratica collegata con stessi dati cliente, nome fase nelle Note, flag/stato propri, colonna Pagamento 'Sulla principale' (chiavi in impostazioni.viste.fasi). Fasi in ordine di inserimento.
- 2026-12-12: Fasi anche su pratiche già create: nella sezione Fascicolo (CC) campo 'Nuova fase' + 'Aggiungi fase' (crea pratica collegata copiando i dati; la pratica diventa principale se il fascicolo non ne ha una). Elenco del fascicolo mostra 'Fase: nome'.
- 2026-12-12: CC: clic sul badge Stato in tabella apre 'Cambia stato' (titolo con proprietario e nome fase). Ogni fase ha stato indipendente dalla principale.
- 2026-12-12: CC: clic sul badge Stato apre menu a tendina con gli stati colorati e imposta subito (components/StatoRapido.tsx). Le fasi non cambiano stato in automatico con i flag (solo la principale).
- 2026-12-12: RIMOSSI su richiesta fascicoli e fasi (utils/fascicoli.ts, FascicoloPratica.tsx, FasiNuovaPratica.tsx, sezioni/menu/etichette in CC e Varie). Dati: fascicolo=null su tutte le pratiche (4 in CC: SORBO 126+159, CRAVERO 173+191), impostazioni.viste ridotte a colonneNascosteCC. Restano: stato rapido a tendina, scelta colonne, tabella adattata. Colonna DB 'fascicolo' ancora presente ma inutilizzata.
- 2026-12-12: Dashboard: riquadro Fatturato con riga 'Guadagno netto' (somma fatture.guadagno_netto anno). Preventivi: checkbox 'Mostra nel PDF il costo di ogni singola prestazione' (marcatore in spese_interne, importo a destra del titolo nel PDF); modificare un preventivo salvato crea revisione N.1/anno, N.2/anno... (anno del preventivo originale), originale invariato; in lista revisioni sotto l'originale con menu a tendina.
- 2026-12-12: Dashboard: riquadro 'Previsione anno' tra i 4 KPI e Incassi in arrivo (fatturato/onorario/guadagno netto = fatture anno + incassi in arrivo, barra fatto vs in arrivo). PDF preventivo: costo singola prestazione ora in una riga 'Onorario prestazione: X €' in grigio a destra sotto le attività.
- 2026-12-12: Copie automatiche giornaliere (utils/backup.ts, tabella backup_copie, ultime 7, elenco e download in Parametri > Copia di sicurezza, pulsante 'Fai una copia adesso'). Cestino (utils/cestino.ts, pages/Cestino.tsx, voce in sidebar /cestino, tabella cestino, 30 giorni): eliminazioni di pratiche CC/APE/Varie, rubrica, fatture, spese, preventivi, agenda passano dal cestino; ripristino/eliminazione definitiva. Nessun ripristino di versioni (scelta utente). Tabelle create; verificato elimina→cestino→ripristina (rubrica) e prima copia automatica (2103 record).
- 2026-12-12: Collaboratori: tabella membri + funzioni studio_di/e_titolare/mio_ruolo/aggiungi_collaboratore; RLS dei dati per studio (titolare e collaboratori attivi vedono tutto), impostazioni/parametri scrivibili solo dal titolare, cestino riceve da tutti ma lo vede il titolare, backup solo titolare. Frontend: user.id = id studio, authId = proprio; menu e rotte /parametri /sicurezza /cestino /spese /collaboratori nascosti ai collaboratori; pagina Collaboratori (collega account creato su Supabase, sospendi/rimuovi, sessioni con durata via heartbeat RPC, registro attività via trigger DB su pratiche/rubrica/fatture/preventivi/agenda). Titolare spostato su studio@geometrazucaro.it (ALLOWED_EMAILS aggiornato). Collaboratore di prova andrea.zucaro10@gmail.com verificato.
- 2026-12-12: Preventivo completo (scelta per singolo preventivo): colonna preventivi.dossier jsonb {attivo,titolo,paragrafi,allegati}; bucket Supabase privato allegati-preventivi (cartella = id studio). PDF unito con pdf-lib: copertina (logo, titolo lavoro, committente, immobile, n°/data, piè di pagina) + relazione tecnica preliminare su carta intestata (paragrafi numerati, giustificato, elenchi) + elaborati PDF nell'ordine scelto + preventivo di spesa. Verificato con preventivo di prova (5 pagine).
- 2026-12-12: Creato su richiesta preventivo DIMOSTRATIVO n° 7/2026 'ESEMPIO BIANCHI LUCA' (id 17) con relazione di 5 paragrafi e Tavola 1 di esempio in storage; l'utente lo cancellerà lui (non rimuovere).
- 2026-12-12: Copertina dossier rifatta a tutto sfondo (grafite + fasce oblique argento/rosso come il logo), senza dati né piè di pagina; relazione con intestazione identica al preventivo (prima pagina) e piè di pagina solo sull'ultima pagina.
- 2026-12-12: 10 stili di copertina (utils/copertine.ts, scelta 'Stile della copertina' nel dossier, campo dossier.copertina 1-10). Create revisioni dimostrative 7.1-7.10/2026 (id 18-27), una per stile; l'utente le cancellerà lui.
- 2026-12-12: Copertina 1 rifinita: logo trasparente con scritte bianche (public/logo-copertina.png) direttamente sullo sfondo, fasce che sfumano invece della riga di taglio. Aggiunti stili 11 (fasce a gradino) e 12 (vetro); revisioni demo 7.11 (id 28) e 7.12 (id 29).
- 2026-12-12: Copertina 1: tolta lineetta rossa sopra 'Preventivo'; dissolvenza integrata nelle fasce (rosse e grigie svaniscono uguali, y 150-232). Casella 'Firma digitale' in alto a destra della copertina solo per 'PDF con firma digitale' (62x26 mm, x=W-M-62, y=14) — dimensioni da affinare col PDF di riferimento dell'utente.
- 2026-12-12: Casella firma digitale ridotta a 48x10 mm (x=W-M-48, y=10), chiara (testo firma nero), senza scritta, filetto rosso a sinistra; misurata sul PDF APE di riferimento (firma 'Firmato digitalmente da / Data' 5,88 pt, ~40x5 mm).
- 2026-12-12: Casella firma: tolto filetto rosso, grigio argento (176,178,183) con filo argento scuro, 8 mm dall'alto e 8 mm da destra.
- 2026-12-12: Audit completo. Fix: clic su Salva/Annulla perso dopo aver scritto in un'area di testo (campiEspandibili.ts), riga Varie non spariva dopo elimina, Agenda: giorno predefinito = oggi, timeout profilo 15 s, flag pagamento con acconto parziale non salta più a Saldata, tabelle Preventivi/Contabilità senza scorrimento a 1440px (stepper stati compatto). Rimossi script di test con password (tests/*.py). Puliti dati TEST_ residui (pratica 194, attività in cestino). Verificato: utenti non loggati non leggono nulla, registrazione pubblica disattivata, collaboratore non vede backup/log/cestino e non può cambiare ruolo; MA il collaboratore può modificare parametri_azienda/stati/tipi (SQL di correzione consegnato all'utente).
- 2026-12-14: Dashboard: 'Crea velocemente' al 2° posto, Previsione 'Attualmente X €', Preventivi 5 stati su una riga. Pagamenti: percentuali senza zero iniziale e con ultima rata = resto (mai oltre 100%), nuova modalità 'Importi personalizzati' (rate in euro, totale = onorario + spese, netto = onorario − spese, niente cassa/bolli/tasse; piano_rate con campo importo); salvataggio bloccato se le rate superano il totale.
- 2026-12-14: Dashboard: nomi sezioni come nel menu laterale in Pratiche ferme e Incassi in arrivo (riga APE = 'Attestato di prestazione energetica'); elenco incassi mostra TUTTE le pratiche (prima solo le 8 più alte, quindi solo comunali), ordinate per categoria, riquadri categoria solo se con importi.
- 2026-12-14: Fatture collegate alle rate: chip con nome e %, rate già fatturate (pratica_rata + pagamenti da flag conservati), progresso e flag automatici; APE con Unica soluzione/Importi personalizzati (ape.rate, ape.piano_rate); 'Acconto ricevuto' in sola lettura; Sanzione amministrativa (comune_catasto.sanzione) solo per tipi Sanatoria, netta, tutta sulla prima fattura. SQL colonne eseguito dall'utente.
- 2026-12-14: Importi personalizzati: campo 'Totale' (netto = totale − spese), rate già fatturate grigio scuro non selezionabili, Varie 'Accesso agli atti' stato automatico da note (Inviata in data → In istruttoria, Manca pagamento → In attesa, rimosso → Completata; il cambio manuale vince), Pratiche ferme e Incassi con colori per sezione (Incassi a blocchi, niente scroll interno, 'Mostra altre'), Avvisi in dashboard (tabella avvisi, archivio dismessi).
- 2026-12-14: Fattura: campo 'Sanzione amministrativa' (fatture.sanzione) come spesa anticipata, escluso dal netto anche nel riallineamento tasse; Accesso atti: diciture solo a inizio note e solo in modifica; avviso contatti mancanti su nuove pratiche; colori sezioni dashboard tutti grigi.
- 2026-12-14: Avviso contatti mancanti ora è una finestra dell'app (utils/contattiMancanti.tsx) con campi Telefono/E-mail: 'Aggiungi e salva', 'Salva senza', 'Torna alla scheda'. Sanzione sommata alle spese in elenco e totali Contabilità ('di cui sanzione'), esclusa solo dal netto.
