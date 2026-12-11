# Elenchi ordinabili in Parametri di sistema

In Parametri di sistema, ogni elenco che oggi si scrive a mano (una riga per voce, con il trattino per le sottovoci) diventa lo stesso editor usato nella creazione dei preventivi.
Righe numerate, trascinabili per cambiare l'ordine, con le sottovoci a), b), c). I testi già salvati restano identici.

## Per chi è
Per il titolare dello studio, che prepara in Parametri i testi e gli elenchi da cui partono i preventivi.

## Funzionalità ed esperienza
- **Stesso editor dei preventivi** in ogni campo di Parametri che oggi contiene un elenco scritto riga per riga, ad esempio:
  - note e condizioni predefinite dei preventivi;
  - dettagli (attività) delle prestazioni professionali;
  - righe del piè di pagina del PDF;
  - qualsiasi altro campo di Parametri in cui si va a capo per ogni voce o si usa il trattino.
- **Ogni riga è una casella separata** con:
  - maniglia per trascinarla e cambiare l'ordine;
  - numero automatico (1., 2., 3.) e lettere per le sottovoci (a), b), c));
  - pulsante per trasformarla in sottovoce, o di nuovo in voce principale;
  - pulsante per eliminarla;
  - casella che si allarga mentre si scrive, se il testo è lungo.
- **Pulsanti in fondo all'elenco**: «Aggiungi voce» e, dove servono, «Aggiungi sottovoce».
- **Le sottovoci compaiono solo dove hanno senso**, cioè dove il testo è un elenco con livelli, come note e condizioni o dettagli delle prestazioni. Negli elenchi semplici, come le righe del piè di pagina, ci sono solo righe trascinabili.
- **Nessun cambiamento ai dati**: quello che si salva è lo stesso testo di oggi, quindi preventivi già creati, PDF e testi esistenti restano uguali. Un nuovo preventivo riceve l'elenco nell'ordine scelto in Parametri.

## Flusso d'uso
1. Parametri di sistema → sezione del testo da modificare, per esempio «Testi dei preventivi» o una prestazione professionale.
2. L'elenco compare già diviso in righe numerate, come nel preventivo.
3. Si trascina una riga per spostarla, la si trasforma in sottovoce o si aggiungono voci nuove.
4. Si salva con il pulsante «Salva» o «Modifica» di quella sezione, come oggi.
5. Il prossimo preventivo creato riporta l'elenco nel nuovo ordine.

## Aspetto
Identico all'editor della creazione dei preventivi: stessa maniglia, stessa numerazione, stessi pulsanti e stesse animazioni durante il trascinamento. Segue il tema chiaro o scuro e le personalizzazioni di «Aspetto».

## Fasi di realizzazione
1. **Fase 1, da fare ora**: editor ordinabile in tutti i campi elenco di Parametri, con trascinamento, numerazione, sottovoci dove servono, eliminazione e aggiunta. Controllo che i testi salvati e i preventivi esistenti restino uguali.
2. **Fase 2**: copiare o spostare una voce da un elenco all'altro, ad esempio da una prestazione a un'altra, e duplicare una prestazione con tutte le sue attività.
3. **Fase 3**: modelli di note e condizioni con un nome (ad esempio «Privato», «Impresa»), da scegliere quando si crea un preventivo.

## Scelte fatte senza chiedere
- **Elenco** vuol dire qualsiasi campo di Parametri in cui ogni voce sta su una riga a sé. I campi di una sola riga (nome, indirizzo, importi) e i testi liberi di più righe senza elenco restano come sono.
- **Sottovoci**: sono attive dove l'elenco ha già i livelli o dove il preventivo li usa, cioè note e condizioni e dettagli delle prestazioni. Negli altri elenchi le righe sono solo trascinabili.
- **Trattino**: le righe che oggi iniziano con il trattino diventano automaticamente sottovoci. Non serve riscrivere nulla.
- **Salvataggio**: resta quello di oggi di ogni sezione, senza salvataggi automatici.
- **Pubblicazione online**: come sempre, «Save to GitHub» sul branch `main` per vederlo su smart-geo.vercel.app.
