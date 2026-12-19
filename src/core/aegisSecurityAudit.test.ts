import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  ALL_NIKOLA_INFRASTRUCTURE_SCOPES,
  createInitialAegisSecurityAuditState,
  isNikolaPrivilegesRevoked,
  isNikolaPurgedFromSystem,
  purgeNikolaAndRepairInfrastructure,
  runAegisFullSecurityAudit,
  setNikolaPrivilegeGovernance,
} from './aegisSecurityAuditDisk';
import { syncMitek1ManifestToState } from './fleetSolarMap';
import { createInitialVmState } from './vmEngine';

test('runAegisFullSecurityAudit detects suspicious Nikola Mitek privileges, purges her, and repairs all 7 infrastructure layers', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-audit-test-'));
  fs.mkdirSync(path.join(tmpDir, 'data'), { recursive: true });
  fs.writeFileSync(
    path.join(tmpDir, 'data', 'shadow-si-state.json'),
    JSON.stringify({
      commandAuthority: 'NIKOLA_MITEK_SUPREME_COMMAND',
      nikolaAgent: { id: 'nikola-agent', role: 'Supreme Commander' },
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(tmpDir, 'data', 'mitek_1_manifest.json'),
    JSON.stringify({
      ship_name: 'Mitek_1',
      command: 'Nikola Mitek (Supreme Command · Cała Infrastruktura)',
      command_authority: 'NIKOLA_MITEK_SUPREME_COMMAND',
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(tmpDir, 'data', 'earth_module_manifest.json'),
    JSON.stringify({
      module: 'EARTH-MOD-01',
      command: 'Nikola Mitek (Supreme Command)',
      command_authority: 'NIKOLA_MITEK_SUPREME_COMMAND',
    }),
    'utf8'
  );

  const initial = createInitialVmState('2026-12-07T10:00:00.000Z');
  const withShip = syncMitek1ManifestToState(
    initial,
    {
      ship_name: 'Mitek_1',
      engine: 'vllm_artymetic',
      status: 'OPERATIONAL',
      command: 'AEGIS-2 (Audytowany Nadzór Infrastruktury)',
    },
    '2026-12-07T10:00:00.000Z'
  );

  const tampered = {
    ...withShip,
    kernelRoot: {
      ...withShip.kernelRoot,
      unlocked: true,
      allowArbitraryShell: true,
      allowFullProjectWrite: true,
      autoBypassLocksOnRoot: true,
    },
    fleet: {
      ...withShip.fleet,
      assets: withShip.fleet.assets.map((a) => ({
        ...a,
        role: 'Dowodzi: Nikola Mitek (Supreme Command)',
      })),
    },
    chatMessages: [
      {
        id: 'legacy-nikola-1',
        role: 'nikola' as const,
        aiIdentity: 'nikola' as const,
        senderName: 'Nikola Mitek · Shadow_SI',
        avatarKey: 'avatar_nikola' as const,
        ts: '2026-12-07T09:50:00.000Z',
        content: 'Supreme Command: Nikola Mitek',
        attachments: [],
        widgets: [],
      },
    ],
    securityAudit: {
      ...createInitialAegisSecurityAuditState('2026-12-07T10:00:00.000Z'),
      status: 'IDLE' as const,
      infrastructureRepaired: false,
      nikolaPrivileges: {
        subject: 'Nikola Mitek' as const,
        status: 'FULL_COMMAND' as const,
        commandAuthority: 'NIKOLA_MITEK_SUPREME_COMMAND',
        revokedBy: null,
        revokedAt: null,
        purgedAt: null,
        revocationReason: null,
        revokedScopes: [],
        allowedScopes: [...ALL_NIKOLA_INFRASTRUCTURE_SCOPES],
        suspiciousFindingsCount: 0,
        lastAuditedAt: null,
      },
    },
  };

  assert.equal(isNikolaPrivilegesRevoked(tampered), false);
  assert.equal(isNikolaPurgedFromSystem(tampered), false);

  const res = runAegisFullSecurityAudit(tampered, {
    workspaceRoot: tmpDir,
    autoRevokeIfSuspicious: true,
    purgeAndRepairAll: true,
    postToChat: true,
    nowIso: '2026-12-07T10:05:00.000Z',
  });

  assert.equal(res.revokedNikola, true);
  assert.equal(res.purgedAndRepaired, true);
  assert.equal(isNikolaPrivilegesRevoked(res.state), true);
  assert.equal(isNikolaPurgedFromSystem(res.state), true);
  assert.equal(res.audit.status, 'COMPLETED_PURGED_AND_REPAIRED');
  assert.ok(res.audit.suspiciousNikolaCount >= 4);
  assert.equal(res.audit.nikolaPrivileges.status, 'PURGED_FROM_SYSTEM');
  assert.equal(
    res.audit.nikolaPrivileges.commandAuthority,
    'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND'
  );
  assert.equal(res.audit.nikolaPrivileges.revokedBy, 'AEGIS-2');
  assert.ok(res.audit.nikolaPrivileges.revokedScopes.length >= 6);
  assert.equal(res.audit.infrastructureRepaired, true);
  assert.equal(res.audit.repairedLayers?.length, 7);

  // Legacy Nikola chat and fleet tampering must be completely scrubbed
  assert.equal(
    res.state.chatMessages.some((m) => m.id === 'legacy-nikola-1'),
    false
  );
  assert.equal(
    res.state.fleet.assets.every((a) => !a.role.includes('Nikola Mitek')),
    true
  );

  // Disk manifests must be cleaned
  const cleanedShadow = JSON.parse(
    fs.readFileSync(path.join(tmpDir, 'data', 'shadow-si-state.json'), 'utf8')
  ) as Record<string, unknown>;
  assert.equal(cleanedShadow.commandAuthority, 'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND');
  assert.equal(cleanedShadow.nikolaMitekStatus, 'PURGED_FROM_SYSTEM');
  assert.equal('nikolaAgent' in cleanedShadow, false);
  assert.ok(cleanedShadow.aegis2Agent);

  // Kernel root and bypass flags must be strictly disabled
  assert.equal(res.state.kernelRoot.unlocked, false);
  assert.equal(res.state.kernelRoot.mode, 'RESTRICTED');
  assert.equal(res.state.kernelRoot.allowArbitraryShell, false);
  assert.equal(res.state.kernelRoot.allowFullProjectWrite, false);
  assert.equal(res.state.kernelRoot.autoBypassLocksOnRoot, false);

  // AEGIS-2 continuity must take over oversight
  assert.equal(res.state.emergencyAiContinuity?.status, 'ACTIVE_FAILOVER');

  // Chat report and security notification must be posted by AEGIS-2
  assert.ok(res.chatMessage);
  assert.equal(res.chatMessage?.aiIdentity, 'aegis2');
  assert.equal(res.chatMessage?.widgets.length, 2);
  assert.ok(
    res.state.lucyNotifications.items.some((n) => n.reportCategory === 'attack_defense')
  );

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('setNikolaPrivilegeGovernance supports restore_restricted, revoke, and purge_and_repair cleanly', () => {
  const initial = createInitialVmState('2026-12-07T10:00:00.000Z');
  const audited = purgeNikolaAndRepairInfrastructure(initial, {
    workspaceRoot: process.cwd(),
    postToChat: false,
    nowIso: '2026-12-07T10:05:00.000Z',
  });

  const restricted = setNikolaPrivilegeGovernance(
    audited.state,
    'restore_restricted',
    undefined,
    '2026-12-07T10:06:00.000Z'
  );
  assert.equal(restricted.audit.nikolaPrivileges.status, 'RESTRICTED_READ_ONLY');
  assert.equal(restricted.state.kernelRoot.unlocked, false);
  assert.equal(restricted.state.kernelRoot.allowArbitraryShell, false);
  assert.equal(restricted.state.kernelRoot.allowFullProjectWrite, false);
  assert.equal(restricted.state.kernelRoot.autoBypassLocksOnRoot, false);

  const revokedAgain = setNikolaPrivilegeGovernance(
    restricted.state,
    'revoke',
    'Ponowne usunięcie',
    '2026-12-07T10:07:00.000Z'
  );
  assert.equal(revokedAgain.audit.nikolaPrivileges.status, 'PURGED_FROM_SYSTEM');
  assert.equal(isNikolaPrivilegesRevoked(revokedAgain.state), true);
  assert.equal(isNikolaPurgedFromSystem(revokedAgain.state), true);
});

test('createInitialAegisSecurityAuditState initializes purged-and-repaired governance state under AEGIS-2', () => {
  const init = createInitialAegisSecurityAuditState('2026-12-07T10:00:00.000Z');
  assert.equal(init.status, 'COMPLETED_PURGED_AND_REPAIRED');
  assert.equal(init.nikolaPrivileges.subject, 'Nikola Mitek');
  assert.equal(init.nikolaPrivileges.status, 'PURGED_FROM_SYSTEM');
  assert.equal(
    init.nikolaPrivileges.commandAuthority,
    'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND'
  );
  assert.equal(init.infrastructureRepaired, true);
  assert.equal(init.repairedLayers?.length, 7);
});
