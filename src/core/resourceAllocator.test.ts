import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyResourcePatch,
  createInitialResourceAllocation,
  evaluateDynamicAllocation,
} from './resourceAllocator.ts';
import { createInitialVmState } from './vmEngine.ts';

describe('orbital_station Dynamic VM Resource Allocator', () => {
  it('initializes balanced dynamic resource pool for Linux_Shadow_SI_VM on orbital_station', () => {
    const res = createInitialResourceAllocation('2026-12-07T00:00:00.000Z');
    assert.equal(res.hostStation, 'orbital_station');
    assert.equal(res.mode, 'dynamic');
    assert.equal(res.allocatedVcpu, 8);
    assert.equal(res.allocatedRamGb, 16);
    assert.equal(res.allocatedVramGb, 12);
    assert.equal(res.hostTotalVcpu, 32);
    assert.equal(res.hostTotalRamGb, 128);
  });

  it('automatically scales up vCPU, RAM, and VRAM via KVM hotplug when CPU exceeds scaleUp threshold', () => {
    const base = createInitialVmState('2026-12-07T00:00:00.000Z');
    const highLoadState = {
      ...base,
      metrics: {
        ...base.metrics,
        cpuPercent: 84.5,
      },
    };

    const evaluated = evaluateDynamicAllocation(highLoadState, '2026-12-07T00:00:10.000Z', true);
    assert.equal(evaluated.scaled, true);
    assert.equal(evaluated.state.resources.lastAction, 'SCALE_UP');
    assert.equal(evaluated.state.resources.allocatedVcpu, 10);
    assert.equal(evaluated.state.resources.allocatedRamGb, 20);
    assert.equal(evaluated.state.resources.allocatedVramGb, 16);
    assert.equal(evaluated.state.metrics.memTotalGb, 20);
    assert.equal(evaluated.state.resources.recentAdjustments.length, 1);
  });

  it('automatically scales down resources via virtio-balloon when CPU and RAM are low', () => {
    const base = createInitialVmState('2026-12-07T00:00:00.000Z');
    const lowLoadState = {
      ...base,
      metrics: {
        ...base.metrics,
        cpuPercent: 12.0,
        memUsedGb: 3.2,
        memTotalGb: 16,
      },
    };

    const evaluated = evaluateDynamicAllocation(lowLoadState, '2026-12-07T00:00:20.000Z', true);
    assert.equal(evaluated.scaled, true);
    assert.equal(evaluated.state.resources.lastAction, 'SCALE_DOWN');
    assert.equal(evaluated.state.resources.allocatedVcpu, 6);
    assert.equal(evaluated.state.resources.allocatedRamGb, 12);
    assert.equal(evaluated.state.metrics.memTotalGb, 12);
  });

  it('does not auto-scale when mode is manual', () => {
    const base = createInitialVmState('2026-12-07T00:00:00.000Z');
    const manual = applyResourcePatch(base, { mode: 'manual' });
    assert.equal(manual.ok, true);
    if (!manual.ok) return;

    const highLoad = {
      ...manual.state,
      metrics: { ...manual.state.metrics, cpuPercent: 92 },
    };
    const evaluated = evaluateDynamicAllocation(highLoad, '2026-12-07T00:00:30.000Z', true);
    assert.equal(evaluated.scaled, false);
    assert.equal(evaluated.state.resources.allocatedVcpu, 8);
  });

  it('validates bounds and applies presets and manual overrides cleanly', () => {
    const base = createInitialVmState();
    const badBounds = applyResourcePatch(base, { minVcpu: 20, maxVcpu: 8 });
    assert.equal(badBounds.ok, false);

    const badThresholds = applyResourcePatch(base, {
      scaleDownCpuThreshold: 60,
      scaleUpCpuThreshold: 55,
    });
    assert.equal(badThresholds.ok, false);

    const burst = applyResourcePatch(base, { profile: 'burst' });
    assert.equal(burst.ok, true);
    if (burst.ok) {
      assert.equal(burst.state.resources.profile, 'burst');
      assert.equal(burst.state.resources.allocatedVcpu, 12);
      assert.equal(burst.state.resources.allocatedRamGb, 32);
      assert.equal(burst.state.metrics.memTotalGb, 32);
    }
  });

  it('allocates dedicated GPU 48 GiB VRAM and dynamic max_uncensored pool headroom cleanly', async () => {
    const { applyMaxGpuDynamicAllocation } = await import('./resourceAllocator.ts');
    const base = createInitialVmState('2026-12-07T00:00:00.000Z');
    const maxGpu = applyMaxGpuDynamicAllocation(base, '2026-12-07T00:05:00.000Z');
    assert.equal(maxGpu.state.resources.gpuAssigned, true);
    assert.equal(maxGpu.state.resources.dynamicGpuScaling, true);
    assert.equal(maxGpu.state.resources.mode, 'dynamic');
    assert.equal(maxGpu.state.resources.profile, 'max_uncensored');
    assert.equal(maxGpu.state.resources.allocatedVramGb, 48);
    assert.equal(maxGpu.state.resources.allocatedVcpu, 28);
    assert.equal(maxGpu.state.resources.allocatedRamGb, 96);
    assert.equal(maxGpu.state.resources.minVcpu, 16);
    assert.equal(maxGpu.state.resources.maxVcpu, 32);
    assert.equal(maxGpu.state.resources.minVramGb, 48);

    const idleEvaluated = evaluateDynamicAllocation(
      {
        ...maxGpu.state,
        metrics: { ...maxGpu.state.metrics, cpuPercent: 5, memUsedGb: 10 },
      },
      '2026-12-07T00:05:10.000Z',
      true
    );
    assert.equal(idleEvaluated.scaled, true);
    assert.equal(idleEvaluated.state.resources.allocatedVcpu, 26);
    assert.equal(idleEvaluated.state.resources.allocatedVramGb, 48);
  });
});
