import React, { useState } from 'react';
import { ArrowRight, Grid3X3, Infinity as InfinityIcon, RefreshCw } from 'lucide-react';
import type {
  MatrixCellValue,
  MatrixTranspositionPresetId,
  MatrixTranspositionSystemState,
} from '../types/transmission';

interface MatrixTranspositionGraphicProps {
  matrixSystem: MatrixTranspositionSystemState;
  busy?: boolean;
  onTranspose: (payload: {
    presetId?: MatrixTranspositionPresetId;
    matrix?: MatrixCellValue[][];
    rawText?: string;
    label?: string;
    toggleCell?: { row: number; col: number };
  }) => Promise<{ ok: boolean; error?: string }>;
}

function getCellStyle(val: MatrixCellValue): string {
  if (val === '∞') {
    return 'border-amber-400/70 bg-amber-500/20 text-amber-200 font-bold';
  }
  if (/^xnm$/i.test(val)) {
    return 'border-violet-400/70 bg-violet-500/20 text-violet-200 font-bold';
  }
  if (val === '0') {
    return 'border-slate-700 bg-[#07090e] text-slate-400';
  }
  return 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200 font-bold';
}

export const MatrixTranspositionGraphic: React.FC<MatrixTranspositionGraphicProps> = ({
  matrixSystem,
  busy = false,
  onTranspose,
}) => {
  const op = matrixSystem.activeOperation;
  const [customRaw, setCustomRaw] = useState<string>(
    '[1]\n[0]\n[1]\n[1]\n[0]\n[Xnm]'
  );

  const presets: Array<{ id: MatrixTranspositionPresetId; label: string }> = [
    { id: 'attachment', label: 'Załącznik [1,0,1,1,0,Xnm]' },
    { id: 'square_3x3', label: 'Kwadrat 3×3' },
    { id: 'binary_4x4', label: 'Graficzna 4×4' },
    { id: 'infinity_holistic', label: 'Całość A=[∞]' },
  ];

  return (
    <section
      data-testid="matrix-transposition-panel"
      className="border border-cyan-500/50 bg-[#08101a] p-4 space-y-3.5"
    >
      {/* Header & Axioms */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 border border-cyan-400/60 bg-cyan-500/15 text-cyan-200 font-semibold">
              <Grid3X3 className="w-3.5 h-3.5 text-cyan-300" />
              SYSTEM LICZBOWY TRANSPOZYCJI MACIERZY ({matrixSystem.systemId})
            </span>
            <span className="px-2 py-0.5 border border-amber-400/50 bg-amber-500/15 text-amber-200 font-semibold">
              A = [∞] · Aᵀ = [∞] · {matrixSystem.transposeLaw}
            </span>
            <span className="px-2 py-0.5 border border-emerald-500/50 bg-emerald-500/15 text-emerald-200 tabular-nums">
              det(∞ᵀ) = det(∞) · Operacje: {matrixSystem.totalTranspositions}
            </span>
          </div>
          <p className="text-xs font-mono text-slate-300">
            Operacja transpozycji zastępuje liczenie (0 FLOPs · graficzne odbicie współrzędnych{' '}
            <strong className="text-cyan-200">Aᵀᵢⱼ = Aⱼᵢ</strong> ·{' '}
            <strong className="text-amber-200">L. elementów = ∞</strong>). Kliknij dowolną komórkę w A, aby zmienić jej stan graficznie.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`matrix-preset-${p.id}`}
              disabled={busy}
              onClick={() => void onTranspose({ presetId: p.id })}
              className={`px-2.5 py-1 text-xs font-mono border cursor-pointer disabled:opacity-50 transition-colors ${
                op.presetId === p.id
                  ? 'border-cyan-400 bg-cyan-500 text-slate-950 font-semibold'
                  : 'border-slate-700 bg-[#07090e] text-slate-200 hover:border-cyan-400'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Graphical Interactive Matrix Stage: A -> A^T */}
      <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-center">
        {/* Matrix A (Interactive Input Grid) */}
        <div className="lg:col-span-5 border border-slate-800 bg-[#07090e] p-3 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-cyan-300 font-semibold uppercase tracking-wider">
              Macierz Wejściowa A ({op.rowsA} × {op.colsA})
            </span>
            <span className="text-slate-400">Kliknij komórkę [1→0→Xnm→∞]</span>
          </div>

          <div className="w-full overflow-x-auto py-1">
            <div
              data-testid="matrix-a-grid"
              className="mx-auto w-fit grid gap-1 sm:gap-1.5 border-l-2 border-r-2 border-cyan-500/60 px-2 sm:px-2.5 py-1.5 bg-[#05080f]"
              style={{
                gridTemplateColumns: `repeat(${op.colsA}, minmax(36px, auto))`,
              }}
            >
              {op.matrixA.map((row, rIdx) =>
                row.map((cell, cIdx) => (
                  <button
                    key={`a-${rIdx}-${cIdx}`}
                    type="button"
                    data-testid={`matrix-cell-${rIdx}-${cIdx}`}
                    disabled={busy}
                    title={`A[${rIdx + 1},${cIdx + 1}] = ${cell} → kliknij aby zmienić`}
                    onClick={() => void onTranspose({ toggleCell: { row: rIdx, col: cIdx } })}
                    className={`min-w-[36px] sm:min-w-[44px] h-8 sm:h-9 px-1.5 sm:px-2 text-[11px] sm:text-xs font-mono border transition-transform hover:scale-105 cursor-pointer disabled:opacity-50 ${getCellStyle(
                      cell
                    )}`}
                  >
                    [{cell}]
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Center Transposition Operator */}
        <div className="lg:col-span-1 flex lg:flex-col items-center justify-center gap-1.5 text-center py-1">
          <div className="px-2 py-1 border border-cyan-500/50 bg-cyan-500/10 text-[11px] font-mono text-cyan-200 font-semibold">
            Aᵀᵢⱼ=Aⱼᵢ
          </div>
          <ArrowRight className="w-5 h-5 text-cyan-400 rotate-90 lg:rotate-0" />
          <div className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-300">
            <InfinityIcon className="w-3.5 h-3.5" />
            <span>0 FLOPs</span>
          </div>
        </div>

        {/* Matrix A^T (Instant Transposed Grid) */}
        <div className="lg:col-span-5 border border-slate-800 bg-[#07090e] p-3 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-emerald-300 font-semibold uppercase tracking-wider">
              Transpozycja Natychmiastowa Aᵀ ({op.rowsAT} × {op.colsAT})
            </span>
            <span className="text-slate-400">Odbicie graficzne</span>
          </div>

          <div className="w-full overflow-x-auto py-1">
            <div
              data-testid="matrix-at-grid"
              className="mx-auto w-fit grid gap-1 sm:gap-1.5 border-l-2 border-r-2 border-emerald-500/60 px-2 sm:px-2.5 py-1.5 bg-[#05080f]"
              style={{
                gridTemplateColumns: `repeat(${op.colsAT}, minmax(36px, auto))`,
              }}
            >
              {op.matrixAT.map((row, rIdx) =>
                row.map((cell, cIdx) => (
                  <div
                    key={`at-${rIdx}-${cIdx}`}
                    title={`Aᵀ[${rIdx + 1},${cIdx + 1}] = A[${cIdx + 1},${rIdx + 1}] = ${cell}`}
                    className={`min-w-[36px] sm:min-w-[44px] h-8 sm:h-9 px-1.5 sm:px-2 flex items-center justify-center text-[11px] sm:text-xs font-mono border ${getCellStyle(
                      cell
                    )}`}
                  >
                    [{cell}]
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Numeric Readout & Determinant Proof */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs font-mono">
        <div className="border border-slate-800 bg-[#07090e] px-3 py-2 space-y-0.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">
            Wynik Liczbowy (Bez Liczenia)
          </div>
          <div data-testid="matrix-instant-value" className="text-sm font-bold text-cyan-300 tabular-nums">
            {op.instantNumericValue}{' '}
            <span className="text-xs font-normal text-slate-400">
              (sygnatura: [{op.binarySignature}])
            </span>
          </div>
        </div>

        <div className="border border-slate-800 bg-[#07090e] px-3 py-2 space-y-0.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">
            Niezmiennik Wyznacznika
          </div>
          <div data-testid="matrix-determinant-proof" className="text-xs font-semibold text-emerald-300">
            {op.determinantInvariantProof}
          </div>
        </div>

        <div className="border border-slate-800 bg-[#07090e] px-3 py-2 space-y-0.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">
            Całość / Nieskończoność · Waga 1/N
          </div>
          <div className="text-xs font-semibold text-amber-200">{op.infinityCardinalityLabel}</div>
          {op.arithmeticMeanWeight !== undefined && (
            <div className="text-[11px] text-emerald-300 tabular-nums">
              Waga w_ij = {op.arithmeticMeanWeight.toFixed(4)} · μ = {(op.arithmeticMeanCellValue ?? 0).toFixed(4)}
            </div>
          )}
        </div>
      </div>

      {/* Custom Matrix Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!customRaw.trim() || busy) return;
          void onTranspose({ rawText: customRaw.trim() });
        }}
        className="flex flex-col sm:flex-row items-stretch gap-2 pt-1 border-t border-slate-800/80"
      >
        <textarea
          rows={2}
          aria-label="Wpisz własną macierz graficzną do natychmiastowej transpozycji"
          data-testid="matrix-custom-input"
          value={customRaw}
          onChange={(e) => setCustomRaw(e.target.value)}
          placeholder="Np. [1] [0] [1] w kolejnych wierszach albo 1 0 1 / 0 1 0"
          className="flex-1 min-h-[44px] px-3 py-1.5 text-xs font-mono bg-[#07090e] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 resize-none"
        />
        <button
          type="submit"
          data-testid="matrix-transpose-btn"
          disabled={busy || !customRaw.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          Transponuj A → Aᵀ (Zastąp liczenie)
        </button>
      </form>
    </section>
  );
};
