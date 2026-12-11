# Personalizzazione dell'aspetto: modalità chiara e modalità scura

Una nuova area in Parametri di sistema dove si cambia l'aspetto di ogni elemento del gestionale: colori, font, dimensione, grassetto e corsivo.
Le impostazioni sono separate in due sezioni ben distinte, una per la modalità chiara e una per la modalità scura. Funzioni e dati non cambiano.

## Per chi è
Il titolare dello studio, che usa il gestionale ogni giorno in entrambe le modalità e vuole decidere da solo come appare ogni parte.

## Funzionalità ed esperienza
- **Nuova voce in Parametri di sistema: «Aspetto»**, con due schede ben separate in alto:
  - **Modalità chiara**, con un'icona a sole e uno sfondo chiaro;
  - **Modalità scura**, con un'icona a luna e uno sfondo scuro.
  Ogni scheda modifica solo la sua modalità. Il titolo della scheda aperta ricorda sempre quale modalità si sta modificando.
- **Elenco degli elementi diviso per zona.** Ogni zona si apre e si chiude:
  - **Generale**: sfondo delle pagine, testo normale, testo secondario, titoli di pagina, sottotitoli, link, testo selezionato con il mouse;
  - **Barra laterale e barra in alto**: sfondo, voci del menu, voce attiva, titoli dei gruppi, nome dello studio, ricerca;
  - **Pulsanti**: principale, secondario («Prestazioni professionali», «Sposta alla settimana dopo»), contorno, eliminazione;
  - **Campi di scrittura**: sfondo, testo, bordo, bordo quando si scrive, etichette, suggerimenti;
  - **Tabelle**: intestazione delle colonne, righe, riga sotto il mouse, bordi, totali, testo delle celle;
  - **Popup e finestre**: sfondo, titolo, bordo, sfondo scurito dietro;
  - **Riquadri e schede**: sfondo, bordo, titoli dei riquadri;
  - **Flag e pagamenti**: completato, pronto non inviato, da fare, non previsto, acconto, saldato, omaggio;
  - **Dashboard**: numeri dei riquadri, barre del grafico (anno precedente e anno corrente), riquadro dell'importo, pulsanti di creazione rapida;
  - **Agenda settimanale**: intestazione dei giorni, giorno di oggi, schede delle attività, attività completate;
  - **Contabilità**: tasse, guadagno netto, totali, mesi;
  - **Preventivi**: pulsanti degli stati e righe;
  - **Stati delle pratiche** (Comune/Catasto, APE, Varie) e **categorie dell'Agenda**: un colore per ciascuno, diverso in chiara e in scura.
- **Per ogni elemento**, compaiono solo le proprietà che hanno senso per quell'elemento:
  - colore del testo, colore di sfondo, colore del bordo;
  - font, scelto da un elenco di circa 10 font professionali già pronti;
  - dimensione del testo;
  - grassetto (normale, medio, grassetto, molto grassetto) e corsivo.
- **Anteprima dal vivo**: ogni modifica si vede subito nel gestionale e in un piccolo riquadro di esempio accanto all'elemento, prima di salvare.
- **Pulsanti per ogni elemento e per ogni scheda**:
  - **Ripristina** riporta l'elemento all'aspetto di oggi;
  - **Ripristina tutta la modalità** riporta l'intera modalità chiara o scura all'aspetto di oggi.
- **Salvataggio** con un unico pulsante **Salva** per scheda. Le impostazioni valgono su ogni computer e telefono con cui si entra nel gestionale.
- **Ricerca** in cima all'elenco, per trovare subito un elemento: ad esempio, scrivendo «guadagno» compare «Contabilità → Guadagno netto».

## Flusso d'uso
1. Parametri di sistema → **Aspetto**.
2. Scelta della scheda **Modalità chiara** o **Modalità scura**.
3. Apertura di una zona, ad esempio «Tabelle», e scelta di un elemento, ad esempio «Intestazione delle colonne».
4. Modifica di colore, font, dimensione o grassetto: il cambiamento si vede subito.
5. **Salva**. In caso di ripensamento, **Ripristina** sull'elemento o sull'intera modalità.

## Aspetto
Coerente con lo stile pulito di oggi:
- elenco a due colonne, con gli elementi a sinistra e i comandi a destra;
- selettori di colore con il codice visibile;
- un menu a tendina per font e grassetto;
- un cursore per la dimensione.

Le due schede si distinguono a colpo d'occhio: quella chiara su fondo chiaro, quella scura su fondo scuro.

## Fasi di realizzazione
1. **Fase 1, da fare ora**:
   - area «Aspetto» con le due schede separate e l'elenco completo degli elementi per zona;
   - colori, font, dimensione, grassetto e corsivo;
   - colori di stati e categorie distinti per modalità;
   - anteprima dal vivo, ricerca, ripristino e salvataggio.
2. **Fase 2**: modalità «tocca per modificare». Si attiva un interruttore, si clicca direttamente su qualsiasi scritta o casella in qualunque pagina e si apre il pannello per modificarla. Copre anche gli elementi non presenti nell'elenco.
3. **Fase 3**: temi salvati con un nome (ad esempio «Sera», «Ufficio») tra cui passare con un clic, ed esportazione e importazione dell'aspetto per conservarne una copia.

## Scelte fatte senza chiedere
- **Elenco degli elementi.** «Elemento per elemento» in questa prima fase significa un elenco completo degli elementi del gestionale divisi per zona, circa un centinaio. Il clic diretto su qualunque scritta arriva nella fase 2.
- **Valori di partenza.** All'inizio ogni elemento ha l'aspetto di oggi, quindi non cambia nulla finché non si modifica qualcosa.
- **Colori di stati e categorie.** Diventano due colori ciascuno, uno per la chiara e uno per la scura. Il colore scuro di partenza è quello attuale, cioè la tinta unificata per famiglia. I colori di stati e categorie si potranno modificare sia nell'area «Aspetto» sia nelle loro sezioni di sempre in Parametri. Lì comparirà anche il secondo colore, per la modalità scura.
- **Font.** I font sono scelti da un elenco fisso di font professionali, senza caricare font propri.
- **Validità.** Le impostazioni valgono per tutto il gestionale e per chiunque vi acceda, non per singolo utente.
- **Leggibilità.** Se il colore del testo è troppo simile allo sfondo, compare un avviso «poco leggibile», ma la scelta resta libera.
- **Pubblicazione online.** Per vedere la nuova area anche su smart-geo.vercel.app basta «Save to GitHub» sul branch `main` dopo la realizzazione. Le impostazioni salvate valgono subito anche online, perché stanno nel database.
