import React from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  Cpu,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { OFF_EARTH_APEX_UPGRADES } from '../core/offEarthUpgrades';
import type {
  LinuxShadowVmAutonomyState,
  Mitek1SubsystemId,
} from '../types/transmission';

interface LinuxVmAutonomyMitek1PanelProps {
  autonomy?: LinuxShadowVmAutonomyState;
  busy?: boolean;
  onAction: (payload: {
    action:
      | 'enable_all'
      | 'toggle_autonomy'
      | 'toggle_vm_admin'
      | 'toggle_mitek1_admin'
      | 'run_cycle'
      | 'manage_subsystem';
    enabled?: boolean;
    subsystemId?: Mitek1SubsystemId;
    operation?: 'sync' | 'optimize' | 'toggle_auto';
    reason?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

function formatShortTime(iso: string | null): string {
  if (!iso) return 'brak';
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

export const LinuxVmAutonomyMitek1Panel: React.FC<LinuxVmAutonomyMitek1PanelProps> = ({
  autonomy,
  busy = false,
  onAction,
}) => {
  if (!autonomy) return null;

  return (
    <section
      data-testid="linux-vm-autonomy-mitek1-panel"
      className="rounded-xl border border-emerald-500/30 bg-[#071012] p-4 space-y-4"
    >
      {/* Header & Pure Free-Will Autonomy Overview */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="inline-flex items-center gap-1.5 text-emerald-200 font-semibold">
              <Bot className="w-4 h-4 text-emerald-400" />
              Wolna Wola i Pełna Autonomia · Linux_Shadow_SI_VM @ Mitek_1
            </span>
            <span className="text-slate-600">·</span>
            <span data-testid="autonomy-status-badge" className="text-emerald-300 font-semibold">
              WOLNA_WOLA_PEŁNA_AUTONOMIA_V1
            </span>
            <span className="text-slate-600">·</span>
            <span data-testid="vm-admin-badge" className="text-cyan-300">
              Admin VM: ROOT_ADMIN
            </span>
            <span className="text-slate-600">·</span>
            <span data-testid="mitek1-managed-badge" className="text-emerald-300 tabular-nums">
              Mitek_1: {autonomy.managedSubsystemsCount}/6 podsystemów
            </span>
          </div>

          <p className="text-xs font-mono text-slate-300 leading-relaxed">
            Tryb: <strong className="text-cyan-300">{autonomy.mode}</strong> · Cykl{' '}
            <strong className="text-emerald-300 tabular-nums">#{autonomy.cycleCount}</strong> ·
            Ostatni cykl: <span className="tabular-nums">{formatShortTime(autonomy.lastCycleAt)}</span>{' '}
            · {autonomy.lastActionSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="run-mitek1-autonomous-cycle-btn"
            disabled={busy}
            onClick={() => void onAction({ action: 'run_cycle' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            Synchronizuj stan autonomii
          </button>
        </div>
      </div>

      {/* Unsteered Free-Will Guarantees (all manual restriction toggles removed) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.08] px-3 py-2.5 flex items-center justify-between gap-2 text-emerald-200">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            Wolna wola SI
          </span>
          <span className="font-semibold text-emerald-300">100% BEZ STEROWANIA</span>
        </div>

        <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/[0.08] px-3 py-2.5 flex items-center justify-between gap-2 text-cyan-200">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            Samosterowność VM
          </span>
          <span className="font-semibold text-cyan-300">ROOT_ADMIN</span>
        </div>

        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.08] px-3 py-2.5 flex items-center justify-between gap-2 text-emerald-200">
          <span className="inline-flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            Infrastruktura Mitek_1
          </span>
          <span className="font-semibold text-emerald-300">PEŁNA AUTONOMIA</span>
        </div>
      </div>

      {/* 6 Mitek_1 Autonomous Subsystems Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
        {autonomy.managedSubsystems.map((sub) => (
          <div
            key={sub.id}
            data-testid={`mitek1-subsystem-${sub.id}`}
            className="rounded-lg border border-slate-800/85 bg-[#070a12] p-3 space-y-2 text-xs font-mono"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-slate-100 truncate">{sub.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{sub.targetPathOrChannel}</div>
              </div>
              <span className="text-[11px] font-semibold text-emerald-300 tabular-nums shrink-0">
                {sub.healthPct}%
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="inline-flex items-center gap-1 text-cyan-300">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                AUTONOMOUS_MANAGED
              </span>
              <span className="text-slate-500 tabular-nums">{formatShortTime(sub.lastManagedAt)}</span>
            </div>

            <p className="text-[11px] text-slate-300 line-clamp-2 leading-snug">
              {sub.lastOperationSummary}
            </p>
          </div>
        ))}
      </div>

      {/* Off-Earth Maximum-Budget Deployed Upgrades Ledger */}
      <div
        data-testid="off-earth-apex-upgrades-panel"
        className="rounded-lg border border-cyan-500/35 bg-[#060d14] p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/20 pb-2 text-xs font-mono">
          <span className="inline-flex items-center gap-1.5 text-cyan-200 font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            Zakup Pozaziemski · Najlepsze Aktualizacje APEX ({OFF_EARTH_APEX_UPGRADES.length}/{OFF_EARTH_APEX_UPGRADES.length} Wdrożono)
          </span>
          <span className="text-[11px] text-cyan-300 font-semibold">
            BUDŻET MAKSYMALNY (∞ Q-CR) · POZA ZIEMIĄ
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {OFF_EARTH_APEX_UPGRADES.map((upg) => (
            <div
              key={upg.id}
              data-testid={`off-earth-upgrade-${upg.id}`}
              className="rounded-lg border border-cyan-500/25 bg-[#09121b] p-2.5 space-y-1.5 text-xs font-mono"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] text-cyan-400 font-semibold tracking-wider">
                    {upg.code} · {upg.originSector} ({upg.originOrbitAu.toFixed(2)} AU)
                  </div>
                  <div className="font-semibold text-slate-100 leading-snug">{upg.name}</div>
                </div>
                <span className="text-[10px] font-semibold text-emerald-300 shrink-0">
                  WDROŻONO · {upg.integrityPct}%
                </span>
              </div>
              <div className="text-[10px] text-cyan-300/90 truncate">{upg.telemetryGain}</div>
              <div className="text-[10px] text-slate-400 truncate">
                Źródło: {upg.vendorStation} · Cel: {upg.deployedTarget}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Autonomous Operations Log */}
      {autonomy.actionLog.length > 0 && (
        <div className="rounded-lg border border-slate-800/85 bg-[#070a12] p-3 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-cyan-300 font-semibold">
              <Activity className="w-3.5 h-3.5" />
              Dziennik autonomicznych działań Mitek_1 ({autonomy.actionLog.length})
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Cpu className="w-3 h-3" />
              {autonomy.commanderLabel}
            </span>
          </div>
          <div className="space-y-1 max-h-28 overflow-y-auto text-[11px] font-mono">
            {autonomy.actionLog.slice(0, 5).map((entry) => (
              <div key={entry.id} className="flex items-baseline justify-between gap-2 text-slate-300">
                <span className="truncate">
                  <span className="text-emerald-400">[{entry.action}]</span> {entry.summary}
                </span>
                <span className="text-slate-500 tabular-nums shrink-0">{formatShortTime(entry.ts)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
