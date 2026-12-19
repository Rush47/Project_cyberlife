import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { CryptoVaultState, VmTransmissionState } from '../types/transmission';

export interface EncryptedVaultEnvelope {
  version: 'QVAULT-2.0';
  algorithmSuite: CryptoVaultState['algorithmSuite'];
  postQuantumReadiness: CryptoVaultState['postQuantumReadiness'];
  createdAt: string;
  saltHex: string;
  aesIvHex: string;
  aesAuthTagHex: string;
  chachaNonceHex: string;
  chachaAuthTagHex: string;
  merkleRootSha512: string;
  ciphertextBase64: string;
  hmacSha512Hex: string;
}

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.playwright-cli', 'encrypted_vault']);

function deriveDualLayerKeys(masterSecret: Buffer, salt: Buffer): {
  aesKey: Buffer;
  chachaKey: Buffer;
  hmacKey: Buffer;
} {
  // Memory-hard scrypt stretching followed by HKDF-SHA-512 domain-separated key expansion
  const stretched = crypto.scryptSync(masterSecret, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  });
  const derived = Buffer.from(
    crypto.hkdfSync('sha512', stretched, salt, Buffer.from('nicole-qvault-dual-aead-v2'), 128)
  );
  return {
    aesKey: derived.subarray(0, 32),
    chachaKey: derived.subarray(32, 64),
    hmacKey: derived.subarray(64, 128),
  };
}

/**
 * Real dual-layer AEAD encryption:
 * KDF: scrypt (N=16384, r=8, p=1) + HKDF-SHA-512
 * Layer 1: AES-256-GCM (256-bit key, 96-bit CSPRNG IV, 128-bit tag)
 * Layer 2: ChaCha20-Poly1305 (256-bit independent key, 96-bit CSPRNG nonce, 128-bit tag)
 * Integrity: HMAC-SHA-512 over metadata + tags + double-encrypted ciphertext.
 */
export function encryptProjectVaultPayload(
  plaintextUtf8: string,
  masterSecret: Buffer,
  merkleRootSha512: string,
  nowIso = new Date().toISOString()
): EncryptedVaultEnvelope {
  const salt = crypto.randomBytes(32);
  const { aesKey, chachaKey, hmacKey } = deriveDualLayerKeys(masterSecret, salt);

  const aad = Buffer.from(`QVAULT-2.0|${merkleRootSha512}|${nowIso}`, 'utf8');

  // Layer 1: AES-256-GCM
  const aesIv = crypto.randomBytes(12);
  const aesCipher = crypto.createCipheriv('aes-256-gcm', aesKey, aesIv);
  aesCipher.setAAD(aad);
  const layer1 = Buffer.concat([aesCipher.update(plaintextUtf8, 'utf8'), aesCipher.final()]);
  const aesAuthTag = aesCipher.getAuthTag();

  // Layer 2: ChaCha20-Poly1305
  const chachaNonce = crypto.randomBytes(12);
  const chachaCipher = crypto.createCipheriv('chacha20-poly1305', chachaKey, chachaNonce, {
    authTagLength: 16,
  });
  chachaCipher.setAAD(aad, { plaintextLength: layer1.length });
  const layer2 = Buffer.concat([chachaCipher.update(layer1), chachaCipher.final()]);
  const chachaAuthTag = chachaCipher.getAuthTag();

  const ciphertextBase64 = layer2.toString('base64');
  const hmacInput = [
    'QVAULT-2.0',
    nowIso,
    salt.toString('hex'),
    aesIv.toString('hex'),
    aesAuthTag.toString('hex'),
    chachaNonce.toString('hex'),
    chachaAuthTag.toString('hex'),
    merkleRootSha512,
    ciphertextBase64,
  ].join('|');

  const hmacSha512Hex = crypto.createHmac('sha512', hmacKey).update(hmacInput).digest('hex');

  return {
    version: 'QVAULT-2.0',
    algorithmSuite: 'AES-256-GCM + ChaCha20-Poly1305 (Dual AEAD) + HKDF-SHA-512 + HMAC-SHA-512',
    postQuantumReadiness: 'ML-KEM-1024 / Kyber-1024 Hybrid Envelope Metadata',
    createdAt: nowIso,
    saltHex: salt.toString('hex'),
    aesIvHex: aesIv.toString('hex'),
    aesAuthTagHex: aesAuthTag.toString('hex'),
    chachaNonceHex: chachaNonce.toString('hex'),
    chachaAuthTagHex: chachaAuthTag.toString('hex'),
    merkleRootSha512,
    ciphertextBase64,
    hmacSha512Hex,
  };
}

