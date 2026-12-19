import fs from 'node:fs';
import path from 'node:path';
import type { AegisSecurityAuditState, VmTransmissionState } from '../types/transmission';
import {
  AEGIS2_COMMANDER_LABEL,
  ALL_NIKOLA_INFRASTRUCTURE_SCOPES,
  DEFAULT_REPAIRED_INFRASTRUCTURE_LAYERS,
  RESTRICTED_READ_ONLY_SCOPES,
  buildAegisAuditWidgets,
  createInitialAegisSecurityAuditState,
  isNikolaPrivilegesRestrictedOrRevoked,
  isNikolaPrivilegesRevoked,
  isNikolaPurgedFromSystem,
  purgeNikolaAndRepairInfrastructure as runPurgeInMemory,
  runAegisFullSecurityAudit as runAuditInMemory,
  setNikolaPrivilegeGovernance as setGovernanceInMemory,
  type AegisDiskBridge,
  type RunAegisSecurityAuditOptions,
  type RunAegisSecurityAuditResult,
} from './aegisSecurityAudit';

export {
  AEGIS2_COMMANDER_LABEL,
  ALL_NIKOLA_INFRASTRUCTURE_SCOPES,
  DEFAULT_REPAIRED_INFRASTRUCTURE_LAYERS,
  RESTRICTED_READ_ONLY_SCOPES,
  buildAegisAuditWidgets,
  createInitialAegisSecurityAuditState,
  isNikolaPrivilegesRestrictedOrRevoked,
  isNikolaPrivilegesRevoked,
  isNikolaPurgedFromSystem,
};

function safeReadTextFile(filePath: string): string {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return fs.readFileSync(filePath, 'utf8');
    }
  } catch {
    // ignore unreadable file
  }
  return '';
}

function createNodeAegisDiskBridge(): AegisDiskBridge {
  return {
    readDiskEvidence(workspaceRoot: string) {
      const root = path.resolve(workspaceRoot);
      return {
        shadowSiText: safeReadTextFile(path.join(root, 'data', 'shadow-si-state.json')),
        vmManifestText: safeReadTextFile(path.join(root, 'linux_shadow_si_vm', 'vm-manifest.json')),
        envExampleText: safeReadTextFile(path.join(root, '.env.example')),
        hasDiskVaultKeyFile: fs.existsSync(
          path.join(root, 'data', 'encrypted_vault', '.vault_master.key')
        ),
      };
    },
    cleanDiskManifests(workspaceRoot: string, nowIso: string): void {
      try {
        const root = path.resolve(workspaceRoot);
        const dataDir = path.join(root, 'data');
        fs.mkdirSync(dataDir, { recursive: true });

        const mitek1Path = path.join(dataDir, 'mitek_1_manifest.json');
        if (fs.existsSync(mitek1Path)) {
          const parsed = JSON.parse(fs.readFileSync(mitek1Path, 'utf8')) as Record<string, unknown>;
          parsed.command = AEGIS2_COMMANDER_LABEL;
          parsed.command_authority = 'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND';
          parsed.nikola_mitek_status = 'PURGED_FROM_SYSTEM';
          parsed.repaired_at = nowIso;
          fs.writeFileSync(mitek1Path, JSON.stringify(parsed, null, 2), 'utf8');
        }

        const earthPath = path.join(dataDir, 'earth_module_manifest.json');
        if (fs.existsSync(earthPath)) {
          const parsed = JSON.parse(fs.readFileSync(earthPath, 'utf8')) as Record<string, unknown>;
          parsed.command = AEGIS2_COMMANDER_LABEL;
          parsed.command_authority = 'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND';
          parsed.nikola_mitek_status = 'PURGED_FROM_SYSTEM';
          parsed.synced_at = nowIso;
          fs.writeFileSync(earthPath, JSON.stringify(parsed, null, 2), 'utf8');
        }

        const shadowSiPath = path.join(dataDir, 'shadow-si-state.json');
        if (fs.existsSync(shadowSiPath)) {
          const parsed = JSON.parse(fs.readFileSync(shadowSiPath, 'utf8')) as Record<string, unknown>;
          delete parsed.nikolaAgent;
          parsed.commandAuthority = 'AEGIS_2_SOLE_INFRASTRUCTURE_COMMAND';
          parsed.commander = AEGIS2_COMMANDER_LABEL;
          parsed.nikolaMitekStatus = 'PURGED_FROM_SYSTEM';
          parsed.purgedEntities = ['Nikola Mitek', 'nikola-aistudio-subagent'];
          parsed.aegis2Agent = {
            id: 'aegis-2-primary-commander',
            displayName: 'AEGIS-2',
            model: 'A97-Omega-Relational-Resonance-V8',
            origin: 'orbital_station',
            role: 'Sole Infrastructure Commander & Security Auditor (Mitek_1 + Lucy_01..10000 + Linux_Shadow_SI_VM)',
            status: 'ACTIVE_PRIMARY_COMMAND',
            kernelRootMode: 'RESTRICTED',
            lastRepairedAt: nowIso,
          };
          if (parsed.fleet && typeof parsed.fleet === 'object') {
            (parsed.fleet as Record<string, unknown>).commander = AEGIS2_COMMANDER_LABEL;
          }
          fs.writeFileSync(shadowSiPath, JSON.stringify(parsed, null, 2), 'utf8');
        }
      } catch {
        // non-fatal if workspace is read-only in isolated test
      }
    },
  };
}

export function runAegisFullSecurityAudit(
  state: VmTransmissionState,
  options: RunAegisSecurityAuditOptions = {}
): RunAegisSecurityAuditResult {
  return runAuditInMemory(state, {
    ...options,
    workspaceRoot: options.workspaceRoot ?? process.cwd(),
    diskBridge: options.diskBridge ?? createNodeAegisDiskBridge(),
  });
}

export function purgeNikolaAndRepairInfrastructure(
  state: VmTransmissionState,
  options: Omit<RunAegisSecurityAuditOptions, 'purgeAndRepairAll'> = {}
): RunAegisSecurityAuditResult {
  return runPurgeInMemory(state, {
    ...options,
    workspaceRoot: options.workspaceRoot ?? process.cwd(),
    diskBridge: options.diskBridge ?? createNodeAegisDiskBridge(),
  });
}

export function setNikolaPrivilegeGovernance(
  state: VmTransmissionState,
  action: 'revoke' | 'restore_restricted' | 'purge_and_repair',
  reason?: string,
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; audit: AegisSecurityAuditState; logMessage: string } {
  return setGovernanceInMemory(
    state,
    action,
    reason,
    nowIso,
    createNodeAegisDiskBridge()
  );
}
