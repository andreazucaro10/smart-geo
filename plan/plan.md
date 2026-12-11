# Ritocchi di colore: grafico, flag, stati e Contabilità

Una serie di correzioni ai colori del gestionale per leggere meglio il grafico della Dashboard in modalità scura, uniformare i flag dei pagamenti e distinguere meglio gli stati blu e azzurri.
Funzioni, dati e disposizione delle pagine restano invariati.

## Per chi è
Il titolare dello studio, che usa il gestionale ogni giorno, anche la sera in modalità scura.

## Funzionalità ed esperienza
- **Grafico della Dashboard (solo modalità scura)**
  - Le barre dell'anno precedente, oggi le più scure, diventano più chiare e contrastate sullo sfondo, così si distinguono bene sia dallo sfondo sia dalle barre dell'anno corrente.
  - Passando il mouse su una barra, l'importo in euro compare in **bianco pieno** su un riquadro scuro, ben leggibile.
  - In modalità chiara il grafico resta com'è oggi.
- **Flag di acconto (metà cerchio)**: la metà verde usa **esattamente lo stesso verde** del flag pieno (pagamento saldato e Comune/Catasto completati), senza differenze di tonalità.
- **Stati blu e azzurri**
  - **Lavori terminati** (Comune/Catasto) torna all'**azzurro di prima**.
  - Il **blu** usato da **Lavori in corso** (Comune/Catasto), **Pronta** (APE) e **In attesa** (Pratiche varie) diventa un po' più scuro, così si distingue chiaramente dall'azzurro di Lavori terminati.
  - Questi colori restano modificabili da Parametri → Stati.
- **Contabilità, colonna «Guadagno netto» (solo modalità scura)**: il verde dei numeri diventa lo stesso verde delle caselle «Completata» delle Pratiche comunali e catastali. In modalità chiara resta com'è oggi.

## Flusso d'uso
1. In modalità scura, apertura della Dashboard: le barre di entrambi gli anni sono ben visibili; passando sopra una barra, l'importo compare in bianco.
2. In Pratiche comunali e catastali, APE e Varie: i flag di acconto hanno lo stesso verde di quelli pieni; Lavori in corso e Lavori terminati si distinguono a colpo d'occhio.
3. In Contabilità, in modalità scura: il guadagno netto ha lo stesso verde dello stato Completata.

## Aspetto
Pulito e professionale come oggi. In modalità scura i contrasti diventano più chiari da leggere, senza colori accesi nuovi.

## Fasi di realizzazione
1. **Fase 1, da fare ora**: tutti i ritocchi sopra (grafico, importo bianco, verde dell'acconto, blu e azzurro degli stati, verde del guadagno netto), con un controllo visivo nelle due modalità.
2. **Fase 2**: anteprima dei colori degli stati in Parametri, per vedere subito come appaiono in modalità chiara e scura prima di salvarli.
3. **Fase 3**: scelta tra modalità scura «normale» e «morbida» da Parametri.

## Scelte fatte senza chiedere
- **Lavori terminati** torna al colore esatto di prima (#00b3d6).
- **Lavori in corso, Pronta e In attesa** passano dal blu attuale (#0081d1) a un blu un po' più scuro (circa #005f9e), lo stesso per tutti e tre.
- Le modifiche ai colori degli stati valgono in entrambe le modalità, perché sono impostazioni salvate.
- Il verde unico dei flag vale in entrambe le modalità: la metà del flag di acconto deve coincidere sempre con il flag pieno.
- In modalità scura le barre dell'anno precedente prendono un grigio chiaro-medio (circa #9A9A9A) e quelle dell'anno corrente restano le più chiare.
- Il riquadro dell'importo nel grafico in modalità scura diventa scuro con il testo bianco.
- Per vedere tutto online su smart-geo.vercel.app basta fare «Save to GitHub» sul branch `main` dopo la realizzazione.
