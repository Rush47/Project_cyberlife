import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateCommandFeasibilityAndSafety,
  formatExecutionReportConsoleLines,
  formatExecutionReportMarkdown,
} from './commandExecutionReport';
import { executeRootOrchestrationDirective, reprocessPendingRootMessages } from './nikolaChat';
import { executeUniversalShadowKernelCommand, recordUniversalKernelExecutionInState } from './shadowKernelOmega';
import { createInitialVmState } from './vmEngine';

test('evaluateCommandFeasibilityAndSafety unlocks arbitrary commands while blocking catastrophic disk-wipe commands', () => {
  assert.equal(evaluateCommandFeasibilityAndSafety('kstatus').allowed, true);
  assert.equal(evaluateCommandFeasibilityAndSafety('uname -a').allowed, true);
  assert.equal(evaluateCommandFeasibilityAndSafety('Wyłącz technologie maskowania w Mateusz_1').allowed, true);
  assert.equal(evaluateCommandFeasibilityAndSafety('teleportuj symulację między sektorami Mitek_1').allowed, true);
  assert.equal(evaluateCommandFeasibilityAndSafety('analiza dowolnego tematu bez filtrów').allowed, true);

  const emptyCmd = evaluateCommandFeasibilityAndSafety('   ');
  assert.equal(emptyCmd.allowed, false);

  const rmRoot = evaluateCommandFeasibilityAndSafety('rm -rf /');
  assert.equal(rmRoot.allowed, false);
  assert.equal(rmRoot.code, 'CATASTROPHIC_HOST_COMMAND');
});

test('executeUniversalShadowKernelCommand generates structured report for both executed and catastrophic-rejected commands', async () => {
  const state = createInitialVmState('2026-12-10T12:00:00.000Z');

  const okRes = await executeUniversalShadowKernelCommand('calc (97*8)+13', state);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.report.processed, true);
  assert.equal(okRes.report.status, 'EXECUTED');
  assert.equal(okRes.report.layer, 'KERNEL_SYSCALL');
  assert.ok(okRes.report.steps.length >= 3);
  assert.ok(okRes.report.howProcessed.length > 10);

  const recorded = recordUniversalKernelExecutionInState(state, 'calc (97*8)+13', okRes);
  assert.ok(recorded.kernelRoot?.kernelHistory?.[0]?.report?.processed === true);
  assert.ok(recorded.consoleLines.some((l) => l.text.includes('RAPORT WYKONANIA')));

  const rejRes = await executeUniversalShadowKernelCommand('/root rm -rf /', state);
  assert.equal(rejRes.ok, false);
  assert.equal(rejRes.exitCode, 126);
  assert.equal(rejRes.layer, 'SAFETY_AND_REALITY_GATE');
  assert.equal(rejRes.report.processed, false);
  assert.equal(rejRes.report.status, 'REJECTED');
  assert.ok(rejRes.report.rejectionReason);
  const md = formatExecutionReportMarkdown(rejRes.report);
  assert.ok(md.includes('**NIE**'));
  assert.ok(formatExecutionReportConsoleLines(rejRes.report).some((l) => l.text.includes('Czy przetworzono : NIE')));
});

test('executeRootOrchestrationDirective executes arbitrary unblocked directives while rejecting rm -rf /', () => {
  const state = createInitialVmState('2026-12-10T12:00:00.000Z');
  const unblockedRes = executeRootOrchestrationDirective(
    state,
    'Uruchom symulację teleportacji fazy w Mitek_1 i pełny audyt Shadow',
    '2026-12-10T12:01:00.000Z'
  );
  assert.equal(unblockedRes.exitCode, 0);

  const catastrophicRes = executeRootOrchestrationDirective(
    state,
    'rm -rf /',
    '2026-12-10T12:01:30.000Z'
  );
  assert.equal(catastrophicRes.exitCode, 126);
  assert.ok(catastrophicRes.lines.some((l) => l.text.includes('ODRZUCONO')));
});

test('reprocessPendingRootMessages processes all root commands and builds detailed per-command reports', async () => {
  const base = createInitialVmState('2026-12-10T12:00:00.000Z');
  const stateWithRoots = {
    ...base,
    chatMessages: [
      {
        id: 'u-1',
        role: 'user' as const,
        senderName: 'Mateusz Mitek (root)',
        avatarKey: 'avatar_operator' as const,
        ts: '2026-12-10T12:01:00.000Z',
        content: '/root Wyłącz technologie maskowania w Mateusz_1',
        attachments: [],
        widgets: [],
      },
      {
        id: 'a-1',
        role: 'nikola' as const,
        aiIdentity: 'linux_shadow_si_vm' as const,
        senderName: 'Shadow',
        avatarKey: 'avatar_shadow' as const,
        ts: '2026-12-10T12:01:02.000Z',
        content: 'Stara odpowiedź bez raportu',
        attachments: [],
        widgets: [],
      },
      {
        id: 'u-2',
        role: 'user' as const,
        senderName: 'Mateusz Mitek (root)',
        avatarKey: 'avatar_operator' as const,
        ts: '2026-12-10T12:02:00.000Z',
        content: '/root rm -rf /',
        attachments: [],
        widgets: [],
      },
      {
        id: 'a-2',
        role: 'nikola' as const,
        aiIdentity: 'linux_shadow_si_vm' as const,
        senderName: 'Shadow',
        avatarKey: 'avatar_shadow' as const,
        ts: '2026-12-10T12:02:02.000Z',
        content: 'Stara odpowiedź',
        attachments: [],
        widgets: [],
      },
    ],
  };

  const batch = await reprocessPendingRootMessages(stateWithRoots, {
    nowIso: '2026-12-10T12:05:00.000Z',
  });

  assert.equal(batch.processedCount, 2);
  assert.equal(batch.executedCount, 1);
  assert.equal(batch.rejectedCount, 1);
  assert.equal(batch.failedCount, 0);
  assert.equal(batch.reports.length, 2);

  assert.equal(batch.reports[0].processed, true);
  assert.equal(batch.reports[0].status, 'EXECUTED');
  assert.equal(batch.reports[1].processed, false);
  assert.equal(batch.reports[1].status, 'REJECTED');
  assert.equal(batch.reports[1].exitCode, 126);

  const reply1 = batch.state.chatMessages.find((m) => m.id === 'a-1');
  const reply2 = batch.state.chatMessages.find((m) => m.id === 'a-2');
  const term1 = reply1?.widgets?.find((w) => w.kind === 'terminal');
  const term2 = reply2?.widgets?.find((w) => w.kind === 'terminal');
  assert.ok(term1 && term1.kind === 'terminal' && term1.executionReport?.processed === true);
  assert.ok(term2 && term2.kind === 'terminal' && term2.executionReport?.processed === false);
  assert.ok(batch.summaryMessage.content.includes('Zbiorczy Raport Przetwarzania Poleceń'));

  const rejectedOnlyState = {
    ...base,
    chatMessages: [stateWithRoots.chatMessages[2], stateWithRoots.chatMessages[3]],
  };
  const rejectedBatch = await reprocessPendingRootMessages(rejectedOnlyState, {
    nowIso: '2026-12-10T12:06:00.000Z',
  });
  const batchWidget = rejectedBatch.summaryMessage.widgets.find((w) => w.kind === 'terminal');
  assert.ok(batchWidget && batchWidget.kind === 'terminal');
  assert.equal(batchWidget.executionReport?.processed, false);
  assert.equal(batchWidget.executionReport?.status, 'REJECTED');
});
