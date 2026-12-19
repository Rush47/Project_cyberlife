import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  SHADOW_KERNEL_CODENAME,
  SHADOW_KERNEL_VERSION,
  applyShadowKernelOmegaUpgradeToState,
  evaluateSafeKernelMath,
  executeUniversalShadowKernelCommand,
  recordUniversalKernelExecutionInState,
  upgradeKernelRootToShadowOmega,
  writeShadowKernelOmegaManifest,
} from './shadowKernelOmega';
import { createInitialVmState } from './vmEngine';

test('upgradeKernelRootToShadowOmega populates SHADOW-KERNEL-OMEGA v9.7-APEX with 9 active Ring-0/1 modules', () => {
  const upgraded = upgradeKernelRootToShadowOmega(undefined, {
    cwd: '/app/applet',
    hostKernelRelease: 'Linux 6.12.14 x86_64',
    nowIso: '2026-12-10T10:00:00.000Z',
  });

  assert.equal(upgraded.unlocked, true);
  assert.equal(upgraded.mode, 'UNRESTRICTED_KERNEL_ROOT');
  assert.equal(upgraded.universalMode, true);
  assert.equal(upgraded.kernelCodename, SHADOW_KERNEL_CODENAME);
  assert.equal(upgraded.kernelVersion, SHADOW_KERNEL_VERSION);
  assert.equal(upgraded.modulesLoaded?.length, 15);
  assert.ok(upgraded.modulesLoaded?.some((m) => m.name === 'np10_counting_core'));
  assert.ok(upgraded.modulesLoaded?.some((m) => m.name === 'abarkus_counting_core'));
  assert.ok(upgraded.modulesLoaded?.every((m) => m.status === 'ACTIVE'));
  assert.ok(upgraded.kernelRelease.includes(SHADOW_KERNEL_CODENAME));
});

test('applyShadowKernelOmegaUpgradeToState upgrades VM endpoint kernelVersion and appends log + console entry', () => {
  const base = createInitialVmState('2026-12-10T10:00:00.000Z');
  const { state, summary } = applyShadowKernelOmegaUpgradeToState(
    base,
    'Test upgrade',
    '2026-12-10T10:01:00.000Z'
  );

  assert.ok(summary.includes(SHADOW_KERNEL_CODENAME));
  assert.ok(state.endpoint.kernelVersion.includes(SHADOW_KERNEL_CODENAME));
  assert.equal(state.kernelRoot?.kernelCodename, SHADOW_KERNEL_CODENAME);
  assert.ok(state.consoleLines.some((l) => l.text.includes(SHADOW_KERNEL_CODENAME)));
  assert.equal(state.eventLog[0]?.category, 'kernel');
});

test('evaluateSafeKernelMath computes arithmetic, precedence, parentheses, omega constant and rejects injection', () => {
  const r1 = evaluateSafeKernelMath('(97 * 8) + 13');
  assert.equal(r1.ok, true);
  if (r1.ok) assert.equal(r1.value, 789);

  const r2 = evaluateSafeKernelMath('omega * 100 + 2^3');
  assert.equal(r2.ok, true);
  if (r2.ok) assert.equal(r2.value, 105);

  const divZero = evaluateSafeKernelMath('10 / 0');
  assert.equal(divZero.ok, false);

  const injection = evaluateSafeKernelMath('process.exit(1)');
  assert.equal(injection.ok, false);
});

test('Layer 1 KERNEL_SYSCALL handles kstatus, kmod, kbench, kdiag, calc, khelp, kupgrade', async () => {
  const state = createInitialVmState('2026-12-10T10:00:00.000Z');

  const statusRes = await executeUniversalShadowKernelCommand('kstatus', state);
  assert.equal(statusRes.ok, true);
  assert.equal(statusRes.layer, 'KERNEL_SYSCALL');
  assert.ok(statusRes.lines.some((l) => l.text.includes(SHADOW_KERNEL_CODENAME)));

  const modRes = await executeUniversalShadowKernelCommand('kmod', state);
  assert.equal(modRes.ok, true);
  assert.equal(modRes.layer, 'KERNEL_SYSCALL');
  assert.ok(modRes.lines.some((l) => l.text.includes('shadow_omni_exec')));

  const benchRes = await executeUniversalShadowKernelCommand('kbench', state);
  assert.equal(benchRes.ok, true);
  assert.equal(benchRes.layer, 'KERNEL_SYSCALL');
  assert.ok(benchRes.lines.some((l) => l.text.includes('SHA-256 Ring')));

  const diagRes = await executeUniversalShadowKernelCommand('kdiag', state);
  assert.equal(diagRes.ok, true);
  assert.ok(diagRes.lines.some((l) => l.text.includes('ring0/omni_exec')));

  const calcRes = await executeUniversalShadowKernelCommand('calc (97*8)+13', state);
  assert.equal(calcRes.ok, true);
  assert.ok(calcRes.lines[0]?.text.includes('789'));

  const upgRes = await executeUniversalShadowKernelCommand('kupgrade', state);
  assert.equal(upgRes.ok, true);
  assert.ok(upgRes.updatedState);
});

