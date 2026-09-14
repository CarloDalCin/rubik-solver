import React, { useState } from 'react';
import { MoveNotation } from '../types/cube';
import { MOVE_DESCRIPTIONS } from '../utils/cubeConstants';
import { Shuffle, Delete, RotateCcw, PlayCircle, Sparkles } from 'lucide-react';
import { generateScramble } from '../utils/cubeState';

interface ManualScrambleEditorProps {
  onApplyScramble: (moves: MoveNotation[], scrambleStr: string) => void;
}

const ALL_MOVES: { face: string; moves: MoveNotation[] }[] = [
  { face: 'U (Superiore - Bianca)', moves: ['U', "U'", 'U2'] },
  { face: 'D (Inferiore - Gialla)', moves: ['D', "D'", 'D2'] },
  { face: 'F (Frontale - Verde)', moves: ['F', "F'", 'F2'] },
  { face: 'B (Posteriore - Blu)', moves: ['B', "B'", 'B2'] },
  { face: 'L (Sinistra - Arancione)', moves: ['L', "L'", 'L2'] },
  { face: 'R (Destra - Rossa)', moves: ['R', "R'", 'R2'] }
];

export const ManualScrambleEditor: React.FC<ManualScrambleEditorProps> = ({ onApplyScramble }) => {
  const [moves, setMoves] = useState<MoveNotation[]>([]);
  const [inputStr, setInputStr] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add a single move button click
  const handleAddMove = (move: MoveNotation) => {
    setErrorMsg(null);
    const updated = [...moves, move];
    setMoves(updated);
    setInputStr(updated.join(' '));
  };

  // Remove last move
  const handleRemoveLast = () => {
    setErrorMsg(null);
    const updated = moves.slice(0, moves.length - 1);
    setMoves(updated);
    setInputStr(updated.join(' '));
  };

  // Clear all moves
  const handleClear = () => {
    setErrorMsg(null);
    setMoves([]);
    setInputStr('');
  };

  // Generate random moves into input
  const handleRandomize = () => {
    setErrorMsg(null);
    const { moves: randMoves, scrambleStr } = generateScramble(20);
    setMoves(randMoves);
    setInputStr(scrambleStr);
  };

  // Parse text input if user edits manually
  const handleInputChange = (text: string) => {
    setInputStr(text);
    setErrorMsg(null);
    const rawTokens = text.trim().split(/\s+/).filter(Boolean);
    const validMoveRegex = /^[UDFBLR][2']?$/i;

    const parsed: MoveNotation[] = [];
    let invalidToken = '';

    for (const token of rawTokens) {
      const upper = token.toUpperCase();
      if (validMoveRegex.test(upper)) {
        parsed.push(upper as MoveNotation);
      } else {
        invalidToken = token;
        break;
      }
    }

    if (invalidToken) {
      setErrorMsg(`Mossa non valida: "${invalidToken}". Usa notazione standard (es. R, U', F2).`);
    } else {
      setMoves(parsed);
    }
  };

  // Apply scramble sequence to cube state
  const handleApply = () => {
    if (moves.length === 0) {
      setErrorMsg('Inserisci almeno una mossa per mescolare il cubo.');
      return;
    }
    onApplyScramble(moves, moves.join(' '));
  };

  return (
    <div className="bg-slate-900/80 border border-slate-800 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-4 shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Shuffle className="w-4 h-4 text-indigo-400" /> Generatore Mosse di Mescolamento
        </h2>
        <span className="text-[11px] text-slate-400">Notazione Singmaster (U, R, F...)</span>
      </div>

      {/* Text Sequence Display & Input */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-slate-300">Sequenza Scramble Ativa ({moves.length} mosse):</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={inputStr}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Es. R U R' U' F2 D L2 B..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-indigo-200 focus:outline-none focus:border-indigo-500 transition-all placeholder:text-slate-600"
          />
          <button
            onClick={handleRemoveLast}
            disabled={moves.length === 0}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 rounded-xl text-xs font-semibold border border-slate-700 transition-all"
            title="Cancella Ultima Mossa"
          >
            <Delete className="w-4 h-4" />
          </button>
          <button
            onClick={handleClear}
            disabled={moves.length === 0}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 rounded-xl text-xs font-semibold border border-slate-700 transition-all"
            title="Pulisci tutto"
          >
            <RotateCcw className="w-4 h-4 text-rose-400" />
          </button>
        </div>
        {errorMsg && <p className="text-[11px] text-rose-400 mt-0.5">{errorMsg}</p>}
      </div>

      {/* Quick Action Tools */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleRandomize}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-750 text-indigo-300 border border-indigo-500/30 text-xs font-semibold transition-all active:scale-95"
        >
          <Shuffle className="w-3.5 h-3.5" /> Genera Sequenza Casuale
        </button>
      </div>

      {/* Move Buttons Palette */}
      <div className="flex flex-col gap-2.5 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
        <span className="text-[11px] font-semibold text-slate-400">Clicca le mosse per comporre la sequenza:</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ALL_MOVES.map((group) => (
            <div key={group.face} className="flex flex-col gap-1 bg-slate-900/80 p-2 rounded-lg border border-slate-800/80">
              <span className="text-[10px] font-semibold text-slate-400">{group.face}</span>
              <div className="flex gap-1.5">
                {group.moves.map((m) => (
                  <button
                    key={m}
                    onClick={() => handleAddMove(m)}
                    className="flex-1 py-1.5 bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-200 rounded-lg text-xs font-mono font-bold border border-slate-700/80 transition-all active:scale-95"
                    title={MOVE_DESCRIPTIONS[m]}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Apply Scramble Button */}
      <button
        onClick={handleApply}
        disabled={moves.length === 0 || !!errorMsg}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold text-xs shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-40 active:scale-98"
      >
        <PlayCircle className="w-4 h-4 fill-current" /> Applica Mescolamento al Cubo 3D
      </button>
    </div>
  );
};
