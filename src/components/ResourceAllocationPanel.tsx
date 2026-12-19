import React, { useEffect, useState } from 'react';
import { Activity, Cpu, Flame, RefreshCw, Save, Sliders } from 'lucide-react';
import { RESOURCE_PRESETS } from '../core/resourceAllocator';
import type {
  ResourceAllocationMode,
  ResourceProfilePreset,
  VmResourcePatch,
  VmTransmissionState,
} from '../types/transmission';
import { SmartParkingAndEightBitPanel } from './SmartParkingAndEightBitPanel';

interface ResourceAllocationPanelProps {
  state: VmTransmissionState;
  onUpdateResources: (patch: VmResourcePatch) => Promise<{ ok: boolean; error?: string }>;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatDelta(val: number, unit: string): string {
  if (val === 0) return `0 ${unit}`;
  return `${val > 0 ? '+' : ''}${val} ${unit}`;
}

export const ResourceAllocationPanel: React.FC<ResourceAllocationPanelProps> = ({
  state,
  onUpdateResources,
}) => {
  const r = state.resources;

  const [mode, setMode] = useState<ResourceAllocationMode>(r.mode);
  const [allocatedVcpu, setAllocatedVcpu] = useState(r.allocatedVcpu);
  const [allocatedRamGb, setAllocatedRamGb] = useState(r.allocatedRamGb);
  const [allocatedVramGb, setAllocatedVramGb] = useState(r.allocatedVramGb);
  const [allocatedStorageGb, setAllocatedStorageGb] = useState(r.allocatedStorageGb);
  const [minVcpu, setMinVcpu] = useState(r.minVcpu);
  const [maxVcpu, setMaxVcpu] = useState(r.maxVcpu);
  const [minRamGb, setMinRamGb] = useState(r.minRamGb);
  const [maxRamGb, setMaxRamGb] = useState(r.maxRamGb);
  const [scaleUpCpu, setScaleUpCpu] = useState(r.scaleUpCpuThreshold);
  const [scaleDownCpu, setScaleDownCpu] = useState(r.scaleDownCpuThreshold);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setMode(r.mode);
    setAllocatedVcpu(r.allocatedVcpu);
    setAllocatedRamGb(r.allocatedRamGb);
    setAllocatedVramGb(r.allocatedVramGb);
    setAllocatedStorageGb(r.allocatedStorageGb);
    setMinVcpu(r.minVcpu);
    setMaxVcpu(r.maxVcpu);
    setMinRamGb(r.minRamGb);
    setMaxRamGb(r.maxRamGb);
    setScaleUpCpu(r.scaleUpCpuThreshold);
    setScaleDownCpu(r.scaleDownCpuThreshold);
  }, [r]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await onUpdateResources({
      mode,
      allocatedVcpu,
      allocatedRamGb,
      allocatedVramGb,
      allocatedStorageGb,
      minVcpu,
      maxVcpu,
      minRamGb,
      maxRamGb,
      scaleUpCpuThreshold: scaleUpCpu,
      scaleDownCpuThreshold: scaleDownCpu,
    });
    setSaving(false);
    setFeedback(
      res.ok
        ? { kind: 'ok', text: 'Zastosowano dynamiczne limity zasobów dla Linux_Shadow_SI_VM.' }
        : { kind: 'err', text: res.error || 'Błąd aktualizacji zasobów.' }
    );
  };

  const handlePreset = async (presetId: ResourceProfilePreset) => {
    setFeedback(null);
    await onUpdateResources({ mode: 'dynamic', profile: presetId, rebalanceNow: true });
  };

  const handleAssignMaxGpuDynamic = async () => {
    setSaving(true);
    setFeedback(null);
    const res = await onUpdateResources({
      mode: 'dynamic',
      profile: 'max_uncensored',
      allocatedVcpu: Math.min(28, r.hostTotalVcpu),
      allocatedRamGb: Math.min(96, r.hostTotalRamGb),
      allocatedVramGb: r.hostTotalVramGb,
      minVcpu: Math.min(16, r.hostTotalVcpu),
      maxVcpu: r.hostTotalVcpu,
      minRamGb: Math.min(48, r.hostTotalRamGb),
      maxRamGb: r.hostTotalRamGb,
      gpuAssigned: true,
      dynamicGpuScaling: true,
      rebalanceNow: true,
    });
    setSaving(false);
    setFeedback(
      res.ok
        ? {
            kind: 'ok',
            text: `Przydzielono dedykowane GPU (${r.hostTotalVramGb} GiB VRAM) oraz dynamiczną alokację KVM (max_uncensored).`,
          }
        : { kind: 'err', text: res.error || 'Błąd przydziału GPU.' }
    );
  };

  const handleToggleStress = async () => {
    const nextBoost = r.simulatedLoadBoost > 0 ? 0 : 55;
    await onUpdateResources({
      simulatedLoadBoost: nextBoost,
      rebalanceNow: true,
    });
  };

  const vllmSrv = state.localVllmServer;
  const poolItems = [
    {
      label: 'vCPU (KVM hotplug)',
      used: r.allocatedVcpu,
      total: r.hostTotalVcpu,
      unit: 'vCPU',
      sub: `zakres ${r.minVcpu}–${r.maxVcpu} · CPU VM ${state.metrics.cpuPercent.toFixed(1)}%`,
      color: 'bg-cyan-400',
    },
    {
      label: 'Pamięć RAM (virtio-balloon)',
      used: r.allocatedRamGb,
      total: r.hostTotalRamGb,
      unit: 'GiB',
      sub: `zajęte ${state.metrics.memUsedGb.toFixed(1)} GiB · zakres ${r.minRamGb}–${r.maxRamGb} GiB`,
      color: 'bg-emerald-400',
    },
    {
      label: 'GPU VRAM (VFIO / vLLM)',
      used: r.allocatedVramGb,
      total: r.hostTotalVramGb,
      unit: 'GiB',
      sub: `${r.gpuAssigned !== false ? 'GPU PRZYDZIELONE' : 'WYŁĄCZONE'} · zakres ${r.minVramGb}–${r.maxVramGb} GiB`,
      color: 'bg-sky-400',
    },
    {
      label: 'Magazyn NVMe',
      used: r.allocatedStorageGb,
      total: r.hostTotalStorageGb,
      unit: 'GiB',
      sub: `zajęte ${state.metrics.diskUsedGb.toFixed(1)} GiB`,
      color: 'bg-indigo-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Host Pool Summary Strip */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0b1019] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100 tracking-tight">
              Pula zasobów węzła {r.hostStation} → {state.endpoint.vmName}
            </h2>
            <p className="text-xs font-mono text-slate-400 mt-0.5">
              {r.mode === 'dynamic'
                ? `● Alokacja dynamiczna aktywna (profil: ${RESOURCE_PRESETS[r.profile]?.label ?? r.profile})`
                : '○ Tryb ręczny (stałe przydziały)'}{' '}
              · {r.lastReason}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="assign-max-gpu-dynamic-btn"
              onClick={() => void handleAssignMaxGpuDynamic()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Cpu className="w-3.5 h-3.5" />
              Przydziel max GPU + Dynamiczna alokacja
            </button>

            <button
              type="button"
              onClick={handleToggleStress}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                r.simulatedLoadBoost > 0
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                  : 'border-slate-800 bg-[#0d1422] text-slate-200 hover:border-amber-500/50 hover:text-amber-300'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              {r.simulatedLoadBoost > 0
                ? `Wyłącz test obciążenia (+${r.simulatedLoadBoost}%)`
                : 'Symuluj skok obciążenia (+55%)'}
            </button>

            <button
              type="button"
              onClick={() => onUpdateResources({ rebalanceNow: true })}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border border-slate-800 bg-[#0d1422] text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Przelicz teraz
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {poolItems.map((item) => {
            const pct = Math.min(100, Math.round((item.used / item.total) * 100));
            return (
              <div
                key={item.label}
                className="rounded-lg border border-slate-800/90 bg-[#06090f] p-4 space-y-2"
              >
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                  {item.label}
                </div>
                <div className="flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-xl font-semibold text-slate-100">
                    {item.used}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      / {item.total} {item.unit}
                    </span>
                  </span>
                  <span className="text-xs text-slate-400">{pct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="text-[11px] font-mono text-slate-400">{item.sub}</div>
              </div>
            );
          })}
        </div>

        {/* Dedicated GPU Passthrough & Hybrid vLLM Offload Strip */}
        <div
          data-testid="gpu-passthrough-card"
          className="rounded-lg border border-slate-800/90 bg-[#06090f] p-4 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono"
        >
          <div className="space-y-1">
            <div className="text-[11px] uppercase text-slate-400">Akcelerator GPU (Passthrough)</div>
            <div className="text-slate-100 font-semibold">
              {r.gpuDeviceName ?? '2× NVIDIA H100-NVL / L40S VFIO Passthrough'}
            </div>
            <div className="text-[11px] text-sky-300">
              {r.gpuAssigned !== false ? '● VFIO Aktywny' : '○ Wyłączony'} ·{' '}
              {r.gpuTensorCores ?? 528} Tensor Cores ({r.gpuComputeUnits ?? 132} CU)
            </div>
          </div>
          <div className="space-y-1 tabular-nums">
            <div className="text-[11px] uppercase text-slate-400">Utylizacja & Pobór GPU</div>
            <div className="text-slate-100 font-semibold">
              {r.gpuUtilizationPercent ?? 48}% utylizacji · {r.gpuPowerWatt ?? 340}/
              {r.gpuPowerLimitWatt ?? 700} W
            </div>
            <div className="text-[11px] text-slate-400">
              Skalowanie GPU: {r.dynamicGpuScaling !== false ? 'Dynamiczne' : 'Stałe'}
            </div>
          </div>
          <div className="space-y-1 tabular-nums">
            <div className="text-[11px] uppercase text-slate-400">Podział warstw vLLM GPU+CPU</div>
            <div className="text-cyan-300 font-semibold">
              {vllmSrv?.gpuLayersOffloaded ?? 64} GPU / {vllmSrv?.cpuLayersOffloaded ?? 16} CPU (z{' '}
              {vllmSrv?.totalModelLayers ?? 80})
            </div>
            <div className="text-[11px] text-slate-400">
              Offload CPU: {vllmSrv?.cpuOffloadGb ?? 72} GiB RAM ·{' '}
              {r.cpuOffloadThreads ?? vllmSrv?.cpuThreads ?? r.allocatedVcpu} wątków
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[11px] uppercase text-slate-400">Domyślny Model vLLM</div>
            <div className="text-emerald-300 font-semibold truncate">
              {vllmSrv?.defaultModel ?? state.vllmHybrid.primary.vllmModel}
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              {vllmSrv?.computeMode ?? 'gpu-cpu-hybrid'} · {vllmSrv?.tokensPerSecGpuCpu ?? 88.4} tok/s
            </div>
          </div>
        </div>
      </div>

      {/* Smart Earth Parking RAM & CPU Allocation + 8-bit System Architecture + Full-Dimensional Geometry 97 */}
      <SmartParkingAndEightBitPanel
        smartParkingState={r.smartParking}
        eightBitState={r.eightBitArch}
        geometry97State={r.fullDimensionalGeometry97}
        onUpdateResources={onUpdateResources}
        stationName={state.endpoint.stationName}
        vmName={state.endpoint.vmName}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Dynamic Policy & Sliders */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-xl border border-slate-800/80 bg-[#0b1019] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <h3 className="font-display text-base font-semibold text-slate-100">
                Polityka dynamicznej alokacji
              </h3>
            </div>

            <div className="inline-flex rounded-lg border border-slate-800 bg-[#06090f] p-0.5">
              <button
                type="button"
                onClick={() => setMode('dynamic')}
                className={`px-3 py-1 rounded-md text-xs font-mono cursor-pointer transition-colors ${
                  mode === 'dynamic'
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Dynamiczna (KVM)
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={`px-3 py-1 rounded-md text-xs font-mono cursor-pointer transition-colors ${
                  mode === 'manual'
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                Ręczna
              </button>
            </div>
          </div>

          {/* Preset Profiles */}
          <div className="space-y-2">
            <span className="block text-xs font-mono text-slate-400 uppercase">
              Profile autoskalera {state.endpoint.vmName} ({state.endpoint.stationName})
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {Object.values(RESOURCE_PRESETS).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePreset(preset.id)}
                  className={`rounded-lg p-2.5 text-left border transition-colors cursor-pointer ${
                    r.profile === preset.id
                      ? 'border-cyan-500/60 bg-cyan-500/10 text-slate-100'
                      : 'border-slate-800 bg-[#06090f] text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold">{preset.label}</div>
                  <div className="mt-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
                    {preset.minVcpu}–{preset.maxVcpu} vCPU · {preset.maxVramGb}G VRAM
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Direct Allocation Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="alloc-vcpu" className="text-slate-300">
                  Bieżący przydział vCPU
                </label>
                <span className="text-cyan-400 tabular-nums">{allocatedVcpu} vCPU</span>
              </div>
              <input
                id="alloc-vcpu"
                type="range"
                min={2}
                max={r.hostTotalVcpu}
                step={2}
                value={allocatedVcpu}
                onChange={(e) => setAllocatedVcpu(Number(e.target.value))}
                className="w-full accent-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="alloc-ram" className="text-slate-300">
                  Bieżący przydział RAM
                </label>
                <span className="text-emerald-400 tabular-nums">{allocatedRamGb} GiB</span>
              </div>
              <input
                id="alloc-ram"
                type="range"
                min={4}
                max={r.hostTotalRamGb}
                step={4}
                value={allocatedRamGb}
                onChange={(e) => setAllocatedRamGb(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="alloc-vram" className="text-slate-300">
                  GPU VRAM passthrough
                </label>
                <span className="text-sky-400 tabular-nums">{allocatedVramGb} GiB</span>
              </div>
              <input
                id="alloc-vram"
                type="range"
                min={4}
                max={r.hostTotalVramGb}
                step={4}
                value={allocatedVramGb}
                onChange={(e) => setAllocatedVramGb(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <label htmlFor="alloc-storage" className="text-slate-300">
                  Dysk NVMe
                </label>
                <span className="text-indigo-400 tabular-nums">{allocatedStorageGb} GiB</span>
              </div>
              <input
                id="alloc-storage"
                type="range"
                min={80}
                max={1024}
                step={20}
                value={allocatedStorageGb}
                onChange={(e) => setAllocatedStorageGb(Number(e.target.value))}
                className="w-full accent-indigo-500"
              />
            </div>
          </div>

          {/* Dynamic Bounds & Thresholds */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-slate-800 pt-4">
            <div className="space-y-1">
              <label className="block text-[11px] font-mono text-slate-400 uppercase">
                Min / Max vCPU
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={r.hostTotalVcpu}
                  value={minVcpu}
                  onChange={(e) => setMinVcpu(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-[#07090e] border border-slate-700 text-slate-100 tabular-nums"
                />
                <input
                  type="number"
                  min={1}
                  max={r.hostTotalVcpu}
                  value={maxVcpu}
                  onChange={(e) => setMaxVcpu(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-[#07090e] border border-slate-700 text-slate-100 tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-mono text-slate-400 uppercase">
                Min / Max RAM (GiB)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={2}
                  max={r.hostTotalRamGb}
                  value={minRamGb}
                  onChange={(e) => setMinRamGb(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-[#07090e] border border-slate-700 text-slate-100 tabular-nums"
                />
                <input
                  type="number"
                  min={2}
                  max={r.hostTotalRamGb}
                  value={maxRamGb}
                  onChange={(e) => setMaxRamGb(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-[#07090e] border border-slate-700 text-slate-100 tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label className="block text-[11px] font-mono text-slate-400 uppercase">
                Próg CPU dół / góra %
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={5}
                  max={70}
                  value={scaleDownCpu}
                  onChange={(e) => setScaleDownCpu(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-[#07090e] border border-slate-700 text-slate-100 tabular-nums"
                />
                <input
                  type="number"
                  min={30}
                  max={95}
                  value={scaleUpCpu}
                  onChange={(e) => setScaleUpCpu(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-[#07090e] border border-slate-700 text-slate-100 tabular-nums"
                />
              </div>
            </div>
          </div>

          {feedback && (
            <div
              className={`rounded-lg px-3.5 py-2 text-xs font-mono border ${
                feedback.kind === 'ok'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Zapisz politykę zasobów
          </button>
        </form>

        {/* Right: Dynamic Scaling History */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800/80 bg-[#0b1019] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <h3 className="font-display text-base font-semibold text-slate-100">
                Historia alokacji KVM
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              operacji: {r.scaleEventsCount}
            </span>
          </div>

          {r.recentAdjustments.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 bg-[#06090f] p-6 text-center space-y-2">
              <Cpu className="w-5 h-5 text-slate-500 mx-auto" />
              <p className="text-xs font-mono text-slate-300">
                Brak zarejestrowanych zmian przydziału w tej sesji.
              </p>
              <p className="text-[11px] text-slate-400">
                Użyj przycisku „Symuluj skok obciążenia (+55%)”, aby zobaczyć automatyczne skalowanie KVM hotplug w czasie rzeczywistym.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#06090f] border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">Czas</th>
                    <th className="px-3 py-2 font-medium">Akcja</th>
                    <th className="px-3 py-2 font-medium text-right">Zmiana</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {r.recentAdjustments.map((adj) => {
                    const tone =
                      adj.action === 'SCALE_UP'
                        ? 'text-amber-400'
                        : adj.action === 'SCALE_DOWN'
                          ? 'text-emerald-400'
                          : 'text-cyan-400';
                    return (
                      <tr key={adj.id} className="hover:bg-[#131a27]/50">
                        <td className="px-3 py-2.5 text-slate-400 tabular-nums whitespace-nowrap">
                          {formatTime(adj.ts)}
                        </td>
                        <td className={`px-3 py-2.5 whitespace-nowrap ${tone}`}>
                          {adj.action}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-200 tabular-nums">
                          {formatDelta(adj.vcpuDelta, 'vCPU')} ·{' '}
                          {formatDelta(adj.ramDeltaGb, 'GiB')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
