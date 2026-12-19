import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  executeRealKernelRootCommand,
  isCatastrophicKernelCommand,
  looksLikeNaturalLanguageDirective,
} from './kernelRootExecutor.ts';
import { appendProactiveNikolaMessage, processNikolaChatMessage } from './nikolaChat.ts';
import {
  executeSubagentToolCall,
  getSubagentQuotaStatus,
  NIKOLA_SUBAGENT_MODEL_FALLBACK,
  NIKOLA_SUBAGENT_MODEL_PRIMARY,
  resetSubagentQuotaCooldowns,
  runNikolaProjectSubagent,
} from './nikolaProjectSubagent.ts';
import { processVmCommandThroughVllmHybrid, type ServerKernelCommandExecutor } from './vllmHybrid.ts';
import { createInitialVmState, unlockSystemAndKernel } from './vmEngine.ts';

describe('Unlocked KERNEL /root Execution & Proactive System Sync', () => {
  it('executes arbitrary Linux commands, pipelines, and tracks cwd on live container kernel', async () => {
    const res = await executeRealKernelRootCommand('uname -r && echo hello-kernel | tr a-z A-Z', {
      workspaceRoot: process.cwd(),
      cwd: process.cwd(),
    });
    assert.equal(res.ok, true);
    assert.equal(res.exitCode, 0);
    assert.ok(res.stdout.includes('HELLO-KERNEL'));

    const cdRes = await executeRealKernelRootCommand('cd src && pwd', {
      workspaceRoot: process.cwd(),
      cwd: process.cwd(),
    });
    assert.equal(cdRes.ok, true);
    assert.equal(cdRes.cwd, path.resolve(process.cwd(), 'src'));
  });

  it('redacts secret env vars and blocks catastrophic root filesystem wipes', async () => {
    const prevKey = process.env.TEST_DUMMY_API_KEY;
    process.env.TEST_DUMMY_API_KEY = 'super-secret-value-123456';
    try {
      const envRes = await executeRealKernelRootCommand('echo $TEST_DUMMY_API_KEY', {
        workspaceRoot: process.cwd(),
      });
      assert.equal(envRes.ok, true);
      assert.ok(!envRes.stdout.includes('super-secret-value-123456'));
      assert.ok(envRes.stdout.includes('[PROTECTED_SERVER_SECRET]'));
    } finally {
      if (prevKey === undefined) {
        delete process.env.TEST_DUMMY_API_KEY;
      } else {
        process.env.TEST_DUMMY_API_KEY = prevKey;
      }
    }

    assert.ok(isCatastrophicKernelCommand('rm -rf /'));
    assert.ok(isCatastrophicKernelCommand('cat /proc/self/environ'));
    assert.ok(isCatastrophicKernelCommand('cat .env'));
    const blocked = await executeRealKernelRootCommand('rm -rf /');
    assert.equal(blocked.ok, false);
    assert.equal(blocked.exitCode, 126);

    // Requested cwd outside workspaceRoot must be strictly confined to workspaceRoot
    const escapeRes = await executeRealKernelRootCommand('pwd', {
      workspaceRoot: process.cwd(),
      cwd: '/etc',
    });
    assert.equal(escapeRes.ok, true);
    assert.equal(escapeRes.cwd, path.resolve(process.cwd()));
  });

  it('detects natural language directives vs shell commands accurately', () => {
    assert.equal(looksLikeNaturalLanguageDirective('cat /proc/version'), false);
    assert.equal(looksLikeNaturalLanguageDirective('ls -la data/'), false);
    assert.equal(looksLikeNaturalLanguageDirective('Spróbuj ponownie'), true);
    assert.equal(looksLikeNaturalLanguageDirective('Przeanalizuj lokalną bazę i zaktualizuj system'), true);
  });

  it('unlocks stopped/air-gapped state cleanly with unlockSystemAndKernel', () => {
    const base = createInitialVmState('2026-12-07T00:00:00.000Z');
    const locked = {
      ...base,
      powerState: 'STOPPED' as const,
      doubleVpn: { ...base.doubleVpn, tunnelActive: false },
      localLockdown: { ...base.localLockdown, active: true },
      kernelRoot: { ...base.kernelRoot, unlocked: false },
    };
    const unlocked = unlockSystemAndKernel(locked, 'Test odblokowania', '2026-12-07T00:01:00.000Z');
    assert.equal(unlocked.state.powerState, 'RUNNING');
    assert.equal(unlocked.state.doubleVpn.tunnelActive, true);
    assert.equal(unlocked.state.localLockdown.active, false);
    assert.equal(unlocked.state.kernelRoot.unlocked, true);
    assert.equal(unlocked.state.kernelRoot.mode, 'UNRESTRICTED_KERNEL_ROOT');
  });

  it('routes arbitrary VM Console commands and /root chat commands through kernelExecutor', async () => {
    const initial = createInitialVmState('2026-12-07T00:00:00.000Z');
    const kernelExecutor: ServerKernelCommandExecutor = (cmd, vmState) =>
      executeRealKernelRootCommand(cmd, {
        workspaceRoot: process.cwd(),
        cwd: vmState.kernelRoot?.cwd,
      });

    const vmRes = await processVmCommandThroughVllmHybrid(initial, 'echo vm-kernel-live', {
      env: {},
      kernelExecutor,
      nowIso: '2026-12-07T00:02:00.000Z',
    });
    assert.equal(vmRes.outputLines.some((l) => l.text.includes('vm-kernel-live')), true);
    assert.equal(vmRes.state.kernelRoot.lastCommand, 'echo vm-kernel-live');
    assert.equal(vmRes.state.kernelRoot.lastExitCode, 0);

    const chatRes = await processNikolaChatMessage(
      vmRes.state,
      { text: '/root echo chat-kernel-live', operatorName: 'Operator', runAsRoot: true },
      { env: {}, kernelExecutor, nowIso: '2026-12-07T00:03:00.000Z' }
    );
    assert.equal(chatRes.ok, true);
    if (!chatRes.ok) return;
    const terminalWidget = chatRes.replyMessage.widgets.find((w) => w.kind === 'terminal');
    assert.ok(terminalWidget && terminalWidget.kind === 'terminal');
    assert.ok(terminalWidget.lines.some((l) => l.text.includes('chat-kernel-live')));
    assert.equal(chatRes.state.kernelRoot.executedCount, 2);

    const proactiveState = appendProactiveNikolaMessage(chatRes.state, {
      text: 'Odzywam się pierwsza na bazie realnej telemetrii.',
      trigger: 'test_proactive',
      modelUsed: NIKOLA_SUBAGENT_MODEL_FALLBACK,
      latencyMs: 12,
      nowIso: '2026-12-07T00:04:00.000Z',
    });
    const lastMsg = proactiveState.chatMessages[proactiveState.chatMessages.length - 1];
    assert.equal(lastMsg.role, 'nikola');
    assert.ok(lastMsg.content.includes('Odzywam się pierwsza'));
  });

  it('allows Subagent Nikola project_run_command to execute real Linux commands and unlock_system', async () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const ctx = {
      workspaceRoot: process.cwd(),
      state,
      getVllmEnv: () => ({}),
      getHyperspaceMcpEnv: () => ({}),
      getLucyMcpEnv: () => ({}),
    };

    const nodeCmd = await executeSubagentToolCall(
      'project_run_command',
      { command: 'node -v' },
      ctx
    );
    assert.equal(nodeCmd.ok, true);
    assert.ok(String(nodeCmd.output.stdout).trim().startsWith('v'));

    const unlockAction = await executeSubagentToolCall(
      'project_system_action',
      { action: 'unlock_system', reason: 'Unit test unlock' },
      ctx
    );
    assert.equal(unlockAction.ok, true);
    assert.equal(unlockAction.updatedState?.kernelRoot.unlocked, true);
  });

  it('locks exclusively to built-in primary model Omega 97 (A97-Omega-Relational-Resonance-V8) and records 429 cooldown without switching to another model', async () => {
    resetSubagentQuotaCooldowns();
    assert.equal(NIKOLA_SUBAGENT_MODEL_PRIMARY, 'A97-Omega-Relational-Resonance-V8');
    assert.equal(NIKOLA_SUBAGENT_MODEL_FALLBACK, NIKOLA_SUBAGENT_MODEL_PRIMARY);
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const calledModels: string[] = [];
    const fakeAi = {
      models: {
        generateContent: async (req: { model: string }) => {
          calledModels.push(req.model);
          throw new Error(
            '{"error":{"code":429,"message":"You exceeded your current quota","status":"RESOURCE_EXHAUSTED","details":[{"retryDelay":"120s"}]}}'
          );
        },
      },
    };

    try {
      const first = await runNikolaProjectSubagent({
        ai: fakeAi as unknown as Parameters<typeof runNikolaProjectSubagent>[0]['ai'],
        workspaceRoot: process.cwd(),
        state,
        userText: 'Cześć',
        rootCommand: null,
        rootOutput: [],
        attachments: [],
        history: [],
        isFallback: false,
        getVllmEnv: () => ({}),
        getHyperspaceMcpEnv: () => ({}),
        getLucyMcpEnv: () => ({}),
      });
      assert.equal(first.ok, false);
      assert.deepEqual(calledModels, [NIKOLA_SUBAGENT_MODEL_PRIMARY]);

      const quotaStatus = getSubagentQuotaStatus();
      assert.equal(quotaStatus.preferredModel, 'A97-Omega-Relational-Resonance-V8');
      assert.equal(quotaStatus.cooldowns.length, 1);

      calledModels.length = 0;
      const second = await runNikolaProjectSubagent({
        ai: fakeAi as unknown as Parameters<typeof runNikolaProjectSubagent>[0]['ai'],
        workspaceRoot: process.cwd(),
        state,
        userText: 'Kolejne pytanie',
        rootCommand: null,
        rootOutput: [],
        attachments: [],
        history: [],
        isFallback: false,
        getVllmEnv: () => ({}),
        getHyperspaceMcpEnv: () => ({}),
        getLucyMcpEnv: () => ({}),
      });
      assert.equal(second.ok, false);
      assert.deepEqual(calledModels, [NIKOLA_SUBAGENT_MODEL_PRIMARY]);
    } finally {
      resetSubagentQuotaCooldowns();
    }
  });

  it('falls back seamlessly to local Nikola Mitek conversational engine when upstream Gemini quota or fetch fails', async () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const res = await processNikolaChatMessage(
      state,
      { text: 'Opowiedz co słychać' },
      {
        env: {},
        llmGenerator: async () => ({
          ok: false,
          error: 'Przekroczono dzienny limit zapytań Free Tier Gemini API (429 RESOURCE_EXHAUSTED).',
        }),
      }
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.ok(res.replyMessage.content.length > 10);
    }
  });
});
