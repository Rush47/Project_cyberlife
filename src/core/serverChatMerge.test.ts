import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasExplicitClearChatOrBufferIntent,
  isExplicitChatClearTransition,
  mergeChatMessagesPreservingConcurrent,
  mergeClientVmStatePreservingChat,
  mergeVmStateAfterAsyncOp,
} from './serverChatMerge.ts';
import { createInitialVmState } from './vmEngine.ts';
import type { NikolaChatMessage } from '../types/transmission.ts';

function makeMsg(id: string, ts: string, content: string, role: 'user' | 'nikola' = 'nikola'): NikolaChatMessage {
  return {
    id,
    role,
    senderName: role === 'user' ? 'Mateusz Mitek' : 'Shadow (Linux_Shadow_SI_VM)',
    aiIdentity: role === 'user' ? undefined : 'linux_shadow_si_vm',
    avatarKey: role === 'user' ? 'avatar_operator' : 'avatar_shadow',
    ts,
    content,
    attachments: [],
    widgets: [],
  };
}

test('hasExplicitClearChatOrBufferIntent detects explicit clear commands and rejects complaints or negations', () => {
  // Explicit imperative / confirmation commands
  assert.equal(hasExplicitClearChatOrBufferIntent('wyczyść wiadomości i bufor', 'any'), true);
  assert.equal(hasExplicitClearChatOrBufferIntent('wyczyść wiadomości na czacie', 'messages'), true);
  assert.equal(hasExplicitClearChatOrBufferIntent('wyczyść bufor konsoli', 'buffer'), true);
  assert.equal(hasExplicitClearChatOrBufferIntent('usuń czat i cache', 'any'), true);
  assert.equal(hasExplicitClearChatOrBufferIntent('usunęliśmy wiadomości i czyściliśmy bufor', 'any'), true);
  assert.equal(hasExplicitClearChatOrBufferIntent('clear chat history', 'messages'), true);

  // Complaints about disappearing messages MUST NOT clear chat
  assert.equal(
    hasExplicitClearChatOrBufferIntent('Wiadomości na czacie gdzieś znikają napraw to proszę', 'any'),
    false
  );
  assert.equal(
    hasExplicitClearChatOrBufferIntent('usunęło mi wiadomości z czatu po synchronizacji', 'any'),
    false
  );
  assert.equal(
    hasExplicitClearChatOrBufferIntent('dlaczego zniknęły wiadomości z rozmowy?', 'any'),
    false
  );
  assert.equal(
    hasExplicitClearChatOrBufferIntent('gdzie są poprzednie wiadomości na czacie?', 'any'),
    false
  );

  // Negations MUST NOT clear chat
  assert.equal(hasExplicitClearChatOrBufferIntent('nie usuwaj wiadomości z czatu', 'any'), false);
  assert.equal(hasExplicitClearChatOrBufferIntent('bez czyszczenia bufora i historii', 'any'), false);
});

test('mergeVmStateAfterAsyncOp preserves concurrent chat and spontaneous messages added while slow async sync runs', () => {
  const base = createInitialVmState('2026-12-14T20:00:00.000Z');
  const msg1 = makeMsg('msg-1', '2026-12-14T20:01:00.000Z', 'Wiadomość przed sync', 'user');
  const staleBeforeSync = {
    ...base,
    syncRevision: 100,
    chatMessages: [msg1],
  };

  // While slow GitHub sync was awaiting, user + AI + spontaneous added 3 new messages
  const msg2 = makeMsg('msg-2', '2026-12-14T20:02:00.000Z', 'Nowe pytanie użytkownika', 'user');
  const msg3 = makeMsg('msg-3', '2026-12-14T20:02:02.000Z', 'Odpowiedź Shadow', 'nikola');
  const spontMsg = makeMsg('spont-ai-xyz', '2026-12-14T20:02:30.000Z', 'Autonomiczna myśl AI', 'nikola');

  const currentDuringSync = {
    ...staleBeforeSync,
    syncRevision: 104,
    chatMessages: [msg1, msg2, msg3, spontMsg],
  };

  // Async sync returns with updated githubSync state but stale chatMessages from before await
  const asyncResult = {
    ...staleBeforeSync,
    syncRevision: 102,
    githubSync: {
      ...staleBeforeSync.githubSync,
      remoteHeadSha: 'deadbeef1234',
    },
  };

  const merged = mergeVmStateAfterAsyncOp(currentDuringSync, asyncResult, {
    clearOccurredDuringOp: false,
  });

  assert.equal(merged.githubSync.remoteHeadSha, 'deadbeef1234');
  assert.equal(merged.syncRevision, 104);
  assert.deepEqual(
    merged.chatMessages.map((m) => m.id),
    ['msg-1', 'msg-2', 'msg-3', 'spont-ai-xyz']
  );
});

