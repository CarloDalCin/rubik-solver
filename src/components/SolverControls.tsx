import React, { useEffect, useState } from 'react';
import { SolutionResult } from '../types/cube';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
  Zap
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface SolverControlsProps {
  solution: SolutionResult | null;
  currentStepIndex: number;
  onStepChange: (index: number) => void;
  onResetToStart: () => void;
}

export const SolverControls: React.FC<SolverControlsProps> = ({
  solution,
  currentStepIndex,
  onStepChange,
  onResetToStart
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1); // seconds per move (1s)

  const steps = solution?.steps || [];
  const totalSteps = steps.length;

  // Auto playback effect
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (isPlaying && totalSteps > 0) {
      if (currentStepIndex < totalSteps) {
        timer = setTimeout(() => {
          onStepChange(currentStepIndex + 1);
        }, (1000 / playbackSpeed));
      } else {
        setIsPlaying(false);
        // Victory confetti on solve completion!
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.6 }
        });
      }
    }
    return () => clearTimeout(timer);
  }, [isPlaying, currentStepIndex, totalSteps, playbackSpeed, onStepChange]);

  if (!solution || !solution.isSolvable || totalSteps === 0) {
    return null;
  }

  const currentStep = currentStepIndex > 0 ? steps[currentStepIndex - 1] : null;

  return (
    <div className="w-full flex flex-col gap-4 bg-slate-900/90 border border-slate-800 p-4 sm:p-5 rounded-2xl backdrop-blur-xl shadow-2xl">
      {/* Current Step Active Card */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-950/80 p-4 rounded-xl border border-slate-800/80">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center font-mono font-extrabold text-2xl text-white shadow-lg shadow-indigo-500/30 shrink-0">
            {currentStep ? currentStep.move : 'START'}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {currentStep ? currentStep.phase : 'Stato Iniziale'}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Mossa {currentStepIndex} di {totalSteps}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-200 mt-1">
              {currentStep ? currentStep.description : 'Pronto per iniziare la risoluzione del cubo!'}
            </p>
          </div>
        </div>

        {/* Speed Selector */}
        <div className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-slate-800">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-xs text-slate-400">Velocità:</span>
          {[0.5, 1, 2, 4].map((speed) => (
            <button
              key={speed}
              onClick={() => setPlaybackSpeed(speed)}
              className={`text-xs px-2 py-0.5 rounded font-mono font-semibold transition-all ${
                playbackSpeed === speed
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>

      {/* Control Buttons */}
      <div className="flex items-center justify-center gap-2 sm:gap-3">
        {/* First step */}
        <button
          onClick={() => {
            setIsPlaying(false);
            onStepChange(0);
          }}
          disabled={currentStepIndex === 0}
          className="p-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          title="Inizio (Mossa 0)"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        {/* Previous step */}
        <button
          onClick={() => {
            setIsPlaying(false);
            onStepChange(Math.max(0, currentStepIndex - 1));
          }}
          disabled={currentStepIndex === 0}
          className="p-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          title="Mossa Precedente"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Play/Pause */}
        <button
          onClick={() => setIsPlaying(!isPlaying)}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all shadow-lg active:scale-95 ${
            isPlaying
              ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-amber-500/20'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30'
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="w-4 h-4 fill-current" /> Pausa
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" /> Auto Play
            </>
          )}
        </button>

        {/* Next step */}
        <button
          onClick={() => {
            setIsPlaying(false);
            onStepChange(Math.min(totalSteps, currentStepIndex + 1));
          }}
          disabled={currentStepIndex === totalSteps}
          className="p-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          title="Mossa Successiva"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Last step */}
        <button
          onClick={() => {
            setIsPlaying(false);
            onStepChange(totalSteps);
          }}
          disabled={currentStepIndex === totalSteps}
          className="p-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          title="Fine (Cubo Risolto)"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Move Timeline Bar */}
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between items-center text-xs text-slate-400 px-1">
          <span>Sequenza Soluzione ({totalSteps} mosse):</span>
          <span className="font-mono text-indigo-400">
            {Math.round((currentStepIndex / totalSteps) * 100)}% Completato
          </span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto py-2 px-1 max-w-full no-scrollbar">
          {steps.map((st, idx) => {
            const stepNum = idx + 1;
            const isActive = stepNum === currentStepIndex;
            const isPassed = stepNum < currentStepIndex;

            return (
              <button
                key={idx}
                onClick={() => {
                  setIsPlaying(false);
                  onStepChange(stepNum);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all shrink-0 border ${
                  isActive
                    ? 'bg-indigo-600 text-white border-indigo-400 ring-2 ring-indigo-500/50 scale-105 shadow-md shadow-indigo-600/30'
                    : isPassed
                    ? 'bg-slate-800 text-emerald-400 border-emerald-500/30 hover:bg-slate-750'
                    : 'bg-slate-950/70 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800'
                }`}
              >
                {st.move}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