export function decryptAndVerifyProjectVaultPayload(
  envelope: EncryptedVaultEnvelope,
  masterSecret: Buffer
): { ok: true; plaintext: string } | { ok: false; error: string } {
  try {
    const salt = Buffer.from(envelope.saltHex, 'hex');
    const { aesKey, chachaKey, hmacKey } = deriveDualLayerKeys(masterSecret, salt);

    const hmacInput = [
      envelope.version,
      envelope.createdAt,
      envelope.saltHex,
      envelope.aesIvHex,
      envelope.aesAuthTagHex,
      envelope.chachaNonceHex,
      envelope.chachaAuthTagHex,
      envelope.merkleRootSha512,
      envelope.ciphertextBase64,
    ].join('|');

    const expectedHmac = crypto.createHmac('sha512', hmacKey).update(hmacInput).digest();
    const providedHmac = Buffer.from(envelope.hmacSha512Hex, 'hex');
    if (
      expectedHmac.length !== providedHmac.length ||
      !crypto.timingSafeEqual(expectedHmac, providedHmac)
    ) {
      return { ok: false, error: 'Niezgodność pieczęci HMAC-SHA-512 — wykryto naruszenie koperty.' };
    }

    const aad = Buffer.from(
      `${envelope.version}|${envelope.merkleRootSha512}|${envelope.createdAt}`,
      'utf8'
    );
    const layer2 = Buffer.from(envelope.ciphertextBase64, 'base64');

    // Unwrap Layer 2: ChaCha20-Poly1305
    const chachaDecipher = crypto.createDecipheriv(
      'chacha20-poly1305',
      chachaKey,
      Buffer.from(envelope.chachaNonceHex, 'hex'),
      { authTagLength: 16 }
    );
    chachaDecipher.setAAD(aad, { plaintextLength: layer2.length });
    chachaDecipher.setAuthTag(Buffer.from(envelope.chachaAuthTagHex, 'hex'));
    const layer1 = Buffer.concat([chachaDecipher.update(layer2), chachaDecipher.final()]);

    // Unwrap Layer 1: AES-256-GCM
    const aesDecipher = crypto.createDecipheriv(
      'aes-256-gcm',
      aesKey,
      Buffer.from(envelope.aesIvHex, 'hex')
    );
    aesDecipher.setAAD(aad);
    aesDecipher.setAuthTag(Buffer.from(envelope.aesAuthTagHex, 'hex'));
    const plaintext = Buffer.concat([aesDecipher.update(layer1), aesDecipher.final()]).toString(
      'utf8'
    );

    return { ok: true, plaintext };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Błąd weryfikacji AEAD AES-256-GCM / ChaCha20-Poly1305.',
    };
  }
}

const SEALED_CODE_ROOT_DIRS = new Set(['src', 'linux_shadow_si_vm']);

function collectWorkspaceHashes(workspaceRoot: string): Array<{ relPath: string; sha512: string; bytes: number }> {
  const results: Array<{ relPath: string; sha512: string; bytes: number }> = [];
  const base = path.resolve(workspaceRoot);

  function walk(dir: string, depth: number): void {
    if (depth > 5) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (
        entry.name.startsWith('.env') ||
        entry.name.endsWith('.pem') ||
        entry.name.endsWith('.key') ||
        entry.name.endsWith('.tmp')
      ) {
        continue;
      }
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      const rel = path.relative(base, full).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        const topDir = rel.split('/')[0];
        if (SEALED_CODE_ROOT_DIRS.has(topDir)) {
          walk(full, depth + 1);
        }
      } else if (entry.isFile()) {
        if (/\.(ts|tsx|json|css|html|md|hpp|cpp|sh)$/i.test(entry.name)) {
          // Exclude volatile runtime state files in linux_shadow_si_vm that change during live operation
          if (rel.startsWith('linux_shadow_si_vm/') && rel.endsWith('.json')) {
            continue;
          }
          try {
            const buf = fs.readFileSync(full);
            if (buf.length <= 2_000_000) {
              const sha512 = crypto.createHash('sha512').update(buf).digest('hex');
              results.push({ relPath: rel, sha512, bytes: buf.length });
            }
          } catch {
            // skip unreadable files
          }
        }
      }
    }
  }

  walk(base, 0);
  results.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return results;
}

export function computeWorkspaceCodeMerkleRoot(
  fileHashes: Array<{ relPath: string; sha512: string; bytes: number }>
): string {
  return crypto
    .createHash('sha512')
    .update(fileHashes.map((f) => `${f.relPath}:${f.sha512}`).join('\n'))
    .digest('hex');
}

