import React from 'react';
import { ValidationResult } from '../types/cube';
import { CheckCircle2, AlertTriangle, AlertCircle } from 'lucide-react';

interface ValidationBadgeProps {
  validation: ValidationResult;
}

export const ValidationBadge: React.FC<ValidationBadgeProps> = ({ validation }) => {
  const { isValid, errors, warnings } = validation;

  return (
    <div className="w-full flex flex-col gap-2">
      {/* Header Badge */}
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border font-medium text-sm transition-all shadow-md ${
          isValid
            ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40 shadow-emerald-950/20'
            : 'bg-rose-950/50 text-rose-300 border-rose-500/40 shadow-rose-950/20'
        }`}
      >
        {isValid ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
        ) : (
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
        )}
        <div className="flex-1">
          <div className="font-bold tracking-wide uppercase text-xs">
            {isValid ? 'Configurazione Valida' : 'Configurazione Invalida'}
          </div>
          <div className="text-xs opacity-90 font-normal">
            {isValid
              ? 'Il cubo ha uno stato fisico valido e può essere risolto!'
              : `Rilevati ${errors.length} problemi nello stato del cubo.`}
          </div>
        </div>
      </div>

      {/* Errors list */}
      {errors.length > 0 && (
        <div className="bg-rose-950/30 border border-rose-900/50 rounded-xl p-3 flex flex-col gap-1.5 text-xs text-rose-200">
          <div className="font-semibold flex items-center gap-1.5 text-rose-400">
            <AlertCircle className="w-4 h-4" /> Diagnostica Errori:
          </div>
          <ul className="list-disc list-inside space-y-1 text-[11px] opacity-90 pl-1">
            {errors.map((err, idx) => (
              <li key={idx} className="leading-relaxed">
                {err}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Warnings list */}
      {warnings.length > 0 && (
        <div className="bg-amber-950/30 border border-amber-900/50 rounded-xl p-3 flex flex-col gap-1.5 text-xs text-amber-200">
          <div className="font-semibold flex items-center gap-1.5 text-amber-400">
            <AlertTriangle className="w-4 h-4" /> Avvisi:
          </div>
          <ul className="list-disc list-inside space-y-1 text-[11px] opacity-90 pl-1">
            {warnings.map((warn, idx) => (
              <li key={idx} className="leading-relaxed">
                {warn}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
