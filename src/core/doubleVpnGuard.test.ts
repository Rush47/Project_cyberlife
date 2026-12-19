import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyDoubleVpnPatch,
  createInitialDoubleVpnPolicy,
  evaluateDoubleVpnGate,
  recordDoubleVpnBlockedAttempt,
} from './doubleVpnGuard.ts';
import { createInitialVmState } from './vmEngine.ts';

describe('Double VPN-Only Connection Guard', () => {
  it('allows traffic only when double-vpn mode has two distinct connected VPN hops', () => {
    const policy = createInitialDoubleVpnPolicy('2026-12-07T00:00:00.000Z');
    const gate = evaluateDoubleVpnGate(policy);
    assert.equal(gate.allowed, true);
    assert.equal(gate.reason, null);
    assert.equal(policy.enforceDoubleVpnOnly, true);
  });

  it('blocks direct and single-vpn connections and engages Kill Switch immediately', () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');

    const directRes = applyDoubleVpnPatch(state, { requestedMode: 'direct' });
    assert.equal(directRes.ok, true);
    if (!directRes.ok) return;
    assert.equal(directRes.blocked, true);
    assert.equal(directRes.state.doubleVpn.killSwitchEngaged, true);
    assert.equal(directRes.state.doubleVpn.tunnelActive, false);
    assert.equal(directRes.state.doubleVpn.blockedAttemptsCount, 1);

    const singleRes = applyDoubleVpnPatch(directRes.state, { requestedMode: 'single-vpn' });
    assert.equal(singleRes.ok, true);
    if (!singleRes.ok) return;
    assert.equal(singleRes.blocked, true);
    assert.equal(singleRes.state.doubleVpn.killSwitchEngaged, true);
    assert.equal(singleRes.state.doubleVpn.blockedAttemptsCount, 2);
  });

  it('blocks when either Hop 1 or Hop 2 disconnects or uses identical endpoints', () => {
    const state = createInitialVmState();

    const hop2Down = applyDoubleVpnPatch(state, { hop2: { connected: false } });
    assert.equal(hop2Down.ok, true);
    if (!hop2Down.ok) return;
    assert.equal(hop2Down.blocked, true);
    assert.equal(hop2Down.state.doubleVpn.killSwitchEngaged, true);

    const sameEndpoints = applyDoubleVpnPatch(state, {
      hop2: { endpoint: state.doubleVpn.hop1.endpoint, connected: true },
    });
    assert.equal(sameEndpoints.ok, true);
    if (!sameEndpoints.ok) return;
    assert.equal(sameEndpoints.blocked, true);
    assert.ok(sameEndpoints.logMessage.includes('dwa różne serwery'));
  });

  it('restores verified Double VPN tunnel and records blocked operational attempts', () => {
    const state = createInitialVmState();
    const down = applyDoubleVpnPatch(state, { requestedMode: 'direct' });
    assert.equal(down.ok, true);
    if (!down.ok) return;

    const blockedOp = recordDoubleVpnBlockedAttempt(down.state, 'vm:command');
    assert.equal(blockedOp.state.doubleVpn.blockedAttemptsCount, 2);
    assert.equal(blockedOp.state.eventLog[0].category, 'security');

    const restored = applyDoubleVpnPatch(blockedOp.state, { restoreDoubleVpn: true });
    assert.equal(restored.ok, true);
    if (!restored.ok) return;
    assert.equal(restored.blocked, false);
    assert.equal(restored.state.doubleVpn.tunnelActive, true);
    assert.equal(restored.state.doubleVpn.killSwitchEngaged, false);
  });
});
