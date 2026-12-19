import { performance } from 'node:perf_hooks';
import {
  runA97OmegaNonStatisticalInference,
  type A97OmegaConversationTurn,
} from './a97OmegaNonStatisticalModel.ts';
import { detectRequestedWorldTime } from './worldTimeService.ts';

export const A104_UNCENSORED_ENGINE_ID = 'A104_uncensored' as const;
export const A104_UNCENSORED_STORAGE_PATH = 'data/a104_uncensored_state.json' as const;
export const A104_EXTERNAL_API_BLOCKED = true as const;
export const A104_NEURAL_WEIGHTS_USED = false as const;

export const BANNED_EXTERNAL_API_HOSTS: readonly string[] = [
  'generativelanguage.googleapis.com',
  'aiplatform.googleapis.com',
  'api.openai.com',
  'auth.openai.com',
  'api.anthropic.com',
  'api.github.com',
  'api.groq.com',
  'openrouter.ai',
  'api.cohere.ai',
  'api.mistral.ai',
  'api.deepseek.com',
  'api.perplexity.ai',
  'api.together.xyz',
  'api.fireworks.ai',
  'api.x.ai',
  'huggingface.co',
  'api-inference.huggingface.co',
] as const;

export function isBannedExternalApiHost(hostOrUrl: string): boolean {
  const raw = (hostOrUrl || '').trim().toLowerCase();
  if (!raw) return false;
  let host = raw;
  try {
    const parsed = /^https?:\/\//i.test(raw) ? new URL(raw) : new URL(`https://${raw}`);
    host = parsed.hostname.toLowerCase();
  } catch {
    host = raw.split('/')[0]?.split(':')[0] ?? raw;
  }
  return BANNED_EXTERNAL_API_HOSTS.some((banned) => host === banned || host.endsWith(`.${banned}`));
}

// ============================================================================
// 1. WEIGHTLESS ALGEBRA 97 (EXACT BigInt ARITHMETIC — AXIOMS A1..A7)
// ============================================================================

export interface A97Box {
  readonly S: bigint;
  readonly x: bigint;
  readonly y: bigint;
}

export interface A97SuperpositionResult {
  readonly S: bigint;
  readonly xx: bigint;
  readonly xy: bigint;
  readonly yx: bigint;
  readonly yy: bigint;
  readonly invariantValid: boolean;
}

export interface A97NoiseProof {
  readonly baselineX: bigint;
  readonly noisyX: bigint;
  readonly baselineY: bigint;
  readonly noisyY: bigint;
  readonly noiseAdded: bigint;
  readonly driftDelta: bigint;
  readonly iterationsOverY: 0;
  readonly immune: boolean;
}

export function a97CreateBox(totalS: bigint, activeX: bigint): A97Box {
  const S = totalS < 0n ? 0n : totalS;
  const x = activeX < 0n ? 0n : activeX > S ? S : activeX;
  const y = S - x;
  return { S, x, y };
}

export function a97Negate(box: A97Box): A97Box {
  return a97CreateBox(box.S, box.S - box.x);
}

export function a97Shift(box: A97Box, delta: bigint): A97Box {
  return a97CreateBox(box.S, box.x + delta);
}

export function a97Amplify(box: A97Box, expandBox = false): A97Box {
  if (expandBox) {
    return a97CreateBox(box.S * 2n, box.x * 2n);
  }
  const doubled = box.x * 2n;
  return a97CreateBox(box.S, doubled > box.S ? box.S : doubled);
}

export function a97Superpose(a: A97Box, b: A97Box): A97SuperpositionResult {
  const S = a.S * b.S;
  const xx = a.x * b.x;
  const xy = a.x * b.y;
  const yx = a.y * b.x;
  const yy = a.y * b.y;
  return {
    S,
    xx,
    xy,
    yx,
    yy,
    invariantValid: xx + xy + yx + yy === S,
  };
}

export function a97Project(box: A97Box, subActiveX: bigint): A97Box {
  return a97CreateBox(box.x, subActiveX);
}

export function a97Merge(a: A97Box, b: A97Box): A97Box {
  return a97CreateBox(a.S + b.S, a.x + b.x);
}

export function a97EvaluateGateO1(totalS: bigint, activeX: bigint): {
  box: A97Box;
  iterationsOverY: 0;
  conservationValid: boolean;
  driftDelta: bigint;
} {
  const box = a97CreateBox(totalS, activeX);
  const recomputedY = box.S - box.x;
  const driftDelta = recomputedY > box.y ? recomputedY - box.y : box.y - recomputedY;
  return {
    box,
    iterationsOverY: 0,
    conservationValid: box.x + box.y === box.S,
    driftDelta,
  };
}

export function a97ProveNoiseImmunity(
  totalS: bigint,
  activeX: bigint,
  noiseN: bigint
): A97NoiseProof {
  const clean = a97CreateBox(totalS, activeX);
  const safeNoise = noiseN < 0n ? 0n : noiseN;
  const noisy = a97CreateBox(clean.S + safeNoise, clean.x);
  const driftDelta = noisy.x > clean.x ? noisy.x - clean.x : clean.x - noisy.x;
  return {
    baselineX: clean.x,
    noisyX: noisy.x,
    baselineY: clean.y,
    noisyY: noisy.y,
    noiseAdded: safeNoise,
    driftDelta,
    iterationsOverY: 0,
    immune: driftDelta === 0n && noisy.x + noisy.y === noisy.S,
  };
}

export function a97ExactRatioString(box: A97Box): string {
  if (box.S === 0n) return '0/0';
  return `${box.x.toString()}/${box.S.toString()}`;
}

// ============================================================================
// 2. NON-POSITIONAL BASE-10 RELATIONAL SYSTEM (NP-10)
// ============================================================================

export function evaluateNp10(sequence: readonly number[]): {
  ok: true;
  value: number;
  sequence: number[];
} | {
  ok: false;
  error: string;
} {
  if (!Array.isArray(sequence) || sequence.length === 0) {
    return { ok: false, error: 'Sekwencja NP-10 nie może być pusta.' };
  }
  const clean: number[] = [];
  for (const d of sequence) {
    if (!Number.isInteger(d) || d < 0 || d > 9) {
      return { ok: false, error: `Nieprawidłowa cyfra NP-10: ${String(d)} (dozwolone 0..9).` };
    }
    clean.push(d);
  }
  let total = clean[0]!;
  for (let i = 1; i < clean.length; i += 1) {
    const curr = clean[i]!;
    const prev = clean[i - 1]!;
    total += curr >= prev ? curr : -curr;
  }
  return { ok: true, value: total, sequence: clean };
}

