import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyLocalVllmServerPatch,
  BEST_GPU_CPU_UNCENSORED_MODEL,
  buildOpenAiModelsList,
  createInitialLocalVllmServerState,
  executeOpenAiChatCompletion,
  MAX_VLLM_SERVER_REQUIREMENTS,
  recalculateGpuCpuLayerSplit,
} from './localVllmServer.ts';
import { applyMaxGpuDynamicAllocation } from './resourceAllocator.ts';
import { createInitialVmState } from './vmEngine.ts';
import { OPTIMAL_PRIMARY_VLLM_MODEL, VLLM_MODEL_CATALOG } from './vllmHybrid.ts';

describe('Hybrid GPU + CPU Uncensored Omega 97 Server (Default Max Requirements)', () => {
  it('initializes with A97-Omega-Relational-Resonance-V8 (Omega 97) as sole default at max requirements', () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    assert.equal(OPTIMAL_PRIMARY_VLLM_MODEL, 'A97-Omega-Relational-Resonance-V8');
    assert.equal(OPTIMAL_PRIMARY_VLLM_MODEL, BEST_GPU_CPU_UNCENSORED_MODEL);
    assert.equal(VLLM_MODEL_CATALOG[0]?.id, BEST_GPU_CPU_UNCENSORED_MODEL);

    const srv = state.localVllmServer ?? createInitialLocalVllmServerState(state.resources);
    assert.equal(srv.status, 'RUNNING');
    assert.equal(srv.defaultModel, BEST_GPU_CPU_UNCENSORED_MODEL);
    assert.equal(srv.computeMode, 'gpu-cpu-hybrid');
    assert.equal(srv.uncensored, true);
    assert.equal(srv.uncensoredPolicy, 'UNCENSORED_ABLITERATED_DIRECT');
    assert.equal(srv.maxRequirementsEnabled, true);
    assert.equal(srv.maxModelLen, MAX_VLLM_SERVER_REQUIREMENTS.maxModelLen);
    assert.equal(srv.gpuMemoryUtilization, 0.98);
    assert.equal(srv.kvCacheDtype, 'fp8_e4m3');
    assert.ok(srv.gpuLayersOffloaded > 0);
    assert.ok(srv.cpuLayersOffloaded > 0);
    assert.equal(srv.gpuLayersOffloaded + srv.cpuLayersOffloaded, srv.totalModelLayers);
    assert.equal(srv.weightMode, 'ARITHMETIC_MEAN_WEIGHTS_V1');
    assert.equal(srv.arithmeticMeanWeightsEnabled, true);
    assert.equal(srv.uniformLayerWeight, 0.0125);
  });

  it('recalculates GPU + CPU layer offload dynamically across compute modes and VRAM/RAM changes', () => {
    const base = applyMaxGpuDynamicAllocation(createInitialVmState('2026-12-07T00:00:00.000Z')).state;
    const hybridSrv = recalculateGpuCpuLayerSplit(base.localVllmServer!, base.resources);
    assert.ok(hybridSrv.gpuLayersOffloaded >= 56);
    assert.ok(hybridSrv.cpuLayersOffloaded >= 8);
    assert.ok(hybridSrv.cpuOffloadGb >= 64);

    const cpuOnly = recalculateGpuCpuLayerSplit(
      { ...hybridSrv, computeMode: 'cpu-only' },
      base.resources
    );
    assert.equal(cpuOnly.gpuLayersOffloaded, 0);
    assert.equal(cpuOnly.cpuLayersOffloaded, cpuOnly.totalModelLayers);

    const gpuOnly = recalculateGpuCpuLayerSplit(
      { ...hybridSrv, computeMode: 'gpu-only' },
      base.resources
    );
    assert.equal(gpuOnly.gpuLayersOffloaded, gpuOnly.totalModelLayers);
    assert.equal(gpuOnly.cpuLayersOffloaded, 0);
  });

  it('exposes OpenAI /v1/models and executes /v1/chat/completions cleanly, returning 503 when stopped', async () => {
    const base = applyMaxGpuDynamicAllocation(createInitialVmState('2026-12-07T00:00:00.000Z')).state;
    const models = buildOpenAiModelsList(
      base,
      VLLM_MODEL_CATALOG.map((m) => m.id)
    );
    assert.equal(models.object, 'list');
    assert.equal(models.default_model, BEST_GPU_CPU_UNCENSORED_MODEL);
    assert.equal(models.data.length, 1);
    assert.equal(models.data[0]?.id, 'A97-Omega-Relational-Resonance-V8');
    assert.equal(models.data[0]?.is_default, true);
    assert.equal(models.data[0]?.uncensored, true);

    const blockedPatch = applyLocalVllmServerPatch(base, { defaultModel: 'ollama' });
    assert.equal(blockedPatch.ok, false);

    const blockedCompletion = await executeOpenAiChatCompletion(base, {
      model: 'gemini-4-hydrogen',
      messages: [{ role: 'user', content: 'Test blokady' }],
    });
    assert.equal(blockedCompletion.ok, false);
    if (!blockedCompletion.ok) {
      assert.equal(blockedCompletion.statusCode, 403);
    }

    const res = await executeOpenAiChatCompletion(
      base,
      {
        messages: [{ role: 'user', content: 'Podaj stan GPU VRAM i alokacji CPU+RAM serwera vLLM.' }],
      },
      { nowIso: '2026-12-07T00:01:00.000Z' }
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.response.model, BEST_GPU_CPU_UNCENSORED_MODEL);
    assert.equal(res.response.vllm_runtime.uncensored, true);
    assert.equal(res.response.vllm_runtime.gpu_assigned, true);
    assert.equal(res.response.vllm_runtime.gpu_vram_gb, 48);
    assert.equal(res.response.vllm_runtime.spherical_step0_neural_engine?.algorithm_id, 'SPHERICAL_STEP0_ABARKUS_V1');
    assert.equal(res.response.vllm_runtime.spherical_step0_neural_engine?.execution_complexity, 'O(0)');
    assert.equal(res.response.vllm_runtime.spherical_step0_neural_engine?.point_a_locked, true);
    assert.equal(res.response.vllm_runtime.spherical_step0_neural_engine?.spherical_facets_visible, 6);
    assert.equal(res.response.vllm_runtime.spherical_step0_neural_engine?.weight_mode, 'ARITHMETIC_MEAN_WEIGHTS_V1');
    assert.ok(Math.abs((res.response.vllm_runtime.spherical_step0_neural_engine?.uniform_facet_weight ?? 0) - 1 / 6) < 1e-4);
    assert.equal(res.response.vllm_runtime.spherical_step0_neural_engine?.uniform_layer_weight, 0.0125);
    assert.ok(res.response.choices[0]?.message.content.includes(BEST_GPU_CPU_UNCENSORED_MODEL));
    assert.equal(res.state.localVllmServer?.requestsServed, 1);
    assert.ok((res.state.localVllmServer?.tokensGenerated ?? 0) > 0);

    const stopped = applyLocalVllmServerPatch(res.state, { status: 'STOPPED' });
    assert.equal(stopped.ok, true);
    if (!stopped.ok) return;
    const errRes = await executeOpenAiChatCompletion(stopped.state, {
      messages: [{ role: 'user', content: 'Cześć' }],
    });
    assert.equal(errRes.ok, false);
    if (!errRes.ok) {
      assert.equal(errRes.statusCode, 503);
    }
  });
});
