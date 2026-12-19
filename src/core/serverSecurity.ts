import type { NikolaChatMessage } from '../types/transmission.ts';

/**
 * Bind browser access to the direct serving authority, or an exact HTTPS origin
 * explicitly configured by the operator. Forwarding headers are not an allowlist.
 */
export function isTrustedLocalWebSocketOrigin(
  origin: string,
  host: string | undefined,
  port: number,
  configuredOrigins: readonly string[] = []
): boolean {
  if (!origin || !host || !/^[a-z0-9.:[\]-]+$/i.test(host)) return false;
  try {
    const source = new URL(origin);
    if (source.origin !== origin || !['http:', 'https:'].includes(source.protocol)) return false;
    const direct = new URL(`${source.protocol}//${host}`);
    const loopback = new Set(['localhost', '127.0.0.1', '[::1]', '0.0.0.0']);
    if (loopback.has(source.hostname) && loopback.has(direct.hostname)) {
      return source.origin === direct.origin ||
        (source.protocol === 'http:' &&
          (source.port || '80') === String(port) &&
          (direct.port || '80') === String(port));
    }
    if (source.protocol !== 'https:') return false;
    return (direct.hostname.endsWith('.run.app') && source.origin === direct.origin) ||
      configuredOrigins.includes(source.origin);
  } catch {
    return false;
  }
}

export function configuredBrowserOrigins(...values: (string | undefined)[]): string[] {
  return [...new Set(values.flatMap(value => (value ?? '').split(',')).flatMap(raw => {
    try {
      const url = new URL(raw.trim());
      return url.protocol === 'https:' && !url.username && !url.password &&
        url.pathname === '/' && !url.search && !url.hash ? [url.origin] : [];
    } catch { return []; }
  }))];
}

export function sanitizeServerChatHistory(
  messages: NikolaChatMessage[],
  maxMessages = 30
): NikolaChatMessage[] {
  if (!Array.isArray(messages)) return [];
  const recent = messages.slice(-maxMessages);
  // Keep base64 image data only on the latest turn (last 2 messages: user prompt + AI reply).
  // All older turns retain metadata (name, mimeType, sizeBytes, kind: 'image') but release
  // heavy dataUrl buffers to prevent mobile WebView OOM crashes (e.g. Huawei P Smart 2019 / Opera).
  const preserveDataUrlThreshold = Math.max(0, recent.length - 2);

  return recent.map((msg, idx) => {
    if (!msg.attachments || msg.attachments.length === 0) return msg;
    const isOlderTurn = idx < preserveDataUrlThreshold;
    const sanitizedAttachments = msg.attachments.map((att) => {
      if (att.kind === 'image' && att.dataUrl) {
        if (isOlderTurn || att.dataUrl.length > 95_000) {
          const stripped = { ...att };
          delete stripped.dataUrl;
          return stripped;
        }
      }
      return att;
    });
    return {
      ...msg,
      attachments: sanitizedAttachments,
    };
  });
}


/** Trust a credential-free bootstrap only for a direct, non-proxied loopback request. */
export function isDirectLoopbackRequest(remoteAddress: string | undefined, host: string | undefined, forwarded: boolean): boolean {
  if (forwarded || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remoteAddress ?? '')) return false;
  try {
    const parsed = new URL('http://' + (host ?? ''));
    return ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) && !parsed.username && !parsed.password && parsed.pathname === '/';
  } catch { return false; }
}
