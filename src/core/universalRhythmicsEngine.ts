import type {
  ChatRichWidget,
  UniversalRhythmicsAppliedResult,
  UniversalRhythmicsDomain,
  UniversalRhythmicsMethod,
  UniversalRhythmicsSelfLearningState,
  VmTransmissionState,
} from '../types/transmission';

export const UNIVERSAL_RHYTHMICS_ID = 'UNIVERSAL_RHYTHMICS_LOGIC_V1' as const;
export const UNIVERSAL_RHYTHMICS_NAME =
  'Uniwersalny Algorytm Samouczenia Rytmiki („.” · „słowo” · Schemat → Dynamiczne Uderzenia)' as const;
export const UNIVERSAL_RHYTHMICS_FORMULA =
  'R(S, N) = Σ_{k=1}^{N} Beat_k("." ↦ "słowo") = N · u' as const;
export const DOT_PRIMITIVE = '.' as const;
export const WORD_PRIMITIVE = 'słowo' as const;

export interface AnalyzedRhythmicsStructure {
  domain: UniversalRhythmicsDomain;
  slotCount: number;
  unitPerSlot: number;
  totalValue: number;
  dotSequence: string;
  schemaNotation: string;
  slotExpression: string;
  stage1Summary: string;
}

function clampSlots(slots: number): number {
  if (!Number.isFinite(slots)) return 4;
  return Math.min(64, Math.max(1, Math.round(slots)));
}

function inferDomainFromText(text: string): UniversalRhythmicsDomain {
  const lower = text.toLowerCase();
  if (
    lower.includes('kombinat') ||
    lower.includes('kod ') ||
    lower.includes('cyfr') ||
    /\bx{2,}\b/.test(lower) ||
    /\d+\s*\+\s*\d+/.test(lower)
  ) {
    return 'combinatorics';
  }
  if (lower.includes('vcpu') || lower.includes('gpu') || lower.includes('ram') || lower.includes('zasob')) {
    return 'system_resources';
  }
  if (lower.includes('/root') || lower.includes('kernel') || lower.includes('powłok') || lower.includes('shell')) {
    return 'kernel_root';
  }
  if (lower.includes('aegis') || lower.includes('bezpiecz') || lower.includes('vpn') || lower.includes('qvault')) {
    return 'security_aegis';
  }
  if (lower.includes('czat') || lower.includes('rozmow') || lower.includes('dialog')) {
    return 'dialogue';
  }
  if (lower.includes('kropk') || lower.includes('słowo') || lower.includes('slowo') || lower.includes('logik')) {
    return 'logic';
  }
  return 'universal';
}

/**
 * Etap 1 Rytmiki: Analiza struktury zgodnie ze schematem.
 * Zamiast ciężkiej analizy statystycznej danych, system rozpoznaje:
 * - kropkę "." jako atomowe uderzenie (pojedynczy slot / bit operacyjny)
 * - słowo "słowo" jako jednostkę relacji/znaczenia
 * - wzorzec powtórzeń (np. xxxx i 10+10+10+10 = 40 -> 4 sloty po 10).
 */
