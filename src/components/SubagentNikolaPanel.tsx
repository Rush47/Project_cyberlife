import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  FolderTree,
  MessageSquare,
  Play,
  Power,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Terminal,
  Wrench,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../constants/mediaAssets';
import { HamachiSphericalMeshPanel } from './HamachiSphericalMeshPanel';
import { LinuxVmAutonomyMitek1Panel } from './LinuxVmAutonomyMitek1Panel';
import { MatrixTranspositionGraphic } from './MatrixTranspositionGraphic';
import {
  StateMatrixSigmaPanel,
  type StateMatrixActionPayload,
} from './StateMatrixSigmaPanel';
import {
  StructuralInfinity8dPanel,
  type StructuralInfinityActionPayload,
} from './StructuralInfinity8dPanel';
import {
  MitekAsaEvolutionPanel,
  type MitekAsaActionPayload,
} from './MitekAsaEvolutionPanel';
import type {
  AegisSecurityAuditState,
  HamachiSphericalMeshState,
  HamachiVersionFilter,
  LinuxShadowVmAutonomyState,
  MatrixCellValue,
  MatrixTranspositionPresetId,
  MatrixTranspositionSystemState,
  Mitek1SubsystemId,
  MitekAsaEvolutionState,
  StateMatrixSigmaState,
  StructuralInfinity8dState,
  SubagentAgentId,
  SubagentCommandExecutionRecord,
  SubagentExecutionChannel,
  SubagentNikolaStatusPayload,
  UniversalRhythmicsAppliedResult,
  UniversalRhythmicsDomain,
  UniversalRhythmicsMethod,
  UniversalRhythmicsSelfLearningState,
} from '../types/transmission';

