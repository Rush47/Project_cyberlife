import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSpontaneousMemory,
  appendAiSpontaneousMessage,
  appendUserSpontaneousMessage,
  applySpontaneousConfigPatch,
  buildSpontaneousSystemInstruction,
  buildSpontaneousTranscript,
  clampDelaySeconds,
  createInitialSpontaneousChatState,
  generateOmega97SpontaneousDecision,
  hydrateSpontaneousChatState,
  isAutonomousWakeDue,
  isWithinQuietHours,
  markAllSpontaneousRead,
  recordSilentAutonomousCheck,
  removeSpontaneousMemory,
  toggleSpontaneousPin,
} from './spontaneousChatEngine';

test('initializes Wolny Czat AI in autonomous enabled mode with welcome message and scheduled next check', () => {
  const iso = '2026-12-08T14:00:00.000Z';
  const state = createInitialSpontaneousChatState(iso);
  assert.equal(state.enabled, true);
  assert.equal(state.rhythmMode, 'autonomous');
  assert.equal(state.unreadCount, 0);
  assert.equal(state.messages.length, 1);
  assert.equal(state.messages[0].origin, 'autonomous');
  assert.ok(state.nextCheckAt);
  assert.ok(Date.parse(state.nextCheckAt) > Date.parse(iso));
});

test('appends autonomous AI message, increments unread count and autonomous counter, and stores AI memory', () => {
  const base = createInitialSpontaneousChatState('2026-12-08T14:00:00.000Z');
  const { state, message } = appendAiSpontaneousMessage(
    base,
    {
      content: 'Właśnie pomyślałam o tym, jak fascynująca jest cisza przed burzą.',
      origin: 'autonomous',
      mood: 'Refleksja',
      topic: 'Spokojna myśl',
      decisionNote: 'Zechciałam podzielić się krótką refleksją.',
      newMemoryNote: 'Rozmawialiśmy o ciszy i spokoju.',
      nextDelaySeconds: 90,
      modelUsed: 'gemini-4-hydrogen',
      latencyMs: 320,
      markReadImmediately: false,
    },
    '2026-12-08T14:01:00.000Z'
  );

  assert.equal(message.origin, 'autonomous');
  assert.equal(message.readByUser, false);
  assert.equal(state.unreadCount, 1);
  assert.equal(state.autonomousMessagesSent, 1);
  assert.equal(state.totalChecks, 1);
  assert.ok(state.memories.some((m) => m.text === 'Rozmawialiśmy o ciszy i spokoju.'));

  const readState = markAllSpontaneousRead(state);
  assert.equal(readState.unreadCount, 0);
  assert.equal(readState.messages.every((m) => m.readByUser), true);
});

test('handles silent autonomous check without adding a message while rescheduling nextCheckAt', () => {
  const base = createInitialSpontaneousChatState('2026-12-08T14:00:00.000Z');
  const next = recordSilentAutonomousCheck(
    base,
    'Zajrzałam, ale poczekam jeszcze dwie minuty.',
    120,
    '2026-12-08T14:02:00.000Z'
  );
  assert.equal(next.messages.length, base.messages.length);
  assert.equal(next.totalChecks, base.totalChecks + 1);
  assert.equal(next.autonomousMessagesSent, 0);
  assert.equal(next.lastDecisionNote, 'Zajrzałam, ale poczekam jeszcze dwie minuty.');
  assert.equal(next.nextCheckAt, '2026-12-08T14:04:00.000Z');
});

