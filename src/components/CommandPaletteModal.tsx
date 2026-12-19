import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Compass,
  Cpu,
  FolderLock,
  Lock,
  MessageSquare,
  Monitor,
  Network,
  Radio,
  RefreshCw,
  Search,
  Terminal,
  X,
} from 'lucide-react';

export interface CommandPaletteAction {
  id: string;
  label: string;
  description: string;
  group: 'Nawigacja' | 'Akcje systemu';
  shortcut?: string;
  icon: 'chat' | 'subagent' | 'masha' | 'hyperspace' | 'fleet' | 'live' | 'console' | 'connection' | 'sync' | 'airgap' | 'vault';
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  actions: CommandPaletteAction[];
  onClose: () => void;
}

const ICONS: Record<CommandPaletteAction['icon'], React.ComponentType<{ className?: string }>> = {
  chat: MessageSquare,
  subagent: Bot,
  masha: Cpu,
  hyperspace: Radio,
  fleet: Compass,
  live: Monitor,
  console: Terminal,
  connection: Network,
  sync: RefreshCw,
  airgap: Lock,
  vault: FolderLock,
};

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  actions,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].onSelect();
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paleta poleceń Linux_shadow_signal 5.0 Fortress"
      data-testid="command-palette-modal"
      className="fixed inset-0 z-50 bg-black/80 flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-[#111317] shadow-2xl overflow-hidden orb-animate-in"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800/90 bg-[#14171d]">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            data-testid="command-palette-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Przejdź do widoku lub uruchom akcję (np. Czat, Konsola, Synchronizuj, Baza)..."
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij paletę poleceń"
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[54vh] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-zinc-400">
              Brak dopasowanych widoków ani akcji dla „{query}”.
            </div>
          ) : (
            filtered.map((action, idx) => {
              const Icon = ICONS[action.icon];
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={action.id}
                  type="button"
                  data-testid={`command-palette-action-${action.id}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    action.onSelect();
                    onClose();
                  }}
                  className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-400/12 text-zinc-50'
                      : 'text-zinc-300 hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-300'
                          : 'border-zinc-800 bg-zinc-900/70 text-zinc-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{action.label}</div>
                      <div className="text-xs text-zinc-400 truncate">{action.description}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-zinc-500">{action.group}</span>
                    {action.shortcut && (
                      <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-zinc-300 bg-zinc-900 border border-zinc-700/80 rounded">
                        {action.shortcut}
                      </kbd>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-zinc-800/80 bg-[#0d0f13] flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span>↑↓ Nawigacja · Enter Wybierz · Esc Zamknij</span>
          <span>Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
};
