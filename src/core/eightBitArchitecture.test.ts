import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EIGHT_BIT_OPCODES,
  createInitialEightBitArchitecture,
  executeEightBitStep,
  formatEightBitArchitectureReportForChat,
} from './eightBitArchitecture';

describe('8-bit System Architecture for Linux_Shadow_SI_VM', () => {
  it('initializes deterministic 8-bit architecture with registers and identity state 0', () => {
    const arch = createInitialEightBitArchitecture();
    assert.equal(arch.busWidthBits, 8);
    assert.equal(arch.addressSpaceBytes, 256);
    assert.equal(arch.clockMhz, 8.0);
    assert.equal(arch.quantumVoltageMv, 3125);
    assert.equal(arch.cpuModel, 'Shadow-8-Omega (A97-8bit RISC Matrix Engine)');

    // Verify registers R0..R7
    assert.equal(arch.registers.r0_acc, 0x97);
    assert.equal(arch.registers.r1_ctr, 0x08);
    assert.equal(arch.registers.r2_tru, 0x01);
    assert.equal(arch.registers.r3_nul, 0x00);
    assert.equal(arch.registers.r7_flg.identityZero, true);
    assert.equal(arch.identityState0Active, true);
    assert.equal(arch.zeroStatisticalEnforced, true);
  });

  it('executes A97_REDUCE0 (Reduction to state 0 - Full Identity x=0, S=x+y, y=0)', () => {
    const arch = createInitialEightBitArchitecture();
    const stepped = executeEightBitStep(arch, EIGHT_BIT_OPCODES.A97_REDUCE0);

    assert.equal(stepped.registers.r0_acc, 0x00);
    assert.equal(stepped.registers.r2_tru, 0x00);
    assert.equal(stepped.registers.r3_nul, 0x00);
    assert.equal(stepped.registers.r7_flg.identityZero, true);
    assert.equal(stepped.registers.r7_flg.zero, true);
    assert.ok(stepped.lastOpcodeMnemonic.includes('Pełna Tożsamość'));
    assert.equal(stepped.totalCycles, arch.totalCycles + 1);
  });

  it('executes OP8_COUPLE (Operator 8 Kinetic Coupling A 8 B)', () => {
    const arch = createInitialEightBitArchitecture();
    const stepped = executeEightBitStep(arch, EIGHT_BIT_OPCODES.OP8_COUPLE);
    assert.equal(stepped.registers.r5_op8, 0x88);
    assert.ok(stepped.lastOpcodeMnemonic.includes('OP8_COUPLE'));
  });

  it('formats comprehensive chat report explaining 8-bit architecture and full identity', () => {
    const arch = createInitialEightBitArchitecture();
    const report = formatEightBitArchitectureReportForChat(arch);
    assert.ok(report.includes('Architektura 8-bitowa systemu'));
    assert.ok(report.includes('3125 mV'));
    assert.ok(report.includes('Pełna Tożsamość'));
    assert.ok(report.includes('Zero Statystyki'));
    assert.ok(report.includes('R0 (ACC)'));
  });
});
