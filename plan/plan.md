# Evidenziazione del testo e modalità scura più riposante

Una correzione dell'aspetto del gestionale: il testo selezionato con il mouse diventa più visibile, e nella modalità scura i colori diventano più morbidi da guardare. Funzioni, dati e disposizione delle pagine restano come sono.

## Per chi è
Per il titolare dello studio, che usa il gestionale tutti i giorni, sia di giorno sia la sera in modalità scura.

## Funzionalità ed esperienza
- **Evidenziazione in grigio grafite**: quando si seleziona del testo con il mouse (righe delle tabelle, note, campi, preventivi), lo sfondo della selezione diventa grigio grafite al posto dell'azzurro chiaro di oggi.
  - Modalità chiara: grafite medio, con il testo selezionato che diventa bianco per restare leggibile.
  - Modalità scura: grafite chiaro, con il testo selezionato scuro.
  - Vale in tutto il gestionale: tabelle, popup, campi di scrittura e caselle espandibili.
- **Modalità scura ammorbidita (leggermente)**: i colori restano gli stessi e ognuno resta riconoscibile, ma meno acceso e meno saturo. Riguarda:
  - gli stati colorati (Completata, Da fare, Pronta, Saltata, Inviato, Accettato, Rifiutato, Non necessario);
  - i flag verdi, arancioni e grigi e i pallini dei pagamenti;
  - i badge del registro di Sicurezza e i riquadri di avviso;
  - i colori dei grafici in Dashboard;
  - il testo principale, che passa dal bianco pieno a un bianco leggermente spento;
  - i bordi e le linee delle tabelle, meno marcati.
- La modalità chiara non cambia, tranne il colore dell'evidenziazione.

## Flusso d'uso
1. L'utente seleziona del testo con il mouse: la selezione compare in grigio grafite, ben visibile.
2. L'utente passa alla modalità scura con il pulsante in alto: le pagine mantengono lo stesso aspetto e gli stessi colori, ma con toni più morbidi.

## Aspetto
Pulito e professionale come oggi. La modalità scura diventa più calma, con contrasti meno violenti tra sfondo, testo e colori degli stati, adatta a un uso prolungato la sera. Il contrasto resta abbastanza alto da leggere bene tutti i testi.

## Fasi di realizzazione
1. **Fase 1, da fare ora**: evidenziazione in grigio grafite in entrambe le modalità e ammorbidimento leggero di tutti i colori della modalità scura (stati, flag, pagamenti, badge, avvisi, grafici, testo e bordi). Controllo visivo di tutte le pagine principali in entrambe le modalità.
2. **Fase 2**: regolazione dell'intensità della modalità scura da Parametri (normale o morbida), se dopo l'uso quotidiano servisse più controllo.
3. **Fase 3**: passaggio automatico alla modalità scura la sera o in base all'impostazione del computer.

## Scelte fatte senza chiedere
- Il testo selezionato cambia colore (bianco in modalità chiara, scuro in modalità scura), così resta leggibile sopra il grafite.
- In modalità chiara resta tutto com'è, tranne l'evidenziazione.
- In modalità scura cambiano solo le tonalità: nessun colore viene sostituito con un altro e gli stati restano distinguibili tra loro.
- Rientra nell'ammorbidimento anche il testo principale della modalità scura, non solo i colori degli stati.
- Come per le modifiche precedenti, per vederla online su smart-geo.vercel.app basta fare «Save to GitHub» sul branch `main` dopo la realizzazione.
