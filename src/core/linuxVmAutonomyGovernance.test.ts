import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyLinuxVmAutonomyAndMitek1Admin,
  buildLinuxVmAutonomyWidget,
  createInitialLinuxVmAutonomyState,
  LINUX_VM_AUTONOMY_GOVERNANCE_ID,
  manageMitek1Subsystem,
  runLinuxVmAutonomousCycle,
} from './linuxVmAutonomyGovernance';
import { createInitialAegisSecurityAuditState } from './aegisSecurityAudit';
import { syncMitek1ManifestToState } from './fleetSolarMap';
import { createInitialVmState } from './vmEngine';

test('createInitialLinuxVmAutonomyState initializes full autonomy and all 6 Mitek_1 subsystems', () => {
  const autonomy = createInitialLinuxVmAutonomyState('2026-12-08T15:00:00.000Z');
  assert.equal(autonomy.governanceId, LINUX_VM_AUTONOMY_GOVERNANCE_ID);
  assert.equal(autonomy.enabled, true);
  assert.equal(autonomy.mode, 'AUTONOMOUS_FULL_INFRASTRUCTURE');
  assert.equal(autonomy.adminPrivilegesVm, true);
  assert.equal(autonomy.adminPrivilegesMitek1, true);
  assert.equal(autonomy.mitek1InfrastructureManaged, true);
  assert.equal(autonomy.managedSubsystems.length, 6);
  assert.ok(autonomy.managedSubsystems.every((s) => s.status === 'AUTONOMOUS_MANAGED'));
  assert.ok(autonomy.managedSubsystems.every((s) => s.healthPct === 100));
});

test('applyLinuxVmAutonomyAndMitek1Admin enables full autonomy & admin privileges while preserving security invariants', () => {
  const initial = syncMitek1ManifestToState(
    createInitialVmState('2026-12-08T15:00:00.000Z'),
    { ship_name: 'Mitek_1', callsign: 'MITEK-1' },
    '2026-12-08T15:00:00.000Z'
  );
  const base = {
    ...initial,
    securityAudit: createInitialAegisSecurityAuditState('2026-12-08T15:00:00.000Z'),
  };

  const res = applyLinuxVmAutonomyAndMitek1Admin(base, {
    enableAutonomy: true,
    adminPrivilegesVm: true,
    adminPrivilegesMitek1: true,
    mitek1InfrastructureManaged: true,
    nowIso: '2026-12-08T15:01:00.000Z',
  });

  assert.equal(res.autonomy.mode, 'AUTONOMOUS_FULL_INFRASTRUCTURE');
  assert.equal(res.state.kernelRoot.unlocked, true);
  assert.equal(res.state.kernelRoot.mode, 'UNRESTRICTED_KERNEL_ROOT');
  // Security invariants must remain intact:
  assert.equal(res.state.kernelRoot.autoBypassLocksOnRoot, false);
  assert.equal(res.state.securityAudit?.nikolaPrivileges.status, 'PURGED_FROM_SYSTEM');
  assert.equal(res.state.linuxVmChatUser?.autonomousGovernance?.autonomousEnabled, true);
  assert.equal(res.state.linuxVmChatUser?.autonomousGovernance?.mitek1InfrastructureManaged, true);

  const mitek1Asset = res.state.fleet.assets.find((a) => a.id === 'ship-mitek-1');
  assert.ok(mitek1Asset);
  assert.ok(mitek1Asset.role.includes('Linux_Shadow_SI_VM'));
  assert.ok(mitek1Asset.role.includes('AEGIS-2'));
});

test('manageMitek1Subsystem updates subsystem state and logs administrative action', () => {
  const base = createInitialVmState('2026-12-08T15:00:00.000Z');
  const res = manageMitek1Subsystem(base, {
    subsystemId: 'mitek1-propulsion-vllm',
    operation: 'optimize',
    nowIso: '2026-12-08T15:02:00.000Z',
  });

  assert.equal(res.ok, true);
  assert.equal(res.subsystem.id, 'mitek1-propulsion-vllm');
  assert.equal(res.subsystem.status, 'AUTONOMOUS_MANAGED');
  assert.equal(res.autonomy.actionLog[0]?.subsystemId, 'mitek1-propulsion-vllm');
  assert.ok(res.summary.includes('Optymalizacja autonomiczna 0D O(0)'));
});

test('runLinuxVmAutonomousCycle executes cycle in AUTONOMOUS_FULL_INFRASTRUCTURE mode and skips in MANUAL mode', () => {
  const base = createInitialVmState('2026-12-08T15:00:00.000Z');
  const cycle1 = runLinuxVmAutonomousCycle(base, {
    nowIso: '2026-12-08T15:03:00.000Z',
  });
  assert.equal(cycle1.executed, true);
  assert.ok((cycle1.state.linuxVmAutonomy?.cycleCount ?? 0) >= 2);

  const manual = applyLinuxVmAutonomyAndMitek1Admin(cycle1.state, {
    enableAutonomy: false,
    nowIso: '2026-12-08T15:04:00.000Z',
  });
  assert.equal(manual.autonomy.mode, 'MANUAL');

  const cycleSkipped = runLinuxVmAutonomousCycle(manual.state, {
    nowIso: '2026-12-08T15:05:00.000Z',
  });
  assert.equal(cycleSkipped.executed, false);

  const widget = buildLinuxVmAutonomyWidget(cycle1.state);
  assert.equal(widget.kind, 'interactive-tabs');
});
