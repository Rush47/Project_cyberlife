import type {
  LocalKnowledgeCategory,
  LocalKnowledgeItem,
  LocalKnowledgeVaultState,
} from '../types/transmission';

export const MAX_KNOWLEDGE_ITEMS = 60;
export const MAX_TEXT_ITEM_BYTES = 256 * 1024;
export const MAX_PHOTO_DATA_URL_CHARS = 2_600_000;

const ALLOWED_TEXT_EXTENSIONS = new Set([
  '.md',
  '.txt',
  '.json',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.py',
  '.yaml',
  '.yml',
  '.conf',
  '.sh',
  '.toml',
  '.csv',
]);

const RASTER_DATA_URL_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/i;

export function createInitialLocalKnowledgeVaultState(
  nowIso: string = new Date().toISOString()
): LocalKnowledgeVaultState {
  return {
    mode: 'LOCAL_PRIVACY_FIRST_NO_CLOUD',
    lastUpdatedAt: nowIso,
    totalItems: 0,
    totalBytes: 0,
    projectsCount: 0,
    notesCount: 0,
    photosCount: 0,
    items: [],
  };
}

export function sanitizeKnowledgeFilename(rawName: string): string {
  const base = rawName
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    ?.replace(/\.\./g, '')
    .replace(/[^\w.\-ąćęłńóśźżĄĆĘŁŃÓŚŹŻ ]/g, '_')
    .trim();
  if (!base || base === '.' || base === '..') {
    return 'material_lokalny.txt';
  }
  return base.slice(0, 96);
}

export function isValidSafeRasterImageDataUrl(dataUrl: string): boolean {
  if (typeof dataUrl !== 'string') return false;
  if (dataUrl.length === 0 || dataUrl.length > MAX_PHOTO_DATA_URL_CHARS) return false;
  return RASTER_DATA_URL_RE.test(dataUrl.trim());
}