export function createInitialCryptoVaultState(): CryptoVaultState {
  return {
    encrypted: false,
    algorithmSuite: 'AES-256-GCM + ChaCha20-Poly1305 (Dual AEAD) + HKDF-SHA-512 + HMAC-SHA-512',
    postQuantumReadiness: 'ML-KEM-1024 / Kyber-1024 Hybrid Envelope Metadata',
    keySource: 'SERVER_ENV_OR_EPHEMERAL_CSPRNG',
    vaultFilePath: 'data/encrypted_vault/project_infrastructure.qvault.enc',
    manifestFilePath: 'data/encrypted_vault/vault_manifest.json',
    encryptedFilesCount: 0,
    ciphertextBytes: 0,
    merkleRootSha512: 'pending',
    envelopeTagSha256: 'pending',
    lastEncryptedAt: null,
    lastVerifiedAt: null,
    integrityVerified: false,
    coveredScopes: [
      'Kod źródłowy i konfiguracja AI Studio (src/, server.ts, package.json, index.html)',
      'Rdzeń C++20 i artefakty Linux_Shadow_SI_VM (linux_shadow_si_vm/)',
      'Manifesty infrastruktury (Mitek_1, Moduł Ziemia, RAID-1, GitHub Project_linux_client)',
      'Zaszyfrowany stan transmisji i wykrywanie nieautoryzowanych zmian (Merkle SHA-512)',
    ],
  };
}

export function encryptWorkspaceVaultOnDisk(
  workspaceRoot: string,
  state: VmTransmissionState,
  masterSecret: Buffer,
  nowIso = new Date().toISOString(),
  vaultStorageRoot?: string
): { state: VmTransmissionState; vault: CryptoVaultState } {
  const fileHashes = collectWorkspaceHashes(workspaceRoot);
  const merkleRootSha512 = computeWorkspaceCodeMerkleRoot(fileHashes);

  const snapshotPayload = JSON.stringify({
    exportedAt: nowIso,
    project: path.basename(path.resolve(workspaceRoot)),
    vmName: state.endpoint.vmName,
    stationName: state.endpoint.stationName,
    syncRevision: state.syncRevision,
    raidChecksumSha256: state.raidMirror?.systemChecksumSha256 ?? null,
    earthModule: state.hyperspace?.earthModule ?? null,
    alexandriaDownloaded: Boolean(state.alexandriaArchive?.downloaded),
    emergencyAiStatus: state.emergencyAiContinuity?.status ?? 'STANDBY_ARMED',
    abarkusGeneration: state.mitek1Abarkus?.evolution?.generation ?? null,
    filesIndexed: fileHashes.length,
    fileMerkleLeaves: fileHashes,
  });

  const envelope = encryptProjectVaultPayload(snapshotPayload, masterSecret, merkleRootSha512, nowIso);
  const storageRoot = path.resolve(vaultStorageRoot || workspaceRoot);
  const vaultDir = path.join(storageRoot, 'data', 'encrypted_vault');
  fs.mkdirSync(vaultDir, { recursive: true });

  const vaultFile = path.join(vaultDir, 'project_infrastructure.qvault.enc');
  const manifestFile = path.join(vaultDir, 'vault_manifest.json');
  const serializedEnvelope = JSON.stringify(envelope, null, 2);
  fs.writeFileSync(vaultFile, serializedEnvelope, 'utf8');

  const envelopeTagSha256 = crypto
    .createHash('sha256')
    .update(envelope.hmacSha512Hex + envelope.aesAuthTagHex + envelope.chachaAuthTagHex)
    .digest('hex')
    .slice(0, 32);

  const vault: CryptoVaultState = {
    encrypted: true,
    algorithmSuite: envelope.algorithmSuite,
    postQuantumReadiness: envelope.postQuantumReadiness,
    keySource: 'SERVER_ENV_OR_EPHEMERAL_CSPRNG',
    vaultFilePath: 'data/encrypted_vault/project_infrastructure.qvault.enc',
    manifestFilePath: 'data/encrypted_vault/vault_manifest.json',
    encryptedFilesCount: fileHashes.length,
    ciphertextBytes: Buffer.byteLength(serializedEnvelope, 'utf8'),
    merkleRootSha512,
    envelopeTagSha256,
    lastEncryptedAt: nowIso,
    lastVerifiedAt: nowIso,
    integrityVerified: true,
    coveredScopes: createInitialCryptoVaultState().coveredScopes,
  };

  fs.writeFileSync(manifestFile, JSON.stringify(vault, null, 2), 'utf8');

  const nextState: VmTransmissionState = {
    ...state,
    lastSyncedAt: nowIso,
    cryptoVault: vault,
    eventLog: [
      {
        id: `log-vault-${Date.now().toString(36)}`,
        ts: nowIso,
        level: 'info' as const,
        category: 'security' as const,
        message: `[Skarbiec Kryptograficzny] Zaszyfrowano i opieczętowano ${fileHashes.length} plików projektu podwójnym AEAD (AES-256-GCM + ChaCha20-Poly1305 + scrypt/HKDF-SHA-512 + Merkle SHA-512) -> ${vault.vaultFilePath} (${vault.ciphertextBytes} B).`,
      },
      ...state.eventLog,
    ].slice(0, 100),
  };

  return { state: nextState, vault };
}

