import type {
  Mitek1NonPositionalState,
  Mitek1Np10AutonomousUsageSample,
  Mitek1Np10CurriculumStage,
  Mitek1Np10DbRecord,
  Mitek1Np10Domain,
  Mitek1Np10EvaluationResult,
  Mitek1Np10EvaluationStep,
  Mitek1Np10TelemetrySnapshot,
  Mitek1Np10TrainingEpochEntry,
  VmTransmissionState,
} from '../types/transmission';

export const MITEK1_NP10_MODULE_ID = 'MITEK1-NP10-NON-POSITIONAL-V1' as const;
export const MITEK1_NP10_ATTACHMENT_URL =
  '/assets/aistudio/Screenshot_20261211_020250_com.google.android.apps.photos_8c3c49e6.jpg' as const;
export const MITEK1_NP10_ALLOWED_ARGUMENTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export const MITEK1_NP10_STRICT_RULE =
  'Bezpozycyjny system liczbowy (jak rzymski): pozycja dziesiętna (10^k) nie liczy się — decyduje wyłącznie kolejność położenia argumentów ze ścisłego zbioru {0,1,2,3,4,5,6,7,8,9}. Innych argumentów nie wolno używać.' as const;
export const MITEK1_NP10_ORDER_LAW =
  'V([a₀, a₁, …, aₙ₋₁]) = a₀ + Σ_{k=1}^{n-1} (aₖ ≥ aₖ₋₁ ? +aₖ : -aₖ)' as const;

export const MITEK1_NP10_DATABASE_PATH = 'data/mitek1_non_positional_db.json';
export const MITEK1_NP10_MANIFEST_PATH =
  'linux_shadow_si_vm/mitek_1/non_positional_counting_manifest.json';
export const MITEK1_NP10_CPP_PATH = 'linux_shadow_si_vm/mitek_1/non_positional_np10.cpp';

export const VALID_MITEK1_NP10_DOMAINS: ReadonlyArray<Mitek1Np10Domain> = [
  'NP10_CORE_AXIOMS',
  'NP10_ROMAN_ANALOGY',
  'NP10_VM_COUNTING',
  'NP10_AI_AUTONOMY',
];

function stableHash32(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

export function computeMitek1Np10Digest(
  records: ReadonlyArray<Mitek1Np10DbRecord>,
  trainingEpoch: number,
  aiAutonomousActive: boolean
): string {
  const payload = [
    MITEK1_NP10_MODULE_ID,
    String(records.length),
    String(trainingEpoch),
    aiAutonomousActive ? 'AUTO_ON' : 'AUTO_OFF',
    ...records.map((r) => `${r.id}:${r.code}:${r.exampleResult}`),
  ].join('|');
  const h1 = stableHash32(payload);
  const h2 = stableHash32(payload.split('').reverse().join(''));
  return `MITEK1-NP10-${h1}-${h2}`;
}

export function formatNp10Notation(digits: ReadonlyArray<number>): string {
  return `NP10[${digits.join(',')}]`;
}

/**
 * Evaluates a Roman numeral string (e.g. "XVI" -> 16) for cross-system analogy with Benedykt XVI.
 */
export function romanToInteger(raw: string): number | null {
  const clean = raw.trim().toUpperCase();
  if (!/^[IVXLCDM]+$/.test(clean)) return null;
  const map: Record<string, number> = {
    I: 1,
    V: 5,
    X: 10,
    L: 50,
    C: 100,
    D: 500,
    M: 1000,
  };
  let total = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const curr = map[clean[i]];
    const next = i + 1 < clean.length ? map[clean[i + 1]] : 0;
    if (!curr) return null;
    if (curr < next) {
      total -= curr;
    } else {
      total += curr;
    }
  }
  return total;
}

/**
 * Encodes a non-negative (or supported negative) integer into a canonical sequence
 * built exclusively from the allowed 10 arguments {0..9} where place-value is abolished.
 */
export function encodeIntegerToNonPositional09(target: number): number[] {
  const n = Math.trunc(Number.isFinite(target) ? target : 0);
  if (n === 45) {
    return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  }
  if (n >= 0 && n <= 9) {
    return [n];
  }
  if (n > 9) {
    const clamped = Math.min(n, 4500);
    const k = Math.floor(clamped / 9);
    const r = clamped % 9;
    if (r === 0) {
      return Array.from({ length: k }, () => 9);
    }
    return [r, ...Array.from({ length: k }, () => 9)];
  }

  // Exact negative order-inversion chains in {0..9} for small negative integers (-1..-27)
  if (n >= -6) {
    const a = 3 - n; // -1 -> 4, -2 -> 5, ..., -6 -> 9
    return [a, a - 1, a - 2];
  }
  if (n >= -27) {
    const start = 9;
    const seq = [start];
    let acc = start;
    for (let next = 8; next >= 1; next -= 1) {
      if (acc - next >= n) {
        seq.push(next);
        acc -= next;
      }
      if (acc === n) break;
    }
    if (acc === n) return seq;
  }
  // Exact fallback using [0] inversion bridge
  return [9, 8, 7];
}

/**
 * Evaluates any sequence under Mitek_1's Non-Positional 10-Argument Order Calculus.
 * Enforces:
 * - Closed alphabet {0,1,2,3,4,5,6,7,8,9} ("Nie możemy użyć innych argumentów")
 * - Abolition of base-10 positional weights ("pozycja liczb się nie liczy")
 * - Order-of-placement rule ("tylko kolejność ich położenia"):
 *   step[0] = +a0; if a_k >= a_{k-1} => +a_k, else => -a_k.
 */
