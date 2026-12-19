import React, { useEffect, useState } from 'react';
import { Play, Sigma, CheckCircle2 } from 'lucide-react';
import { MoveNotation } from '../types/cube';
import {
  ALL_MOVES,
  formatFaceletIndex,
  formatMatrixRow,
  MOVE_TRANSFORMS,
} from '../utils/linearAlgebra';
import { MOVE_DESCRIPTIONS } from '../utils/cubeConstants';

interface LinearAlgebraPanelProps {
  activeMove?: MoveNotation | null;
  onApplyMove: (move: MoveNotation) => void;
  disabled?: boolean;
}

const planeEquation = (normal: readonly [number, number, number]): string => {
  if (normal[0] === 1) return 'x = +1';
  if (normal[0] === -1) return 'x = −1';
  if (normal[1] === 1) return 'y = +1';
  if (normal[1] === -1) return 'y = −1';
  if (normal[2] === 1) return 'z = +1';
  return 'z = −1';
};

export const LinearAlgebraPanel: React.FC<LinearAlgebraPanelProps> = ({
  activeMove,
  onApplyMove,
  disabled = false,
}) => {
  const [selectedMove, setSelectedMove] = useState<MoveNotation>(activeMove || 'R');

  useEffect(() => {
    if (activeMove) {
      setSelectedMove(activeMove);
    }
  }, [activeMove]);

  const t = MOVE_TRANSFORMS[selectedMove];

  return (
    <section className="panel-card algebra-panel" aria-label="Ispettore Algebra Lineare">
      <div className="panel-head">
        <h2>
          <Sigma className="w-4 h-4 icon-accent" aria-hidden="true" />
          Algebra Lineare &amp; SO(3)
        </h2>
        <span className="meta-pill">det(R) = {t.determinant > 0 ? '+1' : t.determinant}</span>
      </div>

      {/* Move selector */}
      <div className="algebra-moves-grid" role="group" aria-label="Seleziona mossa da ispezionare">
        {ALL_MOVES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setSelectedMove(m)}
            className={`move-chip ${selectedMove === m ? 'is-active' : ''}`}
          >
            {m}
          </button>
        ))}
      </div>

      <p className="algebra-desc">{MOVE_DESCRIPTIONS[selectedMove]}</p>

      {/* Matrix + Properties */}
      <div className="algebra-grid">
        <div className="math-box">
          <div className="math-box-title">Matrice di rotazione R ∈ SO(3)</div>
          <pre className="matrix-pre" aria-label="Matrice 3 per 3">
{`┌             ┐
│ ${formatMatrixRow(t.rotationMatrix[0])} │
│ ${formatMatrixRow(t.rotationMatrix[1])} │
│ ${formatMatrixRow(t.rotationMatrix[2])} │
└             ┘`}
          </pre>
          <div className="math-checks">
            <span>
              <CheckCircle2 className="w-3.5 h-3.5 icon-ok" aria-hidden="true" />
              RᵀR = I₃ ({t.isOrthogonal ? 'ortogonale' : 'no'})
            </span>
            <span>det(R) = +{t.determinant}</span>
          </div>
        </div>

        <div className="math-box">
          <div className="math-box-title">Parametri geometrici ℝ³</div>
          <dl className="math-dl">
            <div>
              <dt>Asse u</dt>
              <dd>
                ({t.axis[0]}, {t.axis[1]}, {t.axis[2]})
              </dd>
            </div>
            <div>
              <dt>Angolo θ</dt>
              <dd>{t.angleDeg}°</dd>
            </div>
            <div>
              <dt>Piano attivo</dt>
              <dd>{planeEquation(t.layerNormal)}</dd>
            </div>
            <div>
              <dt>Ordine Pᵏ = I₅₄</dt>
              <dd>k = {t.order}</dd>
            </div>
            <div>
              <dt>Cicli disgiunti</dt>
              <dd>{t.cycles.length} cicli</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Permutation cycles */}
      <div className="math-box">
        <div className="math-box-title">Decomposizione in cicli (matrice di permutazione P₅₄×₅₄)</div>
        <div className="cycles-list">
          {t.cycles.map((cycle, idx) => (
            <code key={idx} className="cycle-pill">
              ({cycle.map(formatFaceletIndex).join(' → ')})
            </code>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary w-full"
        disabled={disabled}
        onClick={() => onApplyMove(selectedMove)}
      >
        <Play className="w-4 h-4" aria-hidden="true" />
        Applica {selectedMove} sul cubo 3D
      </button>
    </section>
  );
};
