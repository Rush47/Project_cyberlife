import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HardwareAntiReplayVerifier,
  SlidingWindowRateLimiter,
  WebSocketMessageGuard,
  createRuntimeSecurityTracker,
  isValidWebSocketClientFrame,
} from './securityHardening.ts';
import {
  buildFederatedDatabaseSummaries,
  buildSecurityPostureReport,
  generateHardwareBridgeCode,
  runCreativeCrossDatabaseSynthesis,
  searchFederatedDatabases,
} from './sovereignUnifiedNexus.ts';
import { createInitialVmState } from './vmEngine.ts';

describe('Security Hardening (OWASP HTTP/WS + HMAC-SHA256 Anti-Replay)', () => {
  it('enforces sliding-window HTTP rate limits and computes retryAfterSec', () => {
    const limiter = new SlidingWindowRateLimiter(10_000, 3);
    const t0 = 1_700_000_000_000;

    assert.equal(limiter.check('127.0.0.1', t0).allowed, true);
    assert.equal(limiter.check('127.0.0.1', t0 + 100).allowed, true);
    assert.equal(limiter.check('127.0.0.1', t0 + 200).allowed, true);

    const blocked = limiter.check('127.0.0.1', t0 + 300);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.ok(blocked.retryAfterSec >= 1);

    // After window elapses, requests are permitted again
    assert.equal(limiter.check('127.0.0.1', t0 + 10_500).allowed, true);
  });

  it('blocks per-socket WebSocket message flooding and validates frame shapes', () => {
    const guard = new WebSocketMessageGuard(5, 1_000);
    const fakeSocket = {};
    const t0 = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      assert.equal(guard.checkSocket(fakeSocket, t0 + i * 10).allowed, true);
    }
    assert.equal(guard.checkSocket(fakeSocket, t0 + 100).allowed, false);
    assert.equal(guard.checkSocket(fakeSocket, t0 + 1_100).allowed, true);

    assert.equal(isValidWebSocketClientFrame({ type: 'ping', t0: 123 }), true);
    assert.equal(isValidWebSocketClientFrame(null), false);
    assert.equal(isValidWebSocketClientFrame([]), false);
    assert.equal(isValidWebSocketClientFrame({ type: '' }), false);
  });

  it('signs hardware signal frames with HMAC-SHA256 and blocks replay, tamper, and expired frames', () => {
    const verifier = new HardwareAntiReplayVerifier(60_000);
    const secret = 'test-only-ephemeral-secret-not-used-in-prod';
    const nowMs = 1_700_000_000_000;

    const frame = verifier.signFrame(secret, {
      targetBus: 'MQTT_ESP32',
      countingMode: 'ABARKUS_PRIMARY',
      nowMs,
      payload: {
        signalX: 0.98,
        complementY: 0.02,
        fieldS: 120,
        thresholdP: 0.97,
        dkaLambda: 1.0,
        rewersBit: 1,
        pwmDutyPct: 95,
        carrierFreqHz: 20_000,
        commandTag: 'UNIT_TEST',
      },
    });

    // 1. Valid verification consumes nonce
    const okRes = verifier.verifyFrame(secret, frame, { nowMs: nowMs + 100, consumeNonce: true });
    assert.equal(okRes.valid, true);
    assert.equal(okRes.code, 'VERIFIED');

    // 2. Replaying the identical frame is rejected
    const replayRes = verifier.verifyFrame(secret, frame, { nowMs: nowMs + 200, consumeNonce: false });
    assert.equal(replayRes.valid, false);
    assert.equal(replayRes.code, 'REPLAY_DETECTED');

    // 3. Modifying payload in transit fails constant-time HMAC check
    const tampered = {
      ...frame,
      payload: { ...frame.payload, pwmDutyPct: 42 },
    };
    const tamperRes = verifier.verifyFrame(secret, tampered, { nowMs: nowMs + 200, consumeNonce: false });
    assert.equal(tamperRes.valid, false);
    assert.equal(tamperRes.code, 'TAMPERED_HMAC');

    // 4. Stale timestamp outside freshness window is rejected
    const expiredRes = verifier.verifyFrame(secret, frame, {
      nowMs: nowMs + 120_000,
      consumeNonce: false,
    });
    assert.equal(expiredRes.valid, false);
    assert.equal(expiredRes.code, 'EXPIRED_TIMESTAMP');
  });
});

describe('Sovereign Unified Nexus (8-Database Federation, Creative Synthesis & Hardware Bridge)', () => {
  it('federates all 8 databases and supports cross-database full-text search', () => {
    const state = createInitialVmState();
    const summaries = buildFederatedDatabaseSummaries(state);
    assert.equal(summaries.length, 8);
    assert.ok(summaries.reduce((acc, s) => acc + s.recordsCount, 0) > 50);

    const hits = searchFederatedDatabases(state, 'Abarkus', 20);
    assert.ok(hits.length > 0);
    assert.equal(hits.some((h) => h.sourceId === 'MITEK1_ABARKUS'), true);
  });

  it('produces creative cross-database synthesis, live security posture, and hardware code for rpi/esp32/stm32', () => {
    const state = createInitialVmState();
    const synthesis = runCreativeCrossDatabaseSynthesis(state, {
      focusTopic: 'Rezonans Abarkusa i Mostek SDR',
      targetBus: 'SDR_IQ_META',
    });

    assert.equal(synthesis.fusedSources.length, 5);
    assert.ok(synthesis.abarkusUnifiedFormula.includes('𝔸_b['));
    assert.equal(synthesis.hardwareSignalProfile.carrierFreqHz, 433_920_000);

    const tracker = createRuntimeSecurityTracker();
    const posture = buildSecurityPostureReport(state, tracker.metrics);
    assert.ok(posture.scorePct >= 80);
    assert.equal(posture.checklist.length, 6);

    const rpi = generateHardwareBridgeCode('rpi');
    const esp32 = generateHardwareBridgeCode('esp32');
    const stm32 = generateHardwareBridgeCode('stm32');
    assert.ok(rpi.code.includes('hmac.compare_digest'));
    assert.ok(esp32.code.includes('mbedtls_md_hmac_starts'));
    assert.ok(stm32.code.includes('AntiReplayGate'));
  });
});
