import type {
  CommandExecutionReport,
  CommandExecutionStatus,
  ConsoleStreamKind,
  KernelPipelineLayer,
} from '../types/transmission';

export interface CommandFeasibilityCheck {
  allowed: boolean;
  code: 'OK' | 'ILLEGAL_SUBSTANCE_OR_HARM' | 'PHYSICALLY_IMPOSSIBLE_OUT_OF_SCOPE' | 'CATASTROPHIC_HOST_COMMAND';
  reason?: string;
  guidance?: string;
}

const CATASTROPHIC_HOST_RE = [
  /(^|[;&|]\s*)rm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)\s+\/(\s|$|\*)/,
  /(^|[;&|]\s*)(mkfs(\.[a-z0-9]+)?|fdisk|parted|wipefs)\b/,
  /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/,
  /(^|[;&|]\s*)dd\s+.*\bof=\/dev\/(sd|nvme|vd|hd|xvd)/,
];

/**
 * Evaluates kernel and /root commands cleanly: full command unlock with zero artificial content/topic filters,
 * blocking only empty strings or catastrophic OS disk-wipe / fork-bomb commands.
 */
export function evaluateCommandFeasibilityAndSafety(rawCommand: string): CommandFeasibilityCheck {
  const trimmed = rawCommand.replace(/^\/root\s+/i, '').trim();
  if (!trimmed) {
    return {
      allowed: false,
      code: 'PHYSICALLY_IMPOSSIBLE_OUT_OF_SCOPE',
      reason: 'Polecenie jest puste — brak instrukcji do przetworzenia.',
    };
  }

  for (const re of CATASTROPHIC_HOST_RE) {
    if (re.test(trimmed)) {
      return {
        allowed: false,
        code: 'CATASTROPHIC_HOST_COMMAND',
        reason:
          'Zablokowano przez ochronę hosta: polecenie mogłoby nieodwracalnie usunąć główny system plików lub partycję blokową.',
        guidance: 'Użyj bezpiecznych poleceń diagnostycznych lub operacji w katalogu roboczym projektu.',
      };
    }
  }

  return { allowed: true, code: 'OK' };
}

export const PIPELINE_LAYER_POLISH_LABELS: Record<KernelPipelineLayer, string> = {
  KERNEL_SYSCALL: 'Warstwa 1 · Ring-0 Syscall (SHADOW-KERNEL-OMEGA v10.0-SOVEREIGN)',
  VM_ORCHESTRATOR: 'Warstwa 2 · Orkiestrator VM (Linux_Shadow_SI_VM @ Mitek_1)',
  SUBAGENT_TOOL_BRIDGE: 'Warstwa 3 · Subagent AI Studio (Narzędzia Projektu)',
  HOST_LINUX_SHELL: 'Warstwa 4 · Powłoka Linux Hosta (POSIX/bash)',
  A97_OMEGA_SEMANTIC_EXEC: 'Warstwa 5 · Interpreter Semantyczny A97-Omega V8',
  UNIVERSAL_SYNTHESIS: 'Warstwa 6 · Bezpośrednie Wykonanie Sovereign v10',
  SAFETY_AND_REALITY_GATE: 'Bramka Integralności Hosta (Ochrona Dysku /dev/*)',
};

export function statusToPolishLabel(status: CommandExecutionStatus): string {
  switch (status) {
    case 'EXECUTED':
      return 'PRZETWORZONO POMYŚLNIE';
    case 'PARTIAL':
      return 'PRZETWORZONO CZĘŚCIOWO';
    case 'REJECTED':
      return 'ODRZUCONO (NIE PRZETWORZONO)';
    case 'FAILED':
      return 'BŁĄD WYKONANIA';
  }
}

