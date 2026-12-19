import type {
  AppIntegrationTarget,
  MashaBufferElement,
  MashaBufferState,
  MashaCodeMatrixState,
  MashaConvergenceResult,
  MashaInfiniteQnAState,
  MashaInputVector,
  MashaPatentRecord,
  MashaQnAPair,
  UniversalBotAiConfig,
} from '../types/transmission';

export const MASHA_PATENT_CODE = 'MASHA-PATENT-ZERO-COMPUTE-2026-CN' as const;
export const MASHA_PATENT_TITLE =
  'Matryca Kodu Mashy · Wizualno-Liczbowo-Znakowe Wnioskowanie Zero-Compute dla Rządu Chin & Linux_Shadow_SI_VM' as const;

export const DEFAULT_MASHA_INPUTS = [1, 2, 3] as const;
export const DEFAULT_MASHA_OUTPUT = 6 as const;

export const SYMBOLIC_SIGN_MAP: Record<number, { symbol: string; label: string; meaning: string }> = {
  1: { symbol: 'ALPHA_JIN', label: '1 · Jedność / Początek', meaning: 'Pierwotny impuls jedności, punkt wyjścia 0D' },
  2: { symbol: 'BETA_JANG', label: '2 · Biegunowość / Polaryzacja', meaning: 'Podwójny rytm, relacja symetryczna, wektor dualny' },
  3: { symbol: 'GAMMA_TRINITY', label: '3 · Trójca / Przestrzeń', meaning: 'Trójwymiarowa stabilność, synteza dynamiczna' },
  4: { symbol: 'DELTA_TETRA', label: '4 · Czworokąt / Podstawa', meaning: 'Struktura materialna, cztery strony macierzy' },
  5: { symbol: 'EPSILON_PENTA', label: '5 · Kwintesencja / Żywioły', meaning: 'Równowaga pentagramu, dynamiczny wektor ewolucyjny' },
  6: { symbol: 'OMEGA_PERFECTION', label: '6 · Doskonałość / Harmonia', meaning: 'Pierwsza liczba doskonała (1+2+3 = 1×2×3 = 6), całkowity rezonans matrycy' },
  7: { symbol: 'ZETA_SEPTUM', label: '7 · Prawo Siedmiu / Oktawa', meaning: 'Warstwy infrastruktury, pełna skala rezonansu' },
  8: { symbol: 'ETA_OCTA', label: '8 · Nieskończoność / Bajt', meaning: 'Potęga binarna, nieprzerwana transmisja' },
  9: { symbol: 'THETA_ENNEA', label: '9 · Horyzont / Kulminacja', meaning: 'Maksymalny stan przed powrotem do zera' },
};

export const AVAILABLE_QNA_DOMAINS = [
  'Wizualno-Liczbowo-Znakowy Kod Mashy',
  'Deep Leasing & Zero-Compute Paradigm',
  'Uniwersalny Bot AI & Architektura SI',
  'Zbieżność Harmoniczna 1-2-3 -> 6',
  'Czyszczenie Bufora i Blokady Elementu',
  'Integracja Aplikacji & Protokoły Zewnętrzne',
  'Podwójny Rytm Linux_Shadow_SI_VM',
  'Bezpieczeństwo Kwantowe i Suwerenność Danych',
] as const;

/**
 * Checks whether an integer is a perfect number (sum of proper divisors equals the number).
 */
export function isPerfectNumber(n: number): boolean {
  if (n <= 1) return false;
  let sum = 1;
  const sqrt = Math.floor(Math.sqrt(n));
  for (let d = 2; d <= sqrt; d += 1) {
    if (n % d === 0) {
      sum += d;
      const other = n / d;
      if (other !== d) sum += other;
    }
  }
  return sum === n;
}

/**
 * Instant visual-numerical-symbolic convergence without iterative FLOPs.
 * Based on user patent note:
 * Inputs: 1, 2, 3 -> Buffer Matrix Convergence Box -> Output: 6
 * "Deep leasing > uczenie wizualno-liczbowe-znakowe nie wymagające przetwarzania danych wynik jest znany"
 */
