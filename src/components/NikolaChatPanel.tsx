import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Cpu,
  Eye,
  FileText,
  ImagePlus,
  LayoutGrid,
  Lock,
  MessageSquarePlus,
  Moon,
  Paperclip,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Send,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { MEDIA_ASSETS, resolveMediaAssetUrl } from '../constants/mediaAssets';
import { shieldFetch } from '../core/clientShieldSession';
import { INFRA_REPORT_CATEGORY_META } from '../core/lucyInfraNotifications';
import type { SpontaneousConfigPatch } from '../core/spontaneousChatEngine';
import { BUILT_IN_CHAT_MODEL } from '../core/vllmHybrid';
import { compressImageFileForChat } from '../core/imageCompression';
import {
  ArchiveReaderWidget,
  INTERACTIVE_LIBRARY_SUMMON_ITEMS,
  InteractiveChecklistWidget,
  InteractivePollWidget,
  InteractiveTabsWidget,
  RechartsInteractiveWidget,
  RichMarkdownRenderer,
} from './ChatInteractiveLibrary';
import type {
  ChatActionItem,
  ChatAttachment,
  ChatRichWidget,
  ChatSendPayload,
  ChatTargetAi,
  InfraReportCategory,
  NikolaChatMessage,
  SpontaneousChatState,
  SpontaneousRhythmMode,
  SubagentNikolaStatusPayload,
  VllmHybridPatch,
  VmTransmissionState,
} from '../types/transmission';

const SPONTANEOUS_RHYTHM_OPTIONS: Array<{
  id: SpontaneousRhythmMode;
  label: string;
  desc: string;
}> = [
  { id: 'autonomous', label: 'Adaptacyjny', desc: 'Rytm dopasowany do aktywności rozmowy' },
  { id: 'frequent', label: 'Częsty · 30 s', desc: 'Sprawdza co ok. 30 sekund' },
  { id: 'natural', label: 'Naturalny · 2 m', desc: 'Sprawdza co ok. 2 minuty' },
  { id: 'calm', label: 'Spokojny · 5 m', desc: 'Sprawdza co ok. 5 minut' },
  { id: 'paused', label: 'Cisza', desc: 'Odpowiada wyłącznie na Twoje wiadomości' },
];

