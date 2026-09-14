import React, { useState, useMemo, useCallback } from 'react';
import { CubeColor, FaceletState, MoveNotation, SolutionResult } from './types/cube';
import { SOLVED_FACELETS } from './utils/cubeConstants';
import { generateScramble, applyMove } from './utils/cubeState';
import { validateCubeState } from './utils/cubeValidator';
import { solveCube } from './utils/cubeSolver';
import { Header } from './components/Header';
import { Cube3D } from './components/Cube3D';
import { ColorPickerNet } from './components/ColorPickerNet';
import { ManualScrambleEditor } from './components/ManualScrambleEditor';
import { ValidationBadge } from './components/ValidationBadge';
import { SolverControls } from './components/SolverControls';
import { Palette, Compass, Sliders, CheckCircle2, Shuffle, Loader2 } from 'lucide-react';

export default function App() {
  // Base configuration state (54 facelets)
  const [baseFacelets, setBaseFacelets] = useState<FaceletState>([...SOLVED_FACELETS]);
  const [selectedColor, setSelectedColor] = useState<CubeColor>('W');
  const [activeTab, setActiveTab] = useState<'editor' | 'scramble' | 'solver'>('editor');
  const [scrambleSequence, setScrambleSequence] = useState<string>('');
  const [isScrambling, setIsScrambling] = useState<boolean>(false);
  const [currentScrambleMove, setCurrentScrambleMove] = useState<string>('');

  // Solution state & current playback step (0 = initial, 1..N = after move N)
  const [solution, setSolution] = useState<SolutionResult | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);

  // Validate state on every change
  const validation = useMemo(() => validateCubeState(baseFacelets), [baseFacelets]);

  // Compute displayed state: if solving, show state after currentStepIndex, else show baseFacelets
  const displayedFacelets = useMemo(() => {
    if (solution && solution.isSolvable && solution.steps.length > 0) {
      if (currentStepIndex === 0) {
        return baseFacelets;
      }
      return solution.steps[currentStepIndex - 1].stateAfter;
    }
    return baseFacelets;
  }, [baseFacelets, solution, currentStepIndex]);

  // Handle single facelet color change
  const handleFaceletClick = useCallback((index: number) => {
    if (isScrambling) return;
    setSolution(null);
    setCurrentStepIndex(0);

    setBaseFacelets((prev) => {
      const next = [...prev];
      next[index] = selectedColor;
      return next;
    });
  }, [selectedColor, isScrambling]);

  // Animated random scramble execution
  const handleScramble = useCallback(() => {
    if (isScrambling) return;

    const { scrambleStr, moves } = generateScramble(18);
    setScrambleSequence(scrambleStr);
    setSolution(null);
    setCurrentStepIndex(0);
    setIsScrambling(true);

    let currentState = [...SOLVED_FACELETS];
    setBaseFacelets(currentState);

    let idx = 0;
    const interval = setInterval(() => {
      if (idx < moves.length) {
        const move = moves[idx];
        setCurrentScrambleMove(move);
        currentState = applyMove(currentState, move);
        setBaseFacelets(currentState);
        idx++;
      } else {
        clearInterval(interval);
        setIsScrambling(false);
        setCurrentScrambleMove('');
      }
    }, 120); // 120ms move animation tick
  }, [isScrambling]);

  // Animated manual scramble sequence application
  const handleApplyManualScramble = useCallback((moves: MoveNotation[], scrambleStr: string) => {
    if (isScrambling) return;

    setScrambleSequence(scrambleStr);
    setSolution(null);
    setCurrentStepIndex(0);
    setIsScrambling(true);

    let currentState = [...SOLVED_FACELETS];
    setBaseFacelets(currentState);

    let idx = 0;
    const interval = setInterval(() => {
      if (idx < moves.length) {
        const move = moves[idx];
        setCurrentScrambleMove(move);
        currentState = applyMove(currentState, move);
        setBaseFacelets(currentState);
        idx++;
      } else {
        clearInterval(interval);
        setIsScrambling(false);
        setCurrentScrambleMove('');

        // Auto solve state after manual scramble completes
        const result = solveCube(currentState);
        setSolution(result);
        setActiveTab('solver');
      }
    }, 120);
  }, [isScrambling]);

  // Handle reset to solved state
  const handleReset = useCallback(() => {
    if (isScrambling) return;
    setBaseFacelets([...SOLVED_FACELETS]);
    setScrambleSequence('');
    setSolution(null);
    setCurrentStepIndex(0);
  }, [isScrambling]);

  // Solve execution
  const handleSolve = useCallback(() => {
    if (!validation.isValid || isScrambling) return;
    const result = solveCube(baseFacelets);
    setSolution(result);
    setCurrentStepIndex(0);
    setActiveTab('solver');
  }, [baseFacelets, validation, isScrambling]);

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Top Bar Header with PWA prompt */}
      <Header
        onScramble={handleScramble}
        onReset={handleReset}
        onSolve={handleSolve}
        isSolvable={validation.isValid && !isScrambling}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto w-full flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-6">
        {/* Scramble sequence banner if generated or animating */}
        {scrambleSequence && (
          <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-2xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs backdrop-blur-md">
            <div className="flex items-center gap-2">
              {isScrambling ? (
                <Loader2 className="w-4 h-4 text-indigo-400 animate-spin shrink-0" />
              ) : (
                <Compass className="w-4 h-4 text-indigo-400 shrink-0" />
              )}
              <span className="font-semibold text-indigo-200">
                {isScrambling ? `Mescolamento in corso... Mossa: ${currentScrambleMove}` : 'Sequenza Mescolamento Attiva:'}
              </span>
            </div>
            <code className="font-mono text-indigo-300 bg-slate-950/80 px-3 py-1 rounded-lg border border-slate-800 tracking-wide overflow-x-auto max-w-full">
              {scrambleSequence}
            </code>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: 3D Model & Step Player (7 columns) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* 3D Viewport */}
            <div className="h-[420px] sm:h-[480px] w-full">
              <Cube3D
                facelets={displayedFacelets}
                selectedColor={selectedColor}
                onStickerClick={handleFaceletClick}
              />
            </div>

            {/* Solver Player Controls */}
            {solution && solution.isSolvable && !isScrambling && (
              <SolverControls
                solution={solution}
                currentStepIndex={currentStepIndex}
                onStepChange={setCurrentStepIndex}
                onResetToStart={() => setCurrentStepIndex(0)}
              />
            )}
          </div>

          {/* Right Column: Validation Status, Color Palette, Scramble & Solver Tabs (5 columns) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            {/* Navigation Tabs (Editor vs Mescolamento vs Risoluzione) */}
            <div className="flex bg-slate-900/90 p-1.5 rounded-2xl border border-slate-800 gap-1">
              <button
                onClick={() => setActiveTab('editor')}
                disabled={isScrambling}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'editor'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Palette className="w-3.5 h-3.5" /> Colori 2D
              </button>
              <button
                onClick={() => setActiveTab('scramble')}
                disabled={isScrambling}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'scramble'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5" /> Mosse Scramble
              </button>
              <button
                onClick={() => {
                  if (validation.isValid && !solution) handleSolve();
                  setActiveTab('solver');
                }}
                disabled={!validation.isValid || isScrambling}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-semibold transition-all ${
                  activeTab === 'solver'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-500 cursor-not-allowed'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" /> Risoluzione
              </button>
            </div>

            {/* Realtime Validation Badge */}
            <ValidationBadge validation={validation} />

            {/* Tab 1: Editor Colori Net View */}
            {activeTab === 'editor' && (
              <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-4 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Palette className="w-4 h-4 text-indigo-400" /> Seleziona & Dipingi Colori
                  </h2>
                  <span className="text-[11px] text-slate-400">Clicca su una faccetta per impostarla</span>
                </div>

                <ColorPickerNet
                  facelets={baseFacelets}
                  selectedColor={selectedColor}
                  onSelectColor={setSelectedColor}
                  onFaceletClick={handleFaceletClick}
                  colorCounts={validation.colorCounts || { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 }}
                />
              </div>
            )}

            {/* Tab 2: Manual Scramble Generator */}
            {activeTab === 'scramble' && (
              <ManualScrambleEditor onApplyScramble={handleApplyManualScramble} />
            )}

            {/* Tab 3: Risoluzione Info */}
            {activeTab === 'solver' && (
              <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-4 shadow-xl">
                <h2 className="text-sm font-bold text-white flex items-center gap-2 border-b border-slate-800/80 pb-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Stato Risoluzione
                </h2>

                {solution ? (
                  <div className="flex flex-col gap-3 text-xs">
                    <div className="flex justify-between items-center bg-slate-950 p-3 rounded-xl border border-slate-800">
                      <span className="text-slate-400">Totale Mosse necessarie:</span>
                      <span className="font-mono font-bold text-indigo-400 text-sm">{solution.totalMoves}</span>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="font-semibold text-slate-300">Notazione Mosse Soluzione:</span>
                      <div className="font-mono text-xs text-indigo-200 bg-slate-950 p-3 rounded-xl border border-slate-800 overflow-x-auto leading-relaxed">
                        {solution.moves.join(' ')}
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-400 leading-relaxed bg-slate-950/50 p-3 rounded-xl">
                      💡 Utilizza il player in basso a sinistra per avanzare passo-passo o avviare l'Auto Play a velocità personalizzata.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center text-slate-400 text-xs gap-3">
                    <p>Fai clic sul pulsante <strong>"Risolvi Cubo"</strong> nell'intestazione per calcolare la soluzione ottima per la configurazione attuale.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-slate-800/60 py-4 px-6 text-center text-xs text-slate-500 bg-slate-950/60">
        Rubik's Cube 3D Solver & Editor • Applicazione PWA Installabile
      </footer>
    </div>
  );
}
