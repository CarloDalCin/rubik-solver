# Rubik 3D Solver · Native Shell (Android / iOS / Web), SO(3) & Kociemba

Applicazione **nativa cross-platform** realizzata con [Native Shell (`nsh`)](https://nsh.dev/) — oltre alla Web App PWA originale React/Vite — per la configurazione, scansione guidata tramite fotocamera/foto con frecce di orientamento, validazione matematica e risoluzione passo-passo del Cubo di Rubik (3×3×3).

---

## Download APK Android (Native Shell)

Puoi scaricare direttamente l'APK Android pronto per l'installazione dalla pagina delle **GitHub Releases**:

- 👉 **[Ultime Release su GitHub (`v1.0.0`)](https://github.com/CarloDalCin/rubik-solver/releases/tag/v1.0.0)** — file `rubik-solver-3d-v1.0.0-android.apk` (`arm64-v8a` e `armeabi-v7a`, Android 8.0+ / API 26–35).

> Nota: l'APK della release è firmato con chiave di debug per test e installazione diretta (sideload). Per pubblicazione su Google Play Store è sufficiente aggiungere `--keystore` al comando `nsh package --target android`.

---

## Novità Principali

### 1. App Nativa con Native Shell (`nsh-app/`)
- **Design nativo Android e iOS** tramite token semantici `light`/`dark` ([`nsh-app/theme.json`](nsh-app/theme.json)):
  - **iOS**: `UITabBar` di sistema (incluso stile Liquid Glass su iOS 26), gesture native e `Haptics` UIKit.
  - **Android**: Material 3 Navigation Bar, ripple nativi, `BackHandler` hardware e `Haptics` di sistema.
  - **Web & Desktop**: fallback pulito con `<Tabs>` centrato e layout responsive (`max-w-[760px]`).
- **Cubo 3D nativo su `<Canvas>`** ([`nsh-app/components/CubeCanvas3D.tsx`](nsh-app/components/CubeCanvas3D.tsx)): proiezione prospettica in tempo reale guidata direttamente da `FACELET_GEOMETRY` e `MOVE_TRANSFORMS` in `SO(3)`, rotazione touch, tap-to-paint e freccia direzionale curva per la mossa successiva.
- **Risolutore Two-Phase di Kociemba ottimizzato per QuickJS** ([`src/utils/kociembaSolver.ts`](src/utils/kociembaSolver.ts)): generazione asincrona a chunk senza allocazioni di heap (`buildPrunTableAsync` con code `Uint16Array`) per rispettare il budget di esecuzione di QuickJS su smartphone e risolvere qualsiasi cubo valido in ~21–26 mosse in pochi millisecondi.

### 2. Scansione Fotocamera & Orientamento Guidato con Frecce Overlay
- Flusso guidato delle 6 facce (`F → R → B → L → U → D`) in [`src/utils/scanOrientation.ts`](src/utils/scanOrientation.ts):
  - **Banner con freccia direzionale** che mostra chiaramente **come girare il cubo** rispetto alla faccia precedente (**Prec**) e alla faccia successiva (**Pross**).
  - **Overlay freccia animata** nel mirino fotocamera e **4 indicatori dei colori adiacenti** (`↑ Sopra`, `↓ Sotto`, barra sinistra e destra) corrispondenti alla geometria 3D del cubo.
  - **Pulsanti rapidi `Ruota foto -90°` / `+90°`** per correggere al volo qualsiasi foto scattata o caricata dalla **Galleria** nativa (`Picker.pickImages()`).
  - **Auto-orientamento automatico (`autoOrientScannedFaces`)**: al termine della scansione, ricerca tra le $4^6 = 4096$ rotazioni possibili la correzione minima che rende fisicamente risolvibile il cubo, riducendo al minimo gli errori di rotazione delle foto.
  - Classificazione percettiva **CIE L\*a\*b\*** calibrata sui centri con pennello di correzione in un tap (disponibile sia nell'app `nsh` sia nella Web App [`src/components/CameraScannerModal.tsx`](src/components/CameraScannerModal.tsx)).

### 3. Motore di Algebra Lineare ($\mathbb{R}^3$ / $SO(3)$) & Validatore
- **Geometria e Rodrigues** ([`src/utils/linearAlgebra.ts`](src/utils/linearAlgebra.ts)): tutte le 18 mosse Singmaster sono matrici ortogonali proprie $R \in SO(3)$ con verifica $R^T R = I_3$, $\det(R) = +1$, permutazioni $P_{54 \times 54}$, cicli disgiunti e ordine $P^k = I_{54}$.
- **Ispettore interattivo** nella scheda **Algebra** (sia `nsh-app` sia Web App).
- **Validazione fisica completa** ([`src/utils/cubeValidator.ts`](src/utils/cubeValidator.ts)): conteggio 9 faccette per colore, chiralità dei centri nel gruppo ottaedrico $O \subset SO(3)$, torsione angoli $\pmod 3 = 0$, orientamento spigoli $\pmod 2 = 0$ e parità delle permutazioni.

---

## Struttura del Progetto

```text
rubik-solver/
├── nsh.json                        # Manifest Native Shell (Android/iOS/Web/Desktop)
├── nsh-app/                        # App nativa cross-platform (nsh TSX)
│   ├── App.tsx                     # Shell Window + 4 NavStack + TabBar iOS/Android
│   ├── App.test.tsx                # Test E2E headless su QuickJS (scramble + Kociemba + scanner)
│   ├── store.ts                    # State management reattivo con signals
│   ├── theme.json                  # Token semantici Light & Dark (Material 3 / UIKit)
│   ├── assets/icon.png             # Icona app 1024×1024
│   ├── components/CubeCanvas3D.tsx # Renderer 3D nativo su <Canvas> con animazioni SO(3)
│   ├── pages/                      # CubePage, ScannerPage, ColorsPage, AlgebraPage
│   ├── ui/                         # Button, Card, Icons
│   └── utils/haptics.ts            # Wrapper sicuro cross-platform per Haptics
├── src/                            # Motore condiviso DOM-free + Web App PWA React/Vite
│   ├── components/                 # Componenti React + CameraScannerModal aggiornato
│   └── utils/
│       ├── linearAlgebra.ts        # Geometria ℝ³, Rodrigues SO(3) e permutazioni
│       ├── kociembaSolver.ts       # Kociemba Two-Phase (sincrono + async chunked per QuickJS)
│       ├── scanOrientation.ts      # Guida frecce, vicini, CIE Lab e autoOrientScannedFaces
│       ├── colorClassifier.ts      # Re-export + campionamento DOM canvas
│       ├── cubeValidator.ts        # Validatore invarianti del gruppo del cubo
│       ├── cubeState.ts
│       ├── cubeSolver.ts
│       └── cubeConstants.ts
└── scripts/verify-solver.ts        # Suite matematica (SO(3), validatore, 50 scramble, auto-orient)
```

---

## Comandi Principali

### App Nativa (`nsh`)

```bash
# Controllo tipi e bundling
nsh check nsh-app/App.tsx

# Esecuzione locale (desktop/mobile/simulatori)
nsh run nsh-app/App.tsx

# Test headless su QuickJS (inclusa risoluzione Kociemba reale)
nsh test nsh-app/App.test.tsx

# Generazione APK Android nativo (richiede ANDROID_HOME / SDK 35)
nsh package --target android --out .nsh/out

# Generazione build Web / iOS (iOS richiede macOS + Xcode)
nsh package --target web --out .nsh/out/web
nsh package --target ios --out .nsh/out/ios
```

### Web App PWA (React + Vite)

```bash
npm install
npm run dev      # Server di sviluppo
npm run lint     # Type-check TypeScript
npm run build    # Build di produzione
```

### Verifica Matematica & Auto-Orientamento

```bash
npx --yes tsx scripts/verify-solver.ts
```
