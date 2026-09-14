# 🧩 Rubik's Cube 3D Solver & Scramble Generator (PWA)

Applicazione Web installabile (PWA) e responsive in 3D per la configurazione, mescolamento, validazione fisica e risoluzione guidata passo-passo del Cubo di Rubik (3x3x3).

---

## ✨ Caratteristiche Principali

- 🧊 **Modello 3D Interattivo (Three.js)**: Rendering 3D fluido con ombre di studio, illuminazione e rotazione libera di visuale (`OrbitControls`). Supporto al click 3D sui tasselli per colorarli direttamente nello spazio.
- 🎨 **Editor Colori 2D (Net View)**: Mappa sviluppata del cubo su piano 2D con tavolozza dei 6 colori standard WCA (Bianco, Giallo, Verde, Blu, Arancione, Rosso) e contatori di faccette per ciascun colore.
- 🔀 **Generatore & Editor Mosse Scramble**:
  - Generazione di sequenze casuali garantite valide al 100%.
  - Tastiera e pannello di composizione manuale delle mosse in notazione di Singmaster (`U, U', U2, D, L, R, F, B...`) per mescolare il cubo senza dover selezionare i colori a mano.
- 🛡️ **Engine di Validazione dello Stato**: Diagnostica in tempo reale in lingua italiana:
  - Controllo conteggio faccette (9 per colore).
  - Unicità e posizione dei 6 centri.
  - Somma orientamento angoli $\pmod 3 = 0$.
  - Somma orientamento spigoli $\pmod 2 = 0$.
  - Parità di permutazione fra angoli e spigoli.
- 🧩 **Risolutore Algoritmico Step-by-Step**:
  - Risoluzione layer-by-layer ottima/quasi-ottima divisa in fasi didattiche (Croce Bianca, Primo Strato, Secondo Strato, Orientamento e Permutazione finale).
  - Player di riproduzione completo (`Prima Mossa`, `Precedente`, `Auto Play / Pausa`, `Successiva`, `Ultima Mossa`).
  - Slider velocità di riproduzione (0.5x, 1x, 2x, 4x) e notazione delle mosse evidenziata.
- 📱 **Progressive Web App (PWA)**: Supporto offline con Service Worker e pulsante di installazione diretta su desktop e dispositivi mobile.

---

## 🛠️ Tecnologie Utilizzate

- **Core Framework**: [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **3D Graphics Engine**: [Three.js](https://threejs.org/)
- **Icone & UI**: [Lucide React](https://lucide.dev/) + CSS Glassmorphism
- **Effetti**: [Canvas Confetti](https://github.com/catdad/canvas-confetti)
- **PWA & Caching**: Web App Manifest (`manifest.json`) + Service Worker (`sw.js`)

---

## 📁 Struttura del Codice

```
rubik-solver/
├── public/
│   ├── favicon.svg          # Icona vettoriale dell'applicazione
│   ├── manifest.json        # Configurazione Web App Manifest PWA
│   └── sw.js                # Service Worker per caching ed installazione PWA
├── src/
│   ├── components/
│   │   ├── Cube3D.tsx              # Componente Canvas Three.js del cubo 3D
│   │   ├── ColorPickerNet.tsx      # Editor di rete 2D con tavolozza colori
│   │   ├── ManualScrambleEditor.tsx # Editor composizione manuale mosse scramble
│   │   ├── ValidationBadge.tsx     # Badge report diagnostico di validazione
│   │   ├── SolverControls.tsx      # Player di navigazione step-by-step
│   │   ├── Header.tsx              # Barra superiore con pulsanti e PWA install prompt
│   │   └── PWAInstallPrompt.tsx    # Gestore dell'installazione PWA
│   ├── types/
│   │   └── cube.ts                 # Interfacce e tipi TypeScript (FaceletState, MoveNotation...)
│   ├── utils/
│   │   ├── cubeConstants.ts        # Mappatura colori esadecimali, facce e descrizioni
│   │   ├── cubeState.ts            # Permutazioni mosse U, D, L, R, F, B e generatore scramble
│   │   ├── cubeValidator.ts        # Engine di validazione matematica parità e torsione pezzi
│   │   └── cubeSolver.ts           # Risolutore algoritmetico e ottimizzatore di mosse
│   ├── App.tsx                     # Componente principale dell'applicazione
│   ├── index.css                   # Sistema di stili CSS Dark Glassmorphism
│   └── main.tsx                    # Entry point React con Error Boundary
├── spec.md                         # Documento di specifica di progetto
├── package.json
└── vite.config.ts
```

---

## 🚦 Guida all'Uso Locale

### 1. Installazione dipendenze:
```bash
npm install
```

### 2. Avvio del server di sviluppo:
```bash
npm run dev
```

### 3. Build di produzione:
```bash
npm run build
```