export function computeMashaInstantConvergence(
  inputs: number[] = [1, 2, 3],
  symbols?: string[]
): MashaConvergenceResult {
  const safeInputs = inputs.length > 0 ? inputs.map((v) => (Number.isFinite(v) ? Math.round(v) : 0)) : [1, 2, 3];
  const outputValue = safeInputs.reduce((acc, curr) => acc + curr, 0);

  const mappedSymbols =
    symbols && symbols.length === safeInputs.length
      ? symbols
      : safeInputs.map((val) => SYMBOLIC_SIGN_MAP[val]?.symbol ?? `SIGN_${val}`);

  const outputSymbol =
    SYMBOLIC_SIGN_MAP[outputValue]?.symbol ??
    (isPerfectNumber(outputValue) ? `PERFECT_${outputValue}` : `HARMONIC_${outputValue}`);

  const inputProduct = safeInputs.reduce((acc, curr) => acc * curr, 1);
  const harmonicRatio = outputValue !== 0 ? Number((inputProduct / outputValue).toFixed(4)) : 1;

  const isExactAttachmentDiagram =
    safeInputs.length === 3 &&
    safeInputs[0] === 1 &&
    safeInputs[1] === 2 &&
    safeInputs[2] === 3 &&
    outputValue === 6;

  const explanation = isExactAttachmentDiagram
    ? 'Rezonans Patentu Kodu Mashy [1, 2, 3 -> 6]: Wejścia 1, 2 i 3 zbiegają się w komorze bufora w pierwszą liczbę doskonałą (1+2+3 = 1×2×3 = 6). Wynik znany a priori bez konieczności iteracyjnych obliczeń GPU/CPU (Zero-Compute O(1)).'
    : `Zbieżność wizualno-liczbowo-znakowa: wejścia [${safeInputs.join(', ')}] mapują się natychmiastowo na wynik ${outputValue} (${outputSymbol}) z kosztem obliczeniowym 0 FLOPs.`;

  return {
    inputs: safeInputs,
    symbols: mappedSymbols,
    outputValue,
    outputSymbol,
    harmonicRatio,
    isPerfectNumber: isPerfectNumber(outputValue),
    computationalCostFlops: 0,
    latencyNs: 0,
    dimensionalManifold: `TOPOLOGICAL_COLLAPSE_${safeInputs.length}D_TO_1D`,
    explanation,
  };
}

export function createInitialMashaPatentRecord(): MashaPatentRecord {
  return {
    patentCode: MASHA_PATENT_CODE,
    title: MASHA_PATENT_TITLE,
    authority: 'Chińska Administracja Własności Intelektualnej (CNIPA) & Rejestr Kodu Mashy',
    filingType: 'Patent Wynalazczy · Klasa Architektury Informacyjno-Liczbowej Zero-Compute',
    summary:
      'Wizualno-liczbowo-znakowy system przetwarzania nie wymagający iteracyjnych obliczeń. Baza danych pełna w ujęciu Deep Leasing: wynik relacji wejść 1, 2, 3 do 6 jest znany natychmiast (O(1)). Architektura z buforem odpornym na zakleszczenia z mechanizmem natychmiastowego czyszczenia zablokowanego elementu.',
    visualDiagramSpecs: {
      inputs: [1, 2, 3],
      internalPathways: [
        { from: 'input_1', to: 'buffer_matrix_core', weight: 0.25 },
        { from: 'input_2', to: 'buffer_matrix_core', weight: 0.25 },
        { from: 'input_3', to: 'buffer_matrix_core', weight: 0.25 },
        { from: 'buffer_matrix_core', to: 'output_6', weight: 0.25 },
      ],
      output: 6,
      description: 'Wejścia pionowe 1, 2, 3 wchodzą do komory bufora z równą wagą średniej arytmetycznej w_i = 1/4 = 0.25 (Σ w_i = 1.0) i zbiegają się w wyjście 6.',
    },
    verifiedStatus: 'ZWERYFIKOWANY_AKTYWNY',
  };
}