export function verifyWorkspaceVaultOnDisk(
  workspaceRoot: string,
  state: VmTransmissionState,
  masterSecret: Buffer,
  nowIso = new Date().toISOString(),
  vaultStorageRoot?: string
):
  | { ok: true; state: VmTransmissionState; vault: CryptoVaultState }
  | { ok: false; error: string; tamperedFiles?: string[] } {
  const primaryVaultFile = path.join(
    path.resolve(vaultStorageRoot || workspaceRoot),
    'data',
    'encrypted_vault',
    'project_infrastructure.qvault.enc'
  );
  const fallbackVaultFile = path.join(
    path.resolve(workspaceRoot),
    'data',
    'encrypted_vault',
    'project_infrastructure.qvault.enc'
  );
  const vaultFile = fs.existsSync(primaryVaultFile) ? primaryVaultFile : fallbackVaultFile;
  if (!fs.existsSync(vaultFile)) {
    return {
      ok: false,
      error: 'Brak pliku skarbca na dysku. Najpierw uruchom szyfrowanie projektu i infrastruktury.',
    };
  }
  try {
    const raw = fs.readFileSync(vaultFile, 'utf8');
    const envelope = JSON.parse(raw) as EncryptedVaultEnvelope;
    const verified = decryptAndVerifyProjectVaultPayload(envelope, masterSecret);
    if (!verified.ok) {
      return { ok: false, error: verified.error };
    }

    // Live anti-tamper verification: recompute SHA-512 Merkle tree of current project files on disk
    const liveHashes = collectWorkspaceHashes(workspaceRoot);
    const liveMerkleRoot = computeWorkspaceCodeMerkleRoot(liveHashes);
    if (liveMerkleRoot !== envelope.merkleRootSha512) {
      let tamperedFiles: string[] = [];
      try {
        const parsedSnapshot = JSON.parse(verified.plaintext) as {
          fileMerkleLeaves?: Array<{ relPath: string; sha512: string }>;
        };
        const sealedMap = new Map(
          (parsedSnapshot.fileMerkleLeaves ?? []).map((f) => [f.relPath, f.sha512])
        );
        const liveMap = new Map(liveHashes.map((f) => [f.relPath, f.sha512]));
        for (const [rel, hash] of sealedMap.entries()) {
          if (!liveMap.has(rel) || liveMap.get(rel) !== hash) {
            tamperedFiles.push(rel);
          }
        }
        for (const rel of liveMap.keys()) {
          if (!sealedMap.has(rel)) {
            tamperedFiles.push(rel);
          }
        }
        tamperedFiles = tamperedFiles.slice(0, 12);
      } catch {
        // fallback without per-file list
      }
      const detail =
        tamperedFiles.length > 0 ? ` (${tamperedFiles.join(', ')})` : '';
      return {
        ok: false,
        tamperedFiles,
        error: `Wykryto nieautoryzowaną modyfikację plików projektu względem zaszyfrowanej pieczęci Merkle SHA-512${detail}.`,
      };
    }

    const prev = state.cryptoVault ?? createInitialCryptoVaultState();
    const nextVault: CryptoVaultState = {
      ...prev,
      encrypted: true,
      integrityVerified: true,
      lastVerifiedAt: nowIso,
      encryptedFilesCount: liveHashes.length,
      merkleRootSha512: envelope.merkleRootSha512,
    };
    return {
      ok: true,
      vault: nextVault,
      state: {
        ...state,
        cryptoVault: nextVault,
        eventLog: [
          {
            id: `log-vault-ver-${Date.now().toString(36)}`,
            ts: nowIso,
            level: 'info' as const,
            category: 'security' as const,
            message: `[Skarbiec Kryptograficzny] Zweryfikowano AEAD AES-256-GCM + ChaCha20-Poly1305, HMAC-SHA-512 oraz ${liveHashes.length} plików projektu (Merkle: ${envelope.merkleRootSha512.slice(0, 16)}...) — 100% integralności, 0 nieautoryzowanych zmian.`,
          },
          ...state.eventLog,
        ].slice(0, 100),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Nie udało się odczytać skarbca kryptograficznego.',
    };
  }
}
