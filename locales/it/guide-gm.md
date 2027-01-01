## table | Cominciare

Ogni volta che accendi l'app puoi scegliere quale mondo riprendere oppure crearne uno nuovo. Durante la partita trovi la stessa scelta in **I miei mondi**.

Per creare un mondo scegli lo schema da cui partire e scrivi un nome. Quando un mondo non ti serve più lo puoi togliere con **Elimina**, che trovi accanto al suo nome.

Puoi creare il mondo con una piccola partita già avviata, che contiene personaggi, mostri, luoghi e una scena in corso ed è utile per capire come funziona l'app. In alternativa puoi partire dai soli modelli, che ti danno le regole e lasciano a te le schede.

Ogni mondo è una cartella che puoi aprire anche con Obsidian, e quello che scrivi da lì compare nell'app. I giocatori entrano con un link personale, che trovi nella pagina **Giocatori e mondo**.

Se è la prima volta che usi l'app comincia dalla visita guidata, che trovi in cima a questa pagina e in **I miei mondi**. Un fumetto ti indica ogni volta il pulsante da toccare, e ti accompagna dalla scelta di uno schema fino al primo scontro di un personaggio costruito da te. Per proseguire puoi toccare il punto indicato oppure usare **Avanti**, che si accende dopo che hai fatto la scelta richiesta. Se ti fermi la visita ricorda a che punto eri.

## create | Costruire un modello

Un modello descrive com'è fatto un tipo di scheda. I personaggi e i mostri sono modelli, e puoi crearne altri per le navi, per le fazioni o per qualunque cosa serva al tuo gioco.

Per aggiungerne uno apri **Costruisci** e scegli **Nuovo modello**. Tra le impostazioni c'è il ruolo, che decide come la scheda si comporta al tavolo. Un eroe si assegna a un giocatore, mentre un avversario può entrare in scena in più copie, ognuna con la propria salute. Tutto il resto, come i luoghi e gli oggetti, è una semplice scheda da consultare.

Dopo aver creato il modello puoi aggiungere i campi. Toccandone uno lo modifichi nella colonna di destra, e trascinandolo lo sposti in un altro punto o in un'altra sezione. Se usi la tastiera puoi spostarlo con Alt e le frecce.

I **Gruppi pronti** aggiungono più campi in una volta sola, come le sei caratteristiche classiche con i loro punteggi e le loro prove, i valori per combattere oppure le abilità con i tiri salvezza.

Quando cambi un modello si aggiornano anche le schede che hai già scritto.

Per togliere un modello che non ti serve tocca **Elimina** accanto al suo nome in **Costruisci**. Le schede già scritte restano tra le Altre note, e con **Annulla** il modello torna com'era.

## sheet | Tipi di campo

I campi più usati sono i numeri, che servono per i punteggi. Se a un numero aggiungi una formula, il suo risultato diventa il valore iniziale di ogni scheda nuova.

Una risorsa ha un valore attuale e un massimo, come i punti ferita, e se non indichi il massimo funziona come un contatore. Un valore calcolato invece si ricava sempre dalla sua formula, quindi nessuno può scriverlo a mano.

Con una scelta si prende una voce da un elenco che prepari tu. Il campo per i dadi contiene una formula da tirare, come il danno di un'arma, e un collegamento porta a un'altra scheda, come le armi di un personaggio.

Se metti un campo in evidenza, lo vedrai anche al tavolo e negli elenchi. Se lo riservi al Game Master, i giocatori non lo vedranno.

## rule | Formule

Nelle formule puoi usare i dadi e i nomi dei campi, e sotto ogni formula vedi il risultato calcolato con una scheda vera.

| Scrivi | Succede |
|---|---|
| `2d6 + 3` | Tira due dadi da sei e aggiunge tre |
| `4d6t3` | Tira quattro dadi e tiene i tre più alti |
| `2d20b1` | Tira due dadi e tiene il più basso |
| `3d6!` | Ritira i dadi che fanno il massimo e aggiunge il risultato |
| `(livello)d6` | Tira tanti dadi quanto è alto il livello |
| `conta(5d6, 5)` | Conta quanti dadi fanno 5 o più |
| `1d20 + forza` | Tira un dado e aggiunge il campo Forza |
| `se(livello > 4, 3, 2)` | Vale 3 se il livello supera 4, altrimenti vale 2 |
| `giu(x / 2)`, `su(x / 2)` | Arrotonda per difetto o per eccesso |
| `min(a, b)`, `max(a, b)` | Prende il valore più piccolo o il più grande |