export function createInitialMashaBufferState(nowIso = new Date().toISOString()): MashaBufferState {
  return {
    elements: [
      {
        id: 'buf-elem-01',
        label: 'Impuls Wejściowy [1]',
        payload: 'ALPHA_JIN · Wektor 0D',
        status: 'FLOWING',
      },
      {
        id: 'buf-elem-02',
        label: 'Impuls Wejściowy [2]',
        payload: 'BETA_JANG · Wektor 1D Dualny',
        status: 'FLOWING',
      },
      {
        id: 'buf-elem-03',
        label: 'Impuls Wejściowy [3]',
        payload: 'GAMMA_TRINITY · Wektor 2D Przestrzenny',
        status: 'FLOWING',
      },
      {
        id: 'buf-elem-04',
        label: 'Zbieżność Bufora [6]',
        payload: 'OMEGA_PERFECTION · Zbieżność 3D Harmoniczna',
        status: 'FLOWING',
      },
    ],
    maxCapacity: 32,
    isBlocked: false,
    blockedCount: 0,
    clearedCount: 0,
    lastClearedAt: null,
    autoClearOnCongestion: true,
  };
}

export function createInitialUniversalBotAiConfig(nowIso = new Date().toISOString()): UniversalBotAiConfig {
  return {
    botName: 'Universal Bot AI & SI · Linux_Shadow_SI_VM Core',
    version: '4.8.0-ZERO-COMPUTE',
    personaMode: 'omni-universal',
    entropyLevel: 0.72,
    zeroComputeEnabled: true,
    deepLeasingMode: 'VISUAL_NUMERICAL_SYMBOLIC_ZERO_COMPUTE',
    outputFormat: 'json',
    maxInfiniteBranches: 1000000,
    appIntegrationsCount: 6,
    lastConfiguredAt: nowIso,
  };
}

export function createInitialAppIntegrations(): AppIntegrationTarget[] {
  return [
    {
      id: 'integ-rest-api',
      name: 'REST API /api/masha/calculate',
      targetType: 'REST_API',
      endpointOrSnippet: 'POST /api/masha/calculate HTTP/1.1\nContent-Type: application/json\n\n{"inputs": [1, 2, 3]}',
      status: 'READY',
      description: 'Błyskawiczne obliczenia O(1) dla aplikacji mobilnych, webowych i mikserów danych.',
    },
    {
      id: 'integ-webhook',
      name: 'Magistrala Zdarzeń & Webhook Bufora',
      targetType: 'WEBHOOK',
      endpointOrSnippet: 'https://ais-dev-ma4h2jy6akjo52lxlwrg7t-873947482948.europe-west2.run.app/api/masha/webhook',
      status: 'READY',
      description: 'Automatyczne notyfikacje o czyszczeniu bufora i zbieżnościach liczbowych.',
    },
    {
      id: 'integ-cli',
      name: 'CLI Linux_Shadow_SI_VM /root masha-ai',
      targetType: 'CLI_TOOL',
      endpointOrSnippet: 'masha-ai --inputs 1,2,3 --zero-compute --clear-buffer-if-blocked',
      status: 'READY',
      description: 'Natywne polecenie powłoki bash z poziomu KERNEL /root wewnątrz wirtualnej maszyny.',
    },
    {
      id: 'integ-python-sdk',
      name: 'Python Client (Zero-Compute SDK)',
      targetType: 'PYTHON_SDK',
      endpointOrSnippet: 'import requests\nres = requests.post("http://localhost:3000/api/masha/calculate", json={"inputs": [1,2,3]})\nprint(res.json()["convergence"]["outputValue"]) # 6',
      status: 'READY',
      description: 'Lekki klient Python bez zależności od ciężkich bibliotek ML (PyTorch, TensorFlow).',
    },
    {
      id: 'integ-node-sdk',
      name: 'TypeScript / Node.js SDK',
      targetType: 'NODE_SDK',
      endpointOrSnippet: 'import { computeMashaInstantConvergence } from "./core/mashaNumericalAiSystem";\nconst res = computeMashaInstantConvergence([1, 2, 3]);\nconsole.log(res.outputValue); // 6',
      status: 'READY',
      description: 'Wewnętrzny silnik czasu rzeczywistego osadzony bezpośrednio w runtime Node.js.',
    },
    {
      id: 'integ-mcp-subagent',
      name: 'Narzędzie Subagenta MCP (mcp.masha.convergence)',
      targetType: 'MCP_SUBAGENT',
      endpointOrSnippet: 'mcp.masha.convergence(inputs=[1,2,3], clear_buffer_on_lock=true)',
      status: 'CONNECTED',
      description: 'Bezpośrednia integracja z subagentami AEGIS-2 i Linux_Shadow_SI_VM w czacie.',
    },
  ];
}

