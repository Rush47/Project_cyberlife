import crypto from 'node:crypto';
import { isSafeServerEndpointUrl } from './vllmHybrid';

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export interface McpBaseOptions {
  endpointUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
  airGapActive?: boolean;
  fetchImpl?: typeof fetch;
  /** Force fresh initialize handshake instead of reusing cached Mcp-Session-Id */
  forceReinitialize?: boolean;
}

export interface McpToolCallOptions extends McpBaseOptions {
  toolName: string;
  args?: Record<string, unknown>;
}

export interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpToolCallResult<T = unknown> {
  ok: boolean;
  configured: boolean;
  data?: T;
  latencyMs?: number;
  error?: string;
  isError?: boolean;
  sessionId?: string;
  protocolVersion?: string;
  httpStatus?: number;
}

export interface McpToolsListResult {
  ok: boolean;
  configured: boolean;
  tools: McpToolDescriptor[];
  latencyMs?: number;
  error?: string;
  sessionId?: string;
  protocolVersion?: string;
  httpStatus?: number;
}

export interface McpDisconnectResult {
  ok: boolean;
  closedRemote: boolean;
  error?: string;
}

interface JsonRpcResponseEnvelope {
  jsonrpc?: string;
  id?: string | number | null;
  result?: unknown;
  error?: {
    code?: number;
    message?: string;
    data?: unknown;
  };
}

interface CachedMcpSession {
  key: string;
  endpointUrl: string;
  sessionId: string | null;
  protocolVersion: string;
  capabilities: Record<string, unknown>;
  serverInfo?: { name?: string; version?: string };
  initializedAtMs: number;
  lastUsedAtMs: number;
}

const SESSION_IDLE_TTL_MS = 10 * 60_000;
const DEFAULT_MCP_TIMEOUT_MS = 8_000;
const sessionCache = new Map<string, CachedMcpSession>();
const inflightInit = new Map<string, Promise<CachedMcpSession>>();

function buildSessionCacheKey(endpointUrl: string, apiKey?: string): string {
  const keyHash = apiKey?.trim()
    ? crypto.createHash('sha256').update(apiKey.trim(), 'utf8').digest('hex').slice(0, 12)
    : 'anon';
  return `${endpointUrl}::${keyHash}`;
}

export function clearMcpSessionCache(endpointUrl?: string): void {
  if (!endpointUrl) {
    sessionCache.clear();
    return;
  }
  const normalized = endpointUrl.trim();
  for (const [k, v] of sessionCache.entries()) {
    if (v.endpointUrl === normalized) {
      sessionCache.delete(k);
    }
  }
}

export function getActiveMcpSessionSnapshot(
  endpointUrl: string,
  apiKey?: string
): { active: boolean; sessionId: string | null; protocolVersion?: string; initializedAtMs?: number } {
  const cacheKey = buildSessionCacheKey(endpointUrl.trim(), apiKey);
  const entry = sessionCache.get(cacheKey);
  if (!entry) return { active: false, sessionId: null };
  if (Date.now() - entry.lastUsedAtMs > SESSION_IDLE_TTL_MS) {
    sessionCache.delete(cacheKey);
    return { active: false, sessionId: null };
  }
  return {
    active: true,
    sessionId: entry.sessionId,
    protocolVersion: entry.protocolVersion,
    initializedAtMs: entry.initializedAtMs,
  };
}

/**
 * Parses either a standard JSON response or an MCP SSE (`text/event-stream`) stream
 * containing `data: {...}` JSON-RPC frames.
 */
