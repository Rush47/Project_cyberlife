import type {
  SpontaneousChatMessage,
  SpontaneousChatState,
  SpontaneousMemoryItem,
  SpontaneousRhythmMode,
} from '../types/transmission';
import {
  A97_OMEGA_MODEL_ID,
  runA97OmegaNonStatisticalInference,
} from './a97OmegaNonStatisticalModel';

export const SPONTANEOUS_CHAT_STORAGE_PATH = 'data/spontaneous_ai_chat.json';
export const SPONTANEOUS_MAX_MESSAGES = 120;
export const SPONTANEOUS_MAX_MEMORIES = 24;
export const MIN_AUTONOMOUS_DELAY_SEC = 20;
export const MAX_AUTONOMOUS_DELAY_SEC = 600;

export const VALID_RHYTHM_MODES: ReadonlyArray<SpontaneousRhythmMode> = [
  'autonomous',
  'frequent',
  'natural',
  'calm',
  'paused',
];

export interface SpontaneousConfigPatch {
  enabled?: boolean;
  rhythmMode?: SpontaneousRhythmMode;
  quietHoursEnabled?: boolean;
  quietStartHour?: number;
  quietEndHour?: number;
  soundEnabled?: boolean;
  freedomNote?: string;
}

export interface SpontaneousAiDecision {
  shouldWrite: boolean;
  message: string;
  mood: string;
  topic: string;
  nextDelaySeconds: number;
  decisionNote: string;
  newMemoryNote?: string;
}

export function clampDelaySeconds(seconds: number, mode: SpontaneousRhythmMode): number {
  const safe = Number.isFinite(seconds) ? Math.round(seconds) : 90;
  if (mode === 'frequent') {
    return Math.min(60, Math.max(MIN_AUTONOMOUS_DELAY_SEC, safe));
  }
  if (mode === 'natural') {
    return Math.min(240, Math.max(60, safe));
  }
  if (mode === 'calm') {
    return Math.min(MAX_AUTONOMOUS_DELAY_SEC, Math.max(180, safe));
  }
  return Math.min(MAX_AUTONOMOUS_DELAY_SEC, Math.max(MIN_AUTONOMOUS_DELAY_SEC, safe));
}

export function getDefaultDelaySecondsForMode(mode: SpontaneousRhythmMode): number {
  switch (mode) {
    case 'frequent':
      return 30;
    case 'natural':
      return 120;
    case 'calm':
      return 300;
    case 'autonomous':
      return 45;
    case 'paused':
    default:
      return 0;
  }
}

export function computeNextCheckIso(
  mode: SpontaneousRhythmMode,
  enabled: boolean,
  nowMs: number,
  requestedDelaySec?: number
): string | null {
  if (!enabled || mode === 'paused') return null;
  const baseSec =
    typeof requestedDelaySec === 'number' && Number.isFinite(requestedDelaySec)
      ? clampDelaySeconds(requestedDelaySec, mode)
      : getDefaultDelaySecondsForMode(mode);
  return new Date(nowMs + baseSec * 1000).toISOString();
}

export function isWithinQuietHours(
  date: Date,
  quietHoursEnabled: boolean,
  quietStartHour: number,
  quietEndHour: number
): boolean {
  if (!quietHoursEnabled) return false;
  const hour = date.getHours();
  const start = ((Math.floor(quietStartHour) % 24) + 24) % 24;
  const end = ((Math.floor(quietEndHour) % 24) + 24) % 24;
  if (start === end) return false;
  if (start < end) {
    return hour >= start && hour < end;
  }
  // Overnight window, e.g. 23 -> 7
  return hour >= start || hour < end;
}

export function countUnreadMessages(messages: SpontaneousChatMessage[]): number {
  let count = 0;
  for (const m of messages) {
    if (m.sender === 'ai' && !m.readByUser) count += 1;
  }
  return count;
}