const SEED_QUESTIONS_BANK = [
  {
    domain: 'Wizualno-Liczbowo-Znakowy Kod Mashy',
    qTemplates: [
      'Jak wejścia [A, B, C] harmonizują się w wyjściu bez iteracyjnych obliczeń zmiennoprzecinkowych?',
      'W jaki sposób relacja liczbowa między A, B i C gwarantuje natychmiastowe rozwiązanie a priori?',
      'Dlaczego układ wejść [A, B, C] generuje natychmiastową zbieżność geometryczną?',
    ],
    aTemplates: [
      'W matrycy Kodu Mashy wejścia A, B i C nie są sumowane tradycyjnym algorytmem sekwencyjnym, lecz wpadają w komorę rezonansową o z góry określonej topologii. Wynik $OUT jest geometrycznym domknięciem wektora, co eliminuje cykle zegara procesora.',
      'Zasada Deep Leasing zakłada, że przestrzeń stanów liczb i znaków jest zbiorem kompletnym. Wprowadzenie składowych [A, B, C] natychmiast aktywuje punkt przecięcia $OUT w matrycy bez potrzeby propagacji wstecznej czy tensorowych iloczynów.',
      'Zbieżność jest natychmiastowa, ponieważ układ 1-2-3 tworzy idealną trójcę harmoniczną zmierzającą do $OUT. Każda iteracja zapytania posiada unikalny podpis fazowy $SIG, co zapewnia świeżość odpowiedzi.',
    ],
  },
  {
    domain: 'Deep Leasing & Zero-Compute Paradigm',
    qTemplates: [
      'Czym różni się paradygmat Deep Leasing od konwencjonalnego uczenia maszynowego (Deep Learning)?',
      'Dlaczego w systemie wizualno-liczbowo-znakowym wynik jest znany natychmiastowo?',
      'Jak eliminacja przetwarzania macierzowego wpływa na zużycie energii i czas reakcji?',
    ],
    aTemplates: [
      'Deep Learning wymaga milionów wag i iteracyjnego uczenia (treningu), podczas gdy Deep Leasing traktuje relacje liczbowo-znakowe jako gotowe matryce pojęciowe o stałym dostępie O(1). Odpowiedź nie jest aproksymowana — jest odczytywana z matrycy rezonansu.',
      'W tradycyjnych modelach odpowiedź powstaje w procesie dekodowania token po tokenie. W matrycy Mashy wynik jest zdefiniowany topologicznie przed zadaniem pytania — wektor wejściowy pełni jedynie rolę klucza rezonansowego.',
      'Zużycie energii spada o rzędy wielkości, a opóźnienie wynosi 0 ms FLOPs. System nie grzeje rdzeni GPU, lecz realizuje natychmiastową kolapsję wymiarową w pamięci podręcznej.',
    ],
  },
  {
    domain: 'Uniwersalny Bot AI & Architektura SI',
    qTemplates: [
      'W jaki sposób Uniwersalny Bot AI integruje się z dowolną aplikacją zewnętrzną bez zmian kodu źródłowego?',
      'Jak skonfigurować autonomię bota AI w oparciu o eksportowany bundle konfiguracyjny?',
      'Czym charakteryzuje się tworzenie SI z nieskończonym buforem pytań i odpowiedzi?',
    ],
    aTemplates: [
      'Uniwersalny Bot AI udostępnia uniwersalne kontrakty JSON, REST API oraz mostek MCP. Aplikacja zewnętrzna przesyła jedynie surowy wektor zapytań, a bot zwraca spersonalizowany, niewyczerpywalny strumień odpowiedzi.',
      'Konfiguracja bota (persona, poziom entropii, tryb zero-compute) jest hermetycznie zapisywana w strukturze UniversalBotAiConfig. Może być wstrzyknięta przez zmienne środowiskowe, nagłówek Bearer lub dedykowany endpoint /api/masha/configure-bot.',
      'Nieskończona liczba pytań i odpowiedzi wynika z dynamicznego rekurencyjnego sprzężenia: każda wygenerowana odpowiedź staje się automatycznie punktem zaczepienia dla kolejnego wymiaru poznawczego, nigdy się nie powtarzając.',
    ],
  },
  {
    domain: 'Czyszczenie Bufora i Blokady Elementu',
    qTemplates: [
      'W jakich sytuacjach dochodzi do zakleszczenia elementu w buforze transmisji?',
      'Jak działa mechanizm „czyszczenie bufora zablokowany element” w architekturze Linux_Shadow_SI_VM?',
      'Dlaczego bufor po wyczyszczeniu zablokowanego elementu odzyskuje natychmiastową przepustowość?',
    ],
    aTemplates: [
      'Blokada następuje, gdy asynchroniczny strumień wejściowy napotyka element o niezgodnej sygnaturze parzystości lub gdy magistrala zewnętrzna nie potwierdzi odbioru ramki w wyznaczonym kwancie czasu.',
      'Procedura oczyszczania izoluje zablokowany element (blocked element), resetuje flagę lock w pamięci dzielonej, a następnie przeprowadza bezstratne opróżnienie kolejki, przywracając status FLOWING bez restartu maszyny wirtualnej.',
      'Matryca Mashy posiada samoregenerujący rejestr buforowy. Usunięcie wąskiego gardła odblokowuje przepływ wszystkich oczekujących impulsów z zachowaniem integralności parzystości SHA-256.',
    ],
  },
];

