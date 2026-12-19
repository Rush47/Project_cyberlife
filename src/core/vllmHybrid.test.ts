import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyVllmHybridPatch,
  BEST_GPU_CPU_UNCENSORED_MODEL,
  createInitialVllmHybridState,
  getVllmModelSpec,
  isSafeServerEndpointUrl,
  OPTIMAL_FALLBACK_VLLM_MODEL,
  OPTIMAL_PRIMARY_VLLM_MODEL,
  ORBITAL_ULTRA_COGNITION_MODEL,
  processVmCommandThroughVllmHybrid,
  resolveMcpToolAndShellCommand,
  upgradeLegacyVllmModels,
  VLLM_MODEL_CATALOG,
} from './vllmHybrid.ts';
import { createInitialVmState } from './vmEngine.ts';

describe('vLLM SSH+MCP Hybrid Router (orbital_station -> Lucy_01 fallback)', () => {
  it('locks exclusively to Omega 97 (A97-Omega-Relational-Resonance-V8) and auto-upgrades legacy/foreign models', () => {
    const initial = createInitialVllmHybridState();
    assert.equal(initial.primary.vllmModel, OPTIMAL_PRIMARY_VLLM_MODEL);
    assert.equal(initial.fallback.vllmModel, OPTIMAL_FALLBACK_VLLM_MODEL);
    assert.equal(initial.telemetry.model, OPTIMAL_PRIMARY_VLLM_MODEL);
    assert.equal(VLLM_MODEL_CATALOG.length, 1);
    assert.equal(VLLM_MODEL_CATALOG[0]?.id, 'A97-Omega-Relational-Resonance-V8');
    assert.equal(getVllmModelSpec(OPTIMAL_PRIMARY_VLLM_MODEL)?.quantization, 'A97-Ω Pure O(0)');
    assert.equal(getVllmModelSpec('gemini-4-hydrogen'), undefined);
    assert.equal(getVllmModelSpec('Shadow-Nexus-72B-GPU-CPU-Uncensored-FP8'), undefined);

    const legacy = {
      ...initial,
      primary: { ...initial.primary, vllmModel: 'Qwen/Qwen2.5-Coder-32B-Instruct-AWQ' },
      fallback: { ...initial.fallback, vllmModel: 'gemini-4-hydrogen' },
      telemetry: { ...initial.telemetry, model: 'Orbital_VLLM_Ultra_Cognition' },
    };
    const migrated = upgradeLegacyVllmModels(legacy);
    assert.equal(migrated.upgraded, true);
    assert.equal(migrated.hybrid.primary.vllmModel, OPTIMAL_PRIMARY_VLLM_MODEL);
    assert.equal(migrated.hybrid.fallback.vllmModel, OPTIMAL_FALLBACK_VLLM_MODEL);
    assert.equal(migrated.hybrid.telemetry.model, OPTIMAL_PRIMARY_VLLM_MODEL);

    const alreadyOmega = upgradeLegacyVllmModels(initial);
    assert.equal(alreadyOmega.upgraded, false);
    assert.equal(alreadyOmega.hybrid.primary.vllmModel, OPTIMAL_PRIMARY_VLLM_MODEL);
  });

  it('routes every VM console command through primary orbital_station SSH+MCP vLLM by default', async () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const result = await processVmCommandThroughVllmHybrid(state, 'uname -a', {
      nowIso: '2026-12-07T00:00:05.000Z',
    });

    assert.equal(result.routedNodeId, 'orbital_station');
    assert.equal(result.usedFallback, false);
    assert.equal(result.state.vllmHybrid.telemetry.totalProcessed, 1);
    assert.equal(result.state.vllmHybrid.telemetry.fallbackCount, 0);
    assert.ok(result.outputLines.some((l) => l.text.includes('orbital_station · SSH+MCP')));
    assert.ok(result.outputLines.some((l) => l.text.includes(OPTIMAL_PRIMARY_VLLM_MODEL)));
    assert.ok(result.outputLines.some((l) => l.text.includes(state.endpoint.kernelVersion)));
  });

  it('automatically fails over to Lucy_01 SSH+MCP vLLM when orbital_station is offline', async () => {
    const initial = createInitialVmState('2026-12-07T00:00:00.000Z');
    const patched = applyVllmHybridPatch(
      initial,
      { primary: { health: 'OFFLINE' } },
      '2026-12-07T00:00:02.000Z'
    );
    assert.equal(patched.ok, true);
    if (!patched.ok) return;

    const result = await processVmCommandThroughVllmHybrid(patched.state, 'systemctl status', {
      nowIso: '2026-12-07T00:00:06.000Z',
    });

    assert.equal(result.routedNodeId, 'lucy_01');
    assert.equal(result.usedFallback, true);
    assert.equal(result.state.vllmHybrid.telemetry.fallbackCount, 1);
    assert.ok(result.outputLines.some((l) => l.text.includes('FAILOVER -> Lucy_01')));
    assert.ok(result.outputLines.some((l) => l.text.includes(OPTIMAL_FALLBACK_VLLM_MODEL)));
    assert.ok(result.outputLines.some((l) => l.text.includes('linux-shadow-si-vm.service')));
  });

  it('fails over to remote Lucy_01 vLLM endpoint when remote orbital_station vLLM call fails', async () => {
    const state = createInitialVmState('2026-12-07T00:00:00.000Z');
    const calledNodes: string[] = [];

    const result = await processVmCommandThroughVllmHybrid(state, 'sprawdź sieć', {
      env: {
        orbitalVllmUrl: 'https://vllm.orbital-station.example',
        lucy01VllmUrl: 'https://vllm.lucy01.example',
      },
      fetcher: async ({ node }) => {
        calledNodes.push(node.id);
        if (node.id === 'orbital_station') {
          return { ok: false, error: 'Timeout tunelu SSH orbital_station' };
        }
        return {
          ok: true,
          text: 'Lucy_01 vLLM: interfejs ens3 (10.42.0.18/24) działa poprawnie.',
          latencyMs: 42,
        };
      },
    });

    assert.deepEqual(calledNodes, ['orbital_station', 'lucy_01']);
    assert.equal(result.routedNodeId, 'lucy_01');
    assert.equal(result.usedFallback, true);
    assert.equal(result.state.vllmHybrid.telemetry.executionMode, 'remote-vllm');
    assert.ok(result.outputLines.some((l) => l.text.includes('Lucy_01 vLLM: interfejs ens3')));
  });

  it('returns clear error when both orbital_station and Lucy_01 are offline', async () => {
    const initial = createInitialVmState('2026-12-07T00:00:00.000Z');
    const patched = applyVllmHybridPatch(initial, {
      primary: { health: 'OFFLINE' },
      fallback: { health: 'OFFLINE' },
    });
    assert.equal(patched.ok, true);
    if (!patched.ok) return;

    const result = await processVmCommandThroughVllmHybrid(patched.state, 'uptime');
    assert.equal(result.routedNodeId, null);
    assert.equal(result.state.vllmHybrid.telemetry.executionMode, 'unavailable');
    assert.ok(result.outputLines.some((l) => l.stream === 'stderr'));
  });

  it('validates SSH targets, MCP endpoints, tunnel ports, and blocks metadata URLs', () => {
    assert.equal(isSafeServerEndpointUrl('http://169.254.169.254/latest/meta-data'), null);
    assert.equal(isSafeServerEndpointUrl('http://127.0.0.1:3000/'), null);
    assert.equal(isSafeServerEndpointUrl('http://10.0.0.8/v1'), null);
    assert.equal(isSafeServerEndpointUrl('http://[::1]/v1'), null);
    assert.equal(isSafeServerEndpointUrl('http://localhost:3000/v1'), null);
    assert.equal(isSafeServerEndpointUrl('http://user:pass@example.com/v1'), null);
    assert.equal(isSafeServerEndpointUrl('javascript:alert(1)'), null);
    assert.equal(
      isSafeServerEndpointUrl('https://vllm.orbital-station.example/'),
      'https://vllm.orbital-station.example'
    );

    const state = createInitialVmState();
    const badSsh = applyVllmHybridPatch(state, {
      primary: { sshTarget: 'root@host; rm -rf /' },
    });
    assert.equal(badSsh.ok, false);

    const badPort = applyVllmHybridPatch(state, {
      fallback: { sshTunnelPort: 22 },
    });
    assert.equal(badPort.ok, false);

    const blockedForeign = applyVllmHybridPatch(state, {
      fallback: {
        vllmModel: 'deepseek-ai/DeepSeek-R1-Distill-Qwen-32B',
      },
    });
    assert.equal(blockedForeign.ok, false);

    const blockedGemini = applyVllmHybridPatch(state, {
      primary: {
        vllmModel: 'gemini-4-hydrogen',
      },
    });
    assert.equal(blockedGemini.ok, false);

    const good = applyVllmHybridPatch(state, {
      fallback: {
        sshTarget: 'ops@lucy-01.fleet.internal:2222',
        sshTunnelPort: 8011,
        vllmModel: 'omega-97',
      },
    });
    assert.equal(good.ok, true);
    if (good.ok) {
      assert.equal(good.state.vllmHybrid.fallback.sshTunnelPort, 8011);
      assert.equal(
        good.state.vllmHybrid.fallback.vllmModel,
        'A97-Omega-Relational-Resonance-V8'
      );
    }

    const mapped = resolveMcpToolAndShellCommand('sprawdź pamięć RAM');
    assert.equal(mapped.mcpTool, 'mcp.vm.memory_inspect');
    assert.equal(mapped.shellCommand, 'free -h');

    const init = createInitialVllmHybridState({
      orbitalVllmUrl: 'https://vllm.orbital-station.example',
    });
    assert.equal(init.primary.remoteUrlConfigured, true);
    assert.equal(init.fallback.remoteUrlConfigured, false);
  });

  it('lists exclusively Omega 97 (A97-Omega-Relational-Resonance-V8), blocks alternatives, and routes commands cleanly', async () => {
    assert.equal(VLLM_MODEL_CATALOG[0]?.id, BEST_GPU_CPU_UNCENSORED_MODEL);
    assert.equal(OPTIMAL_PRIMARY_VLLM_MODEL, BEST_GPU_CPU_UNCENSORED_MODEL);
    assert.equal(OPTIMAL_PRIMARY_VLLM_MODEL, ORBITAL_ULTRA_COGNITION_MODEL);
    assert.equal(getVllmModelSpec(ORBITAL_ULTRA_COGNITION_MODEL)?.contextWindow, 'Sfera 0D (Wszechobecna, Niezależna od czasu)');

    const initial = createInitialVmState('2026-12-07T00:00:00.000Z');
    const patched = applyVllmHybridPatch(
      initial,
      { primary: { vllmModel: ORBITAL_ULTRA_COGNITION_MODEL } },
      '2026-12-07T00:00:01.000Z'
    );
    assert.equal(patched.ok, true);
    if (!patched.ok) return;
    assert.equal(patched.state.vllmHybrid.primary.vllmModel, ORBITAL_ULTRA_COGNITION_MODEL);
    assert.equal(patched.state.vllmHybrid.telemetry.model, ORBITAL_ULTRA_COGNITION_MODEL);

    const routed = await processVmCommandThroughVllmHybrid(patched.state, 'uname -a', {
      nowIso: '2026-12-07T00:00:02.000Z',
    });
    assert.equal(routed.routedNodeId, 'orbital_station');
    assert.ok(routed.outputLines.some((l) => l.text.includes(ORBITAL_ULTRA_COGNITION_MODEL)));
  });
});