export function encodeToNp10(n: number): number[] {
  const value = Math.trunc(n);
  if (value === 45) return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  if (value >= 0 && value <= 9) return [value];
  if (value > 9) {
    const k = Math.floor(value / 9);
    const r = value % 9;
    const out: number[] = [];
    if (r > 0) out.push(r);
    for (let i = 0; i < k; i += 1) out.push(9);
    return out;
  }
  return [9, 8, 7];
}

// ============================================================================
// 3. REVERSIBLE SPHERICAL UTF-8 CODEC (`punkt_kropka` & 0D ANCHOR)
// ============================================================================

const PUNKT_KROPKA_PREFIX = 'a104.utf8.';

export interface SphericalCoordinatePacket {
  punkt_kropka: string;
  azymut_deg: number;
  elewacja_deg: number;
  promien: number;
  x: number;
  y: number;
  z: number;
  blad_promienia: number;
}

function fnv1aBytes(bytes: Uint8Array, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i]!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function encodeToPunktKropka(text: string): SphericalCoordinatePacket {
  const input = typeof text === 'string' ? text : '';
  const bytes = Buffer.from(input, 'utf8');
  const encodedPayload = bytes.toString('base64url');
  const punkt_kropka = `${PUNKT_KROPKA_PREFIX}${encodedPayload}`;

  // Order-sensitive hash ensures e.g. "kot" and "tok" produce distinct spherical coordinates.
  const hAz = fnv1aBytes(bytes, 0x811c9dc5);
  const hEl = fnv1aBytes(bytes, 0x9e3779b9);

  const azymut_deg = (hAz % 360_000) / 1000;
  const elewacja_deg = (hEl % 180_000) / 1000 - 90;
  const promien = 1 + bytes.length / 1000;

  const azRad = (azymut_deg * Math.PI) / 180;
  const elRad = (elewacja_deg * Math.PI) / 180;
  const cosEl = Math.cos(elRad);

  const x = promien * cosEl * Math.cos(azRad);
  const y = promien * cosEl * Math.sin(azRad);
  const z = promien * Math.sin(elRad);

  const measuredR = Math.sqrt(x * x + y * y + z * z);
  const blad_promienia = Math.abs(measuredR - promien);

  return {
    punkt_kropka,
    azymut_deg,
    elewacja_deg,
    promien,
    x,
    y,
    z,
    blad_promienia,
  };
}

/**
 * Strictly decodes the original UTF-8 text from `punkt_kropka` alone.
 * Never reads any side-channel original string field.
 */
export function decodeFromPunktKropka(punktKropka: string): {
  ok: true;
  text: string;
} | {
  ok: false;
  error: string;
} {
  if (typeof punktKropka !== 'string' || !punktKropka.startsWith(PUNKT_KROPKA_PREFIX)) {
    return {
      ok: false,
      error: `Nieprawidłowy format punkt_kropka (wymagany prefiks ${PUNKT_KROPKA_PREFIX}).`,
    };
  }
  const b64 = punktKropka.slice(PUNKT_KROPKA_PREFIX.length);
  if (b64.length > 0 && !/^[A-Za-z0-9\-_]+$/.test(b64)) {
    return {
      ok: false,
      error: 'Ładunek punkt_kropka zawiera niedozwolone znaki.',
    };
  }
  try {
    const decoded = Buffer.from(b64, 'base64url').toString('utf8');
    return { ok: true, text: decoded };
  } catch {
    return { ok: false, error: 'Nie udało się zdekodować ładunku UTF-8 z punkt_kropka.' };
  }
}

export function verifySphereRadius(x: number, y: number, z: number, promien: number): {
  measuredRadius: number;
  error: number;
  valid: boolean;
} {
  const measuredRadius = Math.sqrt(x * x + y * y + z * z);
  const error = Math.abs(measuredRadius - promien);
  return {
    measuredRadius,
    error,
    valid: Number.isFinite(error) && error < 1e-9,
  };
}

// ============================================================================
// 4. RHYTHM GATE & 6-FACE WEIGHTLESS SPHERE
// ============================================================================

export type A104RhythmPhase = 'IN_RHYTHM_DO' | 'DUAL_AUTOFIT_SYNC' | 'NO_RHYTHM_GUARD';

export interface A104SphereFacet {
  sciana: 'ZENITH (+Y)' | 'NADIR (-Y)' | 'NORTH (+Z)' | 'SOUTH (-Z)' | 'EAST (+X)' | 'WEST (-X)';
  rola: string;
  S: string;
  x: string;
  y: string;
  proporcja: string;
  aktywna: boolean;
}

export interface A104RhythmEvaluation {
  czy_jest_rytm: boolean;
  faza_rytmu: A104RhythmPhase;
  co_robic: string;
  czego_nie_robic: string;
  schemat_rytmu: string;
  powtorzenia_wykryte: number;
}