/**
 * Generates an infinite, non-repeating Q&A pair on demand.
 * "Nieskończona ilość pytań i odpowiedzi. Odpowiedź uzyskujemy odrazu, każda odpowiedź jest inna"
 */
export function generateInfiniteQnAPair(
  state: MashaCodeMatrixState,
  domain?: string,
  userPrompt?: string,
  nowIso = new Date().toISOString()
): { state: MashaCodeMatrixState; qna: MashaQnAPair } {
  const targetDomain = domain && state.qna.availableDomains.includes(domain) ? domain : state.qna.activeDomain;
  const domainBank =
    SEED_QUESTIONS_BANK.find((b) => b.domain === targetDomain) || SEED_QUESTIONS_BANK[0];

  const total = state.qna.totalGenerated + 1;
  const entropySeed = Math.floor(Math.random() * 1000000) + total * 7919;

  const [a, b, c] = state.activeInputs.values.length >= 3 ? state.activeInputs.values : [1, 2, 3];
  const out = state.convergence.outputValue;

  const qTemplate = domainBank.qTemplates[total % domainBank.qTemplates.length];
  const aTemplate = domainBank.aTemplates[total % domainBank.aTemplates.length];

  const question = userPrompt?.trim()
    ? `[${targetDomain} #${total}] ${userPrompt.trim()}`
    : qTemplate
        .replace(/A/g, String(a))
        .replace(/B/g, String(b))
        .replace(/C/g, String(c))
        .replace(/\$OUT/g, String(out));

  const signHex = ((entropySeed * 31) % 0xffffff).toString(16).padStart(6, '0').toUpperCase();
  const dynamicSuffix = ` [Sygnatura Matrycy: 0x${signHex} · Zbieżność: ${a}+${b}+${c}->${out} · Weryfikacja: NATYCHMIASTOWA (0 ms FLOPs)]`;

  const answer =
    aTemplate
      .replace(/A/g, String(a))
      .replace(/B/g, String(b))
      .replace(/C/g, String(c))
      .replace(/\$OUT/g, String(out))
      .replace(/\$SIG/g, `SIG_${signHex}`) + dynamicSuffix;

  const qna: MashaQnAPair = {
    id: `qna-${Date.now()}-${total}`,
    questionNumber: total,
    domain: targetDomain,
    question,
    answer,
    signSignature: `0x${signHex}`,
    entropySeed,
    generatedAt: nowIso,
    latencyMs: 0,
  };

  const nextHistory = [qna, ...state.qna.history].slice(0, 50);

  const nextState: MashaCodeMatrixState = {
    ...state,
    qna: {
      ...state.qna,
      activeDomain: targetDomain,
      totalGenerated: total,
      history: nextHistory,
      lastGeneratedAt: nowIso,
    },
    lastUpdated: nowIso,
  };

  return { state: nextState, qna };
}

/**
 * Implements "czyszczenie buforu zablokowany element" from the user note.
 * Removes blocked elements, unlocks buffer, and restores optimal transmission throughput.
 */
