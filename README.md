# Rubik 3D Solver · Algebra Lineare SO(3), Kociemba & Scanner

Applicazione Web installabile (PWA) e responsive in 3D per la configurazione, scansione tramite fotocamera, validazione matematica e risoluzione guidata passo-passo del Cubo di Rubik (3×3×3).

---

## Caratteristiche Principali

- **Motore di Algebra Lineare ($\mathbb{R}^3$ / $SO(3)$)** ([`src/utils/linearAlgebra.ts`](src/utils/linearAlgebra.ts)):
  - Geometria esatta delle 54 faccette espressa come coppie vettoriali $(\vec{p}_i, \vec{n}_i)$ in sistema destrorso.
  - Tutte le 18 mosse Singmaster derivano dalla **formula di rotazione di Rodrigues** $R = I + \sin(\theta)K + (1 - \cos(\theta))K^2$, con verifica di ortogonalità ($R^T R = I_3$) e determinante $\det(R) = +1$.
  - Generazione automatica delle matrici di permutazione $P_{54 \times 54}$, decomposizione in cicli disgiunti, ordine $P^k = I_{54}$ e controllo di chiralità dei 6 centri nel gruppo ottaedrico chirale $O \subset SO(3)$ (24 rotazioni proprie).
  - **Ispettore interattivo Algebra Lineare** per visualizzare matrice $3 \times 3$, asse, angolo, piano attivo, cicli di permutazione e applicare la mossa direttamente sul cubo 3D.

- **Risolutore Two-Phase di Kociemba in TypeScript puro** ([`src/utils/kociembaSolver.ts`](src/utils/kociembaSolver.ts)):
  - Zero dipendenze esterne: deriva le mosse base direttamente da `linearAlgebra.ts`, garantendo isomorfismo al 100% con il modello 3D e le permutazioni.
  - Risolve qualsiasi configurazione fisicamente valida (anche con centri ruotati nello spazio $SO(3)$) in ~21–26 mosse in pochi millisecondi, suddividendo la soluzione in **Fase 1** (riduzione al sottogruppo $G_1$) e **Fase 2** (risoluzione in $G_1$).
  - Auto-verifica finale che applica la sequenza calcolata tramite il motore di permutazione per confermare lo stato risolto.

- **Scanner con Fotocamera Guidato** ([`src/components/CameraScannerModal.tsx`](src/components/CameraScannerModal.tsx)):
  - Dialog nativo `<dialog>` con acquisizione guidata delle 6 facce (`F → R → B → L → U → D`), mirino 3×3 live e suggerimenti visivi di orientamento.
  - Classificazione percettiva nello spazio colore **CIE L\*a\*b\*** ([`src/utils/colorClassifier.ts`](src/utils/colorClassifier.ts)) calibrata sui colori dei centri, con correzione manuale in un tap e fallback **Carica Foto** per dispositivi senza fotocamera o permessi negati.

- **Modello 3D Interattivo & Interfaccia Rinnovata**:
  - Rendering Three.js con animazioni fluide delle singole fette lungo l'asse $SO(3)$, ombre/illuminazione bilanciate e distinzione tra rotazione camera (drag) e pittura tasselli (click intenzionale).
  - **Modalità Completa (Studio Desktop)**: cubo 3D + player a sinistra, schede laterali per Editor 2D, Mosse/Scramble, Algebra Lineare e Riepilogo Soluzione.
  - **Modalità Semplice (Smartphone)**: layout essenziale e touch-friendly con azioni immediate (`Scansiona`, `Mescola`, `Risolvi`), editor compatto e player passo-passo semplificato.

- **Engine di Validazione dello Stato** ([`src/utils/cubeValidator.ts`](src/utils/cubeValidator.ts)):
  - Conteggio colori (9 per ciascuno dei 6 colori).
  - Chiralità dei centri in $SO(3)$ ($\det = +1$).
  - Somma torsione angoli $\pmod 3 = 0$.
  - Somma orientamento spigoli $\pmod 2 = 0$.
  - Parità di permutazione tra angoli e spigoli.

- **Progressive Web App (PWA)**: Supporto offline con Service Worker (`sw.js`) e `manifest.json` per l'installazione su desktop e smartphone.

---

## Tecnologie Utilizzate

- **Framework**: React 18 + TypeScript
- **Build Tool**: Vite 5
- **Motore 3D**: Three.js (`OrbitControls`)
- **Icone & Effetti**: Lucide React + Canvas Confetti
- **Styling**: Design system Vanilla CSS responsive (token CSS, Container Queries, safe-area insets)

---

## Struttura del Codice

```text
rubik-solver/
├── public/
│   ├── favicon.svg
│   ├── manifest.json
│   └── sw.js
├── scripts/
│   └── verify-solver.ts            # Test automatici assiomi SO(3), validatore e 50+ scramble
├── src/
│   ├── components/
│   │   ├── CameraScannerModal.tsx  # Dialog nativo scanner fotocamera 6 facce + fallback foto
│   │   ├── ColorPickerNet.tsx      # Editor 2D a croce / modalità semplificata
│   │   ├── Cube3D.tsx              # Canvas Three.js con animazioni fette SO(3)
│   │   ├── Header.tsx              # Intestazione con switch Semplice/Completa
│   │   ├── LinearAlgebraPanel.tsx  # Ispettore matrici 3×3, parametri ℝ³ e cicli P₅₄×₅₄
│   │   ├── ManualScrambleEditor.tsx# Tastiera Singmaster e generatore scramble
│   │   ├── PWAInstallPrompt.tsx    # Gestore installazione PWA
│   │   ├── SolverControls.tsx      # Player passo-passo e timeline mosse
│   │   └── ValidationBadge.tsx     # Report diagnostico in tempo reale
│   ├── types/
│   │   └── cube.ts
│   ├── utils/
│   │   ├── colorClassifier.ts      # Conversione RGB→Lab e calibrazione colori
│   │   ├── cubeConstants.ts        # Palette WCA, etichette e descrizioni in italiano
│   │   ├── cubeSolver.ts           # Wrapper risolutore e ottimizzatore mosse
│   │   ├── cubeState.ts            # Applicazione permutazioni, inversioni e scramble
│   │   ├── cubeValidator.ts        # Validatore fisico (chiralità, parità, orientamenti)
│   │   ├── kociembaSolver.ts       # Risolutore Two-Phase di Kociemba (TypeScript puro)
│   │   └── linearAlgebra.ts        # Geometria ℝ³, Rodrigues SO(3) e permutazioni
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
└── vite.config.ts
```

---

## Guida all'Uso Locale

```bash
# Installazione dipendenze
npm install

# Server di sviluppo
npm run dev

# Type-check & build di produzione
npm run lint
npm run build
```

### Verifica matematica e test del risolutore

È possibile eseguire la suite di verifica (assiomi $SO(3)$, validatore, *Superflip*, *Checkerboard*, *Cube-in-a-Cube*, cubo con centri ruotati e 50 scramble casuali da 25 mosse) con:

```bash
./node_modules/.bin/esbuild scripts/verify-solver.ts --bundle --platform=node --outfile=/tmp/verify-solver.cjs && node /tmp/verify-solver.cjs
```
