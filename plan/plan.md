# Storico incarichi del cliente in Rubrica

Nella scheda di ogni contatto in Rubrica compare l'elenco di tutti gli incarichi svolti per quel cliente: pratiche comunali e catastali, APE e pratiche varie.
Gli incarichi vengono riconosciuti dal nome del cliente, quindi quelli già inseriti compaiono subito, senza collegarli a mano.

## Per chi è
Per il titolare dello studio. Serve quando un cliente richiama o chiede un nuovo lavoro, per vedere subito cosa è già stato fatto per lui, quando, a che punto è e se è stato pagato.

## Funzionalità ed esperienza
- **Sezione «Storico incarichi»** nella scheda del cliente in Rubrica, sotto i dati del contatto.
- **Riepilogo in alto**:
  - numero totale di incarichi;
  - quanti per tipo: comunali e catastali, APE, varie;
  - totale degli importi e quanto resta da incassare.
- **Elenco degli incarichi**, dal più recente al più vecchio. Per ognuno:
  - tipo di incarico, con un'etichetta del colore della sezione;
  - data;
  - indirizzo o immobile;
  - descrizione o tipo di pratica;
  - stato attuale, con lo stesso colore usato nella sezione;
  - situazione del pagamento (pagato, acconto, da pagare), con gli stessi flag delle pratiche.
- **Filtri rapidi** sopra l'elenco: Tutti, Comunali e catastali, APE, Varie.
- **Apertura dell'incarico**: un clic su una riga apre la pratica nella sua sezione, come avviene oggi dalla ricerca generale.
- **Riconoscimento del cliente** in base al nome: maiuscole, minuscole, spazi in più e ordine di nome e cognome non contano. Per esempio, «Rossi Mario» e «MARIO ROSSI» sono lo stesso cliente.
- **Nessun incarico**: se non ci sono incarichi per quel cliente, compare un messaggio semplice.

## Flusso d'uso
1. Rubrica → clic sul cliente.
2. Si apre la scheda con i dati e, sotto, lo «Storico incarichi».
3. Si leggono il riepilogo e l'elenco, filtrabile per tipo.
4. Un clic su un incarico apre la pratica nella sua sezione.

## Aspetto
Stesso stile delle altre schede del gestionale: riepilogo in piccoli riquadri come nella dashboard e nei preventivi, elenco pulito, colori di stati e flag uguali a quelli delle sezioni. Segue la modalità chiara e scura e le personalizzazioni di «Aspetto». Su telefono l'elenco diventa una colonna di schede.

## Fasi di realizzazione
1. **Fase 1, da fare ora**: storico nella scheda del cliente in Rubrica con riepilogo, elenco di pratiche comunali e catastali, APE e varie, filtri per tipo e apertura dell'incarico con un clic.
2. **Fase 2**: aggiungere allo storico anche preventivi e fatture, ed esportarlo in PDF o Excel da consegnare o archiviare.
3. **Fase 3**: collegamento esplicito tra incarico e contatto della Rubrica, con la scelta del cliente dall'elenco quando si crea una pratica. Servirebbe a distinguere omonimi e clienti scritti in modo diverso.

## Scelte fatte senza chiedere
- **Contenuto**: solo pratiche comunali e catastali, APE e pratiche varie, come indicato. Preventivi e fatture sono rimandati alla fase 2.
- **Riconoscimento per nome**: due clienti con lo stesso nome e cognome vengono considerati la stessa persona. Un nome scritto in modo diverso, per esempio con un errore di battitura, non viene riconosciuto.
- **Totali**: «importi» e «da incassare» si basano sugli importi e sui flag di pagamento già presenti nelle pratiche, con la stessa logica della dashboard.
- **Solo lettura**: dallo storico non si modifica nulla. Per cambiare un incarico lo si apre nella sua sezione.
- **Nessun cambiamento ai dati**: pratiche e contatti esistenti restano come sono, e non serve nessuna modifica su Supabase.
- **Pubblicazione online**: come sempre, «Save to GitHub» sul branch `main` per vederlo su smart-geo.vercel.app.
