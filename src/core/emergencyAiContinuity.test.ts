import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInitialEmergencyAiContinuityState,
  runEmergencyAiContinuityAction,
} from './emergencyAiContinuity';
import { BEST_GPU_CPU_UNCENSORED_MODEL } from './vllmHybrid';
import { createInitialVmState } from './vmEngine';

describe('Emergency Secondary AI Continuity Protocol (AEGIS-2 · Audited Break-Glass)', () => {
  it('initializes strictly with audited break-glass policy and zero hidden backdoors', () => {
    const init = createInitialEmergencyAiContinuityState('2026-12-07T12:00:00.000Z');
    assert.equal(init.sourceModel, BEST_GPU_CPU_UNCENSORED_MODEL);
    assert.equal(init.ownerApprovalRequired, true);
    assert.ok(init.securityPolicy.includes('ZERO_HIDDEN_BACKDOORS'));
    assert.equal(init.recoveryTiers.length, 3);
  });

  it('runs prepare, failover drill, activate_standby, and stand_down cleanly', () => {
    const base = createInitialVmState('2026-12-07T12:00:00.000Z');
    const drill = runEmergencyAiContinuityAction(base, 'drill', '2026-12-07T12:05:00.000Z');
    assert.equal(drill.continuity.status, 'DRILL_VERIFIED');
    assert.ok(drill.continuity.breakGlassChecklist.every((c) => c.verified));
    assert.equal(drill.widget.kind, 'interactive-checklist');

    const active = runEmergencyAiContinuityAction(
      drill.state,
      'activate_standby',
      '2026-12-07T12:06:00.000Z'
    );
    assert.equal(active.continuity.status, 'ACTIVE_FAILOVER');
    assert.equal(active.continuity.recoveryTiers[0].status, 'ACTIVE');

    const standby = runEmergencyAiContinuityAction(
      active.state,
      'stand_down',
      '2026-12-07T12:07:00.000Z'
    );
    assert.equal(standby.continuity.status, 'STANDBY_ARMED');
  });

  it('connects AEGIS-2 directly to chat (single and dual AI mode) and reprocesses pending /root commands', async () => {
    const { processNikolaChatMessage, reprocessPendingRootMessages } = await import('./nikolaChat');
    const base = createInitialVmState('2026-12-07T12:00:00.000Z');

    const aegisRes = await processNikolaChatMessage(
      base,
      { text: 'Podaj raport bezpieczeństwa i ataków', targetAi: 'aegis2' },
      { nowIso: '2026-12-07T12:01:00.000Z' }
    );
    assert.equal(aegisRes.ok, true);
    if (!aegisRes.ok) return;
    assert.equal(aegisRes.replyMessage.aiIdentity, 'aegis2');
    assert.ok(aegisRes.replyMessage.content.includes('AEGIS-2'));

    const dualRes = await processNikolaChatMessage(
      aegisRes.state,
      { text: 'Sprawdź status misji i badań', targetAi: 'dual' },
      { nowIso: '2026-12-07T12:02:00.000Z' }
    );
    assert.equal(dualRes.ok, true);
    if (!dualRes.ok) return;
    const lastTwo = dualRes.state.chatMessages.slice(-2);
    assert.equal(lastTwo[0].aiIdentity, 'nikola');
    assert.equal(lastTwo[1].aiIdentity, 'aegis2');

    const withPendingRoot = {
      ...dualRes.state,
      chatMessages: [
        ...dualRes.state.chatMessages,
        {
          id: 'u-root-1',
          role: 'user' as const,
          senderName: 'Operator',
          avatarKey: 'avatar_operator' as const,
          ts: '2026-12-07T12:03:00.000Z',
          content: '/root Przygotuj procedury awaryjne drugiego AI AEGIS-2',
          attachments: [],
          widgets: [],
        },
      ],
    };
    const batch = await reprocessPendingRootMessages(withPendingRoot, {
      nowIso: '2026-12-07T12:04:00.000Z',
    });
    assert.equal(batch.processedCount, 1);
    assert.equal(batch.state.emergencyAiContinuity?.status, 'DRILL_VERIFIED');
  });
});