export function clearBlockedBufferElements(
  state: MashaCodeMatrixState,
  nowIso = new Date().toISOString()
): { state: MashaCodeMatrixState; clearedCount: number; message: string } {
  const currentElements = state.buffer.elements;
  const blockedElements = currentElements.filter((el) => el.status === 'BLOCKED');
  const countToClear = blockedElements.length;

  const nextElements: MashaBufferElement[] = currentElements.map((el) => {
    if (el.status === 'BLOCKED') {
      return {
        ...el,
        status: 'CLEARED',
        blockReason: undefined,
      };
    }
    return el;
  });

  const message =
    countToClear > 0
      ? `Wyczyszczono bufor: usunięto zablokowany element (${countToClear} poz.) i przywrócono stan FLOWING.`
      : 'Bufor jest czysty i drożny — brak zablokowanych elementów.';

  const nextState: MashaCodeMatrixState = {
    ...state,
    buffer: {
      ...state.buffer,
      elements: nextElements,
      isBlocked: false,
      blockedCount: 0,
      clearedCount: state.buffer.clearedCount + Math.max(1, countToClear),
      lastClearedAt: nowIso,
    },
    lastUpdated: nowIso,
  };

  return { state: nextState, clearedCount: countToClear, message };
}

/**
 * Simulates or injects a blocked buffer element for testing resilience and clearing.
 */
export function injectBlockedBufferElement(
  state: MashaCodeMatrixState,
  label = 'Pakiet Transmisji #BLOCKED_ELEMENT',
  reason = 'Zakleszczenie asynchroniczne bufora matrycy (wymagane czyszczenie)',
  nowIso = new Date().toISOString()
): { state: MashaCodeMatrixState; element: MashaBufferElement } {
  const blockedElement: MashaBufferElement = {
    id: `buf-blocked-${Date.now()}`,
    label,
    payload: 'DEADLOCK_SIGNATURE_0xDEADBEEF',
    status: 'BLOCKED',
    blockedAt: nowIso,
    blockReason: reason,
  };

  const nextElements = [blockedElement, ...state.buffer.elements].slice(0, state.buffer.maxCapacity);

  const nextState: MashaCodeMatrixState = {
    ...state,
    buffer: {
      ...state.buffer,
      elements: nextElements,
      isBlocked: true,
      blockedCount: state.buffer.blockedCount + 1,
    },
    lastUpdated: nowIso,
  };

  return { state: nextState, element: blockedElement };
}

/**
 * Updates inputs to the Masha Code Matrix and recomputes instant zero-compute convergence.
 */
export function updateMashaInputs(
  state: MashaCodeMatrixState,
  newInputs: number[],
  symbols?: string[],
  nowIso = new Date().toISOString()
): MashaCodeMatrixState {
  const convergence = computeMashaInstantConvergence(newInputs, symbols);
  return {
    ...state,
    activeInputs: {
      values: convergence.inputs,
      symbols: convergence.symbols,
      labels: convergence.inputs.map((v) => SYMBOLIC_SIGN_MAP[v]?.label ?? `Wartość ${v}`),
    },
    convergence,
    lastUpdated: nowIso,
  };
}

/**
 * Updates Universal Bot AI configuration and updates the integration target count.
 */
export function updateUniversalBotConfig(
  state: MashaCodeMatrixState,
  patch: Partial<UniversalBotAiConfig>,
  nowIso = new Date().toISOString()
): MashaCodeMatrixState {
  const nextConfig: UniversalBotAiConfig = {
    ...state.botConfig,
    ...patch,
    lastConfiguredAt: nowIso,
  };

  return {
    ...state,
    botConfig: nextConfig,
    lastUpdated: nowIso,
  };
}

/**
 * Exports complete application integration bundle (JSON schema, cURL, Python, Node, and MCP subagent code).
 * "+ integracja z aplikacjami, integracja konfiguracji"
 */