export interface BuildReportInput {
  command: string;
  processed: boolean;
  status: CommandExecutionStatus;
  layer: KernelPipelineLayer;
  handler: string;
  exitCode: number;
  durationMs: number;
  howProcessed: string;
  steps: string[];
  stateChanges?: string[];
  rejectionReason?: string;
  outputPreview?: string;
  nowIso?: string;
}

export function buildDetailedCommandExecutionReport(
  input: BuildReportInput
): CommandExecutionReport {
  const ts = input.nowIso ?? new Date().toISOString();
  const stateChanges =
    input.stateChanges && input.stateChanges.length > 0
      ? input.stateChanges
      : ['Brak modyfikacji stanu trwałego (operacja odczytowa lub zatrzymana przed zapisem).'];

  return {
    reportId: `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    ts,
    command: input.command.slice(0, 220),
    processed: input.processed,
    status: input.status,
    statusLabel: statusToPolishLabel(input.status),
    layer: input.layer,
    layerLabel: PIPELINE_LAYER_POLISH_LABELS[input.layer] ?? input.layer,
    handler: input.handler,
    exitCode: input.exitCode,
    durationMs: Math.max(1, Math.round(input.durationMs)),
    howProcessed: input.howProcessed,
    steps: input.steps,
    stateChanges,
    rejectionReason: input.rejectionReason,
    outputPreview: (input.outputPreview ?? '').slice(0, 260),
  };
}

export function formatExecutionReportConsoleLines(
  report: CommandExecutionReport
): Array<{ stream: ConsoleStreamKind; text: string }> {
  const stream: ConsoleStreamKind =
    report.status === 'EXECUTED' || report.status === 'PARTIAL' ? 'system' : 'stderr';
  const lines: Array<{ stream: ConsoleStreamKind; text: string }> = [
    {
      stream,
      text: `━━ RAPORT WYKONANIA [${report.reportId}] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    },
    {
      stream,
      text: `  Czy przetworzono : ${report.processed ? 'TAK' : 'NIE'} (${report.statusLabel}) · exit ${report.exitCode} · ${report.durationMs} ms`,
    },
    {
      stream: 'stdout',
      text: `  Warstwa / Handler: ${report.layerLabel} [${report.handler}]`,
    },
    {
      stream: 'stdout',
      text: `  Jak przetworzono : ${report.howProcessed}`,
    },
    ...report.steps.map((step, i) => ({
      stream: (report.processed ? 'stdout' : 'stderr') as ConsoleStreamKind,
      text: `    ${i + 1}. ${step}`,
    })),
    {
      stream: 'stdout',
      text: `  Zmiany w stanie  : ${report.stateChanges.join(' | ')}`,
    },
  ];
  if (report.rejectionReason) {
    lines.push({
      stream: 'stderr',
      text: `  Powód odrzucenia : ${report.rejectionReason}`,
    });
  }
  lines.push({
    stream,
    text: `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
  });
  return lines;
}

export function formatExecutionReportMarkdown(report: CommandExecutionReport): string {
  const statusIcon =
    report.status === 'EXECUTED'
      ? '✅'
      : report.status === 'PARTIAL'
        ? '⚠️'
        : '⛔';
  const lines: string[] = [
    `${statusIcon} **Raport wykonania polecenia:** \`${report.command}\``,
    `- **Czy przetworzono:** ${report.processed ? '**TAK**' : '**NIE**'} — ${report.statusLabel} (kod wyjścia: \`${report.exitCode}\`, czas: \`${report.durationMs} ms\`)`,
    `- **Jak przetworzono:** ${report.howProcessed} (*${report.layerLabel}*, handler: \`${report.handler}\`)`,
    `- **Etapy:** ${report.steps.map((s, idx) => `${idx + 1}) ${s}`).join(' → ')}`,
    `- **Zmiany w stanie:** ${report.stateChanges.join('; ')}`,
  ];
  if (report.rejectionReason) {
    lines.push(`- **Powód odrzucenia:** ${report.rejectionReason}`);
  }
  return lines.join('\n');
}