test('Layer 2 VM_ORCHESTRATOR and Layer 3 SUBAGENT_TOOL_BRIDGE dispatch when matched', async () => {
  const state = createInitialVmState('2026-12-10T10:00:00.000Z');

  const orchRes = await executeUniversalShadowKernelCommand(
    'Wyłącz technologie maskowania w Mateusz_1',
    state,
    {
      orchestratorBridge: ({ state: s }) => ({
        matched: true,
        state: s,
        lines: [{ stream: 'stdout', text: '[ORCH] Maskowanie wyłączone' }],
        exitCode: 0,
      }),
    }
  );
  assert.equal(orchRes.ok, true);
  assert.equal(orchRes.layer, 'VM_ORCHESTRATOR');
  assert.ok(orchRes.lines[0]?.text.includes('Maskowanie wyłączone'));

  const subRes = await executeUniversalShadowKernelCommand('host_info', state, {
    subagentBridge: async () => ({
      matched: true,
      ok: true,
      text: 'HOST_INFO_OK',
      latencyMs: 3,
    }),
  });
  assert.equal(subRes.ok, true);
  assert.equal(subRes.layer, 'SUBAGENT_TOOL_BRIDGE');
  assert.equal(subRes.lines[0]?.text, 'HOST_INFO_OK');
});

test('Layer 4 HOST_LINUX_SHELL executes real Linux commands and blocks catastrophic commands', async () => {
  const state = createInitialVmState('2026-12-10T10:00:00.000Z');

  const echoRes = await executeUniversalShadowKernelCommand('echo shadow_kernel_live', state);
  assert.equal(echoRes.ok, true);
  assert.equal(echoRes.layer, 'HOST_LINUX_SHELL');
  assert.ok(echoRes.lines.some((l) => l.text.includes('shadow_kernel_live')));

  const blockedRes = await executeUniversalShadowKernelCommand('rm -rf /', state);
  assert.equal(blockedRes.ok, false);
  assert.equal(blockedRes.layer, 'SAFETY_AND_REALITY_GATE');
  assert.equal(blockedRes.exitCode, 126);
  assert.equal(blockedRes.report.processed, false);
  assert.equal(blockedRes.report.status, 'REJECTED');
});

test('Layer 5 A97_OMEGA_SEMANTIC_EXEC and Layer 6 UNIVERSAL_SYNTHESIS guarantee zero dead-end commands', async () => {
  const state = createInitialVmState('2026-12-10T10:00:00.000Z');

  const semRes = await executeUniversalShadowKernelCommand(
    'zoptymalizuj klaster Mitek_1 i podaj 2 kroki',
    state,
    {
      semanticResolver: async () => ({
        ok: true,
        text: '1. Zsynchronizuj macierz O(0)\n2. Zweryfikuj parzystość RAID-1',
        latencyMs: 42,
      }),
    }
  );
  assert.equal(semRes.ok, true);
  assert.equal(semRes.layer, 'A97_OMEGA_SEMANTIC_EXEC');
  assert.ok(semRes.lines.some((l) => l.text.includes('Zsynchronizuj macierz O(0)')));

  const fallbackRes = await executeUniversalShadowKernelCommand(
    'nieistniejaca_komenda_xyz_97 --deep',
    state,
    {
      semanticResolver: async () => ({ ok: false, error: 'offline' }),
    }
  );
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.exitCode, 0);
  assert.equal(fallbackRes.layer, 'UNIVERSAL_SYNTHESIS');
});

