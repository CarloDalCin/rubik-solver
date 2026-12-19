import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react';
import { ValidationResult } from '../types/cube';

interface ValidationBadgeProps {
  validation: ValidationResult;
  compact?: boolean;
}

export const ValidationBadge: React.FC<ValidationBadgeProps> = ({ validation, compact = false }) => {
  const { isValid, errors, warnings } = validation;

  return (
    <div className={`validation-card ${isValid ? 'is-valid' : 'is-invalid'}`} role="status" aria-live="polite">
      <div className="validation-head">
        {isValid ? (
          <CheckCircle2 className="w-5 h-5 icon-ok" aria-hidden="true" />
        ) : (
          <AlertCircle className="w-5 h-5 icon-danger" aria-hidden="true" />
        )}
        <div className="flex-1">
          <div className="validation-title">
            {isValid ? 'Cubo valido e risolvibile' : 'Configurazione non valida'}
          </div>
          {!compact && (
            <div className="validation-sub">
              {isValid
                ? 'Tutti gli invarianti algebrici (colori, centri SO(3), torsioni e parità) sono soddisfatti.'
                : `${errors.length} problem${errors.length === 1 ? 'a' : 'i'} rilevati nello stato attuale.`}
            </div>
          )}
        </div>
      </div>

      {errors.length > 0 && (
        <ul className="validation-list">
          {(compact ? errors.slice(0, 2) : errors).map((err, idx) => (
            <li key={idx}>{err}</li>
          ))}
        </ul>
      )}

      {!compact && warnings.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', fontWeight: 600, color: '#fbbf24' }}>
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            Avviso
          </div>
          <ul className="validation-warn-list">
            {warnings.map((warn, idx) => (
              <li key={idx}>{warn}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