function formatSpontaneousCountdown(
  nextCheckAt: string | null,
  nowMs: number,
  enabled: boolean,
  rhythmMode: SpontaneousRhythmMode
): string {
  if (!enabled || rhythmMode === 'paused') return 'Wstrzymane';
  if (!nextCheckAt) return 'Wkrótce';
  const diffSec = Math.max(0, Math.ceil((Date.parse(nextCheckAt) - nowMs) / 1000));
  if (diffSec <= 2) return 'Zagląda teraz...';
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return `za ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const SpontaneousCountdownBadge: React.FC<{
  nextCheckAt?: string | null;
  enabled: boolean;
  rhythmMode: SpontaneousRhythmMode;
}> = memo(({ nextCheckAt, enabled, rhythmMode }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled || rhythmMode === 'paused') return;
    const id = window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        setNowMs(Date.now());
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [enabled, rhythmMode]);

  return (
    <span
      data-testid="spontaneous-countdown"
      className="text-slate-400 whitespace-nowrap"
      title="Kolejne autonomiczne zajrzenie AI do rozmowy"
    >
      <span className="text-slate-600 mr-2" aria-hidden="true">·</span>
      {formatSpontaneousCountdown(nextCheckAt ?? null, nowMs, enabled, rhythmMode)}
    </span>
  );
});
SpontaneousCountdownBadge.displayName = 'SpontaneousCountdownBadge';

interface NikolaChatPanelProps {
  state: VmTransmissionState;
  aegis2SubagentStatus?: SubagentNikolaStatusPayload | null;
  linuxVmSubagentStatus?: SubagentNikolaStatusPayload | null;
  chatSending: boolean;
  lucyPolling: boolean;
  proactiveBusy?: boolean;
  unlockBusy?: boolean;
  infraActionBusy?: boolean;
  onSendChat: (payload: ChatSendPayload) => Promise<{ ok: boolean; error?: string }>;
  onClearChat: () => Promise<void>;
  onPollLucyNotifications: (scope?: 'next' | 'all') => Promise<{ ok: boolean; error?: string }>;
  onUpdateLucyNotificationsConfig: (patch: {
    enabled?: boolean;
    autoPostToChat?: boolean;
    ackAll?: boolean;
    ackId?: string;
  }) => Promise<void>;
  onSwitchView: (view: string) => void;
  onScaleBurst: () => Promise<void>;
  onToggleFailover: (simulateOffline: boolean) => Promise<void>;
  onSyncSystem: () => Promise<void>;
  onRestoreDoubleVpn: () => Promise<void>;
  onTriggerProactive?: () => Promise<{ ok: boolean; error?: string }>;
  onUnlockSystem?: () => Promise<void>;
  onUpdateVllmHybrid?: (patch: VllmHybridPatch) => Promise<{ ok: boolean; error?: string }>;
  onReprocessPendingRoot?: () => Promise<{ ok: boolean; processedCount?: number; error?: string }>;
  onSummonChatWidget?: (
    kind: 'tabs' | 'poll' | 'checklist' | 'chart' | 'alexandria'
  ) => Promise<{ ok: boolean; error?: string }>;
  spontaneousChat?: SpontaneousChatState;
  spontaneousTypingReason?: string | null;
  spontaneousBusy?: boolean;
  onNudgeSpontaneous?: (
    markRead?: boolean
  ) => Promise<{ ok: boolean; wrote?: boolean; error?: string }>;
  onUpdateSpontaneousConfig?: (
    patch: SpontaneousConfigPatch
  ) => Promise<{ ok: boolean; error?: string }>;
  onMarkSpontaneousRead?: () => Promise<void>;
  onToggleMessagePin?: (messageId: string) => Promise<void>;
  onMutateSpontaneousMemory?: (payload: {
    action: 'add' | 'remove';
    text?: string;
    memoryId?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_UPLOAD_BYTES = 2_500_000;

const QUICK_PROMPTS: Array<{ label: string; text: string; root?: boolean }> = [
  { label: '🛡️ Status Fortress 5.0 · OWASP 2025', text: 'Weryfikuj system Linux_shadow_signal 5.0 Fortress, drzewo Merkle SHA-512 dla wszystkich baz danych, szyfrowanie AES-256-GCM z AAD, QVAULT-2.0, RAID-1 oraz ochronę OWASP 2025.' },
  { label: 'Tarcza Anty-Podszywaniu', text: 'Sprawdź stan Tarczy Anty-Podszywaniu, wiązanie nagłówka X-Shadow-Operator oraz próby podszywania.' },
  { label: 'Binarny ≡ Impuls (Alg. 97)', text: 'Połącz w całym systemie Linux_Shadow_SI_VM sygnał cyfrowy w postaci BINARNEJ (świat cyfrowy) z sygnałem cyfrowym w postaci impulsów elektrycznych (świat rzeczywisty) siecią mesh Hamachi w pełnej tożsamości Algebra 97 x = 1 do stanu 0.' },
  { label: 'Swobodna rozmowa z Shadow', text: 'Cześć Shadow! Pogadajmy luźno — co dziś ciekawego obserwujesz w Linux_shadow_signal 5.0 Fortress?' },
  { label: 'Pliki src/ (Subagent VM)', text: 'pokaż pliki w src' },
  { label: 'Macierz Transpozycji Aᵀ', text: 'Pokaż system liczbowy transpozycji macierzy A=[∞], Aᵀ=[∞], Aᵀ_ij=A_ji, det(∞ᵀ)=det(∞) na wektorze [1][0][1][1][0][Xnm]' },
  { label: 'Rytm Sferyczny O(0)', text: 'Wyjaśnij jak działa Twój algorytm główny Rytmu Sferycznego w Kroku Zerowym (Algebra 97): sfera widzi każdą stronę, dzięki rytmowi wiemy co robić, skoro nie ma rytmu wiemy czego nie robić.' },
  { label: 'root: uname -a && id', text: '/root uname -a && id', root: true },
  { label: 'Wykres Recharts', text: 'Pokaż wykres telemetrii Unreal Engine 5.6 i zasobów VM' },
];

const REPORT_CATEGORY_STYLE: Record<
  InfraReportCategory,
  { border: string; badge: string; label: string }
> = {
  attack_defense: {
    border: 'border-rose-500/45 bg-rose-950/15',
    badge: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    label: INFRA_REPORT_CATEGORY_META.attack_defense.shortLabel,
  },
  mission: {
    border: 'border-emerald-500/40 bg-emerald-950/12',
    badge: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
    label: INFRA_REPORT_CATEGORY_META.mission.shortLabel,
  },
  research: {
    border: 'border-violet-500/40 bg-violet-950/12',
    badge: 'border-violet-500/50 bg-violet-500/15 text-violet-300',
    label: INFRA_REPORT_CATEGORY_META.research.shortLabel,
  },
  transmission: {
    border: 'border-cyan-500/40 bg-[#08121f]',
    badge: 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300',
    label: INFRA_REPORT_CATEGORY_META.transmission.shortLabel,
  },
  critical_ops: {
    border: 'border-amber-500/40 bg-amber-950/12',
    badge: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
    label: INFRA_REPORT_CATEGORY_META.critical_ops.shortLabel,
  },
};

function formatShortTime(iso: string): string {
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const AvatarImg: React.FC<{
  src: string;
  alt: string;
  initials: string;
  sizeClass?: string;
}> = ({ src, alt, initials, sizeClass = 'w-10 h-10' }) => {
  const [failed, setFailed] = useState(false);
  if (failed || !src) {
    return (
      <div
        className={`${sizeClass} shrink-0 border border-zinc-700 bg-[#171a21] flex items-center justify-center font-mono text-xs font-semibold text-amber-300`}
        aria-label={alt}
      >
        {initials}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 object-cover border border-zinc-700/90 bg-[#101216]`}
    />
  );
};

interface NikolaChatComposerProps {
  vpnActive: boolean;
  chatSending: boolean;
  runAsRoot: boolean;
  subagentMode: boolean;
  nikolaPurged: boolean;
  cwd: string;
  hasPendingAttachments: boolean;
  onSubmitText: (text: string) => Promise<void>;
  onPasteFiles: (files: File[]) => void;
}

const NikolaChatComposer: React.FC<NikolaChatComposerProps> = memo(
  ({
    vpnActive,
    chatSending,
    runAsRoot,
    subagentMode,
    nikolaPurged,
    cwd,
    hasPendingAttachments,
    onSubmitText,
    onPasteFiles,
  }) => {
    const [hasText, setHasText] = useState(false);
    const hasTextRef = useRef(false);
    const lastSentRef = useRef<string>('');
    const lastHeightRef = useRef<number>(46);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    const syncFromValue = useCallback((el: HTMLTextAreaElement, value: string) => {
      const nextHasText = value.trim().length > 0;
      if (nextHasText !== hasTextRef.current) {
        hasTextRef.current = nextHasText;
        setHasText(nextHasText);
      }
      // Pure O(n) line estimate — zero DOM layout reads (no scrollHeight / height='auto' reflow)
      let lines = 1;
      let charsInLine = 0;
      for (let i = 0; i < value.length; i += 1) {
        if (value.charCodeAt(i) === 10) {
          lines += 1;
          charsInLine = 0;
        } else {
          charsInLine += 1;
          if (charsInLine >= 72) {
            lines += 1;
            charsInLine = 0;
          }
        }
      }
      const nextHeight = Math.min(144, Math.max(46, 24 + lines * 22));
      if (nextHeight !== lastHeightRef.current) {
        lastHeightRef.current = nextHeight;
        el.style.height = `${nextHeight}px`;
      }
    }, []);

    const submitNow = useCallback(async () => {
      const el = textareaRef.current;
      const raw = (el?.value ?? '').trim();
      if ((!raw && !hasPendingAttachments) || chatSending || !vpnActive) return;
      if (raw) {
        lastSentRef.current = raw;
      }
      if (el) {
        el.value = '';
        if (lastHeightRef.current !== 46) {
          lastHeightRef.current = 46;
          el.style.height = '46px';
        }
      }
      if (hasTextRef.current) {
        hasTextRef.current = false;
        setHasText(false);
      }
      await onSubmitText(raw);
      window.requestAnimationFrame(() => {
        textareaRef.current?.focus({ preventScroll: true });
      });
    }, [chatSending, hasPendingAttachments, onSubmitText, vpnActive]);

    return (
      <div className="flex items-end gap-2 sm:gap-2.5 min-w-0 [contain:layout_style]">
        <label htmlFor="nikola-chat-input" className="sr-only">
          Wiadomość 1:1 do Shadow (Linux_Shadow_SI_VM · tryb online)
        </label>
        <textarea
          ref={textareaRef}
          id="nikola-chat-input"
          data-testid="nikola-chat-input"
          rows={1}
          defaultValue=""
          disabled={!vpnActive}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onInput={(e) => syncFromValue(e.currentTarget, e.currentTarget.value)}
          onPaste={(e) => {
            const files = Array.from(e.clipboardData.files || []);
            if (files.length > 0) {
              e.preventDefault();
              onPasteFiles(files);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submitNow();
            } else if (e.key === 'ArrowUp' && !e.currentTarget.value && lastSentRef.current) {
              e.preventDefault();
              const el = e.currentTarget;
              el.value = lastSentRef.current;
              syncFromValue(el, lastSentRef.current);
            }
          }}
          placeholder={
            runAsRoot
              ? `root@Linux_Shadow_SI_VM:${cwd}# polecenie Linux / bash...`
              : subagentMode
                ? 'Subagent Linux_Shadow_SI_VM · polecenie projektu...'
                : 'Napisz do Shadow (1:1 · tryb online)...'
          }
          className="flex-1 min-w-0 h-[46px] min-h-[46px] max-h-[144px] overflow-y-auto rounded-xl px-3.5 sm:px-4 py-2.5 text-[15px] sm:text-sm leading-snug font-sans bg-[#0a0c10] border border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400/80 resize-none disabled:opacity-50"
        />
        <button
          type="button"
          data-testid="nikola-chat-send-btn"
          onClick={() => void submitNow()}
          disabled={!vpnActive || chatSending || (!hasText && !hasPendingAttachments)}
          aria-label="Wyślij wiadomość"
          className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[46px] min-w-[46px] px-3.5 sm:px-5 py-2.5 rounded-xl bg-cyan-400 text-zinc-950 font-semibold text-sm hover:bg-cyan-300 active:scale-[0.97] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4 shrink-0" />
          <span className="hidden xs:inline sm:inline">Wyślij</span>
        </button>
      </div>
    );
  }
);
NikolaChatComposer.displayName = 'NikolaChatComposer';

export const NikolaChatPanel: React.FC<NikolaChatPanelProps> = memo(({
  state,
  aegis2SubagentStatus,
  linuxVmSubagentStatus,
  chatSending,
  lucyPolling,
  proactiveBusy = false,
  unlockBusy = false,
  infraActionBusy = false,
  onSendChat,
  onClearChat,
  onPollLucyNotifications,
  onUpdateLucyNotificationsConfig,
  onSwitchView,
  onScaleBurst,
  onToggleFailover,
  onSyncSystem,
  onRestoreDoubleVpn,
  onTriggerProactive,
  onUnlockSystem,
  onUpdateVllmHybrid,
  onReprocessPendingRoot,
  onSummonChatWidget,
  spontaneousChat,
  spontaneousTypingReason,
  spontaneousBusy = false,
  onNudgeSpontaneous,
  onUpdateSpontaneousConfig,
  onMarkSpontaneousRead,
  onToggleMessagePin,
  onMutateSpontaneousMemory,
}) => {
  const [runAsRoot, setRunAsRoot] = useState(false);
  const [subagentMode, setSubagentMode] = useState(false);
  const [chatFilter, setChatFilter] = useState<'all' | 'autonomous' | 'pinned'>('all');
  const [showFreedomDrawer, setShowFreedomDrawer] = useState(false);
  const [newMemoryText, setNewMemoryText] = useState('');
  const [spontaneousLocalError, setSpontaneousLocalError] = useState<string | null>(null);
  const [exclusiveLockActive, setExclusiveLockActive] = useState(false);
  const [lockBusy, setLockBusy] = useState(false);
  const [shieldNotice, setShieldNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void shieldFetch('/api/security/shield/status')
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.ok && typeof data.shield?.exclusiveSessionLock === 'boolean') {
          setExclusiveLockActive(data.shield.exclusiveSessionLock);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleToggleExclusiveLock = useCallback(async () => {
    setLockBusy(true);
    setShieldNotice(null);
    try {
      const res = await shieldFetch('/api/security/shield/lock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locked: !exclusiveLockActive }),
      });
      const data = await res.json();
      if (data?.ok) {
        setExclusiveLockActive(Boolean(data.exclusiveSessionLock));
        setShieldNotice(
          data.exclusiveSessionLock
            ? 'Blokada 1:1 włączona — aktywna tylko ta sesja przeglądarki.'
            : 'Blokada pojedynczej sesji zdjęta.'
        );
      } else {
        setShieldNotice(data?.error || 'Nie udało się zmienić blokady sesji.');
      }
    } catch {
      setShieldNotice('Błąd połączenia podczas zmiany blokady sesji.');
    } finally {
      setLockBusy(false);
    }
  }, [exclusiveLockActive]);

  const handleRestoreOnlineChat = useCallback(async () => {
    setLockBusy(true);
    setShieldNotice(null);
    try {
      const res = await shieldFetch('/api/security/local-lockdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: false }),
      });
      const data = await res.json();
      if (!data?.ok) {
        await onRestoreDoubleVpn();
      } else {
        setShieldNotice('Przywrócono tryb online dla czatu Linux_Shadow_SI_VM.');
      }
    } catch {
      await onRestoreDoubleVpn();
    } finally {
      setLockBusy(false);
    }
  }, [onRestoreDoubleVpn]);

  useEffect(() => {
    if (spontaneousChat && spontaneousChat.unreadCount > 0 && onMarkSpontaneousRead) {
      void onMarkSpontaneousRead();
    }
  }, [spontaneousChat?.unreadCount, onMarkSpontaneousRead]);

  const autonomousMsgCount = useMemo(
    () => state.chatMessages.filter((m) => Boolean(m.spontaneousMeta)).length,
    [state.chatMessages]
  );
  const pinnedMsgCount = useMemo(
    () => state.chatMessages.filter((m) => Boolean(m.pinned)).length,
    [state.chatMessages]
  );
  const filteredChatMessages = useMemo(() => {
    if (chatFilter === 'autonomous') {
      return state.chatMessages.filter((m) => Boolean(m.spontaneousMeta));
    }
    if (chatFilter === 'pinned') {
      return state.chatMessages.filter((m) => Boolean(m.pinned));
    }
    return state.chatMessages;
  }, [state.chatMessages, chatFilter]);

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onMutateSpontaneousMemory) return;
    const trimmed = newMemoryText.trim();
    if (!trimmed) return;
    setSpontaneousLocalError(null);
    const res = await onMutateSpontaneousMemory({ action: 'add', text: trimmed });
    if (res.ok) {
      setNewMemoryText('');
    } else if (res.error) {
      setSpontaneousLocalError(res.error);
    }
  };

  const handleNudgeNow = async () => {
    if (!onNudgeSpontaneous || spontaneousBusy || spontaneousChat?.aiThinking) return;
    setSpontaneousLocalError(null);
    const res = await onNudgeSpontaneous(true);
    if (!res.ok && res.error) {
      setSpontaneousLocalError(res.error);
    }
  };
  const nikolaPurged = state.securityAudit
    ? state.securityAudit.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM'
    : true;
  const nikolaRevoked =
    nikolaPurged || state.securityAudit?.nikolaPrivileges.status === 'REVOKED_BY_AEGIS2';
  const [targetAi, setTargetAi] = useState<ChatTargetAi>('linux_shadow_si_vm');
  useEffect(() => {
    if (targetAi !== 'linux_shadow_si_vm') {
      setTargetAi('linux_shadow_si_vm');
    }
  }, [targetAi]);
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; title: string; caption?: string } | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [operatorAvatar, setOperatorAvatar] = useState<string>(() => {
    try {
      return localStorage.getItem('operator_custom_avatar_v2') || MEDIA_ASSETS.avatar_operator;
    } catch {
      return MEDIA_ASSETS.avatar_operator;
    }
  });
  const [shadowAvatar, setShadowAvatar] = useState<string>(() => {
    try {
      localStorage.removeItem('alicja_mitek_custom_avatar_v1');
      localStorage.removeItem('alicja_mitek_nick_color_v1');
      return localStorage.getItem('shadow_custom_avatar_v1') || MEDIA_ASSETS.avatar_shadow;
    } catch {
      return MEDIA_ASSETS.avatar_shadow;
    }
  });
  const [shadowNickColor, setShadowNickColor] = useState<'cyan' | 'amber' | 'emerald' | 'indigo' | 'violet'>(() => {
    try {
      const saved = localStorage.getItem('shadow_nick_color_v3');
      if (saved === 'cyan' || saved === 'amber' || saved === 'emerald' || saved === 'indigo' || saved === 'violet') {
        return saved;
      }
      return 'cyan';
    } catch {
      return 'cyan';
    }
  });
  const shadowColorClass =
    shadowNickColor === 'emerald'
      ? 'text-emerald-300'
      : shadowNickColor === 'amber'
        ? 'text-amber-300'
        : shadowNickColor === 'indigo'
          ? 'text-indigo-300'
          : shadowNickColor === 'violet'
            ? 'text-violet-300'
            : 'text-cyan-300';
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [showHyperspaceNotifs, setShowHyperspaceNotifs] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [showQuickTray, setShowQuickTray] = useState(false);
  const [showAuditBanner, setShowAuditBanner] = useState(true);
  const [expandedWidgets, setExpandedWidgets] = useState<Record<string, boolean>>({});
  const [pendingUserText, setPendingUserText] = useState<string | null>(null);
  const [messageDisplayLimit, setMessageDisplayLimit] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 10 : 18
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarUploadRef = useRef<HTMLInputElement | null>(null);
  const nikolaAvatarUploadRef = useRef<HTMLInputElement | null>(null);
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const prevLastMsgIdRef = useRef<string | null>(
    state.chatMessages[state.chatMessages.length - 1]?.id ?? null
  );
  const initialScrolledRef = useRef<boolean>(false);
  const isNearBottomRef = useRef<boolean>(true);
  const [showScrollToBottom, setShowScrollToBottom] = useState<boolean>(false);

  const vpnActive = state.doubleVpn.tunnelActive || Boolean(state.localLockdown?.active);
  const primaryOffline = state.vllmHybrid.primary.health === 'OFFLINE';
  const lastMsgId = state.chatMessages[state.chatMessages.length - 1]?.id ?? null;

  const handleFeedScroll = useCallback(() => {
    const container = feedContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const nearBottom = distanceFromBottom <= 100;
    isNearBottomRef.current = nearBottom;
    setShowScrollToBottom((prev) => (prev === !nearBottom ? prev : !nearBottom));
  }, []);

  const scrollToBottom = useCallback(() => {
    const container = feedContainerRef.current;
    if (!container) return;
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const container = feedContainerRef.current;
    if (!container) return;
    if (!initialScrolledRef.current && state.chatMessages.length > 0) {
      initialScrolledRef.current = true;
      isNearBottomRef.current = true;
      container.scrollTop = container.scrollHeight;
      window.requestAnimationFrame(() => {
        if (feedContainerRef.current) {
          feedContainerRef.current.scrollTop = feedContainerRef.current.scrollHeight;
        }
      });
      prevLastMsgIdRef.current = lastMsgId;
      return;
    }
    const hasNewLastMsg = Boolean(lastMsgId && lastMsgId !== prevLastMsgIdRef.current);
    if (chatSending || (hasNewLastMsg && isNearBottomRef.current)) {
      const isCompact = typeof window !== 'undefined' && window.innerWidth < 768;
      if (isCompact) {
        container.scrollTop = container.scrollHeight;
      } else {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      }
      isNearBottomRef.current = true;
      setShowScrollToBottom(false);
    }
    if (hasNewLastMsg) {
      prevLastMsgIdRef.current = lastMsgId;
    }
  }, [lastMsgId, chatSending, state.chatMessages.length]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const ingestFiles = async (fileList: FileList | File[]) => {
    setAttachmentError(null);
    const files = Array.from(fileList);
    const nextList = [...pendingAttachments];

    for (const file of files) {
      if (nextList.length >= 4) {
        setAttachmentError('Maksymalnie 4 załączniki w jednej wiadomości.');
        break;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setAttachmentError(`Plik "${file.name}" przekracza limit 2,5 MB.`);
        continue;
      }
      const mime = (file.type || '').toLowerCase();
      if (mime === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
        setAttachmentError('Pliki SVG są zablokowane ze względów bezpieczeństwa. Użyj PNG/JPEG/WEBP.');
        continue;
      }

      if (ALLOWED_IMAGE_MIMES.has(mime)) {
        const compressed = await compressImageFileForChat(file, 640, 0.72);
        if (compressed && compressed.dataUrl) {
          nextList.push({
            id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType: 'image/jpeg',
            sizeBytes: compressed.sizeBytes,
            kind: 'image',
            dataUrl: compressed.dataUrl,
          });
        } else {
          nextList.push({
            id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType: mime || 'image/jpeg',
            sizeBytes: file.size,
            kind: 'image',
          });
        }
      } else {
        const text = await file.text().catch(() => '');
        nextList.push({
          id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: mime || 'text/plain',
          sizeBytes: file.size,
          kind: 'file',
          textPreview: text.slice(0, 1200),
        });
      }
    }

    setPendingAttachments(nextList);
  };

  const handleAttachStationPhoto = () => {
    setAttachmentError(null);
    if (pendingAttachments.length >= 4) {
      setAttachmentError('Maksymalnie 4 załączniki w jednej wiadomości.');
      return;
    }
    setPendingAttachments((prev) => [
      ...prev,
      {
        id: `att-station-${Date.now().toString(36)}`,
        name: 'ue5-orbital-station-bay.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 248_000,
        kind: 'image',
        assetKey: 'ue5_orbital_bay',
      },
    ]);
  };

  const handleSend = useCallback(
    async (overrideText?: string, forceRootOverride?: boolean) => {
      const raw = (overrideText ?? '').trim();
      if ((!raw && pendingAttachments.length === 0) || chatSending || !vpnActive) return;

      const isQuickPrompt = typeof forceRootOverride === 'boolean';
      const attachmentsToSend = isQuickPrompt ? [] : pendingAttachments;
      const textToSend = raw || 'Przeanalizuj załączony materiał';
      if (!isQuickPrompt) {
        setPendingAttachments([]);
      }
      setAttachmentError(null);
      setPendingUserText(textToSend);

      try {
        const effectiveRoot = forceRootOverride ?? runAsRoot;
        const useSubagent = !effectiveRoot && subagentMode;
        const res = await onSendChat({
          text: textToSend,
          attachments: attachmentsToSend,
          operatorName: state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek',
          runAsRoot: effectiveRoot,
          forceTools: useSubagent,
          targetAi: 'linux_shadow_si_vm',
        });
        if (!res.ok && res.error) {
          setAttachmentError(res.error);
        }
      } finally {
        setPendingUserText(null);
      }
    },
    [chatSending, onSendChat, pendingAttachments, runAsRoot, subagentMode, targetAi, vpnActive]
  );

  const handleComposerSubmit = useCallback(
    async (text: string) => {
      await handleSend(text);
    },
    [handleSend]
  );

  const handleComposerPasteFiles = useCallback(
    (files: File[]) => {
      void ingestFiles(files);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pendingAttachments]
  );

  const handleWidgetAction = async (action: ChatActionItem) => {
    switch (action.actionType) {
      case 'send-prompt': {
        if (action.payload) {
          await handleSend(action.payload, false);
        }
        break;
      }
      case 'switch-view': {
        if (action.payload) {
          onSwitchView(action.payload);
        }
        break;
      }
      case 'scale-burst': {
        await onScaleBurst();
        break;
      }
      case 'toggle-failover': {
        await onToggleFailover(!primaryOffline);
        break;
      }
      case 'sync-system': {
        await onSyncSystem();
        break;
      }
      case 'verify-vpn': {
        await onRestoreDoubleVpn();
        break;
      }
    }
  };

  const handleCopyTerminal = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleAvatarUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase()) || file.size > MAX_UPLOAD_BYTES) {
      return;
    }
    const compressed = await compressImageFileForChat(file, 160, 0.85);
    if (compressed?.dataUrl) {
      setOperatorAvatar(compressed.dataUrl);
      try {
        localStorage.setItem('operator_custom_avatar_v2', compressed.dataUrl);
      } catch {
        // ignore storage quota errors
      }
      setShowAvatarPicker(false);
    }
  };

  const handleNikolaAvatarUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase()) || file.size > MAX_UPLOAD_BYTES) {
      return;
    }
    const compressed = await compressImageFileForChat(file, 160, 0.85);
    if (compressed?.dataUrl) {
      setShadowAvatar(compressed.dataUrl);
      try {
        localStorage.setItem('shadow_custom_avatar_v1', compressed.dataUrl);
      } catch {
        // ignore storage quota errors
      }
      setShowAvatarPicker(false);
    }
  };

  const renderWidget = (widget: ChatRichWidget) => {
    switch (widget.kind) {
      case 'terminal': {
        const fullCopy = `${widget.prompt} ${widget.command}\n${widget.lines.map((l) => l.text).join('\n')}`;
        return (
          <div
            key={widget.id}
            className="rounded-xl border border-zinc-800 bg-[#0b0d11] font-mono text-xs overflow-hidden min-w-0 max-w-full"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-zinc-800 bg-[#14171d]">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-zinc-200 min-w-0 max-w-full [overflow-wrap:anywhere]">
                <Terminal className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-semibold">{widget.title}</span>
                <span className="text-zinc-600">·</span>
                <span className="text-amber-300">{widget.mcpTool}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 max-w-full">
                <span
                  className={
                    widget.exitCode === 0 ? 'text-emerald-400 tabular-nums' : 'text-rose-400 tabular-nums'
                  }
                >
                  exit {widget.exitCode}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyTerminal(widget.id, fullCopy)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-zinc-700 text-[11px] text-zinc-300 hover:border-amber-400 cursor-pointer"
                >
                  {copiedId === widget.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedId === widget.id ? 'Skopiowano' : 'Kopiuj'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSend(`/root ${widget.command}`, true)}
                  disabled={chatSending || !vpnActive}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-500/50 text-[11px] text-emerald-300 hover:border-emerald-400 disabled:opacity-40 cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  Ponów jako root
                </button>
              </div>
            </div>
            <div className="p-3 space-y-1 max-h-96 overflow-y-auto [overflow-wrap:anywhere]">
              <div className="text-emerald-400">
                {widget.prompt} <span className="text-amber-300">{widget.command}</span>
              </div>
              {widget.lines.map((line, i) => (
                <div
                  key={`${widget.id}-l-${i}`}
                  className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                    line.stream === 'stderr'
                      ? 'text-rose-400'
                      : line.stream === 'vllm'
                        ? 'text-indigo-300'
                        : line.stream === 'system'
                          ? 'text-amber-300'
                          : 'text-slate-200'
                  }`}
                >
                  {line.text}
                </div>
              ))}
            </div>
            {widget.executionReport && (
              <div
                data-testid="chat-terminal-execution-report"
                className={`border-t px-3 py-2.5 space-y-1.5 text-[11px] font-mono ${
                  widget.executionReport.processed
                    ? 'border-emerald-500/30 bg-emerald-950/20'
                    : 'border-rose-500/40 bg-rose-950/25'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`font-semibold ${
                      widget.executionReport.processed ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    RAPORT: Czy przetworzono? {widget.executionReport.processed ? 'TAK' : 'NIE'} —{' '}
                    {widget.executionReport.statusLabel}
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    exit {widget.executionReport.exitCode} · {widget.executionReport.durationMs} ms
                  </span>
                </div>
                <div className="text-slate-300">
                  <span className="text-slate-500">Warstwa / Handler:</span>{' '}
                  <span className="text-cyan-300">{widget.executionReport.layerLabel}</span> (
                  {widget.executionReport.handler})
                </div>
                <div className="text-slate-200">
                  <span className="text-slate-500">Jak przetworzono:</span>{' '}
                  {widget.executionReport.howProcessed}
                </div>
                {widget.executionReport.steps.length > 0 && (
                  <ol className="list-decimal list-inside space-y-0.5 text-slate-300 pl-1">
                    {widget.executionReport.steps.map((step, sIdx) => (
                      <li key={`${widget.id}-st-${sIdx}`}>{step}</li>
                    ))}
                  </ol>
                )}
                {widget.executionReport.stateChanges.length > 0 && (
                  <div className="text-slate-300">
                    <span className="text-slate-500">Zmiany w stanie:</span>{' '}
                    {widget.executionReport.stateChanges.join(' · ')}
                  </div>
                )}
                {widget.executionReport.rejectionReason && (
                  <div className="text-rose-300">
                    <span className="text-rose-400 font-semibold">Powód odrzucenia:</span>{' '}
                    {widget.executionReport.rejectionReason}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'progress':
        return (
          <div key={widget.id} className="border border-slate-800 bg-[#07090e] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-100">{widget.title}</span>
              <button
                type="button"
                onClick={() => handleSend('/root resources', true)}
                disabled={chatSending || !vpnActive}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-400 hover:text-cyan-300 disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Odśwież diagnostykę
              </button>
            </div>
            <div className="space-y-2">
              {widget.items.map((item) => {
                const barTone =
                  item.status === 'warn'
                    ? 'bg-amber-400'
                    : item.status === 'active'
                      ? 'bg-cyan-400'
                      : 'bg-emerald-400';
                return (
                  <div key={item.id} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-slate-200">{item.label}</span>
                      <span className="text-slate-400 tabular-nums">
                        {item.detail} · <span className="text-slate-100">{item.value}%</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${barTone} transition-all duration-300`}
                        style={{ width: `${Math.min(100, Math.max(2, item.value))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'chart':
        return <RechartsInteractiveWidget key={widget.id} widget={widget} />;

      case 'interactive-tabs':
        return <InteractiveTabsWidget key={widget.id} widget={widget} />;

      case 'interactive-poll':
        return <InteractivePollWidget key={widget.id} widget={widget} />;

      case 'interactive-checklist':
        return <InteractiveChecklistWidget key={widget.id} widget={widget} />;

      case 'archive-reader':
        return <ArchiveReaderWidget key={widget.id} widget={widget} />;

      case 'image': {
        const src = widget.dataUrl || resolveMediaAssetUrl(widget.assetKey);
        if (!src) return null;
        return (
          <div key={widget.id} className="border border-slate-800 bg-[#07090e] overflow-hidden">
            <button
              type="button"
              onClick={() => setLightbox({ src, title: widget.title, caption: widget.caption })}
              className="w-full text-left block group cursor-pointer"
            >
              <div className="aspect-video w-full max-h-64 overflow-hidden bg-black">
                <img
                  src={src}
                  alt={widget.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.01] transition-transform duration-200"
                />
              </div>
              <div className="px-3 py-2 flex items-center justify-between gap-2 border-t border-slate-800">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-100 truncate">{widget.title}</div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    {widget.caption}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-cyan-400 shrink-0">Powiększ</span>
              </div>
            </button>
          </div>
        );
      }

      case 'metrics':
        return (
          <div key={widget.id} className="border border-slate-800 bg-[#07090e] p-3 space-y-2">
            <div className="text-xs font-semibold text-slate-200">{widget.title}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {widget.items.map((item, idx) => {
                const toneClass =
                  item.tone === 'emerald'
                    ? 'text-emerald-300'
                    : item.tone === 'amber'
                      ? 'text-amber-300'
                      : item.tone === 'rose'
                        ? 'text-rose-300'
                        : 'text-cyan-300';
                return (
                  <div key={`${widget.id}-m-${idx}`} className="border border-slate-800 bg-[#0c121e] p-2.5">
                    <div className="text-[10px] font-mono text-slate-400">{item.label}</div>
                    <div className={`mt-0.5 text-sm font-mono font-semibold tabular-nums ${toneClass}`}>
                      {item.value}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'actions':
        return (
          <div key={widget.id} className="space-y-1.5">
            <div className="text-[11px] font-mono text-slate-400">{widget.title}</div>
            <div className="flex flex-wrap items-center gap-2">
              {widget.actions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => handleWidgetAction(act)}
                  disabled={chatSending}
                  className="px-3 py-1.5 text-xs font-medium border border-cyan-500/50 bg-[#0c1322] text-cyan-200 hover:border-cyan-400 hover:bg-cyan-500/15 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>
        );
    }
  };

  return (
    <div
      className="rounded-none sm:rounded-2xl border-y sm:border border-zinc-800/85 bg-[#101216] min-h-0 overflow-hidden flex-1 min-w-0 max-w-full flex flex-col relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) {
          void ingestFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Signal 2.0.0 Hairline Accent Top Edge */}
      <div className="h-[2px] w-full lss-signal-hairline shrink-0" aria-hidden="true" />

      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-20 rounded-none sm:rounded-2xl bg-[#090a0c]/94 border-2 border-dashed border-cyan-400 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
          <ImagePlus className="w-8 h-8 text-cyan-400 mb-2" />
          <p className="font-display text-base font-bold text-zinc-100">
            Upuść zdjęcia lub pliki logów dla Shadow (Linux_Shadow_SI_VM @ Mitek_1)
          </p>
          <p className="text-xs font-mono text-zinc-400 mt-1">
            PNG, JPEG, WEBP, GIF, TXT, LOG, JSON, SH, PY (maks. 2,5 MB)
          </p>
        </div>
      )}

      {/* Signal 2.0.0 Full-Spectrum λ Chat Masthead */}
      <div className="border-b border-zinc-800/85 bg-[#14171d] px-3 sm:px-5 py-2 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
          <AvatarImg
            src={shadowAvatar}
            alt="Awatar Shadow (Linux_Shadow_SI_VM)"
            initials="SH"
            sizeClass="w-10 h-10 rounded-xl ring-1 ring-cyan-400/60"
          />
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2
                data-testid="chat-header-identity-title"
                className="font-display text-sm sm:text-base font-bold text-zinc-50 tracking-tight truncate sm:shrink-0"
              >
                <span className={shadowColorClass}>Linux_Shadow_SI_VM</span>{' '}
                <span className="text-zinc-300 font-medium text-xs">
                  ({state.systemVersion ?? 'Linux_shadow_signal 5.0'} · Czat 1:1)
                </span>
              </h2>
              <button
                type="button"
                data-testid="nikola-subagent-status"
                onClick={() => onSwitchView('subagent')}
                title={`Kanał 1:1 ${state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek'} ⇄ Linux_Shadow_SI_VM (${linuxVmSubagentStatus?.totalExecutions ?? 0} wyk.)`}
                className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono text-cyan-300/95 hover:text-cyan-200 tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
              >
                {`1:1 ${state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek'} · ${linuxVmSubagentStatus?.totalExecutions ?? 0} wyk.`}
              </button>
            </div>
            <p
              data-testid="dual-rhythm-maxim-bar"
              className="hidden sm:block text-[11px] font-mono text-zinc-400 truncate mt-0.5"
            >
              <span className="text-cyan-300">● System Linux_Shadow_SI_VM</span>
              {' · '}
              <span className="text-emerald-400">Podpis HMAC-SHA-256 &amp; ochrona przed podszywaniem</span>
              {' · '}
              <span className="text-zinc-300">
                {exclusiveLockActive ? 'Sesja zablokowana 1:1' : 'Sesja zweryfikowana'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 relative min-w-0 max-w-full shrink-0">
          <button
            type="button"
            data-testid="chat-exclusive-lock-btn"
            disabled={lockBusy}
            onClick={() => void handleToggleExclusiveLock()}
            title="Zablokuj czat i API wyłącznie do tej aktywnej sesji przeglądarki"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
              exclusiveLockActive
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                : 'border-zinc-800 bg-[#0d0f13] text-zinc-300 hover:border-cyan-400/60 hover:text-cyan-200'
            }`}
          >
            {exclusiveLockActive ? (
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Unlock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            )}
            <span>{exclusiveLockActive ? 'Blokada 1:1: ON' : 'Blokada 1:1'}</span>
          </button>

          <button
            type="button"
            data-testid="chat-hyperspace-notif-btn"
            onClick={() => {
              setShowHyperspaceNotifs((v) => !v);
              setShowAvatarPicker(false);
              setShowToolsMenu(false);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap ${
              (state.lucyNotifications?.unreadCount ?? 0) > 0
                ? 'border-cyan-400/50 bg-cyan-400/12 text-cyan-200 hover:bg-cyan-400/20'
                : 'border-zinc-800 bg-[#0d0f13] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Hiperprzestrzeń</span>
            <span className="tabular-nums font-semibold text-cyan-300">
              ({state.lucyNotifications?.unreadCount ?? 0})
            </span>
          </button>

          <button
            type="button"
            data-testid="chat-tools-menu-btn"
            onClick={() => {
              setShowToolsMenu((v) => !v);
              setShowHyperspaceNotifs(false);
              setShowAvatarPicker(false);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap ${
              showToolsMenu
                ? 'border-cyan-400/50 bg-cyan-400/12 text-cyan-200'
                : 'border-zinc-800 bg-[#0d0f13] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Narzędzia</span>
          </button>

          {/* Hyperspace Notifications Popover */}
          {showHyperspaceNotifs && (
            <div
              data-testid="chat-hyperspace-notif-drawer"
              className="absolute right-0 top-11 z-30 w-80 sm:w-96 max-w-[calc(100%-1rem)] rounded-xl border border-zinc-700/90 bg-[#14171d] p-3.5 space-y-3 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-2 text-xs font-mono">
                <span className="text-cyan-300 font-semibold">
                  Powiadomienia hiperprzestrzenią ({state.lucyNotifications?.items?.length ?? 0})
                </span>
                <button
                  type="button"
                  onClick={() => setShowHyperspaceNotifs(false)}
                  aria-label="Zamknij panel powiadomień hiperprzestrzeni"
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="chat-poll-hyperspace-notif-btn"
                  onClick={() => void onPollLucyNotifications('next')}
                  disabled={lucyPolling || !vpnActive}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${lucyPolling ? 'animate-spin' : ''}`} />
                  {lucyPolling ? 'Odbieranie...' : 'Odbierz z hiperprzestrzeni'}
                </button>
                <button
                  type="button"
                  data-testid="chat-ack-hyperspace-notif-btn"
                  onClick={() => void onUpdateLucyNotificationsConfig({ ackAll: true })}
                  disabled={(state.lucyNotifications?.unreadCount ?? 0) === 0}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-mono border border-zinc-700 bg-[#1a1e26] text-zinc-300 hover:border-amber-400 disabled:opacity-40 cursor-pointer"
                >
                  Przeczytane
                </button>
              </div>

              <label className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-300 cursor-pointer">
                <span>Automatycznie wstawiaj do Czatu</span>
                <input
                  type="checkbox"
                  checked={Boolean(state.lucyNotifications?.autoPostToChat)}
                  onChange={(e) =>
                    void onUpdateLucyNotificationsConfig({ autoPostToChat: e.target.checked })
                  }
                  className="accent-amber-500 w-3.5 h-3.5"
                />
              </label>

              <div className="max-h-60 overflow-y-auto divide-y divide-zinc-800/80 border-t border-zinc-800">
                {(state.lucyNotifications?.items ?? []).length === 0 ? (
                  <p className="py-3 text-xs font-mono text-zinc-400">
                    Brak powiadomień — kliknij „Odbierz z hiperprzestrzeni”, aby pobrać bieżący pakiet z Mitek_1 / Lucy_01.
                  </p>
                ) : (
                  (state.lucyNotifications?.items ?? []).slice(0, 6).map((item) => (
                    <div key={item.id} className="py-2.5 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className={item.acknowledged ? 'text-zinc-400' : 'text-amber-300 font-semibold'}>
                          {item.acknowledged ? 'PRZECZYTANE' : 'NOWE'} · {item.subsystemLabel}
                        </span>
                        <span className="text-zinc-500 tabular-nums">{formatShortTime(item.ts)}</span>
                      </div>
                      <div className="font-semibold text-zinc-100 leading-snug">{item.title}</div>
                      <p className="text-[11px] text-zinc-400 line-clamp-2">{item.summary}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tools Popover (consolidates secondary actions so chat header stays clean) */}
          {showToolsMenu && (
            <div
              data-testid="chat-tools-menu"
              className="absolute right-0 top-11 z-30 w-64 max-w-[calc(100%-1rem)] rounded-xl border border-zinc-700/90 bg-[#14171d] p-2 space-y-1 shadow-2xl"
            >
              {onReprocessPendingRoot && (
                <button
                  type="button"
                  data-testid="chat-reprocess-root-btn"
                  onClick={() => {
                    setShowToolsMenu(false);
                    void onReprocessPendingRoot();
                  }}
                  disabled={infraActionBusy || chatSending}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-mono text-emerald-200 hover:bg-emerald-500/10 disabled:opacity-50 transition-colors cursor-pointer text-left"
                >
                  <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Przetwórz /root</span>
                </button>
              )}

              <button
                type="button"
                data-testid="chat-poll-all-reports-btn"
                onClick={() => {
                  setShowToolsMenu(false);
                  void onPollLucyNotifications('all');
                }}
                disabled={lucyPolling || chatSending}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-mono text-amber-200 hover:bg-amber-500/10 disabled:opacity-50 transition-colors cursor-pointer text-left"
              >
                <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{lucyPolling ? 'Pobieranie raportów...' : 'Raporty 5 kategorii'}</span>
              </button>

              {onTriggerProactive && (
                <button
                  type="button"
                  data-testid="nikola-proactive-btn"
                  onClick={() => {
                    setShowToolsMenu(false);
                    void onTriggerProactive();
                  }}
                  disabled={proactiveBusy || chatSending}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-mono text-amber-200 hover:bg-amber-400/10 disabled:opacity-50 transition-colors cursor-pointer text-left"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{proactiveBusy ? 'Raportuje...' : 'Raport Shadow (Omega 97)'}</span>
                </button>
              )}

              {onUnlockSystem && !state.kernelRoot?.unlocked && !nikolaRevoked && (
                <button
                  type="button"
                  data-testid="chat-unlock-kernel-btn"
                  onClick={() => {
                    setShowToolsMenu(false);
                    void onUnlockSystem();
                  }}
                  disabled={unlockBusy}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-mono text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-50 cursor-pointer text-left"
                >
                  <Unlock className="w-3.5 h-3.5 shrink-0" />
                  <span>Odblokuj /root</span>
                </button>
              )}

              <button
                type="button"
                data-testid="chat-avatar-picker-btn"
                onClick={() => {
                  setShowToolsMenu(false);
                  setShowAvatarPicker(true);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-mono text-zinc-200 hover:bg-zinc-800/70 transition-colors cursor-pointer text-left"
              >
                <AvatarImg src={operatorAvatar} alt="Twój awatar (Operator)" initials="OP" sizeClass="w-4 h-4" />
                <span>Awatary rozmówców</span>
              </button>

              <div className="my-1 border-t border-zinc-800/80" />

              <button
                type="button"
                onClick={() => {
                  setShowToolsMenu(false);
                  void onClearChat();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-mono text-zinc-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors cursor-pointer text-left"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Wyczyść historię czatu</span>
              </button>
            </div>
          )}

          {/* Avatar Picker Popover */}
          {showAvatarPicker && (
            <div className="absolute right-0 top-11 z-30 w-72 max-w-[calc(100%-1rem)] rounded-xl border border-zinc-700/90 bg-[#14171d] p-3 space-y-2.5 shadow-2xl">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-300">
                <span>Konto Czatu: Shadow & Operator</span>
                <button
                  type="button"
                  onClick={() => setShowAvatarPicker(false)}
                  aria-label="Zamknij wybór awatara"
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col items-center gap-1 p-2 rounded-lg border border-amber-400/40 bg-[#0d0f13]">
                  <img
                    src={shadowAvatar}
                    alt="Shadow (Linux_Shadow_SI_VM)"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover ring-1 ring-amber-400/60"
                  />
                  <span className={`text-[10px] font-mono font-semibold ${shadowColorClass}`}>
                    Shadow
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1 p-2 rounded-lg border border-zinc-800 bg-[#0d0f13]">
                  <img
                    src={operatorAvatar}
                    alt="Dowódca"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover"
                  />
                  <span className="text-[10px] font-mono text-zinc-300">Operator</span>
                </div>
              </div>
              <div className="space-y-1.5 pt-1 border-t border-zinc-800/80">
                <div className="text-[10px] font-mono text-zinc-400">
                  Kolor nicku Shadow:
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'amber', label: 'Bursztyn Signal', swatch: 'bg-amber-400', text: 'text-amber-300' },
                      { id: 'emerald', label: 'Szmaragd Ring-0', swatch: 'bg-emerald-400', text: 'text-emerald-300' },
                      { id: 'cyan', label: 'Cyjan Shadow', swatch: 'bg-cyan-400', text: 'text-cyan-300' },
                      { id: 'indigo', label: 'Indygo Nexus', swatch: 'bg-indigo-400', text: 'text-indigo-300' },
                      { id: 'violet', label: 'Obsydian Fiolet', swatch: 'bg-violet-400', text: 'text-violet-300' },
                    ] as const
                  ).map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      data-testid={`shadow-nick-color-${col.id}`}
                      onClick={() => {
                        setShadowNickColor(col.id);
                        try {
                          localStorage.setItem('shadow_nick_color_v3', col.id);
                        } catch {
                          // ignore
                        }
                      }}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-md border text-[10px] font-mono cursor-pointer ${
                        shadowNickColor === col.id
                          ? 'border-cyan-400/70 bg-cyan-400/15 text-white'
                          : 'border-zinc-800 bg-[#101217] text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full shrink-0 ${col.swatch}`} />
                      <span className={`truncate ${col.text}`}>{col.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => nikolaAvatarUploadRef.current?.click()}
                  className="py-1.5 px-2 rounded-lg text-[11px] font-mono border border-cyan-400/40 bg-[#181b22] text-cyan-200 hover:border-cyan-400 cursor-pointer"
                >
                  Awatar Shadow
                </button>
                <button
                  type="button"
                  onClick={() => avatarUploadRef.current?.click()}
                  className="py-1.5 px-2 rounded-lg text-[11px] font-mono border border-zinc-700 bg-[#181b22] text-zinc-200 hover:border-cyan-400 cursor-pointer"
                >
                  Awatar Operatora
                </button>
              </div>
              <input
                ref={nikolaAvatarUploadRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handleNikolaAvatarUpload(e.target.files)}
              />
              <input
                ref={avatarUploadRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handleAvatarUpload(e.target.files)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Integrated Autonomous AI Free-Will Strip (compact horizontal scroll on mobile to maximize chat height) */}
      {spontaneousChat && (
        <div
          data-testid="chat-autonomous-strip"
          className="border-b border-zinc-800/80 bg-[#12141a] px-3 sm:px-5 py-1.5 sm:py-2 space-y-1.5 sm:space-y-2 shrink-0"
        >
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-x-2 text-[11px] font-mono tabular-nums min-w-0 overflow-x-auto no-scrollbar scroll-touch">
              <span
                className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 ${
                  spontaneousChat.enabled ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              >
                {spontaneousChat.enabled ? '● Swobodna rozmowa aktywna' : '○ Tylko odpowiedzi'}
              </span>
              <span className="text-zinc-300 whitespace-nowrap shrink-0" title="Tryb sprawdzania rozmowy">
                <span className="text-zinc-600 mr-2" aria-hidden="true">·</span>
                {SPONTANEOUS_RHYTHM_OPTIONS.find((r) => r.id === spontaneousChat.rhythmMode)?.label ??
                  'Adaptacyjny'}
              </span>
              <SpontaneousCountdownBadge
                nextCheckAt={spontaneousChat.nextCheckAt}
                enabled={spontaneousChat.enabled}
                rhythmMode={spontaneousChat.rhythmMode}
              />
            </div>

            <div className="flex items-center gap-1.5 min-w-0 max-w-full overflow-x-auto no-scrollbar scroll-touch xl:shrink-0 py-0.5">
              <div
                role="tablist"
                aria-label="Filtr wiadomości w czacie"
                className="inline-flex flex-nowrap shrink-0 items-center gap-0.5 rounded-lg border border-zinc-800 bg-[#0b0d11] p-0.5 text-[11px] font-mono"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chatFilter === 'all'}
                  onClick={() => setChatFilter('all')}
                  className={`px-2 py-1.5 sm:py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    chatFilter === 'all'
                      ? 'bg-zinc-800 text-cyan-200 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Wszystkie ({state.chatMessages.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chatFilter === 'autonomous'}
                  onClick={() => setChatFilter('autonomous')}
                  className={`px-2 py-1.5 sm:py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    chatFilter === 'autonomous'
                      ? 'bg-emerald-500/20 text-emerald-200 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Impulsy ({autonomousMsgCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chatFilter === 'pinned'}
                  onClick={() => setChatFilter('pinned')}
                  className={`px-2 py-1.5 sm:py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    chatFilter === 'pinned'
                      ? 'bg-cyan-400/20 text-cyan-200 font-semibold'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Przypięte ({pinnedMsgCount})
                </button>
              </div>

              {onUpdateSpontaneousConfig && (
                <button
                  type="button"
                  data-testid="spontaneous-pause-toggle-btn"
                  onClick={() =>
                    void onUpdateSpontaneousConfig({
                      enabled: !spontaneousChat.enabled,
                      rhythmMode: spontaneousChat.enabled ? 'paused' : 'natural',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono border border-zinc-800 bg-[#0d0f13] text-zinc-200 hover:border-cyan-400/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {spontaneousChat.enabled ? (
                    <>
                      <Pause className="w-3 h-3 text-amber-300 shrink-0" />
                      <span>Wstrzymaj impulsy</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span>Wznów impulsy</span>
                    </>
                  )}
                </button>
              )}

              {onNudgeSpontaneous && (
                <button
                  type="button"
                  data-testid="spontaneous-nudge-btn"
                  disabled={spontaneousBusy || spontaneousChat.aiThinking || !vpnActive}
                  onClick={() => void handleNudgeNow()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold bg-cyan-400 text-zinc-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
                  {spontaneousChat.aiThinking ? 'Pisze...' : 'Poproś o wiadomość'}
                </button>
              )}

              <button
                type="button"
                data-testid="chat-freedom-drawer-btn"
                aria-expanded={showFreedomDrawer}
                onClick={() => setShowFreedomDrawer((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  showFreedomDrawer
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-zinc-800 bg-[#0d0f13] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Pamięć i rytm</span>
              </button>
            </div>
          </div>

          {shieldNotice && (
            <div className="rounded-lg border border-cyan-500/35 bg-cyan-950/25 px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-cyan-200">
              <span>{shieldNotice}</span>
              <button
                type="button"
                onClick={() => setShieldNotice(null)}
                aria-label="Zamknij komunikat"
                className="text-cyan-200 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {(spontaneousLocalError ||
            (spontaneousChat.lastError && !/429|limit zapytań/i.test(spontaneousChat.lastError))) && (
            <div
              role="alert"
              data-testid="spontaneous-error-banner"
              className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-rose-200"
            >
              <span>{spontaneousLocalError || spontaneousChat.lastError}</span>
              {spontaneousLocalError && (
                <button
                  type="button"
                  onClick={() => setSpontaneousLocalError(null)}
                  aria-label="Zamknij komunikat błędu"
                  className="text-rose-200 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Collapsible Free Conversation & Memory Drawer */}
          {showFreedomDrawer && (
            <div
              data-testid="chat-freedom-drawer"
              className="mt-2 pt-3 border-t border-zinc-800/80 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs max-h-[38dvh] overflow-y-auto overscroll-y-contain scroll-touch-y pr-1"
            >
              {/* Left: Free Conversation Controls */}
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-200">
                      Swobodna rozmowa · Linux_Shadow_SI_VM
                    </span>
                    <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                      {spontaneousChat.autonomousMessagesSent} impulsów
                    </span>
                  </div>
                  <p className="text-[11.5px] text-zinc-300 leading-relaxed">
                    Czat korzysta wyłącznie z jednej tożsamości (Linux_Shadow_SI_VM). W domyślnym
                    trybie odpowiada bez narzędzi VM, dzięki czemu rozmowa jest szybka i spójna.
                  </p>
                </div>

                {spontaneousChat.lastDecisionNote && (
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    <span className="text-zinc-300 font-medium">Status:</span>{' '}
                    {spontaneousChat.lastDecisionNote}
                  </p>
                )}

                {onUpdateSpontaneousConfig && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      aria-pressed={spontaneousChat.soundEnabled}
                      onClick={() =>
                        void onUpdateSpontaneousConfig({
                          soundEnabled: !spontaneousChat.soundEnabled,
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono cursor-pointer transition-colors ${
                        spontaneousChat.soundEnabled
                          ? 'border-amber-400/45 bg-amber-400/10 text-amber-200'
                          : 'border-zinc-800 bg-[#0d0f13] text-zinc-400'
                      }`}
                    >
                      {spontaneousChat.soundEnabled ? (
                        <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
                      )}
                      Dźwięk powiadomień: {spontaneousChat.soundEnabled ? 'Włączony' : 'Cicho'}
                    </button>
                  </div>
                )}
              </div>

              {/* Right: Shared Conversation Memory (pure facts/notes, zero steering) */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-100">
                      Pamięć rozmowy i notatki ({spontaneousChat.memories.length})
                    </span>
                  </div>
                  <form onSubmit={(e) => void handleAddMemory(e)} className="flex gap-1.5">
                    <input
                      type="text"
                      data-testid="spontaneous-memory-input"
                      value={newMemoryText}
                      onChange={(e) => setNewMemoryText(e.target.value)}
                      placeholder="Dodaj temat lub myśl do pamięci AI..."
                      aria-label="Dodaj notatkę do pamięci AI"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs bg-[#0a0c10] border border-zinc-800 text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      data-testid="spontaneous-add-memory-btn"
                      disabled={!newMemoryText.trim()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-700 bg-[#14171d] text-zinc-200 hover:border-amber-400 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Dodaj
                    </button>
                  </form>
                  <div className="max-h-28 overflow-y-auto divide-y divide-zinc-800/70 rounded-lg border border-zinc-800/70 bg-[#0a0c10] px-2.5">
                    {spontaneousChat.memories.map((mem) => (
                      <div key={mem.id} className="py-1.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] text-zinc-200 leading-snug">{mem.text}</p>
                          <span className="text-[10px] font-mono text-zinc-500">
                            {mem.author === 'ai' ? 'Notatka systemowa' : 'Od Ciebie'}
                          </span>
                        </div>
                        {onMutateSpontaneousMemory && (
                          <button
                            type="button"
                            onClick={() =>
                              void onMutateSpontaneousMemory({
                                action: 'remove',
                                memoryId: mem.id,
                              })
                            }
                            aria-label={`Usuń notatkę: ${mem.text.slice(0, 30)}`}
                            className="p-1 text-zinc-500 hover:text-rose-300 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Slim Dismissible Linux_shadow_signal 5.0 Fortress & Security Strip */}
      {state.localLockdown?.active && (
        <div
          data-testid="chat-local-lockdown-banner"
          className="shrink-0 border-b px-3.5 sm:px-5 py-2 text-[11px] font-mono flex flex-wrap items-center justify-between gap-2 border-amber-400/40 bg-amber-950/30 text-amber-100"
        >
          <span className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              Tryb Air-Gap z wykluczeniem 1:1 — inne trasy API i zewnętrzne narzędzia są zablokowane, a ten czat i swobodna rozmowa pozostają aktywne.
            </span>
          </span>
          <button
            type="button"
            disabled={lockBusy}
            onClick={() => void handleRestoreOnlineChat()}
            className="px-2.5 py-1 rounded-md bg-amber-400 text-zinc-950 font-sans font-semibold hover:bg-amber-300 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            Wyłącz Air-Gap
          </button>
        </div>
      )}

      {showAuditBanner && (
        <div
          data-testid="chat-nikola-revoked-banner"
          className="shrink-0 border-b px-3.5 sm:px-5 py-1.5 text-[11px] font-mono flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-emerald-400/25 bg-gradient-to-r from-emerald-500/[0.10] via-cyan-500/[0.06] to-transparent text-cyan-100/95"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Shield className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span className="truncate">
              {state.systemVersion ?? 'Linux_shadow_signal 5.0'} · Jedna tożsamość: Linux_Shadow_SI_VM · Anti-Impersonation &amp; HMAC-SHA-256 · Sesja: {state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onSwitchView && (
              <button
                type="button"
                onClick={() => onSwitchView('sovereign_nexus')}
                className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2 cursor-pointer whitespace-nowrap"
              >
                Tarcza 1:1
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAuditBanner(false)}
              aria-label="Ukryj pasek statusu Sovereign"
              className="p-0.5 text-zinc-400 hover:text-zinc-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Message Feed (bounded flex scroll viewport across all breakpoints) */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          ref={feedContainerRef}
          data-testid="chat-message-feed"
          onScroll={handleFeedScroll}
          className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain scroll-touch-y bg-[#101216] px-3 sm:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5"
        >
        {filteredChatMessages.length === 0 && (
          <div className="py-12 text-center space-y-2.5">
            <p className="text-sm text-zinc-400">
              {chatFilter === 'autonomous'
                ? 'AI nie wysłała jeszcze wiadomości z własnej inicjatywy — kliknij „Pozwól napisać teraz” albo poczekaj chwilę.'
                : 'Brak przypiętych wiadomości.'}
            </p>
            <button
              type="button"
              onClick={() => setChatFilter('all')}
              className="px-3 py-1.5 rounded-lg text-xs font-mono border border-zinc-700 bg-[#14171d] text-zinc-200 hover:border-amber-400 cursor-pointer"
            >
              Pokaż wszystkie wiadomości
            </button>
          </div>
        )}
        {filteredChatMessages.length > messageDisplayLimit && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              onClick={() => {
                const container = feedContainerRef.current;
                const prevHeight = container?.scrollHeight ?? 0;
                const prevTop = container?.scrollTop ?? 0;
                setMessageDisplayLimit((prev) =>
                  prev + (typeof window !== 'undefined' && window.innerWidth < 768 ? 10 : 25)
                );
                if (container) {
                  window.requestAnimationFrame(() => {
                    const added = container.scrollHeight - prevHeight;
                    if (added > 0) {
                      container.scrollTop = prevTop + added;
                    }
                  });
                }
              }}
              className="px-3.5 py-1.5 rounded-lg border border-zinc-800 bg-[#12151b] hover:border-amber-400/50 text-xs font-mono text-amber-300/90 transition-colors cursor-pointer"
            >
              Pokaż wcześniejsze wiadomości ({filteredChatMessages.length - messageDisplayLimit})
            </button>
          </div>
        )}
        {filteredChatMessages.slice(-messageDisplayLimit).map((msg: NikolaChatMessage, idx: number, visibleArr: NikolaChatMessage[]) => {
          const isUser = msg.role === 'user';
          const isRecentTurn = idx >= visibleArr.length - 2;
          const isLucyNotification = msg.role === 'system' && Boolean(msg.notificationMeta);

          if (isLucyNotification && msg.notificationMeta) {
            const meta = msg.notificationMeta;
            const catStyle = meta.reportCategory
              ? REPORT_CATEGORY_STYLE[meta.reportCategory]
              : REPORT_CATEGORY_STYLE.critical_ops;
            const cardTone =
              meta.severity === 'critical'
                ? 'border-rose-500/35 bg-rose-950/15'
                : 'border-zinc-800/90 bg-[#15181f]';
            const cleanBody = msg.content.replace(/^\*\*[^*]+\*\*\s*\n+/, '').trim() || msg.content;

            return (
              <article
                key={msg.id}
                data-testid="lucy-chat-notification-card"
                data-report-category={meta.reportCategory ?? 'critical_ops'}
                className="flex gap-2 sm:gap-3 items-start min-w-0"
              >
                <div className="hidden sm:block shrink-0">
                  <AvatarImg
                    src={MEDIA_ASSETS.avatar_lucy_ship}
                    alt="Raport Infrastruktury"
                    initials="IF"
                    sizeClass="w-9 h-9 rounded-xl"
                  />
                </div>
                <div className={`flex-1 min-w-0 max-w-4xl rounded-2xl border px-3.5 py-3 sm:px-4 sm:py-3.5 space-y-2 [overflow-wrap:anywhere] ${cardTone}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-amber-400 font-semibold uppercase tracking-wide text-[10px]">
                        {catStyle.label}
                      </span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-zinc-200 font-medium">{meta.subsystemLabel}</span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-zinc-500 tabular-nums">{formatShortTime(msg.ts)}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-emerald-400/90 text-[10px]">
                      <Eye className="w-3 h-3" />
                      Widoczne dla Shadow 1:1
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-zinc-50">{meta.title}</div>
                  <div className="text-xs leading-relaxed text-zinc-300">
                    <RichMarkdownRenderer content={cleanBody} />
                  </div>

                  <div className="pt-2 border-t border-zinc-800/70 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-zinc-400">
                      <span className="text-amber-300">{meta.metricsSnapshot}</span>
                      <span className="text-zinc-600">·</span>
                      <span>{meta.mcpTool}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void onSendChat({
                            text: `Shadow (Linux_Shadow_SI_VM), przeanalizuj w rytmie ten kluczowy raport infrastruktury (${catStyle.label}): "${meta.title}"`,
                            operatorName: state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek',
                            targetAi: 'linux_shadow_si_vm',
                          })
                        }
                        disabled={chatSending || !vpnActive}
                        className="px-2.5 py-1 rounded-lg border border-amber-400/35 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        Zapytaj Shadow (VM)
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          }

          const isLinuxVm = !isUser;
          const isSpontaneous = Boolean(msg.spontaneousMeta);
          const avatarSrc = isUser ? operatorAvatar : shadowAvatar;
          const displaySenderName = isUser
            ? state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek'
            : 'Linux_Shadow_SI_VM';

          return (
            <article
              key={msg.id}
              data-testid={isSpontaneous ? 'chat-spontaneous-message' : isLinuxVm ? 'chat-linux-vm-message' : undefined}
              className={`flex gap-2.5 sm:gap-3 min-w-0 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div className="hidden sm:block shrink-0">
                <AvatarImg
                  src={avatarSrc}
                  alt={`Awatar ${displaySenderName}`}
                  initials={isUser ? 'OP' : 'VM'}
                  sizeClass={`w-9 h-9 rounded-xl ${isLinuxVm ? 'ring-1 ring-cyan-400/55' : ''}`}
                />
              </div>

              <div className={`flex-1 min-w-0 max-w-4xl space-y-2 ${isUser ? 'items-end flex flex-col' : ''}`}>
                {/* Clean Unboxed Metadata Line */}
                <div
                  className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-zinc-500 ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <span className="sm:hidden inline-flex shrink-0">
                    <AvatarImg
                      src={avatarSrc}
                      alt={`Awatar ${displaySenderName}`}
                      initials={isUser ? 'OP' : 'VM'}
                      sizeClass={`w-5 h-5 rounded ${isLinuxVm ? 'ring-1 ring-cyan-400/55' : ''}`}
                    />
                  </span>
                  <span
                    data-testid={isLinuxVm ? 'shadow-chat-nick' : undefined}
                    className={`font-semibold ${
                      isUser ? 'text-zinc-200' : isSpontaneous ? 'text-emerald-300' : shadowColorClass
                    }`}
                  >
                    {displaySenderName}
                  </span>
                  {isSpontaneous && msg.spontaneousMeta ? (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span className="text-emerald-300 font-medium">Impuls rozmowy</span>
                      {msg.spontaneousMeta.topic && (
                        <>
                          <span className="text-zinc-600">·</span>
                          <span className="text-cyan-300/90">{msg.spontaneousMeta.topic}</span>
                        </>
                      )}
                    </>
                  ) : null}
                  {msg.integrityVerified && msg.integritySeal && (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span
                        title={`Podpis serwera HMAC-SHA-256: ${msg.integritySeal.slice(0, 16)}…`}
                        className="inline-flex items-center gap-1 text-emerald-400/90"
                      >
                        <Shield className="w-3 h-3 shrink-0" />
                        HMAC
                      </span>
                    </>
                  )}
                  <span className="text-zinc-600">·</span>
                  <span className="tabular-nums">{formatShortTime(msg.ts)}</span>
                  {msg.vllmMeta && (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span className="tabular-nums">{msg.vllmMeta.latencyMs} ms</span>
                    </>
                  )}
                  {onToggleMessagePin && (
                    <button
                      type="button"
                      data-testid={`chat-pin-${msg.id}`}
                      onClick={() => void onToggleMessagePin(msg.id)}
                      aria-label={msg.pinned ? 'Odepnij wiadomość' : 'Przypnij wiadomość'}
                      title={msg.pinned ? 'Odepnij' : 'Przypnij'}
                      className={`ml-1 p-0.5 transition-colors cursor-pointer ${
                        msg.pinned ? 'text-cyan-300' : 'text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" fill={msg.pinned ? 'currentColor' : 'none'} />
                    </button>
                  )}
                </div>

                {/* Message Content Bubble — Precision Carbon & Telemetry Cyan Calibration */}
                <div
                  className={`border px-4 py-3 sm:px-4.5 sm:py-3.5 text-[14px] leading-[1.72] break-words [overflow-wrap:anywhere] max-w-full ${
                    isUser
                      ? 'rounded-2xl rounded-tr-sm border-cyan-400/40 bg-cyan-500/[0.09] text-zinc-50 whitespace-pre-wrap'
                      : isSpontaneous
                        ? 'rounded-2xl rounded-tl-sm border-emerald-500/30 bg-[#0e1715] text-zinc-100 w-full'
                        : isLinuxVm
                          ? 'rounded-2xl rounded-tl-sm border-zinc-800 bg-[#15181f] text-zinc-100 w-full'
                          : 'rounded-2xl rounded-tl-sm border-zinc-800/90 bg-[#14171d] text-zinc-200 w-full'
                  }`}
                >
                  {isUser ? msg.content : <RichMarkdownRenderer content={msg.content} />}
                </div>

                {/* Step-0 Spherical Rhythm & Algebra 97 Hairline Collapsible Summary */}
                {msg.rhythmMeta && (
                  <details
                    data-testid="chat-dual-rhythm-telemetry"
                    className="w-full rounded-xl border border-zinc-800/80 bg-[#0d0f13]/95 px-3 py-2 text-[11px] font-mono group"
                  >
                    <summary className="list-none flex items-center justify-between gap-2 cursor-pointer select-none text-zinc-400 hover:text-zinc-200 transition-colors">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <ChevronRight className="w-3.5 h-3.5 text-amber-400/90 shrink-0 transition-transform group-open:rotate-90" />
                        <span className="text-amber-200/95 font-medium whitespace-nowrap">
                          {msg.rhythmMeta.sphericalMeta ? 'Rytm Sferyczny O(0)' : 'Podwójny Rytm'}
                        </span>
                        <span className="text-zinc-600 hidden sm:inline">·</span>
                        <span className="truncate hidden sm:inline text-zinc-400">
                          {msg.rhythmMeta.sphericalMeta
                            ? `${msg.rhythmMeta.sphericalMeta.pointALocked ? 'Punkt A (x=1, y=0)' : msg.rhythmMeta.phase} · 6/6 stron`
                            : msg.rhythmMeta.phase}
                        </span>
                      </span>
                      <span className="tabular-nums text-emerald-400/90 whitespace-nowrap shrink-0">
                        {msg.rhythmMeta.rhythmCoherencePct}% koherencji
                      </span>
                    </summary>
                    <div className="mt-2 pt-2 border-t border-zinc-800/80 space-y-1.5">
                      {msg.rhythmMeta.sphericalMeta && (
                        <div className="text-amber-200/90 break-words">
                          <strong>◉ Krok {msg.rhythmMeta.sphericalMeta.executionStep} ({msg.rhythmMeta.sphericalMeta.executionComplexity}):</strong>{' '}
                          Ω={msg.rhythmMeta.sphericalMeta.omegaSum} · A={msg.rhythmMeta.sphericalMeta.amplitudeA} · ζ={msg.rhythmMeta.sphericalMeta.dampingZeta.toFixed(2)} · Widok sfery {msg.rhythmMeta.sphericalMeta.sphericalVisibilityPct}% ({msg.rhythmMeta.sphericalMeta.facets.length}/6 stron)
                        </div>
                      )}
                      <div className="text-emerald-200/90 break-words">
                        <strong>✓ Dzięki rytmowi wiemy co robić:</strong> {msg.rhythmMeta.whatToDo}
                      </div>
                      <div className="text-amber-200/85 break-words">
                        <strong>✕ Skoro nie ma rytmu wiemy czego nie robić:</strong>{' '}
                        {msg.rhythmMeta.whatNotToDo}
                      </div>
                      {msg.rhythmMeta.sphericalMeta && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                          {msg.rhythmMeta.sphericalMeta.facets.map((facet) => (
                            <div
                              key={facet.id}
                              className="rounded border border-zinc-800 bg-[#14171d] px-2 py-1 text-[10px] text-zinc-300 break-words"
                            >
                              <div className="flex items-center justify-between gap-1 text-amber-300 font-semibold">
                                <span>{facet.direction}</span>
                                <span className="tabular-nums text-emerald-300">
                                  x={facet.x} · y={facet.y} · A={facet.amplitudeA}
                                </span>
                              </div>
                              <div className="text-zinc-400 mt-0.5">{facet.observation}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </details>
                )}

                {/* Message Attachments */}
                {msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2.5">
                    {msg.attachments.map((att) => {
                      const imgSrc = att.dataUrl || resolveMediaAssetUrl(att.assetKey);
                      if (att.kind === 'image' && imgSrc) {
                        return (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() =>
                              setLightbox({
                                src: imgSrc,
                                title: att.name,
                                caption: `${att.mimeType} · ${formatBytes(att.sizeBytes)}`,
                              })
                            }
                            className="rounded-lg border border-zinc-700 bg-[#0d0f13] overflow-hidden text-left w-48 max-w-full cursor-pointer hover:border-amber-400"
                          >
                            <img
                              src={imgSrc}
                              alt={att.name}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="w-full h-28 object-cover"
                            />
                            <div className="px-2 py-1 text-[10px] font-mono text-zinc-300 truncate">
                              {att.name}
                            </div>
                          </button>
                        );
                      }
                      return (
                        <div
                          key={att.id}
                          className="border border-zinc-700 bg-[#0d0f13] p-2.5 max-w-xs space-y-1 rounded-lg"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-mono text-amber-300">
                            {att.kind === 'image' ? (
                              <ImagePlus className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                            ) : (
                              <FileText className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                            )}
                            <span className="truncate">{att.name}</span>
                          </div>
                          <div className="text-[10px] font-mono text-zinc-400">
                            {formatBytes(att.sizeBytes)}
                            {att.kind === 'image' ? ' · Załącznik zarchiwizowany' : ''}
                          </div>
                          {att.textPreview && (
                            <pre className="text-[10px] font-mono text-zinc-300 bg-[#090a0c] p-1.5 max-h-20 overflow-hidden whitespace-pre-wrap">
                              {att.textPreview.slice(0, 180)}
                            </pre>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Real Project Subagent Tool Execution Trace (Proof of Work) */}
                {msg.subagentMeta && msg.subagentMeta.toolCalls.length > 0 && (() => {
                  const traceKey = `trace-${msg.id}`;
                  const defaultTraceOpen =
                    isRecentTurn &&
                    (typeof window === 'undefined' || window.innerWidth >= 768);
                  const traceOpen = expandedWidgets[traceKey] ?? defaultTraceOpen;
                  const isAegisTrace = false;
                  const traceActorLabel = 'Linux_Shadow_SI_VM · Narzędzia';
                  return (
                    <div
                      data-testid="nikola-subagent-trace"
                      className="w-full rounded-xl border border-zinc-800/80 bg-[#0d0f13]/95 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedWidgets((prev) => ({
                            ...prev,
                            [traceKey]: !(prev[traceKey] ?? defaultTraceOpen),
                          }))
                        }
                        className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#171a22] transition-colors cursor-pointer ${
                          traceOpen ? 'bg-[#14171d] border-b border-zinc-800/80' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isAegisTrace ? (
                            <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Cpu className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          )}
                          <span
                            className={`text-[11.5px] font-mono font-medium truncate ${
                              isAegisTrace ? 'text-emerald-200' : 'text-amber-200/95'
                            }`}
                          >
                            {traceActorLabel} · {msg.subagentMeta.toolCalls.length}{' '}
                            {msg.subagentMeta.toolCalls.length === 1 ? 'narzędzie' : 'narzędzia'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400 shrink-0 tabular-nums">
                          <span className="hidden md:inline truncate max-w-[200px]">{msg.subagentMeta.model}</span>
                          <span className="hidden md:inline text-zinc-600">·</span>
                          <span>{msg.subagentMeta.latencyMs} ms</span>
                          {traceOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          )}
                        </div>
                      </button>

                      {traceOpen && (
                        <div className="divide-y divide-zinc-800/80">
                          {msg.subagentMeta.toolCalls.map((call, idx) => (
                            <div key={`${call.id}-${idx}`} className="px-3 sm:px-3.5 py-2 space-y-1 text-xs font-mono min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full [overflow-wrap:anywhere]">
                                  <Wrench
                                    className={`w-3 h-3 shrink-0 ${
                                      isAegisTrace ? 'text-emerald-400' : 'text-amber-400'
                                    }`}
                                  />
                                  <span
                                    className={`font-semibold [overflow-wrap:anywhere] ${
                                      isAegisTrace ? 'text-emerald-300' : 'text-amber-300'
                                    }`}
                                  >
                                    {call.toolName}
                                  </span>
                                  <span className="text-zinc-400 [overflow-wrap:anywhere]">({call.argsSummary})</span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                  <span
                                    className={
                                      call.status === 'ok'
                                        ? 'text-emerald-400 font-semibold'
                                        : 'text-rose-400 font-semibold'
                                    }
                                  >
                                    {call.status === 'ok' ? 'OK' : 'BŁĄD'}
                                  </span>
                                  <span className="text-zinc-500">{call.durationMs} ms</span>
                                </div>
                              </div>
                              <div className="text-[11px] text-zinc-300 bg-[#090a0c] border border-zinc-800/80 px-2.5 py-1.5 break-words [overflow-wrap:anywhere]">
                                {call.outputPreview}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Rich Interactive Widgets */}
                {msg.widgets.length > 0 && (
                  <div className="w-full space-y-3">{msg.widgets.map(renderWidget)}</div>
                )}
              </div>
            </article>
          );
        })}

        {/* Optimistic user message bubble while processing */}
        {chatSending && pendingUserText && (
          <article className="flex gap-3 flex-row-reverse opacity-90">
            <AvatarImg src={operatorAvatar} alt="Awatar Mateusz Mitek" initials="MM" sizeClass="w-9 h-9 rounded-xl" />
            <div className="flex-1 min-w-0 max-w-4xl space-y-1.5 items-end flex flex-col">
              <div className="text-[11px] font-mono text-zinc-500">
                <span className="text-zinc-200 font-semibold">{state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek'}</span> · teraz
              </div>
              <div className="rounded-2xl rounded-tr-sm border border-amber-400/35 bg-amber-500/[0.09] text-zinc-50 px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words">
                {pendingUserText}
              </div>
            </div>
          </article>
        )}

        {/* Active Processing Progress Pipeline */}
        {chatSending && (
          <div className="rounded-xl border border-amber-400/30 bg-[#15181f] px-4 py-3 flex items-center justify-between gap-3 text-xs font-mono text-amber-300">
            <span>
              Shadow (Linux_Shadow_SI_VM) przygotowuje odpowiedź...
            </span>
            <span className="text-zinc-400 truncate hidden sm:inline">
              Tryb lokalny wyłączony · online
            </span>
          </div>
        )}

        {/* Live Autonomous Composing Indicator */}
        {(spontaneousChat?.aiThinking || spontaneousTypingReason) && !chatSending && (
          <div
            role="status"
            data-testid="spontaneous-typing-indicator"
            className="rounded-xl border border-emerald-500/35 bg-[#0e1715] px-4 py-2.5 flex items-center gap-2.5 text-xs font-mono text-emerald-200 max-w-lg"
          >
            <Clock className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />
            <span>
              {spontaneousTypingReason || 'Linux_Shadow_SI_VM zagląda do rozmowy z własnej inicjatywy...'}
            </span>
          </div>
        )}
        </div>

        {showScrollToBottom && (
          <button
            type="button"
            data-testid="chat-scroll-to-bottom-btn"
            onClick={scrollToBottom}
            aria-label="Przewiń do najnowszych wiadomości"
            className="absolute bottom-3 right-3 sm:right-5 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/50 bg-[#14171d]/95 text-xs font-mono text-cyan-200 hover:bg-[#1a1f28] hover:border-cyan-300 shadow-lg transition-colors cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5 text-cyan-400" />
            <span>Najnowsze</span>
          </button>
        )}
      </div>

      {/* Docked Command Composer Footer — anchored with shrink-0 */}
      <div className="shrink-0 border-t border-zinc-800/85 bg-[#12151b] px-3.5 sm:px-5 py-3 space-y-2.5 rounded-b-none sm:rounded-b-2xl">
        {!vpnActive && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/40 bg-rose-950/25 px-3.5 py-2 text-xs font-mono text-rose-200">
            <span className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              Czat zablokowany przez Kill Switch — wymagane połączenie Double VPN.
            </span>
            <button
              type="button"
              onClick={onRestoreDoubleVpn}
              className="px-3 py-1 rounded-lg bg-emerald-400 text-zinc-950 font-sans font-semibold hover:bg-emerald-300 cursor-pointer"
            >
              Przywróć tunel Double VPN
            </button>
          </div>
        )}

        {/* On-Demand Quick Prompts & Interactive Widgets Drawer */}
        {showQuickTray && (
          <div className="rounded-xl border border-zinc-800 bg-[#0b0d11] p-2.5 space-y-2 max-h-[34dvh] overflow-y-auto overscroll-y-contain scroll-touch-y">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mr-1">
                Szybkie komendy:
              </span>
              {QUICK_PROMPTS.slice(0, 4).map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => {
                    setShowQuickTray(false);
                    handleSend(q.text, Boolean(q.root));
                  }}
                  disabled={chatSending || !vpnActive}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-mono border border-zinc-800 bg-[#15181f] text-zinc-300 hover:border-amber-400/50 hover:text-amber-200 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {q.label}
                </button>
              ))}
            </div>

            {onSummonChatWidget && (
              <div
                data-testid="chat-interactive-library-bar"
                className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-zinc-800/80"
              >
                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mr-1">
                  Moduły UI:
                </span>
                {INTERACTIVE_LIBRARY_SUMMON_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      data-testid={`summon-widget-${item.kind}`}
                      disabled={infraActionBusy || chatSending}
                      onClick={() => {
                        setShowQuickTray(false);
                        void onSummonChatWidget(item.kind);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border border-amber-400/30 bg-amber-400/[0.08] text-amber-200 hover:border-amber-400/60 hover:bg-amber-400/15 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    >
                      <Icon className="w-3 h-3 text-amber-400" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Pending Attachments Preview Strip */}
        {pendingAttachments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-[#0b0d11] p-2">
            {pendingAttachments.map((att) => {
              const thumb = att.dataUrl || resolveMediaAssetUrl(att.assetKey);
              return (
                <div
                  key={att.id}
                  className="flex items-center gap-2 rounded-lg border border-zinc-700/80 bg-[#15181f] px-2 py-1 text-xs font-mono text-zinc-200"
                >
                  {att.kind === 'image' && thumb ? (
                    <img
                      src={thumb}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-7 h-7 rounded object-cover"
                    />
                  ) : (
                    <FileText className="w-4 h-4 text-amber-400" />
                  )}
                  <span className="max-w-[140px] truncate">{att.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAttachments((prev) => prev.filter((item) => item.id !== att.id))
                    }
                    aria-label={`Usuń załącznik ${att.name}`}
                    className="text-zinc-400 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {attachmentError && (
          <div className="text-xs font-mono text-rose-400">{attachmentError}</div>
        )}

        {/* Compact Controls Row + Textarea (horizontally scrollable on narrow mobile) */}
        <div className="space-y-2 min-w-0 max-w-full pb-safe">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full">
            <div className="flex items-center gap-1.5 min-w-0 max-w-full overflow-x-auto no-scrollbar scroll-touch sm:flex-wrap py-0.5">
              {/* Sovereign 1:1 Sole Link Indicator */}
              <div
                data-testid="chat-target-ai-selector"
                className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-[#0c0e12] px-2.5 min-h-[36px] sm:min-h-0 py-1.5 text-[11px] sm:text-xs font-mono text-cyan-200 max-w-full min-w-0 shrink-0"
              >
                <Shield className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="font-semibold text-zinc-100 whitespace-nowrap">Linux_Shadow_SI_VM</span>
                <span className="text-zinc-600 hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline text-emerald-300 truncate">
                  {exclusiveLockActive ? 'Blokada 1:1' : 'HMAC'}
                </span>
              </div>

              <button
                type="button"
                data-testid="chat-subagent-toggle"
                onClick={() => {
                  setSubagentMode((prev) => {
                    const next = !prev;
                    if (next) {
                      setRunAsRoot(false);
                      setTargetAi('linux_shadow_si_vm');
                    }
                    return next;
                  });
                }}
                aria-pressed={subagentMode}
                title="Włącz tylko gdy chcesz wykonać narzędzia na plikach projektu (w trybie swobodnej rozmowy zostaw wyłączone)"
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  subagentMode
                    ? 'border-cyan-400/75 bg-cyan-400/15 text-cyan-200 font-semibold'
                    : 'border-zinc-800 bg-[#171a21] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                }`}
              >
                <Cpu className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                {subagentMode ? 'Narzędzia VM: ON' : 'Narzędzia VM'}
              </button>

              <button
                type="button"
                onClick={() =>
                  setRunAsRoot((prev) => {
                    const next = !prev;
                    if (next) setSubagentMode(false);
                    return next;
                  })
                }
                aria-pressed={runAsRoot}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  runAsRoot
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-[#171a21] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                }`}
              >
                <Terminal className="w-3.5 h-3.5 shrink-0" />
                {runAsRoot ? 'root: AKTYWNY' : 'Tryb root'}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={!vpnActive}
                className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg text-xs font-mono border border-zinc-800 bg-[#171a21] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Paperclip className="w-3.5 h-3.5 shrink-0" />
                Załącz
              </button>

              <button
                type="button"
                onClick={handleAttachStationPhoto}
                disabled={!vpnActive}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border border-zinc-800 bg-[#171a21] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                Stacja UE5
              </button>

              <button
                type="button"
                data-testid="chat-quick-tray-toggle"
                onClick={() => setShowQuickTray((v) => !v)}
                aria-expanded={showQuickTray}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  showQuickTray
                    ? 'border-cyan-400/55 bg-cyan-400/12 text-cyan-200'
                    : 'border-zinc-800 bg-[#171a21] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                Akcje i UI
              </button>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif,.txt,.md,.json,.log,.csv,.sh,.py,.ts,.yaml,.yml"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void ingestFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
            </div>

            <span className="hidden xl:inline text-[11px] font-mono text-zinc-500">
              Enter wysyła · Shift+Enter nowa linia · Ctrl+V obraz
            </span>
          </div>

          <NikolaChatComposer
            vpnActive={vpnActive}
            chatSending={chatSending}
            runAsRoot={runAsRoot}
            subagentMode={subagentMode}
            nikolaPurged={nikolaPurged}
            cwd={state.kernelRoot?.cwd ?? '~'}
            hasPendingAttachments={pendingAttachments.length > 0}
            onSubmitText={handleComposerSubmit}
            onPasteFiles={handleComposerPasteFiles}
          />
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-2.5 sm:p-6 overflow-y-auto"
          onClick={() => setLightbox(null)}
        >
          <div
            className="max-w-4xl w-full rounded-2xl border border-zinc-700/80 bg-[#111317] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 border-b border-zinc-800">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-100 truncate">{lightbox.title}</div>
                {lightbox.caption && (
                  <div className="text-xs font-mono text-zinc-400 truncate">{lightbox.caption}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Zamknij podgląd zdjęcia"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-zinc-700 text-zinc-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightbox.src}
              alt={lightbox.title}
              referrerPolicy="no-referrer"
              decoding="async"
              className="w-full max-h-[82dvh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
});
NikolaChatPanel.displayName = 'NikolaChatPanel';