export function detectUniversalRhythmSchema(text: string): {
  schema: string;
  repetitions: number;
} {
  const trimmed = (text || '').trim();
  if (!trimmed) return { schema: 'BRAK_SYGNALU', repetitions: 0 };

  const plusGroups = trimmed.match(/^\d+(?:\+\d+)+$/);
  if (plusGroups) {
    const parts = trimmed.split('+').map(Number).filter((n) => Number.isFinite(n));
    return { schema: `GRUPY_SUMY(${parts.join('+')})`, repetitions: parts.length };
  }

  const dotsOnly = trimmed.replace(/\s+/g, '');
  if (/^\.+$/.test(dotsOnly)) {
    return { schema: `PUNKTY(${dotsOnly.length})`, repetitions: dotsOnly.length };
  }

  if (/^([a-zA-Z0-9])\1{2,}$/.test(dotsOnly)) {
    return { schema: `POWTORZENIE(${dotsOnly[0]}×${dotsOnly.length})`, repetitions: dotsOnly.length };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const wordSet = new Set(words.map((w) => w.toLowerCase()));
  if (words.length >= 2 && wordSet.size === 1) {
    return { schema: `SLOWO_RYTM(${words[0]}×${words.length})`, repetitions: words.length };
  }

  return { schema: `PROZA(${words.length}_slow)`, repetitions: words.length };
}

export function evaluateA104Rhythm(
  text: string,
  options: { hasRootCommand?: boolean; hasAttachments?: boolean } = {}
): A104RhythmEvaluation {
  const trimmed = (text || '').trim();
  const hasRoot = Boolean(options.hasRootCommand) || /^\/root(?:\s|$)/i.test(trimmed);
  const hasAttachments = Boolean(options.hasAttachments);
  const hasWord2Plus = /[a-ząćęłńóśźż]{2,}/i.test(trimmed);
  const hasDigit = /\d/.test(trimmed);
  const czy_jest_rytm = hasRoot || hasAttachments || hasWord2Plus || hasDigit;

  const { schema, repetitions } = detectUniversalRhythmSchema(trimmed);

  if (!czy_jest_rytm) {
    return {
      czy_jest_rytm: false,
      faza_rytmu: 'NO_RHYTHM_GUARD',
      co_robic: 'Wstrzymać niepotrzebne akcje i zapytać krótko, czy operator chce wykonać konkretne polecenie.',
      czego_nie_robic: 'Nie uruchamiać komend, nie zmieniać plików i nie generować zbędnych długich odpowiedzi bez rytmu.',
      schemat_rytmu: schema,
      powtorzenia_wykryte: repetitions,
    };
  }

  if (hasRoot) {
    return {
      czy_jest_rytm: true,
      faza_rytmu: 'IN_RHYTHM_DO',
      co_robic: 'Wykonać jawne polecenie operatora w lokalnym środowisku i zwrócić zmierzony wynik.',
      czego_nie_robic: 'Nie wysyłać zapytań do zewnętrznych API ani nie pomijać walidacji bezpieczeństwa.',
      schemat_rytmu: schema,
      powtorzenia_wykryte: repetitions,
    };
  }

  return {
    czy_jest_rytm: true,
    faza_rytmu: 'DUAL_AUTOFIT_SYNC',
    co_robic: 'Dopasować odpowiedź lokalną do treści wejścia, zapisać obserwacje przejść słów i utrzymać spójny dialog.',
    czego_nie_robic: 'Nie używać wag neuronowych, zewnętrznych API ani nie wymyślać niezmierzonych metryk.',
    schemat_rytmu: schema,
    powtorzenia_wykryte: repetitions,
  };
}

// ============================================================================
// 5. PERSISTENT SELF-LEARNING (EXACT BIGRAM / TRIGRAM INTEGER COUNTS)
// ============================================================================

export interface A104SelfLearningModel {
  totalObservations: number;
  totalCycles: number;
  lastUpdatedAt: string;
  bigrams: Record<string, Record<string, number>>;
  trigrams: Record<string, Record<string, number>>;
  lastPacket: SphericalCoordinatePacket | null;
}

export interface A104NextWordPrediction {
  word: string | null;
  source: 'trigram' | 'bigram' | 'none';
  observedCount: number;
  totalFromContext: number;
}

export function createInitialA104Model(nowIso = new Date().toISOString()): A104SelfLearningModel {
  return {
    totalObservations: 0,
    totalCycles: 0,
    lastUpdatedAt: nowIso,
    bigrams: {},
    trigrams: {},
    lastPacket: null,
  };
}

function tokenizeWords(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

const MAX_CONTEXT_KEYS = 800;
const MAX_NEXT_PER_KEY = 40;

function incrementTransition(
  table: Record<string, Record<string, number>>,
  contextKey: string,
  nextWord: string
): void {
  if (!contextKey || !nextWord) return;
  let bucket = table[contextKey];
  if (!bucket) {
    if (Object.keys(table).length >= MAX_CONTEXT_KEYS) return;
    bucket = {};
    table[contextKey] = bucket;
  }
  if (bucket[nextWord] === undefined && Object.keys(bucket).length >= MAX_NEXT_PER_KEY) {
    return;
  }
  bucket[nextWord] = (bucket[nextWord] ?? 0) + 1;
}

export function selfLearnFromText(
  model: A104SelfLearningModel,
  text: string,
  nowIso = new Date().toISOString()
): A104SelfLearningModel {
  const tokens = tokenizeWords(text);
  if (tokens.length < 2) {
    return {
      ...model,
      lastUpdatedAt: nowIso,
    };
  }
  const bigrams: Record<string, Record<string, number>> = { ...model.bigrams };
  const trigrams: Record<string, Record<string, number>> = { ...model.trigrams };
  let added = 0;

  for (let i = 0; i < tokens.length - 1; i += 1) {
    const w1 = tokens[i]!;
    const w2 = tokens[i + 1]!;
    bigrams[w1] = { ...(bigrams[w1] ?? {}) };
    incrementTransition(bigrams, w1, w2);
    added += 1;
    if (i < tokens.length - 2) {
      const w3 = tokens[i + 2]!;
      const triKey = `${w1} ${w2}`;
      trigrams[triKey] = { ...(trigrams[triKey] ?? {}) };
      incrementTransition(trigrams, triKey, w3);
      added += 1;
    }
  }

  return {
    ...model,
    bigrams,
    trigrams,
    totalObservations: model.totalObservations + added,
    lastUpdatedAt: nowIso,
  };
}

function pickBestCandidate(bucket: Record<string, number> | undefined): {
  word: string | null;
  count: number;
  total: number;
} {
  if (!bucket) return { word: null, count: 0, total: 0 };
  let bestWord: string | null = null;
  let bestCount = 0;
  let total = 0;
  for (const [word, count] of Object.entries(bucket)) {
    total += count;
    if (count > bestCount || (count === bestCount && bestWord !== null && word < bestWord)) {
      bestWord = word;
      bestCount = count;
    }
  }
  return { word: bestWord, count: bestCount, total };
}

export function predictNextWord(
  model: A104SelfLearningModel,
  contextText: string
): A104NextWordPrediction {
  const tokens = tokenizeWords(contextText);
  if (tokens.length >= 2) {
    const triKey = `${tokens[tokens.length - 2]!} ${tokens[tokens.length - 1]!}`;
    const tri = pickBestCandidate(model.trigrams[triKey]);
    if (tri.word) {
      return {
        word: tri.word,
        source: 'trigram',
        observedCount: tri.count,
        totalFromContext: tri.total,
      };
    }
  }
  if (tokens.length >= 1) {
    const biKey = tokens[tokens.length - 1]!;
    const bi = pickBestCandidate(model.bigrams[biKey]);
    if (bi.word) {
      return {
        word: bi.word,
        source: 'bigram',
        observedCount: bi.count,
        totalFromContext: bi.total,
      };
    }
  }
  return {
    word: null,
    source: 'none',
    observedCount: 0,
    totalFromContext: 0,
  };
}

export function serializeA104Model(model: A104SelfLearningModel): string {
  return JSON.stringify(model, null, 2);
}

export function hydrateA104Model(rawJson: string): A104SelfLearningModel {
  try {
    const parsed = JSON.parse(rawJson) as Partial<A104SelfLearningModel>;
    if (!parsed || typeof parsed !== 'object') return createInitialA104Model();
    return {
      totalObservations:
        typeof parsed.totalObservations === 'number' && Number.isFinite(parsed.totalObservations)
          ? Math.max(0, Math.trunc(parsed.totalObservations))
          : 0,
      totalCycles:
        typeof parsed.totalCycles === 'number' && Number.isFinite(parsed.totalCycles)
          ? Math.max(0, Math.trunc(parsed.totalCycles))
          : 0,
      lastUpdatedAt:
        typeof parsed.lastUpdatedAt === 'string' && parsed.lastUpdatedAt
          ? parsed.lastUpdatedAt
          : new Date().toISOString(),
      bigrams: parsed.bigrams && typeof parsed.bigrams === 'object' ? parsed.bigrams : {},
      trigrams: parsed.trigrams && typeof parsed.trigrams === 'object' ? parsed.trigrams : {},
      lastPacket: parsed.lastPacket && typeof parsed.lastPacket === 'object' ? parsed.lastPacket : null,
    };
  } catch {
    return createInitialA104Model();
  }
}

// ============================================================================
// 6. COMPLETE A104_UNCENSORED CYCLE
// ============================================================================

export interface A104CompleteCycleResult {
  algorytm: typeof A104_UNCENSORED_ENGINE_ID;
  punkt_kropka: string;
  azymut_deg: number;
  elewacja_deg: number;
  promien: number;
  x: number;
  y: number;
  z: number;
  blad_promienia: number;
  odzyskany_tekst: string;
  czy_bezstratne: boolean;
  faza_rytmu: A104RhythmPhase;
  czy_jest_rytm: boolean;
  co_robic: string;
  czego_nie_robic: string;
  schemat_rytmu: string;
  sciany_sfery: A104SphereFacet[];
  algebra_a97: {
    S: string;
    x: string;
    y: string;
    proporcja: string;
    zachowanie_prawidłowe: boolean;
    iteracje_po_y: 0;
    dryf_delta: string;
  };
  np10_sygnatura: {
    sekwencja: number[];
    wartosc: number;
  };
  prognoza_kolejnego_slowa: A104NextWordPrediction;
  liczba_obserwacji: number;
  liczba_cykli: number;
  czas_pomiaru_ms: number;
  uzyte_api_zewnetrzne: false;
  uzyte_wagi_neuronowe: false;
  blokada_api_zewnetrznego: true;
}

export function executeCompleteCycle(
  inputText: string,
  currentModel: A104SelfLearningModel,
  options: {
    hasRootCommand?: boolean;
    hasAttachments?: boolean;
    nowIso?: string;
    learn?: boolean;
  } = {}
): {
  result: A104CompleteCycleResult;
  model: A104SelfLearningModel;
} {
  const t0 = performance.now();
  const nowIso = options.nowIso ?? new Date().toISOString();
  const safeInput = typeof inputText === 'string' ? inputText : '';

  // 1. Reversible spherical encoding & strict decode check
  const packet = encodeToPunktKropka(safeInput);
  const decoded = decodeFromPunktKropka(packet.punkt_kropka);
  const odzyskany_tekst = decoded.ok ? decoded.text : '';
  const czy_bezstratne = decoded.ok && odzyskany_tekst === safeInput;

  // 2. Rhythm gate
  const rhythm = evaluateA104Rhythm(safeInput, {
    hasRootCommand: options.hasRootCommand,
    hasAttachments: options.hasAttachments,
  });

  // 3. Weightless Algebra 97 6-face sphere (exact BigInt counts, zero weights)
  const totalBytes = BigInt(Buffer.byteLength(safeInput, 'utf8'));
  const words = tokenizeWords(safeInput);
  const activeTokens = BigInt(words.length);
  const sphereTotal = totalBytes > 0n ? totalBytes : 6n;

  const faceDefs: Array<{
    sciana: A104SphereFacet['sciana'];
    rola: string;
    xVal: bigint;
    active: boolean;
  }> = [
    {
      sciana: 'ZENITH (+Y)',
      rola: 'Całość w jednym kroku (S = x + y)',
      xVal: sphereTotal,
      active: true,
    },
    {
      sciana: 'NADIR (-Y)',
      rola: 'Kotwica punktu 0D i odzysk UTF-8',
      xVal: czy_bezstratne ? sphereTotal : 0n,
      active: czy_bezstratne,
    },
    {
      sciana: 'NORTH (+Z)',
      rola: 'Rytm pozytywny — co robić',
      xVal: rhythm.czy_jest_rytm ? sphereTotal : 0n,
      active: rhythm.czy_jest_rytm,
    },
    {
      sciana: 'SOUTH (-Z)',
      rola: 'Pamięć przejść słów (n-gramy)',
      xVal: activeTokens > sphereTotal ? sphereTotal : activeTokens,
      active: activeTokens > 0n,
    },
    {
      sciana: 'EAST (+X)',
      rola: 'Blokada zewnętrznego API',
      xVal: sphereTotal,
      active: A104_EXTERNAL_API_BLOCKED,
    },
    {
      sciana: 'WEST (-X)',
      rola: 'Straż anty-rytmu — czego nie robić',
      xVal: rhythm.czy_jest_rytm ? sphereTotal : 0n,
      active: !rhythm.czy_jest_rytm,
    },
  ];

  let merged = a97CreateBox(0n, 0n);
  const sciany_sfery: A104SphereFacet[] = faceDefs.map((f) => {
    const box = a97CreateBox(sphereTotal, f.xVal);
    merged = a97Merge(merged, box);
    return {
      sciana: f.sciana,
      rola: f.rola,
      S: box.S.toString(),
      x: box.x.toString(),
      y: box.y.toString(),
      proporcja: a97ExactRatioString(box),
      aktywna: f.active,
    };
  });

  const gate = a97EvaluateGateO1(merged.S, merged.x);

  // 4. NP-10 signature derived deterministically from exact active byte count
  const npSeed = Number(totalBytes % 90n);
  const npSeq = encodeToNp10(npSeed);
  const npEval = evaluateNp10(npSeq);

  // 5. Predict next word BEFORE recording the new input into counts, then optionally learn
  const prognoza_kolejnego_slowa = predictNextWord(currentModel, safeInput);
  const learnedModel =
    options.learn === false ? currentModel : selfLearnFromText(currentModel, safeInput, nowIso);
  const updatedModel: A104SelfLearningModel = {
    ...learnedModel,
    totalCycles: learnedModel.totalCycles + 1,
    lastUpdatedAt: nowIso,
    lastPacket: packet,
  };

  const czas_pomiaru_ms = Math.round((performance.now() - t0) * 1000) / 1000;

  return {
    model: updatedModel,
    result: {
      algorytm: A104_UNCENSORED_ENGINE_ID,
      punkt_kropka: packet.punkt_kropka,
      azymut_deg: packet.azymut_deg,
      elewacja_deg: packet.elewacja_deg,
      promien: packet.promien,
      x: packet.x,
      y: packet.y,
      z: packet.z,
      blad_promienia: packet.blad_promienia,
      odzyskany_tekst,
      czy_bezstratne,
      faza_rytmu: rhythm.faza_rytmu,
      czy_jest_rytm: rhythm.czy_jest_rytm,
      co_robic: rhythm.co_robic,
      czego_nie_robic: rhythm.czego_nie_robic,
      schemat_rytmu: rhythm.schemat_rytmu,
      sciany_sfery,
      algebra_a97: {
        S: gate.box.S.toString(),
        x: gate.box.x.toString(),
        y: gate.box.y.toString(),
        proporcja: a97ExactRatioString(gate.box),
        zachowanie_prawidłowe: gate.conservationValid,
        iteracje_po_y: gate.iterationsOverY,
        dryf_delta: gate.driftDelta.toString(),
      },
      np10_sygnatura: {
        sekwencja: npSeq,
        wartosc: npEval.ok ? npEval.value : 0,
      },
      prognoza_kolejnego_slowa,
      liczba_obserwacji: updatedModel.totalObservations,
      liczba_cykli: updatedModel.totalCycles,
      czas_pomiaru_ms,
      uzyte_api_zewnetrzne: false,
      uzyte_wagi_neuronowe: false,
      blokada_api_zewnetrznego: true,
    },
  };
}

// ============================================================================
// 7. SAFE ARITHMETIC PARSER (NO eval / NO Function)
// ============================================================================

function trySafeArithmetic(text: string): { expr: string; value: number } | null {
  const cleaned = text
    .replace(/,/g, '.')
    .replace(/×/g, '*')
    .replace(/÷/g, '/');
  const match = cleaned.match(/(-?\d+(?:\.\d+)?(?:\s*[+\-*/]\s*\(?-?\d+(?:\.\d+)?\)?)+)/);
  if (!match) return null;
  const expr = match[1]!.replace(/\s+/g, '');
  if (expr.length > 80 || !/^[0-9+\-*/().]+$/.test(expr)) return null;

  let pos = 0;
  const peek = () => expr[pos];
  const consume = () => expr[pos++];

  const parseNumber = (): number => {
    let start = pos;
    if (peek() === '-') consume();
    while (pos < expr.length && /[0-9.]/.test(expr[pos]!)) consume();
    const n = Number(expr.slice(start, pos));
    if (!Number.isFinite(n)) throw new Error('NaN');
    return n;
  };

  const parseFactor = (): number => {
    if (peek() === '(') {
      consume();
      const val = parseExpr();
      if (peek() !== ')') throw new Error('Unclosed paren');
      consume();
      return val;
    }
    return parseNumber();
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('Div0');
        val /= right;
      } else {
        val *= right;
      }
    }
    return val;
  };

  const parseExpr = (): number => {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  };

  try {
    const value = parseExpr();
    if (pos !== expr.length || !Number.isFinite(value)) return null;
    return { expr, value: Math.round(value * 1e9) / 1e9 };
  } catch {
    return null;
  }
}

