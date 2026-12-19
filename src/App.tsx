import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Box,
  Camera,
  Palette,
  Shuffle,
  Sigma,
  Sparkles,
} from 'lucide-react';
import {
  AnimatingMove,
  CubeColor,
  Face,
  FaceletState,
  MoveNotation,
  SolutionResult,
} from './types/cube';
import { FACE_OFFSETS, SOLVED_FACELETS } from './utils/cubeConstants';
import { applyMove, generateScramble } from './utils/cubeState';
import { validateCubeState } from './utils/cubeValidator';
import { solveCube } from './utils/cubeSolver';
import { ensureKociembaTablesAsync } from './utils/kociembaSolver';
import { rotateFaceGridCW } from './utils/scanOrientation';
import { Header } from './components/Header';
import { Cube3D } from './components/Cube3D';
import { ColorPickerNet } from './components/ColorPickerNet';
import { ManualScrambleEditor } from './components/ManualScrambleEditor';
import { ValidationBadge } from './components/ValidationBadge';
import { SolverControls } from './components/SolverControls';
import { LinearAlgebraPanel } from './components/LinearAlgebraPanel';
import { CameraScannerView } from './components/CameraScannerModal';

type AppNavTab = 'cube' | 'scanner' | 'colors' | 'algebra';

const getInitialTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage?.getItem('rubik-theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [activeNav, setActiveNav] = useState<AppNavTab>('cube');
  const [baseFacelets, setBaseFacelets] = useState<FaceletState>([...SOLVED_FACELETS]);
  const [selectedColor, setSelectedColor] = useState<CubeColor>('W');

  const [scrambleSequence, setScrambleSequence] = useState('');
  const [isScrambling, setIsScrambling] = useState(false);
  const [currentScrambleMove, setCurrentScrambleMove] = useState('');
  const [isSolving, setIsSolving] = useState(false);

  const [solution, setSolution] = useState<SolutionResult | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [animatingMove, setAnimatingMove] = useState<AnimatingMove | null>(null);
  const animCounterRef = useRef(1);
  const scrambleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage?.setItem('rubik-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Warm up Kociemba tables asynchronously on idle without blocking the main thread
  useEffect(() => {
    const timer = setTimeout(() => {
      ensureKociembaTablesAsync().catch(() => {
        // Fallback: initialized on demand inside solveCube
      });
    }, 350);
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

  const handleRotateFace = useCallback(
    (face: Face, quarterTurns: number) => {
      if (isScrambling || isSolving) return;
      const offset = FACE_OFFSETS[face];
      setSolution(null);
      setCurrentStepIndex(0);
      setBaseFacelets((prev) => {
        const next = [...prev];
        const rotated = rotateFaceGridCW(prev.slice(offset, offset + 9), quarterTurns);
        for (let i = 0; i < 9; i++) {
          next[offset + i] = rotated[i];
        }
        return next;
      });
    },
    [isScrambling, isSolving]
  );

  const runSolveOnState = useCallback(async (state: FaceletState) => {
    setIsSolving(true);
    try {
      await ensureKociembaTablesAsync();
      const result = solveCube(state);
      setSolution(result);
      setCurrentStepIndex(0);
      setActiveNav('cube');
    } finally {
      setIsSolving(false);
    }
  }, []);

  const handleSolve = useCallback(() => {
    if (!validation.isValid || isScrambling || isSolving) return;
    runSolveOnState(baseFacelets);
  }, [baseFacelets, validation.isValid, isScrambling, isSolving, runSolveOnState]);

  const handleReset = useCallback(() => {
    if (isScrambling || isSolving) return;
    if (scrambleTimerRef.current) {
      clearInterval(scrambleTimerRef.current);
      scrambleTimerRef.current = null;
    }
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
      setActiveNav('cube');

      let currentState = [...SOLVED_FACELETS];
      setBaseFacelets(currentState);

      let idx = 0;
      const tickMs = 150;
      scrambleTimerRef.current = setInterval(() => {
        if (idx < moves.length) {
          const move = moves[idx];
          setCurrentScrambleMove(move);
          currentState = applyMove(currentState, move);
          setBaseFacelets(currentState);
          triggerAnimation(move, 125);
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
      setActiveNav('cube');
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
      if (autoSolve) {
        runSolveOnState(scanned);
      } else {
        setActiveNav('colors');
      }
    },
    [runSolveOnState]
  );

  // Keyboard step shortcuts when viewing a solution
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeNav !== 'cube' || !solution || !solution.isSolvable || solution.steps.length === 0) return;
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
  }, [activeNav, solution, currentStepIndex, handleStepChange]);

  const isBusy = isScrambling || isSolving;

  const navItems: { id: AppNavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'cube', label: 'Cubo', icon: <Box className="w-5 h-5" aria-hidden="true" /> },
    { id: 'scanner', label: 'Scansiona', icon: <Camera className="w-5 h-5" aria-hidden="true" /> },
    { id: 'colors', label: 'Colori', icon: <Palette className="w-5 h-5" aria-hidden="true" /> },
    { id: 'algebra', label: 'Algebra', icon: <Sigma className="w-5 h-5" aria-hidden="true" /> },
  ];

  return (
    <div className="m3-app-shell">
      {/* Material Design 3 Navigation Rail (desktop >= 860px) / Bottom Bar (mobile) */}
      <nav className="m3-nav" aria-label="Navigazione principale">
        {navItems.map((item) => {
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`m3-nav-item ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setActiveNav(item.id)}
            >
              <span className="m3-nav-pill">{item.icon}</span>
              <span className="m3-nav-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="m3-content-frame">
        <Header
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onReset={handleReset}
          isBusy={isBusy}
        />

        <main className="m3-main">
          {activeNav === 'cube' && (
            <section className="m3-page" aria-label="Vista Cubo 3D">
              <div className="m3-stage-card">
                <Cube3D
                  facelets={displayedFacelets}
                  selectedColor={selectedColor}
                  onStickerClick={handleFaceletClick}
                  animatingMove={animatingMove}
                />
              </div>

              <div className="m3-action-stack">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  style={{ width: '100%' }}
                  onClick={handleSolve}
                  disabled={!validation.isValid || isBusy}
                >
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                  <span>
                    {isSolving
                      ? 'Calcolo soluzione...'
                      : isScrambling
                      ? `Mescolo... ${currentScrambleMove}`
                      : 'Risolvi Cubo'}
                  </span>
                </button>

                <div className="m3-action-pair">
                  <button
                    type="button"
                    className="btn btn-tonal"
                    style={{ flex: 1 }}
                    onClick={() => setActiveNav('scanner')}
                    disabled={isBusy}
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    <span>Scansiona</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outlined"
                    style={{ flex: 1 }}
                    onClick={handleScramble}
                    disabled={isBusy}
                  >
                    <Shuffle className="w-4 h-4" aria-hidden="true" />
                    <span>Mescola</span>
                  </button>
                </div>
              </div>

              {!validation.isValid && (
                <div className="m3-alert-card is-error">
                  <AlertCircle className="w-5 h-5" aria-hidden="true" />
                  <div className="m3-alert-copy">
                    <strong>Configurazione non valida</strong>
                    <p>{validation.errors[0] || 'Controlla i colori delle 6 facce.'}</p>
                    <button
                      type="button"
                      className="btn btn-tonal btn-sm"
                      onClick={() => setActiveNav('colors')}
                    >
                      Correggi colori
                    </button>
                  </div>
                </div>
              )}

              {solution && solution.isSolvable && !isScrambling && (
                <div className="m3-card is-elevated">
                  <SolverControls
                    solution={solution}
                    currentStepIndex={currentStepIndex}
                    onStepChange={handleStepChange}
                    simpleMode={false}
                  />
                </div>
              )}

              {scrambleSequence && !solution && (
                <div className="m3-card is-filled">
                  <span className="m3-eyebrow">Sequenza applicata</span>
                  <code className="m3-mono-seq">{scrambleSequence}</code>
                </div>
              )}
            </section>
          )}

          {activeNav === 'scanner' && (
            <section className="m3-page" aria-label="Scanner Fotocamera Guidato">
              <div className="m3-page-intro">
                <h2>Scansione Guidata</h2>
                <p>Segui la freccia di rotazione per inquadrare o fotografare le 6 facce con il giusto orientamento.</p>
              </div>
              <CameraScannerView
                isActive={activeNav === 'scanner'}
                onApplyScannedState={handleApplyScannedState}
              />
            </section>
          )}

          {activeNav === 'colors' && (
            <section className="m3-page" aria-label="Editor Colori">
              <ValidationBadge validation={validation} />
              <div className="m3-card is-elevated">
                <ColorPickerNet
                  facelets={baseFacelets}
                  selectedColor={selectedColor}
                  onSelectColor={setSelectedColor}
                  onFaceletClick={handleFaceletClick}
                  onRotateFace={handleRotateFace}
                  colorCounts={validation.colorCounts || { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 }}
                  defaultView="single"
                />
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                style={{ width: '100%' }}
                onClick={handleSolve}
                disabled={!validation.isValid || isBusy}
              >
                <Sparkles className="w-5 h-5" aria-hidden="true" />
                <span>Risolvi questo cubo</span>
              </button>
            </section>
          )}

          {activeNav === 'algebra' && (
            <section className="m3-page" aria-label="Algebra Lineare SO(3)">
              <div className="m3-card is-elevated">
                <LinearAlgebraPanel
                  activeMove={activeAlgebraMove}
                  onApplyMove={handleQuickMove}
                  disabled={isBusy}
                />
              </div>
              <div className="m3-card is-filled">
                <ManualScrambleEditor
                  onApplyScramble={handleApplyManualScramble}
                  onQuickMove={handleQuickMove}
                  disabled={isBusy}
                />
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