Per il massimo di una risorsa aggiungi `_max` al suo nome, come in `punti_ferita_max`. Con il punto leggi i campi delle schede collegate, quindi se le armi hanno un campo che si chiama Peso, `armi.peso` somma il peso di tutte.

Quando usi spesso lo stesso calcolo puoi dargli un nome nella sezione Funzioni della pagina **Costruisci**. Nelle regole 5E, per esempio, `mod(forza)` è una funzione che calcola il modificatore.

## swords | Azioni

Un'azione è un pulsante che compare al tavolo e che può tirare i dadi, confrontare il risultato con una difesa e cambiare un valore del bersaglio.

Nelle formule di un'azione puoi scrivere direttamente i campi di chi agisce, come `forza`. Per leggere quelli del bersaglio usi `bersaglio.`, come in `bersaglio.classe_armatura`, e per l'oggetto usato scrivi `voce.`, come in `voce.danno`. La parola `tiro` contiene il risultato appena uscito. Mentre scrivi, l'app prova la formula su una scheda di esempio e ti avvisa se un nome non esiste.

Se a tirare deve essere chi subisce l'azione, accendi "È un tiro salvezza del bersaglio". In quel caso l'effetto arriva quando il tiro fallisce, e il registro mostra il nome di chi si è difeso.

Quando un'azione colpisce più persone insieme, `quanti_bersagli` dice quante sono e `quale_bersaglio` a che punto sei. Nella campagna pronta servono a dividere i tre colpi di Sciame di aghi. Il campo "Vale la metà se il tiro non riesce e" serve invece per gli effetti che fanno comunque qualche danno, e basta scriverci `1` perché valga sempre.

Un'azione si può ripetere per ogni scheda collegata. Se per esempio scegli il campo Armi, al tavolo comparirà un pulsante per ciascuna arma del personaggio.

Se vuoi che il pulsante compaia solo in certi casi, scrivi una condizione nel campo "Compare solo quando".

## table | Al tavolo

La pagina è divisa in sezioni, che raggiungi dalla parte alta della pagina o dalla colonna di sinistra. Contengono i personaggi in scena, la griglia condivisa, la pila degli eventi, gli orologi, le immagini con i messaggi e gli inventari. I dadi restano a destra in tutte le sezioni.

Ogni personaggio in scena è una riga che si apre e si chiude con un clic. Dentro trovi le azioni, i valori da modificare e il pulsante per leggere tutta la scheda. La riga di chi ha il turno si apre da sola.

Per far entrare qualcuno in scena scrivi il suo nome e, se è un avversario, scegli quante copie ne vuoi. Il pulsante **Iniziativa** mette tutti in ordine nella barra in alto, e con **Avanti** passi il turno al prossimo.

Gli avversari che finiscono la salute vengono segnati a terra davanti a tutti e il loro turno viene saltato, mentre quello degli eroi rimane perché potrebbero avere ancora qualcosa da tirare. In "Iniziativa e condizioni" puoi anche aggiungere una condizione, come avvelenato, e indicare per quanti turni dura.

Il vantaggio, lo svantaggio e il bonus valgono soltanto per il tiro successivo, poi tornano normali. L'opzione "Lo vedo solo io" resta invece attiva finché non la togli.

Gli orologi servono a mostrare quanto manca a un avvenimento, come l'arrivo delle guardie, e puoi tenerli nascosti ai giocatori.

## maps | Mostrare qualcosa ai giocatori

In **Immagini e messaggi** puoi mostrare un'immagine o scrivere un messaggio. I giocatori lo trovano nella stessa sezione, e quando sono in un'altra sezione del tavolo una riga in alto li avvisa che c'è qualcosa da guardare. Ci resta finché non premi **Smetti di mostrare**.

In **Griglia condivisa** chi è in scena ha una pedina, che sposti trascinandola. Ogni giocatore può spostare il proprio personaggio. Sotto la griglia puoi mettere una mappa, puoi aggiungere pedine per porte e bauli, e puoi nascondere la griglia mentre la prepari.

## backpack | Inventari

Un inventario è una lista di oggetti con le loro quantità, e può essere di tutto il gruppo o di un solo giocatore. Tutti leggono tutte le liste, mentre ogni giocatore modifica soltanto la propria e quella del gruppo. Tu puoi modificarle tutte.

Se nascondi la lista di un giocatore la vedete solo tu e quel giocatore. Se nascondi una lista del gruppo la vedi solo tu, e questo è utile per un tesoro che nessuno ha ancora trovato. Quando un oggetto ha lo stesso nome di una scheda, con un clic apri la scheda.

## trials | Generatore casuale