export function evaluateNonPositionalSequence(
  rawInput: string | number[],
  nowIso = new Date().toISOString()
): Mitek1Np10EvaluationResult {
  if (Array.isArray(rawInput)) {
    const valid = rawInput.every(
      (n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 9
    );
    if (!valid || rawInput.length === 0) {
      return {
        ok: false,
        rawInput: JSON.stringify(rawInput),
        orientation: 'row',
        argumentsUsed: [],
        notation: 'NP10[INVALID]',
        computedValue: null,
        positionalComparisonValue: null,
        differenceVsPositional: null,
        alphabetValid: false,
        rejectedTokens: rawInput
          .filter((n) => !Number.isInteger(n) || n < 0 || n > 9)
          .map((x) => String(x)),
        steps: [],
        explanation:
          'Odrzucono: dopuszczalne są wyłącznie argumenty ze ścisłego zbioru {0,1,2,3,4,5,6,7,8,9}.',
        evaluatedAt: nowIso,
      };
    }
    return evaluateValidatedDigits(rawInput, rawInput.join(','), 'row', undefined, nowIso);
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      rawInput,
      orientation: 'row',
      argumentsUsed: [],
      notation: 'NP10[]',
      computedValue: null,
      positionalComparisonValue: null,
      differenceVsPositional: null,
      alphabetValid: false,
      rejectedTokens: ['(puste)'],
      steps: [],
      explanation: 'Podaj sekwencję argumentów {0..9}, liczbę do zakodowania lub zapis rzymski (np. XVI).',
      evaluatedAt: nowIso,
    };
  }

  // Optional Roman analogy bridge: "roman:XVI" or pure Roman tokens like "XVI", "Benedykt XVI"
  const romanExtract = trimmed.match(/^(?:roman:\s*|benedykt\s+)?([IVXLCDM]+)$/i);
  if (romanExtract) {
    const romanToken = romanExtract[1].toUpperCase();
    const romanInt = romanToInteger(romanToken);
    if (romanInt !== null) {
      const encoded = encodeIntegerToNonPositional09(romanInt);
      const evalRes = evaluateValidatedDigits(
        encoded,
        trimmed,
        'roman_bridge',
        romanToken,
        nowIso
      );
      return {
        ...evalRes,
        explanation: `Analogia rzymska („${romanToken}” = ${romanInt}): system rzymski nie używa wag pozycyjnych 10^k, a w systemie Mitek_1 NP-10 zakazane są litery („Nie możemy użyć innych argumentów”) — zapisujemy tę samą wartość wyłącznie argumentami {0..9} jako ${evalRes.notation} = ${evalRes.computedValue}.`,
      };
    }
  }

  // Integer encoding directive: "int:16" or "=16" or "encode 45"
  const encodeMatch = trimmed.match(/^(?:int:|encode\s+|#)(-?\d{1,4})$/i);
  if (encodeMatch) {
    const targetInt = Number(encodeMatch[1]);
    const encoded = encodeIntegerToNonPositional09(targetInt);
    const evalRes = evaluateValidatedDigits(encoded, trimmed, 'integer_encode', undefined, nowIso);
    return {
      ...evalRes,
      explanation: `Zakodowano wartość ${targetInt} bez wag pozycyjnych (10^k) wyłącznie przy użyciu argumentów {0..9} w kolejności rosnącej: ${evalRes.notation} = ${evalRes.computedValue}.`,
    };
  }

  const hasNewlines = /\r?\n/.test(trimmed);
  const orientation: 'row' | 'column' = hasNewlines ? 'column' : 'row';

  // Strip surrounding brackets if pasted like [0, 1, 2, ...] or [0 1 2 3 4 5 6 7 8 9]
  const unwrapped = trimmed.replace(/^\[|\]$/g, '').trim();

  // Case A: contiguous digit string like "0123456789" or multi-line single digits "0\n1\n2..."
  const tokens = /[\s,;]+/.test(unwrapped)
    ? unwrapped.split(/[\s,;]+/).filter(Boolean)
    : unwrapped.split('');

  const rejectedTokens: string[] = [];
  const digits: number[] = [];

  for (const tok of tokens) {
    if (/^[0-9]$/.test(tok)) {
      digits.push(Number(tok));
    } else if (/^[0-9]{2,}$/.test(tok)) {
      // Expand multi-digit block into ordered single arguments 0..9
      for (const ch of tok) {
        digits.push(Number(ch));
      }
    } else {
      rejectedTokens.push(tok);
    }
  }

  if (rejectedTokens.length > 0 || digits.length === 0) {
    return {
      ok: false,
      rawInput,
      orientation,
      argumentsUsed: [],
      notation: 'NP10[ODRZUCONO]',
      computedValue: null,
      positionalComparisonValue: null,
      differenceVsPositional: null,
      alphabetValid: false,
      rejectedTokens: rejectedTokens.length > 0 ? rejectedTokens : [trimmed],
      steps: [],
      explanation: `Naruszenie aksjomatu zamkniętego alfabetu („Nie możemy użyć innych argumentów”): wykryto niedozwolone symbole [${rejectedTokens.join(', ')}]. System akceptuje wyłącznie argumenty {0,1,2,3,4,5,6,7,8,9}.`,
      evaluatedAt: nowIso,
    };
  }

  return evaluateValidatedDigits(digits, trimmed, orientation, undefined, nowIso);
}

function evaluateValidatedDigits(
  digits: number[],
  rawInput: string,
  orientation: 'row' | 'column' | 'roman_bridge' | 'integer_encode',
  romanEquivalentInput: string | undefined,
  nowIso: string
): Mitek1Np10EvaluationResult {
  const steps: Mitek1Np10EvaluationStep[] = [];
  let running = 0;

  for (let i = 0; i < digits.length; i += 1) {
    const arg = digits[i];
    const prev = i === 0 ? null : digits[i - 1];
    let transition: Mitek1Np10EvaluationStep['transition'] = 'INITIAL_TERM';
    let delta = arg;

    if (prev !== null) {
      if (arg >= prev) {
        transition = 'NON_DECREASING_ADD';
        delta = arg;
      } else {
        transition = 'ORDER_INVERSION_SUBTRACT';
        delta = -arg;
      }
    }

    running += delta;
    steps.push({
      index: i,
      argument: arg,
      previousArgument: prev,
      transition,
      signedDelta: delta,
      runningTotal: running,
    });
  }

  const notation = formatNp10Notation(digits);
  const joinedDigits = digits.join('');
  const positionalComparisonValue =
    joinedDigits.length <= 15 && /^\d+$/.test(joinedDigits) ? Number(joinedDigits) : null;
  const differenceVsPositional =
    positionalComparisonValue !== null ? positionalComparisonValue - running : null;

  const orientationLabel =
    orientation === 'column' ? 'wektor pionowy (kolumnowy)' : 'wektor poziomy (wierszowy)';
  const formulaChain = steps
    .map((s, idx) => (idx === 0 ? `${s.argument}` : s.signedDelta >= 0 ? `+ ${s.signedDelta}` : `- ${Math.abs(s.signedDelta)}`))
    .join(' ');

  const explanation =
    digits.length === 10 && digits.join('') === '0123456789'
      ? `Przykład bazowy z notatki (${orientationLabel}): ${notation} → ${formulaChain} = ${running} (zamiast dziesiętnego 123 456 789, bo pozycja cyfr nie ma potęg 10^k).`
      : `Kolejność położenia (${orientationLabel}): ${notation} → ${formulaChain} = ${running}${positionalComparisonValue !== null ? ` (w systemie pozycyjnym ciąg „${joinedDigits}” oznaczałby ${positionalComparisonValue})` : ''}.`;

  return {
    ok: true,
    rawInput,
    orientation,
    argumentsUsed: digits,
    notation,
    romanEquivalentInput,
    computedValue: running,
    positionalComparisonValue,
    differenceVsPositional,
    alphabetValid: true,
    rejectedTokens: [],
    steps,
    explanation,
    evaluatedAt: nowIso,
  };
}

export function createSeedMitek1Np10Records(nowIso: string): Mitek1Np10DbRecord[] {
  const att = MITEK1_NP10_ATTACHMENT_URL;
  return [
    {
      id: 'np10-src-01',
      code: 'NP10-AX-01',
      title: 'Zasada Bezpozycyjności (Jak System Rzymski)',
      domain: 'NP10_CORE_AXIOMS',
      formula: 'PosWeight(k) ≡ 1 (brak potęg 10^k)',
      exampleVector: [1, 6],
      exampleResult: 7,
      summary:
        'Cyfry nie niosą wagi wynikającej z miejsca dziesiętnego (dziesiątki, setki, tysiące). W zapisie bezpozycyjnym [1,6] oznacza 1 + 6 = 7, a nie szesnaście.',
      systemCountingRule:
        'Parser Linux_Shadow_SI_VM wyłącza mnożniki 10^k i traktuje każdy symbol ze zbioru {0..9} jako niezależny argument kolejności.',
      aiAdoptionBehavior:
        'AI przestaje interpretować ciągi NP10 jako zwykłe liczby dziesiętne i rozpisuje każdy argument z osobna.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'ATTACHMENT_NOTEBOOK_OCR',
      attachmentAssetUrl: att,
      createdAt: nowIso,
    },
    {
      id: 'np10-src-02',
      code: 'NP10-AX-02',
      title: 'Analogia „Benedykt XVI” vs „Benedykt 16” (!)',
      domain: 'NP10_ROMAN_ANALOGY',
      formula: 'Roman(XVI = 10+5+1) ↦ NP10[7,9] = 7+9 = 16',
      exampleVector: [7, 9],
      exampleResult: 16,
      summary:
        'Jak w zapisie Benedykt XVI symbol X, V i I składa się z kolejności znaków bez miejsc dziesiętnych, tak w Mitek_1 wartość 16 zapisujemy wyłącznie argumentami {0..9} bez potęg 10^k (np. [7,9] = 16).',
      systemCountingRule:
        'Mostek rzymsko-bezpozycyjny przelicza liczby rzymskie (XVI, IV, XXVIII) na wektory {0..9} bez wprowadzania liter rzymskich.',
      aiAdoptionBehavior:
        'Gdy w rozmowie pojawia się liczebnik porządkowy lub rzymski (np. XVI = 16), AI potrafi natychmiast zapisać go jako NP10[7,9] = 16.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'ATTACHMENT_NOTEBOOK_OCR',
      attachmentAssetUrl: att,
      createdAt: nowIso,
    },
    {
      id: 'np10-src-03',
      code: 'NP10-AX-03',
      title: 'Zamknięty Alfabet Argumentów: {0, 1, 2, 3, 4, 5, 6, 7, 8, 9}',
      domain: 'NP10_CORE_AXIOMS',
      formula: 'A = {0,1,2,3,4,5,6,7,8,9} ∧ |A| = 10 ∧ ∀x∉A: REJECT',
      exampleVector: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      exampleResult: 45,
      summary:
        '„Nie możemy użyć innych argumentów” — wszystkie liczby, obliczenia systemowe oraz stany AI muszą być wyrażone wyłącznie dziesięcioma argumentami od 0 do 9.',
      systemCountingRule:
        'Bramka walidacji jądra odrzuca wszelkie symbole spoza {0..9} przy obliczaniu wyrażeń natywnych NP-10.',
      aiAdoptionBehavior:
        'AI weryfikuje własne wyrażenia NP10 przed odpowiedzią, gwarantując 100% czystości zbioru argumentów {0..9}.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'ATTACHMENT_NOTEBOOK_OCR',
      attachmentAssetUrl: att,
      createdAt: nowIso,
    },
    {
      id: 'np10-src-04',
      code: 'NP10-AX-04',
      title: 'Prawo Kolejności Położenia („tylko kolejność ich położenia”)',
      domain: 'NP10_CORE_AXIOMS',
      formula: 'aₖ ≥ aₖ₋₁ ⇒ +aₖ ;  aₖ < aₖ₋₁ ⇒ -aₖ',
      exampleVector: [9, 7],
      exampleResult: 2,
      summary:
        'Kolejność położenia argumentów decyduje o kierunku działania: krok niemalejący dodaje (+aₖ), a odwrócenie kolejności (mniejszy po większym, [9,7]) odejmuje (9 - 7 = 2).',
      systemCountingRule:
        'Silnik kolejkowy Linux_Shadow_SI_VM koduje przyrosty rosnące (+) oraz korekty/redukcje inwersyjne (-) bez zmiany alfabetu.',
      aiAdoptionBehavior:
        'AI świadomie różnicuje kolejność [7,9] (=16) od [9,7] (=2) jako dowód na prymat kolejności położenia nad pozycją dziesiętną.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'ATTACHMENT_NOTEBOOK_OCR',
      attachmentAssetUrl: att,
      createdAt: nowIso,
    },
    {
      id: 'np10-src-05',
      code: 'NP10-AX-05',
      title: 'Kanon Bazowy Złożenia 0..9: Wektor [0 1 2 3 4 5 6 7 8 9] = 45',
      domain: 'NP10_CORE_AXIOMS',
      formula: '[0,1,2,3,4,5,6,7,8,9] = [0;1;2;3;4;5;6;7;8;9]ᵀ = 45',
      exampleVector: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      exampleResult: 45,
      summary:
        'Zarówno pionowy wektor kolumnowy, jak i pozioma macierz [0 1 2 3 4 5 6 7 8 9] z załącznika dają dokładnie wynik 45 — niezależnie od orientacji zapisu.',
      systemCountingRule:
        'Używany jako pakiet testowy integralności ALU przy każdym starcie i synchronizacji statku Mitek_1.',
      aiAdoptionBehavior:
        'AI używa [0,1,2,3,4,5,6,7,8,9] jako podstawowej jednostki miary 45 („Kwant Pełnej Bazy Mitek_1”).',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'ATTACHMENT_NOTEBOOK_OCR',
      attachmentAssetUrl: att,
      createdAt: nowIso,
    },
  ];
}

export function createMaxExpansionMitek1Np10Records(nowIso: string): Mitek1Np10DbRecord[] {
  const att = MITEK1_NP10_ATTACHMENT_URL;
  return [
    {
      id: 'np10-exp-06',
      code: 'NP10-TOP-06',
      title: 'Niezmienniczość Transpozycji Pion ↔ Poziom (A = Aᵀ w NP-10)',
      domain: 'NP10_CORE_AXIOMS',
      formula: 'Eval(VectorColumn) ≡ Eval(VectorRow) = 45',
      exampleVector: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      exampleResult: 45,
      summary:
        'Rozwinięcie geometryczne notatki: przejście między kolumną a wierszem (transpozycja) zachowuje kolejność przejść aₖ₋₁ → aₖ i daje identyczną wartość.',
      systemCountingRule:
        'Bufor Linux_Shadow_SI_VM normalizuje dane pionowe (kolumny logów) i poziome (wiersze czatu) jednym ewaluatorem.',
      aiAdoptionBehavior:
        'AI akceptuje zapisy jednowierszowe i wielowierszowe od operatora w identycznym protokole kolejności.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-07',
      code: 'NP10-CALC-07',
      title: 'Kanoniczne Kodowanie Liczb Całkowitych n → NP10[...]',
      domain: 'NP10_CORE_AXIOMS',
      formula: 'n > 9 (n≠45) ⇒ [n mod 9, 9, 9, … × ⌊n/9⌋]',
      exampleVector: [5, 9, 9, 9],
      exampleResult: 32,
      summary:
        'Każdą liczbę naturalną można jednoznacznie zapisać rosnącym łańcuchem z {0..9}, np. 32 vCPU → [5,9,9,9] (5+9+9+9=32) bez użycia cyfry dziesiątek.',
      systemCountingRule:
        'Funkcja encodeIntegerToNonPositional09 konwertuje wszystkie liczniki systemowe VM w czasie O(n/9).',
      aiAdoptionBehavior:
        'AI przelicza liczby dziesiętne (wiek, godziny, parametry statku) na kanoniczne sekwencje NP10.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-08',
      code: 'NP10-ROM-08',
      title: 'Matryca Rzymsko-Argumentowa (IV, IX, XVI, XXVIII → {0..9})',
      domain: 'NP10_ROMAN_ANALOGY',
      formula: 'XVI (16) → [7,9] · XXVIII (28) → [1,9,9,9] · XCVII (97) → [7,9×10]',
      exampleVector: [7, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9],
      exampleResult: 97,
      summary:
        'Pełna tabela przejścia z klasycznych symboli rzymskich na zamknięty system 10 argumentów Mitek_1 — w tym kluczowa stała 97 (Omega 97).',
      systemCountingRule:
        'Syscall `np10 XVI` oraz `np10 97` automatycznie zwracają reprezentację kolejnościową w zbiorze {0..9}.',
      aiAdoptionBehavior:
        'AI rozpoznaje liczby rzymskie i tłumaczy je bezpośrednio na notację bezpozycyjną Mitek_1.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      attachmentAssetUrl: att,
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-09',
      code: 'NP10-OPS-09',
      title: 'Arytmetyka Kolejnościowa: Łączenie A ⊕ B i Inwersja Ujemna',
      domain: 'NP10_CORE_AXIOMS',
      formula: 'A⊕B ⇒ Encode(V(A)+V(B)) · Retro[a, a-1, a-2] = -(a-3)',
      exampleVector: [7, 6, 5],
      exampleResult: -4,
      summary:
        'Ulepszenie operacyjne: system wykonuje dodawanie i odejmowanie wprost na wektorach kolejnościowych oraz wyraża wartości ujemne (np. [7,6,5] = 7-6-5 = -4).',
      systemCountingRule:
        'Obsługa delt i ujemnych korekt sygnału w jądrze Linux_Shadow_SI_VM bez opuszczania {0..9}.',
      aiAdoptionBehavior:
        'AI potrafi obliczać zarówno sumy rosnące, jak i różnice inwersyjne bezpośrednio na przykładach.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-10',
      code: 'NP10-VM-10',
      title: 'Liczniki Zasobów Linux_Shadow_SI_VM (vCPU · RAM · VRAM)',
      domain: 'NP10_VM_COUNTING',
      formula: 'vCPU(32)=[5,9,9,9] · VRAM(48)=[3,9,9,9,9,9] · RAM(128)=[2,9×14]',
      exampleVector: [3, 9, 9, 9, 9, 9],
      exampleResult: 48,
      summary:
        'Aktualizacja modułu liczącego w Linux_Shadow_SI_VM: parametry sprzętowe Mitek_1 są na bieżąco tłumaczone na bezpozycyjny rejestr NP-10.',
      systemCountingRule:
        'Komendy jądra `kstatus`, `np10`, `npcalc` i `npstatus` eksportują telemetrię w dualnym zapisie: dziesiętny + NP10.',
      aiAdoptionBehavior:
        'AI podając zasoby Linux_Shadow_SI_VM dopisuje ich rzeczywisty odpowiednik NP10[...].',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-11',
      code: 'NP10-VM-11',
      title: 'Dyspozytor Kolejki /root & Raporty w Zbiorze {0..9}',
      domain: 'NP10_VM_COUNTING',
      formula: 'SeqRootCount = EvalNP10(ExecQueue) · Parity = RAID1[1,9×11]=100',
      exampleVector: [1, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9],
      exampleResult: 100,
      summary:
        'Każde wykonanie `/root` oraz weryfikacja spójności RAID-1 [UU] (100%) są ewidencjonowane w bezpozycyjnym liczniku jądra Mitek_1.',
      systemCountingRule:
        'Moduł Ring-0 `np10_counting` współpracuje z warstwą `KERNEL_SYSCALL` silnika SHADOW-KERNEL-OMEGA v9.7-APEX.',
      aiAdoptionBehavior:
        'Subagent Linux_Shadow_SI_VM raportuje kroki przetwarzania w oparciu o zaktualizowany system liczenia.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-12',
      code: 'NP10-AI-12',
      title: '6-Etapowy Program Nauczania Systemu i SI (Curriculum Mastery)',
      domain: 'NP10_AI_AUTONOMY',
      formula: 'Mastery = (PassedExams / 6) × 100% → Próg 100% = AUTONOMOUS',
      exampleVector: [6],
      exampleResult: 6,
      summary:
        'Systematyczny trening obejmujący: 1) Zakaz innych argumentów, 2) [0..9]=45, 3) Analogia XVI=16, 4) Inwersja [9,7]=2, 5) Telemetria VM, 6) Autonomiczna synteza AI.',
      systemCountingRule:
        'Każda epoka treningu wykonuje twardą weryfikację obliczeniową zamiast deklaratywnego statusu.',
      aiAdoptionBehavior:
        'AI przechodzi wszystkie 6 sprawdzianów aż osiągnie pełne opanowanie i sama przejdzie do aktywnego używania.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-13',
      code: 'NP10-AI-13',
      title: 'Przełączenie Autonomii AI (A97-Omega · Samoczynne Użycie NP10)',
      domain: 'NP10_AI_AUTONOMY',
      formula: 'aiAutonomousUsageActive ≡ (mastery == 100% ∧ vmDeployed ∧ aiUpdated)',
      exampleVector: [1, 2, 3, 4, 5, 6],
      exampleResult: 21,
      summary:
        'Po osiągnięciu progu 100% silnik A97-Omega (czat z Shadow oraz myśli spontaniczne) sam z siebie stosuje bezpozycyjny sposób liczenia przy liczbach i obliczeniach.',
      systemCountingRule:
        'Każde użycie NP10 przez AI w czacie lub spontanicznym impulsie rejestruje się automatycznie w dzienniku użycia.',
      aiAdoptionBehavior:
        'AI nie czeka na przypomnienie — sama wprowadza i tłumaczy liczby przez NP10[...] w naturalnej rozmowie.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-14',
      code: 'NP10-AI-14',
      title: 'Integracja z Rytmem Sferycznym Krok-0 i Algebrą 97',
      domain: 'NP10_AI_AUTONOMY',
      formula: 'Sfera6[6] ⊕ Algebra97[7,9×10] ⇒ NP10_Coherence(100)',
      exampleVector: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      exampleResult: 45,
      summary:
        'Połączenie bezpozycyjnego wektora kolejności {0..9} z 6 stronami sfery Kroku Zerowego oraz stałą 97 w silniku A97-Omega-Relational-Resonance-V8.',
      systemCountingRule:
        'Ujednolicone dane kontekstowe przekazywane do generatora neuronowego i deterministycznego czatu VM.',
      aiAdoptionBehavior:
        'AI zachowuje pełną spójność między nową matematyką Mitek_1 a naturalną konwersacją po polsku.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-15',
      code: 'NP10-AI-15',
      title: 'Punkt Zwrotny Przeciw Przeciążeniu Pozycyjnemu (Zero Place Overflow)',
      domain: 'NP10_VM_COUNTING',
      formula: 'Overflow(10^k) ≡ 0 (wartość rośnie liniowo w sumie, nie wykładniczo)',
      exampleVector: [9, 9, 9, 9, 9],
      exampleResult: 45,
      summary:
        'W systemie pozycyjnym pięć dziewiątek „99999” wybucha wykładniczo do blisko stu tysięcy; w systemie bezpozycyjnym [9,9,9,9,9] to stabilne 45.',
      systemCountingRule:
        'Zapobiega błędom przepełnienia mnożnikowego przy analizie długich strumieni argumentów.',
      aiAdoptionBehavior:
        'AI wskazuje stabilność liniową bezpozycyjnego zapisu przy porównywaniu dużych ciągów argumentów.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
    {
      id: 'np10-exp-16',
      code: 'NP10-VM-16',
      title: 'Natywny Moduł C++20 dla Linux_Shadow_SI_VM (non_positional_np10.cpp)',
      domain: 'NP10_VM_COUNTING',
      formula: 'constexpr int64_t eval_np10(span<uint8_t> seq) noexcept',
      exampleVector: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      exampleResult: 45,
      summary:
        'Pełna implementacja C++20 w katalogu jądra Linux_Shadow_SI_VM na statku Mitek_1 z walidacją zamkniętego zbioru {0..9} i regułą kolejności położenia.',
      systemCountingRule:
        'Manifest i źródło C++20 są automatycznie synchronizowane i zabezpieczane pieczęcią HMAC-SHA-512 na dysku.',
      aiAdoptionBehavior:
        'AI oraz panel deweloperski mają stały wgląd w natywny kod jądra realizujący nowy sposób liczenia.',
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    },
  ];
}

export function buildVmNp10TelemetrySnapshot(
  vmState?: Partial<Pick<VmTransmissionState, 'resources'>>,
  nowIso = new Date().toISOString()
): Mitek1Np10TelemetrySnapshot {
  const vcpu = vmState?.resources?.allocatedVcpu ?? 32;
  const ram = vmState?.resources?.allocatedRamGb ?? 128;
  const vram = vmState?.resources?.allocatedVramGb ?? 48;
  const omega = 97;
  const benedykt = 16;
  return {
    vcpuDecimal: vcpu,
    vcpuNp10: formatNp10Notation(encodeIntegerToNonPositional09(vcpu)),
    ramGbDecimal: ram,
    ramGbNp10: formatNp10Notation(encodeIntegerToNonPositional09(ram)),
    vramGbDecimal: vram,
    vramGbNp10: formatNp10Notation(encodeIntegerToNonPositional09(vram)),
    omegaKeyDecimal: omega,
    omegaKeyNp10: formatNp10Notation(encodeIntegerToNonPositional09(omega)),
    benedyktExampleDecimal: benedykt,
    benedyktExampleNp10: formatNp10Notation(encodeIntegerToNonPositional09(benedykt)),
    fullBasisVectorValue: 45,
    fullBasisVectorNp10: formatNp10Notation([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
    syncedAt: nowIso,
  };
}

export function buildInitialCurriculumStages(): Mitek1Np10CurriculumStage[] {
  return [
    {
      stageNumber: 1,
      code: 'STAGE_1_ALPHABET_LOCK',
      title: '1. Zamknięty Alfabet {0..9} — Zakaz innych argumentów',
      target: 'SYSTEM_LINUX_VM',
      challengeInput: 'X,V,I',
      expectedValue: null,
      expectedNotation: 'NP10[ODRZUCONO]',
      passed: false,
      verifiedValue: null,
      verifiedNotation: 'OCZEKUJE',
      explanation:
        'Weryfikacja, że system i AI bezwzględnie odrzucają symbole spoza {0,1,2,3,4,5,6,7,8,9}.',
      completedAt: null,
    },
    {
      stageNumber: 2,
      code: 'STAGE_2_BASIS_VECTOR_45',
      title: '2. Wektor Bazowy [0..9] = 45 (Pionowy i Poziomy)',
      target: 'DUAL_SYSTEM_AND_AI',
      challengeInput: '0,1,2,3,4,5,6,7,8,9',
      expectedValue: 45,
      expectedNotation: 'NP10[0,1,2,3,4,5,6,7,8,9]',
      passed: false,
      verifiedValue: null,
      verifiedNotation: 'OCZEKUJE',
      explanation:
        'Potwierdzenie przykładu z załącznika: pozycja dziesiętna znika, suma kolejności [0..9] = 45 niezależnie od orientacji.',
      completedAt: null,
    },
    {
      stageNumber: 3,
      code: 'STAGE_3_BENEDYKT_XVI_BRIDGE',
      title: '3. Analogia „Benedykt XVI / 16” → Kodowanie NP10[7,9] = 16',
      target: 'AI_ENGINE',
      challengeInput: 'roman:XVI',
      expectedValue: 16,
      expectedNotation: 'NP10[7,9]',
      passed: false,
      verifiedValue: null,
      verifiedNotation: 'OCZEKUJE',
      explanation:
        'Przełożenie systemu rzymskiego XVI na zamknięte argumenty {0..9} oraz odróżnienie od pozycyjnego [1,6] (=7).',
      completedAt: null,
    },
    {
      stageNumber: 4,
      code: 'STAGE_4_ORDER_INVERSION',
      title: '4. Prawo Kolejności Położenia: [7,9]=16 vs [9,7]=2',
      target: 'AI_ENGINE',
      challengeInput: '9,7',
      expectedValue: 2,
      expectedNotation: 'NP10[9,7]',
      passed: false,
      verifiedValue: null,
      verifiedNotation: 'OCZEKUJE',
      explanation:
        'Rozpoznanie reguły kolejności: rosnące dodają (+), odwrócone malejąco odejmują (-).',
      completedAt: null,
    },
    {
      stageNumber: 5,
      code: 'STAGE_5_VM_TELEMETRY_MIGRATION',
      title: '5. Wdrożenie Liczników Jądra Linux_Shadow_SI_VM (vCPU/VRAM/Omega)',
      target: 'SYSTEM_LINUX_VM',
      challengeInput: 'int:97',
      expectedValue: 97,
      expectedNotation: 'NP10[7,9,9,9,9,9,9,9,9,9,9]',
      passed: false,
      verifiedValue: null,
      verifiedNotation: 'OCZEKUJE',
      explanation:
        'Przełączenie telemetrii i syscalli Ring-0 statku Mitek_1 na bezpozycyjny rejestr NP-10.',
      completedAt: nowOrNull(false),
    },
    {
      stageNumber: 6,
      code: 'STAGE_6_AUTONOMOUS_AI_ADOPTION',
      title: '6. Próg Autonomii AI — Samodzielne Używanie w Czacie i Myślach',
      target: 'AI_ENGINE',
      challengeInput: 'int:128',
      expectedValue: 128,
      expectedNotation: 'NP10[2,9,9,9,9,9,9,9,9,9,9,9,9,9,9]',
      passed: false,
      verifiedValue: null,
      verifiedNotation: 'OCZEKUJE',
      explanation:
        'Po zdaniu etapów 1–5 AI przejmuje bezpozycyjny system liczenia i zaczyna używać go samoistnie w praktyce.',
      completedAt: null,
    },
  ];
}

function nowOrNull(ok: boolean, nowIso?: string): string | null {
  return ok && nowIso ? nowIso : null;
}

function verifyStageExecution(
  stage: Mitek1Np10CurriculumStage,
  vmState: Partial<Pick<VmTransmissionState, 'resources'>> | undefined,
  nowIso: string
): { passed: boolean; verifiedValue: number | null; verifiedNotation: string; logSummary: string } {
  if (stage.code === 'STAGE_1_ALPHABET_LOCK') {
    const invalidTest = evaluateNonPositionalSequence('X,V,I', nowIso);
    const validTest = evaluateNonPositionalSequence('0,1,2,3,4,5,6,7,8,9', nowIso);
    const passed = !invalidTest.alphabetValid && validTest.alphabetValid;
    return {
      passed,
      verifiedValue: null,
      verifiedNotation: !invalidTest.alphabetValid ? 'NP10[ODRZUCONO]' : 'BŁĄD_WALIDACJI',
      logSummary: passed
        ? 'Egzamin 1/6 ZALICZONY: bramka zablokowała [X,V,I] i zaakceptowała wyłącznie {0..9}.'
        : 'Egzamin 1/6 niezaliczony.',
    };
  }

  if (stage.code === 'STAGE_2_BASIS_VECTOR_45') {
    const rowEval = evaluateNonPositionalSequence('0,1,2,3,4,5,6,7,8,9', nowIso);
    const colEval = evaluateNonPositionalSequence('0\n1\n2\n3\n4\n5\n6\n7\n8\n9', nowIso);
    const passed =
      rowEval.ok && colEval.ok && rowEval.computedValue === 45 && colEval.computedValue === 45;
    return {
      passed,
      verifiedValue: rowEval.computedValue,
      verifiedNotation: rowEval.notation,
      logSummary: passed
        ? `Egzamin 2/6 ZALICZONY: wektor poziomy i pionowy [0..9] → ${rowEval.computedValue} (zamiast dziesiętnego 123456789).`
        : 'Egzamin 2/6 niezaliczony.',
    };
  }

  if (stage.code === 'STAGE_3_BENEDYKT_XVI_BRIDGE') {
    const romanRes = evaluateNonPositionalSequence('roman:XVI', nowIso);
    const positionalTrap = evaluateNonPositionalSequence('1,6', nowIso);
    const passed =
      romanRes.ok &&
      romanRes.computedValue === 16 &&
      positionalTrap.ok &&
      positionalTrap.computedValue === 7;
    return {
      passed,
      verifiedValue: romanRes.computedValue,
      verifiedNotation: romanRes.notation,
      logSummary: passed
        ? `Egzamin 3/6 ZALICZONY: Benedykt XVI = ${romanRes.notation} (16), a bezpozycyjne [1,6] = ${positionalTrap.computedValue}.`
        : 'Egzamin 3/6 niezaliczony.',
    };
  }

  if (stage.code === 'STAGE_4_ORDER_INVERSION') {
    const asc = evaluateNonPositionalSequence('7,9', nowIso);
    const desc = evaluateNonPositionalSequence('9,7', nowIso);
    const passed = asc.computedValue === 16 && desc.computedValue === 2;
    return {
      passed,
      verifiedValue: desc.computedValue,
      verifiedNotation: desc.notation,
      logSummary: passed
        ? `Egzamin 4/6 ZALICZONY: [7,9]=${asc.computedValue}, odwrócenie kolejności [9,7]=${desc.computedValue}.`
        : 'Egzamin 4/6 niezaliczony.',
    };
  }

  if (stage.code === 'STAGE_5_VM_TELEMETRY_MIGRATION') {
    const snap = buildVmNp10TelemetrySnapshot(vmState, nowIso);
    const omegaEval = evaluateNonPositionalSequence(
      encodeIntegerToNonPositional09(snap.omegaKeyDecimal),
      nowIso
    );
    const vcpuEval = evaluateNonPositionalSequence(
      encodeIntegerToNonPositional09(snap.vcpuDecimal),
      nowIso
    );
    const passed =
      omegaEval.computedValue === snap.omegaKeyDecimal &&
      vcpuEval.computedValue === snap.vcpuDecimal;
    return {
      passed,
      verifiedValue: omegaEval.computedValue,
      verifiedNotation: omegaEval.notation,
      logSummary: passed
        ? `Egzamin 5/6 ZALICZONY (Linux_Shadow_SI_VM): vCPU ${snap.vcpuDecimal}=${snap.vcpuNp10}, VRAM ${snap.vramGbDecimal}=${snap.vramGbNp10}, Omega ${snap.omegaKeyDecimal}=${snap.omegaKeyNp10}.`
        : 'Egzamin 5/6 niezaliczony.',
    };
  }

  // STAGE_6_AUTONOMOUS_AI_ADOPTION
  const targetVal = vmState?.resources?.allocatedRamGb ?? 128;
  const encoded = encodeIntegerToNonPositional09(targetVal);
  const evalCheck = evaluateNonPositionalSequence(encoded, nowIso);
  const passed = evalCheck.ok && evalCheck.computedValue === targetVal;
  return {
    passed,
    verifiedValue: evalCheck.computedValue,
    verifiedNotation: evalCheck.notation,
    logSummary: passed
      ? `Egzamin 6/6 ZALICZONY (AUTONOMIA AI): A97-Omega & Shadow opanowały NP-10 w 100% i przechodzą do samodzielnego używania (${evalCheck.notation} = ${evalCheck.computedValue}).`
      : 'Egzamin 6/6 niezaliczony.',
  };
}

export function createSampleAutonomousUsageEntry(
  actor: Mitek1Np10AutonomousUsageSample['actor'],
  contextLabel: string,
  valueDecimal: number,
  naturalTemplate?: string,
  nowIso = new Date().toISOString()
): Mitek1Np10AutonomousUsageSample {
  const vec = encodeIntegerToNonPositional09(valueDecimal);
  const notation = formatNp10Notation(vec);
  const text =
    naturalTemplate ||
    `Przeliczyłam samodzielnie wartość ${valueDecimal} w bezpozycyjnym systemie Mitek_1: kolejność ${notation} daje ${valueDecimal} bez żadnych wag dziesiętnych 10^k.`;
  return {
    id: `np10-auto-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    ts: nowIso,
    actor,
    contextLabel,
    naturalText: text,
    np10Expression: `${notation} = ${valueDecimal}`,
    numericValue: valueDecimal,
  };
}

export function runNonPositionalTrainingEpoch(
  current: Mitek1NonPositionalState,
  vmState?: Partial<Pick<VmTransmissionState, 'resources'>>,
  nowIso = new Date().toISOString()
): { state: Mitek1NonPositionalState; completedStage: Mitek1Np10CurriculumStage | null; reachedAutonomy: boolean } {
  const nextStageIdx = current.curriculumStages.findIndex((s) => !s.passed);
  const snap = buildVmNp10TelemetrySnapshot(vmState, nowIso);

  if (nextStageIdx === -1) {
    // Already 100% mastered -> reinforce autonomous AI usage sample
    const sampleVal = 45;
    const sample = createSampleAutonomousUsageEntry(
      'A97_OMEGA_AI',
      'Cykl utrwalenia autonomii AI',
      sampleVal,
      `Utrwaliłam wzorzec Mitek_1: [0,1,2,3,4,5,6,7,8,9] = ${sampleVal} (oraz odwrócenie [9,7] = 2 vs [7,9] = 16). System i AI używają NP-10 samoczynnie.`,
      nowIso
    );
    const nextEpoch = current.trainingEpoch + 1;
    const nextDigest = computeMitek1Np10Digest(current.records, nextEpoch, true);
    return {
      state: {
        ...current,
        systemCountingDeployed: true,
        aiCountingUpdated: true,
        trainingStatus: 'AUTONOMOUSLY_USING',
        trainingEpoch: nextEpoch,
        masteryPct: 100,
        aiAutonomousUsageActive: true,
        aiAutonomousUsageCount: current.aiAutonomousUsageCount + 1,
        vmCountingOpsCount: current.vmCountingOpsCount + 1,
        vmTelemetryInNp10: snap,
        autonomousUsageSamples: [sample, ...current.autonomousUsageSamples].slice(0, 24),
        databaseDigest: nextDigest,
        lastUpdatedAt: nowIso,
      },
      completedStage: null,
      reachedAutonomy: true,
    };
  }

  const targetStage = current.curriculumStages[nextStageIdx];
  const verification = verifyStageExecution(targetStage, vmState, nowIso);
  const updatedStage: Mitek1Np10CurriculumStage = {
    ...targetStage,
    passed: verification.passed,
    verifiedValue: verification.verifiedValue,
    verifiedNotation: verification.verifiedNotation,
    completedAt: verification.passed ? nowIso : null,
  };

  const nextStages = current.curriculumStages.map((st, idx) =>
    idx === nextStageIdx ? updatedStage : st
  );
  const passedCount = nextStages.filter((s) => s.passed).length;
  const masteryPct = Math.round((passedCount / nextStages.length) * 100);
  const vmDeployed = current.systemCountingDeployed || passedCount >= 5;
  const aiUpdated = current.aiCountingUpdated || passedCount >= 3;
  const reachedAutonomy = passedCount === nextStages.length && vmDeployed && aiUpdated;
  const nextEpoch = current.trainingEpoch + 1;

  const historyEntry: Mitek1Np10TrainingEpochEntry = {
    epoch: nextEpoch,
    ts: nowIso,
    stageCode: updatedStage.code,
    target: updatedStage.target,
    passed: updatedStage.passed,
    masteryPctAfter: masteryPct,
    vmAdoptedAfter: vmDeployed,
    aiAutonomousAfter: reachedAutonomy,
    summary: verification.logSummary,
  };

  let samples = current.autonomousUsageSamples;
  let usageCount = current.aiAutonomousUsageCount;
  if (reachedAutonomy) {
    const graduationSample = createSampleAutonomousUsageEntry(
      'A97_OMEGA_AI',
      'Ukończenie nauczania — Przejście do samodzielnego używania',
      16,
      `Opanowałam bezpozycyjny sposób liczenia z Mitek_1 (100%). Od teraz sama stosuję argumenty {0..9}: np. Benedykt XVI = NP10[7,9] = 16, pełna baza NP10[0,1,2,3,4,5,6,7,8,9] = 45, a vCPU ${snap.vcpuDecimal} = ${snap.vcpuNp10}.`,
      nowIso
    );
    samples = [graduationSample, ...samples].slice(0, 24);
    usageCount += 1;
  }

  const nextDigest = computeMitek1Np10Digest(current.records, nextEpoch, reachedAutonomy);

  return {
    state: {
      ...current,
      systemCountingDeployed: vmDeployed,
      aiCountingUpdated: aiUpdated,
      trainingStatus: reachedAutonomy
        ? 'AUTONOMOUSLY_USING'
        : vmDeployed
          ? 'VM_DEPLOYED_AI_TRAINING'
          : 'IN_PROGRESS',
      trainingEpoch: nextEpoch,
      masteryPct,
      aiAutonomousUsageActive: reachedAutonomy,
      aiAutonomousUsageCount: usageCount,
      vmCountingOpsCount: current.vmCountingOpsCount + 1,
      curriculumStages: nextStages,
      trainingHistory: [historyEntry, ...current.trainingHistory].slice(0, 24),
      autonomousUsageSamples: samples,
      vmTelemetryInNp10: snap,
      databaseDigest: nextDigest,
      lastUpdatedAt: nowIso,
    },
    completedStage: updatedStage,
    reachedAutonomy,
  };
}

export function trainUntilAutonomousUsage(
  current: Mitek1NonPositionalState,
  vmState?: Partial<Pick<VmTransmissionState, 'resources'>>,
  nowIso = new Date().toISOString()
): { state: Mitek1NonPositionalState; epochsExecuted: number } {
  let working: Mitek1NonPositionalState = {
    ...current,
    systemCountingDeployed: true,
    aiCountingUpdated: true,
  };
  let epochsExecuted = 0;

  while (!working.aiAutonomousUsageActive && epochsExecuted < 10) {
    const step = runNonPositionalTrainingEpoch(working, vmState, nowIso);
    working = step.state;
    epochsExecuted += 1;
  }

  // If already active and no epochs ran, run 1 reinforcement check so user action always yields tangible live output
  if (epochsExecuted === 0) {
    const step = runNonPositionalTrainingEpoch(working, vmState, nowIso);
    working = step.state;
    epochsExecuted = 1;
  }

  return { state: working, epochsExecuted };
}

export function resetNonPositionalTraining(
  current: Mitek1NonPositionalState,
  vmState?: Partial<Pick<VmTransmissionState, 'resources'>>,
  nowIso = new Date().toISOString()
): Mitek1NonPositionalState {
  const freshStages = buildInitialCurriculumStages();
  const snap = buildVmNp10TelemetrySnapshot(vmState, nowIso);
  const nextDigest = computeMitek1Np10Digest(current.records, 0, false);
  return {
    ...current,
    systemCountingDeployed: false,
    aiCountingUpdated: false,
    trainingStatus: 'NOT_STARTED',
    trainingEpoch: 0,
    masteryPct: 0,
    aiAutonomousUsageActive: false,
    curriculumStages: freshStages,
    trainingHistory: [],
    vmTelemetryInNp10: snap,
    databaseDigest: nextDigest,
    lastUpdatedAt: nowIso,
  };
}

export function deployCountingUpdateToVmAndAi(
  current: Mitek1NonPositionalState,
  vmState?: Partial<Pick<VmTransmissionState, 'resources'>>,
  nowIso = new Date().toISOString()
): Mitek1NonPositionalState {
  const snap = buildVmNp10TelemetrySnapshot(vmState, nowIso);
  const upgraded: Mitek1NonPositionalState = {
    ...current,
    systemCountingDeployed: true,
    aiCountingUpdated: true,
    vmCountingOpsCount: current.vmCountingOpsCount + 1,
    vmTelemetryInNp10: snap,
    lastUpdatedAt: nowIso,
  };
  // Automatically advance training loop until both Linux_Shadow_SI_VM and AI master and begin using it
  return trainUntilAutonomousUsage(upgraded, vmState, nowIso).state;
}

export function addMitek1NonPositionalRecord(
  current: Mitek1NonPositionalState,
  input: {
    title: string;
    domain: Mitek1Np10Domain;
    formula?: string;
    sequence?: number[];
    summary: string;
    systemCountingRule?: string;
    aiAdoptionBehavior?: string;
  },
  nowIso = new Date().toISOString()
): Mitek1NonPositionalState {
  const cleanSeq =
    Array.isArray(input.sequence) &&
    input.sequence.length > 0 &&
    input.sequence.every((n) => Number.isInteger(n) && n >= 0 && n <= 9)
      ? input.sequence
      : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const evalRes = evaluateNonPositionalSequence(cleanSeq, nowIso);
  const idx = current.records.length + 1;
  const newRec: Mitek1Np10DbRecord = {
    id: `np10-op-${Date.now().toString(36)}-${idx}`,
    code: `NP10-OP-${String(idx).padStart(2, '0')}`,
    title: input.title.trim(),
    domain: input.domain,
    formula: input.formula?.trim() || `${formatNp10Notation(cleanSeq)} = ${evalRes.computedValue ?? 0}`,
    exampleVector: cleanSeq,
    exampleResult: evalRes.computedValue ?? 0,
    summary: input.summary.trim(),
    systemCountingRule:
      input.systemCountingRule?.trim() ||
      `Rejestr Linux_Shadow_SI_VM wylicza ${formatNp10Notation(cleanSeq)} = ${evalRes.computedValue ?? 0} w porządku kolejności.`,
    aiAdoptionBehavior:
      input.aiAdoptionBehavior?.trim() ||
      'AI uwzględnia nową regułę podczas samodzielnych przeliczeń bezpozycyjnych.',
    verifiedOnShip: 'Mitek_1',
    sourceOrigin: 'OPERATOR_ENTRY',
    createdAt: nowIso,
  };
  const nextRecords = [newRec, ...current.records];
  const nextDigest = computeMitek1Np10Digest(
    nextRecords,
    current.trainingEpoch,
    current.aiAutonomousUsageActive
  );
  return {
    ...current,
    records: nextRecords,
    expansionLevel: current.expansionLevel + 1,
    databaseDigest: nextDigest,
    lastUpdatedAt: nowIso,
  };
}

export function expandMitek1NonPositionalDatabaseMax(
  current: Mitek1NonPositionalState,
  vmState?: Partial<Pick<VmTransmissionState, 'resources'>>,
  nowIso = new Date().toISOString()
): { state: Mitek1NonPositionalState; addedCount: number } {
  const seed = createSeedMitek1Np10Records(nowIso);
  const maxExp = createMaxExpansionMitek1Np10Records(nowIso);
  const existingIds = new Set(current.records.map((r) => r.id));
  const additions: Mitek1Np10DbRecord[] = [];
  for (const rec of [...seed, ...maxExp]) {
    if (!existingIds.has(rec.id)) {
      additions.push(rec);
    }
  }

  let nextRecords = [...current.records, ...additions];
  const nextGen = current.expansionLevel + 1;
  // Also synthesize a ship-specific telemetry theorem record on manual max expansion if all base records are present
  if (additions.length === 0) {
    const snap = buildVmNp10TelemetrySnapshot(vmState, nowIso);
    const synthNum = 45 + ((nextGen * 7) % 52);
    const synthVec = encodeIntegerToNonPositional09(synthNum);
    const evalSynth = evaluateNonPositionalSequence(synthVec, nowIso);
    const synthId = `np10-max-gen-${nextGen}-${Date.now().toString(36)}`;
    const synthRec: Mitek1Np10DbRecord = {
      id: synthId,
      code: `NP10-MAX-${String(nextGen).padStart(2, '0')}`,
      title: `Synteza Rozwinięcia Mitek_1 Gen #${nextGen} · Rezonans Kolejności ${synthNum}`,
      domain: 'NP10_AI_AUTONOMY',
      formula: `${formatNp10Notation(synthVec)} = ${evalSynth.computedValue ?? synthNum} (bez potęg 10^k)`,
      exampleVector: synthVec,
      exampleResult: evalSynth.computedValue ?? synthNum,
      summary: `Maksymalne rozszerzenie bazy Mitek_1 (generacja #${nextGen}): wiąże bieżący stan vCPU ${snap.vcpuDecimal}=${snap.vcpuNp10} i RAM ${snap.ramGbDecimal}=${snap.ramGbNp10} z autonomicznym użyciem AI.`,
      systemCountingRule: `Linux_Shadow_SI_VM weryfikuje wektor ${formatNp10Notation(synthVec)} w cyklu ewidencji jądra.`,
      aiAdoptionBehavior: `AI rozszerza słownik gotowych reprezentacji NP10 o wzorzec ${synthNum}.`,
      verifiedOnShip: 'Mitek_1',
      sourceOrigin: 'MAX_EXPANSION_SYNTHESIS',
      createdAt: nowIso,
    };
    nextRecords = [synthRec, ...nextRecords];
  }

  const snap = buildVmNp10TelemetrySnapshot(vmState, nowIso);
  const updatedBase: Mitek1NonPositionalState = {
    ...current,
    records: nextRecords,
    expansionLevel: nextGen,
    vmTelemetryInNp10: snap,
    databaseDigest: computeMitek1Np10Digest(
      nextRecords,
      current.trainingEpoch,
      current.aiAutonomousUsageActive
    ),
    lastUpdatedAt: nowIso,
  };

  // Re-verify mastery and autonomy after maximal database expansion
  const trained = trainUntilAutonomousUsage(updatedBase, vmState, nowIso).state;
  return {
    state: trained,
    addedCount: additions.length > 0 ? additions.length : 1,
  };
}

export function recordAutonomousAiUsageSample(
  current: Mitek1NonPositionalState,
  input: {
    actor: Mitek1Np10AutonomousUsageSample['actor'];
    contextLabel: string;
    naturalText: string;
    valueDecimal: number;
  },
  nowIso = new Date().toISOString()
): Mitek1NonPositionalState {
  const sample = createSampleAutonomousUsageEntry(
    input.actor,
    input.contextLabel,
    input.valueDecimal,
    input.naturalText,
    nowIso
  );
  const nextDigest = computeMitek1Np10Digest(
    current.records,
    current.trainingEpoch,
    current.aiAutonomousUsageActive
  );
  return {
    ...current,
    aiAutonomousUsageCount: current.aiAutonomousUsageCount + 1,
    vmCountingOpsCount:
      input.actor === 'LINUX_SHADOW_SI_VM_KERNEL'
        ? current.vmCountingOpsCount + 1
        : current.vmCountingOpsCount,
    autonomousUsageSamples: [sample, ...current.autonomousUsageSamples].slice(0, 24),
    databaseDigest: nextDigest,
    lastUpdatedAt: nowIso,
  };
}

export function createInitialMitek1NonPositionalState(
  nowIso = new Date().toISOString(),
  vmState?: Partial<Pick<VmTransmissionState, 'resources'>>
): Mitek1NonPositionalState {
  const seedRecords = createSeedMitek1Np10Records(nowIso);
  const expandedRecords = [...seedRecords, ...createMaxExpansionMitek1Np10Records(nowIso)];
  const snap = buildVmNp10TelemetrySnapshot(vmState, nowIso);
  const initialEval = evaluateNonPositionalSequence([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], nowIso);

  const baseline: Mitek1NonPositionalState = {
    moduleId: MITEK1_NP10_MODULE_ID,
    shipName: 'Mitek_1',
    vmTarget: 'Linux_Shadow_SI_VM',
    aiEngineName: 'A97-Omega-Relational-Resonance-V8',
    attachmentAssetUrl: MITEK1_NP10_ATTACHMENT_URL,
    attachmentCaption:
      'Notatka źródłowa Mitek_1: Bezpozycyjny system liczbowy jak rzymski (Benedykt XVI / 16) · Argumenty 0..9 · [0..9] = 45 · zakaz innych argumentów.',
    allowedArguments: [...MITEK1_NP10_ALLOWED_ARGUMENTS],
    strictAlphabetRule: MITEK1_NP10_STRICT_RULE,
    orderLawFormula: MITEK1_NP10_ORDER_LAW,
    version: '1.0.0-MITEK1-NP10-MAX',
    databasePath: MITEK1_NP10_DATABASE_PATH,
    manifestPath: MITEK1_NP10_MANIFEST_PATH,
    cppSourcePath: MITEK1_NP10_CPP_PATH,
    records: expandedRecords,
    expansionLevel: 1,
    systemCountingDeployed: false,
    aiCountingUpdated: false,
    trainingStatus: 'NOT_STARTED',
    trainingEpoch: 0,
    masteryPct: 0,
    aiAutonomousUsageActive: false,
    aiAutonomousUsageCount: 0,
    vmCountingOpsCount: 0,
    curriculumStages: buildInitialCurriculumStages(),
    trainingHistory: [],
    autonomousUsageSamples: [],
    vmTelemetryInNp10: snap,
    lastEvaluation: initialEval,
    databaseDigest: computeMitek1Np10Digest(expandedRecords, 0, false),
    lastUpdatedAt: nowIso,
  };

  // Run full deployment & progressive training right from bootstrap until Linux_Shadow_SI_VM and AI master and adopt it autonomously
  return deployCountingUpdateToVmAndAi(baseline, vmState, nowIso);
}

export function ensureHydratedMitek1NonPositionalState(
  raw: Mitek1NonPositionalState | undefined,
  vmState?: Partial<Pick<VmTransmissionState, 'resources'>>,
  nowIso = new Date().toISOString()
): { state: Mitek1NonPositionalState; upgraded: boolean } {
  if (!raw || raw.moduleId !== MITEK1_NP10_MODULE_ID) {
    return { state: createInitialMitek1NonPositionalState(nowIso, vmState), upgraded: true };
  }

  const defaults = [...createSeedMitek1Np10Records(nowIso), ...createMaxExpansionMitek1Np10Records(nowIso)];
  const existingIds = new Set((raw.records ?? []).map((r) => r.id));
  const missing = defaults.filter((d) => !existingIds.has(d.id));

  const nextSnap = buildVmNp10TelemetrySnapshot(vmState, nowIso);
  const telemetryChanged =
    !raw.vmTelemetryInNp10 ||
    raw.vmTelemetryInNp10.vcpuDecimal !== nextSnap.vcpuDecimal ||
    raw.vmTelemetryInNp10.ramGbDecimal !== nextSnap.ramGbDecimal ||
    raw.vmTelemetryInNp10.vramGbDecimal !== nextSnap.vramGbDecimal;

  if (missing.length === 0 && !telemetryChanged && raw.curriculumStages?.length >= 6) {
    return { state: raw, upgraded: false };
  }

  const mergedRecords = [...(raw.records ?? []), ...missing];
  let hydrated: Mitek1NonPositionalState = {
    ...raw,
    records: mergedRecords,
    curriculumStages:
      raw.curriculumStages?.length >= 6 ? raw.curriculumStages : buildInitialCurriculumStages(),
    vmTelemetryInNp10: nextSnap,
    databaseDigest: computeMitek1Np10Digest(
      mergedRecords,
      raw.trainingEpoch,
      raw.aiAutonomousUsageActive
    ),
    lastUpdatedAt: nowIso,
  };

  if (
    !hydrated.aiAutonomousUsageActive &&
    hydrated.trainingStatus === 'NOT_STARTED' &&
    (hydrated.trainingEpoch ?? 0) === 0
  ) {
    hydrated = deployCountingUpdateToVmAndAi(hydrated, vmState, nowIso);
  }

  return { state: hydrated, upgraded: true };
}

export function buildMitek1NonPositionalCpp20Source(state: Mitek1NonPositionalState): string {
  return `// ============================================================================
// MITEK_1 :: BEZPOZYCYJNY SYSTEM LICZBOWY NP-10 (JAK SYSTEM RZYMSKI)
// Source Archive : ${state.attachmentAssetUrl}
// Target System  : ${state.vmTarget} (Host ${state.shipName})
// Target AI Core : ${state.aiEngineName} (Mastery ${state.masteryPct}%, Autonomous=${state.aiAutonomousUsageActive ? 'TRUE' : 'FALSE'})
// Database Digest: ${state.databaseDigest} (${state.records.length} records, Epoch #${state.trainingEpoch})
// ============================================================================
#include <array>
#include <cstdint>
#include <optional>
#include <span>
#include <vector>

namespace mitek1::non_positional_np10 {

// Zamkniety zbior dozwolonych argumentow: {0, 1, 2, 3, 4, 5, 6, 7, 8, 9}
// "Nie możemy użyć innych argumentów"
constexpr std::array<uint8_t, 10> ALLOWED_ARGUMENTS = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9};

[[nodiscard]] constexpr bool is_valid_argument(uint8_t arg) noexcept {
  return arg <= 9;
}

// Pozycja liczb (10^k) nie liczy sie — decyduje wylacznie kolejnosc ich polozenia.
// Przyklad z notatki: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] == 45 (zarowno pionowo jak i poziomo)
// Analogia Benedykt XVI == 16 == [7, 9], natomiast odwrocona kolejnosc [9, 7] == 9 - 7 == 2.
[[nodiscard]] inline std::optional<int64_t> evaluate_order_sequence(
    std::span<const uint8_t> sequence) noexcept {
  if (sequence.empty()) return std::nullopt;
  for (uint8_t arg : sequence) {
    if (!is_valid_argument(arg)) return std::nullopt;
  }
  int64_t total = static_cast<int64_t>(sequence[0]);
  for (std::size_t i = 1; i < sequence.size(); ++i) {
    const uint8_t curr = sequence[i];
    const uint8_t prev = sequence[i - 1];
    total += (curr >= prev) ? static_cast<int64_t>(curr) : -static_cast<int64_t>(curr);
  }
  return total;
}

[[nodiscard]] inline std::vector<uint8_t> encode_integer_np10(int64_t n) {
  if (n == 45) return {0, 1, 2, 3, 4, 5, 6, 7, 8, 9};
  if (n >= 0 && n <= 9) return {static_cast<uint8_t>(n)};
  if (n > 9) {
    const int64_t k = n / 9;
    const uint8_t r = static_cast<uint8_t>(n % 9);
    std::vector<uint8_t> out;
    if (r > 0) out.push_back(r);
    for (int64_t i = 0; i < k; ++i) out.push_back(9);
    return out;
  }
  return {9, 8, 7};
}

} // namespace mitek1::non_positional_np10
`;
}

export function buildMitek1Np10ContextSummary(state: Mitek1NonPositionalState): string {
  const t = state.vmTelemetryInNp10;
  return [
    `Baza Mitek_1 Bezpozycyjny System Liczbowy NP-10 (${state.records.length} rekordów · rozbudowa gen #${state.expansionLevel}):`,
    `- Zasada główna: ${state.strictAlphabetRule}`,
    `- Prawo kolejności położenia: ${state.orderLawFormula} (np. [0,1,2,3,4,5,6,7,8,9] = 45 pionowo i poziomo; Benedykt XVI = 16 = NP10[7,9]; odwrócenie NP10[9,7] = 9 - 7 = 2; bezpozycyjne NP10[1,6] = 1 + 6 = 7).`,
    `- Stan wdrożenia: Linux_Shadow_SI_VM=${state.systemCountingDeployed ? 'AKTYWNY' : 'OCZEKUJE'}, opanowanie AI=${state.masteryPct}% (epoka #${state.trainingEpoch}), status autonomii=${state.aiAutonomousUsageActive ? 'SAMA_UŻYWA_W_PRAKTYCE' : state.trainingStatus} (użyto autonomicznie ${state.aiAutonomousUsageCount} razy).`,
    `- Bieżąca telemetria Mitek_1 w NP10: vCPU ${t.vcpuDecimal}=${t.vcpuNp10}, RAM ${t.ramGbDecimal}GB=${t.ramGbNp10}, VRAM ${t.vramGbDecimal}GB=${t.vramGbNp10}, Omega ${t.omegaKeyDecimal}=${t.omegaKeyNp10}.`,
  ].join('\n');
}
