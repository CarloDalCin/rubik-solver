import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Zap,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { SolutionResult } from '../types/cube';

interface SolverControlsProps {
  solution: SolutionResult;
  currentStepIndex: number;
  onStepChange: (index: number, animate?: boolean) => void;
  simpleMode?: boolean;
}

export const SolverControls: React.FC<SolverControlsProps> = ({
  solution,
  currentStepIndex,
  onStepChange,
  simpleMode = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [copied, setCopied] = useState(false);

  const steps = solution.steps || [];
  const totalSteps = steps.length;

  useEffect(() => {
    setIsPlaying(false);
  }, [solution]);

  useEffect(() => {
    if (!isPlaying || totalSteps === 0) return;

    if (currentStepIndex < totalSteps) {
      const timer = setTimeout(() => {
        onStepChange(currentStepIndex + 1, true);
      }, 950 / playbackSpeed);
      return () => clearTimeout(timer);
    }

    setIsPlaying(false);
    confetti({
      particleCount: 100,
      spread: 72,
      origin: { y: 0.62 },
    });
  }, [isPlaying, currentStepIndex, totalSteps, playbackSpeed, onStepChange]);

  // If already solved in 0 moves
  if (solution.isSolvable && totalSteps === 0) {
    return (
      <section className="solver-card" aria-label="Stato risoluzione">
        <div className="solver-active-row">
          <div className="solver-move-hero">
            <div className="move-badge-hero is-done">
              <Sparkles className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="move-meta-line">
                <span className="phase-pill">Completato</span>
              </div>
              <p className="move-instruction">Il cubo è già risolto!</p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!solution.isSolvable) return null;

  const isFinished = currentStepIndex === totalSteps;
  const activeStep = currentStepIndex > 0 ? steps[currentStepIndex - 1] : null;
  const nextStep = currentStepIndex < totalSteps ? steps[currentStepIndex] : null;
  const shownStep = activeStep || nextStep;
  const progressPct = totalSteps > 0 ? Math.round((currentStepIndex / totalSteps) * 100) : 0;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(solution.moves.join(' '));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section className="solver-card" aria-label="Controlli risoluzione passo-passo">
      {/* Active / Next Move Hero */}
      <div className="solver-active-row">
        <div className="solver-move-hero">
          <div className={`move-badge-hero ${isFinished ? 'is-done' : ''}`}>
            {isFinished ? 'OK' : currentStepIndex === 0 ? nextStep?.move ?? 'GO' : activeStep?.move}
          </div>
          <div>
            <div className="move-meta-line">
              <span className="phase-pill">
                {isFinished
                  ? 'Risolto'
                  : currentStepIndex === 0
                  ? 'Prima mossa'
                  : activeStep?.phase}
              </span>
              <span className="step-counter">
                {currentStepIndex} / {totalSteps}
              </span>
            </div>
            <p className="move-instruction">
              {isFinished
                ? 'Ottimo lavoro! Il cubo è completamente risolto.'
                : simpleMode
                ? shownStep?.simpleInstruction
                : currentStepIndex === 0
                ? `Prossima: ${nextStep?.description}`
                : activeStep?.description}
            </p>
          </div>
        </div>

        {!simpleMode && (
          <div className="speed-row" role="group" aria-label="Velocità riproduzione">
            <Zap className="w-3.5 h-3.5 icon-warning" aria-hidden="true" />
            {[0.5, 1, 2, 3].map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => setPlaybackSpeed(speed)}
                className={`speed-btn ${playbackSpeed === speed ? 'is-active' : ''}`}
                aria-pressed={playbackSpeed === speed}
              >
                {speed}x
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="progress-track" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Transport buttons */}
      <div className="transport-row">
        {!simpleMode && (
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setIsPlaying(false);
              onStepChange(0, false);
            }}
            disabled={currentStepIndex === 0}
            aria-label="Torna all'inizio"
            title="Inizio"
          >
            <SkipBack className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className={`btn btn-secondary ${simpleMode ? 'flex-1 btn-lg' : ''}`}
          onClick={() => {
            setIsPlaying(false);
            onStepChange(Math.max(0, currentStepIndex - 1), false);
          }}
          disabled={currentStepIndex === 0}
          aria-label="Mossa precedente"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          {simpleMode && <span>Indietro</span>}
        </button>

        <button
          type="button"
          className={`btn ${isPlaying ? 'btn-secondary' : 'btn-primary'} ${simpleMode ? 'btn-lg' : ''}`}
          onClick={() => {
            if (isFinished) {
              onStepChange(0, false);
              setIsPlaying(true);
            } else {
              setIsPlaying((p) => !p);
            }
          }}
          aria-label={isPlaying ? 'Metti in pausa' : 'Avvia riproduzione automatica'}
        >
          {isPlaying ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
          <span>{isPlaying ? 'Pausa' : isFinished ? 'Rivedi' : 'Play'}</span>
        </button>

        <button
          type="button"
          className={`btn btn-secondary ${simpleMode ? 'flex-1 btn-lg' : ''}`}
          onClick={() => {
            setIsPlaying(false);
            onStepChange(Math.min(totalSteps, currentStepIndex + 1), true);
          }}
          disabled={isFinished}
          aria-label="Mossa successiva"
        >
          {simpleMode && <span>Avanti</span>}
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>

        {!simpleMode && (
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setIsPlaying(false);
              onStepChange(totalSteps, false);
            }}
            disabled={isFinished}
            aria-label="Vai alla fine"
            title="Fine"
          >
            <SkipForward className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Full mode timeline */}
      {!simpleMode && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            <span>
              Sequenza Kociemba ({totalSteps} mosse
              {solution.solveTimeMs !== undefined ? ` · ${solution.solveTimeMs} ms` : ''})
            </span>
            <button type="button" className="text-btn" onClick={handleCopy} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
              {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              {copied ? 'Copiata' : 'Copia'}
            </button>
          </div>
          <div className="timeline-strip" role="region" aria-label="Sequenza mosse">
            {steps.map((st, idx) => {
              const stepNum = idx + 1;
              const isActive = stepNum === currentStepIndex;
              const isPassed = stepNum < currentStepIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    onStepChange(stepNum, stepNum === currentStepIndex + 1);
                  }}
                  className={`timeline-chip ${isActive ? 'is-active' : isPassed ? 'is-passed' : ''}`}
                  title={st.description}
                >
                  {st.move}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
