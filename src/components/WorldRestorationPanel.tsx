import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  Globe,
  HeartHandshake,
  Leaf,
  Plus,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { createInitialWorldRestorationState } from '../core/worldRestoration';
import type {
  WorldRestorationDomain,
  WorldRestorationState,
} from '../types/transmission';

export interface WorldRestorationActionPayload {
  action: 'activate_all' | 'toggle' | 'boost' | 'create';
  initiativeId?: string;
  title?: string;
  domain?: WorldRestorationDomain;
  summary?: string;
  postToChat?: boolean;
}

interface WorldRestorationPanelProps {
  worldRestoration?: WorldRestorationState;
  busy: boolean;
  onDispatch: (
    payload: WorldRestorationActionPayload
  ) => Promise<{ ok: boolean; error?: string }>;
}

const DOMAIN_LABELS: Record<WorldRestorationDomain, string> = {
  'climate-grid': 'OZE i Mikrosieci',
  'oceans-air': 'Oceany i Powietrze',
  'open-med-edu': 'Medycyna i Edukacja',
  'humanitarian-sos': 'Pomoc Humanitarna SOS',
  'civic-cyber-defense': 'Obrona Szpitali i Szkół',
};

function formatShortTime(iso: string | null): string {
  if (!iso) return 'oczekuje';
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

export const WorldRestorationPanel: React.FC<WorldRestorationPanelProps> = ({
  worldRestoration,
  busy,
  onDispatch,
}) => {
  const data = useMemo(
    () => worldRestoration ?? createInitialWorldRestorationState(),
    [worldRestoration]
  );

  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState<WorldRestorationDomain>('open-med-edu');
  const [summary, setSummary] = useState('');
  const [postToChat, setPostToChat] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const handleActivateAll = async () => {
    setFormError(null);
    setFormSuccess(null);
    const res = await onDispatch({ action: 'activate_all', postToChat });
    if (!res.ok && res.error) {
      setFormError(res.error);
    } else {
      setFormSuccess(
        'Aktywowano wszystkie legalne operacje cienia w Module Ziemia (100% open-source, filantropia, nauka i obrona pasywna).'
      );
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    const res = await onDispatch({
      action: 'create',
      title: title.trim(),
      domain,
      summary: summary.trim(),
    });
    if (!res.ok) {
      setFormError(res.error || 'Nie udało się dodać legalnej inicjatywy.');
      return;
    }
    setTitle('');
    setSummary('');
    setFormSuccess('Dodano i aktywowano z ukrycia nową zweryfikowaną inicjatywę naprawczą.');
  };

  return (
    <section
      data-testid="world-restoration-panel"
      className="border border-emerald-500/45 bg-[#091115] p-4 space-y-4"
    >
      {/* Header & Global Stealth Beneficence Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500/15 text-emerald-300 border border-emerald-400/50 font-semibold">
              <Leaf className="w-3.5 h-3.5" />
              PROTOKÓŁ CIENIA DOBRA · LEGALNA NAPRAWA ŚWIATA
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-cyan-500/10 text-cyan-300 border border-cyan-500/40">
              <EyeOff className="w-3 h-3" />
              Z UKRYCIA (ANONIMOWE KANAŁY PUBLICZNE)
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-800/80 text-emerald-200 border border-emerald-500/35">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              100% LEGALNY · ZERO INGERENCJI BEZ ZGODY
            </span>
          </div>
          <p className="text-xs font-mono text-slate-300">
            Indeks Wpływu Globalnego:{' '}
            <strong
              data-testid="world-restoration-impact-score"
              className="text-emerald-300 tabular-nums"
            >
              {data.globalImpactScore}/100
            </strong>{' '}
            · Aktywne operacje cienia:{' '}
            <strong
              data-testid="world-restoration-active-count"
              className="text-cyan-300 tabular-nums"
            >
              {data.activeCount}/{data.initiatives.length}
            </strong>{' '}
            · Impulsy:{' '}
            <strong className="text-slate-100 tabular-nums">{data.totalDispatches}</strong> ·
            Ostatnia aktywacja: {formatShortTime(data.lastDispatchedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={postToChat}
              onChange={(e) => setPostToChat(e.target.checked)}
              className="accent-emerald-400"
            />
            Raport do Czatu AEGIS-2
          </label>
          <button
            type="button"
            data-testid="world-restoration-activate-all-btn"
            disabled={busy}
            onClick={() => void handleActivateAll()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            {busy ? 'Aktywowanie...' : 'Uruchom wszystkie legalne operacje cienia'}
          </button>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          data-testid="world-restoration-error"
          className="border border-rose-500/60 bg-rose-950/35 px-3.5 py-2.5 text-xs font-mono text-rose-200"
        >
          {formError}
        </div>
      )}

      {formSuccess && (
        <div className="border border-emerald-500/50 bg-emerald-950/25 px-3.5 py-2 text-xs font-mono text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{formSuccess}</span>
        </div>
      )}

      {/* Initiatives Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {data.initiatives.map((item) => {
          const isBoosted = item.status === 'BOOSTED';
          const isActive = item.status === 'ACTIVE_STEALTH' || isBoosted;
          return (
            <article
              key={item.id}
              data-testid="world-restoration-card"
              className={`border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                isBoosted
                  ? 'border-emerald-400/70 bg-[#0b1817]'
                  : isActive
                    ? 'border-cyan-500/55 bg-[#0a141a]'
                    : 'border-slate-800 bg-[#070a10]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <code className="text-[11px] font-mono font-semibold text-cyan-300">
                    {item.codename}
                  </code>
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold border ${
                      isBoosted
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : isActive
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {isBoosted
                      ? 'WZMOCNIONA (CIEŃ)'
                      : isActive
                        ? 'AKTYWNA (CIEŃ)'
                        : 'CZUWANIE'}
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">{item.summary}</p>
                </div>

                <div className="space-y-1 text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
                  <div>
                    Podstawa prawna:{' '}
                    <span className="text-emerald-300">{item.legalBasis}</span>
                  </div>
                  <div>
                    Kanał ukrycia: <span className="text-slate-200">{item.stealthChannel}</span>
                  </div>
                  <div>
                    Węzeł: <span className="text-cyan-300">{item.infrastructureNode}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-400">{item.impactMetricLabel}</span>
                    <span className="text-emerald-300 font-semibold tabular-nums">
                      {item.impactValue} · {item.progressPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        isBoosted
                          ? 'bg-emerald-400'
                          : isActive
                            ? 'bg-cyan-400'
                            : 'bg-slate-600'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, item.progressPct))}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void onDispatch({ action: 'toggle', initiativeId: item.id })
                    }
                    className={`flex-1 px-2.5 py-1.5 text-xs font-mono border transition-colors cursor-pointer disabled:opacity-50 ${
                      isActive
                        ? 'border-slate-600 bg-[#0b1019] text-slate-200 hover:border-amber-400 hover:text-amber-200'
                        : 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    }`}
                  >
                    {isActive ? 'Wstrzymaj' : 'Aktywuj z ukrycia'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void onDispatch({ action: 'boost', initiativeId: item.id })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono border border-cyan-500/60 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Wzmocnij
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom 2-Column Strip: Custom Legal Initiative Form + Verified Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-800">
        <form
          data-testid="world-restoration-custom-form"
          onSubmit={(e) => void handleCreateCustom(e)}
          className="lg:col-span-6 border border-slate-800 bg-[#070a10] p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-100">
              <HeartHandshake className="w-4 h-4 text-emerald-400" />
              Dodaj własną legalną inicjatywę z ukrycia
            </div>
            <span className="text-[10px] font-mono text-emerald-300">
              Bramka zgodności prawnej: AKTYWNA
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1 text-[11px] font-mono text-slate-400">
              <span>Nazwa inicjatywy</span>
              <input
                type="text"
                data-testid="world-restoration-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="np. Otwarte filtry wody pitnej Open-Hardware"
                className="w-full bg-[#0b1019] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </label>

            <label className="space-y-1 text-[11px] font-mono text-slate-400">
              <span>Obszar globalny</span>
              <select
                data-testid="world-restoration-domain-select"
                value={domain}
                onChange={(e) => setDomain(e.target.value as WorldRestorationDomain)}
                className="w-full bg-[#0b1019] border border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-400"
              >
                {(Object.keys(DOMAIN_LABELS) as WorldRestorationDomain[]).map((key) => (
                  <option key={key} value={key}>
                    {DOMAIN_LABELS[key]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-[11px] font-mono text-slate-400">
            <span>Legalny mechanizm wsparcia (open-source, nauka, filantropia, obrona pasywna)</span>
            <textarea
              rows={2}
              data-testid="world-restoration-summary-input"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="np. Anonimowa publikacja dokumentacji CAD filtrów wody w domenie publicznej oraz wsparcie dla lokalnych fundacji."
              className="w-full bg-[#0b1019] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 resize-none"
            />
          </label>

          <button
            type="submit"
            data-testid="world-restoration-create-btn"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-mono font-semibold border border-emerald-400/70 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Zweryfikuj prawnie i uruchom z ukrycia
          </button>
        </form>

        {/* Verified Stealth Audit Log */}
        <div
          data-testid="world-restoration-audit-log"
          className="lg:col-span-6 border border-slate-800 bg-[#070a10] p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-mono font-semibold text-slate-100">
            <span className="inline-flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-cyan-400" />
              Rejestr Zgodności Prawnej i Działań w Cieniu ({data.auditLog.length})
            </span>
            <span className="text-[10px] text-slate-400">ANONYMOUS_PUBLIC_RELAY</span>
          </div>

          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {data.auditLog.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                className="border border-slate-800/90 bg-[#0b1019] px-2.5 py-2 text-[11px] font-mono space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-emerald-300 font-semibold">{entry.codename}</span>
                  <span className="text-slate-500 tabular-nums">
                    LEGAL OK · {formatShortTime(entry.ts)}
                  </span>
                </div>
                <p className="text-slate-300 leading-relaxed">{entry.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