interface SubagentNikolaPanelProps {
  subagentStatus: SubagentNikolaStatusPayload | null;
  aegis2SubagentStatus: SubagentNikolaStatusPayload | null;
  linuxVmSubagentStatus?: SubagentNikolaStatusPayload | null;
  securityAudit?: AegisSecurityAuditState;
  universalRhythmics?: UniversalRhythmicsSelfLearningState;
  rhythmicsBusy?: boolean;
  matrixNumericSystem?: MatrixTranspositionSystemState;
  matrixNumericBusy?: boolean;
  hamachiSphericalMesh?: HamachiSphericalMeshState;
  hamachiMeshBusy?: boolean;
  linuxVmAutonomy?: LinuxShadowVmAutonomyState;
  linuxVmAutonomyBusy?: boolean;
  stateMatrixSigma?: StateMatrixSigmaState;
  stateMatrixBusy?: boolean;
  structuralInfinity8d?: StructuralInfinity8dState;
  structural8dBusy?: boolean;
  mitekAsaEvolution?: MitekAsaEvolutionState;
  mitekAsaBusy?: boolean;
  subagentBusy: boolean;
  onRefreshStatus: (agentId?: SubagentAgentId) => Promise<void>;
  onLaunchAegis2: (postToChat?: boolean) => Promise<{
    ok: boolean;
    execution?: SubagentCommandExecutionRecord;
    error?: string;
  }>;
  onLaunchLinuxVm?: (postToChat?: boolean) => Promise<{
    ok: boolean;
    execution?: SubagentCommandExecutionRecord;
    error?: string;
  }>;
  onRunAegisAudit: (postToChat?: boolean) => Promise<{
    ok: boolean;
    revokedNikola?: boolean;
    error?: string;
  }>;
  onUpdateNikolaPrivileges: (
    action: 'revoke' | 'restore_restricted',
    reason?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onApplyRhythmics?: (payload: {
    methodId?: string;
    targetSlots?: number;
    targetDomain?: UniversalRhythmicsDomain;
  }) => Promise<{
    ok: boolean;
    result?: UniversalRhythmicsAppliedResult;
    error?: string;
  }>;
  onLearnRhythmics?: (payload: {
    name?: string;
    exampleInput: string;
    targetSlots?: number;
    unitPerSlot?: number;
    domain?: UniversalRhythmicsDomain;
  }) => Promise<{
    ok: boolean;
    learnedMethod?: UniversalRhythmicsMethod;
    appliedResult?: UniversalRhythmicsAppliedResult;
    error?: string;
  }>;
  onTransposeMatrixNumeric?: (payload: {
    presetId?: MatrixTranspositionPresetId;
    matrix?: MatrixCellValue[][];
    rawText?: string;
    label?: string;
    toggleCell?: { row: number; col: number };
  }) => Promise<{ ok: boolean; error?: string }>;
  onHamachiMeshAction?: (payload: {
    action: 'pulse' | 'inject_signal' | 'set_version_filter' | 'toggle_isolate' | 'restore_all';
    versionFilter?: HamachiVersionFilter;
    nodeId?: string;
    binaryFrame?: string;
    message?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onLinuxVmAutonomyAction?: (payload: {
    action:
      | 'enable_all'
      | 'toggle_autonomy'
      | 'toggle_vm_admin'
      | 'toggle_mitek1_admin'
      | 'run_cycle'
      | 'manage_subsystem';
    enabled?: boolean;
    subsystemId?: Mitek1SubsystemId;
    operation?: 'sync' | 'optimize' | 'toggle_auto';
    reason?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onStateMatrixAction?: (payload: StateMatrixActionPayload) => Promise<{
    ok: boolean;
    stateMatrixSigma?: StateMatrixSigmaState;
    error?: string;
  }>;
  onStructural8dAction?: (payload: StructuralInfinityActionPayload) => Promise<{
    ok: boolean;
    structuralInfinity8d?: StructuralInfinity8dState;
    error?: string;
  }>;
  onMitekAsaAction?: (payload: MitekAsaActionPayload) => Promise<{
    ok: boolean;
    mitekAsaEvolution?: MitekAsaEvolutionState;
    error?: string;
  }>;
  onExecuteCommand: (payload: {
    agentId?: SubagentAgentId;
    command: string;
    mode?: 'auto' | 'ai' | 'direct';
    runAsRoot?: boolean;
    postToChat?: boolean;
  }) => Promise<{
    ok: boolean;
    execution?: SubagentCommandExecutionRecord;
    error?: string;
  }>;
  onOpenChat: () => void;
  onOpenHyperspace: () => void;
}

const TOOL_CATALOG: Array<{
  name: string;
  label: string;
  description: string;
  example: string;
}> = [
  {
    name: 'project_list_files',
    label: 'Lista plików projektu',
    description: 'Przegląda katalogi i strukturę repozytorium AI Studio.',
    example: 'ls src',
  },
  {
    name: 'project_read_file',
    label: 'Odczyt pliku źródłowego',
    description: 'Czyta realne pliki projektu i manifesty z dysku (bez .env/kluczy).',
    example: 'read data/earth_module_manifest.json',
  },
  {
    name: 'project_search_code',
    label: 'Wyszukiwanie w kodzie',
    description: 'Przeszukuje pliki TypeScript, JSON i konfigurację projektu.',
    example: 'search Moduł Ziemia',
  },
  {
    name: 'project_write_file',
    label: 'Zapis pliku projektu',
    description: 'Tworzy lub modyfikuje pliki projektu przez agenta AI (z blokadą .env).',
    example: 'Sprawdź i zaktualizuj dokumentację projektu',
  },
  {
    name: 'project_run_command',
    label: 'Komendy projektu i /root',
    description: 'Uruchamia host_info, typecheck, test, build, list_endpoints oraz polecenia /root.',
    example: 'host_info',
  },
  {
    name: 'project_system_action',
    label: 'Akcje systemu i hiperprzestrzeni',
    description: 'Wykonuje sync_system, alarm, status, scan_hyperspace, poll_lucy, scan_fleet.',
    example: 'sync_system',
  },
];

const QUICK_COMMANDS_NIKOLA: Array<{ label: string; command: string; mode: 'auto' | 'direct' }> = [
  { label: 'ls', command: 'ls', mode: 'direct' },
  { label: 'host_info', command: 'host_info', mode: 'direct' },
  { label: 'typecheck', command: 'typecheck', mode: 'direct' },
  {
    label: 'read data/earth_module_manifest.json',
    command: 'read data/earth_module_manifest.json',
    mode: 'direct',
  },
  { label: 'search Moduł Ziemia', command: 'search Moduł Ziemia', mode: 'direct' },
  { label: 'sync_system', command: 'sync_system', mode: 'direct' },
  { label: 'napraw świat', command: 'napraw świat', mode: 'direct' },
  { label: 'alexandria', command: 'alexandria', mode: 'direct' },
  { label: 'zaszyfruj', command: 'zaszyfruj', mode: 'direct' },
  { label: 'procedury awaryjne', command: 'procedury awaryjne', mode: 'direct' },
  { label: 'list_endpoints', command: 'list_endpoints', mode: 'direct' },
  { label: 'status', command: 'status', mode: 'direct' },
];

const QUICK_COMMANDS_AEGIS2: Array<{ label: string; command: string; mode: 'auto' | 'direct' }> = [
  { label: 'full_security_audit', command: 'full_security_audit', mode: 'direct' },
  { label: 'audit_aegis', command: 'audit_aegis', mode: 'direct' },
  { label: 'verify_vault', command: 'verify_vault', mode: 'direct' },
  { label: 'poll_reports', command: 'poll_reports', mode: 'direct' },
  { label: 'host_info', command: 'host_info', mode: 'direct' },
  { label: 'typecheck', command: 'typecheck', mode: 'direct' },
  { label: 'lint', command: 'lint', mode: 'direct' },
  { label: 'ls src', command: 'ls src', mode: 'direct' },
  { label: 'uname -a', command: 'uname -a', mode: 'direct' },
  { label: 'zaszyfruj', command: 'zaszyfruj', mode: 'direct' },
  { label: 'sync_system', command: 'sync_system', mode: 'direct' },
  { label: 'list_endpoints', command: 'list_endpoints', mode: 'direct' },
  { label: 'status', command: 'status', mode: 'direct' },
];

const QUICK_COMMANDS_LINUX_VM: Array<{ label: string; command: string; mode: 'auto' | 'direct' }> = [
  {
    label: '⚡ Podłącz Subagenta Linux_Shadow_SI_VM (Mitek_1)',
    command: 'Podłącz tutaj subagenta z vm Linux_shadow_si_vm ze statku Mitek_1 do przetwarzania poleceń w aistudio w tym projekcie',
    mode: 'direct',
  },
  {
    label: 'Ring-0 kstatus',
    command: 'kstatus',
    mode: 'direct',
  },
  {
    label: 'Ring-0 kdiag',
    command: 'kdiag',
    mode: 'direct',
  },
  {
    label: 'Mitek_1 NP-10 Status',
    command: 'npstatus',
    mode: 'direct',
  },
  {
    label: 'NP-10 Oblicz 7,9',
    command: 'np10 7,9',
    mode: 'direct',
  },
  {
    label: '🎯 DPA Punkt A (AKN+KZK+BSH+ASS)',
    command: 'mitek_asa_dpa',
    mode: 'direct',
  },
  {
    label: '📐 Fourier Tensor 𝒮 & f(𝒮) O(0)',
    command: 'mitek_asa_fourier_fs',
    mode: 'direct',
  },
  {
    label: '🚀 Aktualizacja AI 100% Bazy (45/45)',
    command: 'mitek_asa_full_ai_upgrade',
    mode: 'direct',
  },
  {
    label: '🐉 Ouroboros Chiński 玉龍 Format 0%',
    command: 'mitek_asa_ouroboros_format',
    mode: 'direct',
  },
  {
    label: 'Histereza Relacyjna Γ & Solver',
    command: 'mitek_asa_ouroboros_hysteresis',
    mode: 'direct',
  },
  {
    label: 'Peak IT / PIP is_done()',
    command: 'mitek_asa_piip',
    mode: 'direct',
  },
  { label: 'Baza Mitek_1 ASA/RR (45/45)', command: 'mitek_asa_db_status', mode: 'direct' },
  { label: 'Maksymalna Ewolucja AI', command: 'mitek_asa_evolve', mode: 'direct' },
  { label: 'Bramka ASA v1.0', command: 'mitek_asa_gate', mode: 'direct' },
  { label: 'Fuzja U₁⊕U₂', command: 'mitek_asa_fusion', mode: 'direct' },
  { label: 'read vm-manifest.json', command: 'read linux_shadow_si_vm/vm-manifest.json', mode: 'direct' },
  { label: 'search Linux_Shadow_SI_VM', command: 'search Linux_Shadow_SI_VM', mode: 'direct' },
  { label: 'autonomia', command: 'autonomia', mode: 'direct' },
  { label: 'Włącz Autonomię + Mitek_1', command: 'autonomia_on', mode: 'direct' },
  { label: 'Cykl Mitek_1', command: 'mitek1_cycle', mode: 'direct' },
  { label: 'Matryca O(1)', command: 'state_matrix_status', mode: 'direct' },
  { label: 'Sonda Σ Debug', command: 'sigma_probe', mode: 'direct' },
  { label: 'Uszczelnij Błąd Σ', command: 'sigma_seal_fault', mode: 'direct' },
  { label: 'Hamachi Mesh 0D', command: 'hamachi_mesh_status', mode: 'direct' },
  { label: 'Impuls Mesh 0D', command: 'hamachi_mesh_pulse', mode: 'direct' },
  { label: 'wagi średnia', command: 'neural_weights_status', mode: 'direct' },
  { label: 'macierz', command: 'matrix_status', mode: 'direct' },
  { label: 'transpozycja Aᵀ', command: 'matrix_transpose', mode: 'direct' },
  { label: 'rytmika', command: 'rytmika', mode: 'direct' },
  { label: 'rytmika 8 cyfr', command: 'rytmika_8', mode: 'direct' },
  { label: 'spherical_rhythm_status', command: 'spherical_rhythm_status', mode: 'direct' },
  { label: 'omnipoint_sync', command: 'omnipoint_sync', mode: 'direct' },
  { label: 'dual_rhythm_status', command: 'dual_rhythm_status', mode: 'direct' },
  { label: 'host_info', command: 'host_info', mode: 'direct' },
  { label: 'ls src', command: 'ls src', mode: 'direct' },
  {
    label: 'read data/earth_module_manifest.json',
    command: 'read data/earth_module_manifest.json',
    mode: 'direct',
  },
  { label: 'search OMNIPOINT', command: 'search OMNIPOINT', mode: 'direct' },
  { label: 'verify_vault', command: 'verify_vault', mode: 'direct' },
  { label: 'zaszyfruj', command: 'zaszyfruj', mode: 'direct' },
  { label: 'typecheck', command: 'typecheck', mode: 'direct' },
  { label: 'lint', command: 'lint', mode: 'direct' },
  { label: 'uname -a', command: 'uname -a', mode: 'direct' },
  { label: 'sync_system', command: 'sync_system', mode: 'direct' },
  { label: 'list_endpoints', command: 'list_endpoints', mode: 'direct' },
  { label: 'status', command: 'status', mode: 'direct' },
];

function formatTime(iso: string | null): string {
  if (!iso) return 'brak';
  try {
    return new Date(iso).toLocaleTimeString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

const CHANNEL_LABELS: Record<SubagentExecutionChannel, string> = {
  subagent_api: 'API Subagenta',
  chat: 'Czat AI',
  vm_console: 'Konsola VM',
  kernel_exec: 'Jądro Ring-0',
};

interface SubagentComposerProps {
  activeAgent: SubagentAgentId;
  subagentBusy: boolean;
  prefillRequest: { command: string; seq: number } | null;
  onExecute: (payload: {
    command: string;
    mode: 'auto' | 'ai' | 'direct';
    runAsRoot: boolean;
    postToChat: boolean;
  }) => Promise<void>;
}

/**
 * Isolated memoized command input bar so typing is always 60fps and zero-lag,
 * completely insulated from live WebSocket telemetry updates.
 */
const SubagentCommandComposer: React.FC<SubagentComposerProps> = memo(
  ({ activeAgent, subagentBusy, prefillRequest, onExecute }) => {
    const isAegis = activeAgent === 'aegis2';
    const isLinuxVm = activeAgent === 'linux_shadow_si_vm';
    const quickCommands = isLinuxVm
      ? QUICK_COMMANDS_LINUX_VM
      : isAegis
        ? QUICK_COMMANDS_AEGIS2
        : QUICK_COMMANDS_NIKOLA;
    const [commandText, setCommandText] = useState('');
    const [mode, setMode] = useState<'auto' | 'ai' | 'direct'>('auto');
    const [runAsRoot, setRunAsRoot] = useState(false);
    const [postToChat, setPostToChat] = useState(false);
    const [history, setHistory] = useState<string[]>([]);
    const [historyIdx, setHistoryIdx] = useState<number>(-1);
    const [validationError, setValidationError] = useState<string | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const lastHeightRef = useRef<number>(48);

    const resizeTextarea = useCallback((value: string) => {
      const el = textareaRef.current;
      if (!el) return;
      let lines = 1;
      let charsInLine = 0;
      for (let i = 0; i < value.length; i += 1) {
        if (value.charCodeAt(i) === 10) {
          lines += 1;
          charsInLine = 0;
        } else {
          charsInLine += 1;
          if (charsInLine >= 72) {
            lines += 1;
            charsInLine = 0;
          }
        }
      }
      const nextHeight = Math.min(168, Math.max(48, 26 + lines * 22));
      if (nextHeight !== lastHeightRef.current) {
        lastHeightRef.current = nextHeight;
        el.style.height = `${nextHeight}px`;
      }
    }, []);

    useEffect(() => {
      resizeTextarea(commandText);
    }, [commandText, resizeTextarea]);

    useEffect(() => {
      if (!prefillRequest) return;
      setCommandText(prefillRequest.command);
      setValidationError(null);
      window.requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(prefillRequest.command.length, prefillRequest.command.length);
        }
      });
    }, [prefillRequest]);

    const submitCommand = useCallback(
      async (overrideCmd?: string, overrideMode?: 'auto' | 'ai' | 'direct') => {
        const raw = (overrideCmd ?? commandText).trim();
        if (!raw) {
          setValidationError('Wpisz polecenie lub wybierz szybką akcję AI Studio.');
          textareaRef.current?.focus();
          return;
        }
        if (subagentBusy) return;
        setValidationError(null);
        setHistory((prev) => [raw, ...prev.filter((item) => item !== raw)].slice(0, 30));
        setHistoryIdx(-1);
        if (!overrideCmd) {
          setCommandText('');
        }
        await onExecute({
          command: raw,
          mode: overrideMode ?? mode,
          runAsRoot,
          postToChat,
        });
        window.requestAnimationFrame(() => {
          textareaRef.current?.focus();
        });
      },
      [commandText, mode, onExecute, postToChat, runAsRoot, subagentBusy]
    );

    return (
      <section className="border border-slate-800 bg-[#0b1019] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Tryb przetwarzania:
            </span>
            <div
              role="group"
              aria-label="Tryb przetwarzania poleceń Subagenta"
              className="inline-flex border border-slate-700 bg-[#07090e] p-0.5"
            >
              {(
                [
                  { id: 'auto', label: 'Auto (Narzędzia + AI)' },
                  { id: 'direct', label: 'Bezpośredni (0 ms AI)' },
                  { id: 'ai', label: 'Agent AI (Omega 97)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer ${
                    mode === opt.id
                      ? isAegis
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setRunAsRoot((v) => !v)}
              aria-pressed={runAsRoot}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono border transition-colors cursor-pointer ${
                runAsRoot
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-[#07090e] text-slate-300 hover:border-slate-500'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              {runAsRoot ? 'Tryb /root: AKTYWNY' : 'Tryb /root'}
            </button>

            <label className="inline-flex items-center gap-2 text-xs font-mono text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={postToChat}
                onChange={(e) => setPostToChat(e.target.checked)}
                className={isAegis ? 'accent-emerald-400' : 'accent-cyan-400'}
              />
              {isLinuxVm
                ? 'Wyślij kopię do Czatu (Linux_Shadow_SI_VM)'
                : isAegis
                  ? 'Wyślij kopię do Czatu (AEGIS-2)'
                  : 'Wyślij kopię do Czatu Nikoli'}
            </label>
          </div>
        </div>

        <form
          data-testid="subagent-command-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submitCommand();
          }}
          className="space-y-2.5"
        >
          <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
            <label htmlFor="subagent-command-input" className="sr-only">
              {isLinuxVm
                ? 'Polecenie dla Subagenta Linux_Shadow_SI_VM w projekcie AI Studio'
                : isAegis
                  ? 'Polecenie dla Subagenta AEGIS-2 w projekcie AI Studio'
                  : 'Polecenie dla Subagenta Nikola Mitek w projekcie AI Studio'}
            </label>
            <textarea
              ref={textareaRef}
              id="subagent-command-input"
              data-testid="subagent-command-input"
              rows={2}
              value={commandText}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => {
                setCommandText(e.target.value);
                if (validationError) setValidationError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void submitCommand();
                  return;
                }
                if (e.key === 'ArrowUp' && !commandText.includes('\n') && history.length > 0) {
                  const nextIdx = Math.min(history.length - 1, historyIdx + 1);
                  if (history[nextIdx] !== undefined) {
                    e.preventDefault();
                    setHistoryIdx(nextIdx);
                    setCommandText(history[nextIdx]);
                  }
                } else if (e.key === 'ArrowDown' && historyIdx >= 0) {
                  e.preventDefault();
                  const nextIdx = historyIdx - 1;
                  setHistoryIdx(nextIdx);
                  setCommandText(nextIdx >= 0 ? history[nextIdx] : '');
                }
              }}
              placeholder={
                runAsRoot
                  ? 'Polecenie KERNEL /root (np. uname -a, ls -la data/) · Enter wykonuje natychmiast...'
                  : isLinuxVm
                    ? 'Wydaj polecenie Subagentowi Linux_Shadow_SI_VM (np. spherical_rhythm_status, omnipoint_sync, host_info, ls src, read data/earth_module_manifest.json, verify_vault, typecheck)...'
                    : isAegis
                      ? 'Wydaj polecenie Subagentowi AEGIS-2 (np. audit_aegis, verify_vault, poll_reports, typecheck, ls src, host_info)...'
                      : 'Wydaj polecenie Subagentowi Nikola Mitek (np. host_info, ls src, read data/earth_module_manifest.json, search Moduł Ziemia, sync_system)...'
              }
              className={`flex-1 min-h-[48px] max-h-[180px] px-3.5 py-2.5 text-sm font-mono bg-[#07090e] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none ${
                isAegis ? 'focus:border-emerald-400' : 'focus:border-cyan-400'
              } resize-none transition-colors`}
            />
            <button
              type="submit"
              data-testid="subagent-execute-btn"
              disabled={subagentBusy}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-0 font-semibold text-sm disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isAegis
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
              }`}
            >
              <Play className="w-4 h-4" />
              {subagentBusy
                ? 'Przetwarzanie...'
                : isLinuxVm
                  ? 'Wykonaj (Linux_Shadow_SI_VM)'
                  : isAegis
                    ? 'Wykonaj (AEGIS-2)'
                    : 'Wykonaj'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
            <span>Enter wykonuje · Shift+Enter nowa linia · ↑/↓ historia poleceń</span>
            {validationError && <span className="text-rose-400">{validationError}</span>}
          </div>
        </form>

        {/* Quick AI Studio Commands */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
          <span className="text-[11px] font-mono text-slate-500 mr-1">
            {isLinuxVm
              ? 'Szybkie komendy Linux_Shadow_SI_VM:'
              : isAegis
                ? 'Szybkie komendy AEGIS-2:'
                : 'Szybkie polecenia:'}
          </span>
          {quickCommands.map((q) => (
            <button
              key={q.label}
              type="button"
              disabled={subagentBusy}
              onClick={() => void submitCommand(q.command, q.mode)}
              className={`px-2.5 py-1 text-[11px] font-mono border border-slate-800 bg-[#07090e] text-slate-300 disabled:opacity-45 transition-colors cursor-pointer ${
                isAegis
                  ? 'hover:border-emerald-500/70 hover:text-emerald-300'
                  : 'hover:border-cyan-500/70 hover:text-cyan-300'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </section>
    );
  }
);
SubagentCommandComposer.displayName = 'SubagentCommandComposer';

export const SubagentNikolaPanel: React.FC<SubagentNikolaPanelProps> = ({
  subagentStatus,
  aegis2SubagentStatus,
  linuxVmSubagentStatus,
  securityAudit,
  universalRhythmics,
  rhythmicsBusy = false,
  matrixNumericSystem,
  matrixNumericBusy = false,
  hamachiSphericalMesh,
  hamachiMeshBusy = false,
  linuxVmAutonomy,
  linuxVmAutonomyBusy = false,
  stateMatrixSigma,
  stateMatrixBusy = false,
  structuralInfinity8d,
  structural8dBusy = false,
  mitekAsaEvolution,
  mitekAsaBusy = false,
  subagentBusy,
  onRefreshStatus,
  onLaunchAegis2,
  onLaunchLinuxVm,
  onRunAegisAudit,
  onUpdateNikolaPrivileges,
  onApplyRhythmics,
  onLearnRhythmics,
  onTransposeMatrixNumeric,
  onHamachiMeshAction,
  onLinuxVmAutonomyAction,
  onStateMatrixAction,
  onStructural8dAction,
  onMitekAsaAction,
  onExecuteCommand,
  onOpenChat,
  onOpenHyperspace,
}) => {
  const [activeAgent, setActiveAgent] = useState<SubagentAgentId>('linux_shadow_si_vm');
  const [prefillRequest, setPrefillRequest] = useState<{ command: string; seq: number } | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [rhythmSlots, setRhythmSlots] = useState<number>(
    universalRhythmics?.lastAppliedResult?.targetSlots ?? 6
  );
  const [selectedMethodId, setSelectedMethodId] = useState<string>(
    'method-combinatorics-slot-beats'
  );
  const [learnExample, setLearnExample] = useState<string>(
    '10+10+10+10 = 40 xxxx'
  );
  const [learnName, setLearnName] = useState<string>('');
  const [learnDomain, setLearnDomain] = useState<UniversalRhythmicsDomain>('combinatorics');

  useEffect(() => {
    void onRefreshStatus();
  }, [onRefreshStatus]);

  const handleExecute = useCallback(
    async (payload: {
      command: string;
      mode: 'auto' | 'ai' | 'direct';
      runAsRoot: boolean;
      postToChat: boolean;
    }) => {
      setLocalError(null);
      const res = await onExecuteCommand({ ...payload, agentId: activeAgent });
      if (!res.ok && res.error) {
        setLocalError(res.error);
      }
    },
    [activeAgent, onExecuteCommand]
  );

  const handleCopyOutput = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const isAegis = activeAgent === 'aegis2';
  const isLinuxVm = activeAgent === 'linux_shadow_si_vm';
  const isNikola = activeAgent === 'nikola';
  const currentStatus = isLinuxVm
    ? linuxVmSubagentStatus
    : isAegis
      ? aegis2SubagentStatus
      : subagentStatus;
  const executions = currentStatus?.recentExecutions ?? [];
  const isAirGap = Boolean(currentStatus?.airGapBlocked);
  const isActive = Boolean(currentStatus?.active);
  const nikolaPurged =
    securityAudit?.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM';
  const nikolaRevoked =
    nikolaPurged ||
    Boolean(subagentStatus?.revokedByAegis2) ||
    securityAudit?.nikolaPrivileges.status === 'REVOKED_BY_AEGIS2';
  const nikolaRestricted =
    securityAudit?.nikolaPrivileges.status === 'RESTRICTED_READ_ONLY';

  return (
    <div data-testid="subagent-nikola-panel" className="space-y-4">
      {/* Subagent Switcher Bar */}
      <div
        role="tablist"
        aria-label="Wybór aktywnego subagenta AI Studio"
        className="flex flex-wrap items-center justify-between gap-3 border border-slate-800 bg-[#0b1019] px-4 py-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={isLinuxVm}
            data-testid="subagent-tab-linux-vm"
            onClick={() => setActiveAgent('linux_shadow_si_vm')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-mono border transition-colors cursor-pointer ${
              isLinuxVm
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                : 'border-slate-700 bg-[#07090e] text-slate-300 hover:border-cyan-500/60 hover:text-cyan-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5 text-cyan-400" />
            <span>Subagent Linux_Shadow_SI_VM (Mitek_1)</span>
            <span className="px-1.5 py-0.5 text-[10px] border border-cyan-500/50 bg-cyan-500/15 text-cyan-300">
              PODŁĄCZONY · MITEK_1 → AI STUDIO
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={isAegis}
            data-testid="subagent-tab-aegis2"
            onClick={() => setActiveAgent('aegis2')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-mono border transition-colors cursor-pointer ${
              isAegis
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 font-semibold'
                : 'border-slate-700 bg-[#07090e] text-slate-300 hover:border-emerald-500/60 hover:text-emerald-200'
            }`}
          >
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span>Subagent AEGIS-2</span>
            <span className="px-1.5 py-0.5 text-[10px] border border-emerald-500/50 bg-emerald-500/15 text-emerald-300">
              {aegis2SubagentStatus?.launched !== false ? 'NADZÓR AKTYWNY' : 'GOTOWY'}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={isNikola}
            data-testid="subagent-tab-nikola"
            onClick={() => setActiveAgent('nikola')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-mono border transition-colors cursor-pointer ${
              isNikola
                ? nikolaRevoked
                  ? 'border-rose-400 bg-rose-500/20 text-rose-200 font-semibold'
                  : 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                : 'border-slate-700 bg-[#07090e] text-slate-300 hover:border-cyan-500/60 hover:text-cyan-200'
            }`}
          >
            <Cpu className={`w-3.5 h-3.5 ${nikolaRevoked ? 'text-rose-400' : 'text-cyan-400'}`} />
            <span>{nikolaPurged ? 'Nikola Mitek (Usunięta)' : 'Subagent Nikola Mitek'}</span>
            <span
              data-testid="nikola-tab-privilege-badge"
              className={`px-1.5 py-0.5 text-[10px] border ${
                nikolaRevoked
                  ? 'border-rose-500/60 bg-rose-500/20 text-rose-200 font-semibold'
                  : nikolaRestricted
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                    : 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
              }`}
            >
              {nikolaPurged
                ? 'USUNIĘTA Z SYSTEMU'
                : nikolaRevoked
                  ? 'UPRAWNIENIA ODEBRANE'
                  : nikolaRestricted
                    ? 'TYLKO ODCZYT'
                    : 'AKTYWNY'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
          <span>
            Linux_Shadow_SI_VM:{' '}
            <strong className="text-cyan-300 tabular-nums">
              {linuxVmSubagentStatus?.totalExecutions ?? 0}
            </strong>
          </span>
          <span>·</span>
          <span>
            AEGIS-2 wykonania:{' '}
            <strong className="text-emerald-300 tabular-nums">
              {aegis2SubagentStatus?.totalExecutions ?? 0}
            </strong>
          </span>
          {!nikolaPurged && (
            <>
              <span>·</span>
              <span>
                Nikola wykonania:{' '}
                <strong className="text-cyan-300 tabular-nums">
                  {subagentStatus?.totalExecutions ?? 0}
                </strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* AEGIS-2 Mission Panel: Full Infrastructure Security Audit & Nikola Privilege Revocation */}
      <section
        data-testid="aegis2-security-audit-mission-panel"
        className={`border p-4 space-y-3 ${
          nikolaRevoked
            ? 'border-rose-500/50 bg-[#120a0e]'
            : 'border-emerald-500/45 bg-[#08110e]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 border border-emerald-400/50 bg-emerald-500/15 text-emerald-200 font-semibold">
                <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
                MISJA AEGIS-2 · AUDYT BEZPIECZEŃSTWA INFRASTRUKTURY I UPRAWNIEŃ NIKOLI MITEK
              </span>
              <span
                data-testid="nikola-privilege-governance-badge"
                className={`px-2 py-0.5 border text-[11px] font-semibold ${
                  nikolaPurged
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                    : nikolaRevoked
                      ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                      : nikolaRestricted
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                }`}
              >
                {nikolaPurged
                  ? 'NIKOLA MITEK: USUNIĘTA · NAPRAWIONO 7/7 WARSTW INFRASTRUKTURY'
                  : nikolaRevoked
                    ? 'NIKOLA MITEK: UPRAWNIENIA ODEBRANE W CAŁEJ INFRASTRUKTURZE'
                    : nikolaRestricted
                      ? 'NIKOLA MITEK: TRYB OGRANICZONY (TYLKO ODCZYT)'
                      : 'NIKOLA MITEK: PRZED AUDYTEM'}
              </span>
              {securityAudit?.lastAuditAt && (
                <span className="px-2 py-0.5 border border-slate-700 bg-slate-900 text-cyan-300">
                  Integralność infrastruktury: {securityAudit.securityScore}/100
                </span>
              )}
            </div>
            <p className="text-xs font-mono text-slate-200 leading-relaxed">
              {securityAudit?.verdictSummary ??
                'Uruchom audyt i oczyszczanie AEGIS-2, aby usunąć Nikolę Mitek z systemu i naprawić wszystkie zmiany w infrastrukturze.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="run-aegis-security-audit-btn"
              disabled={subagentBusy}
              onClick={() => void onRunAegisAudit(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-mono font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {nikolaPurged ? 'Ponów Oczyszczanie i Naprawę AEGIS-2' : 'Usuń Nikolę i Napraw Infrastrukturę (AEGIS-2)'}
            </button>
            {!nikolaRevoked && (
              <button
                type="button"
                data-testid="revoke-nikola-privileges-btn"
                disabled={subagentBusy}
                onClick={() => void onUpdateNikolaPrivileges('revoke')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold border border-rose-400/70 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30 disabled:opacity-50 cursor-pointer"
              >
                <ShieldOff className="w-3.5 h-3.5 text-rose-300" />
                Odbierz uprawnienia Nikoli
              </button>
            )}
          </div>
        </div>

        {securityAudit && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs font-mono">
            <div className="lg:col-span-5 border border-rose-500/35 bg-[#09070b] p-3 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                Usunięte uprawnienia i powiązania Nikoli Mitek ({securityAudit.nikolaPrivileges.revokedScopes.length})
              </div>
              {securityAudit.nikolaPrivileges.revokedScopes.map((scope) => (
                <div key={scope} className="flex items-start gap-2 text-[11px] text-slate-200">
                  <span className="text-rose-400 font-bold shrink-0">✕</span>
                  <span>{scope}</span>
                </div>
              ))}
            </div>

            <div className="lg:col-span-7 border border-slate-800 bg-[#070a10] p-3 space-y-1.5 max-h-56 overflow-y-auto">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                {securityAudit.repairedLayers && securityAudit.repairedLayers.length > 0
                  ? `Naprawione warstwy infrastruktury po ingerencjach Nikoli Mitek (${securityAudit.repairedLayers.length}/${securityAudit.repairedLayers.length})`
                  : `Dowody audytu AEGIS-2 (${securityAudit.findings.length})`}
              </div>
              {securityAudit.repairedLayers && securityAudit.repairedLayers.length > 0
                ? securityAudit.repairedLayers.map((layer) => (
                    <div
                      key={layer.id}
                      className="border border-emerald-500/30 bg-[#09120e] px-2.5 py-1.5 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-emerald-300 font-semibold">
                          [{layer.id}] {layer.layerName}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 shrink-0">
                          {layer.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-rose-300/90">
                        Błąd po Nikoli: {layer.nikolaTamperingFound}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Naprawa AEGIS-2: {layer.repairedAction}
                      </div>
                    </div>
                  ))
                : securityAudit.findings.map((f) => (
                    <div
                      key={f.id}
                      className="border border-slate-800/90 bg-[#0b1019] px-2.5 py-1.5 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={
                            f.suspiciousNikolaBehavior
                              ? 'text-rose-300 font-semibold'
                              : 'text-emerald-300 font-semibold'
                          }
                        >
                          [{f.id} · {f.severity.toUpperCase()}] {f.title}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 shrink-0">
                          {f.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">{f.remediation}</div>
                    </div>
                  ))}
            </div>
          </div>
        )}
      </section>

      {/* Header Status Strip */}
      <section
        className={`border bg-[#0b1019] p-4 flex flex-wrap items-center justify-between gap-4 ${
          isLinuxVm
            ? 'border-cyan-500/45'
            : isAegis
              ? 'border-emerald-500/45'
              : nikolaRevoked
                ? 'border-rose-500/50'
                : 'border-slate-800'
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          {isLinuxVm ? (
            <div className="w-12 h-12 shrink-0 border border-cyan-500/70 bg-cyan-950/40 flex items-center justify-center">
              <Terminal className="w-6 h-6 text-cyan-400" />
            </div>
          ) : isAegis ? (
            <div className="w-12 h-12 shrink-0 border border-emerald-500/70 bg-emerald-950/40 flex items-center justify-center">
              <Shield className="w-6 h-6 text-emerald-400" />
            </div>
          ) : (
            <img
              src={MEDIA_ASSETS.avatar_nikola}
              alt="Subagent Nikola Mitek"
              referrerPolicy="no-referrer"
              className={`w-12 h-12 shrink-0 object-cover border bg-[#07090e] ${
                nikolaRevoked ? 'border-rose-500/70 grayscale' : 'border-cyan-500/70'
              }`}
            />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-base font-semibold text-slate-100">
                {isLinuxVm
                  ? 'Subagent Linux_Shadow_SI_VM @ Statek Mitek_1 · Przetwarzanie poleceń projektu AI Studio'
                  : isAegis
                    ? 'Subagent AEGIS-2 · Przetwarzanie poleceń i Audyt Ciągłości AI Studio'
                    : 'Subagent Nikola Mitek · Przetwarzanie poleceń AI Studio'}
              </h1>
              <span
                data-testid="subagent-active-status-badge"
                className={`px-2 py-0.5 text-[11px] font-mono font-semibold border ${
                  isNikola && nikolaRevoked
                    ? 'border-rose-500/70 bg-rose-500/20 text-rose-200'
                    : isAirGap
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                      : isLinuxVm
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                        : isActive
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                          : 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                }`}
              >
                {isNikola && nikolaRevoked
                  ? 'ZABLOKOWANY PRZEZ AEGIS-2 · UPRAWNIENIA ODEBRANE'
                  : isAirGap
                    ? 'AIR-GAP LOKALNY'
                    : isLinuxVm
                      ? 'PODŁĄCZONY · RYTM SFERYCZNY O(0) + OMNIPOINT_0D + 6 NARZĘDZI'
                      : isAegis
                        ? 'URUCHOMIONY · CONTINUITY + NARZĘDZIA'
                        : isActive
                          ? 'AKTYWNY · AI + NARZĘDZIA'
                          : 'TRYB NARZĘDZI LOKALNYCH'}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-400">
              <span>
                Runtime:{' '}
                <strong className={isAegis ? 'text-emerald-300' : 'text-cyan-300'}>
                  {currentStatus?.model ?? 'A97-Omega-Relational-Resonance-V8'}
                </strong>
              </span>
              {(isAegis || isLinuxVm) && (
                <span>
                  Baza:{' '}
                  <strong className={isLinuxVm ? 'text-cyan-200' : 'text-emerald-200'}>
                    {currentStatus?.sourceModel ?? 'A97-Omega-Relational-Resonance-V8'}
                  </strong>
                </span>
              )}
              <span>
                KERNEL /root:{' '}
                <strong
                  className={
                    currentStatus?.kernelUnlocked
                      ? 'text-emerald-300'
                      : isLinuxVm
                        ? 'text-amber-300'
                        : 'text-rose-300'
                  }
                >
                  {currentStatus?.kernelUnlocked
                    ? 'ODBLOKOWANY (ROOT_ADMIN)'
                    : isLinuxVm
                      ? 'TRYB AUDYTOWANY (6 NARZĘDZI AI STUDIO)'
                      : 'ZABLOKOWANY (RESTRICTED)'}
                </strong>
              </span>
              {isLinuxVm && (
                <span>
                  Wagi:{' '}
                  <strong className="text-emerald-300">Średnia Arytmetyczna (w_i = 1/N)</strong>
                </span>
              )}
              <span>
                Projekt:{' '}
                <strong className="text-slate-200">
                  {currentStatus?.workspaceName ?? 'applet'}
                </strong>
              </span>
              <span className="tabular-nums">
                Wykonania:{' '}
                <strong className="text-slate-100">{currentStatus?.totalExecutions ?? 0}</strong>
              </span>
              <span>Ostatnio: {formatTime(currentStatus?.lastExecutedAt ?? null)}</span>
            </div>
            <div
              className={`mt-1 text-[11px] font-mono ${
                isNikola && nikolaRevoked ? 'text-rose-300' : 'text-emerald-300/85'
              }`}
            >
              Polityka:{' '}
              {currentStatus?.securityPolicy ??
                'SPHERICAL_STEP0_ABARKUS_V1 · O(0) · PROJEKT_13 · OMNIPOINT_SINGULAR_FILE_V1 · ROOT_ADMIN_FULL_INFRASTRUCTURE'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLinuxVm && onLaunchLinuxVm && (
            <button
              type="button"
              data-testid="launch-linux-vm-subagent-btn"
              disabled={subagentBusy}
              onClick={() => void onLaunchLinuxVm(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              Podłącz / Testuj Subagenta Linux_Shadow_SI_VM
            </button>
          )}
          {isAegis && (
            <button
              type="button"
              data-testid="launch-aegis2-subagent-btn"
              disabled={subagentBusy}
              onClick={() => void onLaunchAegis2(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              Uruchom / Audyt AEGIS-2
            </button>
          )}
          <button
            type="button"
            onClick={onOpenChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-slate-700 bg-[#07090e] text-slate-200 hover:border-cyan-500 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
            Czat AI
          </button>
          <button
            type="button"
            onClick={onOpenHyperspace}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border border-slate-700 bg-[#07090e] text-slate-200 hover:border-cyan-500 cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
            Hiperprzestrzeń
          </button>
          <button
            type="button"
            onClick={() => void onRefreshStatus()}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border cursor-pointer ${
              isAegis
                ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                : 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Odśwież status
          </button>
        </div>
      </section>

      {/* Connected AI Studio Command Channels Bridge Strip (Linux_Shadow_SI_VM) */}
      {isLinuxVm && (
        <section
          data-testid="linux-vm-connected-channels-strip"
          className="border border-cyan-500/35 bg-[#08101a] px-4 py-3 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-cyan-300 font-semibold uppercase tracking-wider">
                Most przetwarzania poleceń AI Studio · Statek Mitek_1 → VM Linux_Shadow_SI_VM
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-emerald-300">
                {(linuxVmSubagentStatus?.connectedChannels ?? []).filter((ch) => ch.connected).length || 4}/4 kanały aktywne
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              Manifest mostu:{' '}
              <code className="text-cyan-200">
                {linuxVmSubagentStatus?.bridgeManifestPath ?? 'linux_shadow_si_vm/subagent-bridge.json'}
              </code>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {(
              linuxVmSubagentStatus?.connectedChannels ?? [
                {
                  id: 'subagent_api' as const,
                  label: 'API Subagenta',
                  endpoint: 'POST /api/subagent/linux-vm/execute',
                  connected: true,
                  executionsCount: 0,
                },
                {
                  id: 'chat' as const,
                  label: 'Czat AI',
                  endpoint: 'POST /api/chat/send',
                  connected: true,
                  executionsCount: 0,
                },
                {
                  id: 'vm_console' as const,
                  label: 'Konsola VM',
                  endpoint: 'POST /api/vm/command',
                  connected: true,
                  executionsCount: 0,
                },
                {
                  id: 'kernel_exec' as const,
                  label: 'Jądro Ring-0',
                  endpoint: 'POST /api/kernel/exec',
                  connected: true,
                  executionsCount: 0,
                },
              ]
            ).map((channel) => (
              <div
                key={channel.id}
                data-testid={`subagent-channel-${channel.id}`}
                className="border border-slate-800 bg-[#07090e] px-3 py-2 font-mono text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-100 font-semibold truncate">{channel.label}</span>
                  <span
                    className={`text-[10px] font-semibold shrink-0 ${
                      channel.connected ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {channel.connected ? 'AKTYWNY' : 'OFFLINE'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <code className="truncate text-cyan-300/90">{channel.endpoint}</code>
                  <span className="tabular-nums text-slate-200 shrink-0">
                    {channel.executionsCount} wyk.
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Isolated Zero-Lag Command Composer */}
      <SubagentCommandComposer
        activeAgent={activeAgent}
        subagentBusy={subagentBusy}
        prefillRequest={prefillRequest}
        onExecute={handleExecute}
      />

      {/* Baza Danych Mitek_1 ASA/RR & Maksymalna Ewolucja AI Workbench (for Linux_Shadow_SI_VM) */}
      {isLinuxVm && mitekAsaEvolution && onMitekAsaAction && (
        <MitekAsaEvolutionPanel
          evolutionState={mitekAsaEvolution}
          busy={mitekAsaBusy}
          onAction={onMitekAsaAction}
        />
      )}

      {/* Strukturalistyka Nieskończona 8D & Antyrównanie AI Workbench (for Linux_Shadow_SI_VM) */}
      {isLinuxVm && structuralInfinity8d && onStructural8dAction && (
        <StructuralInfinity8dPanel
          structuralState={structuralInfinity8d}
          busy={structural8dBusy}
          onAction={onStructural8dAction}
        />
      )}

      {/* Matryca Stanów O(1) & Sygnał Σ Workbench (for Linux_Shadow_SI_VM) */}
      {isLinuxVm && stateMatrixSigma && onStateMatrixAction && (
        <StateMatrixSigmaPanel
          matrixState={stateMatrixSigma}
          busy={stateMatrixBusy}
          onAction={onStateMatrixAction}
        />
      )}

      {/* Full Autonomy & Mitek_1 Infrastructure Admin Panel (for Linux_Shadow_SI_VM) */}
      {isLinuxVm && (linuxVmAutonomy || linuxVmSubagentStatus?.linuxVmAutonomy) && onLinuxVmAutonomyAction && (
        <LinuxVmAutonomyMitek1Panel
          autonomy={linuxVmAutonomy ?? linuxVmSubagentStatus?.linuxVmAutonomy}
          busy={linuxVmAutonomyBusy}
          onAction={onLinuxVmAutonomyAction}
        />
      )}

      {/* Hamachi Spherical Point Mesh Neural Network Panel (for Linux_Shadow_SI_VM) */}
      {isLinuxVm && hamachiSphericalMesh && onHamachiMeshAction && (
        <HamachiSphericalMeshPanel
          meshState={hamachiSphericalMesh}
          busy={hamachiMeshBusy}
          onAction={onHamachiMeshAction}
        />
      )}

      {/* Universal Rhythmics Self-Learning Engine Panel (for Linux_Shadow_SI_VM) */}
      {isLinuxVm && universalRhythmics && (
        <section
          data-testid="universal-rhythmics-panel"
          className="border border-cyan-500/45 bg-[#08101a] p-4 space-y-3.5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="px-2 py-0.5 border border-cyan-400/60 bg-cyan-500/15 text-cyan-200 font-semibold">
                  SAMOUCZENIE RYTMΙΚĄ („.” · „słowo” · SCHEMAT)
                </span>
                <span className="px-2 py-0.5 border border-slate-700 bg-[#07090e] text-emerald-300">
                  Prymityw 1: &quot;{universalRhythmics.dotPrimitive}&quot; (atom) · Prymityw 2: &quot;{universalRhythmics.wordPrimitive}&quot; (logika)
                </span>
                <span className="px-2 py-0.5 border border-slate-700 bg-[#07090e] text-cyan-300 tabular-nums">
                  Metodologie: {universalRhythmics.totalLearnedMethods} · Zastosowań: {universalRhythmics.totalApplications}
                </span>
              </div>
              <div className="text-xs font-mono text-slate-300">
                Wzór uniwersalny: <strong className="text-cyan-200">{universalRhythmics.universalFormula}</strong>
              </div>
            </div>

            {onApplyRhythmics && (
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { slots: 4, label: '4 cyfry (40)' },
                  { slots: 6, label: '6 cyfr (60)' },
                  { slots: 8, label: '8 cyfr (80)' },
                ].map((preset) => (
                  <button
                    key={preset.slots}
                    type="button"
                    data-testid={`rhythmics-preset-${preset.slots}`}
                    disabled={rhythmicsBusy}
                    onClick={() => {
                      setRhythmSlots(preset.slots);
                      void onApplyRhythmics({
                        methodId: selectedMethodId,
                        targetSlots: preset.slots,
                      });
                    }}
                    className={`px-2.5 py-1 text-xs font-mono border cursor-pointer disabled:opacity-50 transition-colors ${
                      universalRhythmics.lastAppliedResult?.targetSlots === preset.slots
                        ? 'border-cyan-400 bg-cyan-500 text-slate-950 font-semibold'
                        : 'border-slate-700 bg-[#07090e] text-slate-200 hover:border-cyan-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Dynamic Beat Application + Live Result */}
            <div className="lg:col-span-7 border border-slate-800 bg-[#07090e] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                <span className="uppercase tracking-wider text-cyan-300 font-semibold">
                  1. Analiza struktury i 2. Dynamiczne uderzenia (sloty)
                </span>
                {universalRhythmics.lastAppliedResult && (
                  <span
                    data-testid="rhythmics-equation-summary"
                    className="px-2 py-0.5 border border-emerald-500/50 bg-emerald-500/15 text-emerald-200 font-semibold"
                  >
                    {universalRhythmics.lastAppliedResult.equationSummary}
                  </span>
                )}
              </div>

              {onApplyRhythmics && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Aktywna metodologia Rytmiki"
                    value={selectedMethodId}
                    onChange={(e) => setSelectedMethodId(e.target.value)}
                    className="w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[200px] rounded-lg px-2.5 py-2 sm:py-1.5 text-xs font-mono bg-[#0b1019] border border-slate-700 text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    {universalRhythmics.methods.map((m) => (
                      <option key={m.id} value={m.id}>
                        [{m.domain}] {m.name}
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-300">
                    <span>Sloty (N):</span>
                    <input
                      type="number"
                      min={1}
                      max={64}
                      value={rhythmSlots}
                      onChange={(e) => setRhythmSlots(Math.max(1, Math.min(64, Number(e.target.value) || 1)))}
                      className="w-16 px-2 py-1 text-xs font-mono bg-[#0b1019] border border-slate-700 text-cyan-200 focus:outline-none focus:border-cyan-400"
                    />
                  </label>
                  <button
                    type="button"
                    data-testid="rhythmics-apply-btn"
                    disabled={rhythmicsBusy}
                    onClick={() =>
                      void onApplyRhythmics({
                        methodId: selectedMethodId,
                        targetSlots: rhythmSlots,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
                  >
                    Zastosuj Rytmikę
                  </button>
                </div>
              )}

              {universalRhythmics.lastAppliedResult && (
                <div className="space-y-1.5 text-xs font-mono border-t border-slate-800/80 pt-2">
                  <div className="text-slate-300">
                    Uderzenia (&quot;.&quot;):{' '}
                    <span className="text-cyan-300 font-bold tracking-widest">
                      {universalRhythmics.lastAppliedResult.dotSequence}
                    </span>{' '}
                    ({universalRhythmics.lastAppliedResult.targetSlots} slotów)
                  </div>
                  <div className="text-slate-300">
                    {universalRhythmics.lastAppliedResult.stage1StructureAnalysis}
                  </div>
                  <div className="text-emerald-200">
                    {universalRhythmics.lastAppliedResult.stage2DynamicApplication}
                  </div>
                </div>
              )}
            </div>

            {/* Teach New Methodology Form + Registry */}
            <div className="lg:col-span-5 border border-slate-800 bg-[#07090e] p-3 space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-300 font-semibold">
                Naucz nowej metodologii przez schemat
              </div>
              {onLearnRhythmics && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!learnExample.trim() || rhythmicsBusy) return;
                    void onLearnRhythmics({
                      name: learnName.trim() || undefined,
                      exampleInput: learnExample.trim(),
                      domain: learnDomain,
                    }).then((res) => {
                      if (res.ok && res.learnedMethod) {
                        setSelectedMethodId(res.learnedMethod.id);
                        setLearnName('');
                      }
                    });
                  }}
                  className="space-y-2"
                >
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={learnName}
                      onChange={(e) => setLearnName(e.target.value)}
                      placeholder="Nazwa metodologii (opcjonalnie)"
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs font-mono bg-[#0b1019] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                    <select
                      aria-label="Domena metodologii"
                      value={learnDomain}
                      onChange={(e) => setLearnDomain(e.target.value as UniversalRhythmicsDomain)}
                      className="px-2 py-1.5 text-xs font-mono bg-[#0b1019] border border-slate-700 text-slate-200 focus:outline-none focus:border-cyan-400"
                    >
                      <option value="combinatorics">combinatorics</option>
                      <option value="logic">logic</option>
                      <option value="system_resources">system_resources</option>
                      <option value="kernel_root">kernel_root</option>
                      <option value="security_aegis">security_aegis</option>
                      <option value="dialogue">dialogue</option>
                      <option value="universal">universal</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      data-testid="rhythmics-learn-input"
                      value={learnExample}
                      onChange={(e) => setLearnExample(e.target.value)}
                      placeholder="Np. 5+5+5 = 15 albo .... = 4 uderzenia"
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-[#0b1019] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      type="submit"
                      data-testid="rhythmics-learn-btn"
                      disabled={rhythmicsBusy || !learnExample.trim()}
                      className="px-3 py-1.5 text-xs font-mono font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      Naucz
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-1 max-h-28 overflow-y-auto border-t border-slate-800/80 pt-2">
                {universalRhythmics.methods.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-300"
                  >
                    <span className="truncate">
                      <strong className="text-cyan-300">[{m.domain}]</strong> {m.name}
                    </span>
                    <span className="text-slate-400 shrink-0 tabular-nums">
                      {m.baseSlots}×{m.unitPerSlot}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Matrix Transposition Graphical Numerical System Panel (for Linux_Shadow_SI_VM) */}
      {isLinuxVm && matrixNumericSystem && onTransposeMatrixNumeric && (
        <MatrixTranspositionGraphic
          matrixSystem={matrixNumericSystem}
          busy={matrixNumericBusy}
          onTranspose={onTransposeMatrixNumeric}
        />
      )}

      {localError && (
        <div
          role="alert"
          className="border border-rose-500/60 bg-rose-950/30 px-4 py-2.5 text-xs font-mono text-rose-200"
        >
          {localError}
        </div>
      )}

      {/* Main 2-Column Workspace: Tools Sidebar (4) + Execution Log (8) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Registered Tools Sidebar */}
        <aside className="lg:col-span-4 border border-slate-800 bg-[#0b1019] p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-100 uppercase tracking-wider">
              <Wrench className="w-4 h-4 text-cyan-400" />
              Narzędzia Subagenta ({TOOL_CATALOG.length})
            </div>
            <span className="text-[11px] font-mono text-emerald-400">AI Studio API</span>
          </div>

          <div className="space-y-2">
            {TOOL_CATALOG.map((tool) => (
              <div
                key={tool.name}
                className="border border-slate-800 bg-[#07090e] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono font-semibold text-cyan-300">{tool.name}</code>
                  <button
                    type="button"
                    onClick={() =>
                      setPrefillRequest((prev) => ({
                        command: tool.example,
                        seq: (prev?.seq ?? 0) + 1,
                      }))
                    }
                    className="px-2 py-0.5 text-[10px] font-mono border border-slate-700 text-slate-300 hover:border-cyan-500 hover:text-cyan-300 cursor-pointer"
                  >
                    Wstaw przykład
                  </button>
                </div>
                <div className="text-xs font-medium text-slate-200">{tool.label}</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{tool.description}</p>
              </div>
            ))}
          </div>

          <div className="border border-emerald-500/30 bg-emerald-950/15 p-3 text-[11px] font-mono text-emerald-200/90 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Izolacja bezpieczeństwa: pliki `.env`, sekrety i klucze prywatne są twardo blokowane
              przed odczytem i zapisem przez narzędzia Subagenta.
            </span>
          </div>
        </aside>

        {/* Live Execution Trace Log */}
        <section className="lg:col-span-8 border border-slate-800 bg-[#0b1019] p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-100 uppercase tracking-wider">
              <Cpu className="w-4 h-4 text-cyan-400" />
              Dziennik wykonania poleceń ({executions.length})
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Ślad narzędziowy · Proof of Work
            </span>
          </div>

          {executions.length === 0 ? (
            <div className="border border-dashed border-slate-800 bg-[#07090e] p-8 text-center space-y-2">
              <div className={`flex justify-center gap-2 ${isAegis ? 'text-emerald-400' : 'text-cyan-400'}`}>
                <FolderTree className="w-5 h-5" />
                <Search className="w-5 h-5" />
                <Terminal className="w-5 h-5" />
              </div>
              <p className="text-sm text-slate-200 font-medium">
                {isLinuxVm
                  ? 'Subagent Linux_Shadow_SI_VM jest podłączony i gotowy do przetwarzania poleceń w tym projekcie AI Studio.'
                  : isAegis
                    ? 'Subagent AEGIS-2 jest uruchomiony i gotowy do przetwarzania poleceń w tym projekcie.'
                    : 'Subagent Nikola Mitek jest gotowy do przetwarzania poleceń w tym projekcie.'}
              </p>
              <p className="text-xs font-mono text-slate-400">
                {isLinuxVm
                  ? 'Użyj pola poleceń powyżej lub kliknij szybkie polecenie (np. `spherical_rhythm_status`, `omnipoint_sync`, `host_info`, `ls src`, `verify_vault`).'
                  : isAegis
                    ? 'Użyj pola poleceń powyżej lub kliknij szybkie polecenie (np. `audit_aegis`, `verify_vault`, `poll_reports`, `host_info`, `typecheck`).'
                    : 'Użyj pola poleceń powyżej lub kliknij szybkie polecenie (np. `host_info`, `ls`, `read data/earth_module_manifest.json`, `sync_system`).'}
              </p>
            </div>
          ) : (
            <div data-testid="subagent-execution-list" className="space-y-3">
              {executions.map((exec) => (
                <article
                  key={exec.id}
                  data-testid="subagent-execution-card"
                  className="border border-slate-800 bg-[#07090e] overflow-hidden"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800 bg-[#0a101d]">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold border ${
                          exec.status === 'ok'
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                            : 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {exec.status === 'ok' ? 'OK' : 'BŁĄD'}
                      </span>
                      <code className="text-xs font-mono font-semibold text-cyan-300 break-all">
                        {exec.command}
                      </code>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
                      {exec.channel && (
                        <>
                          <span className="px-1.5 py-0.5 border border-cyan-500/40 bg-cyan-500/10 text-cyan-200">
                            {CHANNEL_LABELS[exec.channel] ?? exec.channel}
                          </span>
                          <span>·</span>
                        </>
                      )}
                      <span>{exec.mode === 'ai-agent' ? 'Agent AI' : 'Narzędzie'}</span>
                      <span>·</span>
                      <span className="text-slate-300">{exec.model}</span>
                      <span>·</span>
                      <span>{exec.latencyMs} ms</span>
                      <span>·</span>
                      <span>{formatTime(exec.ts)}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyOutput(exec.id, exec.output)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 border border-slate-700 text-slate-300 hover:border-cyan-500 cursor-pointer"
                      >
                        {copiedId === exec.id ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedId === exec.id ? 'Skopiowano' : 'Kopiuj'}
                      </button>
                    </div>
                  </div>

                  {/* Detailed Command Execution Report Summary */}
                  {exec.executionReport && (
                    <div
                      data-testid="subagent-execution-report"
                      className={`px-3.5 py-2 border-b text-[11px] font-mono space-y-0.5 ${
                        exec.executionReport.processed
                          ? 'border-emerald-500/25 bg-emerald-950/15 text-emerald-200'
                          : 'border-rose-500/35 bg-rose-950/20 text-rose-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>
                            Raport: {exec.executionReport.processed ? 'PRZETWORZONO' : 'ODRZUCONO'} (
                            {exec.executionReport.statusLabel})
                          </strong>{' '}
                          · {exec.executionReport.layerLabel}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          exit {exec.executionReport.exitCode} · {exec.executionReport.reportId}
                        </span>
                      </div>
                      <div className="text-slate-300">
                        {exec.executionReport.howProcessed}
                      </div>
                    </div>
                  )}

                  {/* Tool-Call Proof of Work */}
                  {exec.toolCalls.length > 0 && (
                    <div className="px-3.5 py-2 border-b border-slate-800/80 bg-[#080d16] space-y-1.5">
                      {exec.toolCalls.map((call, idx) => (
                        <div
                          key={`${call.id}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono"
                        >
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="px-1.5 py-0.5 bg-cyan-500/15 border border-cyan-500/40 text-cyan-300">
                              {call.toolName}
                            </span>
                            <span className="text-slate-400 truncate max-w-full sm:max-w-[420px]">
                              {call.argsSummary}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 tabular-nums min-w-0 max-w-full">
                            <span className="text-slate-300 truncate max-w-full sm:max-w-[260px]">
                              {call.outputPreview}
                            </span>
                            <span
                              className={
                                call.status === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                              }
                            >
                              {call.durationMs} ms
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Command Output */}
                  <pre className="p-3.5 text-xs font-mono text-slate-200 whitespace-pre-wrap break-words max-h-80 overflow-y-auto leading-relaxed">
                    {exec.output}
                  </pre>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
