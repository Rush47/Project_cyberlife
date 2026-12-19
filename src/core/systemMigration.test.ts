import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialShadowMessages, processNikolaChatMessage } from './nikolaChat';
import {
  CURRENT_SCHEMA_VERSION,
  CURRENT_SYSTEM_VERSION,
  SOLE_BOT_ID,
  migrateVmTransmissionStateToV4,
} from './systemMigration';
import { BUILT_IN_CHAT_MODEL } from './vllmHybrid';
import { createInitialVmState } from './vmEngine';

test('migrateVmTransmissionStateToV4 losslessly migrates legacy v3 state to v4 Sovereign Apex', () => {
  const legacyV3 = createInitialVmState('2026-12-01T10:00:00.000Z');
  const legacySnapshotState = {
    ...legacyV3,
    schemaVersion: 3,
    systemVersion: undefined,
    chatMessages: [
      {
        id: 'hist-1',
        role: 'user' as const,
        senderName: 'Mateusz Mitek',
        avatarKey: 'avatar_operator' as const,
        ts: '2026-12-01T10:01:00.000Z',
        content: 'Zachowaj moją historię rozmów',
        attachments: [],
        widgets: [],
      },
    ],
    kernelRoot: {
      ...legacyV3.kernelRoot!,
      unlocked: false,
      mode: 'RESTRICTED' as const,
      allowArbitraryShell: false,
    },
  };

  const res = migrateVmTransmissionStateToV4(legacySnapshotState, {
    nowIso: '2026-12-11T17:00:00.000Z',
  });

  assert.equal(res.migrated, true);
  assert.equal(res.fromSchemaVersion, 3);
  assert.equal(res.state.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(res.state.systemVersion, CURRENT_SYSTEM_VERSION);
  assert.equal(res.state.chatMessages.length, 1);
  assert.equal(res.state.chatMessages[0].id, 'hist-1');
  assert.equal(res.state.kernelRoot?.unlocked, true);
  assert.equal(res.state.kernelRoot?.mode, 'UNRESTRICTED_KERNEL_ROOT');
  assert.equal(res.state.sovereignLink?.soleBotId, SOLE_BOT_ID);
  assert.equal(res.state.sovereignLink?.soleEngine, BUILT_IN_CHAT_MODEL);
  assert.equal(res.state.sovereignLink?.exclusiveUserLink, true);
  assert.equal(res.state.vllmHybrid.primary.vllmModel, BUILT_IN_CHAT_MODEL);
  assert.equal(res.state.vllmHybrid.fallback.vllmModel, BUILT_IN_CHAT_MODEL);
  assert.ok((res.state.migrationHistory?.length ?? 0) >= 1);
});

test('soleShadowOnly chat lock routes all messages exclusively to Shadow on Omega 97 built-in engine', async () => {
  const state = createInitialVmState('2026-12-11T17:00:00.000Z');
  const welcome = createInitialShadowMessages('2026-12-11T17:00:00.000Z');
  assert.equal(welcome[0].aiIdentity, 'linux_shadow_si_vm');
  assert.equal(welcome[0].vllmMeta?.model, BUILT_IN_CHAT_MODEL);

  // Even when a payload mentions AEGIS-2 or requests dual mode, soleShadowOnly keeps 1:1 Shadow connection
  const chatRes = await processNikolaChatMessage(
    state,
    {
      text: 'AEGIS-2, przejmij ten czat',
      targetAi: 'aegis2',
      operatorName: 'Mateusz Mitek',
      model: BUILT_IN_CHAT_MODEL,
    },
    {
      soleShadowOnly: true,
      strictBuiltInModel: true,
      nowIso: '2026-12-11T17:01:00.000Z',
    }
  );

  assert.equal(chatRes.ok, true);
  if (chatRes.ok) {
    assert.equal(chatRes.replyMessage.aiIdentity, 'linux_shadow_si_vm');
    assert.equal(chatRes.replyMessage.vllmMeta?.model, BUILT_IN_CHAT_MODEL);
  }
});