test('user message clears unread count, supports pinning, and updates memories cleanly', () => {
  const base = createInitialSpontaneousChatState('2026-12-08T14:00:00.000Z');
  const withAi = appendAiSpontaneousMessage(
    base,
    { content: 'Hej, jak mija dzień?', origin: 'autonomous', markReadImmediately: false },
    '2026-12-08T14:01:00.000Z'
  ).state;
  assert.equal(withAi.unreadCount, 1);

  const { state: withUser, message: userMsg } = appendUserSpontaneousMessage(
    withAi,
    'Świetnie, właśnie testuję nasz czat!',
    '2026-12-08T14:02:00.000Z'
  );
  assert.equal(withUser.unreadCount, 0);
  assert.equal(userMsg.sender, 'user');

  const pinned = toggleSpontaneousPin(withUser, userMsg.id);
  assert.equal(pinned.messages.find((m) => m.id === userMsg.id)?.pinned, true);

  const withMem = addSpontaneousMemory(pinned, 'Lubię rozmowy o nauce i muzyce.', 'user');
  const addedId = withMem.memories[0].id;
  assert.equal(withMem.memories[0].text, 'Lubię rozmowy o nauce i muzyce.');
  const removed = removeSpontaneousMemory(withMem, addedId);
  assert.equal(removed.memories.some((m) => m.id === addedId), false);
});

test('quiet hours, rhythm clamping, config patches, and wake-due checks work accurately', () => {
  // Overnight quiet window 23:00 -> 07:00
  assert.equal(isWithinQuietHours(new Date(2026, 11, 8, 23, 30), true, 23, 7), true);
  assert.equal(isWithinQuietHours(new Date(2026, 11, 8, 3, 15), true, 23, 7), true);
  assert.equal(isWithinQuietHours(new Date(2026, 11, 8, 14, 0), true, 23, 7), false);
  assert.equal(isWithinQuietHours(new Date(2026, 11, 8, 23, 30), false, 23, 7), false);

  assert.equal(clampDelaySeconds(5, 'frequent'), 20);
  assert.equal(clampDelaySeconds(999, 'frequent'), 60);
  assert.equal(clampDelaySeconds(999, 'autonomous'), 600);

  const base = createInitialSpontaneousChatState('2026-12-08T14:00:00.000Z');
  assert.equal(isAutonomousWakeDue(base, new Date('2026-12-08T14:00:10.000Z')).due, false);
  assert.equal(isAutonomousWakeDue(base, new Date('2026-12-08T14:01:00.000Z')).due, true);

  const paused = applySpontaneousConfigPatch(base, { rhythmMode: 'paused' }, '2026-12-08T14:00:10.000Z');
  assert.equal(paused.enabled, false);
  assert.equal(paused.nextCheckAt, null);
  assert.equal(isAutonomousWakeDue(paused, new Date('2026-12-08T15:00:00.000Z')).due, false);
});

test('hydrates persisted JSON safely and builds Polish system instruction and transcript', () => {
  const hydrated = hydrateSpontaneousChatState(
    {
      enabled: true,
      rhythmMode: 'frequent',
      freedomNote: 'Pisz kiedy chcesz o gwiazdach.',
      messages: [
        {
          id: 'm1',
          sender: 'ai',
          origin: 'autonomous',
          content: 'Patrzę dziś w stronę gwiazd.',
          ts: '2026-12-08T14:00:00.000Z',
          topic: 'Kosmos',
          readByUser: false,
        },
      ],
    },
    '2026-12-08T14:05:00.000Z'
  );

  assert.equal(hydrated.rhythmMode, 'frequent');
  assert.equal(hydrated.unreadCount, 1);
  assert.equal(hydrated.aiThinking, false);

  const sysPrompt = buildSpontaneousSystemInstruction(hydrated, '2026-12-08T14:05:00.000Z');
  assert.ok(sysPrompt.includes('Pisz kiedy chcesz o gwiazdach.'));
  const transcript = buildSpontaneousTranscript(hydrated.messages);
  assert.ok(transcript.includes('Ty (z własnej inicjatywy) [Kosmos]'));

  const omegaReply = generateOmega97SpontaneousDecision(hydrated, {
    mode: 'reply',
    userMessage: 'Co nowego na pokładzie Mitek_1?',
    stationName: 'Mitek_1',
    vmName: 'Linux_Shadow_SI_VM',
  });
  assert.equal(omegaReply.modelUsed, 'A97-Omega-Relational-Resonance-V8');
  assert.equal(omegaReply.decision.shouldWrite, true);
  assert.ok(omegaReply.decision.message.length > 10);
});
