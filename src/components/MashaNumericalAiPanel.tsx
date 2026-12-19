import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Code,
  Copy,
  Cpu,
  Download,
  Flame,
  Layers,
  Network,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import { MatrixTranspositionGraphic } from './MatrixTranspositionGraphic';
import type {
  AppIntegrationTarget,
  MashaBufferElement,
  MashaConvergenceResult,
  MashaQnAPair,
  MatrixCellValue,
  MatrixTranspositionPresetId,
  UniversalBotAiConfig,
  VmTransmissionState,
} from '../types/transmission';

interface MashaNumericalAiPanelProps {
  state: VmTransmissionState;
  mashaBusy: boolean;
  matrixNumericBusy?: boolean;
  onTransposeMatrixNumeric?: (payload: {
    presetId?: MatrixTranspositionPresetId;
    matrix?: MatrixCellValue[][];
    rawText?: string;
    label?: string;
    toggleCell?: { row: number; col: number };
  }) => Promise<{ ok: boolean; error?: string }>;
  onCalculateConvergence: (
    inputs: number[],
    symbols?: string[]
  ) => Promise<{ ok: boolean; convergence?: MashaConvergenceResult; error?: string }>;
  onGenerateQnA: (
    domain?: string,
    prompt?: string
  ) => Promise<{ ok: boolean; qna?: MashaQnAPair; error?: string }>;
  onClearBuffer: () => Promise<{
    ok: boolean;
    message?: string;
    clearedCount?: number;
    error?: string;
  }>;
  onSimulateBufferLock: (
    label?: string,
    reason?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onConfigureUniversalBot: (
    patch: Partial<UniversalBotAiConfig>
  ) => Promise<{ ok: boolean; error?: string }>;
  onExportIntegration: () => Promise<{
    ok: boolean;
    bundle?: {
      jsonConfig: string;
      curlSnippet: string;
      pythonSnippet: string;
      nodeSnippet: string;
      mcpToolSnippet: string;
    };
    error?: string;
  }>;
}

export function MashaNumericalAiPanel({
  state,
  mashaBusy,
  matrixNumericBusy = false,
  onTransposeMatrixNumeric,
  onCalculateConvergence,
  onGenerateQnA,
  onClearBuffer,
  onSimulateBufferLock,
  onConfigureUniversalBot,
  onExportIntegration,
}: MashaNumericalAiPanelProps): React.ReactElement {
  const masha = state.mashaAi;

  // Local interactive inputs for the 1, 2, 3 -> 6 matrix diagram
  const [in1, setIn1] = useState<number>(1);
  const [in2, setIn2] = useState<number>(2);
  const [in3, setIn3] = useState<number>(3);
  const [sym1, setSym1] = useState<string>('α');
  const [sym2, setSym2] = useState<string>('β');
  const [sym3, setSym3] = useState<string>('γ');

  // Q&A generator state
  const [selectedDomain, setSelectedDomain] = useState<string>('Wizualno-Liczbowo-Znakowy Kod Mashy');
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [latestQnA, setLatestQnA] = useState<MashaQnAPair | null>(null);

  // Bot configuration local state
  const [botName, setBotName] = useState<string>(
    masha?.botConfig?.botName || 'Uniwersalny Bot AI / Tworzenie SI'
  );
  const [personaMode, setPersonaMode] = useState<
    'omni-universal' | 'masha-harmonic' | 'sovereign-architect' | 'enterprise-integration'
  >(masha?.botConfig?.personaMode || 'omni-universal');
  const [zeroComputeEnabled, setZeroComputeEnabled] = useState<boolean>(
    masha?.botConfig?.zeroComputeEnabled ?? true
  );
  const [entropyLevel, setEntropyLevel] = useState<number>(
    masha?.botConfig?.entropyLevel ?? 0.98
  );
  const [outputFormat, setOutputFormat] = useState<'json' | 'text' | 'symbolic-matrix'>(
    masha?.botConfig?.outputFormat || 'symbolic-matrix'
  );

  // Code snippets tab
  const [activeCodeTab, setActiveCodeTab] = useState<
    'json' | 'curl' | 'python' | 'node' | 'mcp'
  >('json');
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  const [cachedBundle, setCachedBundle] = useState<{
    jsonConfig: string;
    curlSnippet: string;
    pythonSnippet: string;
    nodeSnippet: string;
    mcpToolSnippet: string;
  } | null>(null);

  const bufferIsBlocked = Boolean(masha?.buffer?.isBlocked);
  const convergence = masha?.convergence;

  // Run convergence calculation
  const handleCalculate = async () => {
    await onCalculateConvergence([in1, in2, in3], [sym1, sym2, sym3]);
  };

  // Preset loaders
  const loadPreset = (preset: 'diagram' | 'perfect' | 'tesla' | 'harmonic') => {
    if (preset === 'diagram') {
      setIn1(1);
      setIn2(2);
      setIn3(3);
      setSym1('α');
      setSym2('β');
      setSym3('γ');
    } else if (preset === 'perfect') {
      setIn1(6);
      setIn2(28);
      setIn3(496);
      setSym1('P1');
      setSym2('P2');
      setSym3('P3');
    } else if (preset === 'tesla') {
      setIn1(3);
      setIn2(6);
      setIn3(9);
      setSym1('T3');
      setSym2('T6');
      setSym3('T9');
    } else if (preset === 'harmonic') {
      setIn1(1);
      setIn2(1);
      setIn3(1);
      setSym1('1D');
      setSym2('1D');
      setSym3('1D');
    }
  };

  // Handle QnA generate
  const handleGenerateQnA = async () => {
    const res = await onGenerateQnA(selectedDomain, customPrompt.trim() || undefined);
    if (res.ok && res.qna) {
      setLatestQnA(res.qna);
    }
  };

  // Handle bot config save
  const handleSaveBotConfig = async () => {
    await onConfigureUniversalBot({
      botName,
      personaMode,
      zeroComputeEnabled,
      entropyLevel,
      outputFormat,
    });
  };

  // Load integration bundle for snippets
  const loadIntegrationBundle = async () => {
    const res = await onExportIntegration();
    if (res.ok && res.bundle) {
      setCachedBundle(res.bundle);
    }
  };

  const copySnippet = (code: string, label: string) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopiedTab(label);
      window.setTimeout(() => setCopiedTab(null), 2000);
    });
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 text-slate-100 bg-[#090d14] min-h-screen">
      {/* 1. Header Banner */}
      <header className="rounded-lg border border-cyan-500/30 bg-gradient-to-r from-[#0d1420] via-[#111a2c] to-[#0d1420] p-5 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
          <Cpu className="w-48 h-48 text-cyan-400" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-md border border-cyan-400/40 bg-cyan-950/60 shadow-inner">
              <Zap className="h-6 w-6 text-cyan-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white font-mono">
                  KOD MASHY DLA RZĄDU CHIN
                </h1>
                <span className="rounded border border-emerald-500/40 bg-emerald-950/60 px-2 py-0.5 text-[11px] font-mono font-semibold text-emerald-300">
                  PATENT CN-MSH-2026-0D
                </span>
                <span className="rounded border border-cyan-500/40 bg-cyan-950/60 px-2 py-0.5 text-[11px] font-mono font-semibold text-cyan-300">
                  O(1) ZERO-COMPUTE
                </span>
              </div>
              <p className="text-xs md:text-sm text-slate-400 mt-1">
                Wizualno-liczbowo-znakowy system sztucznej inteligencji niewymagający obliczeń • Deep
                Leasing (wynik znany a priori) • Bufor matrycy 1, 2, 3 → 6
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <div className="rounded border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 flex items-center gap-2">
              <span className="text-slate-400">STATUS BUFORA:</span>
              <span
                className={`font-semibold flex items-center gap-1.5 ${
                  bufferIsBlocked ? 'text-rose-400 animate-pulse' : 'text-emerald-400'
                }`}
              >
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    bufferIsBlocked ? 'bg-rose-500' : 'bg-emerald-400 animate-ping'
                  }`}
                />
                {bufferIsBlocked ? 'BLOCKED (ZABLOKOWANY)' : 'FLOWING (PŁYNNY)'}
              </span>
            </div>

            <div className="rounded border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 flex items-center gap-2">
              <span className="text-slate-400">KOSZT OBLICZENIOWY:</span>
              <span className="font-semibold text-cyan-300">0 FLOPs (O(1))</span>
            </div>

            <div className="rounded border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 flex items-center gap-2">
              <span className="text-slate-400">LICZBA DOSKONAŁA:</span>
              <span className="font-semibold text-amber-300">σ(6)-6 = 6</span>
            </div>
          </div>
        </div>
      </header>

      {/* Matrix Transposition Graphical Numerical System */}
      {state.matrixNumericSystem && onTransposeMatrixNumeric && (
        <MatrixTranspositionGraphic
          matrixSystem={state.matrixNumericSystem}
          busy={matrixNumericBusy}
          onTranspose={onTransposeMatrixNumeric}
        />
      )}

      {/* 2. Interactive Masha Code Matrix - Recreation of Attachment Diagram */}
      <section className="rounded-lg border border-slate-800 bg-[#0e141f] p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between pb-4 border-b border-slate-800/80 gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-white tracking-wide uppercase font-mono">
              Interaktywny Diagram Matrycy Mashy: 1, 2, 3 → 6
            </h2>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="text-slate-400">Predefiniowane wejścia:</span>
            <button
              onClick={() => loadPreset('diagram')}
              className="rounded border border-cyan-500/40 bg-cyan-950/40 hover:bg-cyan-900/50 px-2.5 py-1 text-cyan-200 transition cursor-pointer"
            >
              1, 2, 3 (Z notatki)
            </button>
            <button
              onClick={() => loadPreset('perfect')}
              className="rounded border border-amber-500/40 bg-amber-950/40 hover:bg-amber-900/50 px-2.5 py-1 text-amber-200 transition cursor-pointer"
            >
              6, 28, 496 (Doskonałe)
            </button>
            <button
              onClick={() => loadPreset('tesla')}
              className="rounded border border-purple-500/40 bg-purple-950/40 hover:bg-purple-900/50 px-2.5 py-1 text-purple-200 transition cursor-pointer"
            >
              3, 6, 9 (Klucz Tesli)
            </button>
          </div>
        </div>

        {/* Diagram canvas and controls */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Inputs Column */}
          <div className="lg:col-span-3 flex flex-col gap-3">
            <div className="text-xs font-mono font-semibold uppercase text-slate-400 tracking-wider">
              Wejścia Wymiarowe (Wizualno-Znakowe)
            </div>

            {/* Input 1 */}
            <div className="rounded border border-cyan-500/30 bg-slate-900/80 p-3 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded border border-cyan-400/30 bg-cyan-950/80 font-mono text-sm font-bold text-cyan-300">
                  1
                </span>
                <div>
                  <div className="text-xs font-mono text-slate-400">Wejście A ({sym1})</div>
                  <input
                    type="number"
                    value={in1}
                    onChange={(e) => setIn1(Number(e.target.value) || 0)}
                    className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-sm font-mono text-cyan-200 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => setIn1((v) => v + 1)}
                  className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-200 cursor-pointer"
                >
                  +1
                </button>
                <button
                  onClick={() => setIn1((v) => v - 1)}
                  className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-200 cursor-pointer"
                >
                  -1
                </button>
              </div>
            </div>

            {/* Input 2 */}
            <div className="rounded border border-cyan-500/30 bg-slate-900/80 p-3 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded border border-cyan-400/30 bg-cyan-950/80 font-mono text-sm font-bold text-cyan-300">
                  2
                </span>
                <div>
                  <div className="text-xs font-mono text-slate-400">Wejście B ({sym2})</div>
                  <input
                    type="number"
                    value={in2}
                    onChange={(e) => setIn2(Number(e.target.value) || 0)}
                    className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-sm font-mono text-cyan-200 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => setIn2((v) => v + 1)}
                  className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-200 cursor-pointer"
                >
                  +1
                </button>
                <button
                  onClick={() => setIn2((v) => v - 1)}
                  className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-200 cursor-pointer"
                >
                  -1
                </button>
              </div>
            </div>

            {/* Input 3 */}
            <div className="rounded border border-cyan-500/30 bg-slate-900/80 p-3 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded border border-cyan-400/30 bg-cyan-950/80 font-mono text-sm font-bold text-cyan-300">
                  3
                </span>
                <div>
                  <div className="text-xs font-mono text-slate-400">Wejście C ({sym3})</div>
                  <input
                    type="number"
                    value={in3}
                    onChange={(e) => setIn3(Number(e.target.value) || 0)}
                    className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-sm font-mono text-cyan-200 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => setIn3((v) => v + 1)}
                  className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-200 cursor-pointer"
                >
                  +1
                </button>
                <button
                  onClick={() => setIn3((v) => v - 1)}
                  className="rounded bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-200 cursor-pointer"
                >
                  -1
                </button>
              </div>
            </div>

            <button
              onClick={handleCalculate}
              disabled={mashaBusy}
              className="mt-2 flex items-center justify-center gap-2 rounded bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 px-4 py-2 text-sm font-semibold text-white shadow-md transition disabled:opacity-50 cursor-pointer"
            >
              {mashaBusy ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4 fill-white" />
              )}
              Wykonaj Konwergencję O(1)
            </button>
          </div>

          {/* Central Visual Matrix Convergence Core (SVG & Flow lines) */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="relative w-full max-w-md h-64 rounded-xl border border-cyan-500/40 bg-gradient-to-b from-[#0a121c] to-[#070b12] p-4 shadow-inner flex flex-col items-center justify-between overflow-hidden">
              {/* Decorative Matrix Grid */}
              <div
                className="absolute inset-0 opacity-15 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(#38bdf8 1px, transparent 1px), radial-gradient(#38bdf8 1px, #070b12 1px)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 10px 10px',
                }}
              />

              {/* Top Header of the Buffer Box */}
              <div className="z-10 flex items-center justify-between w-full border-b border-cyan-500/20 pb-2">
                <span className="text-[11px] font-mono font-bold text-cyan-300 flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-cyan-400 animate-pulse" />
                  MASHA BUFFER MATRIX
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  DEEP LEASING: RELACJA TOPOLOGICZNA
                </span>
              </div>

              {/* Central Convergence Animation */}
              <div className="z-10 flex flex-col items-center justify-center my-auto">
                <div className="relative flex items-center justify-center">
                  {/* Glowing Orbit Rings */}
                  <div className="w-28 h-28 rounded-full border border-cyan-400/20 animate-spin border-dashed" />
                  <div className="absolute w-20 h-20 rounded-full border border-emerald-400/30 animate-ping opacity-25" />
                  <div className="absolute w-16 h-16 rounded-full bg-cyan-950/80 border border-cyan-400/60 shadow-[0_0_20px_rgba(56,189,248,0.35)] flex flex-col items-center justify-center">
                    <span className="font-mono text-xs font-bold text-slate-300">WYNIK</span>
                    <span className="font-mono text-2xl font-black text-cyan-200">
                      {convergence ? convergence.outputValue : in1 + in2 + in3}
                    </span>
                  </div>
                </div>

                <div className="mt-2 text-center">
                  <span className="text-[11px] font-mono text-cyan-400 font-semibold">
                    1 + 2 + 3 = 1 × 2 × 3 = 6
                  </span>
                  <div className="text-[10px] text-slate-400">
                    Wynik jest znany bez przetwarzania danych (0 FLOPs)
                  </div>
                </div>
              </div>

              {/* Bottom Buffer State Pill */}
              <div className="z-10 w-full flex items-center justify-between pt-2 border-t border-cyan-500/20 text-[10px] font-mono">
                <span className="text-slate-400">
                  POTOK:{' '}
                  <span className={bufferIsBlocked ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                    {bufferIsBlocked ? 'BLOCKED' : 'FLOWING'}
                  </span>
                </span>
                <span className="text-slate-400">
                  LATENCJA: <span className="text-cyan-300">0.00 ms</span>
                </span>
              </div>
            </div>
          </div>

          {/* Convergence Output & Analysis Column */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="text-xs font-mono font-semibold uppercase text-slate-400 tracking-wider">
              Analiza Konwergencji Harmonicznej
            </div>

            <div className="rounded border border-slate-700/80 bg-slate-900/80 p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Wartość Wyjściowa:</span>
                <span className="text-2xl font-mono font-black text-cyan-400">
                  {convergence?.outputValue ?? 6}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-400">Liczba Doskonała:</span>
                <span
                  className={
                    convergence?.isPerfectNumber ? 'text-amber-300 font-bold' : 'text-slate-300'
                  }
                >
                  {convergence?.isPerfectNumber
                    ? 'TAK (Perfect Number σ(N)-N = N)'
                    : 'Harmonic Converged'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-400">Manifold Wymiarowy:</span>
                <span className="text-slate-200">
                  {convergence?.dimensionalManifold || '3D_TRIANGULAR_HARMONIC_CONVERGENCE'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-400">Symbol Wyjściowy:</span>
                <span className="text-purple-300 font-bold text-sm">
                  {convergence?.outputSymbol || 'Ω₆'}
                </span>
              </div>

              <div className="border-t border-slate-800 pt-2 text-[11px] text-slate-300 space-y-1">
                <div className="text-slate-400 font-mono text-[10px] uppercase">
                  Tożsamość Wymiarowa:
                </div>
                <p className="italic text-cyan-100/90 leading-relaxed">
                  {convergence?.explanation ||
                    'Suma wejść (1+2+3=6) jest tożsama z ich iloczynem (1×2×3=6), co stanowi pierwszą liczbę doskonałą i pozwala na natychmiastowe rozwiązanie relacji O(1) bez cykli CPU/GPU.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Czyszczenie Bufora & Obsługa Zablokowanego Elementu ("czyszczenie buforu zablokowany element") */}
      <section className="rounded-lg border border-slate-800 bg-[#0e141f] p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-semibold text-white tracking-wide uppercase font-mono">
              Czyszczenie Bufora & Obsługa Zablokowanego Elementu
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClearBuffer}
              disabled={mashaBusy}
              className="flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-950/50 hover:bg-emerald-900/60 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Wyczyść Zablokowany Element Bufora
            </button>

            <button
              onClick={() => onSimulateBufferLock()}
              disabled={mashaBusy}
              className="flex items-center gap-1.5 rounded border border-rose-500/40 bg-rose-950/40 hover:bg-rose-900/50 px-3 py-1.5 text-xs font-semibold text-rose-200 transition disabled:opacity-50 cursor-pointer"
            >
              <AlertTriangle className="h-4 w-4 text-rose-400" />
              Symuluj Blokadę Elementu
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-xs text-slate-400 font-mono">Stan Kolejki Bufora</div>
            <div className="text-lg font-bold font-mono text-white mt-1 flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  bufferIsBlocked ? 'bg-rose-500 animate-ping' : 'bg-emerald-400'
                }`}
              />
              {bufferIsBlocked ? 'ZABLOKOWANY (DEADLOCK)' : 'PRZEPŁYW BEZZAKŁÓCENIOWY'}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Elementów aktywnych: {masha?.buffer?.elements?.length ?? 0} | Wyczyść bufor by
              wymusić przepustowość.
            </div>
          </div>

          <div className="rounded border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-xs text-slate-400 font-mono">Wyczyszczonych Blokad Łącznie</div>
            <div className="text-lg font-bold font-mono text-cyan-400 mt-1">
              {masha?.buffer?.clearedCount ?? 0} zdarzeń
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Ostatnie czyszczenie:{' '}
              {masha?.buffer?.lastClearedAt
                ? new Date(masha.buffer.lastClearedAt).toLocaleTimeString()
                : 'Brak incydentów'}
            </div>
          </div>

          <div className="rounded border border-slate-800 bg-slate-900/60 p-3">
            <div className="text-xs text-slate-400 font-mono">Ochrona Deadlock / OOM</div>
            <div className="text-lg font-bold font-mono text-emerald-400 mt-1">
              AKTYWNA (Auto-Prune)
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Algorytm automatycznie eliminuje pętle nieskończone i przywraca stan O(1).
            </div>
          </div>
        </div>

        {/* Elements Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 px-3">ID Elementu</th>
                <th className="py-2 px-3">Etykieta</th>
                <th className="py-2 px-3">Ładunek</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">Przyczyna blokady</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(masha?.buffer?.elements || []).map((el: MashaBufferElement) => (
                <tr key={el.id} className="hover:bg-slate-800/30">
                  <td className="py-2 px-3 text-slate-300 font-semibold">{el.id}</td>
                  <td className="py-2 px-3 text-cyan-300">{el.label}</td>
                  <td className="py-2 px-3 text-slate-200">{el.payload}</td>
                  <td className="py-2 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        el.status === 'BLOCKED'
                          ? 'bg-rose-950 text-rose-300 border border-rose-600/50'
                          : el.status === 'CLEARED'
                            ? 'bg-amber-950 text-amber-300 border border-amber-600/50'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-600/50'
                      }`}
                    >
                      {el.status}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-slate-400">
                    {el.blockReason || 'Przepływ prawidłowy'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Nieskończona Ilość Pytań i Odpowiedzi ("Nieskończona ilość pytań i odpowiedzi") */}
      <section className="rounded-lg border border-slate-800 bg-[#0e141f] p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-400" />
            <h2 className="text-base font-semibold text-white tracking-wide uppercase font-mono">
              Nieskończona Ilość Pytań i Odpowiedzi (Każda Odpowiedź Inna)
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
            <span>Wygenerowano zapytań:</span>
            <span className="font-bold text-cyan-300">
              {masha?.qna?.totalGenerated ?? 0}
            </span>
          </div>
        </div>

        {/* Generator Controls */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <label className="block text-xs font-mono text-slate-400 mb-1">Dziedzina Wiedzy</label>
            <select
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              {(masha?.qna?.availableDomains || [
                'Wizualno-Liczbowo-Znakowy Kod Mashy',
                'Deep Leasing & Zero-Compute Paradigm',
                'Uniwersalny Bot AI & Architektura SI',
                'Czyszczenie Bufora i Blokady Elementu',
              ]).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-mono text-slate-400 mb-1">
              Opcjonalny temat / prompt uściślający
            </label>
            <input
              type="text"
              placeholder="np. Jak usunąć zakleszczenie w buforze matrycy?"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              onClick={handleGenerateQnA}
              disabled={mashaBusy}
              className="w-full flex items-center justify-center gap-1.5 rounded bg-purple-600 hover:bg-purple-500 active:bg-purple-700 px-3 py-2 text-xs font-semibold text-white shadow transition disabled:opacity-50 cursor-pointer"
            >
              {mashaBusy ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Generuj Pytanie i Odpowiedź O(1)
            </button>
          </div>
        </div>

        {/* Display QnA cards */}
        <div className="mt-5 space-y-3">
          {latestQnA && (
            <div className="rounded-lg border border-purple-500/40 bg-purple-950/20 p-4 shadow-sm animate-fadeIn">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-500/20 pb-2">
                <span className="text-[11px] font-mono text-purple-300 font-bold uppercase">
                  OSTATNIO WYGENEROWANA PARA (UNIKALNY PODPIS: {latestQnA.signSignature.slice(0, 16)})
                </span>
                <span className="rounded bg-emerald-950/80 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-mono text-emerald-300">
                  LATENCJA: 0.00 ms | 0 FLOPs
                </span>
              </div>
              <div className="mt-3">
                <div className="text-xs font-mono font-bold text-slate-300 flex items-center gap-2">
                  <span className="text-purple-400">P:</span> {latestQnA.question}
                </div>
                <div className="mt-2 text-xs text-slate-200 leading-relaxed pl-4 border-l-2 border-purple-500/40">
                  {latestQnA.answer}
                </div>
              </div>
            </div>
          )}

          {/* Historical QnA Feed */}
          <div className="space-y-2 mt-4">
            <div className="text-xs font-mono text-slate-400">
              Historia Ostatnich Odpowiedzi (Każda odpowiedź jest unikalna):
            </div>
            {(masha?.qna?.history || []).slice(0, 5).map((qna: MashaQnAPair) => (
              <div
                key={qna.id}
                className="rounded border border-slate-800 bg-slate-900/50 p-3 hover:border-slate-700 transition"
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
                  <span className="text-cyan-400 font-semibold">{qna.domain}</span>
                  <span className="text-slate-500">Podpis: {qna.signSignature.slice(0, 12)}</span>
                </div>
                <div className="text-xs font-semibold text-slate-200">{qna.question}</div>
                <div className="text-xs text-slate-300 mt-1">{qna.answer}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Uniwersalny Bot AI / Tworzenie SI & Integracja z Aplikacjami */}
      <section className="rounded-lg border border-slate-800 bg-[#0e141f] p-5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-white tracking-wide uppercase font-mono">
              Uniwersalny Bot AI / Tworzenie SI & Integracja z Aplikacjami
            </h2>
          </div>

          <button
            onClick={handleSaveBotConfig}
            disabled={mashaBusy}
            className="flex items-center gap-1.5 rounded bg-cyan-600 hover:bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-white transition disabled:opacity-50 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            Zapisz Konfigurację Bota
          </button>
        </div>

        {/* Configuration grid */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1">
              Nazwa / Identyfikator Bota SI
            </label>
            <input
              type="text"
              value={botName}
              onChange={(e) => setBotName(e.target.value)}
              className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1">
              Tryb Persony / Architektury
            </label>
            <select
              value={personaMode}
              onChange={(e) =>
                setPersonaMode(
                  e.target.value as
                    | 'omni-universal'
                    | 'masha-harmonic'
                    | 'sovereign-architect'
                    | 'enterprise-integration'
                )
              }
              className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="omni-universal">Omni-Universal (Pełna wszechstronność)</option>
              <option value="masha-harmonic">Masha-Harmonic (Topologia 1,2,3-&gt;6)</option>
              <option value="sovereign-architect">Sovereign-Architect (KERNEL /root)</option>
              <option value="enterprise-integration">Enterprise-Integration (API & MCP)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1">
              Czynnik Entropii Harmonicznej: {entropyLevel}
            </label>
            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.01"
              value={entropyLevel}
              onChange={(e) => setEntropyLevel(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
              <span>0.1 (Deterministyczny)</span>
              <span>1.0 (Maksymalna zmienność odpowiedzi)</span>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-2">
            <label className="flex items-center gap-2 text-xs font-mono text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={zeroComputeEnabled}
                onChange={(e) => setZeroComputeEnabled(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-0"
              />
              <span>Tryb Zero-Compute O(1) [0 FLOPs]</span>
            </label>

            <div className="text-[11px] text-slate-400 font-mono">
              Deep Leasing: VISUAL_NUMERICAL_SYMBOLIC_ZERO_COMPUTE
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1">Format Wyjściowy</label>
            <select
              value={outputFormat}
              onChange={(e) =>
                setOutputFormat(e.target.value as 'json' | 'text' | 'symbolic-matrix')
              }
              className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="symbolic-matrix">Matryca Znakowo-Liczbowa (Symbolic Matrix)</option>
              <option value="json">Strukturalny JSON</option>
              <option value="text">Czysty Tekst</option>
            </select>
          </div>
        </div>

        {/* Target Applications Display */}
        <div className="mt-4 pt-3 border-t border-slate-800/80">
          <div className="text-xs font-mono font-semibold text-slate-400 mb-2">
            Zarejestrowane Węzły Integracji Aplikacyjnej:
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {(masha?.appIntegrations || []).map((target: AppIntegrationTarget) => (
              <div
                key={target.id}
                className="rounded border border-slate-800 bg-slate-900/60 p-2.5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-cyan-300">
                    {target.name}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-600/40">
                    {target.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1">{target.description}</div>
                <div className="text-[10px] font-mono text-slate-500 mt-2 truncate">
                  {target.targetType}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Code Snippets Section for Instant App Integration */}
        <div className="mt-6 pt-4 border-t border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Code className="h-4 w-4 text-cyan-400" />
              <span className="text-xs font-mono font-semibold text-slate-300">
                Pakiety Gotowe do Integracji z Twoją Aplikacją
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={loadIntegrationBundle}
                className="flex items-center gap-1 rounded bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-mono text-slate-200 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Odśwież Pakiety SDK
              </button>

              <div className="flex rounded border border-slate-800 bg-slate-950 p-0.5">
                {(['json', 'curl', 'python', 'node', 'mcp'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveCodeTab(tab)}
                    className={`rounded px-2.5 py-1 text-[11px] font-mono font-semibold uppercase transition cursor-pointer ${
                      activeCodeTab === tab
                        ? 'bg-cyan-900/60 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Snippet Display */}
          <div className="relative rounded-lg border border-slate-800 bg-[#080c14] p-4 font-mono text-xs overflow-x-auto">
            <button
              onClick={() => {
                const code =
                  activeCodeTab === 'json'
                    ? cachedBundle?.jsonConfig ||
                      JSON.stringify(masha?.botConfig || {}, null, 2)
                    : activeCodeTab === 'curl'
                      ? cachedBundle?.curlSnippet || 'curl -X POST http://localhost:3000/api/masha/calculate'
                      : activeCodeTab === 'python'
                        ? cachedBundle?.pythonSnippet || 'import requests'
                        : activeCodeTab === 'node'
                          ? cachedBundle?.nodeSnippet || "import { computeMashaInstantConvergence } from './core/mashaNumericalAiSystem';"
                          : cachedBundle?.mcpToolSnippet || '{"name": "masha_convergence"}';
                copySnippet(code, activeCodeTab);
              }}
              className="absolute top-3 right-3 flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-300 transition cursor-pointer"
            >
              {copiedTab === activeCodeTab ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Skopiowano!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                  <span>Kopiuj</span>
                </>
              )}
            </button>

            <pre className="text-slate-300 whitespace-pre leading-relaxed pr-24">
              {activeCodeTab === 'json' &&
                (cachedBundle?.jsonConfig ||
                  JSON.stringify(
                    {
                      botConfig: masha?.botConfig,
                      patent: 'MASHA-PATENT-ZERO-COMPUTE-2026-CN',
                      zeroComputeComplexity: 'O(1)',
                    },
                    null,
                    2
                  ))}
              {activeCodeTab === 'curl' &&
                (cachedBundle?.curlSnippet ||
                  `curl -X POST http://localhost:3000/api/masha/calculate \\\n  -H "Content-Type: application/json" \\\n  -d '{"inputs": [1, 2, 3], "symbols": ["α", "β", "γ"]}'`)}
              {activeCodeTab === 'python' &&
                (cachedBundle?.pythonSnippet ||
                  `# Integracja Bota AI i Systemu Liczbowego w Pythonie\nimport requests\n\ndef run_masha_zero_compute(inputs=[1, 2, 3]):\n    res = requests.post("http://localhost:3000/api/masha/calculate", json={"inputs": inputs})\n    return res.json()["convergence"]\n`)}
              {activeCodeTab === 'node' &&
                (cachedBundle?.nodeSnippet ||
                  `// Bezpośredni import silnika zerowych obliczeń O(1)\nimport { computeMashaInstantConvergence } from './core/mashaNumericalAiSystem';\n\nconst result = computeMashaInstantConvergence([1, 2, 3], ['α', 'β', 'γ']);\nconsole.log(result.outputValue); // 6 (O(1) zero-compute)`)}
              {activeCodeTab === 'mcp' &&
                (cachedBundle?.mcpToolSnippet ||
                  JSON.stringify(
                    {
                      name: 'masha_convergence_evaluator',
                      description:
                        'O(1) zero-compute instant numerical convergence without FLOPs based on Masha code patent',
                      parameters: {
                        type: 'object',
                        properties: {
                          inputs: { type: 'array', items: { type: 'number' } },
                        },
                        required: ['inputs'],
                      },
                    },
                    null,
                    2
                  ))}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