export function computeContentDigestHex(input: string): string {
  // Deterministic 128-bit FNV-1a dual-lane digest safe in both browser and Node without crypto imports
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= code ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export interface AddLocalKnowledgeInput {
  category?: LocalKnowledgeCategory;
  title?: string;
  filename?: string;
  mimeType?: string;
  textContent?: string;
  dataUrl?: string;
  tags?: string[];
  sha256?: string;
  sealedInVault?: boolean;
}

export type AddLocalKnowledgeResult =
  | {
      ok: true;
      state: LocalKnowledgeVaultState;
      item: LocalKnowledgeItem;
      deduplicated: boolean;
    }
  | {
      ok: false;
      error: string;
    };

function recomputeCounts(
  items: LocalKnowledgeItem[],
  nowIso: string
): LocalKnowledgeVaultState {
  let totalBytes = 0;
  let projectsCount = 0;
  let notesCount = 0;
  let photosCount = 0;
  for (const item of items) {
    totalBytes += item.sizeBytes;
    if (item.category === 'project') projectsCount += 1;
    else if (item.category === 'note') notesCount += 1;
    else if (item.category === 'photo') photosCount += 1;
  }
  return {
    mode: 'LOCAL_PRIVACY_FIRST_NO_CLOUD',
    lastUpdatedAt: nowIso,
    totalItems: items.length,
    totalBytes,
    projectsCount,
    notesCount,
    photosCount,
    items,
  };
}

function inferCategory(
  requested: LocalKnowledgeCategory | undefined,
  filename: string,
  mimeType: string,
  hasDataUrl: boolean
): LocalKnowledgeCategory {
  if (requested === 'project' || requested === 'note' || requested === 'photo') {
    return requested;
  }
  if (hasDataUrl || mimeType.startsWith('image/')) return 'photo';
  const extMatch = filename.toLowerCase().match(/(\.[a-z0-9]+)$/);
  const ext = extMatch?.[1] ?? '';
  if (['.ts', '.tsx', '.js', '.jsx', '.py', '.json', '.yaml', '.yml', '.sh', '.conf', '.toml'].includes(ext)) {
    return 'project';
  }
  return 'note';
}

function buildTextSummary(category: LocalKnowledgeCategory, title: string, text: string): string {
  const cleanLines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const lineCount = text.split(/\r?\n/).length;
  const preview = cleanLines.slice(0, 2).join(' · ').slice(0, 180);
  if (category === 'project') {
    return `Projekt „${title}” (${lineCount} linii) — ${preview || 'kod źródłowy / konfiguracja'}`;
  }
  return `Notatka „${title}” (${lineCount} linii) — ${preview || 'treść tekstowa'}`;
}

function tryParseGoogleKeepTakeoutJson(
  filename: string,
  textContent: string
): { title?: string; body: string; tags: string[] } | null {
  if (!filename.toLowerCase().endsWith('.json')) return null;
  try {
    const parsed = JSON.parse(textContent) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const hasKeepShape =
      typeof parsed.textContent === 'string' ||
      Array.isArray(parsed.listContent) ||
      typeof parsed.isTrashed === 'boolean' ||
      typeof parsed.isPinned === 'boolean';
    if (!hasKeepShape) return null;

    const parts: string[] = [];
    if (typeof parsed.textContent === 'string' && parsed.textContent.trim()) {
      parts.push(parsed.textContent.trim());
    }
    if (Array.isArray(parsed.listContent)) {
      for (const entry of parsed.listContent.slice(0, 100)) {
        if (entry && typeof entry === 'object') {
          const item = entry as { text?: unknown; isChecked?: unknown };
          if (typeof item.text === 'string' && item.text.trim()) {
            parts.push(`${item.isChecked ? '[x]' : '[ ]'} ${item.text.trim()}`);
          }
        }
      }
    }
    if (parts.length === 0) return null;

    const labels = Array.isArray(parsed.labels)
      ? parsed.labels
          .map((l) => (l && typeof l === 'object' ? (l as { name?: unknown }).name : null))
          .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
          .map((n) => n.trim().slice(0, 24))
      : [];

    return {
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : undefined,
      body: parts.join('\n'),
      tags: ['notatka', 'takeout-lokalnie', ...labels].slice(0, 8),
    };
  } catch {
    return null;
  }
}

export function addLocalKnowledgeItem(
  existingVault: LocalKnowledgeVaultState | undefined,
  input: AddLocalKnowledgeInput,
  nowIso: string = new Date().toISOString()
): AddLocalKnowledgeResult {
  const vault = existingVault ?? createInitialLocalKnowledgeVaultState(nowIso);
  const rawFilename = typeof input.filename === 'string' && input.filename.trim()
    ? input.filename
    : input.title?.trim()
      ? `${input.title.trim()}.md`
      : 'notatka_lokalna.md';
  const filename = sanitizeKnowledgeFilename(rawFilename);
  const rawMime = typeof input.mimeType === 'string' ? input.mimeType.trim().toLowerCase().slice(0, 80) : '';
  const hasDataUrl = typeof input.dataUrl === 'string' && input.dataUrl.trim().length > 0;
  const rawTextPayload = typeof input.textContent === 'string' ? input.textContent : '';
  const keepTakeoutParsed =
    !hasDataUrl && rawTextPayload.trim()
      ? tryParseGoogleKeepTakeoutJson(filename, rawTextPayload)
      : null;

  const category = keepTakeoutParsed
    ? 'note'
    : inferCategory(input.category, filename, rawMime, hasDataUrl);

  const safeTitle = (
    keepTakeoutParsed?.title ||
    (typeof input.title === 'string' && input.title.trim() ? input.title.trim() : filename)
  ).slice(0, 100);
  const safeTags = Array.isArray(input.tags) && input.tags.length > 0
    ? input.tags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim().slice(0, 24))
        .slice(0, 8)
    : keepTakeoutParsed?.tags ?? [];

  if (category === 'photo') {
    const trimmedUrl = (input.dataUrl ?? '').trim();
    if (!isValidSafeRasterImageDataUrl(trimmedUrl)) {
      return {
        ok: false,
        error:
          'Dozwolone są wyłącznie bezpieczne obrazy rastrowe PNG, JPEG, WEBP lub GIF (SVG i HTML są zablokowane).',
      };
    }
    const base64Part = trimmedUrl.split(',')[1] ?? '';
    const sizeBytes = Math.floor((base64Part.length * 3) / 4);
    const digest =
      typeof input.sha256 === 'string' && /^[a-f0-9]{16,64}$/i.test(input.sha256)
        ? input.sha256.toLowerCase()
        : computeContentDigestHex(trimmedUrl);

    const existing = vault.items.find((item) => item.sha256 === digest);
    if (existing) {
      return { ok: true, state: vault, item: existing, deduplicated: true };
    }

    const mimeDetected =
      trimmedUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,/i)?.[1]?.toLowerCase() ??
      'image/png';

    const newItem: LocalKnowledgeItem = {
      id: `lkm-photo-${digest.slice(0, 12)}-${Date.now().toString(36)}`,
      category: 'photo',
      title: safeTitle,
      filename,
      mimeType: mimeDetected,
      sizeBytes,
      sha256: digest,
      summary: `Zdjęcie/obraz „${safeTitle}” (${Math.max(1, Math.round(sizeBytes / 1024))} KB · ${mimeDetected})`,
      dataUrl: trimmedUrl,
      tags: safeTags.length > 0 ? safeTags : ['zdjęcie', 'lokalne'],
      importedAt: nowIso,
      sealedInVault: Boolean(input.sealedInVault),
    };

    const nextItems = [newItem, ...vault.items].slice(0, MAX_KNOWLEDGE_ITEMS);
    return {
      ok: true,
      state: recomputeCounts(nextItems, nowIso),
      item: newItem,
      deduplicated: false,
    };
  }

  // Project or Note text payload
  const extMatch = filename.toLowerCase().match(/(\.[a-z0-9]+)$/);
  const ext = extMatch?.[1] ?? '.txt';
  if (!ALLOWED_TEXT_EXTENSIONS.has(ext) && category === 'project') {
    return {
      ok: false,
      error: `Rozszerzenie „${ext}” nie znajduje się na liście bezpiecznych plików projektowych (.ts, .tsx, .js, .json, .py, .md, .txt, .yaml, .conf, .sh).`,
    };
  }

  const textContent = keepTakeoutParsed ? keepTakeoutParsed.body : rawTextPayload;
  if (!textContent.trim()) {
    return {
      ok: false,
      error: 'Treść projektu lub notatki nie może być pusta.',
    };
  }
  const sizeBytes = new TextEncoder().encode(textContent).length;
  if (sizeBytes > MAX_TEXT_ITEM_BYTES) {
    return {
      ok: false,
      error: `Plik „${filename}” przekracza bezpieczny limit ${Math.round(MAX_TEXT_ITEM_BYTES / 1024)} KB.`,
    };
  }

  const digest =
    typeof input.sha256 === 'string' && /^[a-f0-9]{16,64}$/i.test(input.sha256)
      ? input.sha256.toLowerCase()
      : computeContentDigestHex(`${category}:${filename}:${textContent}`);

  const existing = vault.items.find((item) => item.sha256 === digest);
  if (existing) {
    return { ok: true, state: vault, item: existing, deduplicated: true };
  }

  const newItem: LocalKnowledgeItem = {
    id: `lkm-${category}-${digest.slice(0, 12)}-${Date.now().toString(36)}`,
    category,
    title: safeTitle,
    filename,
    mimeType: rawMime || (category === 'project' ? 'text/plain' : 'text/markdown'),
    sizeBytes,
    sha256: digest,
    summary: buildTextSummary(category, safeTitle, textContent),
    textExcerpt: textContent.slice(0, 2000),
    tags:
      safeTags.length > 0
        ? safeTags
        : [category === 'project' ? 'projekt' : 'notatka', 'lokalne'],
    importedAt: nowIso,
    sealedInVault: Boolean(input.sealedInVault),
  };

  const nextItems = [newItem, ...vault.items].slice(0, MAX_KNOWLEDGE_ITEMS);
  return {
    ok: true,
    state: recomputeCounts(nextItems, nowIso),
    item: newItem,
    deduplicated: false,
  };
}

