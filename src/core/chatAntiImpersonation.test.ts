import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAT_MAX_MESSAGE_CHARS,
  inspectChatPayloadForImpersonation,
  sanitizeIncomingChatText,
  signChatMessageHmac,
  verifyChatMessageHmac,
} from './securityHardening.ts';
import { detectRequestedWorldTime } from './worldTimeService.ts';

describe('chat anti-impersonation hardening', () => {
  const secret = 'unit-test-hmac-secret-key-v5';

  it('sanitizes incoming chat text and strips control characters', () => {
    const cleaned = sanitizeIncomingChatText('  Cześć\u0000\u0007\nTest\tOK  ');
    assert.deepEqual(cleaned, { ok: true, text: 'Cześć\nTest\tOK' });
  });

  it('rejects empty, non-string, and oversized chat messages', () => {
    assert.equal(sanitizeIncomingChatText('').ok, false);
    assert.equal(sanitizeIncomingChatText('   \u0000  ').ok, false);
    assert.equal(sanitizeIncomingChatText(12345).ok, false);
    assert.equal(sanitizeIncomingChatText('a'.repeat(CHAT_MAX_MESSAGE_CHARS + 1)).ok, false);
    assert.deepEqual(sanitizeIncomingChatText(undefined, { allowEmpty: true }), { ok: true, text: '' });
  });

  it('rejects spoofed client payload fields used for impersonation', () => {
    assert.deepEqual(inspectChatPayloadForImpersonation({ text: 'Hej' }), { ok: true });

    const forbidden = [
      'role',
      'senderName',
      'aiIdentity',
      'integritySeal',
      'integrityVerified',
      'subagentMeta',
      'vllmMeta',
    ] as const;

    for (const key of forbidden) {
      const result = inspectChatPayloadForImpersonation({ text: 'Hej', [key]: 'spoofed' });
      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.spoofedField, key);
      }
    }
  });

  it('signs and verifies chat message HMAC-SHA-256 seals and rejects tampering', () => {
    const msg = {
      id: 'msg-001',
      role: 'nikola',
      senderName: 'Linux_Shadow_SI_VM',
      aiIdentity: 'linux_shadow_si_vm',
      ts: '2026-12-19T15:50:00.000Z',
      content: 'Jest godzina 16:50 w Warszawie.',
    };

    const seal = signChatMessageHmac(msg, secret);
    assert.match(seal, /^[0-9a-f]{64}$/);
    assert.equal(verifyChatMessageHmac({ ...msg, integritySeal: seal }, secret), true);

    assert.equal(verifyChatMessageHmac({ ...msg, content: 'Zmieniona treść', integritySeal: seal }, secret), false);
    assert.equal(verifyChatMessageHmac({ ...msg, senderName: 'InnyNadawca', integritySeal: seal }, secret), false);
    assert.equal(verifyChatMessageHmac({ ...msg, id: 'msg-002', integritySeal: seal }, secret), false);
    assert.equal(verifyChatMessageHmac({ ...msg, integritySeal: '0'.repeat(64) }, secret), false);
    assert.equal(verifyChatMessageHmac({ ...msg, integritySeal: 'invalid' }, secret), false);
    assert.equal(verifyChatMessageHmac(msg, secret), false);
  });

  it('resolves generic Polish time queries without a city name to Europe/Warsaw', () => {
    const fixedIso = '2026-12-19T15:43:00.000Z';
    const result = detectRequestedWorldTime('Uwaga test. Napisz godzine', fixedIso);
    assert.ok(result !== null);
    assert.equal(result.timeZone, 'Europe/Warsaw');
    assert.equal(result.cityName, 'Warszawie');
    assert.equal(result.timeStr, '16:43');
  });
});