Il generatore lavora con i tuoi insiemi di parole. Un insieme contiene una voce per ogni riga, e se all'inizio di una riga scrivi `3x` quella voce uscirà con una frequenza tre volte maggiore.

Per combinare più insiemi toccane i nomi nella parte alta della pagina e scrivi le parole che li uniscono, per esempio `{Insegne} di {Luoghi}`. Quando premi **Genera** compaiono i risultati, e di ognuno puoi fare una scheda, mostrarlo ai giocatori oppure tenerlo da parte. Le combinazioni che ti piacciono si salvano con un nome e si possono usare dentro altre combinazioni.

| Che cosa scrivi | Che cosa succede |
|---|---|
| `{Nomi}` | Pesca dall'insieme Nomi |
| `{Luoghi}` | Se non c'è un insieme con quel nome, pesca tra le tue schede di quel tipo |
| `{2d6}` | Tira i dadi |
| `{rosso\|nero\|}` | Sceglie tra rosso, nero e niente |
| `{~Nomi}` | Inventa una parola che somiglia a quelle dell'insieme |
| `{^Nomi}` | Mette la maiuscola |
| `{eroe=Nomi}` | Pesca un nome e lo ricorda, così più avanti `{eroe}` scrive lo stesso |

L'insieme chiamato "Nomi" serve anche a dare un nome alle schede create a caso. Se ne vuoi uno diverso per i mostri, chiamalo "Nomi: Mostri".

In fondo alla pagina puoi importare i file di Tracery, un formato libero usato da molti generatori, e scaricare i tuoi insiemi nello stesso formato. Le parole inventate, le scelte con la barra e i dadi non esistono in Tracery, quindi in quel file restano scritti tra parentesi graffe.

## bonds | Collegamenti e segreti

Mentre scrivi una nota puoi collegare un'altra scheda aprendo due parentesi quadre, cioè `[[`. Se la scheda non esiste ancora, toccando il collegamento potrai crearla.

Se vuoi cambiare il nome di una scheda conviene farlo da qui, perché l'app aggiorna i collegamenti, la scena e la scheda assegnata al giocatore. Rinominando il file con Obsidian dovresti riassegnare la scheda a mano nella pagina Giocatori e mondo.

Le schede nascoste le vedi soltanto tu, insieme al giocatore che le ha scritte quando non sono tue. Dentro una scheda visibile puoi comunque scrivere un segreto, che resta riservato a te oppure a un giocatore scelto.

```
> [!segreto]
> Questo lo leggo solo io.

> [!segreto|Anna]
> Questo lo leggiamo io e Anna.
```

Anche i commenti di Obsidian, scritti tra due coppie di `%%`, restano nascosti ai giocatori. Se un giocatore modifica un testo che contiene un tuo segreto non lo vede e non lo cancella, perché l'app lo conserva in fondo.

## clock | Tornare indietro

Al tavolo, negli elenchi, nelle schede e in Costruisci la colonna di destra mostra l'ultima modifica con il pulsante per annullarla. Se hai aperto un dettaglio può servire chiuderlo per vederla, e sul telefono la trovi in fondo alla pagina. L'annullamento funziona anche con i modelli e con le schede spostate nel cestino. L'app ricorda le ultime 100 modifiche finché resta accesa.

Con **Torna più indietro** scegli una modifica precedente e la annulli insieme a tutte quelle venute dopo. Se cambi idea usa **Ripeti**. Da tastiera puoi usare Ctrl+Z e Ctrl+Maiusc+Z quando il cursore non è in un campo di testo.

Se una scheda è stata cambiata anche con Obsidian l'app non la sovrascrive, e ti chiede se vuoi lasciarla com'è e passare alla modifica precedente.

## options | Copie e condivisione

Per eliminare un mondo tocca **Elimina** accanto al suo nome in **I miei mondi**, poi scrivi la parola che ti viene chiesta. La sua cartella viene spostata in `.trash`, dentro la cartella dei mondi. Se vuoi recuperarlo riporta la cartella dov'era e togli il numero dal nome, e il mondo tornerà in **I miei mondi**.

Per fare una copia di sicurezza di un mondo basta copiare la sua cartella. Se invece vuoi dare a un'altra persona soltanto le regole e i modelli, passale il file `system.json`.

Per usare le stesse regole in un secondo mondo, creane uno nuovo e scegli come punto di partenza il mondo che hai già.

Anche la lingua si sceglie nella pagina **Opzioni**, e vale per il browser che stai usando. I nomi dei campi e i testi di un mondo restano nella lingua in cui sono stati scritti.
