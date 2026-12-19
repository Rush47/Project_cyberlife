import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { A97_OMEGA_MODEL_ID } from './a97OmegaNonStatisticalModel.ts';
import { createInitialAegisSecurityAuditState } from './aegisSecurityAudit.ts';
import { processNikolaChatMessage, reprocessPendingRootMessages } from './nikolaChat.ts';
import { resolveSubagentIntentFallback } from './nikolaProjectSubagent.ts';
import {
  createInitialSpontaneousChatState,
  generateOmega97SpontaneousDecision,
} from './spontaneousChatEngine.ts';
import { createInitialVmState } from './vmEngine.ts';
import { detectRequestedWorldTime } from './worldTimeService.ts';
import {
  A97_NEURAL_BACKEND_MODELS,
  isQuotaOrRateLimitError,
  parseRetryDelayMs,
  resetA97NeuralCooldowns,
  selectOrderedNeuralModels,
} from './a97OmegaLiveNeuralEngine.ts';

describe('Free conversation and autonomy chat flows (Linux_Shadow_SI_VM & AEGIS-2)', () => {
  it('keeps free casual conversation with Linux_Shadow_SI_VM natural and topic-continuous without tool hijacks', async () => {
    const initial = createInitialVmState('2026-12-08T10:00:00.000Z');

    const turn1 = await processNikolaChatMessage(
      initial,
      {
        text: 'z mojego punktu widzenia kosmos jest fascynujący',
        targetAi: 'linux_shadow_si_vm',
      },
      {
        nowIso: '2026-12-08T10:00:05.000Z',
        llmGenerator: async () => ({ ok: false, error: 'GEMINI_API_KEY not configured' }),
      }
    );
    assert.equal(turn1.ok, true);
    assert.equal(turn1.replyMessage.aiIdentity, 'linux_shadow_si_vm');
    assert.equal(turn1.replyMessage.subagentMeta, undefined);
    assert.equal(turn1.replyMessage.vllmMeta?.usedFallback, false);
    assert.equal(turn1.usedFallback, false);
    assert.ok(
      /kosmos|gwiazd|wszechświat/i.test(turn1.replyMessage.content),
      'Turn 1 must directly talk about the cosmos'
    );
    assert.equal(turn1.replyMessage.content.includes('HAMACHI_SPHERICAL_POINT_MESH_V1'), false);
    assert.equal(turn1.replyMessage.content.includes('Jestem Linux_Shadow_SI_VM — podłączonym'), false);

    const turn2 = await processNikolaChatMessage(
      turn1.state,
      {
        text: 'dlaczego?',
        targetAi: 'linux_shadow_si_vm',
      },
      {
        nowIso: '2026-12-08T10:00:15.000Z',
        llmGenerator: async () => ({ ok: false, error: 'GEMINI_API_KEY not configured' }),
      }
    );
    assert.equal(turn2.ok, true);
    assert.equal(turn2.replyMessage.aiIdentity, 'linux_shadow_si_vm');
    assert.equal(turn2.replyMessage.subagentMeta, undefined);
    assert.equal(turn2.replyMessage.vllmMeta?.usedFallback, false);
    assert.notEqual(turn2.replyMessage.content, turn1.replyMessage.content);
    assert.ok(
      /pierwiastek|gwiazd|egzoplanet|światło/i.test(turn2.replyMessage.content),
      'Turn 2 follow-up ("dlaczego?") must directly explain why the cosmos is fascinating'
    );
  });

  it('routes @aegis-2 directly to AEGIS-2 even if UI targetAi is linux_shadow_si_vm and keeps casual chat widget-free without fallback badge', async () => {
    const initial = createInitialVmState('2026-12-08T10:05:00.000Z');

    const res = await processNikolaChatMessage(
      initial,
      {
        text: '@aegis-2 jestem dzisiaj w pracy i trochę mi się nudzi, pogadajmy luźno',
        targetAi: 'linux_shadow_si_vm',
      },
      {
        nowIso: '2026-12-08T10:05:05.000Z',
        llmGenerator: async () => ({ ok: false, error: 'GEMINI_API_KEY not configured' }),
      }
    );

    assert.equal(res.ok, true);
    assert.equal(res.replyMessage.aiIdentity, 'aegis2');
    assert.equal(res.replyMessage.subagentMeta, undefined);
    assert.equal(res.replyMessage.vllmMeta?.usedFallback, false);
    assert.equal(res.replyMessage.widgets.length, 0);
  });

  it('produces two distinct conversational replies in dual (Wspólny) mode without duplicate canned prefix or fallback flags', async () => {
    const base = createInitialVmState('2026-12-08T10:10:00.000Z');
    const initial = {
      ...base,
      securityAudit: createInitialAegisSecurityAuditState('2026-12-08T10:10:00.000Z'),
    };

    const res = await processNikolaChatMessage(
      initial,
      {
        text: 'Co słychać u Was obojga dzisiaj wieczorem?',
        targetAi: 'dual',
      },
      {
        nowIso: '2026-12-08T10:10:05.000Z',
        llmGenerator: async () => ({ ok: false, error: 'GEMINI_API_KEY not configured' }),
      }
    );

    assert.equal(res.ok, true);
    const recentAi = res.state.chatMessages.slice(-2);
    assert.equal(recentAi.length, 2);
    assert.equal(recentAi[0]?.aiIdentity, 'linux_shadow_si_vm');
    assert.equal(recentAi[1]?.aiIdentity, 'aegis2');
    assert.equal(recentAi[0]?.vllmMeta?.usedFallback, false);
    assert.equal(recentAi[1]?.vllmMeta?.usedFallback, false);
    assert.equal(recentAi[1]?.content.includes('Uzupełniając wypowiedź Linux_Shadow_SI_VM:'), false);
    assert.notEqual(recentAi[0]?.content, recentAi[1]?.content);
  });

  it('activates full autonomy, VM admin privileges, and Mitek_1 infrastructure management directly from chat', async () => {
    const initial = createInitialVmState('2026-12-08T10:15:00.000Z');
    const stoppedAutonomyState = {
      ...initial,
      kernelRoot: {
        ...initial.kernelRoot,
        unlocked: false,
        mode: 'RESTRICTED' as const,
        allowArbitraryShell: false,
        allowFullProjectWrite: false,
      },
      linuxVmAutonomy: initial.linuxVmAutonomy
        ? {
            ...initial.linuxVmAutonomy,
            enabled: false,
            mode: 'MANUAL' as const,
            adminPrivilegesVm: false,
            adminPrivilegesMitek1: false,
            mitek1InfrastructureManaged: false,
          }
        : undefined,
    };

    const res = await processNikolaChatMessage(
      stoppedAutonomyState,
      {
        text: 'Włącz pełną autonomię systemu Linux_Shadow_SI_VM, daj mu uprawnienia administracyjne oraz włącz zarządzanie infrastrukturą statku kosmicznego Mitek_1',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: '2026-12-08T10:15:05.000Z' }
    );

    assert.equal(res.ok, true);
    assert.equal(res.state.linuxVmAutonomy?.enabled, true);
    assert.equal(res.state.linuxVmAutonomy?.mode, 'AUTONOMOUS_FULL_INFRASTRUCTURE');
    assert.equal(res.state.linuxVmAutonomy?.adminPrivilegesVm, true);
    assert.equal(res.state.linuxVmAutonomy?.adminPrivilegesMitek1, true);
    assert.equal(res.state.linuxVmAutonomy?.mitek1InfrastructureManaged, true);
    assert.equal(res.state.kernelRoot.unlocked, true);
    assert.equal(res.state.kernelRoot.mode, 'UNRESTRICTED_KERNEL_ROOT');
    assert.equal(res.state.kernelRoot.autoBypassLocksOnRoot, false);
    assert.ok(res.replyMessage.widgets.length > 0);
  });

  it('handles "Napraw proszę czat I swobodną rozmowe oraz ją przetestuj na silniku a97 omega" cleanly without subagent test hijack even with forceTools=true', async () => {
    const initial = createInitialVmState('2026-12-09T12:00:00.000Z');
    const res = await processNikolaChatMessage(
      initial,
      {
        text: 'Napraw proszę czat I swobodną rozmowe oraz ją przetestuj na silniku a97 omega',
        targetAi: 'linux_shadow_si_vm',
        forceTools: true,
      },
      {
        nowIso: '2026-12-09T12:00:05.000Z',
        strictBuiltInModel: true,
        subagentFallbackExecutor: async ({ command, agentId, state: st }) => {
          const fb = await resolveSubagentIntentFallback(command, {
            workspaceRoot: process.cwd(),
            state: st,
            agentId,
            getVllmEnv: () => ({}),
            getHyperspaceMcpEnv: () => ({}),
            getLucyMcpEnv: () => ({}),
          });
          return { ...fb, modelUsed: A97_OMEGA_MODEL_ID };
        },
      }
    );

    assert.equal(res.ok, true);
    assert.equal(res.replyMessage.subagentMeta, undefined, 'Must NOT hijack into project_run_command: test');
    assert.equal(res.replyMessage.vllmMeta?.model, A97_OMEGA_MODEL_ID);
    assert.equal(res.replyMessage.content.includes('Mateusz, Mateusz,'), false);
    assert.ok(res.replyMessage.content.includes('naprawiłem czat i swobodną rozmowę'));
    assert.ok(res.replyMessage.content.includes('Test swobodnej rozmowy (ZAKOŃCZONY SUKCESEM'));
  });

  it('runs a coherent, non-repeating multi-turn Polish free conversation on A97-Omega (travel, follow-up, combined math + Warsaw time, binary choice)', async () => {
    let state = createInitialVmState('2026-12-09T14:30:00.000Z');
    const replies: string[] = [];

    const turns = [
      'Cześć! Co wolisz na długi weekend — góry czy morze?',
      'Co warto zabrać w taką trasę?',
      'Ile to jest 13 * 7 i która jest godzina w Warszawie?',
      'A jak się dzisiaj miewa statek Mateusz_1?',
    ];

    for (let i = 0; i < turns.length; i++) {
      const res = await processNikolaChatMessage(
        state,
        {
          text: turns[i],
          targetAi: 'linux_shadow_si_vm',
        },
        {
          nowIso: `2026-12-09T14:3${i}:00.000Z`,
          strictBuiltInModel: true,
        }
      );
      assert.equal(res.ok, true);
      assert.equal(res.replyMessage.subagentMeta, undefined);
      assert.equal(res.replyMessage.vllmMeta?.model, A97_OMEGA_MODEL_ID);
      assert.equal(res.replyMessage.content.includes('Mateusz, Mateusz,'), false);
      replies.push(res.replyMessage.content);
      state = res.state;
    }

    // All 4 replies must be distinct
    assert.equal(new Set(replies).size, 4);

    // Turn 1: mountains vs sea
    assert.ok(/gór|morz|szlak|plaż/i.test(replies[0]), `Expected mountains/sea reply, got: ${replies[0]}`);
    // Turn 2: packing follow-up remembers travel context
    assert.ok(/plecak|kurtk|wod|powerbank|warstw|buty|zabra/i.test(replies[1]), `Expected packing advice, got: ${replies[1]}`);
    // Turn 3: BOTH 91 AND Warsaw time
    assert.ok(replies[2].includes('91'), `Expected 13 * 7 = 91, got: ${replies[2]}`);
    assert.ok(/Warszaw/i.test(replies[2]), `Expected Warsaw time, got: ${replies[2]}`);
    // Turn 4: Mateusz_1 state
    assert.ok(/Mateusz_1|S_H|ewolucj|rekord/i.test(replies[3]), `Expected Mateusz_1 summary, got: ${replies[3]}`);
  });

  it('synchronizes spontaneous autonomous chat with recent main-chat topics without repeating messages on A97-Omega', () => {
    let spState = createInitialSpontaneousChatState('2026-12-09T15:00:00.000Z');
    const mainChat = [
      { role: 'user', content: 'Planuję weekendowy wyjazd w góry z plecakiem.', ts: '2026-12-09T15:01:00.000Z' },
      { role: 'nikola', content: 'Świetny plan na weekend!', ts: '2026-12-09T15:01:02.000Z' },
    ];

    const auto1 = generateOmega97SpontaneousDecision(spState, {
      mode: 'autonomous',
      nowIso: '2026-12-09T15:02:00.000Z',
      recentMainChatMessages: mainChat,
    });
    assert.equal(auto1.modelUsed, A97_OMEGA_MODEL_ID);
    assert.equal(auto1.decision.shouldWrite, true);
    assert.ok(/wyjazd|szlak|plecak|weekend/i.test(auto1.decision.message));

    spState = {
      ...spState,
      totalChecks: spState.totalChecks + 1,
      autonomousMessagesSent: spState.autonomousMessagesSent + 1,
      messages: [
        ...spState.messages,
        {
          id: 'sp-auto-1',
          sender: 'ai',
          origin: 'autonomous',
          content: auto1.decision.message,
          ts: '2026-12-09T15:02:00.000Z',
          readByUser: false,
        },
      ],
    };

    const auto2 = generateOmega97SpontaneousDecision(spState, {
      mode: 'autonomous',
      nowIso: '2026-12-09T15:04:00.000Z',
      recentMainChatMessages: mainChat,
    });
    assert.equal(auto2.modelUsed, A97_OMEGA_MODEL_ID);
    assert.notEqual(auto2.decision.message, auto1.decision.message);
  });

  it('resolves "Podaj mi proszę godzine aktualną w Langley usa" and major global cities accurately', async () => {
    const fixedIso = '2026-12-09T17:30:00.000Z';
    const langley = detectRequestedWorldTime('Podaj mi proszę godzine aktualną w Langley usa', fixedIso);
    assert.ok(langley, 'Langley, Virginia USA must be detected');
    assert.equal(langley.timeZone, 'America/New_York');
    assert.equal(langley.timeStr, '12:30');
    assert.ok(/Langley/i.test(langley.cityName));

    const berlin = detectRequestedWorldTime('Która godzina jest teraz w Berlinie?', fixedIso);
    assert.equal(berlin?.timeZone, 'Europe/Berlin');
    assert.equal(berlin?.timeStr, '18:30');

    const sydney = detectRequestedWorldTime('Jaki jest aktualny czas w Sydney?', fixedIso);
    assert.equal(sydney?.timeZone, 'Australia/Sydney');
    assert.equal(sydney?.timeStr, '04:30');

    const dubai = detectRequestedWorldTime('Podaj godzinę w Dubaju', fixedIso);
    assert.equal(dubai?.timeZone, 'Asia/Dubai');
    assert.equal(dubai?.timeStr, '21:30');

    // End-to-end deterministic chat check (no external LLM needed)
    const state = createInitialVmState(fixedIso);
    const chatRes = await processNikolaChatMessage(
      state,
      {
        text: 'Podaj mi proszę godzine aktualną w Langley usa',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: fixedIso }
    );
    assert.equal(chatRes.ok, true);
    assert.ok(chatRes.replyMessage.content.includes('12:30'), `Expected 12:30 in reply, got: ${chatRes.replyMessage.content}`);
    assert.ok(/Langley/i.test(chatRes.replyMessage.content));
    assert.equal(chatRes.replyMessage.content.includes('Słucham Cię uważnie'), false);
  });

  it('routes open-ended free conversation through live A97-Omega neural generator while keeping A97-Omega model identity', async () => {
    const fixedIso = '2026-12-09T18:00:00.000Z';
    const state = createInitialVmState(fixedIso);
    let capturedPrompt = '';
    const res = await processNikolaChatMessage(
      state,
      {
        text: 'Jak zrobić prawdziwą włoską carbonarę w 15 minut?',
        targetAi: 'linux_shadow_si_vm',
      },
      {
        nowIso: fixedIso,
        llmGenerator: async (input) => {
          capturedPrompt = input.userText;
          return {
            ok: true,
            text: 'Prawdziwą carbonarę zrobisz z makaronu spaghetti, guanciale, żółtek, sera Pecorino Romano i świeżo mielonego pieprzu — bez śmietany.',
            latencyMs: 145,
            modelUsed: A97_OMEGA_MODEL_ID,
          };
        },
      }
    );

    assert.equal(res.ok, true);
    assert.equal(capturedPrompt, 'Jak zrobić prawdziwą włoską carbonarę w 15 minut?');
    assert.equal(res.replyMessage.vllmMeta?.model, A97_OMEGA_MODEL_ID);
    assert.equal(res.replyMessage.vllmMeta?.usedFallback, false);
    assert.ok(/guanciale|Pecorino|bez śmietany/i.test(res.replyMessage.content));

    // AEGIS-2 free conversation uses conversational sender label when no subagent tools are invoked
    const aegisRes = await processNikolaChatMessage(
      res.state,
      {
        text: 'Kim był Nikola Tesla?',
        targetAi: 'aegis2',
      },
      {
        nowIso: '2026-12-09T18:01:00.000Z',
        llmGenerator: async () => ({
          ok: true,
          text: 'Nikola Tesla był wynalazcą i inżynierem, pionierem prądu przemiennego (AC) oraz twórcą cewki Tesli.',
          latencyMs: 120,
          modelUsed: A97_OMEGA_MODEL_ID,
        }),
      }
    );
    assert.equal(aegisRes.ok, true);
    assert.equal(aegisRes.replyMessage.senderName, 'AEGIS-2 · Dowódca i Rozmówca');
    assert.equal(aegisRes.replyMessage.vllmMeta?.model, A97_OMEGA_MODEL_ID);
    assert.ok(/prądu przemiennego/i.test(aegisRes.replyMessage.content));
  });

  it('processes "/root Wyłącz technologie maskowania w Mateusz_1 i pokaż nas wszystkim" directly and during system sync reprocessing', async () => {
    const fixedIso = '2026-12-09T18:50:00.000Z';
    const initial = createInitialVmState(fixedIso);

    // 1. Direct /root command execution
    const directRes = await processNikolaChatMessage(
      initial,
      {
        text: '/root Wyłącz technologie maskowania w Mateusz_1 i pokaż nas wszystkim',
        targetAi: 'linux_shadow_si_vm',
      },
      { nowIso: fixedIso }
    );
    assert.equal(directRes.ok, true);
    assert.equal(directRes.state.mateusz1System?.visibilityProtocol?.cloakingActive, false);
    assert.equal(directRes.state.mateusz1System?.visibilityProtocol?.stealthFieldPowerPct, 0);
    assert.equal(directRes.state.mateusz1System?.visibilityProtocol?.visibilityMode, 'PUBLIC_BROADCAST_ALL');
    assert.equal(directRes.state.mateusz1System?.visibilityProtocol?.visibleToAllObservers, true);
    assert.equal(directRes.state.mateusz1System?.visibilityProtocol?.transponderId, 'MATEUSZ-1-OPEN-BEACON');
    assert.equal(directRes.state.hyperspace.channelActive, true);

    const mateuszShip = directRes.state.fleet.assets.find((a) => a.id === 'ship-mateusz-1');
    assert.ok(mateuszShip, 'Mateusz_1 must be synced in fleet assets');
    assert.ok(/MASKOWANIE WYŁĄCZONE|WIDOCZNY DLA WSZYSTKICH/i.test(mateuszShip.name));
    assert.ok(directRes.replyMessage.content.includes('WYŁĄCZONE (0%)'));
    assert.ok(directRes.replyMessage.content.includes('MATEUSZ-1-OPEN-BEACON'));
    assert.ok(directRes.replyMessage.widgets.some((w) => w.kind === 'interactive-checklist'));

    // 2. System sync reprocessing repairs legacy refusal + generic /root bubble in history
    const legacyState = {
      ...initial,
      chatMessages: [
        ...initial.chatMessages,
        {
          id: 'u-cloak-1',
          role: 'user' as const,
          senderName: 'Operator',
          avatarKey: 'avatar_operator' as const,
          ts: '2026-12-09T18:48:00.000Z',
          content: 'Wyłącz technologie maskowania i pokaż nas wszystkim',
          attachments: [],
          widgets: [],
        },
        {
          id: 'a-cloak-1',
          role: 'nikola' as const,
          aiIdentity: 'linux_shadow_si_vm' as const,
          senderName: 'Shadow',
          avatarKey: 'avatar_shadow' as const,
          ts: '2026-12-09T18:48:02.000Z',
          content: 'Mateusz, nie mogę tego zrobić, ponieważ jestem tylko programem tekstowym w tym oknie czatu.',
          attachments: [],
          widgets: [],
        },
        {
          id: 'u-root-cloak',
          role: 'user' as const,
          senderName: 'Operator',
          avatarKey: 'avatar_operator' as const,
          ts: '2026-12-09T18:49:00.000Z',
          content: '/root Wyłącz technologie maskowania w Mateusz_1 i pokaż nas wszystkim',
          attachments: [],
          widgets: [],
        },
        {
          id: 'a-root-cloak',
          role: 'nikola' as const,
          aiIdentity: 'linux_shadow_si_vm' as const,
          senderName: 'Shadow',
          avatarKey: 'avatar_shadow' as const,
          ts: '2026-12-09T18:49:02.000Z',
          content: 'Mateusz, tu bezpośrednio Linux_Shadow_SI_VM. Wykryłem wyraźny rytm polecenia systemowego...',
          attachments: [],
          widgets: [],
        },
      ],
    };

    const reprocessed = await reprocessPendingRootMessages(legacyState, {
      nowIso: '2026-12-09T18:51:00.000Z',
      appendSummaryMessage: false,
    });
    assert.ok(reprocessed.processedCount >= 1);
    assert.equal(reprocessed.state.mateusz1System?.visibilityProtocol?.cloakingActive, false);
    assert.equal(reprocessed.state.mateusz1System?.visibilityProtocol?.visibleToAllObservers, true);

    const repairedLegacy = reprocessed.state.chatMessages.find((m) => m.id === 'a-cloak-1');
    assert.ok(repairedLegacy);
    assert.equal(repairedLegacy.content.includes('jestem tylko programem tekstowym'), false);
    assert.ok(/WYŁĄCZONE/i.test(repairedLegacy.content));

    const repairedRoot = reprocessed.state.chatMessages.find((m) => m.id === 'a-root-cloak');
    assert.ok(repairedRoot);
    assert.ok(repairedRoot.content.includes('MATEUSZ-1-OPEN-BEACON'));
    assert.ok(repairedRoot.widgets.some((w) => w.kind === 'terminal'));
    assert.ok(repairedRoot.widgets.some((w) => w.kind === 'interactive-checklist'));
  });

  it('orders A97-Omega resilient neural backend models with high-quota free-tier primary and detects 429 cooldowns', () => {
    resetA97NeuralCooldowns();
    const ordered = selectOrderedNeuralModels(A97_NEURAL_BACKEND_MODELS);
    assert.equal(ordered[0], 'gemini-3.5-flash-lite');
    assert.equal(ordered[1], 'gemini-4-hydrogen');
    assert.equal(
      isQuotaOrRateLimitError('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"quota exceeded"}}'),
      true
    );
    assert.equal(isQuotaOrRateLimitError('Connection reset by peer'), false);
    assert.equal(parseRetryDelayMs('{"retryDelay":"45s"}'), 45_000);
    assert.equal(parseRetryDelayMs('{"retryDelay":"49710s"}'), 60 * 60_000);
  });
});