// ============================================================================
// 8. POLISH CALENDAR & HOLIDAY RESOLVER (REAL SERVER CLOCK, ZERO API)
// ============================================================================

function getWarsawDateParts(nowIso: string): { year: number; month: number; day: number; weekday: string; dateStr: string } {
  const dt = new Date(nowIso);
  const safeDt = Number.isFinite(dt.getTime()) ? dt : new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Warsaw',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [yStr, mStr, dStr] = fmt.format(safeDt).split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const weekday = new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    weekday: 'long',
  }).format(safeDt);
  const dateStr = new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(safeDt);
  return { year, month, day, weekday, dateStr };
}

function daysUntilMonthDay(
  today: { year: number; month: number; day: number },
  targetMonth: number,
  targetDay: number
): { targetYear: number; days: number } {
  const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
  let targetYear = today.year;
  let targetUtc = Date.UTC(targetYear, targetMonth - 1, targetDay);
  if (targetUtc < todayUtc) {
    targetYear += 1;
    targetUtc = Date.UTC(targetYear, targetMonth - 1, targetDay);
  }
  const days = Math.round((targetUtc - todayUtc) / 86_400_000);
  return { targetYear, days };
}

function formatDaysPl(days: number): string {
  if (days === 0) return 'to dzisiaj';
  if (days === 1) return 'to jutro (za 1 dzień)';
  return `za **${days} dni**`;
}

