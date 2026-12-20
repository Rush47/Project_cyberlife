import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  LINUX_VM_SUBAGENT_ID,
  executeSubagentToolCall,
  isAllowedWriteRelativePath,
  resolveSafeProjectPath,
  runNikolaProjectSubagent,
} from './nikolaProjectSubagent.ts';
import { createInitialVmState } from './vmEngine.ts';

function makeTempWorkspace(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nikola-subagent-test-'));
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"test-proj"}\n', 'utf8');
  fs.writeFileSync(path.join(dir, '.env'), 'SECRET_KEY=topsecret\n', 'utf8');
  fs.writeFileSync(
    path.join(dir, 'src', 'hello.ts'),
    'export const greeting = "Witaj w AI Studio";\n',
    'utf8'
  );
  return dir;
}

describe('Nikola AI Studio Project Subagent Tools & Security Boundaries', () => {
  it('reports cached GitHub status without scheduling sync or changing the state', async () => {
    const { resolveSubagentIntentFallback } = await import('./nikolaProjectSubagent.ts');
    const ws = makeTempWorkspace();
    try {
      const initial = createInitialVmState();
      const state = {
        ...initial,
        githubSync: { ...initial.githubSync, syncPhase: 'FAILED' as const, autoSyncOnSystemSync: false },
      };
      const ctx = { workspaceRoot: ws, state, getVllmEnv: () => ({}), getHyperspaceMcpEnv: () => ({}), getLucyMcpEnv: () => ({}) };
      const before = structuredClone(state);
      const direct = await executeSubagentToolCall('project_system_action', { action: 'github_status' }, ctx);
      assert.equal(direct.ok, true);
      assert.equal(direct.needsGithubSync, undefined);
      assert.equal(direct.updatedState, undefined);
      assert.match(direct.outputPreview, /brak potwierdzonego/);
      const result = await resolveSubagentIntentFallback('Sprawdź status synchronizacji GitHub', ctx);
      assert.ok(result.ok);
      assert.ok(!result.needsGithubSync);
      assert.deepEqual(result.updatedState, before);
      const confirmed = { ...state, githubSync: {
        ...state.githubSync, syncPhase: 'SYNCED_REMOTE' as const,
        remoteHeadSha: 'deadbee', lastRemoteConfirmedAt: '2026-12-19T17:00:00.000Z',
      } };
      const cached = await executeSubagentToolCall('project_system_action', { action: 'github_status' }, { ...ctx, state: confirmed });
      assert.match(cached.outputPreview, /deadbee.*bez sprawdzania na żywo/);
      const other = { ...confirmed, githubSync: { ...confirmed.githubSync, branch: 'old-branch' } };
      const mismatch = await executeSubagentToolCall('project_system_action', { action: 'github_status' }, { ...ctx, state: other });
      assert.match(mismatch.outputPreview, /brak potwierdzonego/);
    } finally { fs.rmSync(ws, { recursive: true, force: true }); }
  });

  it('blocks path traversal and sensitive files (.env, keys, .git, node_modules)', () => {
    const ws = makeTempWorkspace();
    try {
      assert.equal(resolveSafeProjectPath(ws, '../etc/passwd').ok, false);
      assert.equal(resolveSafeProjectPath(ws, '.env').ok, false);
      assert.equal(resolveSafeProjectPath(ws, '.env.local').ok, false);
      assert.equal(resolveSafeProjectPath(ws, 'certs/server.key').ok, false);
      assert.equal(resolveSafeProjectPath(ws, 'node_modules/pkg/index.js').ok, false);
      assert.equal(resolveSafeProjectPath(ws, 'src/hello.ts').ok, true);

      assert.equal(isAllowedWriteRelativePath('src/newFile.ts'), true);
      assert.equal(isAllowedWriteRelativePath('docs/notes.md'), true);
      assert.equal(isAllowedWriteRelativePath('README.md'), true);
      assert.equal(isAllowedWriteRelativePath('server.ts'), false);
      assert.equal(isAllowedWriteRelativePath('package.json'), false);
      assert.equal(isAllowedWriteRelativePath('.env'), false);
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('lists, reads, searches, and writes real workspace files safely while hiding .env', async () => {
    const ws = makeTempWorkspace();
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const ctx = {
      workspaceRoot: ws,
      state,
      getVllmEnv: () => ({}),
      getHyperspaceMcpEnv: () => ({}),
      getLucyMcpEnv: () => ({}),
    };

    try {
      const listRes = await executeSubagentToolCall('project_list_files', { recursive: true }, ctx);
      assert.equal(listRes.ok, true);
      const entries = listRes.output.entries as Array<{ path: string }>;
      assert.ok(entries.some((e) => e.path === 'src/hello.ts'));
      assert.ok(!entries.some((e) => e.path.includes('.env')));

      const readRes = await executeSubagentToolCall(
        'project_read_file',
        { filePath: 'src/hello.ts' },
        ctx
      );
      assert.equal(readRes.ok, true);
      assert.ok(String(readRes.output.content).includes('Witaj w AI Studio'));

      const envRead = await executeSubagentToolCall(
        'project_read_file',
        { filePath: '.env' },
        ctx
      );
      assert.equal(envRead.ok, false);

      const searchRes = await executeSubagentToolCall(
        'project_search_code',
        { query: 'AI Studio' },
        ctx
      );
      assert.equal(searchRes.ok, true);
      assert.equal(searchRes.output.matchCount, 1);

      const writeOk = await executeSubagentToolCall(
        'project_write_file',
        { filePath: 'docs/subagent-report.md', content: '# Raport\nOK\n' },
        ctx
      );
      assert.equal(writeOk.ok, true);
      assert.equal(
        fs.readFileSync(path.join(ws, 'docs', 'subagent-report.md'), 'utf8'),
        '# Raport\nOK\n'
      );

      const writeDenied = await executeSubagentToolCall(
        'project_write_file',
        { filePath: 'package.json', content: '{}' },
        ctx
      );
      assert.equal(writeDenied.ok, false);
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('enforces command allowlist and executes real host_info & live system actions', async () => {
    const ws = makeTempWorkspace();
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const ctx = {
      workspaceRoot: ws,
      state,
      getVllmEnv: () => ({}),
      getHyperspaceMcpEnv: () => ({}),
      getLucyMcpEnv: () => ({}),
    };

    try {
      const blockedCmd = await executeSubagentToolCall(
        'project_run_command',
        { command: 'rm -rf /' },
        ctx
      );
      assert.equal(blockedCmd.ok, false);

      const hostCmd = await executeSubagentToolCall(
        'project_run_command',
        { command: 'host_info' },
        ctx
      );
      assert.equal(hostCmd.ok, true);
      assert.ok(String(hostCmd.output.stdout).includes('nodeVersion'));

      const liveStateRes = await executeSubagentToolCall(
        'project_system_action',
        { action: 'get_live_state' },
        ctx
      );
      assert.equal(liveStateRes.ok, true);
      assert.equal(
        (liveStateRes.output.hyperspace as { transmissionsCount: number }).transmissionsCount,
        0
      );

      const lockdownRes = await executeSubagentToolCall(
        'project_system_action',
        { action: 'toggle_local_lockdown', lockdownActive: true },
        ctx
      );
      assert.equal(lockdownRes.ok, true);
      assert.equal(lockdownRes.updatedState?.localLockdown.active, true);

      // Direct command processor for Subagent Nikola Mitek
      const { runNikolaSubagentDirectCommand } = await import('./nikolaProjectSubagent.ts');
      const lsRes = await runNikolaSubagentDirectCommand('ls src', ctx);
      assert.equal(lsRes.matched, true);
      assert.equal(lsRes.ok, true);
      assert.ok(lsRes.text.includes('src/hello.ts'));
      assert.equal(lsRes.toolCalls[0].toolName, 'project_list_files');

      const readRes = await runNikolaSubagentDirectCommand('read src/hello.ts', ctx);
      assert.equal(readRes.matched, true);
      assert.equal(readRes.ok, true);
      assert.ok(readRes.text.includes('Witaj w AI Studio'));

      const envBlocked = await runNikolaSubagentDirectCommand('read .env', ctx);
      assert.equal(envBlocked.matched, true);
      assert.equal(envBlocked.ok, false);

      const searchRes = await runNikolaSubagentDirectCommand('search AI Studio', ctx);
      assert.equal(searchRes.matched, true);
      assert.equal(searchRes.ok, true);
      assert.ok(searchRes.text.includes('src/hello.ts'));

      const syncRes = await runNikolaSubagentDirectCommand('sync_system', ctx);
      assert.equal(syncRes.matched, true);
      assert.equal(syncRes.ok, true);
      assert.equal(syncRes.updatedState.hyperspace.earthModule?.relayCallsign, 'EARTH-MOD-01');

      const alarmRes = await runNikolaSubagentDirectCommand('alarm Test SOS z subagenta', {
        ...ctx,
        state: syncRes.updatedState,
      });
      assert.equal(alarmRes.matched, true);
      assert.equal(alarmRes.ok, true);
      assert.ok(alarmRes.text.includes('ALARM GLOBALNY'));
      assert.equal(alarmRes.updatedState.hyperspace.earthModule?.emergencyBroadcastsSent, 1);

      // Subagent AEGIS-2 direct audit & key reports commands
      const auditRes = await runNikolaSubagentDirectCommand('audit_aegis', ctx);
      assert.equal(auditRes.matched, true);
      assert.equal(auditRes.ok, true);
      assert.ok(auditRes.text.includes('AEGIS-2'));
      assert.ok(auditRes.text.includes('AUDITED_BREAK_GLASS_ONLY'));

      const connectedState = {
        ...syncRes.updatedState,
        hyperspace: {
          ...syncRes.updatedState.hyperspace,
          channelActive: true,
          liveSourceConnected: true,
        },
        fleet: {
          ...syncRes.updatedState.fleet,
          assets: [
            {
              id: 'ship-mitek-1',
              name: 'Mitek_1',
              callsign: 'MITEK-1',
            },
          ] as typeof syncRes.updatedState.fleet.assets,
        },
      };
      const reportsRes = await runNikolaSubagentDirectCommand('poll_reports', {
        ...ctx,
        state: connectedState,
      });
      assert.equal(reportsRes.matched, true);
      assert.equal(reportsRes.ok, true);
      assert.ok(reportsRes.text.includes('Raporty operacyjne'));

      // Subagent AEGIS-2 LLM agentId stamping
      const { AEGIS2_SUBAGENT_ID, runNikolaProjectSubagent } = await import(
        './nikolaProjectSubagent.ts'
      );
      let capturedSystemInstruction = '';
      const mockAi = {
        models: {
          generateContent: async (req: { config?: { systemInstruction?: string } }) => {
            capturedSystemInstruction = String(req.config?.systemInstruction ?? '');
            return {
              text: 'Subagent AEGIS-2 potwierdza gotowość operacyjną w projekcie AI Studio.',
              functionCalls: undefined,
              candidates: [],
            };
          },
        },
      };
      const aegisRes = await runNikolaProjectSubagent({
        ai: mockAi as never,
        agentId: 'aegis2',
        workspaceRoot: ws,
        state,
        userText: 'Sprawdź gotowość AEGIS-2',
        rootCommand: null,
        rootOutput: [],
        attachments: [],
        history: [],
        isFallback: false,
        forceTools: true,
        getVllmEnv: () => ({}),
        getHyperspaceMcpEnv: () => ({}),
        getLucyMcpEnv: () => ({}),
      });
      assert.equal(aegisRes.ok, true);
      if (aegisRes.ok) {
        assert.equal(aegisRes.subagentMeta.subagentId, AEGIS2_SUBAGENT_ID);
        assert.ok(capturedSystemInstruction.includes('Subagent AEGIS-2'));
        assert.ok(capturedSystemInstruction.includes('AUDITED_BREAK_GLASS_ONLY'));
      }
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('connects Subagent AEGIS-2 to read-only host diagnostics, lint allowlist, [DIR] formatting, and vault actions while keeping kernelRoot RESTRICTED', async () => {
    const ws = makeTempWorkspace();
    const crypto = await import('node:crypto');
    const {
      ALLOWED_PROJECT_COMMANDS,
      isAuditedAegisReadOnlyCommand,
      runNikolaSubagentDirectCommand,
    } = await import('./nikolaProjectSubagent.ts');
    const { createInitialAegisSecurityAuditState } = await import('./aegisSecurityAudit.ts');

    const baseState = createInitialVmState('2026-12-07T00:00:00.000Z');
    const purgedState = {
      ...baseState,
      securityAudit: createInitialAegisSecurityAuditState('2026-12-07T00:00:00.000Z'),
    };
    const vaultMasterSecret = crypto.randomBytes(32);
    const aegisCtx = {
      workspaceRoot: ws,
      state: purgedState,
      agentId: 'aegis2' as const,
      vaultMasterSecret,
      getVllmEnv: () => ({}),
      getHyperspaceMcpEnv: () => ({}),
      getLucyMcpEnv: () => ({}),
    };

    try {
      assert.ok(ALLOWED_PROJECT_COMMANDS.includes('lint'));
      assert.equal(isAuditedAegisReadOnlyCommand('uname -a', ws), true);
      assert.equal(isAuditedAegisReadOnlyCommand('ls -la src', ws), true);
      assert.equal(isAuditedAegisReadOnlyCommand('ls ../', ws), false);
      assert.equal(isAuditedAegisReadOnlyCommand('rm -rf /', ws), false);
      assert.equal(isAuditedAegisReadOnlyCommand('touch x && whoami', ws), false);

      // [DIR] formatting fix on root listing
      const rootList = await runNikolaSubagentDirectCommand('ls', aegisCtx);
      assert.equal(rootList.matched, true);
      assert.equal(rootList.ok, true);
      assert.ok(rootList.text.includes('[DIR] src/'));

      // Read-only diagnostic runs via AEGIS-2 even with RESTRICTED kernelRoot
      const unameRes = await runNikolaSubagentDirectCommand('@aegis-2 uname -a', aegisCtx);
      assert.equal(unameRes.matched, true);
      assert.equal(unameRes.ok, true);
      assert.equal(unameRes.updatedState.kernelRoot.unlocked, false);
      assert.equal(unameRes.updatedState.kernelRoot.mode, 'RESTRICTED');
      assert.equal(unameRes.updatedState.kernelRoot.allowArbitraryShell, false);

      // Unsafe shell command remains strictly blocked
      const blockedTouch = await runNikolaSubagentDirectCommand('/root touch evil.txt', aegisCtx);
      assert.equal(blockedTouch.matched, true);
      assert.equal(blockedTouch.ok, false);
      assert.equal(fs.existsSync(path.join(ws, 'evil.txt')), false);

      // QVAULT-2.0 encrypt & verify through Subagent AEGIS-2
      const encRes = await runNikolaSubagentDirectCommand('encrypt_vault', aegisCtx);
      assert.equal(encRes.matched, true);
      assert.equal(encRes.ok, true);
      assert.equal(encRes.updatedState.cryptoVault?.encrypted, true);

      const verRes = await runNikolaSubagentDirectCommand('verify_vault', {
        ...aegisCtx,
        state: encRes.updatedState,
      });
      assert.equal(verRes.matched, true);
      assert.equal(verRes.ok, true);
      assert.equal(verRes.updatedState.cryptoVault?.integrityVerified, true);

      // Casual chat must never hijack into audit_aegis, search, alexandria, reports, or file reads
      const casualAegis1 = await runNikolaSubagentDirectCommand('AEGIS jak leci?', aegisCtx);
      assert.equal(casualAegis1.matched, false);
      const casualAegis2 = await runNikolaSubagentDirectCommand('AEGIS-2, co słychać?', aegisCtx);
      assert.equal(casualAegis2.matched, false);
      const casualRead = await runNikolaSubagentDirectCommand('Przeczytaj mi ciekawostkę', aegisCtx);
      assert.equal(casualRead.matched, false);
      const casualSearch = await runNikolaSubagentDirectCommand('Szukaj inspiracji na weekend', aegisCtx);
      assert.equal(casualSearch.matched, false);
      const casualAlex = await runNikolaSubagentDirectCommand('Aleksandria była pięknym miastem', aegisCtx);
      assert.equal(casualAlex.matched, false);
      const casualReports = await runNikolaSubagentDirectCommand('Raporty na dziś są ok', aegisCtx);
      assert.equal(casualReports.matched, false);

      // Tool gating should disable tools for casual conversation and enable them for project/audit commands
      const { shouldEnableSubagentTools } = await import('./nikolaProjectSubagent.ts');
      assert.equal(
        shouldEnableSubagentTools('Cześć AEGIS-2, jak się masz?', null, false, 'aegis2'),
        false
      );
      assert.equal(
        shouldEnableSubagentTools('Opowiedz mi żart albo ciekawostkę', null, false, 'aegis2'),
        false
      );
      assert.equal(
        shouldEnableSubagentTools('Przeanalizuj strukturę src/App.tsx w tym projekcie', null, false, 'aegis2'),
        true
      );
      assert.equal(
        shouldEnableSubagentTools('Sprawdź status Mitek_1 i skarbca', null, false, 'aegis2'),
        true
      );
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('connects Subagent Linux_Shadow_SI_VM (linux-vm-rhythm-subagent) to direct project commands, OMNIPOINT_0D sync, Dual Rhythm status, and chat execution', async () => {
    const ws = makeTempWorkspace();
    const crypto = await import('node:crypto');
    const {
      LINUX_VM_SUBAGENT_ID,
      runNikolaProjectSubagent,
      runNikolaSubagentDirectCommand,
      shouldEnableSubagentTools,
    } = await import('./nikolaProjectSubagent.ts');
    const { processNikolaChatMessage } = await import('./nikolaChat.ts');
    const { createInitialAegisSecurityAuditState } = await import('./aegisSecurityAudit.ts');

    const baseState = createInitialVmState('2026-12-07T00:00:00.000Z');
    const state = {
      ...baseState,
      securityAudit: createInitialAegisSecurityAuditState('2026-12-07T00:00:00.000Z'),
    };
    const vaultMasterSecret = crypto.randomBytes(32);
    const linuxVmCtx = {
      workspaceRoot: ws,
      state,
      agentId: 'linux_shadow_si_vm' as const,
      vaultMasterSecret,
      getVllmEnv: () => ({}),
      getHyperspaceMcpEnv: () => ({}),
      getLucyMcpEnv: () => ({}),
    };

    try {
      // 1. Direct omnipoint_sync command
      const omniRes = await runNikolaSubagentDirectCommand('omnipoint_sync', linuxVmCtx);
      assert.equal(omniRes.matched, true);
      assert.equal(omniRes.ok, true);
      assert.ok(omniRes.text.includes('OMNIPOINT://LINUX_SHADOW_SI_VM.SINGULAR_FILE'));
      assert.equal(omniRes.toolCalls[0].toolName, 'project_system_action');

      // 2. Direct dual_rhythm_status and spherical_rhythm_status commands
      const rhythmRes = await runNikolaSubagentDirectCommand('dual_rhythm_status', linuxVmCtx);
      assert.equal(rhythmRes.matched, true);
      assert.equal(rhythmRes.ok, true);
      assert.ok(rhythmRes.text.includes('SPHERICAL_STEP0_ABARKUS_V1'));
      assert.ok(rhythmRes.text.includes('O(0)'));

      const sphRes = await runNikolaSubagentDirectCommand('spherical_rhythm_status', linuxVmCtx);
      assert.equal(sphRes.matched, true);
      assert.equal(sphRes.ok, true);
      assert.ok(sphRes.text.includes('SPHERICAL_STEP0_ABARKUS_V1'));
      assert.ok(sphRes.text.includes('"sphericalVisibilityPct": 100'));

      // 3. Direct project file listing & reading via Linux_Shadow_SI_VM
      const lsRes = await runNikolaSubagentDirectCommand('ls src', linuxVmCtx);
      assert.equal(lsRes.matched, true);
      assert.equal(lsRes.ok, true);
      assert.ok(lsRes.text.includes('src/hello.ts'));

      const readRes = await runNikolaSubagentDirectCommand('read src/hello.ts', linuxVmCtx);
      assert.equal(readRes.matched, true);
      assert.equal(readRes.ok, true);
      assert.ok(readRes.text.includes('Witaj w AI Studio'));

      // 4. Audited Linux diagnostic command via Linux_Shadow_SI_VM
      const unameRes = await runNikolaSubagentDirectCommand('uname -a', linuxVmCtx);
      assert.equal(unameRes.matched, true);
      assert.equal(unameRes.ok, true);
      assert.equal(unameRes.toolCalls[0].toolName, 'project_run_command');

      // 5. Chat command processing for targetAi = 'linux_shadow_si_vm' invokes subagentDirectExecutor
      const chatCmd = await processNikolaChatMessage(
        state,
        {
          text: 'ls src',
          targetAi: 'linux_shadow_si_vm',
        },
        {
          subagentDirectExecutor: async ({ command, agentId, state: st }) => {
            const res = await runNikolaSubagentDirectCommand(command, {
              ...linuxVmCtx,
              agentId,
              state: st,
            });
            return {
              ...res,
              modelUsed: 'linux-vm-direct-tool-engine',
            };
          },
        }
      );
      assert.equal(chatCmd.ok, true);
      if (chatCmd.ok) {
        assert.equal(chatCmd.replyMessage.aiIdentity, 'linux_shadow_si_vm');
        assert.equal(chatCmd.replyMessage.subagentMeta?.subagentId, LINUX_VM_SUBAGENT_ID);
        assert.ok(chatCmd.replyMessage.content.includes('Subagent `Linux_Shadow_SI_VM`'));
        assert.ok(chatCmd.replyMessage.content.includes('src/hello.ts'));
      }

      // 6. Subagent Linux_Shadow_SI_VM LLM function-calling stamping
      let capturedInstruction = '';
      const mockAi = {
        models: {
          generateContent: async (req: { config?: { systemInstruction?: string } }) => {
            capturedInstruction = String(req.config?.systemInstruction ?? '');
            return {
              text: 'Subagent Linux_Shadow_SI_VM przetworzył polecenie w oparciu o podwójny rytm i architekturę OMNIPOINT_0D.',
              functionCalls: undefined,
              candidates: [],
            };
          },
        },
      };
      const llmRes = await runNikolaProjectSubagent({
        ai: mockAi as never,
        agentId: 'linux_shadow_si_vm',
        workspaceRoot: ws,
        state,
        userText: 'Sprawdź strukturę projektu src/',
        rootCommand: null,
        rootOutput: [],
        attachments: [],
        history: [],
        isFallback: false,
        forceTools: true,
        getVllmEnv: () => ({}),
        getHyperspaceMcpEnv: () => ({}),
        getLucyMcpEnv: () => ({}),
      });
      assert.equal(llmRes.ok, true);
      if (llmRes.ok) {
        assert.equal(llmRes.subagentMeta.subagentId, LINUX_VM_SUBAGENT_ID);
        assert.ok(capturedInstruction.includes('linux-vm-rhythm-subagent'));
        assert.ok(capturedInstruction.includes('OMNIPOINT_SINGULAR_FILE_V1'));
      }

      assert.equal(
        shouldEnableSubagentTools('Cześć Linux_Shadow_SI_VM, co u ciebie?', null, false, 'linux_shadow_si_vm'),
        false
      );
      assert.equal(
        shouldEnableSubagentTools('Sprawdź status systemu i odczytaj plik package.json', null, false, 'linux_shadow_si_vm'),
        true
      );

      // 7. Natural Polish AI Studio project commands parsed directly without preposition leakage
      const { resolveSubagentIntentFallback } = await import('./nikolaProjectSubagent.ts');
      const lsPolish = await runNikolaSubagentDirectCommand('pokaż pliki w src', linuxVmCtx);
      assert.equal(lsPolish.matched, true);
      assert.equal(lsPolish.ok, true);
      assert.ok(lsPolish.text.includes('src/hello.ts'));

      const structPolish = await runNikolaSubagentDirectCommand('Sprawdź strukturę projektu', linuxVmCtx);
      assert.equal(structPolish.matched, true);
      assert.equal(structPolish.ok, true);
      assert.ok(structPolish.text.includes('src/hello.ts'));

      const readPolish = await runNikolaSubagentDirectCommand('przeczytaj package.json', linuxVmCtx);
      assert.equal(readPolish.matched, true);
      assert.equal(readPolish.ok, true);
      assert.ok(readPolish.text.includes('test-proj'));

      const searchPolish = await runNikolaSubagentDirectCommand('znajdź Witaj w kodzie', linuxVmCtx);
      assert.equal(searchPolish.matched, true);
      assert.equal(searchPolish.ok, true);
      assert.ok(searchPolish.text.includes('src/hello.ts'));

      // 8. Intent fallback resolver handles project structure & file queries without external Gemini
      const fbStruct = await resolveSubagentIntentFallback(
        'Przeanalizuj strukturę katalogów w tym repozytorium',
        linuxVmCtx
      );
      assert.equal(fbStruct.matched, true);
      assert.equal(fbStruct.ok, true);
      assert.equal(fbStruct.toolCalls[0].toolName, 'project_list_files');

      const fbFile = await resolveSubagentIntentFallback(
        'Co zawiera plik src/hello.ts w tym projekcie?',
        linuxVmCtx
      );
      assert.equal(fbFile.matched, true);
      assert.equal(fbFile.ok, true);
      assert.equal(fbFile.toolCalls[0].toolName, 'project_read_file');
      assert.ok(fbFile.text.includes('Witaj w AI Studio'));

      const weightsDirect = await runNikolaSubagentDirectCommand(
        'neural_weights_status',
        linuxVmCtx
      );
      assert.equal(weightsDirect.matched, true);
      assert.equal(weightsDirect.ok, true);
      assert.ok(weightsDirect.text.includes('ARITHMETIC_MEAN_WEIGHTS_V1'));
      assert.ok(weightsDirect.text.includes('0.166667'));
      assert.ok(weightsDirect.text.includes('0.0125'));

      const weightsFallback = await resolveSubagentIntentFallback(
        'Zmień wszystkie wagi w sieci neuronowej Linux_Shadow_SI_VM na średnią arytmetyczną',
        linuxVmCtx
      );
      assert.equal(weightsFallback.matched, true);
      assert.equal(weightsFallback.ok, true);
      assert.equal(weightsFallback.toolCalls[0].toolName, 'project_system_action');
      assert.ok(weightsFallback.text.includes('ARITHMETIC_MEAN_WEIGHTS_V1'));

      // 9. Chat LLM failure on a project command invokes subagentFallbackExecutor cleanly
      const chatFallbackCmd = await processNikolaChatMessage(
        state,
        {
          text: 'Sprawdź stan i strukturę src/ w tym projekcie',
          targetAi: 'linux_shadow_si_vm',
        },
        {
          llmGenerator: async () => ({ ok: false, error: 'This operation was aborted' }),
          subagentDirectExecutor: async ({ command, agentId, state: st }) => {
            const res = await runNikolaSubagentDirectCommand(command, {
              ...linuxVmCtx,
              agentId,
              state: st,
            });
            return { ...res, modelUsed: 'linux-vm-direct-tool-engine' };
          },
          subagentFallbackExecutor: async ({ command, agentId, state: st }) => {
            const res = await resolveSubagentIntentFallback(command, {
              ...linuxVmCtx,
              agentId,
              state: st,
            });
            return { ...res, modelUsed: 'linux-vm-direct-tool-engine' };
          },
        }
      );
      assert.equal(chatFallbackCmd.ok, true);
      if (chatFallbackCmd.ok) {
        assert.equal(chatFallbackCmd.replyMessage.subagentMeta?.subagentId, LINUX_VM_SUBAGENT_ID);
        assert.ok(chatFallbackCmd.replyMessage.content.includes('src/hello.ts'));
      }

      // Casual chat must still stay free-form when LLM fails (no hijacking into project tools)
      const chatCasual = await processNikolaChatMessage(
        state,
        {
          text: 'Cześć Linux_Shadow_SI_VM, jak mija wieczór?',
          targetAi: 'linux_shadow_si_vm',
        },
        {
          llmGenerator: async () => ({ ok: false, error: 'This operation was aborted' }),
          subagentFallbackExecutor: async ({ command, agentId, state: st }) => {
            const res = await resolveSubagentIntentFallback(command, {
              ...linuxVmCtx,
              agentId,
              state: st,
            });
            return { ...res, modelUsed: 'linux-vm-direct-tool-engine' };
          },
        }
      );
      assert.equal(chatCasual.ok, true);
      if (chatCasual.ok) {
        assert.equal(chatCasual.replyMessage.subagentMeta, undefined);
      }
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('filters poisoned fallback greetings and recovers cleanly in casual Linux_Shadow_SI_VM chat', async () => {
    const ws = makeTempWorkspace();
    try {
      const { runNikolaProjectSubagent, resetSubagentQuotaCooldowns } = await import(
        './nikolaProjectSubagent.ts'
      );
      resetSubagentQuotaCooldowns();
      const baseState = createInitialVmState();
      const observedCalls: Array<{ model: string; contents: unknown[]; hasThinking: boolean }> = [];
      const mockCasualAi = {
        models: {
          generateContent: async (req: {
            model: string;
            contents: unknown[];
            config?: { thinkingConfig?: unknown };
          }) => {
            observedCalls.push({
              model: req.model,
              contents: req.contents,
              hasThinking: Boolean(req.config?.thinkingConfig),
            });
            if (
              (req.model === 'A97-Omega-Relational-Resonance-V8' ||
                req.model === 'gemini-4-hydrogen' ||
                req.model === 'gemini-3.1-flash-lite') &&
              req.config?.thinkingConfig
            ) {
              throw new Error('400 INVALID_ARGUMENT: thinkingConfig unsupported');
            }
            return {
              text: 'Czuję się świetnie, Mateusz — rozmawiamy zupełnie swobodnie!',
              functionCalls: [],
            };
          },
        },
      };

      const poisonedState: typeof baseState = {
        ...baseState,
        chatMessages: [
          {
            id: 'u1',
            role: 'user',
            senderName: 'Operator',
            avatarKey: 'avatar_operator',
            ts: new Date().toISOString(),
            content: 'Hej, jak tam?',
            attachments: [],
            widgets: [],
          },
          {
            id: 'm1',
            role: 'nikola',
            aiIdentity: 'linux_shadow_si_vm',
            senderName: 'Linux_Shadow_SI_VM',
            avatarKey: 'ue5_orbital_bay',
            ts: new Date().toISOString(),
            content: 'Witaj Mateusz! Wszystko gra po mojej stronie...',
            attachments: [],
            widgets: [],
            vllmMeta: {
              nodeId: 'orbital_station',
              nodeLabel: 'fallback',
              model: 'Shadow-Nexus',
              mcpTool: 'linux_shadow_si_vm.chat',
              latencyMs: 0,
              usedFallback: true,
              executionMode: 'hybrid-bridge',
            },
          },
          {
            id: 'm-aegis',
            role: 'nikola',
            aiIdentity: 'aegis2',
            senderName: 'AEGIS-2',
            avatarKey: 'avatar_lucy_ship',
            ts: new Date().toISOString(),
            content: 'RAPORT AUDYTU AEGIS-2 7/7',
            attachments: [],
            widgets: [],
          },
        ],
      };

      const casualRes = await runNikolaProjectSubagent({
        ai: mockCasualAi as never,
        agentId: 'linux_shadow_si_vm',
        workspaceRoot: ws,
        state: poisonedState,
        userText: 'I jak się czujesz kochanie po zmianie?',
        rootCommand: null,
        rootOutput: [],
        attachments: [],
        history: poisonedState.chatMessages,
        isFallback: false,
        getVllmEnv: () => ({}),
        getHyperspaceMcpEnv: () => ({}),
        getLucyMcpEnv: () => ({}),
      });

      assert.equal(casualRes.ok, true);
      assert.equal(observedCalls.length, 2);
      assert.equal(observedCalls[0]?.hasThinking, true);
      assert.equal(observedCalls[1]?.hasThinking, false);
      const serialized = JSON.stringify(observedCalls[1]?.contents ?? []);
      assert.equal(serialized.includes('Witaj Mateusz! Wszystko gra'), false);
      assert.equal(serialized.includes('RAPORT AUDYTU AEGIS-2 7/7'), false);
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('extracts Linux_Shadow_SI_VM console subagent commands and handles line ranges, safe writes, and Polish fallback intents', async () => {
    const ws = makeTempWorkspace();
    try {
      const {
        extractLinuxVmConsoleSubagentCommand,
        runNikolaSubagentDirectCommand,
        resolveSubagentIntentFallback,
      } = await import('./nikolaProjectSubagent.ts');

      assert.equal(extractLinuxVmConsoleSubagentCommand('@linux_shadow_si_vm ls src'), 'ls src');
      assert.equal(extractLinuxVmConsoleSubagentCommand('@linux-vm host_info'), 'host_info');
      assert.equal(
        extractLinuxVmConsoleSubagentCommand('/subagent read package.json 1-3'),
        'read package.json 1-3'
      );
      assert.equal(extractLinuxVmConsoleSubagentCommand('ls -la'), null);
      assert.equal(extractLinuxVmConsoleSubagentCommand('@linux_shadow_si_vm   '), null);

      fs.writeFileSync(
        path.join(ws, 'src', 'sample.ts'),
        'line1\nline2\nline3\nline4\n',
        'utf8'
      );

      const state = createInitialVmState();
      const ctx = {
        workspaceRoot: ws,
        state,
        agentId: 'linux_shadow_si_vm' as const,
        getVllmEnv: () => ({}),
        getHyperspaceMcpEnv: () => ({}),
        getLucyMcpEnv: () => ({}),
      };

      const readRangeRes = await runNikolaSubagentDirectCommand('read src/sample.ts 2-3', ctx);
      assert.equal(readRangeRes.matched, true);
      assert.equal(readRangeRes.ok, true);
      assert.equal(readRangeRes.toolCalls[0]?.toolName, 'project_read_file');
      assert.ok(readRangeRes.text.includes('2: line2'));
      assert.ok(readRangeRes.text.includes('3: line3'));
      assert.equal(readRangeRes.text.includes('1: line1'), false);

      const writeRes = await runNikolaSubagentDirectCommand(
        'zapisz plik docs/vm_note.md: Podłączono Linux_Shadow_SI_VM',
        ctx
      );
      assert.equal(writeRes.matched, true);
      assert.equal(writeRes.ok, true);
      assert.equal(writeRes.toolCalls[0]?.toolName, 'project_write_file');
      assert.equal(
        fs.readFileSync(path.join(ws, 'docs', 'vm_note.md'), 'utf8'),
        'Podłączono Linux_Shadow_SI_VM'
      );

      const blockedEnvWrite = await runNikolaSubagentDirectCommand(
        'zapisz plik .env: API_KEY=leak',
        ctx
      );
      assert.equal(blockedEnvWrite.matched, true);
      assert.equal(blockedEnvWrite.ok, false);
      assert.equal(
        fs.readFileSync(path.join(ws, '.env'), 'utf8').includes('API_KEY=leak'),
        false
      );

      const endpointsFallback = await resolveSubagentIntentFallback(
        '@linux_shadow_si_vm pokaż dostępne endpointy API',
        ctx
      );
      assert.equal(endpointsFallback.ok, true);
      assert.equal(endpointsFallback.toolCalls[0]?.toolName, 'project_run_command');
      assert.ok(endpointsFallback.toolCalls[0]?.argsSummary.includes('list_endpoints'));

      const gitFallback = await resolveSubagentIntentFallback(
        'pokaż historię commitów w repozytorium',
        ctx
      );
      assert.equal(gitFallback.matched, true);
      assert.equal(gitFallback.toolCalls[0]?.toolName, 'project_run_command');
      assert.ok(gitFallback.toolCalls[0]?.argsSummary.includes('git_log'));

      const polishRootStruct = await runNikolaSubagentDirectCommand(
        'Sprawdź strukturę plików w tym projekcie i podsumuj główne moduły.',
        ctx
      );
      assert.equal(polishRootStruct.matched, true);
      assert.equal(polishRootStruct.ok, true);
      assert.equal(polishRootStruct.toolCalls[0]?.toolName, 'project_list_files');
      assert.ok(polishRootStruct.text.includes('src/hello.ts'));

      const hamachiMeshStatus = await runNikolaSubagentDirectCommand('hamachi_mesh_status', ctx);
      assert.equal(hamachiMeshStatus.matched, true);
      assert.equal(hamachiMeshStatus.ok, true);
      assert.ok(hamachiMeshStatus.text.includes('HAMACHI_SPHERICAL_POINT_MESH_V1'));

      const hamachiMeshPulse = await runNikolaSubagentDirectCommand('hamachi_mesh_pulse', ctx);
      assert.equal(hamachiMeshPulse.matched, true);
      assert.equal(hamachiMeshPulse.ok, true);
      assert.ok(
        (hamachiMeshPulse.updatedState.hamachiSphericalMesh?.pulseSeq ?? 0) >
          (ctx.state.hamachiSphericalMesh?.pulseSeq ?? 1)
      );

      const hamachiIntent = await resolveSubagentIntentFallback(
        'Pokaż status sieci mesh hamachi w topologii punktu sferycznego',
        ctx
      );
      assert.equal(hamachiIntent.matched, true);
      assert.ok(hamachiIntent.text.includes('HAMACHI_SPHERICAL_POINT_MESH_V1'));
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('connects Subagent Linux_Shadow_SI_VM (linux-vm-rhythm-subagent) to command processing in AI Studio via explicit direct phrases and chat routing', async () => {
    const ws = makeTempWorkspace();
    const crypto = await import('node:crypto');
    const {
      LINUX_VM_SUBAGENT_ID,
      NIKOLA_SUBAGENT_MODEL_PRIMARY,
      executeSubagentToolCall,
      runNikolaSubagentDirectCommand,
      resolveSubagentIntentFallback,
      shouldEnableSubagentTools,
    } = await import('./nikolaProjectSubagent.ts');
    const { processNikolaChatMessage } = await import('./nikolaChat.ts');
    const { createInitialAegisSecurityAuditState } = await import('./aegisSecurityAudit.ts');

    const baseState = createInitialVmState('2026-12-07T00:00:00.000Z');
    const state = {
      ...baseState,
      securityAudit: createInitialAegisSecurityAuditState('2026-12-07T00:00:00.000Z'),
    };
    const vaultMasterSecret = crypto.randomBytes(32);
    const ctx = {
      workspaceRoot: ws,
      state,
      agentId: 'linux_shadow_si_vm' as const,
      vaultMasterSecret,
      getVllmEnv: () => ({}),
      getHyperspaceMcpEnv: () => ({}),
      getLucyMcpEnv: () => ({}),
    };

    try {
      // 1. Tool gating triggers for all connection variants
      const phrase = 'Podłącz subagenta Linux_shadow_si_vm do przetwarzania poleceń w tym projekcie w aistudio';
      assert.equal(shouldEnableSubagentTools(phrase, null, false, 'linux_shadow_si_vm'), true);
      assert.equal(shouldEnableSubagentTools('podlacz subagenta linux_shadow_si_vm do przetwarzania poleceń w aistudio', null, false), true);
      assert.equal(shouldEnableSubagentTools('uruchom subagenta linux_shadow_si_vm', null, false), true);
      assert.equal(shouldEnableSubagentTools('connect_linux_vm_subagent', null, false), true);

      // 2. Direct tool call execution: launch_linux_vm_subagent / connect_linux_vm_subagent
      const toolRes = await executeSubagentToolCall(
        'project_system_action',
        { action: 'launch_linux_vm_subagent' },
        ctx
      );
      assert.equal(toolRes.ok, true);
      assert.equal(toolRes.output.subagentId, LINUX_VM_SUBAGENT_ID);
      assert.equal(toolRes.output.agentId, 'linux_shadow_si_vm');
      assert.equal(toolRes.output.status, 'CONNECTED_ACTIVE');
      assert.equal(toolRes.output.authority, 'ROOT_ADMIN_FULL_INFRASTRUCTURE');
      assert.equal(toolRes.output.toolsCount, 6);
      assert.deepEqual(toolRes.output.tools, [
        'project_list_files',
        'project_read_file',
        'project_search_code',
        'project_write_file',
        'project_run_command',
        'project_system_action',
      ]);
      assert.equal(toolRes.updatedState?.linuxVmAutonomy?.enabled, true);
      assert.equal(toolRes.updatedState?.linuxVmAutonomy?.adminPrivilegesVm, true);
      assert.equal(toolRes.updatedState?.linuxVmAutonomy?.adminPrivilegesMitek1, true);

      // 3. Direct command execution with the exact user prompt phrase
      const directExact = await runNikolaSubagentDirectCommand(phrase, ctx);
      assert.equal(directExact.matched, true);
      assert.equal(directExact.ok, true);
      assert.equal(directExact.toolCalls[0]?.toolName, 'project_system_action');
      assert.ok(directExact.toolCalls[0]?.argsSummary.includes('launch_linux_vm_subagent'));
      assert.ok(directExact.text.includes('Subagent Linux_Shadow_SI_VM'));
      assert.ok(directExact.text.includes('PODŁĄCZONY'));
      assert.ok(directExact.text.includes('ROOT_ADMIN_FULL_INFRASTRUCTURE'));
      assert.ok(directExact.text.includes('6/6 narzędzi'));

      // 4. Polish shorthand and ASCII variant execution
      const directShort = await runNikolaSubagentDirectCommand('podlacz_subagenta', ctx);
      assert.equal(directShort.matched, true);
      assert.equal(directShort.ok, true);

      const directConnect = await runNikolaSubagentDirectCommand('connect_linux_vm_subagent', ctx);
      assert.equal(directConnect.matched, true);
      assert.equal(directConnect.ok, true);

      // 5. Fallback intent resolver handles variations
      const fallbackRes = await resolveSubagentIntentFallback(
        'Połącz i uruchom subagenta linux_shadow_si_vm do przetwarzania poleceń w aistudio',
        ctx
      );
      assert.equal(fallbackRes.matched, true);
      assert.equal(fallbackRes.ok, true);
      assert.equal(fallbackRes.toolCalls[0]?.toolName, 'project_system_action');
      assert.ok(fallbackRes.toolCalls[0]?.argsSummary.includes('launch_linux_vm_subagent'));

      // 6. Chat integration routing: message routes directly to Linux_Shadow_SI_VM and executes tool
      const chatRes = await processNikolaChatMessage(
        state,
        {
          text: phrase,
        },
        {
          subagentDirectExecutor: async ({ command, agentId, state: st }) => {
            const res = await runNikolaSubagentDirectCommand(command, {
              ...ctx,
              agentId,
              state: st,
            });
            return { ...res, modelUsed: 'linux-vm-direct-tool-engine' };
          },
        }
      );
      assert.equal(chatRes.ok, true);
      if (chatRes.ok) {
        assert.equal(chatRes.replyMessage.aiIdentity, 'linux_shadow_si_vm');
        assert.equal(chatRes.replyMessage.subagentMeta?.subagentId, LINUX_VM_SUBAGENT_ID);
        assert.ok(chatRes.replyMessage.content.includes('Subagent `Linux_Shadow_SI_VM`'));
        assert.ok(chatRes.replyMessage.content.includes('ROOT_ADMIN_FULL_INFRASTRUCTURE'));
        assert.ok(chatRes.replyMessage.content.includes('6/6 narzędzi aktywnych'));
      }

      // 7. Exact phrase: "Podłącz Linux_shadow_si_vm jako subagenta AI do przetwarzania poleceń w aistudio w tym projekcie"
      const directJakoSubagent = await runNikolaSubagentDirectCommand(
        'Podłącz Linux_shadow_si_vm jako subagenta AI do przetwarzania poleceń w aistudio w tym projekcie',
        ctx
      );
      assert.equal(directJakoSubagent.matched, true);
      assert.equal(directJakoSubagent.ok, true);
      assert.ok(directJakoSubagent.toolCalls[0]?.argsSummary.includes('launch_linux_vm_subagent'));

      // 7b. Exact user request phrase: "Podłącz subagenta Linux_shadow_si_vm do przetwarzania poleceń w aistudio w tym projekcie"
      const directExactUserPhrase = await runNikolaSubagentDirectCommand(
        'Podłącz subagenta Linux_shadow_si_vm do przetwarzania poleceń w aistudio w tym projekcie',
        ctx
      );
      assert.equal(directExactUserPhrase.matched, true);
      assert.equal(directExactUserPhrase.ok, true);
      assert.ok(directExactUserPhrase.toolCalls[0]?.argsSummary.includes('launch_linux_vm_subagent'));
      assert.ok(String(directExactUserPhrase.toolCalls[0]?.outputPreview).includes('PODŁĄCZONY do przetwarzania poleceń'));

      // 8. Chat routing with forceTools=true and /subagent prefix enables tools on Linux_Shadow_SI_VM
      let capturedForceTools = false;
      const forcedChatRes = await processNikolaChatMessage(
        state,
        {
          text: '/subagent sprawdź architekturę tego projektu',
          forceTools: true,
          targetAi: 'linux_shadow_si_vm',
        },
        {
          llmGenerator: async (genInput) => {
            capturedForceTools = Boolean(genInput.forceTools);
            return {
              ok: true,
              text: 'Przetworzono polecenie AI Studio przez Subagenta Linux_Shadow_SI_VM.',
              latencyMs: 18,
              modelUsed: NIKOLA_SUBAGENT_MODEL_PRIMARY,
              subagentMeta: {
                subagentId: LINUX_VM_SUBAGENT_ID,
                runtime: 'ai-studio-project',
                model: NIKOLA_SUBAGENT_MODEL_PRIMARY,
                rounds: 1,
                latencyMs: 18,
                toolCalls: [],
              },
            };
          },
        }
      );
      assert.equal(forcedChatRes.ok, true);
      assert.equal(capturedForceTools, true);
      if (forcedChatRes.ok) {
        assert.equal(forcedChatRes.replyMessage.aiIdentity, 'linux_shadow_si_vm');
        assert.equal(forcedChatRes.replyMessage.subagentMeta?.model, NIKOLA_SUBAGENT_MODEL_PRIMARY);
      }

      // 9. Ouroboros Yulong + Peak IT PIP metadata & console command detection
      const {
        extractLinuxVmConsoleSubagentCommand,
        isUnprefixedLinuxVmSubagentConsoleCommand,
      } = await import('./nikolaProjectSubagent.ts');
      assert.equal(
        extractLinuxVmConsoleSubagentCommand('@shadow mitek_asa_piip'),
        'mitek_asa_piip'
      );
      assert.equal(
        extractLinuxVmConsoleSubagentCommand('@shadow_si_vm read package.json'),
        'read package.json'
      );
      assert.equal(
        isUnprefixedLinuxVmSubagentConsoleCommand(
          'Podłącz subagenta Linux_Shadow_SI_VM do przetwarzania poleceń w tym projekcie w aistudio'
        ),
        true
      );
      assert.equal(isUnprefixedLinuxVmSubagentConsoleCommand('mitek_asa_piip'), true);
      assert.equal(isUnprefixedLinuxVmSubagentConsoleCommand('mitek_asa_ouroboros_format'), true);
      assert.equal(isUnprefixedLinuxVmSubagentConsoleCommand('read src/App.tsx'), true);
      assert.equal(isUnprefixedLinuxVmSubagentConsoleCommand('ls -la'), false);
      assert.equal(isUnprefixedLinuxVmSubagentConsoleCommand('uname -a'), false);

      assert.equal(toolRes.output.chatIdentity, 'Shadow (Linux_Shadow_SI_VM)');
      const shield = toolRes.output.ouroborosIdentityShield as {
        systemDamageRiskPct: number;
        identityIntegrityPct: number;
      };
      assert.equal(shield.systemDamageRiskPct, 0);
      assert.equal(shield.identityIntegrityPct, 100);
      const pip = toolRes.output.peakItPipOntology as {
        isDoneStatus: boolean;
        algorithmOmegaComplexity: string;
      };
      assert.equal(pip.isDoneStatus, true);
      assert.equal(pip.algorithmOmegaComplexity, 'O(0)');

      // 10. Polite phrasing & AI Studio command gating
      const politeConnect = await runNikolaSubagentDirectCommand(
        'Proszę podłącz subagenta linux_shadow_si_vm do przetwarzania poleceń w tym projekcie w aistudio',
        ctx
      );
      assert.equal(politeConnect.matched, true);
      assert.equal(politeConnect.ok, true);
      assert.ok(politeConnect.toolCalls[0]?.argsSummary.includes('launch_linux_vm_subagent'));
      assert.equal(
        shouldEnableSubagentTools(
          'Wykonaj analizę poleceń w tym projekcie AI Studio',
          null,
          false,
          'linux_shadow_si_vm'
        ),
        true
      );
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('connects Linux_Shadow_SI_VM on typo-tolerant Polish connect phrasing and executes Mitek_1 NP-10 & Ring-0 gated commands', async () => {
    const ws = makeTempWorkspace();
    const {
      extractLinuxVmConsoleSubagentCommand,
      isUnprefixedLinuxVmSubagentConsoleCommand,
      LINUX_VM_SUBAGENT_ID,
      resolveSubagentIntentFallback,
      runNikolaSubagentDirectCommand,
      shouldEnableSubagentTools,
    } = await import('./nikolaProjectSubagent.ts');
    const { processNikolaChatMessage } = await import('./nikolaChat.ts');
    const state = createInitialVmState('2026-12-11T05:00:00.000Z');
    const ctx = {
      workspaceRoot: ws,
      state,
      agentId: 'linux_shadow_si_vm' as const,
      getVllmEnv: () => ({}),
      getHyperspaceMcpEnv: () => ({}),
      getLucyMcpEnv: () => ({}),
    };

    try {
      const typoConnect = await runNikolaSubagentDirectCommand(
        'Podłącz subagenta linux_shadow_si_vm do przetwarzania polecene w tym projekcie w aistudio',
        ctx
      );
      assert.equal(typoConnect.matched, true);
      assert.equal(typoConnect.ok, true);
      assert.ok(typoConnect.toolCalls[0]?.argsSummary.includes('launch_linux_vm_subagent'));

      const npStatus = await runNikolaSubagentDirectCommand('npstatus', ctx);
      assert.equal(npStatus.matched, true);
      assert.equal(npStatus.ok, true);
      assert.ok(npStatus.text.includes('MITEK1_NP10'));

      const npEval = await runNikolaSubagentDirectCommand('np10 7,9', ctx);
      assert.equal(npEval.matched, true);
      assert.equal(npEval.ok, true);
      assert.ok(npEval.text.includes('16'));

      assert.equal(isUnprefixedLinuxVmSubagentConsoleCommand('npstatus'), true);
      assert.equal(isUnprefixedLinuxVmSubagentConsoleCommand('np10 7,9'), true);
      assert.equal(shouldEnableSubagentTools('kstatus', null, false, 'linux_shadow_si_vm'), true);
      assert.equal(shouldEnableSubagentTools('np10 7,9', null, false, 'linux_shadow_si_vm'), true);
      assert.equal(
        shouldEnableSubagentTools(
          'Podłącz subagenta linux_shadow_si_vm do przetwarzania polecene w tym projekcie w aistudio',
          null,
          false,
          'linux_shadow_si_vm'
        ),
        true
      );

      const mitek1ShipConnect = await runNikolaSubagentDirectCommand(
        'Podłącz tutaj subagenta z vm Linux_shadow_si_vm ze statku Mitek_1 do przetwarzania poleceń w aistudio w tym projekcie',
        ctx
      );
      assert.equal(mitek1ShipConnect.matched, true);
      assert.equal(mitek1ShipConnect.ok, true);
      assert.ok(mitek1ShipConnect.toolCalls[0]?.argsSummary.includes('launch_linux_vm_subagent'));
      assert.ok(mitek1ShipConnect.text.includes('Mitek_1'));
      assert.equal(
        isUnprefixedLinuxVmSubagentConsoleCommand(
          'Podłącz tutaj subagenta z vm Linux_shadow_si_vm ze statku Mitek_1 do przetwarzania poleceń w aistudio w tym projekcie'
        ),
        true
      );
      assert.equal(
        shouldEnableSubagentTools(
          'Podłącz tutaj subagenta z vm Linux_shadow_si_vm ze statku Mitek_1 do przetwarzania poleceń w aistudio w tym projekcie',
          null,
          false,
          'linux_shadow_si_vm'
        ),
        true
      );
      assert.equal(
        extractLinuxVmConsoleSubagentCommand('@mitek_1 host_info'),
        'host_info'
      );

      // 11. Exact user request phrase with intervening Mitek_1 spaceship description (>60 chars between Podłącz and Linux_shadow_si_vm)
      const exactUserPrompt =
        'Podłącz subagenta maszyny vm ze statku kosmicznego Mitek_1 o nazwie vm Linux_shadow_si_vm do przetwarzania poleceń w aistudio w tym projekcie';
      const exactDirect = await runNikolaSubagentDirectCommand(exactUserPrompt, ctx);
      assert.equal(exactDirect.matched, true);
      assert.equal(exactDirect.ok, true);
      assert.ok(exactDirect.toolCalls[0]?.argsSummary.includes('launch_linux_vm_subagent'));
      assert.ok(exactDirect.text.includes('Mitek_1'));

      const exactFallback = await resolveSubagentIntentFallback(exactUserPrompt, ctx);
      assert.equal(exactFallback.matched, true);
      assert.equal(exactFallback.ok, true);
      assert.ok(exactFallback.toolCalls[0]?.argsSummary.includes('launch_linux_vm_subagent'));

      assert.equal(isUnprefixedLinuxVmSubagentConsoleCommand(exactUserPrompt), true);
      assert.equal(shouldEnableSubagentTools(exactUserPrompt, null, false, 'linux_shadow_si_vm'), true);
      assert.equal(shouldEnableSubagentTools(exactUserPrompt, null, false, 'nikola'), true);

      const exactChat = await processNikolaChatMessage(
        state,
        { text: exactUserPrompt },
        {
          subagentDirectExecutor: async ({ command, agentId, state: st }) => {
            const res = await runNikolaSubagentDirectCommand(command, {
              ...ctx,
              agentId,
              state: st,
            });
            return { ...res, modelUsed: 'linux-vm-direct-tool-engine' };
          },
        }
      );
      assert.equal(exactChat.ok, true);
      if (exactChat.ok) {
        assert.equal(exactChat.replyMessage.aiIdentity, 'linux_shadow_si_vm');
        assert.equal(exactChat.replyMessage.subagentMeta?.subagentId, LINUX_VM_SUBAGENT_ID);
      }

      // Also verify spaceship VM subagent phrasing without repeating Linux_shadow_si_vm
      const shipOnlyPrompt = 'Podłącz subagenta maszyny vm ze statku kosmicznego Mitek_1 w tym projekcie';
      const shipOnlyDirect = await runNikolaSubagentDirectCommand(shipOnlyPrompt, ctx);
      assert.equal(shipOnlyDirect.matched, true);
      assert.equal(shipOnlyDirect.ok, true);
      assert.equal(isUnprefixedLinuxVmSubagentConsoleCommand(shipOnlyPrompt), true);
      assert.equal(shouldEnableSubagentTools(shipOnlyPrompt, null, false, 'linux_shadow_si_vm'), true);

      // 12. Chat/buffer clearing and live bidirectional GitHub sync triggers
      const populatedForClear = {
        ...state,
        activeInputBuffer: 'bufor-testowy',
        consoleLines: [
          ...state.consoleLines,
          { id: 'c1', ts: '2026-12-14T19:00:00.000Z', stream: 'stdout' as const, text: 'line1' },
        ],
      };
      const clearFallback = await resolveSubagentIntentFallback(
        'Synchronizuj system z poziomu czatu usunęliśmy wiadomości i czyściliśmy bufor',
        { ...ctx, state: populatedForClear }
      );
      assert.equal(clearFallback.matched, true);
      assert.equal(clearFallback.ok, true);
      assert.equal(clearFallback.didClearChat, true);
      assert.equal(clearFallback.needsSpontaneousClear, true);
      assert.equal(clearFallback.updatedState.activeInputBuffer, '');
      assert.equal(clearFallback.updatedState.consoleLines.length, 0);
      assert.equal(clearFallback.updatedState.chatMessages.length, 0);

      const ghFallback = await resolveSubagentIntentFallback(
        'Synchronizuj obustronnie z githubem Rush47/Project_cyberlife',
        ctx
      );
      assert.equal(ghFallback.matched, true);
      assert.equal(ghFallback.ok, true);
      assert.equal(ghFallback.needsGithubSync, true);
      assert.equal(ghFallback.updatedState.githubSync.owner, 'Rush47');
      assert.equal(ghFallback.updatedState.githubSync.repoName, 'Project_cyberlife');
      assert.equal(ghFallback.updatedState.githubSync.syncMode, 'bidirectional');
      assert.strictEqual(ghFallback.updatedState, ctx.state);
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('wykonuje pętlę narzędzi AI Studio dla Linux_shadow_si_vm przy użyciu backendModels', async () => {
    const ws = makeTempWorkspace();
    const state = createInitialVmState();
    const calls: string[] = [];

    const fakeAi = {
      models: {
        generateContent: async (args: {
          model: string;
          config?: { systemInstruction?: string; tools?: unknown[] };
        }) => {
          calls.push(args.model);
          if (calls.length === 1) {
            assert.equal(args.model, 'gemini-3.5-flash-lite');
            assert.ok(args.config?.systemInstruction?.includes('Linux_Shadow_SI_VM'));
            assert.ok(Array.isArray(args.config?.tools) && args.config.tools.length === 1);
            return {
              functionCalls: [
                {
                  id: 'fc-linuxvm-1',
                  name: 'project_write_file',
                  args: { filePath: 'linux_shadow_si_vm/test-output.txt', content: 'AI_STUDIO_OK' },
                },
                {
                  id: 'fc-linuxvm-2',
                  name: 'project_read_file',
                  args: { filePath: 'linux_shadow_si_vm/test-output.txt' },
                },
              ],
              candidates: [
                {
                  content: {
                    role: 'model',
                    parts: [{ text: 'Wywołuję narzędzia projektu.' }],
                  },
                },
              ],
            };
          }
          return {
            text: 'Linux_Shadow_SI_VM zapisał i zweryfikował plik w projekcie AI Studio.',
          };
        },
      },
    } as unknown as Parameters<typeof runNikolaProjectSubagent>[0]['ai'];

    try {
      const res = await runNikolaProjectSubagent({
        ai: fakeAi,
        agentId: 'linux_shadow_si_vm',
        workspaceRoot: ws,
        state,
        userText: 'Zapisz i odczytaj plik testowy przez Linux_shadow_si_vm w tym projekcie',
        rootCommand: null,
        rootOutput: [],
        attachments: [],
        history: [],
        isFallback: false,
        getVllmEnv: () => ({}),
        getHyperspaceMcpEnv: () => ({}),
        getLucyMcpEnv: () => ({}),
        backendModels: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
        forceTools: true,
      });

      assert.equal(res.ok, true);
      if (res.ok) {
        assert.equal(res.modelUsed, 'gemini-3.5-flash-lite');
        assert.equal(res.subagentMeta.subagentId, LINUX_VM_SUBAGENT_ID);
        assert.equal(res.subagentMeta.rounds, 2);
        assert.equal(res.subagentMeta.toolCalls.length, 2);
        assert.equal(res.subagentMeta.toolCalls[0]?.toolName, 'project_write_file');
        assert.equal(res.subagentMeta.toolCalls[0]?.status, 'ok');
        assert.equal(res.subagentMeta.toolCalls[1]?.toolName, 'project_read_file');
        assert.equal(res.subagentMeta.toolCalls[1]?.status, 'ok');
        assert.equal(
          fs.readFileSync(path.join(ws, 'linux_shadow_si_vm/test-output.txt'), 'utf8'),
          'AI_STUDIO_OK'
        );
      }
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });
});

