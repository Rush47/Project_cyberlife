import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  applyVpnCompatConfigPatch,
  createInitialVpnCompatConfig,
  evaluateAppOnlyEgress,
  generateIpsecConfig,
  generateOpenVpnConfig,
  generateRealVpnKeyMaterial,
  generateWireGuardConfig,
  negotiateVpnProtocol,
  sanitizeVpnHost,
  signVpnPolicyManifest,
} from './vpnCompatibilityEngine.ts';
import { applyDoubleVpnPatch, createInitialDoubleVpnPolicy } from './doubleVpnGuard.ts';
import { createInitialVmState } from './vmEngine.ts';

describe('VPN Compatibility & App-Only Egress Engine', () => {
  it('generates real unique X25519 keypairs and 32-byte PSK with matching public key derivation', () => {
    const k1 = generateRealVpnKeyMaterial('2026-12-19T16:00:00.000Z');
    const k2 = generateRealVpnKeyMaterial('2026-12-19T16:00:01.000Z');

    assert.notEqual(k1.publicKeyB64, k2.publicKeyB64);
    assert.notEqual(k1.presharedKeyB64, k2.presharedKeyB64);
    assert.equal(Buffer.from(k1.publicKeyB64, 'base64').length, 32);
    assert.equal(Buffer.from(k1.privateKeyB64, 'base64').length, 32);
    assert.equal(Buffer.from(k1.presharedKeyB64, 'base64').length, 32);

    // Reconstruct Node.js X25519 private key from raw 32 bytes (RFC 8410 PKCS8 prefix) and confirm derived public key matches
    const pkcs8Prefix = Buffer.from('302e020100300506032b656e04220420', 'hex');
    const privKeyObj = crypto.createPrivateKey({
      key: Buffer.concat([pkcs8Prefix, Buffer.from(k1.privateKeyB64, 'base64')]),
      format: 'der',
      type: 'pkcs8',
    });
    const derivedPubDer = crypto.createPublicKey(privKeyObj).export({ type: 'spki', format: 'der' });
    assert.equal(derivedPubDer.subarray(12).toString('base64'), k1.publicKeyB64);
  });

  it('negotiates WireGuard primarily and falls back cleanly to OpenVPN / IPsec / legacy VPN', () => {
    const cfg = createInitialVpnCompatConfig('shadow.example.app');

    const modern = negotiateVpnProtocol(cfg, ['IPsec-IKEv2', 'WireGuard', 'OpenVPN-TLS']);
    assert.equal(modern.compatible, true);
    assert.equal(modern.selectedProtocol, 'WireGuard');
    assert.equal(modern.fallbackUsed, false);
    assert.equal(modern.legacyDowngradeWarning, null);

    const openvpn = negotiateVpnProtocol(cfg, ['OpenVPN-TLS']);
    assert.equal(openvpn.compatible, true);
    assert.equal(openvpn.selectedProtocol, 'OpenVPN-TLS');
    assert.equal(openvpn.fallbackUsed, true);
    assert.equal(openvpn.legacyDowngradeWarning, null);

    const ipsec = negotiateVpnProtocol(cfg, ['IPsec-IKEv2']);
    assert.equal(ipsec.compatible, true);
    assert.equal(ipsec.selectedProtocol, 'IPsec-IKEv2');
    assert.equal(ipsec.fallbackUsed, true);
    assert.ok(ipsec.legacyDowngradeWarning?.includes('IPsec-IKEv2'));

    const noLegacy = applyVpnCompatConfigPatch(cfg, { allowLegacyFallback: false });
    assert.equal(noLegacy.ok, true);
    if (!noLegacy.ok) return;
    const rejected = negotiateVpnProtocol(noLegacy.config, ['IPsec-IKEv2', 'L2TP-IPsec-Legacy']);
    assert.equal(rejected.compatible, false);
    assert.equal(rejected.selectedProtocol, null);
  });

  it('enforces app-only egress, blocks SSRF metadata IPs, requires TLS, and honors kill switch', () => {
    const cfg = createInitialVpnCompatConfig('app.shadow.run.app');
    const vpn = createInitialDoubleVpnPolicy();

    // App host itself is allowed
    const appOk = evaluateAppOnlyEgress(cfg, vpn, 'https://app.shadow.run.app/api/health');
    assert.equal(appOk.allowed, true);
    assert.equal(appOk.matchedRule, 'ALLOW_ONLY_THIS_APP');

    // Arbitrary external destination blocked in app-only-strict mode
    const extBlocked = evaluateAppOnlyEgress(cfg, vpn, 'https://example.com');
    assert.equal(extBlocked.allowed, false);
    assert.equal(extBlocked.matchedRule, 'DROP_NON_APP_DESTINATION');

    // Metadata IP blocked even when appOnlyRouting is disabled
    const dualCfg = applyVpnCompatConfigPatch(cfg, { appOnlyRouting: false, routingMode: 'vpn-compat-dual' });
    assert.equal(dualCfg.ok, true);
    if (!dualCfg.ok) return;
    const metaBlocked = evaluateAppOnlyEgress(dualCfg.config, vpn, 'http://169.254.169.254/latest/meta-data');
    assert.equal(metaBlocked.allowed, false);
    assert.equal(metaBlocked.matchedRule, 'BLOCK_PRIVATE_OR_METADATA');

    // Plain HTTP external blocked when TLS required
    const httpBlocked = evaluateAppOnlyEgress(dualCfg.config, vpn, 'http://example.com');
    assert.equal(httpBlocked.allowed, false);
    assert.equal(httpBlocked.matchedRule, 'TLS_REQUIRED');

    // Kill switch blocks everything
    const ksBlocked = evaluateAppOnlyEgress({ ...cfg, killSwitchActive: true }, vpn, 'https://app.shadow.run.app');
    assert.equal(ksBlocked.allowed, false);
    assert.equal(ksBlocked.matchedRule, 'KILL_SWITCH_DROP_ALL');

    // Operator allowlist host is allowed
    const allowRes = applyVpnCompatConfigPatch(cfg, { customAllowlist: ['api.trusted.example'] });
    assert.equal(allowRes.ok, true);
    if (!allowRes.ok) return;
    const customOk = evaluateAppOnlyEgress(allowRes.config, vpn, 'https://api.trusted.example/status');
    assert.equal(customOk.allowed, true);
    assert.equal(customOk.matchedRule, 'ALLOW_OPERATOR_ALLOWLIST');
  });

  it('exports valid WireGuard, OpenVPN, and IPsec configs and rejects injection characters', () => {
    assert.equal(sanitizeVpnHost('evil.com\nPostUp=id'), null);
    assert.equal(sanitizeVpnHost('evil.com;rm -rf /'), null);
    assert.equal(sanitizeVpnHost('vpn.example.pl:51820'), 'vpn.example.pl:51820');

    const keys = generateRealVpnKeyMaterial();
    const cfg = createInitialVpnCompatConfig('shadow.example.app');

    const wg = generateWireGuardConfig(keys, cfg);
    assert.ok(wg.content.includes(`PrivateKey = ${keys.privateKeyB64}`));
    assert.ok(wg.content.includes(`PresharedKey = ${keys.presharedKeyB64}`));
    assert.ok(wg.content.includes('AllowedIPs = 10.97.0.0/24'));
    assert.ok(wg.content.includes('iptables -I OUTPUT'));

    const ovpn = generateOpenVpnConfig(keys, cfg);
    assert.ok(ovpn.content.includes('cipher AES-256-GCM'));
    assert.ok(ovpn.content.includes('tls-version-min 1.2'));
    assert.ok(ovpn.content.includes('route-nopull'));

    const ipsec = generateIpsecConfig(keys, cfg);
    assert.ok(ipsec.content.includes('version = 2'));
    assert.ok(ipsec.content.includes('aes256gcm16-sha384-modp2048'));

    const seal1 = signVpnPolicyManifest(keys, cfg, 'test-secret');
    const seal2 = signVpnPolicyManifest(keys, { ...cfg, appOnlyRouting: false }, 'test-secret');
    assert.match(seal1, /^[0-9a-f]{64}$/);
    assert.notEqual(seal1, seal2);
  });

  it('keeps doubleVpnGuard backward-compatible with IPsec-IKEv2 and OpenVPN-TLS hops', () => {
    const state = createInitialVmState();
    const patched = applyDoubleVpnPatch(state, {
      hop1: { protocol: 'OpenVPN-TLS' },
      hop2: { protocol: 'IPsec-IKEv2' },
    });
    assert.equal(patched.ok, true);
    if (!patched.ok) return;
    assert.equal(patched.blocked, false);
    assert.equal(patched.state.doubleVpn.hop1.cipher, 'AES-256-GCM');
    assert.equal(patched.state.doubleVpn.hop2.cipher, 'AES-256-GCM+SHA-384');
  });
});