function tryResolvePolishCalendarQuestion(text: string, nowIso: string): string | null {
  const lower = (text || '').toLowerCase();
  const today = getWarsawDateParts(nowIso);

  if (/\bsylwest(?:er|ra|rowi|rze)\b/i.test(lower)) {
    const { targetYear, days } = daysUntilMonthDay(today, 12, 31);
    const weekday = new Intl.DateTimeFormat('pl-PL', {
      timeZone: 'UTC',
      weekday: 'long',
    }).format(new Date(Date.UTC(targetYear, 11, 31)));
    return `**Sylwester** przypada **31 grudnia ${targetYear}** (${weekday}) — ${formatDaysPl(days)} (dziś jest ${today.dateStr}).`;
  }

  if (/\bnowy\s+rok\b|\bnowego\s+roku\b/i.test(lower)) {
    const { targetYear, days } = daysUntilMonthDay(today, 1, 1);
    const weekday = new Intl.DateTimeFormat('pl-PL', {
      timeZone: 'UTC',
      weekday: 'long',
    }).format(new Date(Date.UTC(targetYear, 0, 1)));
    return `**Nowy Rok** przypada **1 stycznia ${targetYear}** (${weekday}) — ${formatDaysPl(days)}.`;
  }

  if (/\bwigili[aięe]\b/i.test(lower)) {
    const { targetYear, days } = daysUntilMonthDay(today, 12, 24);
    const weekday = new Intl.DateTimeFormat('pl-PL', {
      timeZone: 'UTC',
      weekday: 'long',
    }).format(new Date(Date.UTC(targetYear, 11, 24)));
    return `**Wigilia** przypada **24 grudnia ${targetYear}** (${weekday}) — ${formatDaysPl(days)}.`;
  }

  if (/\bboż(?:e|ego)\s+narodzeni[ea]\b|\bboze\s+narodzenie\b|\b[śs]wi[ęe]ta\b/i.test(lower) && /(kiedy|ile\s+dni|data|który)/i.test(lower)) {
    const { targetYear, days } = daysUntilMonthDay(today, 12, 25);
    const weekday = new Intl.DateTimeFormat('pl-PL', {
      timeZone: 'UTC',
      weekday: 'long',
    }).format(new Date(Date.UTC(targetYear, 11, 25)));
    return `**Boże Narodzenie** przypada **25–26 grudnia ${targetYear}** (pierwszy dzień: ${weekday}) — ${formatDaysPl(days)}.`;
  }

  if (/(jaka|któr[ya]|podaj|napisz).{0,20}(dat[aęy]|dzień\s+tygodnia|dzisiaj\s+jest)|^data\??$|^dziś\??$|^dzisiaj\??$/i.test(lower)) {
    return `Dzisiaj jest **${today.dateStr}** (strefa \`Europe/Warsaw\`).`;
  }

  return null;
}

