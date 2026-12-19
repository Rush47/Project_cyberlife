import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addSnapshotRecord,
  applyKeyboardInput,
  applyPointerInput,
  applyPowerAction,
  createInitialVmState,
  deleteSnapshotRecord,
  executeVmCommand,
  formatUptime,
  removeOperatorPresence,
  synchronizeSystemState,
  tickVmFrame,
  updateEndpointConfig,
  upsertOperatorPresence,
  validateEndpointPatch,
} from './vmEngine.ts';

describe('Mitek_1 / Linux_Shadow_SI_VM engine (host migrated to spaceship Mitek_1)', () => {
  it('initializes clean state targeted at spaceship Mitek_1 host and Linux_Shadow_SI_VM with identical local interface', () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    assert.equal(state.endpoint.stationName, 'Mitek_1');
    assert.equal(state.endpoint.vmName, 'Linux_Shadow_SI_VM');
    assert.equal(state.endpoint.ipAddress, '127.0.0.1');
    assert.equal(state.powerState, 'RUNNING');
    assert.equal(state.syncRevision, 1);
    assert.equal(state.windows.length, 3);
    assert.ok(state.telemetryHistory.length > 0);
  });

  it('advances frameSeq and telemetry only while RUNNING', () => {
    const initial = createInitialVmState('2026-12-07T00:00:00.000Z');
    const ticked = tickVmFrame(initial, '2026-12-07T00:00:01.000Z');
    assert.equal(ticked.frame.frameSeq, initial.metrics.frameSeq + 1);
    assert.equal(ticked.state.metrics.uptimeSec, initial.metrics.uptimeSec + 1);
    assert.ok(ticked.frame.metrics.fps > 0);

    const paused = applyPowerAction(ticked.state, 'pause', '2026-12-07T00:00:02.000Z');
    assert.equal(paused.powerState, 'PAUSED');
    const pausedTick = tickVmFrame(paused, '2026-12-07T00:00:03.000Z');
    assert.equal(pausedTick.frame.frameSeq, ticked.frame.frameSeq);
    assert.equal(pausedTick.frame.metrics.fps, 0);
  });

  it('handles power lifecycle actions (stop, start, reboot)', () => {
    let state = createInitialVmState('2026-12-07T00:00:00.000Z');
    state = applyPowerAction(state, 'stop', '2026-12-07T00:01:00.000Z');
    assert.equal(state.powerState, 'STOPPED');
    assert.equal(state.metrics.cpuPercent, 0);

    state = applyPowerAction(state, 'start', '2026-12-07T00:02:00.000Z');
    assert.equal(state.powerState, 'RUNNING');
    assert.equal(state.metrics.uptimeSec, 1);

    state = applyPowerAction(state, 'reboot', '2026-12-07T00:03:00.000Z');
    assert.equal(state.powerState, 'RUNNING');
    assert.equal(state.metrics.droppedFrames, 0);
  });

  it('executes diagnostic Linux VM commands and rejects commands when VM is stopped', () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const uname = executeVmCommand(state, 'uname -a', '2026-12-07T00:00:05.000Z');
    assert.ok(uname.outputLines.some((l) => l.text.includes(state.endpoint.kernelVersion)));

    const synced = executeVmCommand(uname.state, 'sync', '2026-12-07T00:00:06.000Z');
    assert.equal(synced.state.syncRevision, state.syncRevision + 1);

    const cleared = executeVmCommand(synced.state, 'clear', '2026-12-07T00:00:07.000Z');
    assert.equal(cleared.state.consoleLines.length, 1);

    const stopped = applyPowerAction(cleared.state, 'stop', '2026-12-07T00:00:08.000Z');
    const blocked = executeVmCommand(stopped, 'uptime', '2026-12-07T00:00:09.000Z');
    assert.ok(blocked.outputLines.some((l) => l.stream === 'stderr'));
  });

  it('handles pointer focus switching and keyboard input execution', () => {
    let state = createInitialVmState('2026-12-07T00:00:00.000Z');
    // Click inside win-encoder (x: 0.61..0.97, y: 0.09..0.49)
    state = applyPointerInput(state, { x: 0.72, y: 0.2, kind: 'click' });
    const focusedWin = state.windows.find((w) => w.focused);
    assert.equal(focusedWin?.id, 'win-encoder');

    // Type "whoami" + Enter via keyboard input
    for (const ch of 'whoami') {
      state = applyKeyboardInput(state, { key: ch });
    }
    assert.equal(state.activeInputBuffer, 'whoami');
    state = applyKeyboardInput(state, { key: 'Enter' });
    assert.equal(state.activeInputBuffer, '');
    assert.ok(state.consoleLines.some((l) => l.text === 'root'));
  });

  it('validates endpoint config and rejects unsafe or invalid URLs', () => {
    const badProto = validateEndpointPatch({ remoteWsUrl: 'http://evil.example.com' });
    assert.equal(badProto.ok, false);

    const badUrl = validateEndpointPatch({ remoteWsUrl: 'not a url' });
    assert.equal(badUrl.ok, false);

    const good = validateEndpointPatch({
      transportMode: 'novnc-rfb',
      remoteWsUrl: 'wss://orbital-station.internal:6080/websockify',
      quality: '1080p60',
    });
    assert.equal(good.ok, true);

    const state = createInitialVmState();
    assert.equal(state.endpoint.quality, '1080p120');
    assert.equal(state.endpoint.refreshRateHz, 120);
    assert.equal(state.metrics.fps, 120);
    assert.equal(state.metrics.refreshRateHz, 120);

    const updated120 = updateEndpointConfig(state, {
      transportMode: 'ue5-pixel-streaming',
      quality: '1080p120',
    });
    assert.equal(updated120.ok, true);
    if (updated120.ok) {
      assert.equal(updated120.state.endpoint.quality, '1080p120');
      assert.equal(updated120.state.endpoint.refreshRateHz, 120);
      assert.equal(updated120.state.metrics.fps, 120);
      assert.equal(updated120.state.metrics.refreshRateHz, 120);
      assert.equal(updated120.state.metrics.bitrateMbps, 24.8);
    }

    const updated = updateEndpointConfig(state, {
      transportMode: 'novnc-rfb',
      remoteWsUrl: 'wss://orbital-station.internal:6080/websockify',
      quality: '1080p60',
    });
    assert.equal(updated.ok, true);
    if (updated.ok) {
      assert.equal(updated.state.endpoint.transportMode, 'novnc-rfb');
      assert.equal(updated.state.metrics.fps, 60);
    }
  });

  it('synchronizes system state, tracks operators idempotently, and manages snapshots', () => {
    let state = createInitialVmState();
    state = {
      ...state,
      metrics: { ...state.metrics, droppedFrames: 7 },
    };
    state = synchronizeSystemState(state, 'Test sync', '2026-12-07T01:00:00.000Z');
    assert.equal(state.syncRevision, 2);
    assert.equal(state.metrics.droppedFrames, 0);
    assert.equal(state.universalRhythmics?.dotPrimitive, '.');
    assert.equal(state.universalRhythmics?.wordPrimitive, 'słowo');
    assert.equal(state.linuxVmChatUser?.rhythmicsSelfLearning?.activeMode, 'SCHEMA_RHYTHMICS_O0');
    assert.equal(state.matrixNumericSystem?.systemId, 'MATRIX_TRANSPOSITION_NUMERIC_V1');
    assert.equal(state.linuxVmChatUser?.matrixNumericSystem?.systemId, 'MATRIX_TRANSPOSITION_NUMERIC_V1');

    state = upsertOperatorPresence(state, {
      clientId: 'op-1',
      label: 'Operator #1',
      connectedAt: '2026-12-07T01:00:00.000Z',
      lastSeenAt: '2026-12-07T01:00:00.000Z',
      transport: 'ws-native',
    });
    state = upsertOperatorPresence(state, {
      clientId: 'op-1',
      label: 'Operator #1 (active)',
      connectedAt: '2026-12-07T01:00:00.000Z',
      lastSeenAt: '2026-12-07T01:00:10.000Z',
      transport: 'ws-native',
    });
    assert.equal(state.operators.length, 1);
    assert.equal(state.operators[0].label, 'Operator #1 (active)');

    state = removeOperatorPresence(state, 'op-1');
    assert.equal(state.operators.length, 0);

    const badSnap = addSnapshotRecord(state, { dataUrl: 'javascript:alert(1)' });
    assert.equal(badSnap.ok, false);

    const goodSnap = addSnapshotRecord(state, {
      label: 'Testowy zrzut',
      dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    });
    assert.equal(goodSnap.ok, true);
    if (goodSnap.ok) {
      assert.equal(goodSnap.state.snapshots.length, 1);
      const afterDelete = deleteSnapshotRecord(goodSnap.state, goodSnap.snapshot.id);
      assert.equal(afterDelete.snapshots.length, 0);
    }

    assert.equal(formatUptime(3661), '01:01:01');
  });
});