export async function parseMcpResponsePayload(
  res: Response,
  expectedRequestId?: string
): Promise<JsonRpcResponseEnvelope> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawBody = await res.text();
  if (!rawBody.trim()) {
    throw new Error('Serwer MCP zwrócił pustą odpowiedź HTTP.');
  }

  if (
    contentType.includes('text/event-stream') ||
    rawBody.trimStart().startsWith('event:') ||
    rawBody.trimStart().startsWith('data:')
  ) {
    const events = rawBody.replace(/\r\n/g, '\n').split(/\n\n+/);
    const parsedFrames: JsonRpcResponseEnvelope[] = [];

    for (const block of events) {
      const dataLines: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }
      }
      if (dataLines.length === 0) continue;
      const joined = dataLines.join('\n').trim();
      if (!joined || joined === '[DONE]') continue;
      try {
        const frame = JSON.parse(joined) as JsonRpcResponseEnvelope;
        if (frame && typeof frame === 'object') {
          parsedFrames.push(frame);
        }
      } catch {
        // Ignore keepalive/comment frames that aren't JSON
      }
    }

    if (parsedFrames.length === 0) {
      throw new Error('Strumień SSE serwera MCP nie zawierał prawidłowych ramek JSON-RPC.');
    }

    if (expectedRequestId) {
      const matched = parsedFrames.find((f) => String(f.id ?? '') === expectedRequestId);
      if (matched) return matched;
      throw new Error('Brak odpowiedzi MCP o oczekiwanym ID żądania.');
    }
    const withResultOrError = [...parsedFrames]
      .reverse()
      .find((f) => f.result !== undefined || f.error !== undefined);
    return withResultOrError ?? parsedFrames[parsedFrames.length - 1];
  }

  try {
    const parsed = JSON.parse(rawBody) as JsonRpcResponseEnvelope;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Odpowiedź MCP nie jest obiektem JSON-RPC.');
    }
    if (expectedRequestId && String(parsed.id ?? '') !== expectedRequestId) {
      throw new Error('Niezgodny identyfikator odpowiedzi MCP.');
    }
    return parsed;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`Nieprawidłowy JSON odpowiedzi MCP: ${detail}`);
  }
}

function buildMcpHeaders(apiKey?: string, sessionId?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
  };
  if (apiKey?.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }
  if (sessionId) {
    headers['Mcp-Session-Id'] = sessionId;
  }
  return headers;
}

async function fetchWithTimeout(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, {
      ...init,
      signal: controller.signal,
      redirect: 'error',
    });
  } finally {
    clearTimeout(timer);
  }
}

function extractMcpTextFromContent(rawResult: {
  structuredContent?: unknown;
  content?: Array<{ type?: string; text?: string }>;
}): string {
  if (Array.isArray(rawResult.content)) {
    const texts = rawResult.content
      .map((c) => (c && typeof c.text === 'string' ? c.text.trim() : ''))
      .filter(Boolean);
    if (texts.length > 0) return texts.join('\n');
  }
  if (rawResult.structuredContent !== undefined) {
    try {
      return JSON.stringify(rawResult.structuredContent);
    } catch {
      return String(rawResult.structuredContent);
    }
  }
  return '';
}

function validateEndpointPreconditions(
  opts: McpBaseOptions,
  targetLabel: string
): { ok: true; url: string; fetchFn: typeof fetch; timeoutMs: number } | { ok: false; configured: boolean; error: string } {
  if (opts.airGapActive) {
    return {
      ok: false,
      configured: Boolean(opts.endpointUrl?.trim()),
      error:
        'Tryb Flota lokalnie (Air-Gap) jest aktywny — zewnętrzne zapytania MCP są zablokowane przez firewall.',
    };
  }

  const rawUrl = opts.endpointUrl?.trim() ?? '';
  if (!rawUrl) {
    return {
      ok: false,
      configured: false,
      error: `Brak skonfigurowanego realnego endpointu MCP (${targetLabel}).`,
    };
  }

  const safeUrl = isSafeServerEndpointUrl(rawUrl);
  if (!safeUrl) {
    return {
      ok: false,
      configured: false,
      error: `Zablokowano niebezpieczny lub nieprawidłowy adres MCP: ${rawUrl}`,
    };
  }

  const fetchFn = opts.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return {
      ok: false,
      configured: true,
      error: 'Brak obsługi fetch w środowisku uruchomieniowym.',
    };
  }

  return {
    ok: true,
    url: safeUrl,
    fetchFn,
    timeoutMs: Math.max(500, opts.timeoutMs ?? DEFAULT_MCP_TIMEOUT_MS),
  };
}

class McpHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function performMcpHandshake(params: {
  url: string;
  apiKey?: string;
  timeoutMs: number;
  fetchFn: typeof fetch;
}): Promise<CachedMcpSession> {
  const { url, apiKey, timeoutMs, fetchFn } = params;
  const cacheKey = buildSessionCacheKey(url, apiKey);
  const initId = `mcp-init-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const initRes = await fetchWithTimeout(
    fetchFn,
    url,
    {
      method: 'POST',
      headers: buildMcpHeaders(apiKey, null),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: initId,
        method: 'initialize',
        params: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: {},
          },
          clientInfo: {
            name: 'Linux_Shadow_SI_VM',
            version: '10.0.0',
          },
        },
      }),
    },
    timeoutMs
  );

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    throw new McpHttpError(
      initRes.status,
      `Serwer MCP (${url}) odrzucił initialize HTTP ${initRes.status}${errText ? `: ${errText.slice(0, 140)}` : '.'}`
    );
  }

  const headerSessionId =
    initRes.headers.get('mcp-session-id')?.trim() ||
    initRes.headers.get('Mcp-Session-Id')?.trim() ||
    null;

  const initPayload = await parseMcpResponsePayload(initRes, initId);
  if (initPayload.error) {
    throw new Error(
      `Błąd MCP initialize (${initPayload.error.code ?? 'RPC'}): ${initPayload.error.message || 'nieznany błąd'}`
    );
  }

  const initResult = (initPayload.result && typeof initPayload.result === 'object'
    ? initPayload.result
    : {}) as {
    protocolVersion?: string;
    capabilities?: Record<string, unknown>;
    serverInfo?: { name?: string; version?: string };
  };

  // Send mandatory notifications/initialized before any tools/list or tools/call
  const notifRes = await fetchWithTimeout(
    fetchFn,
    url,
    {
      method: 'POST',
      headers: buildMcpHeaders(apiKey, headerSessionId),
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'notifications/initialized',
        params: {},
      }),
    },
    timeoutMs
  );

  if (!notifRes.ok && notifRes.status !== 202 && notifRes.status !== 204) {
    const errText = await notifRes.text().catch(() => '');
    throw new McpHttpError(
      notifRes.status,
      `Serwer MCP (${url}) odrzucił notifications/initialized HTTP ${notifRes.status}${errText ? `: ${errText.slice(0, 120)}` : '.'}`
    );
  }

  const nowMs = Date.now();
  const session: CachedMcpSession = {
    key: cacheKey,
    endpointUrl: url,
    sessionId: headerSessionId,
    protocolVersion: initResult.protocolVersion || MCP_PROTOCOL_VERSION,
    capabilities: initResult.capabilities ?? {},
    serverInfo: initResult.serverInfo,
    initializedAtMs: nowMs,
    lastUsedAtMs: nowMs,
  };
  sessionCache.set(cacheKey, session);
  return session;
}

async function ensureMcpSession(params: {
  url: string;
  apiKey?: string;
  timeoutMs: number;
  fetchFn: typeof fetch;
  forceReinitialize?: boolean;
}): Promise<CachedMcpSession> {
  const cacheKey = buildSessionCacheKey(params.url, params.apiKey);
  if (params.forceReinitialize) {
    sessionCache.delete(cacheKey);
  }

  const existing = sessionCache.get(cacheKey);
  if (existing && Date.now() - existing.lastUsedAtMs <= SESSION_IDLE_TTL_MS) {
    existing.lastUsedAtMs = Date.now();
    return existing;
  }
  if (existing) {
    sessionCache.delete(cacheKey);
  }

  const pending = inflightInit.get(cacheKey);
  if (pending) {
    return pending;
  }

  const initPromise = performMcpHandshake(params).finally(() => {
    inflightInit.delete(cacheKey);
  });
  inflightInit.set(cacheKey, initPromise);
  return initPromise;
}

async function executeMcpRpcWithSessionRecovery<TRes>(params: {
  url: string;
  apiKey?: string;
  timeoutMs: number;
  fetchFn: typeof fetch;
  forceReinitialize?: boolean;
  method: string;
  rpcParams?: Record<string, unknown>;
}): Promise<{
  session: CachedMcpSession;
  payload: JsonRpcResponseEnvelope;
  httpStatus: number;
  parsedResult: TRes;
}> {
  let forceInit = Boolean(params.forceReinitialize);
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const session = await ensureMcpSession({
      url: params.url,
      apiKey: params.apiKey,
      timeoutMs: params.timeoutMs,
      fetchFn: params.fetchFn,
      forceReinitialize: forceInit,
    });

    const rpcId = `mcp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const res = await fetchWithTimeout(
      params.fetchFn,
      params.url,
      {
        method: 'POST',
        headers: buildMcpHeaders(params.apiKey, session.sessionId),
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: rpcId,
          method: params.method,
          params: params.rpcParams ?? {},
        }),
      },
      params.timeoutMs
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const isExpiredSessionHttp =
        attempt === 1 &&
        session.sessionId !== null &&
        (res.status === 404 || res.status === 400 || res.status === 410);
      if (isExpiredSessionHttp) {
        sessionCache.delete(session.key);
        forceInit = true;
        lastError = new McpHttpError(res.status, `Wygasła sesja MCP HTTP ${res.status}`);
        continue;
      }
      throw new McpHttpError(
        res.status,
        `Serwer MCP (${params.url}) zwrócił HTTP ${res.status}${errText ? `: ${errText.slice(0, 140)}` : '.'}`
      );
    }

    const updatedHeaderSid = res.headers.get('mcp-session-id')?.trim();
    if (updatedHeaderSid) {
      session.sessionId = updatedHeaderSid;
    }
    session.lastUsedAtMs = Date.now();

    const payload = await parseMcpResponsePayload(res, rpcId);
    if (!payload.error && (payload.result === undefined || payload.result === null)) {
      throw new Error('Nieprawidłowa odpowiedź MCP: brak result.');
    }
    if (payload.error) {
      const isSessionRpcError =
        attempt === 1 &&
        session.sessionId !== null &&
        (payload.error.code === -32001 || /session/i.test(payload.error.message || ''));
      if (isSessionRpcError) {
        sessionCache.delete(session.key);
        forceInit = true;
        lastError = new Error(payload.error.message || 'Session expired');
        continue;
      }
    }

    return {
      session,
      payload,
      httpStatus: res.status,
      parsedResult: (payload.result ?? {}) as TRes,
    };
  }

  throw lastError instanceof Error ? lastError : new Error('Nie udało się odnowić sesji MCP.');
}