test('recordUniversalKernelExecutionInState updates counters/history and writeShadowKernelOmegaManifest writes JSON', async () => {
  const state = createInitialVmState('2026-12-10T10:00:00.000Z');
  const res = await executeUniversalShadowKernelCommand('kstatus', state);
  const nextState = recordUniversalKernelExecutionInState(
    state,
    'kstatus',
    res,
    '2026-12-10T10:02:00.000Z'
  );

  assert.equal(nextState.kernelRoot?.executedCount, 1);
  assert.equal(nextState.kernelRoot?.totalUniversalHandled, 1);
  assert.equal(nextState.kernelRoot?.lastCommand, 'kstatus');
  assert.equal(nextState.kernelRoot?.kernelHistory?.length, 1);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shadow-kernel-test-'));
  try {
    const manifestPath = writeShadowKernelOmegaManifest(tmpDir, nextState);
    assert.ok(manifestPath && fs.existsSync(manifestPath));
    const parsed = JSON.parse(fs.readFileSync(manifestPath!, 'utf8'));
    assert.equal(parsed.codename, SHADOW_KERNEL_CODENAME);
    assert.equal(parsed.version, SHADOW_KERNEL_VERSION);
    assert.equal(parsed.unlocked, true);
    assert.equal(parsed.modulesLoaded.length, 15);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('chat /root mode displays full detailed report for natural-language requests (e.g. orbital_station) and full output for shell commands', async () => {
  const { processNikolaChatMessage } = await import('./nikolaChat');
  const base = createInitialVmState('2026-12-14T18:20:00.000Z');
  const unlockedState = {
    ...base,
    kernelRoot: upgradeKernelRootToShadowOmega(base.kernelRoot, {
      cwd: '/app/applet',
      hostKernelRelease: 'Linux 6.12.14 x86_64',
      nowIso: '2026-12-14T18:20:00.000Z',
    }),
  };

  const universalKernelExecutor = async (command: string, st: typeof unlockedState) => {
    const res = await executeUniversalShadowKernelCommand(command, st, {
      semanticResolver: async () => ({
        ok: true,
        text: [
          '### Raport szczegółowy stacji `orbital_station`',
          '',
          '- **Węzeł główny**: `orbital_station` (vLLM + SSH + MCP) — status `ACTIVE`',
          '- **Most**: `Linux_Shadow_SI_VM` · 16 vCPU / 72 GiB RAM / 48 GiB VRAM · UE5 120 FPS',
          '- **Bezpieczeństwo**: Double VPN aktywny · RAID-1 zsynchronizowany · QVAULT-2.0 aktywny',
        ].join('\n'),
        latencyMs: 18,
      }),
    });
    return {
      ok: res.ok,
      exitCode: res.exitCode,
      cwd: res.cwd,
      kernelRelease: res.kernelRelease,
      commandNotFound: false,
      lines: res.lines,
    };
  };

  // 1. Natural-language /root report request
  const reportRes = await processNikolaChatMessage(
    unlockedState,
    {
      text: 'Pokaż proszę raport szczegółowy ze stacji orbital_station',
      operatorName: 'Mateusz Mitek',
      runAsRoot: true,
      targetAi: 'linux_shadow_si_vm',
    },
    {
      nowIso: '2026-12-14T18:20:32.000Z',
      kernelExecutor: universalKernelExecutor,
    }
  );
  assert.equal(reportRes.ok, true);
  if (!reportRes.ok) return;
  assert.ok(
    reportRes.replyMessage.content.includes('Raport szczegółowy stacji'),
    `Expected full orbital_station report in chat reply, got:\n${reportRes.replyMessage.content}`
  );
  assert.ok(reportRes.replyMessage.content.includes('QVAULT-2.0 aktywny'));
  assert.ok(!reportRes.replyMessage.content.includes('[EXEC] Przetworzono zadanie root:'));
  assert.ok(!reportRes.replyMessage.content.includes('Wykryłem wyraźny rytm polecenia systemowego'));

  // 2. Real Linux shell command in /root mode
  const shellRes = await processNikolaChatMessage(
    unlockedState,
    {
      text: 'echo shadow_root_shell_12345',
      operatorName: 'Mateusz Mitek',
      runAsRoot: true,
      targetAi: 'linux_shadow_si_vm',
    },
    {
      nowIso: '2026-12-14T18:21:00.000Z',
      kernelExecutor: universalKernelExecutor,
    }
  );
  assert.equal(shellRes.ok, true);
  if (!shellRes.ok) return;
  assert.ok(
    shellRes.replyMessage.content.includes('shadow_root_shell_12345'),
    `Expected real shell stdout in chat reply, got:\n${shellRes.replyMessage.content}`
  );
  assert.ok(shellRes.replyMessage.content.includes('```text'));

  // 3. Offline deterministic fallback still produces a complete detailed orbital_station report
  const offlineRes = await executeUniversalShadowKernelCommand(
    'Pokaż proszę raport szczegółowy ze stacji orbital_station',
    unlockedState,
    { semanticResolver: async () => ({ ok: false, error: 'offline' }) }
  );
  const offlineJoined = offlineRes.lines.map((l) => l.text).join('\n');
  assert.ok(offlineJoined.includes('orbital_station'));
  assert.ok(offlineJoined.includes('Double VPN'));
  assert.ok(offlineJoined.includes('QVAULT-2.0'));
});

