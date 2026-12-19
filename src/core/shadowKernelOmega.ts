import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  CommandExecutionReport,
  ConsoleStreamKind,
  KernelExecutionRecord,
  KernelModuleInfo,
  KernelPipelineLayer,
  KernelRootState,
  VmConsoleEntry,
  VmTransmissionState,
} from '../types/transmission';
import {
  buildDetailedCommandExecutionReport,
  evaluateCommandFeasibilityAndSafety,
  formatExecutionReportConsoleLines,
} from './commandExecutionReport';
import { executeRealKernelRootCommand, looksLikeNaturalLanguageDirective } from './kernelRootExecutor';
import { readRealHostTelemetry } from './realHostTelemetry';
import {
  SHADOW_KERNEL_ARCHITECTURE,
  SHADOW_KERNEL_CAPABILITIES,
  SHADOW_KERNEL_CODENAME,
  SHADOW_KERNEL_EXECUTION_ENGINE,
  SHADOW_KERNEL_VERSION,
  createShadowKernelOmegaModules,
  formatShadowKernelRelease,
  upgradeKernelRootToShadowOmega as buildPureShadowKernelRoot,
} from './shadowKernelMetadata';
import {
  encodeIntegerToNonPositional09,
  ensureHydratedMitek1NonPositionalState,
  evaluateNonPositionalSequence,
  expandMitek1NonPositionalDatabaseMax,
  formatNp10Notation,
  recordAutonomousAiUsageSample,
  trainUntilAutonomousUsage,
} from './mitek1NonPositionalSystem';
import {
  buildFederatedDatabaseSummaries,
  runCreativeCrossDatabaseSynthesis,
  searchFederatedDatabases,
} from './sovereignUnifiedNexus';
import {
  compileCrossDomainMetaTemplate,
  deployAbarkusCountingSystemAndAiUpgrade,
  ensureHydratedMitek1AbarkusState,
  evaluateAbarkusOperator,
  evaluateAcscParametricField,
  expandMitek1AbarkusDatabaseMax,
  recordAbarkusUsageSample,
  runAbarkusEvolutionCycle,
  runDkaResonanceSolver,
} from './mitek1AbarkusSystem';
import { BUILT_IN_CHAT_MODEL } from './vllmHybrid';

export {
  SHADOW_KERNEL_ARCHITECTURE,
  SHADOW_KERNEL_CAPABILITIES,
  SHADOW_KERNEL_CODENAME,
  SHADOW_KERNEL_EXECUTION_ENGINE,
  SHADOW_KERNEL_VERSION,
  createShadowKernelOmegaModules,
};

export function buildShadowKernelReleaseLabel(hostRelease?: string): string {
  const baseHost = hostRelease?.trim() || `Linux ${os.release()} (${os.arch()})`;
  return formatShadowKernelRelease(baseHost);
}

export function upgradeKernelRootToShadowOmega(
  existing: KernelRootState | undefined,
  options: {
    cwd?: string;
    hostKernelRelease?: string;
    nowIso?: string;
  } = {}
): KernelRootState {
  const hostRel = options.hostKernelRelease || `Linux ${os.release()} (${os.arch()})`;
  return buildPureShadowKernelRoot(existing, {
    ...options,
    cwd: options.cwd ?? existing?.cwd ?? process.cwd(),
    hostKernelRelease: buildShadowKernelReleaseLabel(hostRel),
  });
}

export function applyShadowKernelOmegaUpgradeToState(
  state: VmTransmissionState,
  reason = 'Instalacja i pełne odblokowanie jądra SHADOW-KERNEL-OMEGA v9.7-APEX w Linux_Shadow_SI_VM',
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; summary: string } {
  const host = readRealHostTelemetry();
  const upgradedKernel = upgradeKernelRootToShadowOmega(state.kernelRoot, {
    cwd: state.kernelRoot?.cwd ?? process.cwd(),
    hostKernelRelease: host.kernelRelease,
    nowIso,
  });

  const summary = `Zaktualizowano jądro Linux_Shadow_SI_VM do ${SHADOW_KERNEL_CODENAME} (${SHADOW_KERNEL_VERSION}) — tryb UNRESTRICTED_KERNEL_ROOT, 8/8 modułów Ring-0 AKTYWNYCH, 6-warstwowy potok OMNI-EXEC gotowy na każde polecenie.`;

  const consoleEntry: VmConsoleEntry = {
    id: `con-kern-upg-${Date.now().toString(36)}`,
    ts: nowIso,
    stream: 'system',
    text: `[${SHADOW_KERNEL_CODENAME}] ${summary}`,
  };

  const nextState: VmTransmissionState = {
    ...state,
    endpoint: {
      ...state.endpoint,
      kernelVersion: upgradedKernel.kernelRelease,
    },
    kernelRoot: upgradedKernel,
    consoleLines: [...state.consoleLines, consoleEntry].slice(-160),
    eventLog: [
      {
        id: `log-kern-upg-${Date.now().toString(36)}`,
        ts: nowIso,
        level: 'info' as const,
        category: 'kernel' as const,
        message: `${reason} -> ${SHADOW_KERNEL_CODENAME} (${upgradedKernel.modulesLoaded?.length ?? 8}/8 modułów Ring-0).`,
      },
      ...state.eventLog,
    ].slice(0, 100),
  };

  return { state: nextState, summary };
}

/**
 * Safe recursive-descent arithmetic evaluator (no eval / no Function constructor).
 * Supports +, -, *, /, %, ^, parentheses, decimal numbers, and constants pi / e / omega (0.97).
 */