function formatMcpError(err: unknown, url: string): { message: string; httpStatus?: number } {
  if (err instanceof McpHttpError) {
    return { message: err.message, httpStatus: err.status };
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError') {
      return { message: `Przekroczono limit czasu połączenia z MCP (${url}).` };
    }
    return { message: err.message };
  }
  return { message: 'Błąd sieci przy połączeniu z MCP.' };
}

/**
 * Lists available MCP tools via full session lifecycle:
 * initialize -> notifications/initialized -> tools/list.
 */
export async function listRealMcpTools(opts: McpBaseOptions): Promise<McpToolsListResult> {
  const pre = validateEndpointPreconditions(opts, 'tools/list');
  if (!pre.ok) {
    return { ok: false, configured: pre.configured, tools: [], error: pre.error };
  }

  const startedAt = Date.now();
  try {
    const rpc = await executeMcpRpcWithSessionRecovery<{ tools?: McpToolDescriptor[] }>({
      url: pre.url,
      apiKey: opts.apiKey,
      timeoutMs: pre.timeoutMs,
      fetchFn: pre.fetchFn,
      forceReinitialize: opts.forceReinitialize,
      method: 'tools/list',
      rpcParams: {},
    });

    const latencyMs = Math.max(1, Date.now() - startedAt);
    if (rpc.payload.error) {
      return {
        ok: false,
        configured: true,
        tools: [],
        latencyMs,
        httpStatus: rpc.httpStatus,
        sessionId: rpc.session.sessionId ?? undefined,
        protocolVersion: rpc.session.protocolVersion,
        error: `Błąd MCP (tools/list): ${rpc.payload.error.message || 'nieznany błąd'}`,
      };
    }

    const tools = Array.isArray(rpc.parsedResult?.tools) ? rpc.parsedResult.tools : [];
    return {
      ok: true,
      configured: true,
      tools,
      latencyMs,
      httpStatus: rpc.httpStatus,
      sessionId: rpc.session.sessionId ?? undefined,
      protocolVersion: rpc.session.protocolVersion,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const formatted = formatMcpError(err, pre.url);
    return {
      ok: false,
      configured: true,
      tools: [],
      latencyMs,
      httpStatus: formatted.httpStatus,
      error: formatted.message,
    };
  }
}

/**
 * Gracefully terminates an active MCP Streamable HTTP session (HTTP DELETE with Mcp-Session-Id)
 * and clears local cache.
 */
export async function disconnectMcpSession(opts: McpBaseOptions): Promise<McpDisconnectResult> {
  const rawUrl = opts.endpointUrl?.trim() ?? '';
  if (!rawUrl) {
    return { ok: true, closedRemote: false };
  }
  const safeUrl = isSafeServerEndpointUrl(rawUrl);
  if (!safeUrl) {
    clearMcpSessionCache(rawUrl);
    return { ok: false, closedRemote: false, error: `Nieprawidłowy adres MCP: ${rawUrl}` };
  }
  const cacheKey = buildSessionCacheKey(safeUrl, opts.apiKey);
  const existing = sessionCache.get(cacheKey);
  sessionCache.delete(cacheKey);

  if (!existing?.sessionId) {
    return { ok: true, closedRemote: false };
  }
  const fetchFn = opts.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return { ok: true, closedRemote: false };
  }

  try {
    const res = await fetchWithTimeout(
      fetchFn,
      safeUrl,
      {
        method: 'DELETE',
        headers: buildMcpHeaders(opts.apiKey, existing.sessionId),
      },
      Math.max(500, opts.timeoutMs ?? 4_000)
    );
    return { ok: res.ok || res.status === 404 || res.status === 405, closedRemote: res.ok };
  } catch (err) {
    return {
      ok: false,
      closedRemote: false,
      error: err instanceof Error ? err.message : 'Błąd zamykania sesji MCP.',
    };
  }
}

