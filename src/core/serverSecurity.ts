import type { NikolaChatMessage } from '../types/transmission.ts';

const AI_STUDIO_PREVIEW_HOST_RE = /^ais-(?:dev|pre)-([a-z0-9-]+)\.[a-z0-9-]+\.run\.app$/;

function extractAiStudioAppSlug(hostname: string): string | null {
  const m = hostname.toLowerCase().match(AI_STUDIO_PREVIEW_HOST_RE);
  return m ? m[1] : null;
}

function isTrustedRemoteOriginHost(
  hostname: string,
  expectedHostNames?: Set<string>
): boolean {
  const lower = hostname.toLowerCase();
  const expectedSlugs = new Set<string>();
  if (expectedHostNames) {
    for (const hostName of expectedHostNames) {
      const slug = extractAiStudioAppSlug(hostName);
      if (slug) expectedSlugs.add(slug);
    }
  }
  if (lower.endsWith('.run.app')) {
    if (lower.startsWith('ais-dev-') || lower.startsWith('ais-pre-')) {
      const originSlug = extractAiStudioAppSlug(lower);
      // When the server knows its own AI Studio preview hostname, reject other tenants' preview apps.
      if (expectedSlugs.size > 0) {
        return Boolean(originSlug && expectedSlugs.has(originSlug));
      }
      return Boolean(expectedHostNames && expectedHostNames.size === 0 && originSlug);
    }
    return Boolean(expectedHostNames && expectedHostNames.has(lower));
  }
  return (
    lower.endsWith('.google.com') ||
    lower.endsWith('.usercontent.goog') ||
    lower.endsWith('.googleusercontent.com') ||
    lower === 'aistudio.google.com'
  );
}

export function isTrustedLocalWebSocketOrigin(
  origin: string,
  host: string | undefined,
  port: number,
  forwardedHost?: string | string[]
): boolean {
  if (!origin || !host) {
    return false;
  }

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }

  const originProtocol = originUrl.protocol;
  if (originProtocol !== 'http:' && originProtocol !== 'https:') {
    return false;
  }

  const originHostname = originUrl.hostname.toLowerCase();
  const originHost = originUrl.host.toLowerCase();

  // 1. Local loopback dev environment & Cloud Run / AI Studio reverse-proxy loopback forwarding
  const localHosts = new Set([
    `localhost:${port}`,
    `127.0.0.1:${port}`,
    `0.0.0.0:${port}`,
    'localhost',
    '127.0.0.1',
    '0.0.0.0',
  ]);

  const cleanHostHeader = host.toLowerCase().trim();
  const cleanHostName = cleanHostHeader.split(':')[0];
  const rawForwarded = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost;
  const cleanForwardedHost = rawForwarded?.split(',')[0]?.trim().toLowerCase().split(':')[0] ?? '';
  const expectedRemoteHostNames = new Set<string>(
    [cleanHostName, cleanForwardedHost].filter((v) => v.length > 0 && !localHosts.has(v))
  );

  if (localHosts.has(cleanHostHeader)) {
    if (
      origin === `http://${cleanHostHeader}` ||
      origin === `https://${cleanHostHeader}` ||
      origin === `http://localhost:${port}` ||
      origin === `http://127.0.0.1:${port}`
    ) {
      return true;
    }
    if (
      originProtocol === 'https:' &&
      isTrustedRemoteOriginHost(originHostname, expectedRemoteHostNames)
    ) {
      return true;
    }
    return false;
  }

  // 2. Cloud Run container ingress and AI Studio preview domains
  const isTrustedTargetHost =
    cleanHostName.endsWith('.run.app') ||
    isTrustedRemoteOriginHost(cleanHostName, expectedRemoteHostNames) ||
    (cleanForwardedHost.length > 0 &&
      (cleanForwardedHost.endsWith('.run.app') ||
        isTrustedRemoteOriginHost(cleanForwardedHost, expectedRemoteHostNames)));

  if (isTrustedTargetHost) {
    return (
      originHost === cleanHostHeader ||
      isTrustedRemoteOriginHost(originHostname, expectedRemoteHostNames)
    );
  }

  return false;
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