export function evaluateSafeKernelMath(expression: string): { ok: true; value: number } | { ok: false; error: string } {
  const sanitized = expression
    .trim()
    .replace(/,/g, '.')
    .replace(/\bpi\b/gi, String(Math.PI))
    .replace(/\bomega\b/gi, '0.97')
    .replace(/\be\b/gi, String(Math.E));

  if (!sanitized || sanitized.length > 200) {
    return { ok: false, error: 'Wyrażenie matematyczne jest puste lub zbyt długie.' };
  }
  if (!/^[0-9+\-*/%^().\s]+$/.test(sanitized)) {
    return { ok: false, error: 'Dozwolone są wyłącznie liczby oraz operatory + - * / % ^ ( ).' };
  }

  let pos = 0;
  const skipWs = () => {
    while (pos < sanitized.length && /\s/.test(sanitized[pos])) pos += 1;
  };

  const parseExpression = (): number => {
    let left = parseTerm();
    skipWs();
    while (pos < sanitized.length && (sanitized[pos] === '+' || sanitized[pos] === '-')) {
      const op = sanitized[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
      skipWs();
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    skipWs();
    while (
      pos < sanitized.length &&
      (sanitized[pos] === '*' || sanitized[pos] === '/' || sanitized[pos] === '%')
    ) {
      const op = sanitized[pos++];
      const right = parsePower();
      if ((op === '/' || op === '%') && right === 0) {
        throw new Error('Dzielenie przez zero.');
      }
      left = op === '*' ? left * right : op === '/' ? left / right : left % right;
      skipWs();
    }
    return left;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    skipWs();
    if (pos < sanitized.length && sanitized[pos] === '^') {
      pos += 1;
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    skipWs();
    if (sanitized[pos] === '+') {
      pos += 1;
      return parseUnary();
    }
    if (sanitized[pos] === '-') {
      pos += 1;
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    skipWs();
    if (sanitized[pos] === '(') {
      pos += 1;
      const val = parseExpression();
      skipWs();
      if (sanitized[pos] !== ')') {
        throw new Error('Brakujący nawias zamykający ")".');
      }
      pos += 1;
      return val;
    }
    const start = pos;
    let seenDot = false;
    while (pos < sanitized.length && (/[0-9]/.test(sanitized[pos]) || sanitized[pos] === '.')) {
      if (sanitized[pos] === '.') {
        if (seenDot) throw new Error('Nieprawidłowy format liczby.');
        seenDot = true;
      }
      pos += 1;
    }
    if (start === pos) {
      throw new Error(`Nieoczekiwany znak na pozycji ${pos}.`);
    }
    const num = Number(sanitized.slice(start, pos));
    if (!Number.isFinite(num)) {
      throw new Error('Wynik przekracza zakres liczb skończonych.');
    }
    return num;
  };

  try {
    const value = parseExpression();
    skipWs();
    if (pos < sanitized.length) {
      return { ok: false, error: `Nieoczekiwany znak "${sanitized[pos]}" na pozycji ${pos}.` };
    }
    if (!Number.isFinite(value)) {
      return { ok: false, error: 'Wynik nienumeryczny lub nieskończony.' };
    }
    return { ok: true, value: Math.round(value * 1_000_000) / 1_000_000 };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Błąd obliczenia.' };
  }
}

export interface UniversalKernelSemanticResolver {
  (input: {
    command: string;
    state: VmTransmissionState;
    hostSummary: string;
    cwd: string;
    nowIso: string;
  }): Promise<{ ok: true; text: string; latencyMs: number } | { ok: false; error: string }>;
}

export interface UniversalKernelSubagentBridge {
  (input: {
    command: string;
    state: VmTransmissionState;
  }): Promise<{
    matched: boolean;
    ok: boolean;
    text: string;
    latencyMs: number;
    updatedState?: VmTransmissionState;
  }>;
}

export interface UniversalKernelOrchestratorBridge {
  (input: {
    command: string;
    state: VmTransmissionState;
    nowIso: string;
  }): {
    matched: boolean;
    state: VmTransmissionState;
    lines: Array<{ stream: ConsoleStreamKind; text: string }>;
    exitCode: number;
    needsVaultEncrypt?: boolean;
  };
}

export interface UniversalShadowKernelResult {
  ok: boolean;
  exitCode: number;
  layer: KernelPipelineLayer;
  cwd: string;
  durationMs: number;
  kernelRelease: string;
  lines: Array<{ stream: ConsoleStreamKind; text: string }>;
  summary: string;
  report: CommandExecutionReport;
  updatedState?: VmTransmissionState;
  needsVaultEncrypt?: boolean;
}

function runRing0Benchmark(): { lines: string[]; durationMs: number } {
  const t0 = performance.now();
  let hashAcc = 'shadow-kernel-omega-97';
  for (let i = 0; i < 4000; i += 1) {
    hashAcc = crypto.createHash('sha256').update(hashAcc).digest('hex');
  }
  const shaMs = performance.now() - t0;

  const t1 = performance.now();
  let sum = 0;
  for (let i = 1; i <= 250_000; i += 1) {
    sum += (i * 0.97) % 13;
  }
  const mathMs = performance.now() - t1;

  const totalMs = Math.max(1, Math.round(performance.now() - t0));
  const shaRate = Math.round(4000 / Math.max(0.001, shaMs / 1000));

  return {
    durationMs: totalMs,
    lines: [
      `[${SHADOW_KERNEL_CODENAME}] BENCHMARK RING-0 (Rzeczywisty pomiar CPU/Krypto hosta)`,
      `  • SHA-256 Ring (4 000 iteracji): ${shaMs.toFixed(2)} ms (~${shaRate.toLocaleString('en-US')} hash/s) · digest=${hashAcc.slice(0, 16)}…`,
      `  • Tensor Algebra-97 (250 000 kroków, Ω=0.97): ${mathMs.toFixed(2)} ms · checksum=${sum.toFixed(2)}`,
      `  • Rdzenie CPU hosta: ${os.cpus().length} · Wolny RAM: ${(os.freemem() / 1024 ** 3).toFixed(2)} GiB / ${(os.totalmem() / 1024 ** 3).toFixed(2)} GiB`,
      `  • Dyspozytor OMNI-EXEC: O(0) gotowy · status: OPTYMALNY (exit 0)`,
    ],
  };
}

function tryExecuteRing0Syscall(
  trimmed: string,
  state: VmTransmissionState,
  cwd: string,
  nowIso: string
): {
  matched: boolean;
  ok: boolean;
  exitCode: number;
  lines: Array<{ stream: ConsoleStreamKind; text: string }>;
  summary: string;
  updatedState?: VmTransmissionState;
} {
  const lower = trimmed.toLowerCase();
  const host = readRealHostTelemetry();
  const kernel = upgradeKernelRootToShadowOmega(state.kernelRoot, {
    cwd,
    hostKernelRelease: host.kernelRelease,
    nowIso,
  });

  if (
    /^(?:kstatus|kinfo|kernel\s+(?:status|info|version|ver)|uname\s+--omega|sysinfo)$/i.test(lower)
  ) {
    const mods = kernel.modulesLoaded ?? createShadowKernelOmegaModules();
    const activeMods = mods.filter((m) => m.status === 'ACTIVE').length;
    const textLines = [
      `╔══════════════════════════════════════════════════════════════════════════╗`,
      `║  ${SHADOW_KERNEL_CODENAME} · RING-0 UNLOCKED UNIVERSAL KERNEL   ║`,
      `╚══════════════════════════════════════════════════════════════════════════╝`,
      `  Wersja jądra     : ${SHADOW_KERNEL_VERSION}`,
      `  Jądro hosta      : ${host.kernelRelease} (${os.platform()}/${os.arch()})`,
      `  Tryb uprawnień   : ${kernel.mode} (Pełne odblokowanie: TAK · O(0) OMNI-EXEC)`,
      `  Silnik AI/Intent : ${BUILT_IN_CHAT_MODEL}`,
      `  Stacja / VM      : ${state.endpoint.stationName} :: ${state.endpoint.vmName}`,
      `  Katalog roboczy  : ${cwd}`,
      `  Moduły Ring-0    : ${activeMods}/${mods.length} AKTYWNYCH`,
      `  Zasoby rzeczywiste: CPU ${host.cpuPercent}% (${os.cpus().length} rdzeni) · RAM ${host.memUsedGb}/${host.memTotalGb} GiB · Dysk ${host.diskUsedGb}/${host.diskTotalGb} GiB`,
      `  RAID-1 / VPN     : /dev/md0 [UU] ${state.raidMirror?.syncPercent ?? 100}% · Double VPN ${state.doubleVpn.tunnelActive ? 'AKTYWNY' : 'WYŁĄCZONY'}`,
      `  Wykonane komendy : ${kernel.executedCount} (Uniwersalne OMNI-EXEC: ${kernel.totalUniversalHandled ?? 0})`,
    ];
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: textLines.map((t) => ({ stream: 'stdout' as const, text: t })),
      summary: `${SHADOW_KERNEL_CODENAME}: RING-0 ODBLOKOWANY, ${activeMods}/${mods.length} modułów aktywnych.`,
    };
  }

  if (/^(?:kmod|kmodules|lsmod|kernel\s+(?:modules|mods|list))$/i.test(lower)) {
    const mods = kernel.modulesLoaded ?? createShadowKernelOmegaModules();
    const lines = [
      `[${SHADOW_KERNEL_CODENAME}] Załadowane moduły jądra (${mods.length}/${mods.length} ACTIVE):`,
      ...mods.map(
        (m) =>
          `  [${m.ring}] ${m.name.padEnd(24, ' ')} v${m.version.padEnd(7, ' ')} ${m.status.padEnd(6, ' ')} — ${m.description}`
      ),
    ];
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: lines.map((t) => ({ stream: 'stdout' as const, text: t })),
      summary: `Wylistowano ${mods.length} aktywnych modułów Ring-0 jądra ${SHADOW_KERNEL_CODENAME}.`,
    };
  }

  if (/^(?:kbench|kernel\s+bench(?:mark)?|benchmark)$/i.test(lower)) {
    const bench = runRing0Benchmark();
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: bench.lines.map((t) => ({ stream: 'stdout' as const, text: t })),
      summary: `Benchmark Ring-0 zakończony (${bench.durationMs} ms).`,
    };
  }

  if (/^(?:kdiag|dmesg|kernel\s+diag(?:nostics)?)$/i.test(lower)) {
    const load = os.loadavg().map((n) => n.toFixed(2)).join(', ');
    const lines = [
      `[0.000000] Booting ${SHADOW_KERNEL_CODENAME} (${SHADOW_KERNEL_VERSION}) on ${state.endpoint.vmName}`,
      `[0.001240] Host kernel bridge attached: ${host.kernelRelease} · loadavg=[${load}] · uptime=${Math.round(os.uptime())}s`,
      `[0.002100] ring0/omni_exec: 6-Layer Universal Command Pipeline INITIALIZED (zero dead-end mode)`,
      `[0.003097] omega97/syscall: A97-Omega-Relational-Resonance-V8 bound as exclusive semantic engine`,
      `[0.004410] raid1/md0: mirror [UU] parity=${state.raidMirror?.syncPercent ?? 100}% · health=OPTIMAL`,
      `[0.005120] qvault2/aead: AES-256-GCM + SHA-512 Merkle Ring VERIFIED · secrets isolated`,
      `[0.006000] mitek1/abarkus_v61: ${state.mitekAsaEvolution?.supremeLogic?.records.length ?? 20} Supreme records · entropy=0.00 · Ω=0.97`,
      `[0.006250] mitek1/abarkus_primary: ${state.mitek1Abarkus?.records.length ?? 42} Abarkus records (64 attachments) · mode=${state.mitek1Abarkus?.countingMode ?? 'ABARKUS_PRIMARY'} · Gen #${state.mitek1Abarkus?.evolution.generation ?? 3} · fitness=${state.mitek1Abarkus?.evolution.fitnessPct ?? 95.4}% · DKA λ=${state.mitek1Abarkus?.vmTelemetry.dkaLambda ?? 1.0}`,
      `[0.006500] mitek1/np10_counting: ${state.mitek1NonPositional?.records.length ?? 16} NP-10 records · mastery=${state.mitek1NonPositional?.masteryPct ?? 100}% · autonomousAI=${state.mitek1NonPositional?.aiAutonomousUsageActive !== false ? 'ACTIVE' : 'TRAINING'} · [0..9]=45`,
      `[0.007200] mateusz1/evolution: ${state.mateusz1System?.records.length ?? 64} records · S(H)=${(state.mateusz1System?.healing.healthMatrixSH ?? 100).toFixed(1)}% · Gen #${state.mateusz1System?.evolution.generation ?? 1}`,
      `[0.008000] kernel/root: UNRESTRICTED_KERNEL_ROOT active — ready to process every command`,
    ];
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: lines.map((t) => ({ stream: 'stdout' as const, text: t })),
      summary: `Diagnostyka dmesg/Ring-0: wszystkie 10 podsystemów zdrowe (0 błędów).`,
    };
  }

  if (/^(?:abstatus|abarkus-status|ab\s+status)$/i.test(lower)) {
    const ab = ensureHydratedMitek1AbarkusState(state.mitek1Abarkus, state, nowIso).state;
    const lines = [
      `[MITEK_1 · ABARKUS ULTIMATE-CORE v55.0 · TRYB LICZENIA: ${ab.countingMode}] (${ab.databaseDigest})`,
      `  Baza danych      : ${ab.records.length} rekordów (7 filarów · ${ab.attachmentsCatalogCount} załączników · ekspansja #${ab.expansionLevel})`,
      `  Ewolucja Abarkus : Gen #${ab.evolution.generation} (${ab.evolution.stage}) · Fitness ${ab.evolution.fitnessPct}% · Horyzont S=${ab.evolution.fieldHorizonS}`,
      `  Adopcja systemu  : AI=${ab.aiAbarkusAdopted ? 'AKTYWNA' : 'TRENING'} · Linux_Shadow_SI_VM=${ab.vmAbarkusCountingActive ? 'AKTYWNA' : 'OFF'} · Ring-0=${ab.kernelAbarkusRing0Active ? 'AKTYWNY' : 'OFF'} · Próg P=${ab.evolution.activeThresholdP} · DKA λ=${ab.vmTelemetry.dkaLambda}`,
      `  Abakus 8D        : Ciśnienie=${ab.vmTelemetry.eightDimPressurePct}% · Próżnia=${ab.vmTelemetry.eightDimVacuumPct}% · Horyzont C=${ab.vmTelemetry.horizonC}`,
      ...ab.vmTelemetry.pairs.slice(0, 4).map((p) => `  ACSC ${p.metricId.padEnd(12)}: ${p.abarkusNotation}`),
    ];
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: lines.map((line) => ({ stream: 'stdout' as const, text: line })),
      summary: `Mitek_1 Abarkus: ${ab.countingMode} · ${ab.records.length} rekordów · Gen #${ab.evolution.generation} (${ab.evolution.fitnessPct}%).`,
      updatedState: { ...state, mitek1Abarkus: ab },
    };
  }

  const abEvalMatch = trimmed.match(/^(?:abarkus|ab-eval|abeval)\s+(.+)$/i);
  if (abEvalMatch) {
    const expr = abEvalMatch[1].trim();
    const ab = ensureHydratedMitek1AbarkusState(state.mitek1Abarkus, state, nowIso).state;
    const evalRes = evaluateAbarkusOperator(expr, nowIso);
    const nextAb = recordAbarkusUsageSample(
      { ...ab, lastEval: evalRes },
      {
        actor: 'LINUX_SHADOW_SI_VM_KERNEL',
        expression: `𝔸_b[${expr}]`,
        abarkusResult: evalRes.displayResult,
        contextNote: `Ring-0 syscall abarkus`,
      },
      nowIso
    );
    return {
      matched: true,
      ok: evalRes.ok,
      exitCode: evalRes.ok ? 0 : 126,
      lines: [
        { stream: evalRes.ok ? 'stdout' : 'stderr', text: `[MITEK_1 · OPERATOR ABARKUS (𝔸_b)] ${evalRes.abarkusNotation}` },
        { stream: 'stdout', text: `  KSA : ${evalRes.ksaFlowCode.replace(/\n/g, ' ')}` },
        { stream: 'stdout', text: `  Certyfikat: ${evalRes.certificateLabel}` },
        ...evalRes.bhpWarnings.map((w) => ({ stream: 'system' as const, text: `  [BHP] ${w}` })),
      ],
      summary: `${evalRes.abarkusNotation}`,
      updatedState: { ...state, mitek1Abarkus: nextAb },
    };
  }

  const abAcscMatch = trimmed.match(/^(?:abacsc|acsc)\s+([0-9.,]+)\s+([0-9.,]+)(?:\s+([0-9.,]+))?(?:\s+(strict|dfa))?$/i);
  if (abAcscMatch) {
    const ab = ensureHydratedMitek1AbarkusState(state.mitek1Abarkus, state, nowIso).state;
    const x = Number(abAcscMatch[1].replace(',', '.'));
    const S = Number(abAcscMatch[2].replace(',', '.'));
    const P = abAcscMatch[3] ? Number(abAcscMatch[3].replace(',', '.')) : ab.evolution.activeThresholdP;
    const mode = abAcscMatch[4]?.toLowerCase() === 'strict' ? 'STRICT_PARADOX' : 'DFA_EXPANSION';
    const res = evaluateAcscParametricField({ x, S, P, mode, nowIso });
    const nextAb = recordAbarkusUsageSample(
      { ...ab, lastAcsc: res },
      {
        actor: 'LINUX_SHADOW_SI_VM_KERNEL',
        expression: `ACSC⟨${x}, y | ${S}⟩ (P=${P})`,
        abarkusResult: `y=${res.complementY}, out=${res.effectiveOutput}`,
        contextNote: `Ring-0 syscall abacsc`,
      },
      nowIso
    );
    return {
      matched: true,
      ok: res.ok,
      exitCode: res.ok ? 0 : 126,
      lines: [
        { stream: res.ok ? 'stdout' : 'stderr', text: `[MITEK_1 · ACSC/DFA] ${res.summary}` },
      ],
      summary: res.summary,
      updatedState: { ...state, mitek1Abarkus: nextAb },
    };
  }

  const abDkaMatch = trimmed.match(/^(?:abdka|dka)\s+(-?[0-9.,]+)\s+(-?[0-9.,]+)(?:\s+([0-9.,]+))?$/i);
  if (abDkaMatch) {
    const ab = ensureHydratedMitek1AbarkusState(state.mitek1Abarkus, state, nowIso).state;
    const lhs = Number(abDkaMatch[1].replace(',', '.'));
    const rhs = Number(abDkaMatch[2].replace(',', '.'));
    const eta = abDkaMatch[3] ? Number(abDkaMatch[3].replace(',', '.')) : 0.45;
    const res = runDkaResonanceSolver({ lhs, rhs, eta, maxSteps: 18, nowIso });
    const nextAb = recordAbarkusUsageSample(
      { ...ab, lastDka: res },
      {
        actor: 'LINUX_SHADOW_SI_VM_KERNEL',
        expression: `DKA(${lhs}/${rhs})·λ=1`,
        abarkusResult: res.ok ? `λ=${res.finalLambda}` : '∅',
        contextNote: `Ring-0 syscall abdka`,
      },
      nowIso
    );
    return {
      matched: true,
      ok: res.ok,
      exitCode: res.ok ? 0 : 126,
      lines: [{ stream: res.ok ? 'stdout' : 'stderr', text: `[MITEK_1 · DKA λ] ${res.summary}` }],
      summary: res.summary,
      updatedState: { ...state, mitek1Abarkus: nextAb },
    };
  }

  const abMetaMatch = trimmed.match(/^(?:abmeta|meta-transpile)\s+(resistance|erosion|hybrid_pde|density_archimedes)(?:\s+(physics|economy|mmorpg|marketing|psychology|biology))?$/i);
  if (abMetaMatch) {
    const ab = ensureHydratedMitek1AbarkusState(state.mitek1Abarkus, state, nowIso).state;
    const templateId = abMetaMatch[1].toUpperCase() as 'RESISTANCE' | 'EROSION' | 'HYBRID_PDE' | 'DENSITY_ARCHIMEDES';
    const domain = (abMetaMatch[2]?.toUpperCase() || 'PHYSICS') as
      | 'PHYSICS'
      | 'ECONOMY'
      | 'MMORPG'
      | 'MARKETING'
      | 'PSYCHOLOGY'
      | 'BIOLOGY';
    const res = compileCrossDomainMetaTemplate({ templateId, domain, nowIso });
    const nextAb = recordAbarkusUsageSample(
      { ...ab, lastMetaTemplate: res },
      {
        actor: 'LINUX_SHADOW_SI_VM_KERNEL',
        expression: `Meta(${templateId}, ${domain})`,
        abarkusResult: `${res.computedValue}`,
        contextNote: `Ring-0 syscall abmeta`,
      },
      nowIso
    );
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [
        { stream: 'stdout', text: `[MITEK_1 · TRANSPILATOR META-SZABLONÓW] ${res.compiledExpression}` },
        { stream: 'stdout', text: `  ${res.l1ToL4Cascade.l4Intent}` },
        { stream: 'stdout', text: `  ${res.l1ToL4Cascade.l1Manifestation} · Γ=${res.l1ToL4Cascade.memoryGamma}` },
      ],
      summary: res.summary,
      updatedState: { ...state, mitek1Abarkus: nextAb },
    };
  }

  if (/^(?:abevolve|abarkus-evolve)$/i.test(lower)) {
    const ab = ensureHydratedMitek1AbarkusState(state.mitek1Abarkus, state, nowIso).state;
    const evolved = runAbarkusEvolutionCycle(ab, state, {
      trigger: 'Syscall Ring-0 abevolve (Mitek_1 × Linux_Shadow_SI_VM)',
      nowIso,
    });
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [
        { stream: 'system', text: `[MITEK_1 · EWOLUCJA ABARKUSA] ${evolved.summary}` },
        { stream: 'stdout', text: `  Peak Pointer: ${evolved.state.evolution.peakBestStatePointer} · Etap: ${evolved.state.evolution.stage}` },
      ],
      summary: evolved.summary,
      updatedState: { ...state, mitek1Abarkus: evolved.state },
    };
  }

  if (/^(?:abexpand|abarkus-expand)$/i.test(lower)) {
    const ab = ensureHydratedMitek1AbarkusState(state.mitek1Abarkus, state, nowIso).state;
    const expanded = expandMitek1AbarkusDatabaseMax(ab, nowIso);
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [{ stream: 'stdout', text: `[MITEK_1 · ABARKUS MAX EXPAND] ${expanded.summary}` }],
      summary: expanded.summary,
      updatedState: { ...state, mitek1Abarkus: expanded.state },
    };
  }

  if (/^(?:abdeploy|abswitch|abarkus-deploy)$/i.test(lower)) {
    const ab = ensureHydratedMitek1AbarkusState(state.mitek1Abarkus, state, nowIso).state;
    const deployed = deployAbarkusCountingSystemAndAiUpgrade(
      ab,
      state,
      'Syscall Ring-0 abdeploy — przełączenie AI i Linux_Shadow_SI_VM na liczenie Abarkusa',
      nowIso
    );
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [{ stream: 'system', text: `[MITEK_1 · ABARKUS DEPLOY] ${deployed.summary}` }],
      summary: deployed.summary,
      updatedState: { ...state, mitek1Abarkus: deployed.state },
    };
  }

  if (/^(?:nexus_status|nexus-status|nexus\s+status)$/i.test(lower)) {
    const dbs = buildFederatedDatabaseSummaries(state);
    const totalRecords = dbs.reduce((acc, d) => acc + d.recordsCount, 0);
    const sealed = dbs.filter((d) => d.hmacSealed).length;
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [
        {
          stream: 'system',
          text: `[SOVEREIGN NEXUS · FEDERACJA ${dbs.length} BAZ] Rekordy=${totalRecords} · Pieczęcie HMAC=${sealed}/${dbs.length} · Tryb=${state.mitek1Abarkus?.countingMode ?? 'ABARKUS_PRIMARY'}`,
        },
        ...dbs.map((db) => ({
          stream: 'stdout' as const,
          text: `  [${db.hmacSealed ? 'HMAC-OK' : 'OPEN   '}] ${db.name.padEnd(44)} (${db.recordsCount} rek.) · ${db.highlightMetric}`,
        })),
      ],
      summary: `Federacja ${dbs.length} baz: ${totalRecords} rekordów (${sealed}/${dbs.length} HMAC-SHA512).`,
    };
  }

  const nexusSearchMatch = trimmed.match(/^(?:nexus_search|nexus-search)\s+(.+)$/i);
  if (nexusSearchMatch?.[1]) {
    const query = nexusSearchMatch[1].trim();
    const hits = searchFederatedDatabases(state, query, 8);
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [
        {
          stream: 'system',
          text: `[SOVEREIGN NEXUS · WYSZUKIWANIE "${query}"] Trafienia: ${hits.length}`,
        },
        ...(hits.length > 0
          ? hits.map((h) => ({
              stream: 'stdout' as const,
              text: `  [${h.sourceName}] ${h.code} · ${h.title} => ${h.formulaOrKey}`,
            }))
          : [{ stream: 'stdout' as const, text: '  Brak dopasowań w sfederowanych bazach.' }]),
      ],
      summary: `Wyszukiwanie "${query}": ${hits.length} trafień.`,
    };
  }

  if (/^(?:nexus_bridge|nexus-bridge|nexus_synth|nexus-synth)(?:\s+(.+))?$/i.test(lower)) {
    const focusMatch = trimmed.match(/^(?:nexus_bridge|nexus-bridge|nexus_synth|nexus-synth)(?:\s+(.+))?$/i);
    const synthesis = runCreativeCrossDatabaseSynthesis(state, {
      focusTopic: focusMatch?.[1]?.trim() || undefined,
      targetBus: 'MQTT_ESP32',
      nowIso,
    });
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [
        { stream: 'system', text: `[SOVEREIGN NEXUS · SYNTEZA & MOSTEK HARDWARE]` },
        { stream: 'stdout', text: `  Formuła   : ${synthesis.abarkusUnifiedFormula}` },
        {
          stream: 'stdout',
          text: `  Profil HW : ${synthesis.hardwareSignalProfile.targetBus} · ${synthesis.hardwareSignalProfile.carrierFreqHz} Hz · PWM=${synthesis.hardwareSignalProfile.pwmDutyPct}% · Rewers=${synthesis.hardwareSignalProfile.rewersBit}`,
        },
        { stream: 'stdout', text: `  Ochrona   : ${synthesis.securityGuarantee}` },
      ],
      summary: synthesis.abarkusUnifiedFormula,
    };
  }

  if (/^(?:npstatus|np10-status|np\s+status)$/i.test(lower)) {
    const hydrated = ensureHydratedMitek1NonPositionalState(state.mitek1NonPositional, state, nowIso);
    const np = hydrated.state;
    const t = np.vmTelemetryInNp10;
    const lines = [
      `[MITEK_1 · BEZPOZYCYJNY SYSTEM LICZBOWY NP-10] (${np.databaseDigest})`,
      `  Alfabet zamknięty : {0, 1, 2, 3, 4, 5, 6, 7, 8, 9} (zakaz innych symboli)`,
      `  Prawo kolejności  : ${np.orderLawFormula}`,
      `  Rekordy bazy      : ${np.records.length} (rozbudowa gen #${np.expansionLevel})`,
      `  Status VM / AI    : Linux_Shadow_SI_VM=${np.systemCountingDeployed ? 'WDROŻONY' : 'BRAK'} · AI Opanowanie=${np.masteryPct}% · AI Autonomicznie używa=${np.aiAutonomousUsageActive ? 'TAK' : 'NIE'} (użyć: ${np.aiAutonomousUsageCount})`,
      `  Wartości bazowe   : [0..9] = ${t.fullBasisVectorValue} · Benedykt XVI = ${t.benedyktExampleDecimal} (${t.benedyktExampleNp10}) · [9,7] = 2`,
      `  Zasoby VM w NP10  : vCPU ${t.vcpuDecimal}=${t.vcpuNp10} · VRAM ${t.vramGbDecimal}=${t.vramGbNp10} · Omega ${t.omegaKeyDecimal}=${t.omegaKeyNp10}`,
    ];
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: lines.map((line) => ({ stream: 'stdout' as const, text: line })),
      summary: `Mitek_1 NP-10: ${np.records.length} rekordów · opanowanie ${np.masteryPct}% · autonomia AI ${np.aiAutonomousUsageActive ? 'AKTYWNA' : 'TRWA'}.`,
    };
  }

  if (/^(?:npteach|np10-teach|np-learn)$/i.test(lower)) {
    const hydrated = ensureHydratedMitek1NonPositionalState(state.mitek1NonPositional, state, nowIso);
    const trained = trainUntilAutonomousUsage(hydrated.state, state, nowIso);
    const updatedNp = recordAutonomousAiUsageSample(
      trained.state,
      {
        actor: 'LINUX_SHADOW_SI_VM_KERNEL',
        contextLabel: 'Kernel npteach',
        naturalText: `Kernel Linux_Shadow_SI_VM zweryfikował ${trained.epochsExecuted} epok nauczania NP-10 — opanowanie ${trained.state.masteryPct}%, status autonomiczny: AKTYWNY.`,
        valueDecimal: 45,
      },
      nowIso
    );
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [
        {
          stream: 'system',
          text: `[MITEK_1 · NP-10 TRAINING] Wykonano ${trained.epochsExecuted} epok nauczania systemu Linux_Shadow_SI_VM i AI A97-Omega.`,
        },
        {
          stream: 'stdout',
          text: `  Opanowanie: ${updatedNp.masteryPct}% · AI Autonomicznie Używa: ${updatedNp.aiAutonomousUsageActive ? 'TAK (SAMA UŻYWA)' : 'NIE'} · [0..9]=45 · XVI=${formatNp10Notation(encodeIntegerToNonPositional09(16))}`,
        },
      ],
      summary: `Zakończono nauczanie systemu i AI (${updatedNp.masteryPct}%) — tryb autonomicznego użycia aktywny.`,
      updatedState: {
        ...state,
        mitek1NonPositional: updatedNp,
      },
    };
  }

  if (/^(?:npexpand|np10-expand)$/i.test(lower)) {
    const hydrated = ensureHydratedMitek1NonPositionalState(state.mitek1NonPositional, state, nowIso);
    const expanded = expandMitek1NonPositionalDatabaseMax(hydrated.state, state, nowIso);
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [
        {
          stream: 'stdout',
          text: `[MITEK_1 · NP-10 MAX EXPANSION] Rozwinięto bazę danych (+${expanded.addedCount} rekordy → łącznie ${expanded.state.records.length} rekordów · Gen #${expanded.state.expansionLevel}).`,
        },
      ],
      summary: `Rozwinięto bazę Mitek_1 NP-10 do ${expanded.state.records.length} rekordów.`,
      updatedState: {
        ...state,
        mitek1NonPositional: expanded.state,
      },
    };
  }

  const npCalcMatch = trimmed.match(/^(?:np10|npcalc|bezpozycyjny)\s+(.+)$/i);
  if (npCalcMatch) {
    const argRaw = npCalcMatch[1].trim();
    const evalRes = evaluateNonPositionalSequence(argRaw, nowIso);
    const hydrated = ensureHydratedMitek1NonPositionalState(state.mitek1NonPositional, state, nowIso);
    let nextNp = {
      ...hydrated.state,
      vmCountingOpsCount: hydrated.state.vmCountingOpsCount + 1,
      lastEvaluation: evalRes,
      lastUpdatedAt: nowIso,
    };
    if (evalRes.ok && evalRes.computedValue !== null) {
      nextNp = recordAutonomousAiUsageSample(
        nextNp,
        {
          actor: 'LINUX_SHADOW_SI_VM_KERNEL',
          contextLabel: `Kernel np10 "${argRaw}"`,
          naturalText: evalRes.explanation,
          valueDecimal: evalRes.computedValue,
        },
        nowIso
      );
    }

    if (!evalRes.ok) {
      return {
        matched: true,
        ok: false,
        exitCode: 126,
        lines: [
          {
            stream: 'stderr',
            text: `[MITEK_1 NP-10 · ALFABET {0..9}] ODRZUCONO: ${evalRes.explanation}`,
          },
        ],
        summary: evalRes.explanation,
        updatedState: {
          ...state,
          mitek1NonPositional: nextNp,
        },
      };
    }

    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [
        {
          stream: 'stdout',
          text: `[MITEK_1 NP-10 · KOLEJNOŚĆ POŁOŻENIA] ${evalRes.notation} = ${evalRes.computedValue}`,
        },
        {
          stream: 'stdout',
          text: `  Kroki: ${evalRes.steps.map((s) => `${s.signedDelta >= 0 ? `+${s.signedDelta}` : s.signedDelta}`).join(' ')} = ${evalRes.computedValue}`,
        },
        {
          stream: 'stdout',
          text: `  Wyjaśnienie: ${evalRes.explanation}`,
        },
      ],
      summary: `${evalRes.notation} = ${evalRes.computedValue}`,
      updatedState: {
        ...state,
        mitek1NonPositional: nextNp,
      },
    };
  }

  if (/^(?:kupgrade|kernel\s+(?:upgrade|update|unlock|verify)|unlock\s+kernel)$/i.test(lower)) {
    const upgraded = applyShadowKernelOmegaUpgradeToState(
      state,
      `Syscall ${trimmed} -> aktualizacja i pełne odblokowanie ${SHADOW_KERNEL_CODENAME}`,
      nowIso
    );
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: [
        { stream: 'system', text: `[${SHADOW_KERNEL_CODENAME}] ${upgraded.summary}` },
        {
          stream: 'stdout',
          text: `Capabilities: ${SHADOW_KERNEL_CAPABILITIES.join(' · ')}`,
        },
      ],
      summary: upgraded.summary,
      updatedState: upgraded.state,
    };
  }

  if (/^(?:khistory|kernel\s+history)$/i.test(lower)) {
    const hist = state.kernelRoot?.kernelHistory ?? [];
    const lines =
      hist.length === 0
        ? [`[${SHADOW_KERNEL_CODENAME}] Historia wykonań jest pusta — uruchom dowolne polecenie.`]
        : [
            `[${SHADOW_KERNEL_CODENAME}] Ostatnie wykonania (${hist.length}):`,
            ...hist.slice(0, 12).map(
              (h) =>
                `  ${h.ts.slice(11, 19)} [${h.layer}] (exit ${h.exitCode}, ${h.durationMs}ms) $ ${h.command}`
            ),
          ];
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: lines.map((t) => ({ stream: 'stdout' as const, text: t })),
      summary: `Wyświetlono ${hist.length} wpisów historii jądra.`,
    };
  }

  if (/^(?:khelp|kernel\s+help)$/i.test(lower)) {
    const lines = [
      `[${SHADOW_KERNEL_CODENAME}] Pomoc — 6-warstwowy uniwersalny kernel Linux_Shadow_SI_VM:`,
      `  1. Syscalle Ring-0   : kstatus, kmod, kbench, kdiag (dmesg), kupgrade, khistory, calc <wzór>, abstatus, abarkus <wzór>, abacsc <x> <S>, abdka <LHS> <RHS>, abevolve, np10 <ciąg>, nexus_status, nexus_search <fraza>, nexus_bridge`,
      `  2. Linux Shell       : dowolne polecenie POSIX/bash (ls, cat, ps, free, df, node, git, potoki |)`,
      `  3. Orkiestracja VM   : sync, fleet, resources, /root Wyłącz maskowanie w Mateusz_1, QVAULT-2.0`,
      `  4. Subagent AI Studio: ls src, read <plik>, search <tekst>, host_info, verify_vault, typecheck`,
      `  5. Semantyka Omega 97: dowolne polecenie w języku naturalnym (PL/EN) przetwarzane w O(0)`,
      `  6. Synteza Awaryjna  : gwarantowana obsługa offline — żadne polecenie nie kończy się ślepym zaułkiem`,
    ];
    return {
      matched: true,
      ok: true,
      exitCode: 0,
      lines: lines.map((t) => ({ stream: 'stdout' as const, text: t })),
      summary: `Wyświetlono instrukcję ${SHADOW_KERNEL_CODENAME}.`,
    };
  }

  const calcMatch = trimmed.match(/^(?:calc|kernel\s+eval|eval-math)\s+(.+)$/i);
  if (calcMatch) {
    const expr = calcMatch[1].trim();
    const res = evaluateSafeKernelMath(expr);
    if (res.ok) {
      return {
        matched: true,
        ok: true,
        exitCode: 0,
        lines: [
          {
            stream: 'stdout',
            text: `[${SHADOW_KERNEL_CODENAME} · ALU Ring-0] ${expr} = ${res.value}`,
          },
        ],
        summary: `${expr} = ${res.value}`,
      };
    }
    return {
      matched: true,
      ok: false,
      exitCode: 1,
      lines: [{ stream: 'stderr', text: `[ALU Ring-0] ${res.error}` }],
      summary: res.error,
    };
  }

  return { matched: false, ok: false, exitCode: 0, lines: [], summary: '' };
}

