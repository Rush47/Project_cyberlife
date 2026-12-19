// Ephemeral in-memory operator session holder for Shadow Anti-Eavesdrop Shield.
// Intentionally kept strictly in JavaScript memory (never written to localStorage/sessionStorage).

export interface ShieldSessionState {
  sessionId: string;
  token: string;
  keyEpoch: number;
  expiresAtMs: number;
}

let activeSession: ShieldSessionState | null = null;
let inflightSessionPromise: Promise<ShieldSessionState | null> | null = null;

export function getOperatorShieldSession(): ShieldSessionState | null {
  if (activeSession && activeSession.expiresAtMs <= Date.now()) {
    activeSession = null;
  }
  return activeSession;
}

export function setOperatorShieldSession(next: ShieldSessionState | null): void {
  activeSession = next;
}

export async function ensureOperatorShieldSession(
  label = 'Mateusz Mitek',
  adminToken?: string
): Promise<ShieldSessionState | null> {
  const current = getOperatorShieldSession();
  if (current) return current;
  if (inflightSessionPromise) return inflightSessionPromise;

  inflightSessionPromise = (async (): Promise<ShieldSessionState | null> => {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const res = await fetch('/api/security/shield/session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
          },
          body: JSON.stringify({ label }),
        });
        if (res.status === 401) {
          window.dispatchEvent(new Event('shadow:authentication-required'));
          return null;
        }
        if (res.status === 403) {
          return null;
        }
        if (!res.ok) {
          if (attempt < maxAttempts) {
            await new Promise((r) => window.setTimeout(r, 600 * attempt));
            continue;
          }
          return null;
        }
        const data = await res.json();
        if (data?.ok && typeof data.token === 'string' && typeof data.sessionId === 'string') {
          const next: ShieldSessionState = {
            sessionId: data.sessionId,
            token: data.token,
            keyEpoch: Number(data.keyEpoch) || 1,
            expiresAtMs: Number(data.expiresAtMs) || Date.now() + 3_600_000,
          };
          activeSession = next;
          return next;
        }
        return null;
      } catch {
        if (attempt < maxAttempts) {
          await new Promise((r) => window.setTimeout(r, 600 * attempt));
          continue;
        }
        return null;
      }
    }
    return null;
  })().finally(() => {
    inflightSessionPromise = null;
  });

  return inflightSessionPromise;
}

export function buildShieldHeaders(extraHeaders?: HeadersInit): Headers {
  const headers = new Headers(extraHeaders);
  const current = getOperatorShieldSession();
  if (current?.token) {
    headers.set('X-Shadow-Session', current.token);
  }
  headers.set('X-Shadow-Operator', 'Mateusz Mitek');
  return headers;
}

export function buildAuthenticatedWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/live-transmission`;
}

export function buildAuthenticatedWsProtocols(): string[] {
  const current = getOperatorShieldSession();
  return current?.token ? ['shadow-session', `shadow-token.${current.token}`] : [];
}

export async function shieldFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const target = new URL(input instanceof Request ? input.url : String(input), window.location.href);
  if (target.origin !== window.location.origin) throw new Error('Token operatora nie może być wysyłany poza bieżący origin.');
  if (!getOperatorShieldSession()) {
    await ensureOperatorShieldSession('Mateusz Mitek');
  }
  const headers = buildShieldHeaders(init?.headers);
  const res = await fetch(input, {
    ...init,
    headers,
  });
  if (res.status === 403) {
    try {
      const cloned = res.clone();
      const body = (await cloned.json()) as {
        lockedByOperator?: boolean;
        reasonCode?: string;
        authRequired?: boolean;
        sessionRefreshable?: boolean;
      };
      if (body.authRequired) {
        activeSession = null;
        window.dispatchEvent(new Event('shadow:authentication-required'));
        return res;
      }
      const canAutoRenew =
        body?.sessionRefreshable === true ||
        (body?.lockedByOperator && body.reasonCode !== 'IMPERSONATION');
      if (canAutoRenew) {
        activeSession = null;
        const renewed = await ensureOperatorShieldSession('Mateusz Mitek');
        if (renewed) {
          const retryHeaders = buildShieldHeaders(init?.headers);
          return fetch(input, {
            ...init,
            headers: retryHeaders,
          });
        }
      }
    } catch {
      // keep original 403 response
    }
  }
  return res;
}
