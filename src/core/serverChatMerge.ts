import type { NikolaChatMessage, VmTransmissionState } from '../types/transmission';
import { sanitizeServerChatHistory } from './serverSecurity';

export function hasExplicitClearChatOrBufferIntent(
  rawText: string,
  scope: 'messages' | 'buffer' | 'any' = 'any'
): boolean {
  const text = String(rawText ?? '').trim();
  if (!text) return false;
  const lower = text.toLowerCase();

  // Never treat negations ("nie usuwaj wiadomości", "bez czyszczenia bufora") as a clear command
  const hasNegationPrefix =
    /(?<![\p{L}\p{N}_])(?:nie|bez|przesta[ńn]|przestaj\w*|stop|never|don['’]?t|do\s+not)(?![\p{L}\p{N}_])\s+(?:[\p{L}\p{N}_]+\s+){0,2}(?:usu[ńn][\p{L}\p{N}_]*|wyczy[śs][ćc][\p{L}\p{N}_]*|czy[śs][ćc][\p{L}\p{N}_]*|skasuj[\p{L}\p{N}_]*|kasuj[\p{L}\p{N}_]*|opr[oó][żz]ni[\p{L}\p{N}_]*|zresetuj[\p{L}\p{N}_]*|resetuj[\p{L}\p{N}_]*|clear|purge)(?![\p{L}\p{N}_])/iu.test(
      lower
    );
  if (hasNegationPrefix) {
    return false;
  }

  // Never treat bug reports / questions about disappearing messages as a command to clear chat
  const isBugReportOrPassiveComplaint =
    /(?<![\p{L}\p{N}_])(?:usun[ęe][łl][oa]|wyczy[śs]ci[łl][oa]|skasowa[łl][oa]|znikaj[ąa]|znikn[ęe][łl][\p{L}\p{N}_]*|wyparowa[łl][\p{L}\p{N}_]*|gin[ąa]|zgin[ęe][łl][\p{L}\p{N}_]*|uciek[łl][\p{L}\p{N}_]*|utracon[oa]|napraw[\p{L}\p{N}_]*|dlaczego|czemu|gdzie\s+s[ąa])(?![\p{L}\p{N}_])/iu.test(
      lower
    ) &&
    !/(?<![\p{L}\p{N}_])(?:usu[ńn]|wyczy[śs][ćc]|skasuj|opr[oó][żz]nij|zresetuj|clear|purge|usun[ęe]li[śs]my|czy[śs]cili[śs]my|wyczy[śs]cili[śs]my)(?![\p{L}\p{N}_])/iu.test(
      lower
    );
  if (isBugReportOrPassiveComplaint) {
    return false;
  }

  const verbPattern =
    '(?<![\\p{L}\\p{N}_])(?:usu[ńn]|usun[ęe]li[\\p{L}\\p{N}_]*|wyczy[śs][ćc][\\p{L}\\p{N}_]*|czy[śs]cili[\\p{L}\\p{N}_]*|skasuj[\\p{L}\\p{N}_]*|kasuj[\\p{L}\\p{N}_]*|opr[oó][żz]nij[\\p{L}\\p{N}_]*|zresetuj[\\p{L}\\p{N}_]*|clear|purge)(?![\\p{L}\\p{N}_])';
  const msgTargets =
    '(?<![\\p{L}\\p{N}_])(?:wiadomo[śs][ćc][\\p{L}\\p{N}_]*|czat[\\p{L}\\p{N}_]*|histori[ęeia][\\p{L}\\p{N}_]*|rozmow[\\p{L}\\p{N}_]*|spontan[\\p{L}\\p{N}_]*|chat|messages?|history)(?![\\p{L}\\p{N}_])';
  const bufTargets =
    '(?<![\\p{L}\\p{N}_])(?:bufor[\\p{L}\\p{N}_]*|buffers?|cache|pami[ęe][ćc]\\s+podr[ęe]czn[\\p{L}\\p{N}_]*|kolejk[\\p{L}\\p{N}_]*|konsol[\\p{L}\\p{N}_]*)(?![\\p{L}\\p{N}_])';

  const targetPattern =
    scope === 'messages'
      ? msgTargets
      : scope === 'buffer'
        ? bufTargets
        : `(?:${msgTargets}|${bufTargets})`;

  const clearRe = new RegExp(`${verbPattern}[\\s\\S]{0,80}${targetPattern}`, 'iu');
  return clearRe.test(lower);
}

function parseTsOrFallback(ts: string | undefined, fallbackIdx: number): number {
  if (!ts) return fallbackIdx;
  const parsed = Date.parse(ts);
  return Number.isFinite(parsed) ? parsed : fallbackIdx;
}

export function mergeChatMessagesPreservingConcurrent(
  currentMessages: NikolaChatMessage[],
  incomingMessages: NikolaChatMessage[],
  maxMessages = 80
): NikolaChatMessage[] {
  const current = Array.isArray(currentMessages) ? currentMessages : [];
  const incoming = Array.isArray(incomingMessages) ? incomingMessages : [];
  if (current.length === 0) return sanitizeServerChatHistory(incoming, maxMessages);
  if (incoming.length === 0) return sanitizeServerChatHistory(current, maxMessages);

  const byId = new Map<string, { msg: NikolaChatMessage; order: number }>();
  let orderSeq = 0;

  for (const msg of current) {
    if (!msg?.id) continue;
    byId.set(msg.id, { msg, order: orderSeq++ });
  }

  for (const msg of incoming) {
    if (!msg?.id) continue;
    const prev = byId.get(msg.id);
    if (prev) {
      byId.set(msg.id, {
        msg: msg.content || prev.msg.content.length === 0 ? msg : prev.msg,
        order: prev.order,
      });
    } else {
      byId.set(msg.id, { msg, order: orderSeq++ });
    }
  }

  const merged = Array.from(byId.values())
    .sort((a, b) => {
      const ta = parseTsOrFallback(a.msg.ts, a.order);
      const tb = parseTsOrFallback(b.msg.ts, b.order);
      if (ta !== tb) return ta - tb;
      return a.order - b.order;
    })
    .map((entry) => entry.msg);

  return sanitizeServerChatHistory(merged, maxMessages);
}

export function mergeVmStateAfterAsyncOp(
  currentState: VmTransmissionState,
  nextState: VmTransmissionState,
  options: {
    clearOccurredDuringOp?: boolean;
    isClearResult?: boolean;
    maxMessages?: number;
  } = {}
): VmTransmissionState {
  const maxMessages = options.maxMessages ?? 80;

  if (options.isClearResult) {
    return {
      ...nextState,
      chatMessages: sanitizeServerChatHistory(nextState.chatMessages, maxMessages),
    };
  }

  if (options.clearOccurredDuringOp) {
    // An intentional chat clear happened while this background operation was running:
    // keep the freshly cleared chatMessages instead of resurrecting stale pre-clear messages.
    return {
      ...nextState,
      syncRevision: Math.max(currentState.syncRevision, nextState.syncRevision),
      chatMessages: sanitizeServerChatHistory(currentState.chatMessages, maxMessages),
    };
  }

  return {
    ...nextState,
    syncRevision: Math.max(currentState.syncRevision, nextState.syncRevision),
    chatMessages: mergeChatMessagesPreservingConcurrent(
      currentState.chatMessages,
      nextState.chatMessages,
      maxMessages
    ),
  };
}

export function isExplicitChatClearTransition(
  prevState: VmTransmissionState,
  incomingState: VmTransmissionState,
  reason?: string
): boolean {
  if (reason && /wyczyszczon|purge|clear_chat/i.test(reason)) {
    return true;
  }
  const prevTopLogId = prevState.eventLog?.[0]?.id ?? '';
  const nextTopLog = incomingState.eventLog?.[0];
  if (
    nextTopLog &&
    nextTopLog.id !== prevTopLogId &&
    /(?:wyczyszczono histori[ęe] czatu|\[shadow · purge\])/i.test(nextTopLog.message ?? '')
  ) {
    return true;
  }
  const prevIds = new Set(prevState.chatMessages.map((m) => m.id));
  const hasNewPurgeCard = incomingState.chatMessages.some(
    (m) => !prevIds.has(m.id) && (m.id.startsWith('msg-shadow-purge-') || m.id.startsWith('msg-shadow-sync-'))
  );
  if (hasNewPurgeCard) {
    return true;
  }
  return false;
}

export function mergeClientVmStatePreservingChat(
  prevState: VmTransmissionState,
  incomingState: VmTransmissionState,
  options: {
    allowClear?: boolean;
    reason?: string;
    maxMessages?: number;
  } = {}
): VmTransmissionState {
  const maxMessages = options.maxMessages ?? 80;
  const isClear =
    Boolean(options.allowClear) ||
    isExplicitChatClearTransition(prevState, incomingState, options.reason);

  if (isClear) {
    return {
      ...incomingState,
      chatMessages: sanitizeServerChatHistory(incomingState.chatMessages, maxMessages),
    };
  }

  // Guard against stale async vm:state snapshots dropping newer chat messages
  const mergedMessages = mergeChatMessagesPreservingConcurrent(
    prevState.chatMessages,
    incomingState.chatMessages,
    maxMessages
  );

  return {
    ...incomingState,
    syncRevision: Math.max(prevState.syncRevision, incomingState.syncRevision),
    chatMessages: mergedMessages,
  };
}
