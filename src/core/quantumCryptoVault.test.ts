import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  decryptAndVerifyProjectVaultPayload,
  encryptProjectVaultPayload,
  encryptWorkspaceVaultOnDisk,
  verifyWorkspaceVaultOnDisk,
} from './quantumCryptoVault';
import { createInitialVmState } from './vmEngine';

describe('Quantum Crypto Vault (Real AES-256-GCM + ChaCha20-Poly1305 Dual AEAD + HKDF-SHA-512)', () => {
  it('encrypts, authenticates, decrypts, and detects tampering cleanly', () => {
    const masterKey = crypto.randomBytes(32);
    const sample = JSON.stringify({ project: 'Linux_Shadow_SI_VM', secure: true });
    const merkle = crypto.createHash('sha512').update('tree-root').digest('hex');

    const envelope = encryptProjectVaultPayload(sample, masterKey, merkle, '2026-12-07T12:00:00.000Z');
    assert.equal(envelope.version, 'QVAULT-2.0');
    assert.ok(envelope.ciphertextBase64.length > 20);
    assert.ok(!envelope.ciphertextBase64.includes('Linux_Shadow_SI_VM'));

    const decrypted = decryptAndVerifyProjectVaultPayload(envelope, masterKey);
    assert.equal(decrypted.ok, true);
    if (decrypted.ok) {
      assert.equal(decrypted.plaintext, sample);
    }

    // Tamper check
    const tampered = { ...envelope, ciphertextBase64: 'AAAA' + envelope.ciphertextBase64.slice(4) };
    const tamperRes = decryptAndVerifyProjectVaultPayload(tampered, masterKey);
    assert.equal(tamperRes.ok, false);
  });

  it('encrypts workspace snapshot to disk without corrupting source files and verifies AEAD integrity', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qvault-test-'));
    try {
      fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'src', 'index.ts'), 'export const alive = true;\n', 'utf8');
      const key = crypto.randomBytes(32);
      const state = createInitialVmState('2026-12-07T12:00:00.000Z');

      const encrypted = encryptWorkspaceVaultOnDisk(tmp, state, key, '2026-12-07T12:01:00.000Z');
      assert.equal(encrypted.vault.encrypted, true);
      assert.equal(encrypted.vault.integrityVerified, true);
      assert.ok(encrypted.vault.encryptedFilesCount >= 1);
      // Original source file remains intact and runnable
      assert.equal(
        fs.readFileSync(path.join(tmp, 'src', 'index.ts'), 'utf8'),
        'export const alive = true;\n'
      );

      const verified = verifyWorkspaceVaultOnDisk(tmp, encrypted.state, key, '2026-12-07T12:02:00.000Z');
      assert.equal(verified.ok, true);

      // Unauthorized modification to a sealed source file must be detected immediately
      fs.writeFileSync(path.join(tmp, 'src', 'index.ts'), 'export const alive = false; // tampered\n', 'utf8');
      const tamperedCheck = verifyWorkspaceVaultOnDisk(tmp, encrypted.state, key, '2026-12-07T12:03:00.000Z');
      assert.equal(tamperedCheck.ok, false);
      if (!tamperedCheck.ok) {
        assert.ok(tamperedCheck.tamperedFiles?.includes('src/index.ts'));
      }
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