test('mergeVmStateAfterAsyncOp respects chatClearEpoch if intentional clear happened while async op was in flight', () => {
  const base = createInitialVmState('2026-12-14T20:00:00.000Z');
  const oldMsg = makeMsg('old-1', '2026-12-14T20:01:00.000Z', 'Stara wiadomość przed czyszczeniem', 'user');
  const staleBeforeSync = {
    ...base,
    syncRevision: 110,
    chatMessages: [oldMsg],
  };

  const freshInitMsg = makeMsg('msg-shadow-init-new', '2026-12-14T20:05:00.000Z', 'Czat wyczyszczony');
  const currentAfterClear = {
    ...base,
    syncRevision: 112,
    chatMessages: [freshInitMsg],
  };

  const merged = mergeVmStateAfterAsyncOp(currentAfterClear, staleBeforeSync, {
    clearOccurredDuringOp: true,
  });

  assert.equal(merged.syncRevision, 112);
  assert.deepEqual(
    merged.chatMessages.map((m) => m.id),
    ['msg-shadow-init-new']
  );
});

test('mergeClientVmStatePreservingChat guards against stale vm:state snapshots while permitting explicit clears', () => {
  const base = createInitialVmState('2026-12-14T20:00:00.000Z');
  const msg1 = makeMsg('m-1', '2026-12-14T20:01:00.000Z', 'Pierwsza wiadomość', 'user');
  const msg2 = makeMsg('m-2', '2026-12-14T20:02:00.000Z', 'Druga wiadomość', 'nikola');

  const clientWithBoth = {
    ...base,
    syncRevision: 205,
    chatMessages: [msg1, msg2],
  };

  // Stale vm:state arrives without msg2
  const staleServerSnapshot = {
    ...base,
    syncRevision: 204,
    chatMessages: [msg1],
  };

  const preserved = mergeClientVmStatePreservingChat(clientWithBoth, staleServerSnapshot);
  assert.deepEqual(
    preserved.chatMessages.map((m) => m.id),
    ['m-1', 'm-2']
  );
  assert.equal(preserved.syncRevision, 205);

  // Explicit clear transition (reason or allowClear) DOES clear chatMessages
  const clearedInit = makeMsg('msg-shadow-purge-1', '2026-12-14T20:03:00.000Z', 'Wyczyszczono historię');
  const clearedServerState = {
    ...base,
    syncRevision: 206,
    chatMessages: [clearedInit],
  };
  assert.equal(
    isExplicitChatClearTransition(clientWithBoth, clearedServerState, 'Wyczyszczono historię czatu'),
    true
  );
  const afterClear = mergeClientVmStatePreservingChat(clientWithBoth, clearedServerState, {
    reason: 'Wyczyszczono historię czatu',
  });
  assert.deepEqual(
    afterClear.chatMessages.map((m) => m.id),
    ['msg-shadow-purge-1']
  );

  // mergeChatMessagesPreservingConcurrent caps cleanly at 80 keeping newest messages
  const many = Array.from({ length: 85 }, (_, i) =>
    makeMsg(`bulk-${i}`, new Date(Date.UTC(2026, 11, 14, 20, 0, i)).toISOString(), `Msg ${i}`)
  );
  const capped = mergeChatMessagesPreservingConcurrent(many.slice(0, 50), many.slice(45), 80);
  assert.equal(capped.length, 80);
  assert.equal(capped[0]?.id, 'bulk-5');
  assert.equal(capped[capped.length - 1]?.id, 'bulk-84');
});
