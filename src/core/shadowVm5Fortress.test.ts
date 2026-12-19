import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createRuntimeSecurityTracker } from './securityHardening';
import {
  buildAllDatabasesFortressAudit,
  computeMerkleRootSha512,
  decryptDatabaseEnvelopeAesGcm,
  encryptDatabaseEnvelopeAesGcm,
  hashPasscodeScrypt,
  inspectJsonComplexity,
  persistFortressMerkleManifest,
  resolveConfinedPath,
  validateSafeExternalUrl,
  verifyPasscodeScrypt,
} from './shadowVm5Fortress';
import { createInitialVmState } from './vmEngine';

test('scrypt passcode hashing verifies valid password and rejects wrong password', () => {
  const hashed = hashPasscodeScrypt('SuperStrong!Passphrase#2026');
  assert.equal(verifyPasscodeScrypt('SuperStrong!Passphrase#2026', hashed), true);
  assert.equal(verifyPasscodeScrypt('Wrong!Passphrase#2026', hashed), false);
});

test('AES-256-GCM database envelope binds ciphertext to dbId and schemaVersion via AAD', () => {
  const key = crypto.randomBytes(32);
  const env = encryptDatabaseEnvelopeAesGcm('MITEK1_ABARKUS', 5, { records: 64 }, key);
  const out = decryptDatabaseEnvelopeAesGcm<{ records: number }>(env, 'MITEK1_ABARKUS', 5, key);
  assert.equal(out.records, 64);

  // Swapping dbId must fail authentication
  assert.throws(() => decryptDatabaseEnvelopeAesGcm(env, 'MATEUSZ1_HEALING_EVO', 5, key));
  // Downgrading schema version must fail authentication
  assert.throws(() => decryptDatabaseEnvelopeAesGcm(env, 'MITEK1_ABARKUS', 4, key));
  // Tampering ciphertext must fail authentication
  const tampered = {
    ...env,
    ciphertextHex: env.ciphertextHex.slice(0, -2) + (env.ciphertextHex.endsWith('aa') ? 'bb' : 'aa'),
  };
  assert.throws(() => decryptDatabaseEnvelopeAesGcm(tampered, 'MITEK1_ABARKUS', 5, key));
});

test('validateSafeExternalUrl blocks loopback, private CIDRs, metadata, IPv4-mapped IPv6, and creds', () => {
  assert.equal(validateSafeExternalUrl('https://example.com/api').safe, true);
  assert.equal(validateSafeExternalUrl('http://127.0.0.1:3000/api').safe, false);
  assert.equal(validateSafeExternalUrl('http://localhost/admin').safe, false);
  assert.equal(validateSafeExternalUrl('http://169.254.169.254/latest/meta-data').safe, false);
  assert.equal(validateSafeExternalUrl('http://10.0.0.5/internal').safe, false);
  assert.equal(validateSafeExternalUrl('http://192.168.1.1/').safe, false);
  assert.equal(validateSafeExternalUrl('http://[::ffff:127.0.0.1]/').safe, false);
  assert.equal(validateSafeExternalUrl('http://[::ffff:7f00:1]/').safe, false);
  assert.equal(validateSafeExternalUrl('https://user:pass@example.com/').safe, false);
  assert.equal(validateSafeExternalUrl('file:///etc/passwd').safe, false);
  assert.equal(
    validateSafeExternalUrl('https://other.example/x', { allowedHosts: ['api.example.com'] }).safe,
    false
  );
  assert.equal(
    validateSafeExternalUrl('https://api.example.com/x', { allowedHosts: ['api.example.com'] }).safe,
    true
  );
});

test('inspectJsonComplexity catches excessive nesting and array explosion', () => {
  assert.equal(inspectJsonComplexity({ ok: true, items: [1, 2, 3] }).safe, true);
  let nested: Record<string, unknown> = { leaf: 1 };
  for (let i = 0; i < 25; i += 1) nested = { child: nested };
  assert.equal(inspectJsonComplexity(nested, { maxDepth: 20 }).safe, false);
  assert.equal(inspectJsonComplexity({ arr: new Array(2500).fill(0) }, { maxArrayLength: 2000 }).safe, false);
});

test('resolveConfinedPath rejects traversal, absolute paths, and symlinks', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fortress-v5-'));
  try {
    assert.throws(() => resolveConfinedPath(dir, '../escape.json'));
    assert.throws(() => resolveConfinedPath(dir, '/etc/passwd'));
    assert.throws(() => resolveConfinedPath(dir, 'ok\0bad.json'));

    const realFile = path.join(dir, 'real.json');
    const linkFile = path.join(dir, 'link.json');
    fs.writeFileSync(realFile, '{}', 'utf8');
    fs.symlinkSync(realFile, linkFile);
    assert.throws(() => resolveConfinedPath(dir, 'link.json'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('buildAllDatabasesFortressAudit computes domain-separated SHA-512 Merkle root and persists atomically', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fortress-db-'));
  try {
    fs.writeFileSync(path.join(dir, 'alpha.json'), JSON.stringify({ ok: true }), 'utf8');
    fs.writeFileSync(path.join(dir, 'beta.json'), JSON.stringify({ count: 7 }), 'utf8');

    const state = createInitialVmState('2026-12-19T15:00:00.000Z');
    const tracker = createRuntimeSecurityTracker('2026-12-19T15:00:00.000Z');
    const secret = crypto.randomBytes(32);

    const audit = buildAllDatabasesFortressAudit(state, tracker.metrics, {
      dataDir: dir,
      hmacSecret: secret,
      nowIso: '2026-12-19T15:10:00.000Z',
    });

    assert.equal(audit.federatedDatabasesCount, 8);
    assert.equal(audit.diskDatabasesCount, 2);
    assert.equal(audit.owasp2025Controls.length, 7);
    assert.equal(audit.merkleRootSha512.length, 128);
    assert.equal(audit.manifestHmacSha256.length, 64);

    // Determinism check for Merkle root
    const leaves = [
      ...audit.federatedSeals.map((f) => f.sha512),
      ...audit.diskDatabases.map((d) => d.sha512),
    ];
    assert.equal(computeMerkleRootSha512(leaves), audit.merkleRootSha512);

    const manifestPath = persistFortressMerkleManifest(audit, dir);
    assert.equal(fs.existsSync(manifestPath), true);
    const saved = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(saved.merkleRootSha512, audit.merkleRootSha512);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