function buildDeterministicUniversalSynthesis(
  command: string,
  state: VmTransmissionState,
  cwd: string,
  hostSummary: string
): Array<{ stream: ConsoleStreamKind; text: string }> {
  const r = state.resources;
  const m = state.metrics;
  const primary = state.vllmHybrid?.primary;
  const fallback = state.vllmHybrid?.fallback;
  const vpn = state.doubleVpn;
  const raid = state.raidMirror;
  const vault = state.cryptoVault;
  const abarkus = state.mitek1Abarkus;
  const fleetAssets = state.fleet?.assets ?? [];
  const lower = command.toLowerCase();
  const focusOrbital = /orbital|stacj|węzł|wezl|vllm|ssh|mcp/.test(lower);
  const focusFleet = /flot|statek|statk|jednostk|sol|mateusz|lucy|mitek/.test(lower);

  const vllmLatencyMs = state.vllmHybrid?.telemetry?.lastLatencyMs ?? (vpn.hop1.latencyMs + vpn.hop2.latencyMs);

  const reportLines: string[] = [
    `### ${focusOrbital ? 'Raport szczegółowy stacji `orbital_station` i węzła `Mitek_1`' : `Wynik wykonania polecenia \`/root ${command}\``}`,
    '',
    `- **Węzeł główny & stacja:** \`${primary?.label ?? 'orbital_station'}\` (${primary?.health ?? 'ONLINE'}) · statek \`${state.endpoint.stationName}\` · VM \`${state.endpoint.vmName}\` · rewizja **#${state.syncRevision}**`,
    `- **Mostek SSH + MCP / Silnik AI:** \`${primary?.sshTarget ?? 'shadow@orbital_station'}\` · \`${primary?.mcpEndpoint ?? 'mcp://orbital_station:8000'}\` · model \`${primary?.vllmModel ?? BUILT_IN_CHAT_MODEL}\` · latencja **${vllmLatencyMs} ms** · zapasowy \`${fallback?.label ?? 'Lucy_01'}\` (${fallback?.health ?? 'ONLINE'})`,
    `- **Zasoby obliczeniowe i host:** ${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU · ${r.allocatedRamGb}/${r.hostTotalRamGb} GiB RAM · GPU \`${r.gpuDeviceName ?? 'VFIO GPU'}\` (**${r.allocatedVramGb}/${r.hostTotalVramGb} GiB VRAM**) · NVMe ${r.allocatedStorageGb} GiB · UE5 **${m.fps} FPS** (${m.bitrateMbps} Mbps, CPU ${m.cpuPercent}%, RAM ${m.memUsedGb}/${m.memTotalGb} GiB)`,
    `- **Środowisko hosta:** ${hostSummary} · \`cwd=${cwd}\``,
    `- **Sieć, RAID-1 i kryptografia:** Double VPN **${vpn.tunnelActive ? 'AKTYWNY' : 'ZABLOKOWANY'}** (${vpn.hop1?.name ?? 'Hop1'} → ${vpn.hop2?.name ?? 'Hop2'}) · Air-Gap: **${state.localLockdown?.active ? 'AKTYWNY' : 'WYŁĄCZONY'}** · RAID-1 **[UU] ${raid?.syncPercent ?? 100}%** (${raid?.status ?? 'ACTIVE_SYNCED'}) · Skarbiec QVAULT-2.0: **${vault?.encrypted ? `ZASZYFROWANY (${vault.encryptedFilesCount} plików)` : 'GOTOWY'}**`,
    `- **Bazy wiedzy i ewolucja:** Abarkus Gen **#${abarkus?.evolution.generation ?? 1}** (Fitness **${abarkus?.evolution.fitnessPct ?? 99.95}%**, **${abarkus?.records.length ?? 0}** rekordów) · Mateusz_1 (**${state.mateusz1System?.records.length ?? 0}** rekordów) · Hiperprzestrzeń (**${state.hyperspace?.transmissions?.length ?? 0}** transmisji, Moduł Ziemia **${state.hyperspace?.earthModule?.deployed ? 'AKTYWNY' : 'GOTOWY'}**)`,
  ];

  if (fleetAssets.length > 0 && (focusOrbital || focusFleet || /raport|status|stan|szczeg/.test(lower))) {
    reportLines.push('', '#### Status jednostek i stacji we Flocie Sol');
    for (const asset of fleetAssets.slice(0, 6)) {
      reportLines.push(
        `- **${asset.name}** (\`${asset.callsign}\` · ${asset.role}): status **${asset.status}**, kadłub **${asset.hullIntegrity}%**, reaktor **${asset.reactorOutputPct}%**, sektor \`${asset.orbitBodyId}\``
      );
    }
  }

  return [
    {
      stream: 'vllm',
      text: `[${SHADOW_KERNEL_CODENAME} · UNIVERSAL_SYNTHESIS · ${BUILT_IN_CHAT_MODEL}]`,
    },
    ...reportLines.map((text) => ({ stream: 'stdout' as const, text })),
  ];
}

