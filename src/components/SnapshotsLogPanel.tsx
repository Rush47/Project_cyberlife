import React, { useMemo, useState } from 'react';
import { Camera, Download, Search, Trash2 } from 'lucide-react';
import type { LogCategory, VmTransmissionState } from '../types/transmission';

interface SnapshotsLogPanelProps {
  state: VmTransmissionState;
  onDeleteSnapshot: (id: string) => Promise<void>;
  onGoToLiveForSnapshot: () => void;
}

const CATEGORIES: Array<{ id: 'all' | LogCategory; label: string }> = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'fleet', label: 'Flota UE5' },
  { id: 'chat', label: 'Czat VM & AEGIS-2' },
  { id: 'security', label: 'Double VPN' },
  { id: 'resources', label: 'Zasoby VM' },
  { id: 'vllm', label: 'vLLM SSH+MCP' },
  { id: 'sync', label: 'Synchronizacja' },
  { id: 'stream', label: 'Transmisja' },
  { id: 'power', label: 'Zasilanie' },
  { id: 'endpoint', label: 'Łącze' },
  { id: 'input', label: 'Konsola' },
];

function formatTimestamp(iso: string): string {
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

export const SnapshotsLogPanel: React.FC<SnapshotsLogPanelProps> = ({
  state,
  onDeleteSnapshot,
  onGoToLiveForSnapshot,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | LogCategory>('all');

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.eventLog.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.message.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [state.eventLog, query, category]);

  return (
    <div className="space-y-6">
      {/* Snapshots Section */}
      <section className="border border-slate-800 bg-[#0e131d] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Zrzuty ekranu VM
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Zapisane klatki obrazu PNG z bieżącej transmisji {state.endpoint.vmName}.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {state.snapshots.length} / 12 zapisanych
          </span>
        </div>

        {state.snapshots.length === 0 ? (
          <div className="border border-dashed border-slate-700 bg-[#07090e] p-8 text-center">
            <Camera className="w-6 h-6 text-slate-500 mx-auto mb-2.5" />
            <p className="text-sm text-slate-200 font-medium">
              Brak zapisanych zrzutów ekranu
            </p>
            <p className="mt-1 text-xs text-slate-400 max-w-md mx-auto">
              Przejdź do widoku transmisji na żywo i kliknij „Zrzut ekranu”, aby zapisać bieżącą klatkę z {state.endpoint.vmName}.
            </p>
            <button
              type="button"
              onClick={onGoToLiveForSnapshot}
              className="mt-4 px-4 py-2 text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer"
            >
              Przejdź do transmisji na żywo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.snapshots.map((snap) => {
              const safeDataUrl =
                typeof snap.dataUrl === 'string' &&
                /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(snap.dataUrl)
                  ? snap.dataUrl
                  : null;
              return (
              <div
                key={snap.id}
                className="border border-slate-800 bg-[#07090e] flex flex-col"
              >
                <div className="aspect-video w-full bg-black overflow-hidden border-b border-slate-800">
                  {safeDataUrl ? (
                    <img
                      src={safeDataUrl}
                      alt={snap.label}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[11px] font-mono text-slate-500">
                      Zablokowano nieprawidłowy obraz
                    </div>
                  )}
                </div>
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-slate-100 truncate">
                      {snap.label}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                      {snap.resolution} · {formatTimestamp(snap.capturedAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {safeDataUrl && (
                      <a
                        href={safeDataUrl}
                        download={`linux-shadow-si-vm-frame-${snap.frameSeq}.png`}
                        className="p-1.5 border border-slate-700 text-slate-300 hover:border-cyan-500 hover:text-cyan-300"
                        aria-label={`Pobierz ${snap.label}`}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      className="p-1.5 border border-slate-700 text-slate-300 hover:border-rose-500 hover:text-rose-300 cursor-pointer"
                      aria-label={`Usuń ${snap.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Event Log Table Section */}
      <section className="border border-slate-800 bg-[#0e131d] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Dziennik zdarzeń i synchronizacji
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Autorytatywny rejestr zmian po stronie serwera transmisji.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtruj zdarzenia..."
              className="w-full pl-8 pr-3 py-1.5 text-xs font-mono bg-[#07090e] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-cyan-500"
              aria-label="Filtruj dziennik zdarzeń"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-2.5 py-1 text-xs font-mono border transition-colors cursor-pointer ${
                category === cat.id
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-800 bg-[#07090e] text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto border border-slate-800">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#07090e] border-b border-slate-800 text-slate-400">
              <tr>
                <th className="px-3 py-2.5 font-medium w-24">Czas</th>
                <th className="px-3 py-2.5 font-medium w-24">Kategoria</th>
                <th className="px-3 py-2.5 font-medium w-20">Poziom</th>
                <th className="px-3 py-2.5 font-medium">Zdarzenie</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                    Brak wpisów pasujących do aktualnego filtra.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((entry) => {
                  const levelTone =
                    entry.level === 'error'
                      ? 'text-rose-400'
                      : entry.level === 'warn'
                        ? 'text-amber-400'
                        : 'text-emerald-400';
                  return (
                    <tr key={entry.id} className="hover:bg-[#131a27]/60">
                      <td className="px-3 py-2.5 text-slate-400 tabular-nums whitespace-nowrap">
                        {formatTimestamp(entry.ts)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-300 uppercase whitespace-nowrap">
                        {entry.category}
                      </td>
                      <td className={`px-3 py-2.5 uppercase whitespace-nowrap ${levelTone}`}>
                        {entry.level}
                      </td>
                      <td className="px-3 py-2.5 text-slate-200">{entry.message}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