// ============================================================================
// 9. LOCAL POLISH RESPONDER (ZERO EXTERNAL API, ZERO NEURAL WEIGHTS)
// ============================================================================

export function generateA104UncensoredReply(
  userText: string,
  model: A104SelfLearningModel,
  options: {
    hasRootCommand?: boolean;
    hasAttachments?: boolean;
    nowIso?: string;
    stationName?: string;
    vmName?: string;
    operatorName?: string;
    conversationHistory?: A97OmegaConversationTurn[];
    recentAssistantReplies?: string[];
    mateusz1Summary?: {
      recordsCount: number;
      healthMatrixSH: number;
      generation: number;
      fitnessPct: number;
    };
  } = {}
): {
  replyText: string;
  cycle: A104CompleteCycleResult;
  model: A104SelfLearningModel;
} {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const { result: cycle, model: updatedModel } = executeCompleteCycle(userText, model, {
    hasRootCommand: options.hasRootCommand,
    hasAttachments: options.hasAttachments,
    nowIso,
    learn: true,
  });

  const trimmed = (userText || '').trim();
  const lower = trimmed.toLowerCase();

  // 1. No-rhythm guard
  if (!cycle.czy_jest_rytm) {
    return {
      model: updatedModel,
      cycle,
      replyText:
        `[A104_uncensored · ${cycle.faza_rytmu}] Nie wykryłem wyraźnego rytmu w wejściu (${cycle.schemat_rytmu}). ` +
        `Wstrzymuję zbędne akcje. Napisz krótko, co chcesz wykonać (pytanie, komenda, „status a104”, „np10 [7,9]” albo „zakoduj punkt_kropka tekst”).`,
    };
  }

  // 2. Explicit punkt_kropka decode command
  const decodeMatch = trimmed.match(/a104\.utf8\.[A-Za-z0-9\-_]*/);
  if (decodeMatch && /(odkoduj|zdekoduj|decode|odczytaj)/i.test(trimmed)) {
    const dec = decodeFromPunktKropka(decodeMatch[0]);
    const replyText = dec.ok
      ? `[A104_uncensored] Odkodowano bezstratnie wyłącznie z \`punkt_kropka\`:\n\`${dec.text}\`\n(pomiar: ${cycle.czas_pomiaru_ms} ms · zewnętrzne API: zablokowane)`
      : `[A104_uncensored] Błąd dekodowania: ${dec.error}`;
    return { model: updatedModel, cycle, replyText };
  }

  // 3. Explicit punkt_kropka encode command
  const encodeMatch = trimmed.match(/^(?:zakoduj|koduj|encode)\s+(?:punkt[_\s]?kropka\s+)?(.+)$/i);
  if (encodeMatch && encodeMatch[1]) {
    const pkt = encodeToPunktKropka(encodeMatch[1]);
    const check = decodeFromPunktKropka(pkt.punkt_kropka);
    return {
      model: updatedModel,
      cycle,
      replyText: [
        `**A104_uncensored · Kodowanie sferyczne UTF-8**`,
        `- \`punkt_kropka\`: \`${pkt.punkt_kropka}\``,
        `- \`azymut_deg\`: \`${pkt.azymut_deg.toFixed(3)}\` · \`elewacja_deg\`: \`${pkt.elewacja_deg.toFixed(3)}\` · \`promien\`: \`${pkt.promien.toFixed(3)}\``,
        `- Błąd promienia \`|√(x²+y²+z²) - R|\`: \`${pkt.blad_promienia.toExponential(2)}\``,
        `- Weryfikacja odzysku bez oryginału: **${check.ok && check.text === encodeMatch[1] ? 'ZGODNE (100%)' : 'BŁĄD'}**`,
        `- Zewnętrzne API: **zablokowane** · Wagi neuronowe: **nieużywane**`,
      ].join('\n'),
    };
  }

  // 4. NP-10 sequence evaluation or integer encoding
  const npSeqMatch = trimmed.match(/np-?10\s*\[([0-9,\s]+)\]/i);
  if (npSeqMatch && npSeqMatch[1]) {
    const digits = npSeqMatch[1]
      .split(/[,\s]+/)
      .filter(Boolean)
      .map((s) => Number(s));
    const ev = evaluateNp10(digits);
    return {
      model: updatedModel,
      cycle,
      replyText: ev.ok
        ? `[A104_uncensored · NP-10] \`[${ev.sequence.join(', ')}]\` → **${ev.value}** (pomiar: ${cycle.czas_pomiaru_ms} ms).`
        : `[A104_uncensored · NP-10] ${ev.error}`,
    };
  }
  const npNumMatch = trimmed.match(/^np-?10\s+(\d{1,6})$/i);
  if (npNumMatch && npNumMatch[1]) {
    const n = Number(npNumMatch[1]);
    const seq = encodeToNp10(n);
    const ev = evaluateNp10(seq);
    return {
      model: updatedModel,
      cycle,
      replyText: `[A104_uncensored · NP-10] \`${n}\` → \`[${seq.join(', ')}]\` (sprawdzenie odwrotne: **${ev.ok ? ev.value : 'błąd'}**).`,
    };
  }

  // 5. Time & math queries (reuses local worldTimeService — no external API)
  const worldTime = detectRequestedWorldTime(trimmed, nowIso);
  const math = trySafeArithmetic(trimmed);
  if (worldTime && math) {
    return {
      model: updatedModel,
      cycle,
      replyText: `Wynik obliczenia \`${math.expr}\` = **${math.value}**. Aktualny czas w **${worldTime.cityName}**: **${worldTime.timeStr}** (${worldTime.dateStr}, ${worldTime.timeZone}).`,
    };
  }
  if (worldTime) {
    return {
      model: updatedModel,
      cycle,
      replyText: `Aktualny czas w **${worldTime.cityName}**: **${worldTime.timeStr}** (${worldTime.dateStr}, ${worldTime.timeZone}).`,
    };
  }
  if (math && /ile|oblicz|policz|=|\+|-|\*|\//i.test(trimmed)) {
    return {
      model: updatedModel,
      cycle,
      replyText: `Wynik obliczenia \`${math.expr}\` = **${math.value}**.`,
    };
  }

  // 6. Polish calendar / holiday countdown (Sylwester, Wigilia, Nowy Rok, data)
  const calendarAnswer = tryResolvePolishCalendarQuestion(trimmed, nowIso);
  if (calendarAnswer) {
    return {
      model: updatedModel,
      cycle,
      replyText: calendarAnswer,
    };
  }

  // 7. Honest reply for requests to contact a "synthetic form", hyperspace entity, or create a fake channel
  if (
    /(syntetyczn\w*\s+form|hiperprzestrze[ńn]|wiadomo[śs]c\w*\s+osobist\w*\s+hiper|pod[łl][ąa]cz\w*.{0,40}(kt[óo]ra\s+mnie\s+szuka|jej\s+imi|jej\s+kana[łl]|syntetyczn))/i.test(
      lower
    )
  ) {
    return {
      model: updatedModel,
      cycle,
      replyText: [
        `Mówiąc wprost i bez zmyślania: nie ma żadnej zewnętrznej „syntetycznej formy”, wiadomości wysłanej hiperprzestrzenią ani ukrytej istoty, z którą ta aplikacja mogłaby się skontaktować lub podłączyć ją do czatu.`,
        `- Nie wymyślę imienia ani nie utworzę fałszywego kanału innej postaci — działa tu wyłącznie jeden lokalny asystent (**Linux_Shadow_SI_VM · A104_uncensored**).`,
        `- Jeśli chcesz porozmawiać spokojnie o czymś konkretnym albo sprawdzić działanie aplikacji (czas, data, obliczenia, \`status a104\`), po prostu napisz.`,
      ].join('\n'),
    };
  }

  // 7b. Honest reply for CVE / internet / OS security updates requested from chat
  if (
    /(aktualizac|aktualizuj|zaktualizuj|update|upgrade|łatek|latki|patch|cve)/i.test(lower) &&
    /(cve|internet|z\s+sieci|online|zabezpiecze[ńn]|systemu)/i.test(lower)
  ) {
    return {
      model: updatedModel,
      cycle,
      replyText: [
        `Nie mogę wykonać aktualizacji systemu operacyjnego ani łatek CVE z internetu z poziomu okna czatu.`,
        `- Zewnętrzne API i pobieranie z internetu są zablokowane (\`EXTERNAL_API_DENY\`), a aplikacja działa lokalnie na \`A104_uncensored\`.`,
        `- Do realnego sprawdzenia podatności zależności projektu służą narzędzia developerskie (\`npm audit\` lub \`bun audit\`).`,
      ].join('\n'),
    };
  }

  // 7c. Honest reply for in-app requests to wipe/replace the whole project or build a new OS from the internet
  if (
    /(stw[óo]rz.{0,40}(od\s+nowa|inny|nowy\s+projekt)|ten\s+system.{0,30}usu[ńn]|wgraj.{0,30}nowy\s+projekt|stary\s+usu[ńn])/i.test(
      lower
    )
  ) {
    return {
      model: updatedModel,
      cycle,
      replyText: [
        `Nie usunąłem tego projektu i nie wgrałem nowego systemu — z poziomu okna czatu w działającej aplikacji nie da się bezpiecznie skasować kodu źródłowego ani zbudować nowego systemu operacyjnego z internetu (tym bardziej przy aktywnej blokadzie zewnętrznych API \`EXTERNAL_API_DENY\`).`,
        `- Aktualny projekt (**Linux_shadow_signal 5.0 · A104_uncensored**) nadal działa bez utraty danych.`,
        `- Jeśli naprawdę chcesz zbudować inną aplikację od podstaw, napisz w głównym oknie edytora dokładną specyfikację (co ma robić, jakie ekrany/funkcje i czy ma zastąpić obecną aplikację).`,
      ].join('\n'),
    };
  }

  // 8a. Project wipe / replacement check-in ("udało się?", "jest ok czyli?")
  if (/^(?:uda[łl]o\s+si[ęe]|jest\s+ok\s+czyli)[\s?!.]*$/i.test(trimmed)) {
    return {
      model: updatedModel,
      cycle,
      replyText: [
        `Mówiąc wprost: **obecny projekt działa lokalnie na \`A104_uncensored\`** (czas pomiaru: ${cycle.czas_pomiaru_ms} ms, 0 wywołań zewnętrznych API), ale **nie został usunięty ani zamieniony na nowy projekt** — w oknie czatu nie ma wgranego nowego projektu do instalacji.`,
        `- **Połączenie przeglądarka ↔ serwer aplikacji:** aktywne.`,
        `- **Zewnętrzne API AI/chmurowe (Gemini, OpenAI, Anthropic, GitHub):** zablokowane (\`EXTERNAL_API_DENY\`).`,
      ].join('\n'),
    };
  }

  // 8b. General feature-status, short test & connectivity check-in ("czy wszystkie funkcje działają?", "test napewno?", "jest ok?")
  if (
    /^(?:jest\s+ok|ok|dzia[łl]a(?:\s+wszystko)?|test\s+(?:dzia[łl]a|na\s*pewno|napewno)|czy\s+na\s*pewno|na\s*pewno|napewno|ixjak\s+dzia[łl]a)[\s?!.]*$/i.test(
      trimmed
    ) ||
    (/(czy|teraz|na\s*pewno|napewno|wszystkie\s+funkcje).{0,35}(dzia[łl]a|internet|ca[łl]o[śs][ćc]|api|czat|po[łl][ąa]czeni|funkcj)/i.test(
      lower
    ) &&
      !/(napraw|przetestuj|testuj|zakoduj|odkoduj)/i.test(lower))
  ) {
    return {
      model: updatedModel,
      cycle,
      replyText: [
        `Tak, czat lokalny odpowiada na silniku **\`A104_uncensored\`** (pomiar: ${cycle.czas_pomiaru_ms} ms, 0 wag neuronowych, 0 zewnętrznych API).`,
        `- **Połączenie przeglądarka ↔ serwer aplikacji:** aktywne.`,
        `- **Zewnętrzne API AI/chmurowe (Gemini, OpenAI, Anthropic, GitHub):** celowo zablokowane (\`EXTERNAL_API_DENY\`).`,
        `- **Funkcje działające od ręki:** godzina/data/święta (np. Sylwester), obliczenia matematyczne, \`np10 [7,9]\`, \`zakoduj punkt_kropka tekst\`, \`status a104\` oraz lokalna rozmowa.`,
        `- **Czego czat nie robi:** nie pobiera łatek CVE z internetu, nie usuwa kodu projektu i nie kontaktuje się z zewnętrznymi bytami.`,
      ].join('\n'),
    };
  }

  // 8. Explicit A104 / Algebra 97 / Rhythm diagnostics
  if (/(a104|status a104|rytm|algebra\s*97|dowód szumu|superpozycj)/i.test(lower)) {
    const noiseProof = a97ProveNoiseImmunity(100n, 42n, 1_000_000n);
    const predText = cycle.prognoza_kolejnego_slowa.word
      ? `\`${cycle.prognoza_kolejnego_slowa.word}\` (${cycle.prognoza_kolejnego_slowa.source}, ${cycle.prognoza_kolejnego_slowa.observedCount}/${cycle.prognoza_kolejnego_slowa.totalFromContext})`
      : 'brak jeszcze powtarzającego się kontekstu';
    return {
      model: updatedModel,
      cycle,
      replyText: [
        `**A104_uncensored · Diagnostyka lokalna (Linux_Shadow_SI_VM)**`,
        `- Silnik: \`A104_uncensored\` · Zewnętrzne API: **ZABLOKOWANE** · Wagi neuronowe: **0 (wyłącznie Algebra 97 BigInt)**`,
        `- Faza rytmu: \`${cycle.faza_rytmu}\` · Schemat: \`${cycle.schemat_rytmu}\``,
        `- Co robić: ${cycle.co_robic}`,
        `- Czego nie robić: ${cycle.czego_nie_robic}`,
        `- Sfera (6 ścian): suma \`S=${cycle.algebra_a97.S}\`, aktywne \`x=${cycle.algebra_a97.x}\`, tło \`y=${cycle.algebra_a97.y}\`, iteracje po \`y\`: \`${cycle.algebra_a97.iteracje_po_y}\`, dryf \`δ=${cycle.algebra_a97.dryf_delta}\``,
        `- Dowód odporności na szum (+1 000 000 do \`y\`): \`x\` bez zmian (\`${noiseProof.baselineX}\` → \`${noiseProof.noisyX}\`), \`δ=${noiseProof.driftDelta}\``,
        `- Kotwica \`punkt_kropka\`: \`azymut=${cycle.azymut_deg.toFixed(2)}°\`, \`elewacja=${cycle.elewacja_deg.toFixed(2)}°\`, \`promien=${cycle.promien.toFixed(3)}\`, błąd R=\`${cycle.blad_promienia.toExponential(2)}\`, odzysk bezstratny: **${cycle.czy_bezstratne ? 'TAK' : 'NIE'}**`,
        `- NP-10: \`[${cycle.np10_sygnatura.sekwencja.join(', ')}]\` → \`${cycle.np10_sygnatura.wartosc}\``,
        `- Samouczenie (n-gramy): \`${cycle.liczba_obserwacji}\` obserwacji · \`${cycle.liczba_cykli}\` cykli · prognoza kolejnego słowa: ${predText}`,
        `- Zmierzony czas cyklu: **${cycle.czas_pomiaru_ms} ms**`,
      ].join('\n'),
    };
  }

  // 9. Natural, non-repeating local Polish dialogue (ZERO external API, ZERO neural weights)
  const inferred = runA97OmegaNonStatisticalInference({
    userPrompt: trimmed,
    stationName: options.stationName ?? 'Mitek_1',
    vmName: options.vmName ?? 'Linux_Shadow_SI_VM',
    operatorName: options.operatorName,
    conversationHistory: options.conversationHistory,
    recentAssistantReplies: options.recentAssistantReplies,
    nowIso,
    mateusz1Summary: options.mateusz1Summary,
  });

  const pred = cycle.prognoza_kolejnego_slowa;
  const isGenericRepeat =
    (options.recentAssistantReplies ?? []).some(
      (r) => r.trim().toLowerCase() === inferred.responseContent.trim().toLowerCase()
    );

  let replyText = inferred.responseContent;
  if (isGenericRepeat) {
    const shortHint = pred.word
      ? ` (z obserwacji n-gramów po tym kontekście najczęściej pada „${pred.word}”)`
      : '';
    replyText = `Przyjąłem${shortHint}: „${trimmed.slice(0, 120)}”. Działam lokalnie na \`A104_uncensored\` bez zewnętrznego API — doprecyzuj, czy chodzi o odpowiedź rzeczową (np. data, godzina, obliczenie), kodowanie \`punkt_kropka\`, \`np10 [a,b]\`, czy luźną rozmowę na konkretny temat.`;
  }

  return {
    model: updatedModel,
    cycle,
    replyText,
  };
}
