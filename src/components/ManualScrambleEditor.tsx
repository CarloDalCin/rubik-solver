import React, { useState } from 'react';
import { Delete, PlayCircle, RotateCcw, Shuffle } from 'lucide-react';
import { MoveNotation } from '../types/cube';
import { MOVE_DESCRIPTIONS } from '../utils/cubeConstants';
import { generateScramble } from '../utils/cubeState';

interface ManualScrambleEditorProps {
  onApplyScramble: (moves: MoveNotation[], scrambleStr: string) => void;
  onQuickMove: (move: MoveNotation) => void;
  disabled?: boolean;
}

const MOVE_GROUPS: { face: string; moves: MoveNotation[] }[] = [
  { face: 'U · Sopra', moves: ['U', "U'", 'U2'] },
  { face: 'D · Sotto', moves: ['D', "D'", 'D2'] },
  { face: 'F · Fronte', moves: ['F', "F'", 'F2'] },
  { face: 'B · Dietro', moves: ['B', "B'", 'B2'] },
  { face: 'L · Sinistra', moves: ['L', "L'", 'L2'] },
  { face: 'R · Destra', moves: ['R', "R'", 'R2'] },
];

export const ManualScrambleEditor: React.FC<ManualScrambleEditorProps> = ({
  onApplyScramble,
  onQuickMove,
  disabled = false,
}) => {
  const [moves, setMoves] = useState<MoveNotation[]>([]);
  const [inputStr, setInputStr] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAddMove = (move: MoveNotation) => {
    setErrorMsg(null);
    const updated = [...moves, move];
    setMoves(updated);
    setInputStr(updated.join(' '));
    onQuickMove(move);
  };

  const handleRemoveLast = () => {
    setErrorMsg(null);
    const updated = moves.slice(0, -1);
    setMoves(updated);
    setInputStr(updated.join(' '));
  };

  const handleClear = () => {
    setErrorMsg(null);
    setMoves([]);
    setInputStr('');
  };

  const handleRandomize = () => {
    setErrorMsg(null);
    const { moves: randMoves, scrambleStr } = generateScramble(20);
    setMoves(randMoves);
    setInputStr(scrambleStr);
  };

  const handleInputChange = (text: string) => {
    setInputStr(text);
    setErrorMsg(null);
    const tokens = text.trim().split(/\s+/).filter(Boolean);
    const regex = /^[UDFBLR][2']?$/i;
    const parsed: MoveNotation[] = [];

    for (const token of tokens) {
      const upper = token.toUpperCase();
      if (!regex.test(upper)) {
        setErrorMsg(`Mossa non valida: "${token}". Usa notazione Singmaster (es. R, U', F2).`);
        return;
      }
      parsed.push(upper as MoveNotation);
    }
    setMoves(parsed);
  };

  const handleApply = () => {
    if (moves.length === 0) {
      setErrorMsg('Inserisci almeno una mossa prima di applicare la sequenza.');
      return;
    }
    onApplyScramble(moves, moves.join(' '));
  };

  return (
    <section className="panel-card" aria-label="Editor mosse e scramble">
      <div className="panel-head">
        <h2>
          <Shuffle className="w-4 h-4 icon-accent" aria-hidden="true" />
          Mosse &amp; Scramble
        </h2>
        <span className="meta-pill">{moves.length} mosse</span>
      </div>

      <div className="input-row">
        <input
          type="text"
          value={inputStr}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Es. R U R' U' F2 D L2 B..."
          className="text-input"
          aria-label="Sequenza mosse in notazione Singmaster"
        />
        <button
          type="button"
          className="icon-btn"
          onClick={handleRemoveLast}
          disabled={moves.length === 0 || disabled}
          aria-label="Cancella ultima mossa"
          title="Cancella ultima"
        >
          <Delete className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={handleClear}
          disabled={moves.length === 0 || disabled}
          aria-label="Pulisci sequenza"
          title="Pulisci"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      {errorMsg && <p className="form-error">{errorMsg}</p>}

      <button type="button" className="btn btn-secondary w-full" onClick={handleRandomize} disabled={disabled}>
        <Shuffle className="w-4 h-4" aria-hidden="true" />
        Genera Scramble Casuale (20 mosse)
      </button>

      <div className="moves-palette-grid">
        {MOVE_GROUPS.map((group) => (
          <div key={group.face} className="face-move-group">
            <span className="face-move-label">{group.face}</span>
            <div className="face-move-btns">
              {group.moves.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleAddMove(m)}
                  className="move-chip"
                  title={MOVE_DESCRIPTIONS[m]}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="btn btn-primary w-full"
        onClick={handleApply}
        disabled={moves.length === 0 || !!errorMsg || disabled}
      >
        <PlayCircle className="w-4 h-4" aria-hidden="true" />
        Applica sequenza dal risolto e risolvi
      </button>
    </section>
  );
};
