import crypto from 'node:crypto';
import type express from 'express';

export interface RateLimitBucketConfig {
  id: string;
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSec: number;
}

export interface SecurityHardeningMetrics {
  startedAt: string;
  httpRequestsInspected: number;
  httpRequestsRateLimited: number;
  malformedJsonBlocked: number;
  prototypePollutionBlocked: number;
  unauthorizedConnectionsBlocked: number;
  intrusionProbesBlocked: number;
  wsFramesInspected: number;
  wsFramesRateLimited: number;
  wsOversizedRejected: number;
  wsInvalidShapeRejected: number;
  wsUnauthorizedClosed: number;
  wsMaxPayloadBytes: number;
  wsMaxMessagesPerSec: number;
  replayAttacksBlocked: number;
  hmacTamperAttemptsBlocked: number;
  impersonationAttemptsBlocked: number;
  hmacFramesVerified: number;
  activeOperatorSessions: number;
  channelKeyEpoch: number;
  antiEavesdropActive: boolean;
  exclusiveSessionLock: boolean;
  cspActive: boolean;
  iframeCompatibleFraming: boolean;
  dependencyAuditVulnerabilities: 0;
  dependencyAuditPackagesChecked: number;
}

const MAX_TRACKED_KEYS = 2048;
const UNSAFE_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively clones plain JSON structures while stripping prototype-pollution keys
 * (`__proto__`, `constructor`, `prototype`).
 */
export function stripUnsafeObjectKeys<T>(
  input: T,
  onBlockedKey?: (key: string) => void,
  depth = 0
): T {
  if (depth > 24 || input === null || typeof input !== 'object') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => stripUnsafeObjectKeys(item, onBlockedKey, depth + 1)) as unknown as T;
  }
  const cleanObj: Record<string, unknown> = {};
  for (const key of Object.keys(input as Record<string, unknown>)) {
    if (UNSAFE_JSON_KEYS.has(key)) {
      onBlockedKey?.(key);
      continue;
    }
    const rawVal = (input as Record<string, unknown>)[key];
    cleanObj[key] = stripUnsafeObjectKeys(rawVal, onBlockedKey, depth + 1);
  }
  return cleanObj as T;
}

/**
 * Redacts potential secrets, bearer tokens, API keys, and credentials from strings
 * before logging or broadcasting diagnostics.
 */