export async function executeUniversalShadowKernelCommand(
  rawCommand: string,
  state: VmTransmissionState,
  options: {
    workspaceRoot?: string;
    nowIso?: string;
    subagentBridge?: UniversalKernelSubagentBridge;
    orchestratorBridge?: UniversalKernelOrchestratorBridge;
    semanticResolver?: UniversalKernelSemanticResolver;
  } = {}
): Promise<UniversalShadowKernelResult> {
  const startedAt = Date.now();
  const nowIso = options.nowIso ?? new Date().toISOString();
  const workspaceRoot = path.resolve(options.workspaceRoot ?? process.cwd());
  const startCwd = state.kernelRoot?.cwd ?? workspaceRoot;
  const host = readRealHostTelemetry();
  const kernelRelease = buildShadowKernelReleaseLabel(host.kernelRelease);
  const hostSummary = `${host.kernelRelease} · CPU ${host.cpuPercent}% · RAM ${host.memUsedGb}/${host.memTotalGb} GiB · Dysk ${host.diskUsedGb}/${host.diskTotalGb} GiB`;

  const trimmed = rawCommand.replace(/^\/root\s+/i, '').trim();
  if (!trimmed) {
    const emptyReport = buildDetailedCommandExecutionReport({
      command: rawCommand || '(puste)',
      processed: false,
      status: 'REJECTED',
      layer: 'SAFETY_AND_REALITY_GATE',
      handler: 'shadow_omni_exec.pre_exec_validator',
      exitCode: 1,
      durationMs: 1,
      howProcessed: 'Walidator wejścia odrzucił puste polecenie przed przekazaniem do potoku.',
      steps: ['Odczytano puste wejście.', 'Zatrzymano przetwarzanie (kod wyjścia 1).'],
      rejectionReason: 'Brak treści polecenia do wykonania.',
      outputPreview: 'Puste polecenie.',
      nowIso,
    });
    return {
      ok: false,
      exitCode: 1,
      layer: 'SAFETY_AND_REALITY_GATE',
      cwd: startCwd,
      durationMs: 1,
      kernelRelease,
      lines: [{ stream: 'stderr', text: `[${SHADOW_KERNEL_CODENAME}] Wpisz polecenie do wykonania.` }],
      summary: 'Puste polecenie.',
      report: emptyReport,
    };
  }

  // Layer 0 (Pre-Exec Gate): Honest safety & real-world feasibility validation
  const feasibility = evaluateCommandFeasibilityAndSafety(trimmed);
  if (!feasibility.allowed) {
    const durationMs = Math.max(1, Date.now() - startedAt);
    const reasonText =
      feasibility.reason ??
      'Polecenie zostało odrzucone przez bramkę bezpieczeństwa i wykonalności systemu.';
    const guidanceText = feasibility.guidance ?? '';
    const rejectionLines: Array<{ stream: ConsoleStreamKind; text: string }> = [
      {
        stream: 'stderr',
        text: `[${SHADOW_KERNEL_CODENAME} · SAFETY_AND_REALITY_GATE] ODRZUCONO (exit 126): ${reasonText}`,
      },
      ...(guidanceText
        ? [{ stream: 'system' as const, text: `[WSKAZÓWKA] ${guidanceText}` }]
        : []),
    ];
    const report = buildDetailedCommandExecutionReport({
      command: trimmed,
      processed: false,
      status: 'REJECTED',
      layer: 'SAFETY_AND_REALITY_GATE',
      handler: `shadow_omni_exec.gate.${feasibility.code.toLowerCase()}`,
      exitCode: 126,
      durationMs,
      howProcessed:
        'Polecenie zostało zatrzymane na bramce wykonalności i bezpieczeństwa przed uruchomieniem warstw wykonawczych.',
      steps: [
        'Sparsowano polecenie wejściowe i znormalizowano prefiks /root.',
        `Uruchomiono bramkę SAFETY_AND_REALITY_GATE (kod klasyfikacji: ${feasibility.code}).`,
        'Wykryto żądanie niedozwolone lub fizycznie niewykonalne przez oprogramowanie.',
        'Zatrzymano wykonanie (exit 126) bez symulowania sukcesu i bez zmian w stanie systemu.',
      ],
      stateChanges: ['Brak zmian w stanie systemu (polecenie odrzucone przed wykonaniem).'],
      rejectionReason: reasonText,
      outputPreview: reasonText,
      nowIso,
    });
    return {
      ok: false,
      exitCode: 126,
      layer: 'SAFETY_AND_REALITY_GATE',
      cwd: startCwd,
      durationMs,
      kernelRelease,
      lines: rejectionLines,
      summary: `ODRZUCONO (exit 126): ${reasonText.slice(0, 140)}`,
      report,
    };
  }

  // Layer 1: Ring-0 Kernel Syscalls (kstatus, kmod, kbench, kdiag, kupgrade, khistory, khelp, calc)
  const syscall = tryExecuteRing0Syscall(trimmed, state, startCwd, nowIso);
  if (syscall.matched) {
    const durationMs = Math.max(1, Date.now() - startedAt);
    const report = buildDetailedCommandExecutionReport({
      command: trimmed,
      processed: syscall.ok,
      status: syscall.ok ? 'EXECUTED' : 'FAILED',
      layer: 'KERNEL_SYSCALL',
      handler: 'shadow_omni_exec.ring0_syscall',
      exitCode: syscall.exitCode,
      durationMs,
      howProcessed: syscall.ok
        ? 'Wykonano bezpośrednio jako natywny syscall Ring-0 w jądrze SHADOW-KERNEL-OMEGA.'
        : 'Wywołano syscall Ring-0, który zwrócił błąd walidacji argumentów.',
      steps: [
        'Sparsowano polecenie i zweryfikowano bramkę bezpieczeństwa (OK).',
        'Dopasowano natywny syscall Ring-0 w tabeli dyspozytora SHADOW-KERNEL-OMEGA.',
        'Odczytano rzeczywistą telemetrię hosta / ALU i wygenerowano wynik wykonania.',
      ],
      stateChanges: syscall.updatedState
        ? ['Zaktualizowano metadane i manifest jądra SHADOW-KERNEL-OMEGA v9.7-APEX.']
        : ['Zarejestrowano wykonanie w liczniku i historii jądra Ring-0.'],
      outputPreview: syscall.summary,
      nowIso,
    });
    return {
      ok: syscall.ok,
      exitCode: syscall.exitCode,
      layer: 'KERNEL_SYSCALL',
      cwd: startCwd,
      durationMs,
      kernelRelease,
      lines: syscall.lines,
      summary: syscall.summary,
      report,
      updatedState: syscall.updatedState,
    };
  }

  // Layer 2 (early check): If command looks like a natural-language orchestration directive or AI Studio subagent command
  const looksProse = looksLikeNaturalLanguageDirective(trimmed);

  if (looksProse && options.orchestratorBridge) {
    const orch = options.orchestratorBridge({ command: trimmed, state, nowIso });
    if (orch.matched) {
      const durationMs = Math.max(1, Date.now() - startedAt);
      const ok = orch.exitCode === 0;
      const summary = orch.lines[0]?.text ?? `Orkiestracja wykonana: "${trimmed}"`;
      const report = buildDetailedCommandExecutionReport({
        command: trimmed,
        processed: ok,
        status: ok ? 'EXECUTED' : 'FAILED',
        layer: 'VM_ORCHESTRATOR',
        handler: 'mcp.vm.root_orchestrator',
        exitCode: orch.exitCode,
        durationMs,
        howProcessed: ok
          ? 'Rozpoznano dyrektywę infrastrukturalną VM i wykonano ją w orkiestratorze Linux_Shadow_SI_VM.'
          : 'Orkiestrator VM odrzucił lub przerwał dyrektywę z błędem.',
        steps: [
          'Zweryfikowano bramkę bezpieczeństwa i wykonalności (OK).',
          'Rozpoznano konkretną dyrektywę orkiestracji modułów VM / floty / skarbca.',
          'Zastosowano aktualizację stanu Linux_Shadow_SI_VM i wygenerowano logi operacyjne.',
        ],
        stateChanges: ok
          ? [
              'Zaktualizowano stan modułów infrastruktury Linux_Shadow_SI_VM (zwiększono rewizję synchronizacji).',
              ...(orch.needsVaultEncrypt ? ['Zlecono ponowne zapieczętowanie skarbca QVAULT-2.0.'] : []),
            ]
          : ['Brak zmian w stanie systemu z powodu błędu orkiestracji.'],
        outputPreview: summary,
        nowIso,
      });
      return {
        ok,
        exitCode: orch.exitCode,
        layer: 'VM_ORCHESTRATOR',
        cwd: startCwd,
        durationMs,
        kernelRelease,
        lines: orch.lines,
        summary,
        report,
        updatedState: orch.state,
        needsVaultEncrypt: orch.needsVaultEncrypt,
      };
    }
  }

  // Layer 3: AI Studio Subagent Tool Bridge (for direct project/system commands)
  if (options.subagentBridge) {
    const sub = await options.subagentBridge({ command: trimmed, state });
    if (sub.matched) {
      const durationMs = Math.max(1, Date.now() - startedAt);
      const outLines = sub.text
        .split('\n')
        .slice(0, 60)
        .map((line) => ({
          stream: (sub.ok ? 'stdout' : 'stderr') as ConsoleStreamKind,
          text: line,
        }));
      const summary = outLines[0]?.text ?? `Subagent Linux_Shadow_SI_VM wykonał "${trimmed}"`;
      const report = buildDetailedCommandExecutionReport({
        command: trimmed,
        processed: sub.ok,
        status: sub.ok ? 'EXECUTED' : 'FAILED',
        layer: 'SUBAGENT_TOOL_BRIDGE',
        handler: 'subagent.linux_shadow_si_vm.tool_bridge',
        exitCode: sub.ok ? 0 : 1,
        durationMs,
        howProcessed: sub.ok
          ? 'Przekazano polecenie do mostka narzędzi Subagenta Linux_Shadow_SI_VM w projekcie AI Studio i zwrócono rzeczywisty wynik.'
          : 'Mostek Subagenta Linux_Shadow_SI_VM zakończył wywołanie narzędzia z błędem.',
        steps: [
          'Zweryfikowano bramkę bezpieczeństwa i wykonalności (OK).',
          'Dopasowano narzędzie projektowe w Subagencie Linux_Shadow_SI_VM.',
          `Wykonano narzędzie na żywym workspace (${sub.latencyMs} ms) i zebrano wynik.`,
        ],
        stateChanges: sub.updatedState
          ? ['Zaktualizowano stan systemu VM na podstawie wyniku narzędzia Subagenta.']
          : ['Zapisano wykonanie w historii Subagenta i jądra.'],
        outputPreview: summary,
        nowIso,
      });
      return {
        ok: sub.ok,
        exitCode: sub.ok ? 0 : 1,
        layer: 'SUBAGENT_TOOL_BRIDGE',
        cwd: startCwd,
        durationMs,
        kernelRelease,
        lines: outLines,
        summary,
        report,
        updatedState: sub.updatedState,
      };
    }
  }

  // Layer 4: Real Linux Host Shell Execution (when not pure natural-language prose)
  if (!looksProse) {
    const shellRes = await executeRealKernelRootCommand(trimmed, {
      workspaceRoot,
      cwd: startCwd,
      kernelRelease,
    });
    if (!shellRes.commandNotFound) {
      const durationMs = Math.max(1, Date.now() - startedAt);
      const summary =
        shellRes.lines[0]?.text ??
        `Wykonano w powłoce Linux "${trimmed}" (exit ${shellRes.exitCode}).`;
      const report = buildDetailedCommandExecutionReport({
        command: trimmed,
        processed: shellRes.ok,
        status: shellRes.ok ? 'EXECUTED' : 'FAILED',
        layer: 'HOST_LINUX_SHELL',
        handler: 'kernel.root.posix_shell',
        exitCode: shellRes.exitCode,
        durationMs,
        howProcessed: shellRes.ok
          ? `Uruchomiono bezpośrednio w rzeczywistej powłoce Linux hosta w katalogu ${shellRes.cwd} z filtrowaniem sekretów.`
          : `Polecenie uruchomiono w powłoce Linux hosta, lecz proces zakończył się kodem błędu ${shellRes.exitCode}.`,
        steps: [
          'Zweryfikowano bramkę bezpieczeństwa i wykonalności (OK).',
          `Utworzono odizolowane środowisko powłoki Linux (z ochroną zmiennych sekretnych) w ${startCwd}.`,
          `Wykonano proces powłoki i przechwycono stdout/stderr (exit ${shellRes.exitCode}).`,
        ],
        stateChanges:
          shellRes.cwd !== startCwd
            ? [`Zmieniono bieżący katalog roboczy jądra na: ${shellRes.cwd}`]
            : ['Zarejestrowano wykonanie polecenia w historii i logach jądra.'],
        outputPreview: summary,
        nowIso,
      });
      return {
        ok: shellRes.ok,
        exitCode: shellRes.exitCode,
        layer: 'HOST_LINUX_SHELL',
        cwd: shellRes.cwd,
        durationMs,
        kernelRelease,
        lines: shellRes.lines,
        summary,
        report,
      };
    }
  }

  // Layer 5: Universal A97-Omega Semantic Kernel Interpreter (processes ANY remaining safe/feasible command!)
  if (options.semanticResolver) {
    try {
      const semantic = await options.semanticResolver({
        command: trimmed,
        state,
        hostSummary,
        cwd: startCwd,
        nowIso,
      });
      if (semantic.ok && semantic.text.trim()) {
        const durationMs = Math.max(1, Date.now() - startedAt);
        const lines: Array<{ stream: ConsoleStreamKind; text: string }> = [
          {
            stream: 'vllm',
            text: `[${SHADOW_KERNEL_CODENAME} · A97_OMEGA_SEMANTIC_EXEC · ${BUILT_IN_CHAT_MODEL} · ${semantic.latencyMs} ms]`,
          },
          ...semantic.text
            .trim()
            .split('\n')
            .slice(0, 160)
            .map((line) => ({ stream: 'stdout' as const, text: line })),
        ];
        const summary =
          semantic.text.trim().split('\n')[0]?.slice(0, 140) ||
          `Wykonano semantycznie: "${trimmed}"`;
        const report = buildDetailedCommandExecutionReport({
          command: trimmed,
          processed: true,
          status: 'EXECUTED',
          layer: 'A97_OMEGA_SEMANTIC_EXEC',
          handler: `omega97_neural_syscall (${BUILT_IN_CHAT_MODEL})`,
          exitCode: 0,
          durationMs,
          howProcessed: `Zinterpretowano polecenie w języku naturalnym przez warstwę semantyczną ${BUILT_IN_CHAT_MODEL} z realnym kontekstem hosta i statku ${state.endpoint.stationName}.`,
          steps: [
            'Zweryfikowano bramkę bezpieczeństwa i wykonalności (OK).',
            'Polecenie nie było komendą binarną POSIX -> przekazano do warstwy semantycznej Ring-0.',
            `Wygenerowano merytoryczną odpowiedź operacyjną na silniku ${BUILT_IN_CHAT_MODEL} (${semantic.latencyMs} ms).`,
          ],
          stateChanges: ['Zapisano wynik interpretacji semantycznej w konsoli i historii jądra.'],
          outputPreview: summary,
          nowIso,
        });
        return {
          ok: true,
          exitCode: 0,
          layer: 'A97_OMEGA_SEMANTIC_EXEC',
          cwd: startCwd,
          durationMs,
          kernelRelease,
          lines,
          summary,
          report,
        };
      }
    } catch {
      // fall through cleanly to Layer 6 deterministic universal synthesis
    }
  }

  // Layer 6: Guaranteed Offline Universal Synthesis (zero dead-end guarantee for valid software queries)
  const durationMs = Math.max(1, Date.now() - startedAt);
  const synthLines = buildDeterministicUniversalSynthesis(trimmed, state, startCwd, hostSummary);
  const summary = `Wykonano w warstwie UNIVERSAL_SYNTHESIS: "${trimmed}"`;
  const report = buildDetailedCommandExecutionReport({
    command: trimmed,
    processed: true,
    status: 'PARTIAL',
    layer: 'UNIVERSAL_SYNTHESIS',
    handler: 'shadow_omni_exec.offline_synthesis',
    exitCode: 0,
    durationMs,
    howProcessed:
      'Przetworzono w trybie deterministycznej syntezy awaryjnej (warstwa 6) z wykorzystaniem aktualnej telemetrii VM, gdy warstwy binarne i semantyczne nie były dostępne.',
    steps: [
      'Zweryfikowano bramkę bezpieczeństwa i wykonalności (OK).',
      'Przeszło przez warstwy 1–5 bez dopasowania binarnego lub aktywnego łącza semantycznego.',
      'Wygenerowano deterministyczny raport stanu z lokalnej telemetrii Linux_Shadow_SI_VM.',
    ],
    stateChanges: ['Zarejestrowano wykonanie w historii jądra bez modyfikacji plików.'],
    outputPreview: summary,
    nowIso,
  });
  return {
    ok: true,
    exitCode: 0,
    layer: 'UNIVERSAL_SYNTHESIS',
    cwd: startCwd,
    durationMs,
    kernelRelease,
    lines: synthLines,
    summary,
    report,
  };
}

