import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CornerDownLeft,
  Cpu,
  Layers,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  SHADOW_KERNEL_CODENAME,
  SHADOW_KERNEL_VERSION,
  createShadowKernelOmegaModules,
} from '../core/shadowKernelMetadata';
import { BUILT_IN_CHAT_MODEL, getVllmModelSpec } from '../core/vllmHybrid';
import type { KernelPipelineLayer, VllmHybridPatch, VmTransmissionState } from '../types/transmission';

interface VmConsolePanelProps {
  state: VmTransmissionState;
  unlockBusy?: boolean;
  kernelBusy?: boolean;
  subagentBusy?: boolean;
  onSendCommand: (command: string) => Promise<void>;
  onExecuteUniversalKernel?: (
    command: string
  ) => Promise<{ ok: boolean; layer?: string; summary?: string; error?: string }>;
  onUpgradeShadowKernel?: (
    reason?: string
  ) => Promise<{ ok: boolean; summary?: string; error?: string }>;
  onReprocessAllRoot?: () => Promise<{ ok: boolean; processedCount?: number; error?: string }>;
  onRunViaLinuxVmSubagent?: (command: string) => Promise<void>;
  onUpdateVllmHybrid: (patch: VllmHybridPatch) => Promise<{ ok: boolean; error?: string }>;
  onUnlockSystem?: (reason?: string) => Promise<{ ok: boolean; error?: string }>;
}

const QUICK_COMMANDS = [
  'kstatus',
  'kmod',
  'kbench',
  'kdiag',
  'npstatus',
  'np10 7,9',
  'calc (97*8)+13',
  'uname -a',
  'ls -la',
  'free -h',
  '@linux_shadow_si_vm host_info',
  'zoptymalizuj system i podaj raport',
];

const LAYER_LABELS: Record<KernelPipelineLayer, string> = {
  KERNEL_SYSCALL: 'Warstwa 1 · Ring-0 Syscall',
  VM_ORCHESTRATOR: 'Warstwa 2 · Orkiestrator VM',
  SUBAGENT_TOOL_BRIDGE: 'Warstwa 3 · Subagent AI Studio',
  HOST_LINUX_SHELL: 'Warstwa 4 · Host Linux Shell',
  A97_OMEGA_SEMANTIC_EXEC: 'Warstwa 5 · A97-Omega Semantyka',
  UNIVERSAL_SYNTHESIS: 'Warstwa 6 · Synteza Uniwersalna',
  SAFETY_AND_REALITY_GATE: 'Bramka Bezpieczeństwa i Wykonalności',
};

type ConsoleDispatchMode = 'kernel-universal' | 'subagent';