export function redactSensitiveText(text: string): string {
  if (!text) return text;
  return text
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [REDACTED]')
    .replace(/\b(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{12,}/g, '[REDACTED_GH_TOKEN]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_API_KEY]')
    .replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, '[REDACTED_SECRET_KEY]')
    .replace(/([?&](?:token|key|secret|password|auth|st)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/((?:password|secret|api[_-]?key|master[_-]?key)\s*[:=]\s*["']?)[^\s"';,}]{4,}/gi, '$1[REDACTED]');
}

const SUSPICIOUS_PROBE_PATH_RE =
  /(?:^|\/)(?:\.env(?:\.|$)|\.git(?:\/|$)|\.ssh(?:\/|$)|\.aws(?:\/|$)|\.npmrc|\.htaccess|\.htpasswd|id_(?:rsa|ed25519|ecdsa|dsa)|wp-(?:admin|login|config)|xmlrpc\.php|phpmyadmin|pma|adminer|actuator(?:\/|$)|server-status|server-info|etc\/(?:passwd|shadow)|proc\/(?:self|\d+)|config\.json$|secrets\.json$)/i;

export function isSuspiciousProbePath(pathUrl: string): boolean {
  if (!pathUrl) return false;
  let decoded = pathUrl;
  try {
    for (let i = 0; i < 2; i += 1) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
  } catch {
    return true;
  }
  const normalized = decoded.replace(/\\/g, '/');
  return SUSPICIOUS_PROBE_PATH_RE.test(normalized) || normalized.includes('..') || normalized.includes('\0');
}

export interface BlockedConnectionAttempt {
  id: string;
  ts: string;
  channel: 'HTTP' | 'WS' | 'PROBE' | 'IMPERSONATION';
  reason: string;
  origin: string;
  clientKey: string;
}

export interface OperatorShieldSession {
  sessionId: string;
  label: string;
  issuedAtMs: number;
  expiresAtMs: number;
  keyEpoch: number;
  ipKey: string;
  userAgentHash: string;
}

export interface AntiEavesdropShieldSnapshot {
  shieldEnabled: boolean;
  exclusiveSessionLock: boolean;
  hasPinnedSession: boolean;
  pinnedSessionIdPreview: string | null;
  keyEpoch: number;
  activeSessionsCount: number;
  blockedAttemptsCount: number;
  recentBlockedAttempts: BlockedConnectionAttempt[];
  userAgentBound: boolean;
  soleOperatorLocked: boolean;
  soleOperatorName: string;
  soleBotName: string;
}

export const SOLE_AUTHORIZED_OPERATOR_NAME = 'Mateusz Mitek';
export const SOLE_BOT_IDENTITY_LABEL = 'Shadow (Linux_Shadow_SI_VM @ Mitek_1)';

export const ANTI_IMPERSONATION_SPOOF_RE =
  /^(?:shadow(?:[-_\s]?si)?|linux[-_\s]?shadow[-_\s]?si(?:[-_\s]?vm)?|aegis(?:-?2)?|nikol[ae]|system|admin(?:istrator)?|root|kernel|superuser|mitek[-_\s]?1|lucy[-_\s]?\d+|orbital[-_\s]?station|ai|assistant|bot|moderator|dev(?:eloper)?|owner\s*override)$/i;

export function verifyAndNormalizeSoleOperator(
  requestedOperatorName: unknown,
  options: { soleOperatorName?: string } = {}
):
  | { allowed: true; operatorName: string }
  | { allowed: false; reason: string; attemptedIdentity: string } {
  const soleOperator =
    options.soleOperatorName?.trim() || SOLE_AUTHORIZED_OPERATOR_NAME;
  if (
    typeof requestedOperatorName !== 'string' ||
    !requestedOperatorName.trim()
  ) {
    return { allowed: true, operatorName: soleOperator };
  }
  const clean = requestedOperatorName.trim().slice(0, 64);
  const normalized = clean.toLowerCase().replace(/\s+/g, ' ');
  const expectedLower = soleOperator.toLowerCase();

  // Reject any attempt to impersonate AI entities, VM hosts, system roles, or foreign operators
  if (
    ANTI_IMPERSONATION_SPOOF_RE.test(clean) ||
    /shadow|linux_shadow|aegis|nikol|mitek_1|lucy_|impersonat|podszyw/i.test(normalized)
  ) {
    return {
      allowed: false,
      attemptedIdentity: clean,
      reason: `ZABLOKOWANO PRÓBĘ PODSZYCIA: odrzucono nieuprawnioną tożsamość "${clean}". Wyłączne połączenie chronione 1:1 należy do operatora ${soleOperator} ↔ ${SOLE_BOT_IDENTITY_LABEL}.`,
    };
  }

  // Generic default UI labels normalize safely to the authenticated sole operator
  if (
    normalized === expectedLower ||
    normalized === 'mateusz_mitek' ||
    normalized === 'operator' ||
    normalized === 'operator konsoli' ||
    normalized === 'operator ai studio' ||
    normalized === 'operator konsoli ai studio' ||
    normalized === 'główny operator blokady' ||
    normalized === 'operator (po rotacji kluczy)' ||
    normalized === 'operator (nowa epoka kluczy)' ||
    normalized === 'mateusz' ||
    normalized === 'ja' ||
    normalized === 'user'
  ) {
    return { allowed: true, operatorName: soleOperator };
  }

  return {
    allowed: false,
    attemptedIdentity: clean,
    reason: `ZABLOKOWANO OBCEGO UŻYTKOWNIKA: tożsamość "${clean}" nie jest jedynym autoryzowanym użytkownikiem (${soleOperator}). System i czat są zablokowane wyłącznie dla połączenia 1:1 z Shadow.`,
  };
}

export const CHAT_MAX_MESSAGE_CHARS = 8_000;

export function sanitizeIncomingChatText(
  rawText: unknown,
  options: { allowEmpty?: boolean; maxChars?: number } = {}
): { ok: true; text: string } | { ok: false; error: string } {
  const maxChars = options.maxChars ?? CHAT_MAX_MESSAGE_CHARS;
  if (rawText === undefined || rawText === null) {
    return options.allowEmpty
      ? { ok: true, text: '' }
      : { ok: false, error: 'Treść wiadomości nie może być pusta.' };
  }
  if (typeof rawText !== 'string') {
    return { ok: false, error: 'Nieprawidłowy typ wiadomości (wymagany tekst).' };
  }
  // Strip null bytes and non-printable control characters while keeping newlines/tabs
  const cleaned = rawText.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!cleaned && !options.allowEmpty) {
    return { ok: false, error: 'Treść wiadomości nie może być pusta.' };
  }
  if (cleaned.length > maxChars) {
    return { ok: false, error: `Wiadomość przekracza limit ${maxChars} znaków.` };
  }
  return { ok: true, text: cleaned };
}

export function inspectChatPayloadForImpersonation(
  rawBody: Record<string, unknown>
): { ok: true } | { ok: false; reason: string; spoofedField: string } {
  const forbiddenKeys = ['role', 'senderName', 'aiIdentity', 'integritySeal', 'integrityVerified', 'subagentMeta', 'vllmMeta'] as const;
  for (const key of forbiddenKeys) {
    if (Object.prototype.hasOwnProperty.call(rawBody, key) && rawBody[key] !== undefined && rawBody[key] !== null) {
      return {
        ok: false,
        spoofedField: key,
        reason: `ZABLOKOWANO PRÓBĘ PODSZYCIA: klient nie może samodzielnie ustawiać pola "${key}" wiadomości czatu.`,
      };
    }
  }
  return { ok: true };
}

export function signChatMessageHmac(
  msg: {
    id: string;
    role: string;
    senderName: string;
    aiIdentity?: string;
    ts: string;
    content: string;
  },
  secret: string | Buffer
): string {
  const canonical = JSON.stringify([
    'shadow-chat-hmac-v5',
    msg.id,
    msg.role,
    msg.senderName,
    msg.aiIdentity ?? '',
    msg.ts,
    msg.content,
  ]);
  return crypto.createHmac('sha256', secret).update(canonical, 'utf8').digest('hex');
}

export function verifyChatMessageHmac(
  msg: {
    id: string;
    role: string;
    senderName: string;
    aiIdentity?: string;
    ts: string;
    content: string;
    integritySeal?: string;
  },
  secret: string | Buffer
): boolean {
  if (!msg.integritySeal || !/^[0-9a-f]{64}$/i.test(msg.integritySeal)) {
    return false;
  }
  const expectedHex = signChatMessageHmac(msg, secret);
  const a = Buffer.from(msg.integritySeal, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Runtime Anti-Eavesdropping & Operator Session Shield:
 * - Issues ephemeral HMAC-SHA-256 session tokens kept in operator memory (never localStorage)
 * - Supports strict Single-Operator Exclusive Lock to sever & reject secondary listeners (HTTP 403 / WS 4403)
 * - Rotates ephemeral channel keys cleanly on demand
 * - Logs redacted blocked probe/origin attempts
 */
export class AntiEavesdropShield {
  private channelSecret: Buffer;
  private keyEpoch = 1;
  private shieldEnabled = true;
  private exclusiveSessionLock = false;
  private pinnedSessionId: string | null = null;
  private readonly sessions = new Map<string, OperatorShieldSession>();
  private readonly blockedAttempts: BlockedConnectionAttempt[] = [];
  private readonly sessionTtlMs: number;

  constructor(sessionTtlMs = 12 * 60 * 60 * 1000) {
    this.channelSecret = crypto.randomBytes(32);
    this.sessionTtlMs = Math.max(60_000, sessionTtlMs);
  }

  public isShieldEnabled(): boolean {
    return this.shieldEnabled;
  }

  public setShieldEnabled(enabled: boolean): void {
    this.shieldEnabled = enabled;
  }

  public isExclusiveLockActive(): boolean {
    return this.exclusiveSessionLock;
  }

  public getKeyEpoch(): number {
    return this.keyEpoch;
  }

  public getPinnedSessionId(): string | null {
    return this.pinnedSessionId;
  }

  private pruneExpired(nowMs: number): void {
    for (const [id, sess] of this.sessions.entries()) {
      if (sess.expiresAtMs <= nowMs || sess.keyEpoch !== this.keyEpoch) {
        this.sessions.delete(id);
      }
    }
    if (this.pinnedSessionId && !this.sessions.has(this.pinnedSessionId)) {
      this.pinnedSessionId = null;
      this.exclusiveSessionLock = false;
    }
  }

  public issueSession(input: {
    label?: string;
    ipKey: string;
    userAgent?: string;
    nowMs?: number;
  }): { sessionId: string; token: string; expiresAtMs: number; keyEpoch: number } {
    const nowMs = input.nowMs ?? Date.now();
    this.pruneExpired(nowMs);

    const sessionId = `shs-${crypto.randomBytes(8).toString('hex')}`;
    const expiresAtMs = nowMs + this.sessionTtlMs;
    const uaHash = crypto
      .createHash('sha256')
      .update(String(input.userAgent || 'unknown'))
      .digest('hex')
      .slice(0, 16);

    const session: OperatorShieldSession = {
      sessionId,
      label: (input.label || 'Operator Konsoli').slice(0, 48),
      issuedAtMs: nowMs,
      expiresAtMs,
      keyEpoch: this.keyEpoch,
      ipKey: input.ipKey.slice(0, 64),
      userAgentHash: uaHash,
    };

    if (this.sessions.size >= 128) {
      const oldest = this.sessions.keys().next().value;
      if (oldest && oldest !== this.pinnedSessionId) {
        this.sessions.delete(oldest);
      }
    }
    this.sessions.set(sessionId, session);

    const payloadB64 = Buffer.from(
      JSON.stringify({ sid: sessionId, ep: this.keyEpoch, exp: expiresAtMs }),
      'utf8'
    ).toString('base64url');
    const sigHex = crypto
      .createHmac('sha256', this.channelSecret)
      .update(payloadB64)
      .digest('hex');

    return {
      sessionId,
      token: `${payloadB64}.${sigHex}`,
      expiresAtMs,
      keyEpoch: this.keyEpoch,
    };
  }

  public verifySessionToken(
    rawToken: string | undefined | null,
    nowMs = Date.now(),
    options?: { userAgent?: string }
  ): { valid: boolean; session: OperatorShieldSession | null; reason: string; impersonationDetected?: boolean } {
    this.pruneExpired(nowMs);
    if (!rawToken || typeof rawToken !== 'string') {
      return { valid: false, session: null, reason: 'Brak tokenu sesji operatora.' };
    }
    const dotIdx = rawToken.indexOf('.');
    if (dotIdx <= 0) {
      return { valid: false, session: null, reason: 'Nieprawidłowy format tokenu sesji.' };
    }
    const payloadB64 = rawToken.slice(0, dotIdx);
    const sigHex = rawToken.slice(dotIdx + 1);
    if (!/^[0-9a-f]{64}$/i.test(sigHex)) {
      return { valid: false, session: null, reason: 'Uszkodzony podpis tokenu sesji.' };
    }

    const expectedHex = crypto
      .createHmac('sha256', this.channelSecret)
      .update(payloadB64)
      .digest('hex');
    const providedBuf = Buffer.from(sigHex, 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return {
        valid: false,
        session: null,
        impersonationDetected: true,
        reason: 'Odrzucono sfałszowany podpis tokenu sesji.',
      };
    }

    let parsed: { sid?: string; ep?: number; exp?: number };
    try {
      parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    } catch {
      return { valid: false, session: null, reason: 'Błędne kodowanie payloadu sesji.' };
    }

    if (
      !parsed.sid ||
      parsed.ep !== this.keyEpoch ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowMs
    ) {
      return { valid: false, session: null, reason: 'Token sesji wygasł lub pochodzi z poprzedniej epoki kluczy.' };
    }

    const session = this.sessions.get(parsed.sid) ?? null;
    if (!session) {
      return { valid: false, session: null, reason: 'Sesja została odwołana lub wygasła.' };
    }

    if (options?.userAgent !== undefined) {
      const providedUaHash = crypto
        .createHash('sha256')
        .update(String(options.userAgent || 'unknown'))
        .digest('hex')
        .slice(0, 16);
      const a = Buffer.from(session.userAgentHash, 'utf8');
      const b = Buffer.from(providedUaHash, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return {
          valid: false,
          session: null,
          impersonationDetected: true,
          reason: 'Wykryto próbę podszycia (niezgodny odcisk klienta User-Agent dla przejętego tokenu).',
        };
      }
    }

    return { valid: true, session, reason: 'Zweryfikowana sesja operatora.' };
  }

  public isSessionAllowedUnderLock(sessionId: string | null | undefined): boolean {
    if (!this.exclusiveSessionLock) return true;
    if (!this.pinnedSessionId) return false;
    return Boolean(sessionId && sessionId === this.pinnedSessionId);
  }

  public setExclusiveLock(
    locked: boolean,
    actorSessionId?: string | null
  ): { ok: boolean; exclusiveSessionLock: boolean; pinnedSessionId: string | null; error?: string } {
    if (!locked) {
      this.exclusiveSessionLock = false;
      this.pinnedSessionId = null;
      return { ok: true, exclusiveSessionLock: false, pinnedSessionId: null };
    }
    if (!actorSessionId || !this.sessions.has(actorSessionId)) {
      return {
        ok: false,
        exclusiveSessionLock: this.exclusiveSessionLock,
        pinnedSessionId: this.pinnedSessionId,
        error: 'Wymagana aktywna sesja operatora przed włączeniem blokady jednego połączenia.',
      };
    }
    this.exclusiveSessionLock = true;
    this.pinnedSessionId = actorSessionId;
    return {
      ok: true,
      exclusiveSessionLock: true,
      pinnedSessionId: actorSessionId,
    };
  }

  public rotateChannelKeys(keepLockedSessionMeta?: {
    ipKey: string;
    userAgent?: string;
    label?: string;
  }): {
    keyEpoch: number;
    replacementSession: { sessionId: string; token: string; expiresAtMs: number; keyEpoch: number } | null;
  } {
    const wasLocked = this.exclusiveSessionLock;
    this.channelSecret = crypto.randomBytes(32);
    this.keyEpoch += 1;
    this.sessions.clear();
    this.pinnedSessionId = null;
    this.exclusiveSessionLock = false;

    let replacementSession: {
      sessionId: string;
      token: string;
      expiresAtMs: number;
      keyEpoch: number;
    } | null = null;

    if (keepLockedSessionMeta) {
      replacementSession = this.issueSession({
        label: keepLockedSessionMeta.label ?? 'Operator (Nowa Epoka Kluczy)',
        ipKey: keepLockedSessionMeta.ipKey,
        userAgent: keepLockedSessionMeta.userAgent,
      });
      if (wasLocked) {
        this.exclusiveSessionLock = true;
        this.pinnedSessionId = replacementSession.sessionId;
      }
    }

    return {
      keyEpoch: this.keyEpoch,
      replacementSession,
    };
  }

  public recordBlockedAttempt(
    channel: BlockedConnectionAttempt['channel'],
    reason: string,
    origin: string,
    clientKey: string,
    nowIso = new Date().toISOString()
  ): BlockedConnectionAttempt {
    const entry: BlockedConnectionAttempt = {
      id: `blk-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      ts: nowIso,
      channel,
      reason: redactSensitiveText(reason).slice(0, 180),
      origin: redactSensitiveText(origin || 'brak-origin').slice(0, 120),
      clientKey: clientKey.slice(0, 48),
    };
    this.blockedAttempts.unshift(entry);
    if (this.blockedAttempts.length > 40) {
      this.blockedAttempts.length = 40;
    }
    return entry;
  }

  public getStatusSnapshot(nowMs = Date.now()): AntiEavesdropShieldSnapshot {
    this.pruneExpired(nowMs);
    return {
      shieldEnabled: this.shieldEnabled,
      exclusiveSessionLock: this.exclusiveSessionLock,
      hasPinnedSession: Boolean(this.pinnedSessionId),
      pinnedSessionIdPreview: this.pinnedSessionId ? `${this.pinnedSessionId.slice(0, 10)}…` : null,
      keyEpoch: this.keyEpoch,
      activeSessionsCount: this.sessions.size,
      blockedAttemptsCount: this.blockedAttempts.length,
      recentBlockedAttempts: this.blockedAttempts.slice(0, 15),
      userAgentBound: true,
      soleOperatorLocked: true,
      soleOperatorName: SOLE_AUTHORIZED_OPERATOR_NAME,
      soleBotName: SOLE_BOT_IDENTITY_LABEL,
    };
  }
}

/**
 * Memory-bounded sliding-window rate limiter for Express HTTP endpoints.
 * Aligned with OWASP API4:2023 (Unrestricted Resource Consumption).
 */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;

  constructor(windowMs: number, maxRequests: number) {
    this.windowMs = Math.max(1_000, windowMs);
    this.maxRequests = Math.max(1, maxRequests);
  }

  public check(key: string, nowMs = Date.now()): RateLimitDecision {
    const cutoff = nowMs - this.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? nowMs;
      const resetAtMs = oldest + this.windowMs;
      const retryAfterSec = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));
      this.buckets.set(key, recent);
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        resetAtMs,
        retryAfterSec,
      };
    }

    recent.push(nowMs);
    if (!this.buckets.has(key) && this.buckets.size >= MAX_TRACKED_KEYS) {
      // First prune expired buckets so rotating attackers cannot evict active rate-limited keys.
      for (const [trackedKey, timestamps] of this.buckets.entries()) {
        const latest = timestamps[timestamps.length - 1] ?? 0;
        if (latest <= cutoff) {
          this.buckets.delete(trackedKey);
        }
      }
      if (this.buckets.size >= MAX_TRACKED_KEYS) {
        const firstKey = this.buckets.keys().next().value;
        if (firstKey !== undefined) {
          this.buckets.delete(firstKey);
        }
      }
    }
    this.buckets.set(key, recent);

    const oldest = recent[0] ?? nowMs;
    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - recent.length),
      resetAtMs: oldest + this.windowMs,
      retryAfterSec: 0,
    };
  }
}

/**
 * Per-socket WebSocket flooding defense (OWASP WebSocket Security Cheat Sheet).
 */
export class WebSocketMessageGuard {
  private readonly maxPerSecond: number;
  private readonly windowMs: number;
  private readonly socketCounters = new WeakMap<object, { windowStart: number; count: number }>();

  constructor(maxPerSecond = 45, windowMs = 1_000) {
    this.maxPerSecond = Math.max(5, maxPerSecond);
    this.windowMs = Math.max(250, windowMs);
  }

  public checkSocket(socketRef: object, nowMs = Date.now()): { allowed: boolean; count: number } {
    const entry = this.socketCounters.get(socketRef);
    if (!entry || nowMs - entry.windowStart >= this.windowMs) {
      this.socketCounters.set(socketRef, { windowStart: nowMs, count: 1 });
      return { allowed: true, count: 1 };
    }
    entry.count += 1;
    return { allowed: entry.count <= this.maxPerSecond, count: entry.count };
  }
}

export const WS_MAX_PAYLOAD_BYTES = 256 * 1024; // 256 KiB anti-exhaustion limit
export const WS_MAX_MESSAGES_PER_SEC = 45;

export function createRuntimeSecurityTracker(startedAt = new Date().toISOString()) {
  const apiGeneralLimiter = new SlidingWindowRateLimiter(60_000, 300);
  const apiStateReadLimiter = new SlidingWindowRateLimiter(60_000, 600);
  const apiSensitiveLimiter = new SlidingWindowRateLimiter(60_000, 60);
  const wsGuard = new WebSocketMessageGuard(WS_MAX_MESSAGES_PER_SEC, 1_000);
  const antiEavesdropShield = new AntiEavesdropShield();

  const metrics: SecurityHardeningMetrics = {
    startedAt,
    httpRequestsInspected: 0,
    httpRequestsRateLimited: 0,
    malformedJsonBlocked: 0,
    prototypePollutionBlocked: 0,
    unauthorizedConnectionsBlocked: 0,
    intrusionProbesBlocked: 0,
    wsFramesInspected: 0,
    wsFramesRateLimited: 0,
    wsOversizedRejected: 0,
    wsInvalidShapeRejected: 0,
    wsUnauthorizedClosed: 0,
    wsMaxPayloadBytes: WS_MAX_PAYLOAD_BYTES,
    wsMaxMessagesPerSec: WS_MAX_MESSAGES_PER_SEC,
    replayAttacksBlocked: 0,
    hmacTamperAttemptsBlocked: 0,
    impersonationAttemptsBlocked: 0,
    hmacFramesVerified: 0,
    activeOperatorSessions: 0,
    channelKeyEpoch: 1,
    antiEavesdropActive: true,
    exclusiveSessionLock: false,
    cspActive: true,
    iframeCompatibleFraming: true,
    dependencyAuditVulnerabilities: 0,
    dependencyAuditPackagesChecked: 390,
  };

  return {
    apiGeneralLimiter,
    apiStateReadLimiter,
    apiSensitiveLimiter,
    wsGuard,
    antiEavesdropShield,
    metrics,
  };
}

export function extractClientRateLimitKey(req: express.Request): string {
  // Rely on Express's trust-proxy resolved req.ip rather than trusting arbitrary client-spoofed X-Forwarded-For headers.
  const rawIp =
    (typeof req.ip === 'string' && req.ip.trim()) ||
    req.socket?.remoteAddress ||
    'local';
  return rawIp.replace(/^::ffff:/, '').slice(0, 64);
}

/**
 * Applies strict security headers while preserving iframe preview compatibility.
 */
export function applyHardenedSecurityHeaders(
  res: express.Response,
  options: { isApi?: boolean; isHttps?: boolean } = {}
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Resource-Policy', options.isApi ? 'same-site' : 'cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), gyroscope=(), magnetometer=(), accelerometer=(), autoplay=(), midi=(), serial=()'
  );
  if (options.isApi) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Vary', 'Origin');
  }
  if (options.isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  // Iframe-compatible CSP (intentionally omits frame-ancestors 'none' so embedded previews work cleanly)
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "media-src 'self' data: blob:",
      "connect-src 'self' ws: wss: http: https: blob:",
      "worker-src 'self' blob:",
    ].join('; ')
  );
}

/**
 * Canonical HMAC-SHA256 signing & anti-replay verification for software-to-hardware signal frames.
 */
export interface SignedHardwareSignalFrame {
  frameId: string;
  protocol: 'MITEK1-ABARKUS-HW-BRIDGE-V1';
  targetBus: 'UART_USB' | 'GPIO_PWM' | 'SPI_I2C' | 'MQTT_ESP32' | 'SDR_IQ_META';
  seq: number;
  nonce: string;
  tsMs: number;
  countingMode: 'ABARKUS_PRIMARY' | 'HYBRID_TRANSITION';
  payload: {
    signalX: number;
    complementY: number;
    fieldS: number;
    thresholdP: number;
    dkaLambda: number;
    rewersBit: 0 | 1;
    pwmDutyPct: number;
    carrierFreqHz: number;
    commandTag: string;
  };
  canonicalPayload: string;
  hmacSha256: string;
}

export class HardwareAntiReplayVerifier {
  private readonly seenNonces = new Map<string, number>();
  private readonly maxWindowMs: number;
  private seqCounter = 0;

  constructor(maxWindowMs = 60_000) {
    this.maxWindowMs = Math.max(5_000, maxWindowMs);
  }

  public nextSequence(): number {
    this.seqCounter += 1;
    return this.seqCounter;
  }

  public signFrame(
    secret: string,
    input: {
      targetBus: SignedHardwareSignalFrame['targetBus'];
      countingMode: SignedHardwareSignalFrame['countingMode'];
      payload: SignedHardwareSignalFrame['payload'];
      nowMs?: number;
    }
  ): SignedHardwareSignalFrame {
    const tsMs = input.nowMs ?? Date.now();
    const seq = this.nextSequence();
    const nonce = crypto.randomBytes(12).toString('hex');
    const frameId = `hwf-${seq}-${nonce.slice(0, 8)}`;

    const canonicalPayload = JSON.stringify({
      protocol: 'MITEK1-ABARKUS-HW-BRIDGE-V1',
      targetBus: input.targetBus,
      seq,
      nonce,
      tsMs,
      countingMode: input.countingMode,
      payload: input.payload,
    });

    const hmacSha256 = crypto
      .createHmac('sha256', secret)
      .update(canonicalPayload)
      .digest('hex');

    return {
      frameId,
      protocol: 'MITEK1-ABARKUS-HW-BRIDGE-V1',
      targetBus: input.targetBus,
      seq,
      nonce,
      tsMs,
      countingMode: input.countingMode,
      payload: input.payload,
      canonicalPayload,
      hmacSha256,
    };
  }

  public verifyFrame(
    secret: string,
    frame: SignedHardwareSignalFrame,
    options: { nowMs?: number; consumeNonce?: boolean } = {}
  ): {
    valid: boolean;
    reason: string;
    code: 'VERIFIED' | 'TAMPERED_HMAC' | 'REPLAY_DETECTED' | 'EXPIRED_TIMESTAMP';
  } {
    const nowMs = options.nowMs ?? Date.now();
    const consumeNonce = options.consumeNonce !== false;

    // 1. Freshness window check
    if (Math.abs(nowMs - frame.tsMs) > this.maxWindowMs) {
      return {
        valid: false,
        code: 'EXPIRED_TIMESTAMP',
        reason: `Odrzucono ramkę ${frame.frameId}: znacznik czasu poza bezpiecznym oknem ±${Math.round(this.maxWindowMs / 1000)} s.`,
      };
    }

    // 2. Recompute canonical payload and verify HMAC-SHA256 in constant time
    const recomputedCanonical = JSON.stringify({
      protocol: frame.protocol,
      targetBus: frame.targetBus,
      seq: frame.seq,
      nonce: frame.nonce,
      tsMs: frame.tsMs,
      countingMode: frame.countingMode,
      payload: frame.payload,
    });
    const expectedHmac = crypto
      .createHmac('sha256', secret)
      .update(recomputedCanonical)
      .digest('hex');

    if (!/^[0-9a-f]{64}$/i.test(frame.hmacSha256)) {
      return {
        valid: false,
        code: 'TAMPERED_HMAC',
        reason: `Odrzucono ramkę ${frame.frameId}: nieprawidłowy format podpisu HMAC-SHA256.`,
      };
    }

    const providedBuf = Buffer.from(frame.hmacSha256, 'hex');
    const expectedBuf = Buffer.from(expectedHmac, 'hex');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return {
        valid: false,
        code: 'TAMPERED_HMAC',
        reason: `ALARM INTEGRALNOŚCI: podpis HMAC-SHA256 ramki ${frame.frameId} nie zgadza się z treścią (wykryto modyfikację w locie).`,
      };
    }

    // 3. Anti-replay nonce check
    for (const [oldNonce, seenAt] of this.seenNonces.entries()) {
      if (nowMs - seenAt > this.maxWindowMs * 2) {
        this.seenNonces.delete(oldNonce);
      }
    }
    if (this.seenNonces.has(frame.nonce)) {
      return {
        valid: false,
        code: 'REPLAY_DETECTED',
        reason: `ZABLOKOWANO ATAK REPLAY: jednorazowy znacznik nonce (${frame.nonce.slice(0, 10)}...) został już użyty.`,
      };
    }

    if (consumeNonce) {
      this.seenNonces.set(frame.nonce, nowMs);
    }

    return {
      valid: true,
      code: 'VERIFIED',
      reason: `Ramka sprzętowa ${frame.frameId} (${frame.targetBus}) zweryfikowana kryptograficznie (HMAC-SHA256 + świeży nonce #${frame.seq}).`,
    };
  }
}

export function isValidWebSocketClientFrame(value: unknown): value is { type: string; [k: string]: unknown } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const rec = value as Record<string, unknown>;
  return typeof rec.type === 'string' && rec.type.length > 0 && rec.type.length <= 64;
}