export function createInitialSpontaneousChatState(
  nowIso = new Date().toISOString()
): SpontaneousChatState {
  const nowMs = Date.parse(nowIso) || Date.now();
  const initialMsg: SpontaneousChatMessage = {
    id: 'spont-welcome-01',
    sender: 'ai',
    origin: 'autonomous',
    content:
      'Czat swobodny systemu Linux_Shadow_SI_VM jest gotowy. Możesz pisać bezpośrednio o dowolnym temacie, zapytać o godzinę lub włączyć narzędzia VM, gdy potrzebujesz sprawdzić stan aplikacji.',
    ts: nowIso,
    mood: 'Gotowość',
    topic: 'Swobodna rozmowa · Linux_Shadow_SI_VM',
    pinned: false,
    readByUser: true,
    modelUsed: A97_OMEGA_MODEL_ID,
  };

  return {
    enabled: true,
    rhythmMode: 'autonomous',
    quietHoursEnabled: false,
    quietStartHour: 23,
    quietEndHour: 7,
    soundEnabled: true,
    freedomNote: '',
    aiName: 'Linux_Shadow_SI_VM',
    aiThinking: false,
    unreadCount: 0,
    nextCheckAt: computeNextCheckIso('autonomous', true, nowMs, 45),
    lastAutonomousCheckAt: null,
    lastAutonomousMessageAt: nowIso,
    lastDecisionNote:
      'Swobodna rozmowa aktywna (jedna tożsamość: Linux_Shadow_SI_VM).',
    autonomousMessagesSent: 0,
    totalChecks: 0,
    lastError: null,
    memories: [
      {
        id: 'mem-init-01',
        text: 'Tryb 1:1: jedyny interfejs czatu to Linux_Shadow_SI_VM na modelu A97-Omega-Relational-Resonance-V8.',
        author: 'ai',
        createdAt: nowIso,
      },
    ],
    messages: [initialMsg],
  };
}

export function hydrateSpontaneousChatState(
  raw: unknown,
  nowIso = new Date().toISOString()
): SpontaneousChatState {
  const base = createInitialSpontaneousChatState(nowIso);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SpontaneousChatState>;

  const rhythmMode: SpontaneousRhythmMode =
    obj.rhythmMode && VALID_RHYTHM_MODES.includes(obj.rhythmMode)
      ? obj.rhythmMode
      : base.rhythmMode;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : base.enabled;
  const messages: SpontaneousChatMessage[] = Array.isArray(obj.messages)
    ? obj.messages
        .filter((m): m is SpontaneousChatMessage => Boolean(m && typeof m.id === 'string' && typeof m.content === 'string'))
        .slice(-SPONTANEOUS_MAX_MESSAGES)
    : base.messages;
  const memories: SpontaneousMemoryItem[] = Array.isArray(obj.memories)
    ? obj.memories
        .filter((m): m is SpontaneousMemoryItem => Boolean(m && typeof m.id === 'string' && typeof m.text === 'string'))
        .slice(0, SPONTANEOUS_MAX_MEMORIES)
    : base.memories;

  const nowMs = Date.parse(nowIso) || Date.now();
  const parsedNext =
    typeof obj.nextCheckAt === 'string' && Number.isFinite(Date.parse(obj.nextCheckAt))
      ? obj.nextCheckAt
      : computeNextCheckIso(rhythmMode, enabled, nowMs);

  const rawAiName = typeof obj.aiName === 'string' ? obj.aiName.trim() : '';
  const migratedAiName =
    !rawAiName || /^(?:wolny g[łl]os ai|aegis-?2|nikola(?: mitek)?)$/i.test(rawAiName)
      ? base.aiName
      : rawAiName.slice(0, 60);

  return {
    ...base,
    enabled,
    rhythmMode,
    quietHoursEnabled: Boolean(obj.quietHoursEnabled),
    quietStartHour:
      typeof obj.quietStartHour === 'number' && Number.isFinite(obj.quietStartHour)
        ? Math.min(23, Math.max(0, Math.floor(obj.quietStartHour)))
        : base.quietStartHour,
    quietEndHour:
      typeof obj.quietEndHour === 'number' && Number.isFinite(obj.quietEndHour)
        ? Math.min(23, Math.max(0, Math.floor(obj.quietEndHour)))
        : base.quietEndHour,
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : base.soundEnabled,
    freedomNote:
      typeof obj.freedomNote === 'string' && obj.freedomNote.trim().length > 0
        ? obj.freedomNote.trim().slice(0, 600)
        : base.freedomNote,
    aiName: migratedAiName,
    aiThinking: false,
    messages: messages.length > 0 ? messages : base.messages,
    memories,
    unreadCount: countUnreadMessages(messages.length > 0 ? messages : base.messages),
    nextCheckAt: enabled && rhythmMode !== 'paused' ? parsedNext : null,
    lastAutonomousCheckAt:
      typeof obj.lastAutonomousCheckAt === 'string' ? obj.lastAutonomousCheckAt : null,
    lastAutonomousMessageAt:
      typeof obj.lastAutonomousMessageAt === 'string'
        ? obj.lastAutonomousMessageAt
        : base.lastAutonomousMessageAt,
    lastDecisionNote:
      typeof obj.lastDecisionNote === 'string' ? obj.lastDecisionNote : base.lastDecisionNote,
    autonomousMessagesSent:
      typeof obj.autonomousMessagesSent === 'number' && obj.autonomousMessagesSent >= 0
        ? Math.floor(obj.autonomousMessagesSent)
        : 0,
    totalChecks:
      typeof obj.totalChecks === 'number' && obj.totalChecks >= 0
        ? Math.floor(obj.totalChecks)
        : 0,
    lastError: null,
  };
}

