import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  Loader2,
  Palette,
  Shuffle,
  Sigma,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  AnimatingMove,
  AppMode,
  CubeColor,
  FaceletState,
  MoveNotation,
  SolutionResult,
  WorkbenchTab,
} from './types/cube';
import { SOLVED_FACELETS } from './utils/cubeConstants';
import { applyMove, generateScramble } from './utils/cubeState';
import { validateCubeState } from './utils/cubeValidator';
import { solveCube } from './utils/cubeSolver';
import { initKociembaTables } from './utils/kociembaSolver';
import { Header } from './components/Header';
import { Cube3D } from './components/Cube3D';
import { ColorPickerNet } from './components/ColorPickerNet';
import { ManualScrambleEditor } from './components/ManualScrambleEditor';
import { ValidationBadge } from './components/ValidationBadge';
import { SolverControls } from './components/SolverControls';
import { LinearAlgebraPanel } from './components/LinearAlgebraPanel';
import { CameraScannerModal } from './components/CameraScannerModal';

export default function App() {
  const [appMode, setAppMode] = useState<AppMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 680 ? 'simple' : 'full'
  );
  const [baseFacelets, setBaseFacelets] = useState<FaceletState>([...SOLVED_FACELETS]);
  const [selectedColor, setSelectedColor] = useState<CubeColor>('W');
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('editor');
  const [showSimpleEditor, setShowSimpleEditor] = useState(false);

  const [scrambleSequence, setScrambleSequence] = useState('');
  const [isScrambling, setIsScrambling] = useState(false);
  const [currentScrambleMove, setCurrentScrambleMove] = useState('');
  const [isSolving, setIsSolving] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  const [solution, setSolution] = useState<SolutionResult | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [animatingMove, setAnimatingMove] = useState<AnimatingMove | null>(null);
  const animCounterRef = useRef(1);
  const scrambleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Pre-warm Kociemba pruning tables lazily on idle so solving is near-instant
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        initKociembaTables();
      } catch {
        // Fallback: initialized on demand inside solveCube
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      if (scrambleTimerRef.current) clearInterval(scrambleTimerRef.current);
    };
  }, []);

  const triggerAnimation = useCallback((move: MoveNotation, durationMs = 210) => {
    animCounterRef.current += 1;
    setAnimatingMove({ move, id: animCounterRef.current, durationMs });
  }, []);

  const validation = useMemo(() => validateCubeState(baseFacelets), [baseFacelets]);

  const displayedFacelets = useMemo(() => {
    if (solution && solution.isSolvable && solution.steps.length > 0 && currentStepIndex > 0) {
      return solution.steps[currentStepIndex - 1].stateAfter;
    }
    return baseFacelets;
  }, [baseFacelets, solution, currentStepIndex]);

  const activeAlgebraMove: MoveNotation | null = useMemo(() => {
    if (solution && solution.isSolvable && currentStepIndex > 0) {
      return solution.steps[currentStepIndex - 1]?.move ?? null;
    }
    if (currentScrambleMove) return currentScrambleMove as MoveNotation;
    return null;
  }, [solution, currentStepIndex, currentScrambleMove]);

  const handleFaceletClick = useCallback(
    (index: number) => {
      if (isScrambling || isSolving) return;
      setSolution(null);
      setCurrentStepIndex(0);
      setBaseFacelets((prev) => {
        const next = [...prev];
        next[index] = selectedColor;
        return next;
      });
    },
    [selectedColor, isScrambling, isSolving]
  );

  const runSolveOnState = useCallback((state: FaceletState) => {
    setIsSolving(true);
    setTimeout(() => {
      const result = solveCube(state);
      setSolution(result);
      setCurrentStepIndex(0);
      setActiveTab('solver');
      setShowSimpleEditor(false);
      setIsSolving(false);
    }, 20);
  }, []);

  const handleSolve = useCallback(() => {
    if (!validation.isValid || isScrambling || isSolving) return;
    runSolveOnState(baseFacelets);
  }, [baseFacelets, validation.isValid, isScrambling, isSolving, runSolveOnState]);

  const handleReset = useCallback(() => {
    if (isScrambling || isSolving) return;
    setBaseFacelets([...SOLVED_FACELETS]);
    setScrambleSequence('');
    setCurrentScrambleMove('');
    setSolution(null);
    setCurrentStepIndex(0);
    setAnimatingMove(null);
  }, [isScrambling, isSolving]);

  const runAnimatedSequence = useCallback(
    (moves: MoveNotation[], scrambleStr: string, autoSolve: boolean) => {
      if (isScrambling || isSolving) return;
      if (scrambleTimerRef.current) clearInterval(scrambleTimerRef.current);

      setScrambleSequence(scrambleStr);
      setSolution(null);
      setCurrentStepIndex(0);
      setIsScrambling(true);

      let currentState = [...SOLVED_FACELETS];
      setBaseFacelets(currentState);

      let idx = 0;
      const tickMs = 155;
      scrambleTimerRef.current = setInterval(() => {
        if (idx < moves.length) {
          const move = moves[idx];
          setCurrentScrambleMove(move);
          currentState = applyMove(currentState, move);
          setBaseFacelets(currentState);
          triggerAnimation(move, 130);
          idx++;
        } else {
          if (scrambleTimerRef.current) clearInterval(scrambleTimerRef.current);
          scrambleTimerRef.current = null;
          setIsScrambling(false);
          setCurrentScrambleMove('');
          if (autoSolve) {
            runSolveOnState(currentState);
          }
        }
      }, tickMs);
    },
    [isScrambling, isSolving, triggerAnimation, runSolveOnState]
  );

  const handleScramble = useCallback(() => {
    const { scrambleStr, moves } = generateScramble(18);
    runAnimatedSequence(moves, scrambleStr, false);
  }, [runAnimatedSequence]);

  const handleApplyManualScramble = useCallback(
    (moves: MoveNotation[], scrambleStr: string) => {
      runAnimatedSequence(moves, scrambleStr, true);
    },
    [runAnimatedSequence]
  );

  const handleQuickMove = useCallback(
    (move: MoveNotation) => {
      if (isScrambling || isSolving) return;
      setSolution(null);
      setCurrentStepIndex(0);
      setCurrentScrambleMove(move);
      setBaseFacelets((prev) => applyMove(prev, move));
      triggerAnimation(move, 190);
    },
    [isScrambling, isSolving, triggerAnimation]
  );

  const handleStepChange = useCallback(
    (nextIndex: number, animate = false) => {
      if (!solution || !solution.isSolvable) return;
      if (animate && nextIndex === currentStepIndex + 1 && solution.steps[nextIndex - 1]) {
        triggerAnimation(solution.steps[nextIndex - 1].move, 220);
      }
      setCurrentStepIndex(nextIndex);
    },
    [solution, currentStepIndex, triggerAnimation]
  );

  const handleApplyScannedState = useCallback(
    (scanned: FaceletState, autoSolve = false) => {
      setBaseFacelets([...scanned]);
      setScrambleSequence('');
      setCurrentScrambleMove('');
      setSolution(null);
      setCurrentStepIndex(0);
      setShowSimpleEditor(true);
      if (autoSolve) {
        runSolveOnState(scanned);
      }
    },
    [runSolveOnState]
  );

  // Keyboard step shortcuts when a solution is loaded
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isScannerOpen || !solution || !solution.isSolvable || solution.steps.length === 0) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepChange(Math.min(solution.steps.length, currentStepIndex + 1), true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepChange(Math.max(0, currentStepIndex - 1), false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isScannerOpen, solution, currentStepIndex, handleStepChange]);

  const isBusy = isScrambling || isSolving;

  const tabs: { id: WorkbenchTab; label: string; icon: React.ReactNode }[] = [
    { id: 'editor', label: 'Colori 2D', icon: <Palette className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'scramble', label: 'Mosse', icon: <Shuffle className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'algebra', label: 'Algebra', icon: <Sigma className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'solver', label: 'Soluzione', icon: <Sliders className="w-3.5 h-3.5" aria-hidden="true" /> },
  ];

  return (
    <div className="app-shell">
      <Header
        appMode={appMode}
        onModeChange={setAppMode}
        onOpenScanner={() => setIsScannerOpen(true)}
        onScramble={handleScramble}
        onReset={handleReset}
        onSolve={handleSolve}
        isSolvable={validation.isValid}
        isBusy={isBusy}
      />

      <main className="app-main">
        {/* Scramble status banner */}
        {(scrambleSequence || isSolving) && (
          <div className="scramble-banner" role="status" aria-live="polite">
            <div className="scramble-banner-label">
              {isScrambling || isSolving ? (
                <Loader2 className="w-4 h-4 icon-accent spin" aria-hidden="true" />
              ) : (
                <Compass className="w-4 h-4 icon-accent" aria-hidden="true" />
              )}
              <span>
                {isSolving
                  ? 'Calcolo soluzione ottimizzata (Kociemba Two-Phase)...'
                  : isScrambling
                  ? `Mescolamento in corso · ${currentScrambleMove}`
                  : 'Sequenza applicata:'}
              </span>
            </div>
            {scrambleSequence && <code className="scramble-code">{scrambleSequence}</code>}
          </div>
        )}

        {/* SIMPLIFIED SMARTPHONE MODE */}
        {appMode === 'simple' ? (
          <div className="simple-layout">
            <Cube3D
              facelets={displayedFacelets}
              selectedColor={selectedColor}
              onStickerClick={handleFaceletClick}
              animatingMove={animatingMove}
              compact
            />

            <div className="simple-actions">
              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={() => setIsScannerOpen(true)}
                disabled={isBusy}
              >
                <Camera className="w-5 h-5 icon-accent" aria-hidden="true" />
                <span>Scansiona</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={handleScramble}
                disabled={isBusy}
              >
                <Shuffle className="w-5 h-5" aria-hidden="true" />
                <span>Mescola</span>
              </button>

              <button
                type="button"
                className="btn btn-accent btn-lg btn-solve-full"
                onClick={handleSolve}
                disabled={!validation.isValid || isBusy}
              >
                {isSolving ? (
                  <Loader2 className="w-5 h-5 spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                )}
                <span>{isSolving ? 'Calcolo in corso...' : 'Risolvi Cubo'}</span>
              </button>
            </div>

            {solution && solution.isSolvable && !isScrambling && (
              <SolverControls
                solution={solution}
                currentStepIndex={currentStepIndex}
                onStepChange={handleStepChange}
                simpleMode
              />
            )}

            {solution && !solution.isSolvable && (
              <ValidationBadge validation={{ isValid: false, errors: [solution.errorMessage || 'Errore nella risoluzione.'], warnings: [] }} compact />
            )}

            {!validation.isValid && <ValidationBadge validation={validation} compact />}

            <button
              type="button"
              className="btn btn-ghost w-full"
              onClick={() => setShowSimpleEditor((v) => !v)}
            >
              <Palette className="w-4 h-4" aria-hidden="true" />
              <span>{showSimpleEditor ? 'Nascondi editor colori manuale' : 'Modifica colori manualmente'}</span>
            </button>

            {showSimpleEditor && (
              <section className="panel-card">
                <ColorPickerNet
                  facelets={baseFacelets}
                  selectedColor={selectedColor}
                  onSelectColor={setSelectedColor}
                  onFaceletClick={handleFaceletClick}
                  colorCounts={validation.colorCounts || { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 }}
                  defaultView="single"
                />
              </section>
            )}
          </div>
        ) : (
          /* FULL DESKTOP / STUDIO MODE */
          <div className="studio-grid">
            <div className="studio-left">
              <Cube3D
                facelets={displayedFacelets}
                selectedColor={selectedColor}
                onStickerClick={handleFaceletClick}
                animatingMove={animatingMove}
              />

              {solution && solution.isSolvable && !isScrambling && (
                <SolverControls
                  solution={solution}
                  currentStepIndex={currentStepIndex}
                  onStepChange={handleStepChange}
                />
              )}
            </div>

            <div className="studio-right">
              <div className="workbench-tablist" role="tablist" aria-label="Strumenti Cubo di Rubik">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className="workbench-tab"
                    disabled={isBusy && tab.id !== 'solver'}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>

              <ValidationBadge validation={validation} />

              <div role="tabpanel" aria-labelledby="tab-editor" hidden={activeTab !== 'editor'}>
                <section className="panel-card">
                  <div className="panel-head">
                    <h2>
                      <Palette className="w-4 h-4 icon-accent" aria-hidden="true" />
                      Editor Colori
                    </h2>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setIsScannerOpen(true)}
                      disabled={isBusy}
                    >
                      <Camera className="w-3.5 h-3.5 icon-accent" aria-hidden="true" />
                      <span>Fotocamera</span>
                    </button>
                  </div>

                  <ColorPickerNet
                    facelets={baseFacelets}
                    selectedColor={selectedColor}
                    onSelectColor={setSelectedColor}
                    onFaceletClick={handleFaceletClick}
                    colorCounts={validation.colorCounts || { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 }}
                    defaultView="net"
                  />
                </section>
              </div>

              <div role="tabpanel" aria-labelledby="tab-scramble" hidden={activeTab !== 'scramble'}>
                <ManualScrambleEditor
                  onApplyScramble={handleApplyManualScramble}
                  onQuickMove={handleQuickMove}
                  disabled={isBusy}
                />
              </div>

              <div role="tabpanel" aria-labelledby="tab-algebra" hidden={activeTab !== 'algebra'}>
                <LinearAlgebraPanel
                  activeMove={activeAlgebraMove}
                  onApplyMove={handleQuickMove}
                  disabled={isBusy}
                />
              </div>

              <div role="tabpanel" aria-labelledby="tab-solver" hidden={activeTab !== 'solver'}>
                <section className="panel-card">
                  <div className="panel-head">
                    <h2>
                      <CheckCircle2 className="w-4 h-4 icon-ok" aria-hidden="true" />
                      Dettagli Soluzione
                    </h2>
                    {solution?.algorithm && <span className="meta-pill">{solution.algorithm}</span>}
                  </div>

                  {solution && solution.isSolvable ? (
                    <>
                      <div className="stats-grid">
                        <div className="stat-tile">
                          <div className="stat-val">{solution.totalMoves}</div>
                          <div className="stat-lbl">Mosse totali</div>
                        </div>
                        <div className="stat-tile">
                          <div className="stat-val">
                            {solution.phase1Length ?? 0} + {solution.phase2Length ?? 0}
                          </div>
                          <div className="stat-lbl">Fase 1 + Fase 2</div>
                        </div>
                        <div className="stat-tile">
                          <div className="stat-val">{solution.solveTimeMs ?? 0} ms</div>
                          <div className="stat-lbl">Tempo calcolo</div>
                        </div>
                      </div>

                      <div className="solution-code-box">
                        {solution.moves.length > 0 ? solution.moves.join(' ') : 'Il cubo è già risolto.'}
                      </div>

                      <p className="subtle-note">
                        Usa i tasti freccia Sinistra / Destra sulla tastiera o il player sotto il cubo 3D per avanzare passo-passo.
                      </p>
                    </>
                  ) : solution && !solution.isSolvable ? (
                    <p className="form-error">{solution.errorMessage}</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'center', padding: '1rem 0', textAlign: 'center' }}>
                      <p className="subtle-note">
                        Premi <strong>Risolvi</strong> per calcolare una sequenza quasi ottimale con l&apos;algoritmo Kociemba Two-Phase.
                      </p>
                      <button
                        type="button"
                        className="btn btn-accent"
                        onClick={handleSolve}
                        disabled={!validation.isValid || isBusy}
                      >
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                        <span>Risolvi Cubo</span>
                      </button>
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="app-footer">
        Rubik 3D Solver · Kociemba Two-Phase · Algebra Lineare SO(3) · PWA Offline
      </footer>

      <CameraScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onApplyScannedState={handleApplyScannedState}
      />
    </div>
  );
}