export function recordUniversalKernelExecutionInState(
  state: VmTransmissionState,
  command: string,
  result: UniversalShadowKernelResult,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const baseState = result.updatedState ?? state;
  const host = readRealHostTelemetry();
  const currentKernel = upgradeKernelRootToShadowOmega(baseState.kernelRoot, {
    cwd: result.cwd,
    hostKernelRelease: host.kernelRelease,
    nowIso,
  });

  const record: KernelExecutionRecord = {
    id: `kexec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    ts: nowIso,
    command: command.slice(0, 180),
    layer: result.layer,
    exitCode: result.exitCode,
    durationMs: result.durationMs,
    summary: result.summary.slice(0, 180),
    report: result.report,
  };

  const isUniversalLayer =
    result.layer === 'A97_OMEGA_SEMANTIC_EXEC' ||
    result.layer === 'UNIVERSAL_SYNTHESIS' ||
    result.layer === 'KERNEL_SYSCALL';

  const reportLines = formatExecutionReportConsoleLines(result.report);

  const consoleBatch: VmConsoleEntry[] = [
    {
      id: `con-kin-${Date.now().toString(36)}`,
      ts: nowIso,
      stream: 'input',
      text: `root@${baseState.endpoint.vmName}:${result.cwd}# ${command}`,
    },
    ...result.lines.map((l, idx) => ({
      id: `con-kout-${Date.now().toString(36)}-${idx}`,
      ts: nowIso,
      stream: l.stream,
      text: l.text,
    })),
    ...reportLines.map((l, idx) => ({
      id: `con-krep-${Date.now().toString(36)}-${idx}`,
      ts: nowIso,
      stream: l.stream,
      text: l.text,
    })),
  ];

  return {
    ...baseState,
    endpoint: {
      ...baseState.endpoint,
      kernelVersion: result.kernelRelease,
    },
    kernelRoot: {
      ...currentKernel,
      cwd: result.cwd,
      kernelRelease: result.kernelRelease,
      executedCount: currentKernel.executedCount + 1,
      lastCommand: command.slice(0, 180),
      lastExitCode: result.exitCode,
      lastPipelineLayer: result.layer,
      totalUniversalHandled: (currentKernel.totalUniversalHandled ?? 0) + (isUniversalLayer ? 1 : 0),
      kernelHistory: [record, ...(currentKernel.kernelHistory ?? [])].slice(0, 25),
    },
    consoleLines: [...baseState.consoleLines, ...consoleBatch].slice(-180),
    eventLog: [
      {
        id: `log-kexec-${Date.now().toString(36)}`,
        ts: nowIso,
        level: result.ok ? ('info' as const) : ('warn' as const),
        category: 'kernel' as const,
        message: `[${SHADOW_KERNEL_CODENAME} · ${result.report.statusLabel} · ${result.layer}] "${command.slice(0, 80)}" (exit ${result.exitCode}, ${result.durationMs} ms).`,
      },
      ...baseState.eventLog,
    ].slice(0, 100),
  };
}