export function removeLocalKnowledgeItem(
  existingVault: LocalKnowledgeVaultState | undefined,
  itemId: string,
  nowIso: string = new Date().toISOString()
): { removed: boolean; state: LocalKnowledgeVaultState } {
  const vault = existingVault ?? createInitialLocalKnowledgeVaultState(nowIso);
  const filtered = vault.items.filter((item) => item.id !== itemId);
  return {
    removed: filtered.length !== vault.items.length,
    state: recomputeCounts(filtered, nowIso),
  };
}

export function markAllKnowledgeSealedInVault(
  existingVault: LocalKnowledgeVaultState | undefined,
  nowIso: string = new Date().toISOString()
): LocalKnowledgeVaultState {
  const vault = existingVault ?? createInitialLocalKnowledgeVaultState(nowIso);
  const updated = vault.items.map((item) => ({ ...item, sealedInVault: true }));
  return recomputeCounts(updated, nowIso);
}

export function summarizeLocalKnowledgeForAi(
  vault: LocalKnowledgeVaultState | undefined,
  maxItems = 8
): string {
  if (!vault || vault.totalItems === 0) {
    return 'Lokalny Skarbiec Materiałów Operatora jest pusty (tryb bez chmury — gotowy na lokalny import projektów, notatek i zdjęć w zakładce Hiperprzestrzeń lub jako załączniki w czacie).';
  }
  const lines = [
    `Lokalny Skarbiec Materiałów (Bez Chmury): ${vault.totalItems} elementów (${vault.projectsCount} projektów, ${vault.notesCount} notatek, ${vault.photosCount} zdjęć · ${Math.max(1, Math.round(vault.totalBytes / 1024))} KB):`,
  ];
  for (const item of vault.items.slice(0, maxItems)) {
    const excerpt = item.textExcerpt ? ` | fragment: "${item.textExcerpt.replace(/\s+/g, ' ').slice(0, 140)}"` : '';
    lines.push(`- [${item.category.toUpperCase()}] ${item.title} (${item.filename}, sha:${item.sha256.slice(0, 8)})${excerpt}`);
  }
  return lines.join('\n');
}