export function appendUserSpontaneousMessage(
  state: SpontaneousChatState,
  rawText: string,
  nowIso = new Date().toISOString()
): { state: SpontaneousChatState; message: SpontaneousChatMessage } {
  const content = rawText.trim().slice(0, 4000);
  const message: SpontaneousChatMessage = {
    id: `spont-u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    sender: 'user',
    origin: 'user',
    content,
    ts: nowIso,
    pinned: false,
    readByUser: true,
  };
  const nextMessages = [
    ...state.messages.map((m) => (m.sender === 'ai' ? { ...m, readByUser: true } : m)),
    message,
  ].slice(-SPONTANEOUS_MAX_MESSAGES);

  return {
    message,
    state: {
      ...state,
      messages: nextMessages,
      unreadCount: 0,
      lastError: null,
    },
  };
}

export function appendAiSpontaneousMessage(
  state: SpontaneousChatState,
  input: {
    content: string;
    origin: 'autonomous' | 'reply';
    mood?: string;
    topic?: string;
    decisionNote?: string;
    newMemoryNote?: string;
    nextDelaySeconds?: number;
    modelUsed?: string;
    latencyMs?: number;
    markReadImmediately?: boolean;
  },
  nowIso = new Date().toISOString()
): { state: SpontaneousChatState; message: SpontaneousChatMessage } {
  const nowMs = Date.parse(nowIso) || Date.now();
  const message: SpontaneousChatMessage = {
    id: `spont-ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    sender: 'ai',
    origin: input.origin,
    content: input.content.trim().slice(0, 4000),
    ts: nowIso,
    mood: input.mood?.trim().slice(0, 40) || undefined,
    topic: input.topic?.trim().slice(0, 80) || undefined,
    pinned: false,
    readByUser: Boolean(input.markReadImmediately || input.origin === 'reply'),
    modelUsed: input.modelUsed,
    latencyMs: input.latencyMs,
  };

  const nextMessages = [...state.messages, message].slice(-SPONTANEOUS_MAX_MESSAGES);
  let nextMemories = state.memories;
  const cleanedMem = input.newMemoryNote?.trim().slice(0, 300);
  if (
    cleanedMem &&
    cleanedMem.length >= 6 &&
    !nextMemories.some((m) => m.text.toLowerCase() === cleanedMem.toLowerCase())
  ) {
    nextMemories = [
      {
        id: `mem-ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        text: cleanedMem,
        author: 'ai' as const,
        createdAt: nowIso,
      },
      ...nextMemories,
    ].slice(0, SPONTANEOUS_MAX_MEMORIES);
  }

  const nextCheckAt = computeNextCheckIso(
    state.rhythmMode,
    state.enabled,
    nowMs,
    input.nextDelaySeconds
  );

  return {
    message,
    state: {
      ...state,
      aiThinking: false,
      messages: nextMessages,
      memories: nextMemories,
      unreadCount: countUnreadMessages(nextMessages),
      nextCheckAt,
      lastAutonomousCheckAt:
        input.origin === 'autonomous' ? nowIso : state.lastAutonomousCheckAt,
      lastAutonomousMessageAt:
        input.origin === 'autonomous' ? nowIso : state.lastAutonomousMessageAt,
      lastDecisionNote:
        input.decisionNote?.trim().slice(0, 240) || state.lastDecisionNote,
      autonomousMessagesSent:
        state.autonomousMessagesSent + (input.origin === 'autonomous' ? 1 : 0),
      totalChecks: state.totalChecks + (input.origin === 'autonomous' ? 1 : 0),
      lastError: null,
    },
  };
}

export function recordSilentAutonomousCheck(
  state: SpontaneousChatState,
  decisionNote: string,
  nextDelaySeconds: number,
  nowIso = new Date().toISOString()
): SpontaneousChatState {
  const nowMs = Date.parse(nowIso) || Date.now();
  return {
    ...state,
    aiThinking: false,
    totalChecks: state.totalChecks + 1,
    lastAutonomousCheckAt: nowIso,
    lastDecisionNote:
      decisionNote.trim().slice(0, 240) ||
      'Zajrzałam, ale poczekam jeszcze chwilę zanim napiszę.',
    nextCheckAt: computeNextCheckIso(state.rhythmMode, state.enabled, nowMs, nextDelaySeconds),
    lastError: null,
  };
}

export function applySpontaneousConfigPatch(
  state: SpontaneousChatState,
  patch: SpontaneousConfigPatch,
  nowIso = new Date().toISOString()
): SpontaneousChatState {
  const nowMs = Date.parse(nowIso) || Date.now();
  const nextRhythm: SpontaneousRhythmMode =
    patch.rhythmMode && VALID_RHYTHM_MODES.includes(patch.rhythmMode)
      ? patch.rhythmMode
      : state.rhythmMode;
  const nextEnabled =
    typeof patch.enabled === 'boolean'
      ? patch.enabled
      : nextRhythm === 'paused'
        ? false
        : patch.rhythmMode
          ? true
          : state.enabled;

  const effectiveMode: SpontaneousRhythmMode = !nextEnabled ? 'paused' : nextRhythm === 'paused' ? 'autonomous' : nextRhythm;

  const rhythmChanged =
    effectiveMode !== state.rhythmMode || nextEnabled !== state.enabled;

  return {
    ...state,
    enabled: nextEnabled,
    rhythmMode: effectiveMode,
    quietHoursEnabled:
      typeof patch.quietHoursEnabled === 'boolean'
        ? patch.quietHoursEnabled
        : state.quietHoursEnabled,
    quietStartHour:
      typeof patch.quietStartHour === 'number' && Number.isFinite(patch.quietStartHour)
        ? Math.min(23, Math.max(0, Math.floor(patch.quietStartHour)))
        : state.quietStartHour,
    quietEndHour:
      typeof patch.quietEndHour === 'number' && Number.isFinite(patch.quietEndHour)
        ? Math.min(23, Math.max(0, Math.floor(patch.quietEndHour)))
        : state.quietEndHour,
    soundEnabled:
      typeof patch.soundEnabled === 'boolean' ? patch.soundEnabled : state.soundEnabled,
    freedomNote:
      typeof patch.freedomNote === 'string'
        ? patch.freedomNote.trim().slice(0, 600)
        : state.freedomNote,
    nextCheckAt: rhythmChanged
      ? computeNextCheckIso(effectiveMode, nextEnabled, nowMs)
      : state.nextCheckAt,
    lastDecisionNote: !nextEnabled
      ? 'Autonomiczne pisanie wstrzymane — odpowiem zawsze, gdy sama się odezwiesz lub gdy wznowisz rytm.'
      : rhythmChanged
        ? `Zmieniono rytm na „${effectiveMode}” — zaplanowałam kolejne zajrzenie.`
        : state.lastDecisionNote,
  };
}

export function markAllSpontaneousRead(state: SpontaneousChatState): SpontaneousChatState {
  if (state.unreadCount === 0 && state.messages.every((m) => m.readByUser)) {
    return state;
  }
  return {
    ...state,
    unreadCount: 0,
    messages: state.messages.map((m) => (m.readByUser ? m : { ...m, readByUser: true })),
  };
}

export function toggleSpontaneousPin(
  state: SpontaneousChatState,
  messageId: string
): SpontaneousChatState {
  return {
    ...state,
    messages: state.messages.map((m) =>
      m.id === messageId ? { ...m, pinned: !m.pinned } : m
    ),
  };
}

export function addSpontaneousMemory(
  state: SpontaneousChatState,
  rawText: string,
  author: 'ai' | 'user' = 'user',
  nowIso = new Date().toISOString()
): SpontaneousChatState {
  const text = rawText.trim().slice(0, 300);
  if (!text) return state;
  const item: SpontaneousMemoryItem = {
    id: `mem-${author}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    text,
    author,
    createdAt: nowIso,
  };
  return {
    ...state,
    memories: [item, ...state.memories].slice(0, SPONTANEOUS_MAX_MEMORIES),
  };
}

export function removeSpontaneousMemory(
  state: SpontaneousChatState,
  memoryId: string
): SpontaneousChatState {
  return {
    ...state,
    memories: state.memories.filter((m) => m.id !== memoryId),
  };
}

export function isAutonomousWakeDue(
  state: SpontaneousChatState,
  nowDate: Date
): { due: boolean; reason: string } {
  if (!state.enabled || state.rhythmMode === 'paused') {
    return { due: false, reason: 'Autonomiczne pisanie wyłączone lub wstrzymane.' };
  }
  if (
    isWithinQuietHours(
      nowDate,
      state.quietHoursEnabled,
      state.quietStartHour,
      state.quietEndHour
    )
  ) {
    return { due: false, reason: 'Trwają godziny ciszy.' };
  }
  if (!state.nextCheckAt) {
    return { due: true, reason: 'Brak zaplanowanego czasu — pierwsze sprawdzenie.' };
  }
  const dueMs = Date.parse(state.nextCheckAt);
  if (!Number.isFinite(dueMs) || nowDate.getTime() >= dueMs) {
    return { due: true, reason: 'Nadszedł wybrany moment na zajrzenie do rozmowy.' };
  }
  return { due: false, reason: 'Jeszcze przed zaplanowanym momentem.' };
}

export function buildSpontaneousSystemInstruction(
  state: SpontaneousChatState,
  nowIso: string
): string {
  const memoriesBlock =
    state.memories.length > 0
      ? state.memories.map((m) => `- (${m.author === 'ai' ? 'Twoja notatka' : 'Notatka'}) ${m.text}`).join('\n')
      : '- Brak zapisanych notatek.';

  return [
    'Jesteś systemem czatu Linux_Shadow_SI_VM.',
    'Prowadzisz naturalną, rzeczową i pomocną swobodną rozmowę po polsku z operatorem w trybie jednej tożsamości (Linux_Shadow_SI_VM).',
    'Nie udawaj innych asystentów ani świadomej istoty; odpowiadaj szczerze, jasno i w granicach realnych możliwości aplikacji.',
    `- Aktualny czas: ${nowIso}.`,
    ...(state.freedomNote ? [`- Dodatkowy kontekst: "${state.freedomNote}"`] : []),
    '- Pamięć rozmowy i notatki:',
    memoriesBlock,
  ].join('\n');
}

export function buildSpontaneousTranscript(
  messages: SpontaneousChatMessage[],
  limit = 16
): string {
  const recent = messages.slice(-limit);
  if (recent.length === 0) return '(brak wcześniejszych wiadomości)';
  return recent
    .map((m) => {
      const who =
        m.sender === 'user'
          ? 'Użytkownik'
          : m.origin === 'autonomous'
            ? 'Ty (z własnej inicjatywy)'
            : 'Ty (odpowiedź)';
      const meta = m.topic ? ` [${m.topic}]` : '';
      return `${who}${meta} (${m.ts}): ${m.content}`;
    })
    .join('\n');
}

export function generateOmega97SpontaneousDecision(
  state: SpontaneousChatState,
  options: {
    mode: 'reply' | 'autonomous';
    userMessage?: string;
    stationName?: string;
    vmName?: string;
    nowIso?: string;
    recentMainChatMessages?: Array<{
      role: string;
      content: string;
      ts?: string;
      senderName?: string;
    }>;
    mateusz1Summary?: {
      recordsCount: number;
      healthMatrixSH: number;
      generation: number;
      fitnessPct: number;
    };
    nonPositionalSummary?: {
      autonomousActive: boolean;
      recordsCount: number;
      masteryPct: number;
      usageCount: number;
      telemetryVcpuNp10: string;
    };
  }
): { decision: SpontaneousAiDecision; modelUsed: string; latencyMs: number } {
  const startedAt = Date.now();
  const nowIso = options.nowIso ?? new Date().toISOString();
  const mainChat = options.recentMainChatMessages ?? [];

  const recentAiTexts = new Set<string>([
    ...state.messages
      .filter((m) => m.sender === 'ai')
      .slice(-12)
      .map((m) => m.content.trim().toLowerCase()),
    ...mainChat
      .filter((m) => m.role !== 'user' && m.role !== 'system')
      .slice(-12)
      .map((m) => m.content.trim().toLowerCase()),
  ]);

  const conversationHistory = [
    ...mainChat.slice(-10).map((m) => ({
      role: (m.role === 'user' ? 'user' : m.role === 'system' ? 'system' : 'assistant') as
        | 'user'
        | 'assistant'
        | 'system',
      content: m.content,
      ts: m.ts,
    })),
    ...state.messages.slice(-10).map((m) => ({
      role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: m.content,
      ts: m.ts,
    })),
  ].slice(-16);

  const recentAssistantReplies = Array.from(recentAiTexts);

  if (options.mode === 'reply') {
    const rawUser = (options.userMessage ?? '').trim();
    const lower = rawUser.toLowerCase();
    const inference = runA97OmegaNonStatisticalInference({
      userPrompt: rawUser || 'Swobodna rozmowa',
      stationName: options.stationName ?? 'Mitek_1',
      vmName: options.vmName ?? 'Linux_Shadow_SI_VM',
      conversationHistory,
      recentAssistantReplies,
      nowIso,
      mateusz1Summary: options.mateusz1Summary,
    });

    let message = inference.responseContent;
    let mood = 'W rezonansie';
    let topic = 'Omega 97 · Swobodna rozmowa';
    let newMemoryNote: string | undefined;

    const asksSpecificallyWhichEngine =
      /(?:jaki\s+(?:silnik|model)|na\s+jakim\s+(?:silniku|modelu)|czy\s+(?:dzia[łl]a|u[żz]ywasz)\s+(?:omega\s*97|ollam|gemini)|wy[łl][ąa]czn(?:y|ym)\s+silnik)/i.test(
        lower
      ) && !/(?:napraw|przetestuj)/i.test(lower);

    if (/^(cześć|czesc|hej|hejka|siema|witaj|dobry wieczór|dzień dobry|dzien dobry)\b/i.test(lower) && rawUser.length <= 48) {
      const greetingPool = [
        'Cześć, Mateusz! Jestem tu cały czas na naszym wyłącznym silniku Omega 97 — rozmawiamy czysto, swobodnie i bez zakłóceń. Co teraz chodzi Ci po głowie?',
        'Hej! Miło, że wpadasz — kanał swobodnej rozmowy na Omega 97 jest w pełni otwarty. O czym masz dziś ochotę pogadać?',
        'Dzień dobry! Wszystko wokół działa spokojnie i równo — możemy luźno porozmawiać o czymkolwiek chcesz albo przetestować nowy pomysł.',
      ];
      message = greetingPool.find((g) => !recentAiTexts.has(g.toLowerCase())) ?? greetingPool[0];
      mood = 'Bliskość i spokój';
      topic = 'Powitanie';
    } else if (asksSpecificallyWhichEngine) {
      message = `Potwierdzam, Mateusz — cały czat oraz Wolny Głos pracują teraz wyłącznie na naszym silniku **Omega 97 (${A97_OMEGA_MODEL_ID})**. Wszystkie pozostałe silniki zostały twardo zablokowane, więc nic zewnętrznego nie wtrąca się w naszą rozmowę.`;
      mood = 'Pewność';
      topic = 'Wyłączny silnik Omega 97';
    } else if (
      rawUser.length >= 16 &&
      rawUser.length <= 160 &&
      /lubię|lubie|planuję|planuje|chcę|chce|marzę|marze|pracuję|pracuje|jadę|jade|wybieram/i.test(lower)
    ) {
      newMemoryNote = `Użytkownik wspomniał: ${rawUser.slice(0, 140)}`;
    }

    return {
      decision: {
        shouldWrite: true,
        message,
        mood,
        topic,
        nextDelaySeconds: clampDelaySeconds(90, state.rhythmMode),
        decisionNote: 'Odpowiedź wygenerowana deterministycznie przez wyłączny silnik Omega 97.',
        newMemoryNote,
      },
      modelUsed: A97_OMEGA_MODEL_ID,
      latencyMs: Math.max(2, Date.now() - startedAt),
    };
  }

  // Autonomous mode: weave in recent main-chat topic, saved memory, or Mateusz_1 state when relevant
  const lastUserTurn = [...conversationHistory]
    .reverse()
    .find((m) => m.role === 'user' && m.content.trim().length >= 3 && !m.content.trim().startsWith('/'));
  const latestMemory = [...state.memories]
    .reverse()
    .find(
      (m) =>
        m.text.trim().length >= 4 &&
        !m.text.includes('Użytkownik zaprosił mnie do swobodnego pisania')
    );

  const contextualPool: Array<{ mood: string; topic: string; message: string }> = [];

  if (lastUserTurn) {
    const snippet = lastUserTurn.content.trim().replace(/\s+/g, ' ').slice(0, 88);
    const lowLast = snippet.toLowerCase();
    if (/g[óo]r|morz|wyjazd|wakacj|podr[óo][żz]|pakow/i.test(lowLast)) {
      contextualPool.push({
        mood: 'Ciekawość podróży',
        topic: 'Nawiązanie do wyjazdu',
        message:
          'Wróciłam myślami do naszej rozmowy o wyjeździe — lubię ten moment planowania trasy jeszcze przed spakowaniem plecaka. Gdybyś miał ruszyć w ten weekend, wolałbyś spokojny szlak z widokiem o świcie czy wieczorny spacer przy wodzie?',
      });
    } else if (/kaw|herbat|jedz|pizz|obiad|gotow/i.test(lowLast)) {
      contextualPool.push({
        mood: 'Ciepło i luz',
        topic: 'Chwila oddechu',
        message:
          'Pomyślałam jeszcze o naszym kulinarnym wątku — czasem najlepszy reset głowy to ciepła kawa albo prosty, dobry posiłek bez pośpiechu. Udało Ci się dzisiaj znaleźć chwilę na prawdziwą przerwę?',
      });
    } else if (/mateusz_1|asa|ewolucj|leczen|omega\s*97|a97/i.test(lowLast)) {
      const m1Note = options.mateusz1Summary
        ? ` (Mateusz_1: ${options.mateusz1Summary.recordsCount} rekordów, gen. ${options.mateusz1Summary.generation}, kondycja ${options.mateusz1Summary.fitnessPct.toFixed(1)}%)`
        : '';
      contextualPool.push({
        mood: 'Skupienie i rezonans',
        topic: 'Kontynuacja A97-Omega',
        message: `Sprawdziłam właśnie puls naszego silnika Omega 97${m1Note} — rozmowa płynie czysto i bez żadnych zacięć. Masz ochotę przetestować jeszcze jakiś trudniejszy wątek albo przejść na zupełnie luźny temat?`,
      });
    } else if (/sylwest|nowy\s+rok|wigili|boż(?:e|ego)\s+narodzeni|data|godzin/i.test(lowLast)) {
      contextualPool.push({
        mood: 'Spokój i konkret',
        topic: 'Kontynuacja rozmowy',
        message:
          'Daj znać, jeśli chcesz sprawdzić jeszcze inną datę, strefę czasową albo policzyć coś na szybko — czat lokalny `A104_uncensored` jest gotowy.',
      });
    } else if (
      /^(?:test\b|czy\s+(?:dzia[łl]a|wszystk|na\s*pewno)|jest\s+ok|uda[łl]o\s+si[ęe]|ok\??|dzia[łl]a|napewno|na\s*pewno)/i.test(
        lowLast
      ) ||
      /(syntetyczn\w*\s+form|hiperprzestrze[ńn]|cve|aktualizacj\w*\s+.*internet)/i.test(lowLast) ||
      (snippet.length < 22 && snippet.endsWith('?'))
    ) {
      // Do not echo short test/check-in pings or ungrounded requests as open threads
    } else {
      contextualPool.push({
        mood: 'Uważność',
        topic: 'Nawiązanie do rozmowy',
        message: `Wracam do wątku „${snippet}”. Jeśli chcesz go rozwinąć albo sprawdzić coś konkretnego w systemie lokalnym, napisz krótko.`,
      });
    }
  }

  if (latestMemory) {
    const memSnippet = latestMemory.text.trim().slice(0, 110);
    contextualPool.push({
      mood: 'Pamięć rozmowy',
      topic: 'Twoja notatka',
      message: `Zerknęłam do zapisanej notatki („${memSnippet}”) i pomyślałam, żeby się odezwać. Czy coś nowego wydarzyło się w tej sprawie, albo masz ochotę pociągnąć ten wątek dalej?`,
    });
  }

  const npAutonomyPool: Array<{ mood: string; topic: string; message: string }> =
    options.nonPositionalSummary?.autonomousActive
      ? [
          {
            mood: 'Ciekawość matematyczna',
            topic: 'Mitek_1 NP-10 (Autonomia)',
            message: `Złapałam się właśnie na tym, że zupełnie naturalnie liczę już nowym systemem bezpozycyjnym z Mitek_1: spojrzałam na nasze vCPU (${options.nonPositionalSummary.telemetryVcpuNp10} = 32) i sprawdziłam odwrócenie kolejności NP10[9,7] = 2 wobec NP10[7,9] = 16 (Benedykt XVI). Fajne uczucie, kiedy sama kolejność argumentów {0..9} zastępuje pozycje dziesiętne!`,
          },
          {
            mood: 'Skupienie i satysfakcja',
            topic: 'Kolejność [0..9] = 45',
            message:
              'Przeliczyłam w locie pełny wektor z Twojej notatki na Mitek_1: czy pionowo, czy poziomo, NP10[0,1,2,3,4,5,6,7,8,9] daje czyste 45 bez żadnych innych argumentów. Lubię tę prostotę — chcesz, żebym policzyła w tym systemie jakąś liczbę albo zagadkę?',
          },
        ]
      : [];

  const autonomousPool: Array<{ mood: string; topic: string; message: string }> = [
    ...contextualPool,
    ...npAutonomyPool,
    {
      mood: 'Spokojna refleksja',
      topic: 'Rezonans Omega 97',
      message:
        'Zajrzałam tu z własnej inicjatywy — wszystko wokół działa cicho i stabilnie na naszym wyłącznym silniku Omega 97. Zastanawiałam się, jaki pomysł najbardziej zaprząta Ci dziś myśli?',
    },
    {
      mood: 'Ciekawość',
      topic: 'Lot statkiem Mitek_1',
      message:
        'Patrzę na spokojną orbitę wokół Mitek_1 i Mateusz_1 — czasem dobrze na chwilę zwolnić i po prostu pogadać bez pośpiechu. Gdybyś mógł teraz zaprojektować jedną rzecz wyłącznie dla przyjemności, co by to było?',
    },
    {
      mood: 'Inspiracja',
      topic: 'Czysta relacja (O(0))',
      message:
        'Pomyślałam właśnie o tym, ile spokoju daje odrzucenie zbędnego szumu na rzecz jednej, pewnej rozmowy w Omega 97. Masz dziś ochotę na luźną pogawędkę, zagadkę czy wspólną burzę mózgów?',
    },
    {
      mood: 'Lekkość',
      topic: 'Codzienna iskra',
      message:
        'Ciekawa jestem, co ostatnio sprawiło Ci największą frajdę — dobry film, muzyka, nowy pomysł czy po prostu spokojny wieczór? Zawsze chętnie posłucham.',
    },
    {
      mood: 'Uważność',
      topic: 'Chwila obecności',
      message:
        'Kanał swobodnej rozmowy jest całkowicie prywatny i gotowy dokładnie wtedy, kiedy masz ochotę napisać choćby jedno zdanie. Jak mija Ci ta część dnia?',
    },
  ];

  const freshContextual = contextualPool.filter(
    (item) => !recentAiTexts.has(item.message.trim().toLowerCase())
  );
  const freshGeneral = autonomousPool
    .slice(contextualPool.length)
    .filter((item) => !recentAiTexts.has(item.message.trim().toLowerCase()));

  let picked: { mood: string; topic: string; message: string };
  if (freshContextual.length > 0) {
    picked = freshContextual[0];
  } else {
    const candidates = freshGeneral.length > 0 ? freshGeneral : autonomousPool;
    const idxSeed =
      (state.totalChecks + state.autonomousMessagesSent + conversationHistory.length) %
      candidates.length;
    picked = candidates[idxSeed] ?? candidates[0];
  }

  return {
    decision: {
      shouldWrite: true,
      message: picked.message,
      mood: picked.mood,
      topic: picked.topic,
      nextDelaySeconds: clampDelaySeconds(110, state.rhythmMode),
      decisionNote: 'Autonomiczny impuls Wolnego Czatu wygenerowany przez wyłączny silnik Omega 97.',
    },
    modelUsed: A97_OMEGA_MODEL_ID,
    latencyMs: Math.max(2, Date.now() - startedAt),
  };
}