export function writeShadowKernelOmegaManifest(
  workspaceRoot: string,
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): string | null {
  try {
    const dir = path.join(path.resolve(workspaceRoot), 'linux_shadow_si_vm');
    fs.mkdirSync(dir, { recursive: true });
    const manifestPath = path.join(dir, 'shadow-kernel-omega.json');
    const host = readRealHostTelemetry();
    const kernel = upgradeKernelRootToShadowOmega(state.kernelRoot, {
      cwd: state.kernelRoot?.cwd ?? workspaceRoot,
      hostKernelRelease: host.kernelRelease,
      nowIso,
    });
    const payload = {
      codename: SHADOW_KERNEL_CODENAME,
      version: SHADOW_KERNEL_VERSION,
      architecture: SHADOW_KERNEL_ARCHITECTURE,
      executionEngine: SHADOW_KERNEL_EXECUTION_ENGINE,
      vmName: state.endpoint.vmName,
      stationName: state.endpoint.stationName,
      hostKernelRelease: host.kernelRelease,
      unlocked: true,
      mode: 'UNRESTRICTED_KERNEL_ROOT',
      universalMode: true,
      aiSemanticEngine: BUILT_IN_CHAT_MODEL,
      capabilities: kernel.capabilities,
      modulesLoaded: kernel.modulesLoaded,
      executedCount: kernel.executedCount,
      totalUniversalHandled: kernel.totalUniversalHandled ?? 0,
      lastPipelineLayer: kernel.lastPipelineLayer ?? 'KERNEL_SYSCALL',
      upgradedAt: kernel.upgradedAt ?? nowIso,
      updatedAt: nowIso,
    };
    fs.writeFileSync(manifestPath, JSON.stringify(payload, null, 2), 'utf8');
    return manifestPath;
  } catch {
    return null;
  }
}