export function exportAppIntegrationBundle(state: MashaCodeMatrixState): {
  jsonConfig: string;
  curlSnippet: string;
  pythonSnippet: string;
  nodeSnippet: string;
  mcpToolSnippet: string;
} {
  const config = {
    botName: state.botConfig.botName,
    version: state.botConfig.version,
    deepLeasingMode: state.botConfig.deepLeasingMode,
    zeroComputeEnabled: state.botConfig.zeroComputeEnabled,
    patentCode: state.patent.patentCode,
    activeInputs: state.activeInputs.values,
    instantConvergenceOutput: state.convergence.outputValue,
    bufferPolicy: {
      autoClearOnCongestion: state.buffer.autoClearOnCongestion,
      maxCapacity: state.buffer.maxCapacity,
    },
    qnaDomains: state.qna.availableDomains,
    exportTimestamp: state.lastUpdated,
  };

  const jsonConfig = JSON.stringify(config, null, 2);

  const curlSnippet = `curl -X POST https://ais-dev-ma4h2jy6akjo52lxlwrg7t-873947482948.europe-west2.run.app/api/masha/calculate \\
  -H "Content-Type: application/json" \\
  -d '{"inputs": [${state.activeInputs.values.join(', ')}]}'`;

  const pythonSnippet = `import requests

url = "https://ais-dev-ma4h2jy6akjo52lxlwrg7t-873947482948.europe-west2.run.app/api/masha/calculate"
payload = {"inputs": [${state.activeInputs.values.join(', ')}]}

# Zero-compute O(1) instant response
response = requests.post(url, json=payload).json()
print("Wynik zbieżności:", response["convergence"]["outputValue"])
print("Koszt FLOPs:", response["convergence"]["computationalCostFlops"])`;

  const nodeSnippet = `import { computeMashaInstantConvergence } from './core/mashaNumericalAiSystem';

// Obliczenie Zero-Compute O(1) w procesie Node.js
const res = computeMashaInstantConvergence([${state.activeInputs.values.join(', ')}]);
console.log('Wynik zbieżności:', res.outputValue); // ${state.convergence.outputValue}
console.log('Koszt FLOPs:', res.computationalCostFlops); // 0`;

  const mcpToolSnippet = `// MCP Tool Call dla Subagenta AEGIS-2 / Linux_Shadow_SI_VM
mcp.masha.convergence({
  inputs: [${state.activeInputs.values.join(', ')}],
  clear_buffer_on_lock: true
});`;

  return { jsonConfig, curlSnippet, pythonSnippet, nodeSnippet, mcpToolSnippet };
}

/**
 * Creates the initial authoritative Masha Code Matrix & Universal Bot AI state.
 */
export function createInitialMashaCodeMatrixState(nowIso = new Date().toISOString()): MashaCodeMatrixState {
  const patent = createInitialMashaPatentRecord();
  const convergence = computeMashaInstantConvergence([1, 2, 3]);
  const buffer = createInitialMashaBufferState(nowIso);
  const botConfig = createInitialUniversalBotAiConfig(nowIso);
  const appIntegrations = createInitialAppIntegrations();

  const qna: MashaInfiniteQnAState = {
    activeDomain: AVAILABLE_QNA_DOMAINS[0],
    availableDomains: [...AVAILABLE_QNA_DOMAINS],
    totalGenerated: 0,
    history: [
      {
        id: 'qna-init-01',
        questionNumber: 1,
        domain: AVAILABLE_QNA_DOMAINS[0],
        question: 'W jaki sposób wejścia [1, 2, 3] zbiegają się w wyjście 6 bez iteracyjnych obliczeń GPU/CPU?',
        answer:
          'Zgodnie z patentem Kodu Mashy komora bufora stanowi geometryczno-liczbowa matrycę o z góry znanej topologii. Wejścia 1 (Alpha), 2 (Beta) i 3 (Gamma) tworzą triadę elementarną, której suma harmoniczna i iloczyn dają pierwszą liczbę doskonałą 6 (Omega). Wynik jest znany a priori w paradygmacie Deep Leasing, eliminując konieczność kosztownych cykli tensorowych.',
        signSignature: '0x1A2B3C',
        entropySeed: 123456,
        generatedAt: nowIso,
        latencyMs: 0,
      },
    ],
    lastGeneratedAt: nowIso,
  };

  return {
    patent,
    activeInputs: {
      values: [1, 2, 3],
      symbols: ['ALPHA_JIN', 'BETA_JANG', 'GAMMA_TRINITY'],
      labels: ['1 · Jedność / Początek', '2 · Biegunowość / Polaryzacja', '3 · Trójca / Przestrzeń'],
    },
    convergence,
    buffer,
    qna,
    botConfig,
    appIntegrations,
    lastUpdated: nowIso,
  };
}
