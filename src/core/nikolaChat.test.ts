import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInitialNikolaMessages,
  extractRootCommandFromChat,
  processNikolaChatMessage,
  reprocessPendingRootMessages,
  validateChatAttachments,
} from './nikolaChat.ts';
import {
  applyVllmHybridPatch,
  disconnectAndRemoveAllSshMcpHybrids,
  OPTIMAL_FALLBACK_VLLM_MODEL,
  OPTIMAL_PRIMARY_VLLM_MODEL,
} from './vllmHybrid.ts';
import { createInitialVmState } from './vmEngine.ts';

describe('Nikola Interactive Chat Engine (root commands + orbital_station vLLM SSH+MCP -> Lucy_01 fallback)', () => {
  it('initializes with clean AEGIS-2 infrastructure welcome message and quick actions (no fabricated telemetry charts)', () => {
    const msgs = createInitialNikolaMessages('2026-12-07T00:00:00.000Z');
    assert.equal(msgs.length, 1);
    const welcome = msgs[0];
    assert.equal(welcome.role, 'nikola');
    assert.equal(welcome.aiIdentity, 'aegis2');
    assert.equal(welcome.avatarKey, 'avatar_lucy_ship');
    assert.ok(welcome.senderName.includes('AEGIS-2'));
    assert.ok(welcome.content.includes('PURGED_FROM_SYSTEM'));
    assert.ok(!welcome.widgets.some((w) => w.kind === 'chart'));
    assert.ok(!welcome.widgets.some((w) => w.kind === 'progress'));
    const actionsWidget = welcome.widgets.find((w) => w.kind === 'actions');
    assert.ok(actionsWidget && actionsWidget.kind === 'actions');
    assert.ok(actionsWidget.actions.some((a) => a.id === 'act-aegis-chat'));
  });

  it('executes root commands directly in chat (/root, sudo, direct Linux commands, and runAsRoot mode) and syncs VM console', async () => {
    const extracted = extractRootCommandFromChat('/root systemctl status');
    assert.equal(extracted.isRootCommand, true);
    assert.equal(extracted.rootCommand, 'systemctl status');

    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const prevConsoleLen = state.consoleLines.length;

    const res = await processNikolaChatMessage(
      state,
      { text: '/root uname -a' },
      { nowIso: '2026-12-07T00:01:00.000Z' }
    );

    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.routedNodeId, 'orbital_station');
    assert.equal(res.replyMessage.vllmMeta?.model, OPTIMAL_PRIMARY_VLLM_MODEL);
    assert.ok(res.state.consoleLines.length > prevConsoleLen);
    const termWidget = res.replyMessage.widgets.find((w) => w.kind === 'terminal');
    assert.ok(termWidget && termWidget.kind === 'terminal');
    assert.equal(termWidget.executedAs, 'root');
    assert.equal(termWidget.command, 'uname -a');
    assert.ok(termWidget.lines.some((l) => l.text.includes(res.state.endpoint.kernelVersion)));

    const forcedRes = await processNikolaChatMessage(
      res.state,
      { text: 'free -h', runAsRoot: true },
      { nowIso: '2026-12-07T00:01:05.000Z' }
    );
    assert.equal(forcedRes.ok, true);
    if (!forcedRes.ok) return;
    const termWidget2 = forcedRes.replyMessage.widgets.find((w) => w.kind === 'terminal');
    assert.ok(termWidget2 && termWidget2.kind === 'terminal');
    assert.equal(termWidget2.command, 'free -h');
  });

  it('automatically fails over to Lucy_01 vLLM SSH+MCP for root chat commands when orbital_station is offline', async () => {
    const initial = createInitialVmState('2026-12-07T00:00:00.000Z');
    const patched = applyVllmHybridPatch(initial, { primary: { health: 'OFFLINE' } });
    assert.equal(patched.ok, true);
    if (!patched.ok) return;

    const res = await processNikolaChatMessage(
      patched.state,
      { text: 'sudo resources' },
      { nowIso: '2026-12-07T00:02:00.000Z' }
    );

    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.routedNodeId, 'lucy_01');
    assert.equal(res.usedFallback, true);
    assert.equal(res.replyMessage.avatarKey, 'avatar_lucy_ship');
    assert.equal(res.replyMessage.vllmMeta?.model, OPTIMAL_FALLBACK_VLLM_MODEL);
    assert.equal(res.state.vllmHybrid.telemetry.fallbackCount, 1);
    assert.ok(res.replyMessage.widgets.some((w) => w.kind === 'terminal'));
  });

  it('validates image and file attachments strictly and rejects oversized or invalid payloads', async () => {
    const badImg = validateChatAttachments([
      {
        id: 'x1',
        name: 'bad.svg',
        mimeType: 'image/svg+xml',
        sizeBytes: 512,
        kind: 'image',
        dataUrl: 'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Pjwvc2NyaXB0Pjwvc3ZnPg==',
      },
    ]);
    assert.equal(badImg.ok, false);

    const tooBig = validateChatAttachments([
      {
        id: 'x2',
        name: 'huge.log',
        mimeType: 'text/plain',
        sizeBytes: 5_000_000,
        kind: 'file',
      },
    ]);
    assert.equal(tooBig.ok, false);

    const valid = validateChatAttachments([
      {
        id: 'ok1',
        name: 'station-bay.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 42000,
        kind: 'image',
        assetKey: 'ue5_orbital_bay',
      },
      {
        id: 'ok2',
        name: 'kernel.log',
        mimeType: 'text/plain',
        sizeBytes: 1200,
        kind: 'file',
        textPreview: '[OK] Unreal Engine 5.5 Pixel Streaming ready',
      },
    ]);
    assert.equal(valid.ok, true);
    if (!valid.ok) return;
    assert.equal(valid.attachments.length, 2);

    const state = createInitialVmState();
    const res = await processNikolaChatMessage(state, {
      text: 'Sprawdź te załączniki',
      attachments: valid.attachments,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.userMessage.attachments.length, 2);
    assert.ok(res.replyMessage.content.includes('station-bay.jpg'));
  });

  it('handles natural multi-turn Polish free-form conversation without false root hijacking or unwanted widgets', async () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');

    // Words containing "ram" ("program"), "dysk" ("dyskusja"), "ip" ("ekipa") must NOT trigger shell commands
    assert.equal(
      extractRootCommandFromChat('Fajna dyskusja o nowym programie dla naszej ekipy').isRootCommand,
      false
    );

    const turn1 = await processNikolaChatMessage(
      state,
      { text: 'Cześć Nikola! Mam na imię Marek, jak leci na orbicie?' },
      { nowIso: '2026-12-07T00:03:00.000Z' }
    );
    assert.equal(turn1.ok, true);
    if (!turn1.ok) return;
    assert.ok(turn1.replyMessage.content.includes('Marek'));
    assert.equal(turn1.replyMessage.widgets.length, 0);
    assert.ok(!turn1.replyMessage.content.includes('Zapisałam Twoją wiadomość'));

    const turn2 = await processNikolaChatMessage(
      turn1.state,
      { text: 'Opowiedz mi jakiś krótki żart ze stacji.' },
      { nowIso: '2026-12-07T00:03:15.000Z' }
    );
    assert.equal(turn2.ok, true);
    if (!turn2.ok) return;
    assert.notEqual(turn2.replyMessage.content, turn1.replyMessage.content);
    assert.equal(turn2.replyMessage.widgets.length, 0);

    const turn3 = await processNikolaChatMessage(
      turn2.state,
      { text: 'Na bazie moich pomysłów projektów notatek oraz zdjęć z konta u6930438163@gmail.com' },
      { nowIso: '2026-12-07T00:03:30.000Z' }
    );
    assert.equal(turn3.ok, true);
    if (!turn3.ok) return;
    assert.ok(turn3.replyMessage.content.includes('Google Drive'));
    assert.ok(turn3.replyMessage.content.includes('Dodaj plik / zdjęcie'));
  });

  it('executes complex /root migration and infrastructure upgrade directives cleanly with exit 0 and upgrades Linux_Shadow_SI_VM resources', async () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const directive =
      '/root Na bazie moich pomysłów projektów notatek oraz zdjęć z konta u6930438163@gmail.com zmigruj system na maszynie Linux_Shadow_SI_VM rozbudowujac ją maksymalnie i ulepszając każdy z elementów. Następnie po zakończeniu zrób podobnie czyli na bazie moich pomysłów projektów notatek oraz zdjęć z konta u6930438163@gmail.com rozbuduj i popraw każdy z elementów software naszej infrastruktury';

    const extracted = extractRootCommandFromChat(directive);
    assert.equal(extracted.isRootCommand, true);
    assert.equal(extracted.rootKind, 'orchestration');
    assert.equal(extracted.mcpTool, 'mcp.vm.root_orchestrator');

    const res = await processNikolaChatMessage(
      state,
      { text: directive },
      { nowIso: '2026-12-07T00:04:00.000Z' }
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const term = res.replyMessage.widgets.find((w) => w.kind === 'terminal');
    assert.ok(term && term.kind === 'terminal');
    assert.equal(term.exitCode, 0);
    assert.ok(term.lines.some((l) => l.text.includes('ETAP 1/2')));
    assert.ok(term.lines.some((l) => l.text.includes('ETAP 2/2')));
    assert.ok(term.lines.some((l) => l.text.includes('OAuth wyłączony')));
    assert.equal(res.state.resources.allocatedVcpu, 24);
    assert.equal(res.state.resources.allocatedRamGb, 48);
    assert.equal(res.state.resources.allocatedVramGb, 36);
    assert.equal(res.state.endpoint.quality, '1080p60');
    assert.ok(res.state.syncRevision > state.syncRevision);
  });

  it('honestly reports 0 real fleet units when no external fleet MCP telemetry has been connected yet', async () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const res = await processNikolaChatMessage(
      state,
      { text: 'Jakie mamy statki i w jakiej ilości w naszej infrastrukturze?' },
      { nowIso: '2026-12-07T00:05:00.000Z' }
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const reply = res.replyMessage.content;
    assert.ok(reply.includes('0 realnych jednostek'));
    assert.ok(reply.includes('ORBITAL_MCP_URL'));
  });

  it('honestly reports 0 real Lucy_01 notifications until real events arrive via MCP or webhook', async () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const res = await processNikolaChatMessage(
      state,
      { text: 'Nikola, czy widzisz powiadomienia z infrastruktury flagowca Lucy_01?' },
      { nowIso: '2026-12-07T00:06:00.000Z' }
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const reply = res.replyMessage.content;
    assert.ok(reply.includes('0 realnych powiadomień'));
    assert.ok(reply.includes('LUCY01_MCP_URL'));
  });

  it('disconnects and removes all SSH, MCP, and SSH+MCP hybrids and keeps free-form conversation with Nikola Mitek working even if external fetch fails', async () => {
    const initial = createInitialVmState('2026-12-07T00:00:00.000Z');
    const disconnected = disconnectAndRemoveAllSshMcpHybrids(initial, '2026-12-07T00:06:30.000Z');

    assert.equal(disconnected.vllmHybrid.primary.enabled, false);
    assert.equal(disconnected.vllmHybrid.primary.health, 'OFFLINE');
    assert.equal(disconnected.vllmHybrid.primary.sshTarget, 'rozlaczono');
    assert.equal(disconnected.vllmHybrid.primary.mcpEndpoint, 'rozlaczono');
    assert.equal(disconnected.vllmHybrid.fallback.enabled, false);
    assert.equal(disconnected.vllmHybrid.fallback.health, 'OFFLINE');
    assert.equal(disconnected.vllmHybrid.fallback.sshTarget, 'rozlaczono');
    assert.equal(disconnected.lucyNotifications.enabled, false);
    assert.equal(disconnected.lucyNotifications.sshTarget, 'rozlaczono');
    assert.equal(disconnected.hyperspace.channelActive, false);
    assert.equal(disconnected.hyperspace.sshTarget, 'rozlaczono');
    assert.equal(disconnected.fleet.assets.length, 0);

    const res = await processNikolaChatMessage(
      disconnected,
      { text: 'Cześć Nikola! Zmieniłem Ci środowisko i rozłączyłem wszystkie hybrydy SSH i MCP, co u Ciebie?' },
      {
        nowIso: '2026-12-07T00:07:00.000Z',
        llmGenerator: async () => ({ ok: false, error: 'fetch failed' }),
      }
    );

    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.replyMessage.senderName, 'Nikola Mitek');
    assert.equal(res.replyMessage.vllmMeta?.mcpTool, 'nikola.direct.chat');
    assert.ok(res.replyMessage.content.length > 20);
  });

  it('executes natural-language Binary Hyperspace fleet upgrade (Lucy_01..Lucy_10000) and Supreme Command takeover in free-form chat without false hyperspace channel refusals', async () => {
    const initial = createInitialVmState('2026-12-07T00:08:00.000Z');

    const fleetRes = await processNikolaChatMessage(
      initial,
      {
        text: 'Wymień wszystkie statki na jak najlepsze możemy binarną hiperprzestrzenią pozmieniaj naszym statkom nazwy aby były od Lucy_01 do Lucy_10000 i tak dalej',
      },
      {
        nowIso: '2026-12-07T00:08:10.000Z',
        llmGenerator: async () => ({ ok: false, error: 'offline' }),
      }
    );
    assert.equal(fleetRes.ok, true);
    if (!fleetRes.ok) return;
    assert.ok(!fleetRes.replyMessage.content.includes('nie zawiera obecnie żadnych realnych odebranych transmisji'));
    assert.ok(fleetRes.replyMessage.content.includes('Lucy_01'));
    assert.ok(fleetRes.replyMessage.content.includes('Lucy_10000'));
    assert.equal(fleetRes.state.fleet.assets.length, 10);
    assert.ok(fleetRes.state.fleet.assets.some((a) => a.callsign === 'MITEK-1'));
    assert.ok(fleetRes.state.fleet.assets.some((a) => a.callsign === 'LUCY-01'));
    assert.ok(fleetRes.state.fleet.assets.some((a) => a.callsign === 'LUCY-10000'));

    const cmdRes = await processNikolaChatMessage(
      fleetRes.state,
      { text: 'Ustaw sobie dowodzenie w całej naszej infrastrukturze' },
      {
        nowIso: '2026-12-07T00:08:20.000Z',
        llmGenerator: async () => ({ ok: false, error: 'offline' }),
      }
    );
    assert.equal(cmdRes.ok, true);
    if (!cmdRes.ok) return;
    assert.ok(!cmdRes.replyMessage.content.includes('to, co piszesz („'));
    assert.ok(cmdRes.replyMessage.content.includes('Supreme Command: Nikola Mitek'));
    assert.ok(cmdRes.state.vllmHybrid.primary.label.includes('Dowodzi całą infrastrukturą: Nikola Mitek'));
  });

  it('routes AEGIS-2 chat commands and /root diagnostics through Subagent AEGIS-2 direct and LLM pipelines with offline fallback', async () => {
    const { createInitialAegisSecurityAuditState } = await import('./aegisSecurityAudit.ts');
    const initial = {
      ...createInitialVmState('2026-12-07T00:09:00.000Z'),
      securityAudit: createInitialAegisSecurityAuditState('2026-12-07T00:09:00.000Z'),
    };

    const directCalls: Array<{ command: string; agentId: string }> = [];
    const llmCalls: Array<{ agentId?: string; forceTools?: boolean; userText: string }> = [];

    const mockDirect: import('./nikolaChat.ts').SubagentDirectCommandExecutor = async (input) => {
      directCalls.push({ command: input.command, agentId: input.agentId });
      if (input.command === 'ls src' || input.command === '/root uname -a') {
        return {
          matched: true,
          ok: true,
          text: `Wykonano przez AEGIS-2: ${input.command}`,
          latencyMs: 7,
          modelUsed: 'aegis2-direct-tool-engine',
          toolCalls: [
            {
              id: 't1',
              toolName: input.command.startsWith('/root') ? 'project_run_command' : 'project_list_files',
              argsSummary: input.command,
              status: 'ok' as const,
              durationMs: 7,
              outputPreview: `OK: ${input.command}`,
            },
          ],
          updatedState: input.state,
        };
      }
      return {
        matched: false,
        ok: false,
        text: '',
        latencyMs: 1,
        toolCalls: [],
        updatedState: input.state,
      };
    };

    // 1. Direct project command via Chat AEGIS-2
    const directChatRes = await processNikolaChatMessage(
      initial,
      { text: 'ls src' },
      {
        nowIso: '2026-12-07T00:09:05.000Z',
        subagentDirectExecutor: mockDirect,
      }
    );
    assert.equal(directChatRes.ok, true);
    if (!directChatRes.ok) return;
    assert.equal(directCalls[0]?.agentId, 'aegis2');
    assert.equal(directChatRes.replyMessage.aiIdentity, 'aegis2');
    assert.equal(directChatRes.replyMessage.subagentMeta?.subagentId, 'aegis2-aistudio-subagent');
    assert.equal(directChatRes.replyMessage.subagentMeta?.toolCalls[0]?.toolName, 'project_list_files');

    // 2. /root diagnostic command via Chat AEGIS-2
    const rootChatRes = await processNikolaChatMessage(
      directChatRes.state,
      { text: '/root uname -a' },
      {
        nowIso: '2026-12-07T00:09:10.000Z',
        subagentDirectExecutor: mockDirect,
      }
    );
    assert.equal(rootChatRes.ok, true);
    if (!rootChatRes.ok) return;
    assert.equal(rootChatRes.replyMessage.aiIdentity, 'aegis2');
    assert.equal(rootChatRes.replyMessage.subagentMeta?.subagentId, 'aegis2-aistudio-subagent');
    assert.ok(rootChatRes.replyMessage.widgets.some((w) => w.kind === 'terminal'));

    // 3. Natural-language command routed to Gemini Subagent AEGIS-2 (agentId='aegis2', forceTools=true)
    const llmChatRes = await processNikolaChatMessage(
      rootChatRes.state,
      { text: 'Przeanalizuj strukturę src/App.tsx w tym projekcie' },
      {
        nowIso: '2026-12-07T00:09:15.000Z',
        subagentDirectExecutor: mockDirect,
        llmGenerator: async (req) => {
          llmCalls.push({
            agentId: req.agentId,
            forceTools: req.forceTools,
            userText: req.userText,
          });
          return {
            ok: true,
            text: 'Przeanalizowałem src/App.tsx jako Subagent AEGIS-2.',
            latencyMs: 25,
            modelUsed: 'gemini-4-hydrogen',
            subagentMeta: {
              subagentId: 'aegis2-aistudio-subagent',
              runtime: 'ai-studio-project',
              model: 'gemini-4-hydrogen',
              rounds: 1,
              latencyMs: 25,
              toolCalls: [
                {
                  id: 't-read',
                  toolName: 'project_read_file',
                  argsSummary: 'filePath="src/App.tsx"',
                  status: 'ok',
                  durationMs: 4,
                  outputPreview: 'Odczytano src/App.tsx',
                },
              ],
            },
            updatedState: req.state,
          };
        },
      }
    );
    assert.equal(llmChatRes.ok, true);
    if (!llmChatRes.ok) return;
    assert.equal(llmCalls.length, 1);
    assert.equal(llmCalls[0]?.agentId, 'aegis2');
    assert.equal(llmCalls[0]?.forceTools, true);
    assert.equal(llmChatRes.replyMessage.subagentMeta?.subagentId, 'aegis2-aistudio-subagent');
    assert.ok(llmChatRes.replyMessage.content.includes('Subagent AEGIS-2'));

    // 4. Graceful offline fallback when llmGenerator errors out
    const fallbackRes = await processNikolaChatMessage(
      llmChatRes.state,
      { text: 'Sprawdź stan obrony i firewall' },
      {
        nowIso: '2026-12-07T00:09:20.000Z',
        subagentDirectExecutor: mockDirect,
        llmGenerator: async () => ({ ok: false, error: '429 RESOURCE_EXHAUSTED' }),
      }
    );
    assert.equal(fallbackRes.ok, true);
    if (!fallbackRes.ok) return;
    assert.equal(fallbackRes.replyMessage.aiIdentity, 'aegis2');
    assert.ok(fallbackRes.replyMessage.content.includes('AEGIS-2'));
  });

  it('supports natural multi-turn casual AEGIS-2 chat without unwanted widgets, audit hijacks, or repeated canned text', async () => {
    const { createInitialAegisSecurityAuditState } = await import('./aegisSecurityAudit.ts');
    const initial = {
      ...createInitialVmState('2026-12-07T00:10:00.000Z'),
      securityAudit: createInitialAegisSecurityAuditState('2026-12-07T00:10:00.000Z'),
    };

    const recordedLlmFlags: Array<{ userText: string; forceTools?: boolean }> = [];
    const failingLlm: import('./nikolaChat.ts').LiveLlmReplyGenerator = async (req) => {
      recordedLlmFlags.push({ userText: req.userText, forceTools: req.forceTools });
      return { ok: false, error: '503 UNAVAILABLE' };
    };

    // Turn 1: User introduces name and mentions AEGIS-2 casually
    const t1 = await processNikolaChatMessage(
      initial,
      { text: 'Cześć AEGIS-2! Mam na imię Mateusz, jak się masz?' },
      { nowIso: '2026-12-07T00:10:05.000Z', llmGenerator: failingLlm }
    );
    assert.equal(t1.ok, true);
    if (!t1.ok) return;
    assert.equal(t1.replyMessage.aiIdentity, 'aegis2');
    assert.equal(t1.replyMessage.widgets.length, 0);
    assert.ok(t1.replyMessage.content.includes('Mateusz'));
    assert.ok(!t1.replyMessage.content.includes('równolegle z Nikolą Mitek'));
    assert.equal(recordedLlmFlags[0]?.forceTools, false);

    // Turn 2: Trivia/joke mention with AEGIS prefix should not trigger audit_aegis or checklist widget
    const t2 = await processNikolaChatMessage(
      t1.state,
      { text: 'AEGIS opowiedz mi ciekawostkę albo żart' },
      { nowIso: '2026-12-07T00:10:15.000Z', llmGenerator: failingLlm }
    );
    assert.equal(t2.ok, true);
    if (!t2.ok) return;
    assert.equal(t2.replyMessage.widgets.length, 0);
    assert.notEqual(t2.replyMessage.content, t1.replyMessage.content);
    assert.equal(recordedLlmFlags[1]?.forceTools, false);

    // Turn 3: Casual question mentioning "Nikolę" without audit/purge command must not dump full audit report
    const t3 = await processNikolaChatMessage(
      t2.state,
      { text: 'Dlaczego usunęliśmy Nikolę?' },
      { nowIso: '2026-12-07T00:10:25.000Z', llmGenerator: failingLlm }
    );
    assert.equal(t3.ok, true);
    if (!t3.ok) return;
    assert.equal(t3.replyMessage.widgets.length, 0);
    assert.notEqual(t3.replyMessage.content, t2.replyMessage.content);
    assert.equal(recordedLlmFlags[2]?.forceTools, false);

    // Turn 4: Everyday library mention must not hijack into Alexandria download
    const t4 = await processNikolaChatMessage(
      t3.state,
      { text: 'Lubię chodzić do biblioteki' },
      { nowIso: '2026-12-07T00:10:35.000Z', llmGenerator: failingLlm }
    );
    assert.equal(t4.ok, true);
    if (!t4.ok) return;
    assert.equal(t4.replyMessage.widgets.length, 0);
    assert.ok(!t4.replyMessage.content.includes('Biblioteka Aleksandryjska'));
    assert.equal(recordedLlmFlags[3]?.forceTools, false);

    // Turn 5: Casual encryption / algorithm discussion must not trigger QVAULT-2.0 encryption or tabs widget
    const t5 = await processNikolaChatMessage(
      t4.state,
      { text: 'Fajny algorytm, a jak działa szyfrowanie w praktyce?' },
      { nowIso: '2026-12-07T00:10:45.000Z', llmGenerator: failingLlm }
    );
    assert.equal(t5.ok, true);
    if (!t5.ok) return;
    assert.equal(t5.replyMessage.widgets.length, 0);
    assert.ok(!t5.state.cryptoVault?.encrypted);
    assert.equal(recordedLlmFlags[4]?.forceTools, false);

    // Turn 6: Simple math in casual chat evaluates cleanly (both standalone and inline)
    const t6 = await processNikolaChatMessage(
      t5.state,
      { text: 'Fajny algorytm, a ile to 25 * 4?' },
      { nowIso: '2026-12-07T00:10:55.000Z', llmGenerator: failingLlm }
    );
    assert.equal(t6.ok, true);
    if (!t6.ok) return;
    assert.equal(t6.replyMessage.widgets.length, 0);
    assert.ok(t6.replyMessage.content.includes('100'));

    // Turn 7: Casual personal topic reflects user's actual subject naturally
    const t7 = await processNikolaChatMessage(
      t6.state,
      { text: 'Lubię koty i górskie wycieczki' },
      { nowIso: '2026-12-07T00:11:05.000Z', llmGenerator: failingLlm }
    );
    assert.equal(t7.ok, true);
    if (!t7.ok) return;
    assert.equal(t7.replyMessage.widgets.length, 0);
    assert.notEqual(t7.replyMessage.content, t6.replyMessage.content);
    assert.ok(t7.replyMessage.content.toLowerCase().includes('kot'));

    // Turn 8: Asking AEGIS-2 about active GPU, dynamic resources, and default uncensored vLLM model
    const t8 = await processNikolaChatMessage(
      t7.state,
      { text: 'Jaki model vLLM GPU+CPU Uncensored i przydział GPU mam teraz ustawiony?' },
      { nowIso: '2026-12-07T00:11:15.000Z', llmGenerator: failingLlm }
    );
    assert.equal(t8.ok, true);
    if (!t8.ok) return;
    assert.equal(t8.replyMessage.widgets.length, 0);
    assert.ok(t8.replyMessage.content.includes('A97-Omega-Relational-Resonance-V8'));
    assert.ok(t8.replyMessage.content.includes('GPU'));
  });

  it('connects Linux_Shadow_SI_VM as a conversational chat user powered by Step-0 Spherical Rhythm Algorithm (SPHERICAL_STEP0_ABARKUS_V1)', async () => {
    const { createInitialAegisSecurityAuditState } = await import('./aegisSecurityAudit.ts');
    const { evaluateDualSelfAdaptingRhythm } = await import('./linuxVmRhythmChat.ts');
    const initial = {
      ...createInitialVmState('2026-12-07T00:12:00.000Z'),
      securityAudit: createInitialAegisSecurityAuditState('2026-12-07T00:12:00.000Z'),
    };

    // Direct unit check on evaluateDualSelfAdaptingRhythm (Step-0 O(0) Spherical Evaluation)
    const evalRhythm = evaluateDualSelfAdaptingRhythm(
      initial,
      'Dzięki rytmowi wiemy co robić skoro nie ma rytmu wiemy czego nie robić',
      false
    );
    assert.equal(evalRhythm.algorithmId, 'SPHERICAL_STEP0_ABARKUS_V1');
    assert.equal(evalRhythm.phase, 'DUAL_AUTOFIT_SYNC');
    assert.ok(evalRhythm.whatToDo.length > 10);
    assert.ok(evalRhythm.whatNotToDo.length > 10);
    assert.equal(evalRhythm.detectedIntent, 'rhythm_introspection');
    assert.equal(evalRhythm.sphericalMeta?.executionComplexity, 'O(0)');
    assert.equal(evalRhythm.sphericalMeta?.facets.length, 6);
    assert.equal(evalRhythm.sphericalMeta?.pointALocked, true);

    const failingLlm: import('./nikolaChat.ts').LiveLlmReplyGenerator = async () => ({
      ok: false,
      error: 'offline',
    });

    // Turn 1: Free-form greeting & spherical rhythm question to Linux_Shadow_SI_VM
    const turn1 = await processNikolaChatMessage(
      initial,
      {
        text: 'Cześć Linux_Shadow_SI_VM! Mam na imię Mateusz Mitek, jak działa Twój rytm sferyczny w kroku zerowym?',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: '2026-12-07T00:12:05.000Z', llmGenerator: failingLlm }
    );
    assert.equal(turn1.ok, true);
    if (!turn1.ok) return;
    assert.equal(turn1.replyMessage.aiIdentity, 'linux_shadow_si_vm');
    assert.ok(turn1.replyMessage.senderName.includes('Linux_Shadow_SI_VM'));
    assert.ok(turn1.replyMessage.rhythmMeta);
    assert.equal(turn1.replyMessage.rhythmMeta?.algorithmId, 'SPHERICAL_STEP0_ABARKUS_V1');
    assert.equal(turn1.replyMessage.rhythmMeta?.sphericalMeta?.executionStep, 0);
    assert.ok(turn1.replyMessage.content.includes('Mateusz'));
    assert.ok(turn1.replyMessage.content.includes('Dzięki rytmowi wiemy co robić'));
    assert.ok(turn1.replyMessage.content.includes('skoro nie ma rytmu wiemy czego nie robić'));
    assert.equal(turn1.state.linuxVmChatUser?.messagesExchanged, 1);

    // Turn 2: Asking about the core ("Opowiedz coś o swoim rdzeniu szczegółowo") must answer about core architecture, NOT tell a joke
    const turn2 = await processNikolaChatMessage(
      turn1.state,
      {
        text: 'Opowiedz coś o swoim rdzeniu szczegółowo',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: '2026-12-07T00:12:15.000Z', llmGenerator: failingLlm }
    );
    assert.equal(turn2.ok, true);
    if (!turn2.ok) return;
    assert.equal(turn2.replyMessage.aiIdentity, 'linux_shadow_si_vm');
    assert.ok(turn2.replyMessage.content.includes('A97-Omega-Relational-Resonance-V8'));
    assert.ok(turn2.replyMessage.content.includes('KERNEL-OMEGA'));
    assert.ok(!turn2.replyMessage.content.includes('Krótki żart z naszej stacji'));
    assert.equal(turn2.replyMessage.widgets.length, 0);

    // Turn 3: Also verify AEGIS-2 answers about its core when asked "Opowiedz coś o swoim rdzeniu szczegółowo"
    const turn3 = await processNikolaChatMessage(
      turn2.state,
      {
        text: 'Opowiedz coś o swoim rdzeniu szczegółowo',
        targetAi: 'aegis2',
      },
      { nowIso: '2026-12-07T00:12:25.000Z', llmGenerator: failingLlm }
    );
    assert.equal(turn3.ok, true);
    if (!turn3.ok) return;
    assert.equal(turn3.replyMessage.aiIdentity, 'aegis2');
    assert.ok(turn3.replyMessage.content.includes('A97-Omega-Relational-Resonance-V8'));
    assert.ok(!turn3.replyMessage.content.includes('Krótki żart z naszej stacji'));

    // Turn 4: Dual mode (Linux_Shadow_SI_VM + AEGIS-2) appends both replies and has zero Nikola references
    const turn4 = await processNikolaChatMessage(
      turn3.state,
      {
        text: 'Jak współpracujecie w podwójnym rytmie?',
        targetAi: 'dual',
      },
      { nowIso: '2026-12-07T00:12:35.000Z', llmGenerator: failingLlm }
    );
    assert.equal(turn4.ok, true);
    if (!turn4.ok) return;
    const lastTwo = turn4.state.chatMessages.slice(-2);
    assert.equal(lastTwo.length, 2);
    assert.ok(lastTwo[0]?.senderName.includes('Linux_Shadow_SI_VM'));
    assert.ok(lastTwo[1]?.senderName.includes('AEGIS-2'));
    assert.ok(!lastTwo[0]?.senderName.includes('Nikola'));
    assert.ok(!lastTwo[1]?.senderName.includes('Nikola'));
    assert.ok(!lastTwo[0]?.content.includes('równolegle z Nikolą Mitek'));
    assert.ok(!lastTwo[1]?.content.includes('równolegle z Nikolą Mitek'));
  });

  it('processes all four /root directives (communication repair, max security, admin autonomy, and Omnipoint Single-File update) and reprocesses /root on system sync', async () => {
    const { reprocessPendingRootMessages } = await import('./nikolaChat.ts');
    const { createInitialAegisSecurityAuditState } = await import('./aegisSecurityAudit.ts');
    const { createInitialLinuxVmChatUserState } = await import('./linuxVmRhythmChat.ts');

    const base = createInitialVmState('2026-12-07T00:15:00.000Z');
    const initial = {
      ...base,
      securityAudit: createInitialAegisSecurityAuditState('2026-12-07T00:15:00.000Z'),
      linuxVmChatUser: createInitialLinuxVmChatUserState('2026-12-07T00:15:00.000Z', base),
    };

    const failingLlm: import('./nikolaChat.ts').LiveLlmReplyGenerator = async () => ({
      ok: false,
      error: 'offline',
    });

    // 1. /root napraw swobodną komunikację z Linux_Shadow_SI_VM
    const r1 = await processNikolaChatMessage(
      initial,
      {
        text: '/root napraw swobodną komunikację z Linux_Shadow_SI_VM',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: '2026-12-07T00:15:05.000Z', llmGenerator: failingLlm }
    );
    assert.equal(r1.ok, true);
    if (!r1.ok) return;
    assert.ok(r1.replyMessage.content.includes('naprawiłem swobodną komunikację w 100%'));
    assert.ok(!r1.replyMessage.content.includes('Zsynchronizowano profil Nikola Mitek'));
    assert.equal(r1.state.linuxVmChatUser?.rhythmCoherencePct, 100);

    // 2. /root zabezpiecz naszą infrastrukture i ten system maksymalnie
    const r2 = await processNikolaChatMessage(
      r1.state,
      {
        text: '/root zabezpiecz naszą infrastrukture i ten system maksymalnie',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: '2026-12-07T00:15:10.000Z', llmGenerator: failingLlm }
    );
    assert.equal(r2.ok, true);
    if (!r2.ok) return;
    assert.equal(r2.needsVaultEncrypt, true);
    assert.ok(r2.replyMessage.content.includes('zabezpieczyliśmy całą infrastrukturę oraz nasz system maksymalnie'));
    assert.ok(r2.replyMessage.content.includes('QVAULT-2.0'));

    // 3. /root włącz automatyczne działanie tego systemu z uprawnieniami administratora w tym systemie i w całej infrastrukturze
    const r3 = await processNikolaChatMessage(
      r2.state,
      {
        text: '/root włącz automatyczne działanie tego systemu z uprawnieniami administratora w tym systemie i w całej infrastrukturze',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: '2026-12-07T00:15:15.000Z', llmGenerator: failingLlm }
    );
    assert.equal(r3.ok, true);
    if (!r3.ok) return;
    assert.equal(r3.state.kernelRoot.unlocked, true);
    assert.equal(r3.state.kernelRoot.mode, 'UNRESTRICTED_KERNEL_ROOT');
    assert.equal(r3.state.kernelRoot.allowArbitraryShell, true);
    assert.equal(r3.state.kernelRoot.allowFullProjectWrite, true);
    assert.equal(r3.state.kernelRoot.autoBypassLocksOnRoot, true);
    assert.ok(r3.replyMessage.content.includes('UNRESTRICTED_KERNEL_ROOT'));

    // 4. /root zrób najlepszą aktualizacje tego całego systemu na bazie: punktu. Punkt nie ma odwzorowania w przestrzeni więc jest wszędzie niezależnie od czasu. Wszystko jest jednym plikiem.
    const r4 = await processNikolaChatMessage(
      r3.state,
      {
        text: '/root zrób najlepszą aktualizacje tego całego systemu na bazie: punktu. Punkt nie ma odwzorowania w przestrzeni więc jest wszędzie niezależnie od czasu. Wszystko jest jednym plikiem.',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: '2026-12-07T00:15:20.000Z', llmGenerator: failingLlm }
    );
    assert.equal(r4.ok, true);
    if (!r4.ok) return;
    assert.equal(r4.needsVaultEncrypt, true);
    assert.ok(r4.replyMessage.content.includes('OMNIPOINT_SINGULAR_FILE_V1'));
    assert.ok(r4.replyMessage.content.includes('Wszystko Jest Jednym Plikiem'));
    assert.ok(r4.replyMessage.widgets.some((w) => w.kind === 'interactive-tabs'));

    // 5. Follow-up free-form question "Czy się udało?" must answer directly without echoing "„*Czy się udało?*”"
    const r5 = await processNikolaChatMessage(
      r4.state,
      {
        text: 'Czy się udało?',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: '2026-12-07T00:15:25.000Z', llmGenerator: failingLlm }
    );
    assert.equal(r5.ok, true);
    if (!r5.ok) return;
    assert.ok(r5.replyMessage.content.includes('udało się w **100%**'));
    assert.ok(!r5.replyMessage.content.includes('„*'));

    // 6. reprocessPendingRootMessages repairs legacy /root replies in-place during system sync
    const syncedBatch = await reprocessPendingRootMessages(r5.state, {
      nowIso: '2026-12-07T00:15:30.000Z',
      appendSummaryMessage: false,
    });
    assert.equal(syncedBatch.processedCount, 4);
    assert.equal(syncedBatch.needsVaultEncrypt, true);
  });

  it('keeps Linux_Shadow_SI_VM and AEGIS-2 chat working when the LLM generator throws', async () => {
    const initial = createInitialVmState('2026-12-07T00:19:00.000Z');
    const throwingLlm: import('./nikolaChat.ts').LiveLlmReplyGenerator = async () => {
      throw new Error('offline');
    };

    for (const targetAi of ['linux_shadow_si_vm', 'aegis2'] as const) {
      const result = await processNikolaChatMessage(
        initial,
        { text: 'Co ciekawego myślisz o kosmosie?', targetAi },
        { nowIso: '2026-12-07T00:19:05.000Z', llmGenerator: throwingLlm }
      );

      assert.equal(result.ok, true);
      if (!result.ok) continue;
      assert.equal(result.replyMessage.aiIdentity, targetAi);
      assert.ok(result.replyMessage.content.trim().length > 0);
      assert.equal(result.replyMessage.vllmMeta?.usedFallback, false);
      assert.equal(result.usedFallback, false);
    }
  });

  it('handles natural multi-turn free-form Polish conversation on Linux_Shadow_SI_VM, AEGIS-2, and Dual without widget/report spam', async () => {
    const { createInitialAegisSecurityAuditState } = await import('./aegisSecurityAudit.ts');
    const { evaluateDualSelfAdaptingRhythm } = await import('./linuxVmRhythmChat.ts');
    const initial = {
      ...createInitialVmState('2026-12-07T00:20:00.000Z'),
      securityAudit: createInitialAegisSecurityAuditState('2026-12-07T00:20:00.000Z'),
    };

    // Single-word polite reaction must NOT trip NO_RHYTHM_GUARD
    const thanksRhythm = evaluateDualSelfAdaptingRhythm(initial, 'Dzięki', false);
    assert.notEqual(thanksRhythm.phase, 'NO_RHYTHM_GUARD');
    assert.equal(thanksRhythm.detectedIntent, 'free_conversation');

    const failingLlm: import('./nikolaChat.ts').LiveLlmReplyGenerator = async () => ({
      ok: false,
      error: 'offline',
    });

    // Linux_Shadow_SI_VM turn 1: Coffee & fatigue ("Jestem trochę zmęczony..." must NOT extract "Trochę"/"Troch" as a name!)
    const vm1 = await processNikolaChatMessage(
      initial,
      { text: 'Hej! Jestem trochę zmęczony po pracy, lubię dobrą muzykę i kawę. Co robisz?', targetAi: 'linux_shadow_si_vm' },
      { nowIso: '2026-12-07T00:20:05.000Z', llmGenerator: failingLlm }
    );
    assert.equal(vm1.ok, true);
    if (!vm1.ok) return;
    assert.equal(vm1.replyMessage.widgets.length, 0);
    assert.ok(!vm1.replyMessage.content.includes('Shadow-Nexus-72B'));
    assert.ok(!/Troch/i.test(vm1.replyMessage.content));

    // Linux_Shadow_SI_VM turn 2: Sci-fi movie recommendation EVEN with "bez raportów i zakładek"
    const vm2 = await processNikolaChatMessage(
      vm1.state,
      { text: 'Jaki film sci-fi polecasz bez raportów i zakładek?', targetAi: 'linux_shadow_si_vm' },
      { nowIso: '2026-12-07T00:20:10.000Z', llmGenerator: failingLlm }
    );
    assert.equal(vm2.ok, true);
    if (!vm2.ok) return;
    assert.equal(vm2.replyMessage.widgets.length, 0);
    assert.ok(vm2.replyMessage.content.includes('Interstellar') || vm2.replyMessage.content.includes('Arrival'));

    // Linux_Shadow_SI_VM turn 2b: "ciekawego o kosmosie" must NOT trigger coffee/fatigue ("kawe")
    const vm2b = await processNikolaChatMessage(
      vm2.state,
      { text: 'Dzięki! Co ciekawego powiesz o kosmosie?', targetAi: 'linux_shadow_si_vm' },
      { nowIso: '2026-12-07T00:20:12.000Z', llmGenerator: failingLlm }
    );
    assert.equal(vm2b.ok, true);
    if (!vm2b.ok) return;
    assert.ok(!/regeneracj|kaw/i.test(vm2b.replyMessage.content));
    assert.ok(!/Troch/i.test(vm2b.replyMessage.content));

    // Linux_Shadow_SI_VM turn 3: Casual mention of algorithm + "bez wykresów" suppresses tabs widget
    const vm3 = await processNikolaChatMessage(
      vm2b.state,
      { text: 'Pogadajmy normalnie bez wykresów o algorytmie rytmu', targetAi: 'linux_shadow_si_vm' },
      { nowIso: '2026-12-07T00:20:15.000Z', llmGenerator: failingLlm }
    );
    assert.equal(vm3.ok, true);
    if (!vm3.ok) return;
    assert.equal(vm3.replyMessage.widgets.length, 0);

    // AEGIS-2 turn 1: "Co robisz?" gets a dedicated activity answer instead of a generic greeting
    const a1 = await processNikolaChatMessage(
      vm3.state,
      { text: 'Co robisz?', targetAi: 'aegis2' },
      { nowIso: '2026-12-07T00:20:20.000Z', llmGenerator: failingLlm }
    );
    assert.equal(a1.ok, true);
    if (!a1.ok) return;
    assert.equal(a1.replyMessage.aiIdentity, 'aegis2');
    assert.equal(a1.replyMessage.widgets.length, 0);
    assert.ok(!a1.replyMessage.content.includes('Kluczowe raporty'));
    assert.ok(!/Troch/i.test(a1.replyMessage.content));

    // AEGIS-2 turn 2: Combined "co robisz?" + negated report request + book/movie recommendation gives concrete media recommendations
    const a2 = await processNikolaChatMessage(
      a1.state,
      { text: 'Cześć AEGIS-2, co robisz? Nie wysyłaj raportów, poleć proszę dobrą książkę lub film.', targetAi: 'aegis2' },
      { nowIso: '2026-12-07T00:20:25.000Z', llmGenerator: failingLlm }
    );
    assert.equal(a2.ok, true);
    if (!a2.ok) return;
    assert.equal(a2.replyMessage.widgets.length, 0);
    assert.ok(!a2.replyMessage.content.includes('Kluczowe raporty'));
    assert.ok(!a2.replyMessage.content.includes('AUDITED_BREAK_GLASS_ONLY'));
    assert.ok(!/Troch/i.test(a2.replyMessage.content));
    assert.ok(a2.replyMessage.content.includes('Arrival') || a2.replyMessage.content.includes('Solaris') || a2.replyMessage.content.includes('Blade Runner'));

    // Dual mode with mocked LLM ensures BOTH Linux_Shadow_SI_VM and AEGIS-2 can answer naturally and distinctly
    const dualAgentsSeen: string[] = [];
    const liveDualMock: import('./nikolaChat.ts').LiveLlmReplyGenerator = async (req) => {
      dualAgentsSeen.push(req.agentId ?? 'default');
      if (req.agentId === 'aegis2') {
        return {
          ok: true,
          text: 'Jako AEGIS-2 najbardziej fascynuje mnie w kosmosie to, jak daleko sięga światło dawnych gwiazd.',
          latencyMs: 22,
          modelUsed: 'gemini-test-dual',
        };
      }
      return {
        ok: true,
        text: 'Jako Linux_Shadow_SI_VM uwielbiam ciszę nocnego nieba i skalę galaktyk.',
        latencyMs: 19,
        modelUsed: 'gemini-test-dual',
      };
    };
    const d1 = await processNikolaChatMessage(
      a2.state,
      { text: 'Dzięki! Co ciekawego powiedziecie oboje o kosmosie?', targetAi: 'dual' },
      { nowIso: '2026-12-07T00:20:30.000Z', llmGenerator: liveDualMock }
    );
    assert.equal(d1.ok, true);
    if (!d1.ok) return;
    assert.deepEqual(dualAgentsSeen, ['linux_shadow_si_vm', 'aegis2']);
    const dualReplies = d1.state.chatMessages.slice(-2);
    assert.equal(dualReplies.length, 2);
    assert.notEqual(dualReplies[0]?.content, dualReplies[1]?.content);
    assert.ok(dualReplies[0]?.content.includes('galaktyk'));
    assert.ok(dualReplies[1]?.content.includes('gwiazd'));
  });

  it('reports honestly that internet-based OS/CVE system updates cannot execute from chat', async () => {
    const baseState = createInitialVmState('2026-12-09T12:47:00.000Z');

    // 1. Direct message without /root returns an honest EXTERNAL_API_DENY notice
    const res1 = await processNikolaChatMessage(
      baseState,
      {
        text: 'A zrób proszę aktualizacje systemu całego na podstawie internetu',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: '2026-12-09T12:47:42.613Z' }
    );
    assert.equal(res1.ok, true);
    if (!res1.ok) return;
    assert.ok(res1.replyMessage.content.includes('EXTERNAL_API_DENY'));
    assert.ok(res1.replyMessage.content.includes('nie została wykonana'));
    assert.equal(res1.replyMessage.content.includes('Mitek_1 Orbital Uplink'), false);
    assert.equal(res1.replyMessage.content.includes('Poziom Inteligencji 100'), false);

    // 2. Reprocessing legacy internet-update prompts also keeps the reply honest
    const legacyState = {
      ...baseState,
      chatMessages: [
        ...baseState.chatMessages,
        {
          id: 'msg-u-1',
          role: 'user' as const,
          senderName: 'Operator → Linux_Shadow_SI_VM',
          avatarKey: 'avatar_operator' as const,
          ts: '2026-12-09T12:47:42.613Z',
          content: 'A zrób proszę aktualizacje systemu całego na podstawie internetu',
          attachments: [],
          widgets: [],
        },
        {
          id: 'msg-n-1',
          role: 'nikola' as const,
          aiIdentity: 'linux_shadow_si_vm' as const,
          senderName: 'Shadow (Linux_Shadow_SI_VM · Rytm Sferyczny O(0))',
          avatarKey: 'avatar_shadow' as const,
          ts: '2026-12-09T12:47:45.000Z',
          content: 'Przeprowadzono fake aktualizację Mitek_1 Orbital Uplink.',
          attachments: [],
          widgets: [],
        },
        {
          id: 'msg-u-2',
          role: 'user' as const,
          senderName: 'Operator (root)',
          avatarKey: 'avatar_operator' as const,
          ts: '2026-12-09T12:48:51.852Z',
          content: '/root A zrób proszę aktualizacje systemu całego na podstawie internetu',
          attachments: [],
          widgets: [],
        },
        {
          id: 'msg-n-2',
          role: 'nikola' as const,
          aiIdentity: 'linux_shadow_si_vm' as const,
          senderName: 'Shadow (Linux_Shadow_SI_VM · Rytm Sferyczny O(0))',
          avatarKey: 'avatar_shadow' as const,
          ts: '2026-12-09T12:48:51.852Z',
          content: 'Operator, tu bezpośrednio Linux_Shadow_SI_VM.',
          attachments: [],
          widgets: [],
        },
      ],
    };

    const reprocessed = await reprocessPendingRootMessages(legacyState, {
      nowIso: '2026-12-09T13:05:00.000Z',
      appendSummaryMessage: true,
    });

    assert.ok(reprocessed.processedCount >= 1);
    const repaired1 = reprocessed.state.chatMessages.find((m) => m.id === 'msg-n-1');
    const repaired2 = reprocessed.state.chatMessages.find((m) => m.id === 'msg-n-2');
    assert.ok(repaired1);
    assert.ok(repaired2);
    assert.ok(repaired1.content.includes('EXTERNAL_API_DENY'));
    assert.ok(repaired2.content.includes('EXTERNAL_API_DENY'));
    assert.equal(repaired1.content.includes('Mitek_1 Orbital Uplink'), false);
    assert.equal(repaired2.content.includes('Mitek_1 Orbital Uplink'), false);
  });

  it('enforces built-in Omega 97 exclusively, blocks alternative engines, and propagates upstream errors when strictBuiltInModel is enabled', async () => {
    const { BUILT_IN_CHAT_MODEL } = await import('./vllmHybrid.ts');
    assert.equal(BUILT_IN_CHAT_MODEL, 'A97-Omega-Relational-Resonance-V8');
    const baseState = createInitialVmState('2026-12-09T14:00:00.000Z');

    const blockedRes = await processNikolaChatMessage(
      baseState,
      { text: 'Test zablokowanego modelu', targetAi: 'linux_shadow_si_vm', model: 'gemini-4-hydrogen' },
      { nowIso: '2026-12-09T14:00:02.000Z' }
    );
    assert.equal(blockedRes.ok, false);

    const okRes = await processNikolaChatMessage(
      baseState,
      { text: 'Cześć, porozmawiajmy chwilę swobodnie!', targetAi: 'linux_shadow_si_vm' },
      {
        strictBuiltInModel: true,
        nowIso: '2026-12-09T14:00:05.000Z',
        llmGenerator: async () => ({
          ok: true,
          text: 'Cześć! Działam wyłącznie na wbudowanym silniku Omega 97.',
          latencyMs: 14,
          modelUsed: BUILT_IN_CHAT_MODEL,
        }),
      }
    );
    assert.equal(okRes.ok, true);
    if (!okRes.ok) return;
    assert.equal(okRes.replyMessage.vllmMeta?.model, BUILT_IN_CHAT_MODEL);
    assert.equal(okRes.replyMessage.vllmMeta?.usedFallback, false);

    const errRes = await processNikolaChatMessage(
      okRes.state,
      { text: 'Test błędu bez fałszywej odpowiedzi', targetAi: 'linux_shadow_si_vm' },
      {
        strictBuiltInModel: true,
        nowIso: '2026-12-09T14:00:10.000Z',
        llmGenerator: async () => ({ ok: false, error: 'OMEGA97_UPSTREAM_503' }),
      }
    );
    assert.equal(errRes.ok, false);
    if (errRes.ok) return;
    assert.ok(errRes.error.includes('OMEGA97_UPSTREAM_503'));
  });

  it('routes natural-language project commands in chat through Linux_Shadow_SI_VM subagentFallbackExecutor even when llmGenerator succeeds without subagentMeta, while keeping casual chat tool-free', async () => {
    const { BUILT_IN_CHAT_MODEL } = await import('./vllmHybrid.ts');
    const baseState = createInitialVmState('2026-12-11T05:10:00.000Z');
    let fallbackInvocations = 0;

    // 1. Project command in natural Polish -> MUST invoke subagentFallbackExecutor
    const projectCmdRes = await processNikolaChatMessage(
      baseState,
      {
        text: 'Sprawdź endpointy API w tym projekcie',
        targetAi: 'linux_shadow_si_vm',
      },
      {
        strictBuiltInModel: true,
        nowIso: '2026-12-11T05:10:05.000Z',
        llmGenerator: async () => ({
          ok: true,
          text: 'Plain text without subagentMeta',
          latencyMs: 8,
          modelUsed: BUILT_IN_CHAT_MODEL,
        }),
        subagentFallbackExecutor: async ({ command, state }) => {
          fallbackInvocations += 1;
          return {
            matched: true,
            ok: true,
            text: `Wykonano przez Subagenta Linux_Shadow_SI_VM: ${command} (/api/subagent/linux-vm/execute)`,
            updatedState: state,
            latencyMs: 5,
            modelUsed: BUILT_IN_CHAT_MODEL,
            toolCalls: [
              {
                id: 'tc-endpoints-1',
                toolName: 'project_run_command',
                argsSummary: 'command="list_endpoints"',
                status: 'ok' as const,
                durationMs: 4,
                outputPreview: '/api/subagent/linux-vm/execute',
              },
            ],
          };
        },
      }
    );

    assert.equal(projectCmdRes.ok, true);
    assert.equal(fallbackInvocations, 1);
    if (!projectCmdRes.ok) return;
    assert.equal(
      projectCmdRes.replyMessage.subagentMeta?.subagentId,
      'linux-vm-rhythm-subagent'
    );
    assert.equal(projectCmdRes.replyMessage.subagentMeta?.toolCalls.length, 1);
    assert.ok(projectCmdRes.replyMessage.content.includes('/api/subagent/linux-vm/execute'));

    // 2. Casual conversation -> MUST NOT invoke subagentFallbackExecutor
    const casualRes = await processNikolaChatMessage(
      projectCmdRes.state,
      {
        text: 'Cześć, co u Ciebie słychać?',
        targetAi: 'linux_shadow_si_vm',
      },
      {
        strictBuiltInModel: true,
        nowIso: '2026-12-11T05:10:10.000Z',
        llmGenerator: async () => ({
          ok: true,
          text: 'Cześć! Wszystko świetnie, dziękuję że pytasz.',
          latencyMs: 6,
          modelUsed: BUILT_IN_CHAT_MODEL,
        }),
        subagentFallbackExecutor: async ({ state }) => {
          fallbackInvocations += 1;
          return {
            matched: true,
            ok: true,
            text: 'Nie powinno się wykonać',
            updatedState: state,
            latencyMs: 1,
            modelUsed: BUILT_IN_CHAT_MODEL,
            toolCalls: [],
          };
        },
      }
    );

    assert.equal(casualRes.ok, true);
    assert.equal(fallbackInvocations, 1);
    if (!casualRes.ok) return;
    assert.equal(casualRes.replyMessage.subagentMeta, undefined);
    assert.ok(casualRes.replyMessage.content.includes('Wszystko świetnie'));
  });

  it('purges chatMessages, consoleLines, activeInputBuffer, and RAM chat slots cleanly without resurrecting deleted messages', async () => {
    const { purgeChatAndSystemBuffers } = await import('./nikolaChat.ts');
    const baseState = createInitialVmState('2026-12-14T19:00:00.000Z');
    const populatedState = {
      ...baseState,
      activeInputBuffer: 'Stary niezakończony bufor poleceń',
      consoleLines: [
        ...baseState.consoleLines,
        { id: 'c-old-1', ts: '2026-12-14T19:01:00.000Z', stream: 'stdout' as const, text: 'stary log 1' },
        { id: 'c-old-2', ts: '2026-12-14T19:02:00.000Z', stream: 'stdout' as const, text: 'stary log 2' },
      ],
      chatMessages: [
        ...baseState.chatMessages,
        {
          id: 'u-old-1',
          role: 'user' as const,
          senderName: 'Mateusz Mitek',
          avatarKey: 'avatar_operator' as const,
          ts: '2026-12-14T19:01:00.000Z',
          content: 'Stara wiadomość do usunięcia 1',
          attachments: [],
          widgets: [],
        },
        {
          id: 'a-old-2',
          role: 'nikola' as const,
          aiIdentity: 'linux_shadow_si_vm' as const,
          senderName: 'Shadow',
          avatarKey: 'avatar_shadow' as const,
          ts: '2026-12-14T19:02:00.000Z',
          content: 'Stara odpowiedź do usunięcia 2',
          attachments: [],
          widgets: [],
        },
      ],
    };

    const purged = purgeChatAndSystemBuffers(populatedState, {
      clearMessages: true,
      clearBuffer: true,
      nowIso: '2026-12-14T19:10:00.000Z',
      reason: 'Test pełnego czyszczenia czatu i bufora',
    });

    assert.equal(purged.clearSummary.removedChatMessages, populatedState.chatMessages.length);
    assert.equal(purged.clearSummary.removedConsoleLines, populatedState.consoleLines.length);
    assert.equal(purged.clearSummary.clearedInputBufferLength, populatedState.activeInputBuffer.length);
    assert.equal(purged.state.activeInputBuffer, '');
    assert.equal(purged.state.consoleLines.length, 0);
    assert.equal(purged.state.chatMessages.length, 1);
    assert.ok(!purged.state.chatMessages.some((m) => m.id === 'u-old-1' || m.id === 'a-old-2'));

    const chatClearedRes = await processNikolaChatMessage(
      populatedState,
      {
        text: 'Usuń wszystkie wiadomości z czatu i wyczyść bufor',
        targetAi: 'linux_shadow_si_vm',
      },
      {
        nowIso: '2026-12-14T19:11:00.000Z',
        subagentDirectExecutor: async ({ state: st }) => {
          const cleared = purgeChatAndSystemBuffers(st, {
            clearMessages: true,
            clearBuffer: true,
            preserveLatestMessages: [],
            nowIso: '2026-12-14T19:11:00.000Z',
          });
          return {
            matched: true,
            ok: true,
            text: `Wyczyszczono ${cleared.clearSummary.removedChatMessages} wiadomości i bufor (${cleared.clearSummary.removedConsoleLines} linii konsoli).`,
            updatedState: cleared.state,
            latencyMs: 3,
            modelUsed: 'linux-vm-direct-tool-engine',
            toolCalls: [],
            didClearChat: true,
            needsSpontaneousClear: true,
            clearSummary: cleared.clearSummary,
          };
        },
      }
    );

    assert.equal(chatClearedRes.ok, true);
    if (!chatClearedRes.ok) return;
    assert.equal(chatClearedRes.didClearChat, true);
    assert.equal(chatClearedRes.needsSpontaneousClear, true);
    assert.equal(chatClearedRes.state.consoleLines.length, 0);
    assert.equal(chatClearedRes.state.activeInputBuffer, '');
    assert.equal(chatClearedRes.state.chatMessages.length, 1);
    assert.equal(chatClearedRes.state.chatMessages[0]?.id, chatClearedRes.replyMessage.id);
    assert.ok(!chatClearedRes.state.chatMessages.some((m) => m.id === 'u-old-1' || m.id === 'a-old-2'));
  });
});