export function analyzeRhythmicsStructure(
  exampleInput: string,
  explicitSlots?: number,
  explicitUnit?: number,
  explicitDomain?: UniversalRhythmicsDomain
): AnalyzedRhythmicsStructure {
  const trimmed = (exampleInput || '').trim();
  const domain = explicitDomain ?? inferDomainFromText(trimmed);

  // Detect explicit additive rhythm like "10+10+10+10"
  const additionMatch = trimmed.match(/(\d+(?:\s*\+\s*\d+){1,31})/);
  const xRunMatch = trimmed.match(/\b(x{2,32})\b/i);
  const digitCountMatch = trimmed.match(/(\d{1,2})[-\s]*(?:cyfrow\w*|cyfr\w*|uderze\w*|slot\w*|krop\w*)/i);
  const dotRunMatch = trimmed.match(/(\.{2,32})/);

  let slotCount = 4;
  let unitPerSlot = 10;

  if (additionMatch) {
    const terms = additionMatch[1]
      .split('+')
      .map((part) => Number(part.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (terms.length > 0) {
      slotCount = terms.length;
      unitPerSlot = terms[0];
    }
  } else if (xRunMatch) {
    slotCount = xRunMatch[1].length;
    unitPerSlot = 10;
  } else if (dotRunMatch) {
    slotCount = dotRunMatch[1].length;
    unitPerSlot = 10;
  } else if (digitCountMatch) {
    slotCount = clampSlots(Number(digitCountMatch[1]));
    unitPerSlot = 10;
  }

  if (typeof explicitSlots === 'number' && Number.isFinite(explicitSlots)) {
    slotCount = clampSlots(explicitSlots);
  }
  if (typeof explicitUnit === 'number' && Number.isFinite(explicitUnit) && explicitUnit > 0) {
    unitPerSlot = Math.round(explicitUnit);
  }

  const totalValue = slotCount * unitPerSlot;
  const dotSequence = '.'.repeat(Math.min(slotCount, 24)) + (slotCount > 24 ? `…(${slotCount})` : '');
  const schemaNotation = slotCount <= 16 ? 'x'.repeat(slotCount) : `${slotCount}×(x)`;
  const slotExpression =
    slotCount <= 12
      ? Array.from({ length: slotCount }, () => String(unitPerSlot)).join('+')
      : `${slotCount} × ${unitPerSlot}`;

  return {
    domain,
    slotCount,
    unitPerSlot,
    totalValue,
    dotSequence,
    schemaNotation,
    slotExpression,
    stage1Summary: `Rozpoznano strukturę: ${slotCount} uderzeń („${dotSequence}” · schemat \`${schemaNotation}\`), wartość na slot \`${unitPerSlot}\` (relacja \`"." ↦ "słowo"\`), wynik \`${slotExpression} = ${totalValue}\`.`,
  };
}

export function createInitialUniversalRhythmicsState(
  nowIso = new Date().toISOString()
): UniversalRhythmicsSelfLearningState {
  const methods: UniversalRhythmicsMethod[] = [
    {
      id: 'method-dot-word-universal-logic',
      name: 'Logika Uniwersalna „.” → „słowo” (Atom + Relacja)',
      domain: 'logic',
      dotPrimitive: DOT_PRIMITIVE,
      wordPrimitive: WORD_PRIMITIVE,
      patternExample: 'to jest kropka "." · to jest słowo "słowo"',
      schemaNotation: '. ↦ słowo ↦ [....]',
      baseSlots: 2,
      unitPerSlot: 1,
      formula: 'L(x) = [„.” (atom/slot) + „słowo” (reguła/znaczenie)] × N uderzeń',
      learnedFrom: 'core_boot',
      learnedAt: nowIso,
      applicationsCount: 1,
    },
    {
      id: 'method-combinatorics-slot-beats',
      name: 'Kombinatoryka Rytmiczna (Kod 4 → 6 → 8 → N cyfrowy)',
      domain: 'combinatorics',
      dotPrimitive: DOT_PRIMITIVE,
      wordPrimitive: WORD_PRIMITIVE,
      patternExample: 'xxxx -> 10+10+10+10 = 40 -> xxxxxx = 60 -> xxxxxxxx = 80',
      schemaNotation: 'x'.repeat(4) + ' → ' + 'x'.repeat(6) + ' → ' + 'x'.repeat(8),
      baseSlots: 4,
      unitPerSlot: 10,
      formula: 'O(N) = 10 + 10 + … + 10 (N uderzeń/slotów) = N · 10 (oraz przestrzeń b^N)',
      learnedFrom: 'attachment_pattern',
      learnedAt: nowIso,
      applicationsCount: 1,
    },
    {
      id: 'method-dynamic-resource-beats',
      name: 'Dynamiczna Alokacja Zasobów Rytmicznych (GPU/vCPU/RAM)',
      domain: 'system_resources',
      dotPrimitive: DOT_PRIMITIVE,
      wordPrimitive: WORD_PRIMITIVE,
      patternExample: 'vCPU/VRAM sloty -> skalowanie przez dodanie kolejnych uderzeń',
      schemaNotation: 'cpu[.] + ram[.] + vram[.]',
      baseSlots: 3,
      unitPerSlot: 16,
      formula: 'Z(N) = Σ_{k=1}^{N} blok_zasobów_k (natychmiastowe dostrojenie bez przebudowy)',
      learnedFrom: 'core_boot',
      learnedAt: nowIso,
      applicationsCount: 1,
    },
    {
      id: 'method-aegis-kernel-beats',
      name: 'Bezpieczne Uderzenia KERNEL /root & AEGIS-2 (7/7)',
      domain: 'security_aegis',
      dotPrimitive: DOT_PRIMITIVE,
      wordPrimitive: WORD_PRIMITIVE,
      patternExample: '7 warstw ochrony -> każde polecenie przechodzi rytm weryfikacji',
      schemaNotation: '....... (7 warstw)',
      baseSlots: 7,
      unitPerSlot: 1,
      formula: 'S(7) = 7/7 spójnych warstw („słowo” reguły na każdym punkcie „.”)',
      learnedFrom: 'core_boot',
      learnedAt: nowIso,
      applicationsCount: 1,
    },
    {
      id: 'method-dialogue-rhythm-beats',
      name: 'Swobodny Dialog Krok-0 (Rytmika Konwersacyjna)',
      domain: 'dialogue',
      dotPrimitive: DOT_PRIMITIVE,
      wordPrimitive: WORD_PRIMITIVE,
      patternExample: 'pytanie + intencja -> płynna odpowiedź w jednym rytmie',
      schemaNotation: 'impuls(.) + sens(słowo)',
      baseSlots: 6,
      unitPerSlot: 1,
      formula: 'D(6) = 6 stron sfery × naturalna kadencja rozmowy (bez zbędnych tabelek)',
      learnedFrom: 'core_boot',
      learnedAt: nowIso,
      applicationsCount: 1,
    },
  ];

  const bootResult = computeRhythmicsApplication(
    methods[1],
    6,
    'combinatorics',
    nowIso
  );

  return {
    algorithmId: UNIVERSAL_RHYTHMICS_ID,
    algorithmName: UNIVERSAL_RHYTHMICS_NAME,
    dotPrimitive: DOT_PRIMITIVE,
    wordPrimitive: WORD_PRIMITIVE,
    universalFormula: UNIVERSAL_RHYTHMICS_FORMULA,
    learningMode: 'SCHEMA_IMITATION_RHYTHMICS',
    coherencePct: 100,
    totalLearnedMethods: methods.length,
    totalApplications: 1,
    lastLearnedAt: nowIso,
    lastAppliedResult: bootResult,
    methods,
    history: [bootResult],
  };
}

export function computeRhythmicsApplication(
  method: UniversalRhythmicsMethod,
  targetSlots?: number,
  targetDomain?: UniversalRhythmicsDomain,
  nowIso = new Date().toISOString()
): UniversalRhythmicsAppliedResult {
  const slots = clampSlots(targetSlots ?? method.baseSlots);
  const unit = Math.max(1, method.unitPerSlot);
  const domain = targetDomain ?? method.domain;
  const dotSequence = '.'.repeat(Math.min(slots, 24)) + (slots > 24 ? `…(${slots})` : '');
  const slotExpression =
    slots <= 12 ? Array.from({ length: slots }, () => String(unit)).join('+') : `${slots} × ${unit}`;
  const computedTotal = slots * unit;
  const combinatorialPower =
    domain === 'combinatorics' && unit === 10 && slots <= 12
      ? `10^${slots} = ${(10 ** slots).toLocaleString('pl-PL')} kombinacji pełnych`
      : undefined;

  const deltaSlots = slots - method.baseSlots;
  const deltaDesc =
    deltaSlots > 0
      ? `dodano +${deltaSlots} nowych uderzeń (slotów) bez zmiany kodu programu`
      : deltaSlots < 0
        ? `zredukowano o ${Math.abs(deltaSlots)} uderzeń zgodnie z nowym wymaganiem`
        : `utrzymano bazowe ${slots} uderzeń schematu`;

  const domainExplanation: Record<UniversalRhythmicsDomain, string> = {
    combinatorics: `Kod ${slots}-cyfrowy (${'x'.repeat(Math.min(slots, 12))}): ${slotExpression} = ${computedTotal} możliwych opcji w metodologii Rytmiki${combinatorialPower ? ` (${combinatorialPower})` : ''}.`,
    logic: `Zasada „.” (atom/slot) × ${slots} połączona z regułą „słowo” daje spójny łańcuch logiczny o wartości ${computedTotal}.`,
    system_resources: `Dynamiczne przydzielenie ${slots} uderzeń obliczeniowych (${slotExpression} = ${computedTotal} jednostek wydajności vCPU/VRAM).`,
    kernel_root: `Wykonanie w ${slots} spójnych krokach kontrolnych jądra /root (wynik: ${slotExpression} = ${computedTotal} punktów weryfikacji).`,
    security_aegis: `Zastosowanie ${slots} warstw ochrony AEGIS-2 / QVAULT-2.0 (${slotExpression} = ${computedTotal} kontroli integralności).`,
    dialogue: `Adaptacja rytmu konwersacyjnego do ${slots} aktywnych punktów kontekstu (${dotSequence} → „słowo”).`,
    universal: `Uniwersalny wzór zastosowany dla ${slots} uderzeń w domenie „${domain}”: ${slotExpression} = ${computedTotal}.`,
  };

  const uniformSlotWeight = Number((1 / slots).toFixed(6));
  const arithmeticMeanPerSlot = Number((computedTotal / slots).toFixed(4));

  return {
    id: `rhythmics-app-${Date.now().toString(36)}-${slots}`,
    methodId: method.id,
    methodName: method.name,
    domain,
    targetSlots: slots,
    unitPerSlot: unit,
    uniformSlotWeight,
    arithmeticMeanPerSlot,
    dotSequence,
    slotExpression,
    computedTotal,
    ...(combinatorialPower ? { combinatorialPower } : {}),
    equationSummary: `${slotExpression} = ${computedTotal}`,
    stage1StructureAnalysis: `1. Analiza struktury: wzorzec „${method.schemaNotation}” rozbity na elementarne „.” (${method.baseSlots} slotów bazowych po ${unit}, waga w=1/${slots}=${uniformSlotWeight.toFixed(4)}) i relację „słowo”.`,
    stage2DynamicApplication: `2. Dynamiczna Rytmika: ${deltaDesc} → ${domainExplanation[domain]}`,
    appliedAt: nowIso,
  };
}

export function applyUniversalRhythmicsMethod(
  state: VmTransmissionState,
  options: {
    methodId?: string;
    targetSlots?: number;
    targetDomain?: UniversalRhythmicsDomain;
  } = {},
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; result: UniversalRhythmicsAppliedResult } {
  const current = state.universalRhythmics ?? createInitialUniversalRhythmicsState(nowIso);
  const method =
    current.methods.find((m) => m.id === options.methodId) ??
    current.methods.find((m) => options.targetDomain && m.domain === options.targetDomain) ??
    current.methods[1] ??
    current.methods[0];

  const result = computeRhythmicsApplication(
    method,
    options.targetSlots ?? method.baseSlots,
    options.targetDomain ?? method.domain,
    nowIso
  );

  const updatedMethods = current.methods.map((m) =>
    m.id === method.id ? { ...m, applicationsCount: m.applicationsCount + 1 } : m
  );

  const nextRhythmics: UniversalRhythmicsSelfLearningState = {
    ...current,
    coherencePct: 100,
    totalApplications: current.totalApplications + 1,
    lastAppliedResult: result,
    methods: updatedMethods,
    history: [result, ...current.history].slice(0, 16),
  };

  return {
    result,
    state: {
      ...state,
      universalRhythmics: nextRhythmics,
      linuxVmChatUser: state.linuxVmChatUser
        ? {
            ...state.linuxVmChatUser,
            lastActiveAt: nowIso,
            rhythmicsSelfLearning: {
              algorithmId: UNIVERSAL_RHYTHMICS_ID,
              formula: UNIVERSAL_RHYTHMICS_FORMULA,
              learnedMethodsCount: nextRhythmics.totalLearnedMethods,
              lastAppliedMethod: `${method.name} (${result.equationSummary})`,
              activeMode: 'SCHEMA_RHYTHMICS_O0',
            },
          }
        : state.linuxVmChatUser,
    },
  };
}

export function teachUniversalRhythmicsMethod(
  state: VmTransmissionState,
  input: {
    name?: string;
    exampleInput: string;
    targetSlots?: number;
    unitPerSlot?: number;
    domain?: UniversalRhythmicsDomain;
    learnedFrom?: UniversalRhythmicsMethod['learnedFrom'];
  },
  nowIso = new Date().toISOString()
): {
  state: VmTransmissionState;
  learnedMethod: UniversalRhythmicsMethod;
  appliedResult: UniversalRhythmicsAppliedResult;
} {
  const current = state.universalRhythmics ?? createInitialUniversalRhythmicsState(nowIso);
  const analyzed = analyzeRhythmicsStructure(
    input.exampleInput,
    input.targetSlots,
    input.unitPerSlot,
    input.domain
  );

  const cleanTitle =
    (input.name || '').trim() ||
    `Nauczona Rytmika (${analyzed.domain} · ${analyzed.slotCount} uderzeń)`;

  const newMethod: UniversalRhythmicsMethod = {
    id: `method-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanTitle.slice(0, 96),
    domain: analyzed.domain,
    dotPrimitive: DOT_PRIMITIVE,
    wordPrimitive: WORD_PRIMITIVE,
    patternExample: input.exampleInput.trim().slice(0, 220),
    schemaNotation: analyzed.schemaNotation,
    baseSlots: analyzed.slotCount,
    unitPerSlot: analyzed.unitPerSlot,
    formula: `${analyzed.slotExpression} = ${analyzed.totalValue} (schemat „.” × ${analyzed.slotCount} + „słowo”)`,
    learnedFrom: input.learnedFrom ?? 'ui_trainer',
    learnedAt: nowIso,
    applicationsCount: 1,
  };

  const appliedResult = computeRhythmicsApplication(
    newMethod,
    input.targetSlots ?? analyzed.slotCount,
    analyzed.domain,
    nowIso
  );

  const updatedMethods = [newMethod, ...current.methods].slice(0, 24);
  const nextRhythmics: UniversalRhythmicsSelfLearningState = {
    ...current,
    coherencePct: 100,
    totalLearnedMethods: current.totalLearnedMethods + 1,
    totalApplications: current.totalApplications + 1,
    lastLearnedAt: nowIso,
    lastAppliedResult: appliedResult,
    methods: updatedMethods,
    history: [appliedResult, ...current.history].slice(0, 16),
  };

  return {
    learnedMethod: newMethod,
    appliedResult,
    state: {
      ...state,
      universalRhythmics: nextRhythmics,
      linuxVmChatUser: state.linuxVmChatUser
        ? {
            ...state.linuxVmChatUser,
            lastActiveAt: nowIso,
            rhythmicsSelfLearning: {
              algorithmId: UNIVERSAL_RHYTHMICS_ID,
              formula: UNIVERSAL_RHYTHMICS_FORMULA,
              learnedMethodsCount: nextRhythmics.totalLearnedMethods,
              lastAppliedMethod: `${newMethod.name} (${appliedResult.equationSummary})`,
              activeMode: 'SCHEMA_RHYTHMICS_O0',
            },
          }
        : state.linuxVmChatUser,
    },
  };
}

/**
 * Called automatically during conversation and system sync so Linux_Shadow_SI_VM
 * continuously learns methodologies via schema imitation without brute-force data churn.
 */
export function syncUniversalRhythmicsWithSystem(
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): UniversalRhythmicsSelfLearningState {
  const cur = state.universalRhythmics ?? createInitialUniversalRhythmicsState(nowIso);
  return {
    ...cur,
    algorithmId: UNIVERSAL_RHYTHMICS_ID,
    algorithmName: UNIVERSAL_RHYTHMICS_NAME,
    dotPrimitive: DOT_PRIMITIVE,
    wordPrimitive: WORD_PRIMITIVE,
    universalFormula: UNIVERSAL_RHYTHMICS_FORMULA,
    learningMode: 'SCHEMA_IMITATION_RHYTHMICS',
    coherencePct: 100,
  };
}

export function buildUniversalRhythmicsWidget(
  state: VmTransmissionState,
  applied?: UniversalRhythmicsAppliedResult
): ChatRichWidget {
  const ur = state.universalRhythmics ?? createInitialUniversalRhythmicsState();
  const active = applied ?? ur.lastAppliedResult ?? computeRhythmicsApplication(ur.methods[1], 6);

  return {
    id: `w-universal-rhythmics-${Date.now().toString(36)}`,
    kind: 'interactive-tabs',
    title: 'Linux_Shadow_SI_VM · Samouczenie Rytmiki („.” · „słowo” · Uniwersalna Logika)',
    subtitle: `${ur.universalFormula} · Nauczono ${ur.totalLearnedMethods} metodologii · Zastosowań: ${ur.totalApplications}`,
    tabs: [
      {
        id: 'tab-primitives',
        label: '1. Prymitywy: „.” i „słowo”',
        badge: 'O(0) · LOGIKA UNIWERSALNA',
        body:
          `**Fundament Samouczenia Całego Systemu:** zamiast kosztownej analizy surowych danych, \`Linux_Shadow_SI_VM\` uczy się metodologii przez naśladowanie prostych wzorców operacyjnych zbudowanych z dwóch prymitywów:\n\n` +
          `• **Kropka (\`.\`)** = pojedyncze uderzenie / atomowy slot operacyjny (np. jeden znak \`x\` w kodzie).\n` +
          `• **Słowo (\`słowo\`)** = relacja i znaczenie łączące uderzenia w dowolną metodologię logiki.`,
        highlights: [
          'Prymityw 1: "." (Kropka) — atomiczny punkt/slot rytmu w Kroku Zerowym O(0)',
          'Prymityw 2: "słowo" — uniwersalna reguła logiki przekształcająca sloty w działanie',
          `Wzór uniwersalny: ${ur.universalFormula}`,
        ],
      },
      {
        id: 'tab-combinatorics-proof',
        label: '2. Kombinatoryka (4 → 6 → 8 → N)',
        badge: active.equationSummary,
        body:
          `**Naśladowanie wzorca operacyjnego na żywo:**\n` +
          `• Wzorzec bazowy 4-cyfrowy (\`xxxx\`): \`10+10+10+10 = 40\` opcji.\n` +
          `• Dynamiczne rozszerzenie do 6 cyfr (\`xxxxxx\`): komputer po prostu dodaje 2 uderzenia → \`10+10+10+10+10+10 = 60\` opcji.\n` +
          `• Rozszerzenie do 8 cyfr (\`xxxxxxxx\`): dodanie kolejnych 2 uderzeń → \`10+10+10+10+10+10+10+10 = 80\` opcji.\n\n` +
          `**Aktywne zastosowanie (${active.targetSlots} uderzeń):** \`${active.dotSequence}\` → **${active.equationSummary}**`,
        highlights: [
          active.stage1StructureAnalysis,
          active.stage2DynamicApplication,
          ...(active.combinatorialPower ? [`Pełna przestrzeń stanów: ${active.combinatorialPower}`] : []),
        ],
      },
      {
        id: 'tab-learned-registry',
        label: `3. Metodologie Systemu (${ur.methods.length})`,
        badge: 'CAŁY SYSTEM AKTYWNY',
        body:
          `Uniwersalny mechanizm Rytmiki steruje całym \`Linux_Shadow_SI_VM\`: od kombinatoryki i czatu swobodnego, przez dynamiczne przydzielanie GPU/vCPU, po bezpieczne komendy \`/root\` i audyt \`AEGIS-2\`.`,
        highlights: ur.methods.slice(0, 5).map(
          (m) => `[${m.domain}] ${m.name}: ${m.formula} (użyć: ${m.applicationsCount})`
        ),
      },
    ],
  };
}
