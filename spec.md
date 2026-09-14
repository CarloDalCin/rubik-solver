# Specifica di Progetto: Rubik's Cube Solver Web App (PWA)

Documento di specifica per la realizzazione software di una Web Application avanzata ed installabile (PWA) per l'analisi, la configurazione, la validazione e la risoluzione guidata step-by-step del Cubo di Rubik in 3D.

---

## 🚀 Obiettivi del Progetto
1. **Modello 3D Interattivo**: Rappresentazione 3D dinamica del Cubo di Rubik con rotazioni animate fluide, controlli di visuale (OrbitControls), ed editing diretto dei colori.
2. **Editor di Configurazione dei Colori**: Selettore colori sia su mappa 2D svincolata (Net View) che direttamente sul cubo 3D. Generatore di mescolamento (Scramble) casuale valido.
3. **Engine di Validazione dello Stato**: Verifica sintattica e fisica dello stato del cubo (conteggio faccette, orientamento angoli/spigoli, parità di permutazione, combinazioni pezzi impossibili) con report diagnostico in tempo reale.
4. **Algoritmo di Risoluzione**: Implementazione di un algoritmo di risoluzione (Kociemba / CFOP Solver) per generare la sequenza ottimale o quasi-ottimale di mosse con spiegazione delle fasi.
5. **Navigazione Step-by-Step**: Controlli completi di riproduzione (Avanti, Indietro, Play, Pausa, Slider velocità) per guidare l'utente alla risoluzione fisica del cubo.
6. **Progressive Web App (PWA)**: Supporto per installazione diretta su dispositivi Desktop e Mobile da browser con supporto offline.
7. **Design e UI Premium**: Interfaccia utente moderna ed elegante in stile Dark Glassmorphism, completamente responsive ed in lingua italiana.

---

## 📋 Fasi di Sviluppo

### Fase 1: Setup Progetto e Architettura Software
- Inizializzazione progetto React + TypeScript con Vite.
- Installazione librerie 3D e grafica (`three`, `@react-three/fiber`, `@react-three/drei`, `lucide-react`, `canvas-confetti`).
- Definizione struttura directory e sistema dei colori (Design System CSS Glassmorphism).
- Configurazione PWA (`manifest.json`, Service Worker, icone).

### Fase 2: Modello Dati e Logica del Cubo di Rubik
- Definizione dei tipi: Faccia (`U, D, L, R, F, B`), Colori (`W, Y, G, B, R, O`), Mosse (`R, R', R2, L...`).
- Rappresentazione dello stato a 54 faccette (Facelet Array) e conversione in blocchi 3D (27 cubetti).
- Implementazione delle permutazioni di ciascuna mossa standard e inverse/doppie.
- Generatore di Scramble casuale e validato.

### Fase 3: Engine di Validazione dello Stato del Cubo
- **Verifica Conteggio**: Controllo esatto di 9 faccette per ciascuno dei 6 colori.
- **Verifica Centri**: Controllo presenza e posizione unica dei 6 centri.
- **Verifica Orientamento Angoli**: Somma degli orientamenti degli 8 angoli modulo 3 = 0.
- **Verifica Orientamento Spigoli**: Somma degli orientamenti dei 12 spigoli modulo 2 = 0.
- **Verifica Parità di Permutazione**: Parità della permutazione degli spigoli = Parità della permutazione degli angoli.
- **Verifica Validità dei Pezzi**: Assenza di angoli o spigoli duplicati o con accoppiamenti di colore impossibili (es. colori opposti sullo stesso pezzo).
- Generazione di messaggi di errore ed avviso chiari ed esplicativi in italiano.

### Fase 4: Algoritmo di Risoluzione (Solver Engine)
- Implementazione del risolutore di tipo Kociemba Two-Phase / CFOP solver.
- Conversione della soluzione in notazione standard di Singmaster (`U, U', U2, D, D', D2, L, L', L2, R, R', R2, F, F', F2, B, B', B2`).
- Suddivisione della soluzione in fasi didattiche (Cross, F2L, OLL, PLL / Fase 1 e Fase 2).
- Ottimizzazione delle mosse ridondanti (es. `R R` -> `R2`, `U U'` -> nulla).

### Fase 5: Visualizzazione 3D ed Editor Colori Interattivo
- Scena Three.js / React Three Fiber con illuminazione studio e materiali speculari/opachi realistici.
- Animazione 3D fluida delle facce durante l'esecuzione di una mossa con temporizzazione dinamica.
- Componente Editor 2D (Net View con 6 facce aperte) per selezionare il colore attivo e dipingere le faccette.
- Supporto al click 3D sul cubo per dipingere le faccette direttamente nello spazio tridimensionale.

### Fase 6: UI di Risoluzione Step-by-Step e Player Mosse
- Barra temporale della soluzione con evidenziazione della mossa corrente.
- Pulsanti di navigazione: `Prima Mossa`, `Mossa Precedente`, `Play/Pausa`, `Mossa Successiva`, `Ultima Mossa`.
- Selettore di velocità di riproduzione (0.5x, 1x, 2x, 4x).
- Descrizione in linguaggio naturale della mossa attiva (es. *"Ruota la faccia destra in senso orario"*).
- Animazione di vittoria con coriandoli alla risoluzione completa.

### Fase 7: Funzionalità PWA e Installazione Web App
- Creazione file `manifest.webmanifest` con metadata, temi, display standalone e icone responsive.
- Implementazione del Service Worker per il caching e funzionamento offline.
- Gestione dell'evento `beforeinstallprompt` con pulsante dedicato "Installa App" nell'header con feedback sull'esito.

### Fase 8: Rifinitura UI/UX, Testing e Verifica Completezza
- Stile CSS Dark Mode raffinato con effetti neon/glassmorphism, responsività mobile-first.
- Test di validazione su svariate configurazioni valide e invalide del cubo.
- Verifica build di produzione con `npm run build`.

---

## 🎨 Schema Colori Standard Cubo di Rubik
- **U (Up / Superiore)**: Bianco (`#FFFFFF`)
- **D (Down / Inferiore)**: Giallo (`#FFD500`)
- **F (Front / Frontale)**: Verde (`#009E60`)
- **B (Back / Posteriore)**: Blu (`#0051BA`)
- **L (Left / Sinistra)**: Arancione (`#FF5800`)
- **R (Right / Destra)**: Rosso (`#C41E3A`)
