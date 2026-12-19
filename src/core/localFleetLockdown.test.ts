import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isLocalOperationPermitted,
  isPathAllowedDuringAirGap,
  setLocalFleetLockdown,
} from './localFleetLockdown.ts';
import { createInitialVmState } from './vmEngine.ts';

describe('Local Fleet Air-Gap & Firewall Lockdown (Flota lokalnie)', () => {
  it('immediately detaches all external connections, enforces DROP ALL WAN firewall rules, posts Lucy_01 alert, and keeps local operation permitted', () => {
    const initial = createInitialVmState('2026-12-07T12:00:00.000Z');
    assert.equal(initial.localLockdown.active, false);
    assert.equal(initial.doubleVpn.tunnelActive, true);

    const locked = setLocalFleetLockdown(initial, true, '2026-12-07T12:01:00.000Z');
    const st = locked.state;

    assert.equal(st.localLockdown.active, true);
    assert.equal(st.localLockdown.externalConnectionsDetached, true);
    assert.equal(st.localLockdown.firewallPolicy, 'AIRGAP_DROP_ALL_EXTERNAL');
    assert.ok(st.localLockdown.detachedTargets.length >= 4);
    assert.ok(st.localLockdown.firewallRules.some((r) => r.chain === 'INPUT' && r.action === 'DROP'));
    assert.ok(st.localLockdown.firewallRules.some((r) => r.chain === 'OUTPUT' && r.action === 'DROP'));
    assert.ok(st.localLockdown.firewallRules.some((r) => r.chain === 'FORWARD' && r.action === 'DROP'));

    // External VPN hops severed
    assert.equal(st.doubleVpn.hop1.connected, false);
    assert.equal(st.doubleVpn.hop2.connected, false);
    assert.equal(st.doubleVpn.tunnelActive, false);

    // Local operation remains permitted in Air-Gap mode
    assert.equal(isLocalOperationPermitted(st), true);

    // Console & Lucy_01 notification card reflect Air-Gap lockdown
    assert.ok(st.consoleLines.some((l) => l.text.includes('[NFTABLES]')));
    assert.ok(
      st.chatMessages.some(
        (m) => m.role === 'system' && m.notificationMeta?.title.includes('FLOTA LOKALNIE')
      )
    );
  });

  it('cleanly restores Double VPN and standard firewall policy when deactivating Flota lokalnie', () => {
    const initial = createInitialVmState('2026-12-07T12:00:00.000Z');
    const locked = setLocalFleetLockdown(initial, true, '2026-12-07T12:01:00.000Z');
    const restored = setLocalFleetLockdown(locked.state, false, '2026-12-07T12:02:00.000Z');

    assert.equal(restored.state.localLockdown.active, false);
    assert.equal(restored.state.localLockdown.externalConnectionsDetached, false);
    assert.equal(restored.state.localLockdown.firewallPolicy, 'STANDARD_DOUBLE_VPN');
    assert.equal(restored.state.doubleVpn.tunnelActive, true);
    assert.equal(restored.state.doubleVpn.hop1.connected, true);
    assert.equal(restored.state.doubleVpn.hop2.connected, true);
    assert.equal(restored.state.doubleVpn.killSwitchEngaged, false);
    assert.equal(isLocalOperationPermitted(restored.state), true);
  });

  it('permits only single-link operator chat and shield routes during Air-Gap mode', () => {
    assert.equal(isPathAllowedDuringAirGap('/api/health'), true);
    assert.equal(isPathAllowedDuringAirGap('/api/chat/send'), true);
    assert.equal(isPathAllowedDuringAirGap('/api/spontaneous-chat/send'), true);
    assert.equal(isPathAllowedDuringAirGap('/api/security/local-lockdown'), true);
    assert.equal(isPathAllowedDuringAirGap('/api/security/vpn/status'), true);
    assert.equal(isPathAllowedDuringAirGap('/api/system/sync'), true);
    assert.equal(isPathAllowedDuringAirGap('/api/fortress/v5/seal'), true);

    assert.equal(isPathAllowedDuringAirGap('/api/proxy/external'), false);
    assert.equal(isPathAllowedDuringAirGap('/api/github/sync'), false);
    assert.equal(isPathAllowedDuringAirGap('/api/vm/command'), false);
    assert.equal(isPathAllowedDuringAirGap('/v1/chat/completions'), false);
    assert.equal(isPathAllowedDuringAirGap('/api/chat-spoof'), false);
  });

  it('keeps the single-link operator chat reply generator callable when Air-Gap is active', async () => {
    const { processNikolaChatMessage } = await import('./nikolaChat.ts');
    const initial = createInitialVmState('2026-12-19T16:00:00.000Z');
    const locked = setLocalFleetLockdown(initial, true, '2026-12-19T16:01:00.000Z');
    let called = false;

    const result = await processNikolaChatMessage(
      locked.state,
      {
        text: 'Cześć, test swobodnej rozmowy w trybie Air-Gap',
        targetAi: 'linux_shadow_si_vm',
      },
      {
        soleShadowOnly: true,
        nowIso: '2026-12-19T16:02:00.000Z',
        llmGenerator: async () => {
          called = true;
          return { ok: true, text: 'Połączenie czatu 1:1 działa.', latencyMs: 12 };
        },
      }
    );

    assert.equal(called, true);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    const last = result.state.chatMessages.at(-1);
    assert.equal(last?.content, 'Połączenie czatu 1:1 działa.');
  });
});