/**
 * Calls a real MCP (Model Context Protocol) JSON-RPC 2.0 / SSE server over HTTPS/HTTP.
 * Executes full initialize + notifications/initialized + session ID + tools/call lifecycle,
 * checks result.isError, recovers from expired sessions, and never simulates offline endpoints.
 */
export async function callRealMcpTool<T = unknown>(
  opts: McpToolCallOptions
): Promise<McpToolCallResult<T>> {
  const pre = validateEndpointPreconditions(opts, `narzędzie ${opts.toolName}`);
  if (!pre.ok) {
    return {
      ok: false,
      configured: pre.configured,
      error: pre.error,
    };
  }

  const startedAt = Date.now();
  try {
    const rpc = await executeMcpRpcWithSessionRecovery<{
      isError?: boolean;
      structuredContent?: unknown;
      content?: Array<{ type?: string; text?: string }>;
    }>({
      url: pre.url,
      apiKey: opts.apiKey,
      timeoutMs: pre.timeoutMs,
      fetchFn: pre.fetchFn,
      forceReinitialize: opts.forceReinitialize,
      method: 'tools/call',
      rpcParams: {
        name: opts.toolName,
        arguments: opts.args ?? {},
      },
    });

    const latencyMs = Math.max(1, Date.now() - startedAt);
    if (rpc.payload.error) {
      return {
        ok: false,
        configured: true,
        latencyMs,
        httpStatus: rpc.httpStatus,
        sessionId: rpc.session.sessionId ?? undefined,
        protocolVersion: rpc.session.protocolVersion,
        error: `Błąd MCP (${opts.toolName}): ${rpc.payload.error.message || 'nieznany błąd'}`,
      };
    }

    const rawResult = rpc.parsedResult;
    if (rawResult && typeof rawResult === 'object' && rawResult.isError === true) {
      const errorDetail =
        extractMcpTextFromContent(rawResult) || `Narzędzie MCP ${opts.toolName} zgłosiło isError=true.`;
      return {
        ok: false,
        configured: true,
        isError: true,
        latencyMs,
        httpStatus: rpc.httpStatus,
        sessionId: rpc.session.sessionId ?? undefined,
        protocolVersion: rpc.session.protocolVersion,
        error: `Błąd narzędzia MCP (${opts.toolName}): ${errorDetail}`,
      };
    }

    if (rawResult && typeof rawResult === 'object') {
      if (rawResult.structuredContent !== undefined) {
        return {
          ok: true,
          configured: true,
          latencyMs,
          httpStatus: rpc.httpStatus,
          sessionId: rpc.session.sessionId ?? undefined,
          protocolVersion: rpc.session.protocolVersion,
          data: rawResult.structuredContent as T,
        };
      }
      if (Array.isArray(rawResult.content)) {
        const textChunk = rawResult.content.find(
          (c) => c && typeof c.text === 'string' && c.text.trim()
        )?.text;
        if (textChunk) {
          try {
            return {
              ok: true,
              configured: true,
              latencyMs,
              httpStatus: rpc.httpStatus,
              sessionId: rpc.session.sessionId ?? undefined,
              protocolVersion: rpc.session.protocolVersion,
              data: JSON.parse(textChunk) as T,
            };
          } catch {
            return {
              ok: true,
              configured: true,
              latencyMs,
              httpStatus: rpc.httpStatus,
              sessionId: rpc.session.sessionId ?? undefined,
              protocolVersion: rpc.session.protocolVersion,
              data: { text: textChunk } as T,
            };
          }
        }
      }
    }

    return {
      ok: true,
      configured: true,
      latencyMs,
      httpStatus: rpc.httpStatus,
      sessionId: rpc.session.sessionId ?? undefined,
      protocolVersion: rpc.session.protocolVersion,
      data: (rpc.payload.result ?? rpc.payload) as T,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const formatted = formatMcpError(err, pre.url);
    return {
      ok: false,
      configured: true,
      latencyMs,
      httpStatus: formatted.httpStatus,
      error: formatted.message,
    };
  }
}