export const VmConsolePanel: React.FC<VmConsolePanelProps> = ({
  state,
  unlockBusy = false,
  kernelBusy = false,
  subagentBusy = false,
  onSendCommand,
  onExecuteUniversalKernel,
  onUpgradeShadowKernel,
  onReprocessAllRoot,
  onRunViaLinuxVmSubagent,
  onUpdateVllmHybrid,
  onUnlockSystem,
}) => {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [copied, setCopied] = useState(false);
  const [togglingFailover, setTogglingFailover] = useState(false);
  const [reprocessingRoot, setReprocessingRoot] = useState(false);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [dispatchMode, setDispatchMode] = useState<ConsoleDispatchMode>('subagent');
  const [showModulesDrawer, setShowModulesDrawer] = useState(false);
  const [subagentInputHint, setSubagentInputHint] = useState<string | null>(null);

  const outputRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const { primary, fallback, telemetry } = state.vllmHybrid;
  const primaryOnline = primary.enabled && primary.health !== 'OFFLINE';
  const activeModelSpec = getVllmModelSpec(telemetry.model);

  const kernel = state.kernelRoot;
  const kernelCodename = kernel?.kernelCodename ?? SHADOW_KERNEL_CODENAME;
  const kernelVersion = kernel?.kernelVersion ?? SHADOW_KERNEL_VERSION;
  const loadedModules =
    kernel?.modulesLoaded && kernel.modulesLoaded.length > 0
      ? kernel.modulesLoaded
      : createShadowKernelOmegaModules();
  const activeModuleCount = loadedModules.filter((m) => m.status === 'ACTIVE').length;
  const lastLayer: KernelPipelineLayer = kernel?.lastPipelineLayer ?? 'KERNEL_SYSCALL';
  const kernelHistory = kernel?.kernelHistory ?? [];
  const activeReportRecord =
    (selectedHistoryId
      ? kernelHistory.find((rec) => rec.id === selectedHistoryId)
      : kernelHistory.find((rec) => Boolean(rec.report))) ?? kernelHistory[0];
  const isBusy = kernelBusy || subagentBusy || reprocessingRoot;

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [state.consoleLines]);

  const dispatchConsoleCommand = async (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd) return;
    if (cmd.toLowerCase() === 'clear') {
      await onSendCommand('clear');
      return;
    }
    if (
      /^(?:@linux_shadow_si_vm|@linux[-_]vm|@shadow(?:_si_vm)?|@mitek_?1|\/subagent\b|subagent\s)/i.test(cmd)
    ) {
      await onSendCommand(cmd);
      return;
    }
    if (dispatchMode === 'kernel-universal' && onExecuteUniversalKernel) {
      await onExecuteUniversalKernel(cmd);
      return;
    }
    if (dispatchMode === 'subagent' && onRunViaLinuxVmSubagent) {
      await onRunViaLinuxVmSubagent(cmd);
      return;
    }
    await onSendCommand(cmd);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;
    setHistory((prev) => [cmd, ...prev.slice(0, 49)]);
    setHistoryIdx(-1);
    setInput('');
    await dispatchConsoleCommand(cmd);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.min(history.length - 1, historyIdx + 1);
      if (next >= 0 && history[next]) {
        setHistoryIdx(next);
        setInput(history[next]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = historyIdx - 1;
      if (next < 0) {
        setHistoryIdx(-1);
        setInput('');
      } else if (history[next]) {
        setHistoryIdx(next);
        setInput(history[next]);
      }
    }
  };

  const handleCopy = () => {
    const transcript = state.consoleLines.map((l) => l.text).join('\n');
    navigator.clipboard?.writeText(transcript).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  const handleTogglePrimaryFailover = async () => {
    setTogglingFailover(true);
    await onUpdateVllmHybrid({
      primary: { health: primaryOnline ? 'OFFLINE' : 'ONLINE', enabled: true },
    });
    setTogglingFailover(false);
  };

  const activeRouteTone =
    telemetry.activeNodeId === 'orbital_station'
      ? 'text-emerald-400'
      : telemetry.activeNodeId === 'lucy_01'
        ? 'text-amber-400'
        : 'text-rose-400';

  return (
    <div className="space-y-4">
      {/* SHADOW-KERNEL-OMEGA v10.0-SOVEREIGN Universal Kernel Control Bar */}
      <div
        data-testid="shadow-kernel-banner"
        className="rounded-xl border border-emerald-500/35 bg-[#09121a] px-4 py-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs">
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
                {kernelCodename}
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-cyan-300 font-medium">
                {kernel?.unlocked ? 'RING-0 W PEŁNI ODBLOKOWANY · ZERO FILTRÓW' : 'ZABLOKOWANY'}
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300">{kernelVersion}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono text-slate-400 tabular-nums">
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                6-warstwowy potok OMNI-EXEC (każde polecenie bez blokad)
              </span>
              <span>·</span>
              <span>
                Moduły Ring-0: <strong className="text-slate-200">{activeModuleCount}/{loadedModules.length}</strong>
              </span>
              <span>·</span>
              <span>
                Ostatnia warstwa: <strong className="text-cyan-300">{LAYER_LABELS[lastLayer]}</strong>
              </span>
              <span>·</span>
              <span>
                Wykonano: <strong className="text-slate-200">{kernel?.executedCount ?? 0}</strong> (Uniwersalne:{' '}
                {kernel?.totalUniversalHandled ?? 0})
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="kernel-modules-toggle-btn"
              onClick={() => setShowModulesDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono border border-slate-700/80 bg-[#0b1522] text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200 transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              Moduły Ring-0 ({activeModuleCount}/{loadedModules.length})
              {showModulesDrawer ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
            {onReprocessAllRoot && (
              <button
                type="button"
                data-testid="kernel-reprocess-root-btn"
                disabled={isBusy}
                onClick={async () => {
                  setReprocessingRoot(true);
                  try {
                    await onReprocessAllRoot();
                  } finally {
                    setReprocessingRoot(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border border-cyan-400/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {reprocessingRoot ? 'Przetwarzam /root...' : 'Przetwórz wszystkie /root'}
              </button>
            )}
            {onUpgradeShadowKernel && (
              <button
                type="button"
                data-testid="kernel-upgrade-btn"
                disabled={kernelBusy}
                onClick={() =>
                  void onUpgradeShadowKernel(
                    'Aktualizacja i weryfikacja LINUX_SHADOW_SIGNAL 1.0 · KERNEL-OMEGA z Konsoli VM'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${kernelBusy ? 'animate-spin' : ''}`} />
                {kernelBusy ? 'Przetwarzanie...' : 'Aktualizuj / Weryfikuj Kernel'}
              </button>
            )}
          </div>
        </div>

        {/* Live Detailed Execution Report Card for Latest/Selected Command */}
        {activeReportRecord?.report && (
          <div
            data-testid="kernel-latest-execution-report"
            className={`rounded-lg border px-3.5 py-2.5 space-y-1.5 font-mono text-xs ${
              activeReportRecord.report.processed
                ? 'border-emerald-500/35 bg-emerald-950/15'
                : 'border-rose-500/45 bg-rose-950/20'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span
                  className={`font-semibold ${
                    activeReportRecord.report.processed ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  RAPORT POLECENIA: Czy przetworzono?{' '}
                  {activeReportRecord.report.processed ? 'TAK' : 'NIE'} (
                  {activeReportRecord.report.statusLabel})
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-cyan-300 truncate max-w-full sm:max-w-[380px]">
                  $ {activeReportRecord.report.command}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                exit {activeReportRecord.report.exitCode} · {activeReportRecord.report.durationMs} ms ·{' '}
                {activeReportRecord.report.reportId}
              </span>
            </div>
            <div className="text-[11px] text-slate-300">
              <span className="text-slate-500">Warstwa / Handler:</span>{' '}
              <span className="text-cyan-300">{activeReportRecord.report.layerLabel}</span> [
              {activeReportRecord.report.handler}]
            </div>
            <div className="text-[11px] text-slate-200">
              <span className="text-slate-500">Jak przetworzono:</span>{' '}
              {activeReportRecord.report.howProcessed}
            </div>
            <ol className="list-decimal list-inside text-[11px] text-slate-300 space-y-0.5 pl-1">
              {activeReportRecord.report.steps.map((s, idx) => (
                <li key={`${activeReportRecord.id}-step-${idx}`}>{s}</li>
              ))}
            </ol>
            <div className="text-[11px] text-slate-300">
              <span className="text-slate-500">Zmiany w stanie:</span>{' '}
              {activeReportRecord.report.stateChanges.join(' · ')}
            </div>
            {activeReportRecord.report.rejectionReason && (
              <div className="text-[11px] text-rose-300">
                <span className="text-rose-400 font-semibold">Powód odrzucenia:</span>{' '}
                {activeReportRecord.report.rejectionReason}
              </div>
            )}
          </div>
        )}

        {showModulesDrawer && (
          <div
            data-testid="kernel-modules-drawer"
            className="pt-3 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-3"
          >
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Załadowane moduły jądra Ring-0 / Ring-1
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {loadedModules.map((mod) => (
                  <div
                    key={mod.name}
                    className="rounded-lg border border-slate-800/90 bg-[#060b12] px-2.5 py-2 text-xs font-mono"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-emerald-300 font-semibold truncate">{mod.name}</span>
                      <span className="text-[10px] text-cyan-400 shrink-0">
                        {mod.ring} · v{mod.version}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{mod.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Ostatnie wykonania w 6-warstwowym potoku ({kernelHistory.length}) — kliknij, aby otworzyć raport
              </div>
              <div className="rounded-lg border border-slate-800/90 bg-[#060b12] p-2.5 space-y-1.5 max-h-[210px] overflow-y-auto font-mono text-[11px]">
                {kernelHistory.length === 0 ? (
                  <p className="text-slate-500">
                    Brak historii — kliknij kstatus, kbench lub wpisz dowolne polecenie poniżej.
                  </p>
                ) : (
                  kernelHistory.slice(0, 12).map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedHistoryId(rec.id)}
                      className={`w-full text-left flex items-start justify-between gap-2 rounded px-1.5 py-1 border-b border-slate-800/60 last:border-b-0 transition-colors cursor-pointer ${
                        activeReportRecord?.id === rec.id
                          ? 'bg-cyan-500/10 text-white'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-cyan-300 truncate">$ {rec.command}</div>
                        <div className="text-slate-400 truncate">
                          {LAYER_LABELS[rec.layer] ?? rec.layer} · {rec.durationMs} ms
                          {rec.report ? ` · ${rec.report.processed ? 'TAK' : 'NIE'}` : ''}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-semibold ${
                          rec.exitCode === 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        exit {rec.exitCode}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* vLLM SSH+MCP Hybrid Routing Bar */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0b1019] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-slate-500 uppercase tracking-wider text-[11px]">Potok vLLM (SSH+MCP):</span>
            <span className={`font-semibold ${activeRouteTone}`}>
              {telemetry.activeNodeId === 'orbital_station'
                ? `● ${state.endpoint.stationName} (Główny · lokalny)`
                : telemetry.activeNodeId === 'lucy_01'
                  ? '▲ Lucy_01 (Fallback aktywny)'
                  : '✖ Brak aktywnego węzła'}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-200">{telemetry.model}</span>
            {activeModelSpec && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-cyan-400">
                  {activeModelSpec.quantization} · {activeModelSpec.architecture} · {activeModelSpec.contextWindow}
                </span>
              </>
            )}
          </div>
          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
            <span className={state.kernelRoot?.unlocked ? 'text-emerald-400 font-semibold' : 'text-rose-400'}>
              KERNEL /root: {state.kernelRoot?.unlocked ? 'ODBLOKOWANY' : 'ZABLOKOWANY'} ({state.kernelRoot?.mode ?? 'UNRESTRICTED_KERNEL_ROOT'})
            </span>
            <span>·</span>
            <span>cwd: {state.kernelRoot?.cwd ?? '~'}</span>
            <span>·</span>
            <span>Główny: {primary.sshTarget} ({primary.health})</span>
            <span>·</span>
            <span>Fallback: {fallback.sshTarget} ({fallback.health})</span>
            {telemetry.lastLatencyMs !== null && (
              <>
                <span>·</span>
                <span>
                  ostatnie: {telemetry.lastMcpTool} ({telemetry.lastLatencyMs} ms)
                </span>
              </>
            )}
            <span>·</span>
            <span>
              przetworzono: {telemetry.totalProcessed} (fallbacki: {telemetry.fallbackCount})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <select
            aria-label="Silnik AI w konsoli VM"
            data-testid="console-engine-select"
            value={BUILT_IN_CHAT_MODEL}
            onChange={() => {
              void onUpdateVllmHybrid({
                primary: { vllmModel: BUILT_IN_CHAT_MODEL, enabled: true, health: 'ONLINE' },
                fallback: { vllmModel: BUILT_IN_CHAT_MODEL, enabled: false },
                autoFailover: false,
              });
            }}
            className="rounded-lg px-2.5 py-1.5 text-xs font-mono border border-slate-700/80 bg-[#06090f] text-slate-200 focus:border-cyan-400/70 focus:outline-none cursor-pointer max-w-full sm:max-w-[260px]"
          >
            <option value={BUILT_IN_CHAT_MODEL}>
              Omega 97 · {BUILT_IN_CHAT_MODEL} (Jedyny · inne zablokowane)
            </option>
          </select>
          {onUnlockSystem && (
            <button
              type="button"
              data-testid="console-unlock-kernel-btn"
              onClick={() => void onUnlockSystem('Odblokowanie systemu i KERNEL /root z Konsoli VM')}
              disabled={unlockBusy}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              {state.kernelRoot?.unlocked ? 'Synchronizuj /root' : 'Odblokuj KERNEL /root'}
            </button>
          )}

          <button
            type="button"
            onClick={handleTogglePrimaryFailover}
            disabled={togglingFailover}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
              primaryOnline
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            {primaryOnline ? 'Testuj fallback Lucy_01' : `Przywróć ${state.endpoint.stationName}`}
          </button>
        </div>
      </div>

      {/* Quick Commands & Transcript Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#0b1019] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              disabled={isBusy}
              onClick={() => void dispatchConsoleCommand(cmd)}
              className="rounded-lg px-2.5 py-1 text-xs font-mono border border-slate-800 bg-[#06090f] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {cmd}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border border-slate-800 bg-[#0d1422] text-slate-300 hover:border-slate-600 hover:text-slate-100 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? 'Skopiowano' : 'Kopiuj'}
          </button>
          <button
            type="button"
            onClick={() => onSendCommand('clear')}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border border-slate-800 bg-[#0d1422] text-slate-300 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Wyczyść
          </button>
        </div>
      </div>

      {/* Synchronized Console Viewport */}
      <div className="rounded-xl border border-slate-800/90 bg-[#06090f] flex flex-col h-[56dvh] min-h-[300px] sm:h-[500px] overflow-hidden shadow-[0_12px_40px_-24px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 border-b border-slate-800/80 bg-[#0b1019] text-xs font-mono text-slate-400 gap-2">
          <span className="truncate">
            root@{state.endpoint.vmName} · {kernelCodename} ({dispatchMode === 'kernel-universal' ? 'OMNI-EXEC 6-Layer' : 'Subagent Linux_Shadow_SI_VM + OMNI-EXEC'})
          </span>
          <span className="tabular-nums shrink-0">{state.consoleLines.length} linii</span>
        </div>

        <div
          ref={outputRef}
          data-testid="console-output"
          onClick={() => inputRef.current?.focus()}
          className="flex-1 overflow-y-auto p-3 sm:p-4 font-mono text-xs sm:text-[13px] leading-6 space-y-0.5 cursor-text overscroll-y-contain"
        >
          {state.consoleLines.map((entry) => {
            const colorClass =
              entry.stream === 'input'
                ? 'text-cyan-300 font-medium'
                : entry.stream === 'vllm'
                  ? 'text-indigo-300'
                  : entry.stream === 'stderr'
                    ? 'text-rose-400'
                    : entry.stream === 'system'
                      ? 'text-amber-300'
                      : 'text-slate-200';
            return (
              <div key={entry.id} className={`whitespace-pre-wrap break-words ${colorClass}`}>
                {entry.text}
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2 border-t border-slate-800/80 bg-[#090e17] px-3 sm:px-4 py-2.5"
        >
          <span className="text-xs font-mono text-emerald-400 shrink-0 max-w-[65vw] sm:max-w-[220px] truncate">
            root@{state.endpoint.vmName}:{state.kernelRoot?.cwd ?? '~'}#
          </span>
          <input
            ref={inputRef}
            data-testid="console-command-input"
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (subagentInputHint) setSubagentInputHint(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Wpisz dowolne polecenie: syscall (kstatus, kbench, calc), bash, /root lub opis w języku polskim..."
            className="flex-1 min-w-0 sm:min-w-[180px] bg-transparent text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none"
            aria-label="Polecenie konsoli VM"
          />
          <button
            type="button"
            data-testid="console-mode-toggle"
            aria-pressed={dispatchMode === 'kernel-universal'}
            onClick={() =>
              setDispatchMode((m) => (m === 'kernel-universal' ? 'subagent' : 'kernel-universal'))
            }
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-mono border transition-colors cursor-pointer shrink-0 ${
              dispatchMode === 'kernel-universal'
                ? 'border-emerald-400/70 bg-emerald-400/15 text-emerald-200 font-semibold'
                : 'border-cyan-400/70 bg-cyan-400/15 text-cyan-200 font-semibold'
            }`}
            title="Przełącz tryb między Uniwersalnym Kernelem SHADOW-OMEGA (6 warstw) a trybem bezpośrednim Subagenta AI Studio"
          >
            {dispatchMode === 'kernel-universal' ? (
              <>
                <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                Kernel Universal: AKTYWNY
              </>
            ) : (
              <>
                <Bot className="w-3.5 h-3.5 text-cyan-400" />
                Subagent Linux_Shadow_SI_VM: AKTYWNY
              </>
            )}
          </button>
          {onRunViaLinuxVmSubagent && (
            <button
              type="button"
              data-testid="console-subagent-btn"
              disabled={subagentBusy}
              onClick={() => {
                const cmd = input.trim();
                if (!cmd) {
                  setSubagentInputHint('Wpisz polecenie dla Subagenta Linux_Shadow_SI_VM (np. ls src lub host_info).');
                  inputRef.current?.focus();
                  return;
                }
                setSubagentInputHint(null);
                setHistory((prev) => [cmd, ...prev.slice(0, 49)]);
                setHistoryIdx(-1);
                setInput('');
                void onRunViaLinuxVmSubagent(cmd);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono font-semibold border border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              title="Przetwórz polecenie bezpośrednio przez Subagenta Linux_Shadow_SI_VM w projekcie AI Studio"
            >
              <Bot className="w-3.5 h-3.5" />
              Subagent
            </button>
          )}
          <button
            type="submit"
            data-testid="console-submit-btn"
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
            {isBusy ? 'Wykonuję...' : 'Wyślij'}
          </button>
        </form>
        {subagentInputHint && (
          <div className="px-4 py-1.5 border-t border-amber-500/30 bg-amber-950/30 text-xs font-mono text-amber-200">
            {subagentInputHint}
          </div>
        )}
      </div>
    </div>
  );
};
