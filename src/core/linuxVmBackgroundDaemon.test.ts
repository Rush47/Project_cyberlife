import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyBackgroundDaemonConfig,
  createInitialLinuxVmBackgroundDaemonState,
  getCommunicationProfilePreset,
  hydrateLinuxVmBackgroundDaemonState,
  isBackgroundDaemonCycleDue,
  recordBackgroundDaemonCycle,
} from './linuxVmBackgroundDaemon.ts';

describe('Linux_Shadow_SI_VM Background Daemon & Optimal Communication Engine', () => {
  it('initializes with 24/7 background execution and optimal_close communication profile', () => {
    const nowIso = '2026-12-11T15:00:00.000Z';
    const state = createInitialLinuxVmBackgroundDaemonState(nowIso);

    assert.equal(state.enabled, true);
    assert.equal(state.runWithoutBrowserClients, true);
    assert.equal(state.communicationProfile, 'optimal_close');
    assert.equal(state.heartbeatIntervalSec, 20);
    assert.equal(state.cyclesCompleted, 0);
    assert.ok(state.nextCycleAt);

    const preset = getCommunicationProfilePreset('optimal_close');
    assert.equal(preset.spontaneousPatch.rhythmMode, 'autonomous');
    assert.equal(preset.spontaneousPatch.quietHoursEnabled, false);
    assert.equal(preset.spontaneousPatch.soundEnabled, true);
  });

  it('switches communication profiles, clamps heartbeat interval, and tracks due cycles', () => {
    const t0 = Date.parse('2026-12-11T15:00:00.000Z');
    const initial = createInitialLinuxVmBackgroundDaemonState(new Date(t0).toISOString());

    assert.equal(isBackgroundDaemonCycleDue(initial, t0 + 5_000), false);
    assert.equal(isBackgroundDaemonCycleDue(initial, t0 + 21_000), true);

    const cycled = recordBackgroundDaemonCycle(
      initial,
      'Cykl tła #1: synchronizacja Mitek_1 + Abarkus OK',
      new Date(t0 + 21_000).toISOString()
    );
    assert.equal(cycled.cyclesCompleted, 1);
    assert.equal(cycled.recentEvents[0]?.phase, 'CYCLE');

    const quiet = applyBackgroundDaemonConfig(
      cycled,
      { communicationProfile: 'quiet_guardian', heartbeatIntervalSec: 3 },
      new Date(t0 + 25_000).toISOString()
    );
    assert.equal(quiet.communicationProfile, 'quiet_guardian');
    // Clamped to minimum safe interval of 10s
    assert.equal(quiet.heartbeatIntervalSec, 10);

    const paused = applyBackgroundDaemonConfig(
      quiet,
      { enabled: false },
      new Date(t0 + 30_000).toISOString()
    );
    assert.equal(paused.enabled, false);
    assert.equal(paused.nextCycleAt, null);
    assert.equal(isBackgroundDaemonCycleDue(paused, t0 + 100_000), false);
  });

  it('hydrates safely from partial or invalid persisted disk payloads', () => {
    const hydrated = hydrateLinuxVmBackgroundDaemonState({
      enabled: true,
      cyclesCompleted: 14,
      communicationProfile: 'natural_balanced',
      heartbeatIntervalSec: 45,
    });
    assert.equal(hydrated.cyclesCompleted, 14);
    assert.equal(hydrated.communicationProfile, 'natural_balanced');
    assert.equal(hydrated.heartbeatIntervalSec, 45);

    const fallback = hydrateLinuxVmBackgroundDaemonState(null);
    assert.equal(fallback.enabled, true);
    assert.equal(fallback.communicationProfile, 'optimal_close');
  });
});
