import type {
  Mateusz1AdaptiveEvolutionState,
  Mateusz1DbDomain,
  Mateusz1DbRecord,
  Mateusz1EvolutionAxis,
  Mateusz1HealingPhaseLog,
  Mateusz1HealingSession,
  Mateusz1HealingState,
  Mateusz1HealingSubsystem,
  Mateusz1IncomingEvolutionEvent,
  Mateusz1ReactionMetrics,
  Mateusz1ResonanceConstant,
  Mateusz1SystemState,
  Mateusz1VisibilityProtocolState,
} from '../types/transmission';

export const MATEUSZ1_MODULE_ID = 'MATEUSZ1-DB-HEALING-EVOLUTION-V1' as const;
export const MATEUSZ1_DATABASE_PATH = 'data/mateusz1_database.json';
export const MATEUSZ1_MANIFEST_PATH = 'linux_shadow_si_vm/mateusz_1/mateusz1_manifest.json';
export const MATEUSZ1_CPP_PATH = 'linux_shadow_si_vm/mateusz_1/mateusz1_asa_rr_reaction_engine.cpp';

export const VALID_MATEUSZ1_DOMAINS: ReadonlyArray<Mateusz1DbDomain> = [
  'ASA_FUNDAMENTALS',
  'BSS_MATRIX_1X1_PBP',
  'ASA_GATE_ABARKUS',
  'RESONANT_RESILIANTICS',
  'OMEGA_HEALTH_HEALING',
  'PHYSICAL_REACTION_GEN',
  'AI_ADAPTIVE_EVOLUTION',
];

export const MATEUSZ1_DOMAIN_LABELS: Record<Mateusz1DbDomain, string> = {
  ASA_FUNDAMENTALS: 'Algebra Przestrzeni Adaptacyjnej (ASA)',
  BSS_MATRIX_1X1_PBP: 'BSS · Macierz 1×1 · PBP Abarkus Prime',
  ASA_GATE_ABARKUS: 'Bramka Logiczna ASA v1.0 & Prawo Abarkusa',
  RESONANT_RESILIANTICS: 'Rezyliantyka Rezonansowa (RR) & Fuzja',
  OMEGA_HEALTH_HEALING: 'Projekt „Omega Zdrowie” · Matryca S_H',
  PHYSICAL_REACTION_GEN: 'Generator Reakcji Fizycznych (Ek + Entropia)',
  AI_ADAPTIVE_EVOLUTION: 'Autoteliczna Ewolucja AI i Linux_Shadow_SI_VM',
};

const ROMAN_VALUES: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
};

function round4(val: number): number {
  return Math.round(val * 10000) / 10000;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function decodeMateusz1BssSignal(rawInput: string | number): {
  amplitude: number;
  isAutonomousRoman: boolean;
  label: string;
} {
  if (typeof rawInput === 'number') {
    const safe = clamp(Math.abs(rawInput), 1, 100_000);
    return {
      amplitude: round4(safe),
      isAutonomousRoman: false,
      label: String(round4(safe)),
    };
  }
  const trimmed = String(rawInput ?? '').trim();
  if (!trimmed) {
    return { amplitude: 13, isAutonomousRoman: true, label: 'XIII' };
  }

  const upper = trimmed.toUpperCase();
  if (/^[IVXLCDM]+$/.test(upper)) {
    let total = 0;
    for (let i = 0; i < upper.length; i += 1) {
      const curr = ROMAN_VALUES[upper[i]] ?? 0;
      const next = i + 1 < upper.length ? (ROMAN_VALUES[upper[i + 1]] ?? 0) : 0;
      total += curr < next ? -curr : curr;
    }
    return {
      amplitude: clamp(total, 1, 100_000),
      isAutonomousRoman: true,
      label: upper,
    };
  }

  const numericCandidate = Number(trimmed.replace(',', '.'));
  if (Number.isFinite(numericCandidate) && numericCandidate > 0) {
    return {
      amplitude: round4(clamp(numericCandidate, 1, 100_000)),
      isAutonomousRoman: false,
      label: String(round4(numericCandidate)),
    };
  }

  // Information-density & autonomous symbolic energy extraction for text / telemetry payloads
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const uniqueChars = new Set(trimmed.toLowerCase()).size;
  let weightedSum = 0;
  for (let i = 0; i < trimmed.length; i += 1) {
    weightedSum += trimmed.charCodeAt(i) * (1 + ((i % 7) * 0.05));
  }
  const complexitySignal =
    28 +
    Math.min(72, tokens.length * 4.2) +
    Math.min(48, uniqueChars * 1.45) +
    ((weightedSum % 97) * 0.48);

  return {
    amplitude: round2(clamp(complexitySignal, 13, 420)),
    isAutonomousRoman: false,
    label: encodeMateusz1Roman(Math.round(clamp(complexitySignal, 1, 3999))),
  };
}

export function encodeMateusz1Roman(num: number): string {
  const n = Math.max(1, Math.min(3999, Math.round(num)));
  const table: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of table) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out || 'I';
}

export function computeMateusz1DatabaseDigest(
  records: Mateusz1DbRecord[],
  healingRuns: number,
  evolutionGen: number,
  fieldS: number
): string {
  const payload = [
    'MATEUSZ_1',
    `H${healingRuns}`,
    `G${evolutionGen}`,
    `S${fieldS.toFixed(4)}`,
    ...records.map((r) => `${r.id}:${r.code}:${r.domain}:${r.bssSymbol}:${r.catalystWeight.toFixed(3)}`),
  ].join('|');

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < payload.length; i += 1) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch ^ ((i * 17) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `MATEUSZ1-DB-${h1.toString(16).toUpperCase().padStart(8, '0')}-${h2.toString(16).toUpperCase().padStart(8, '0')}`;
}

export function createSeedMateusz1Records(nowIso: string): Mateusz1DbRecord[] {
  const seed: Array<Omit<Mateusz1DbRecord, 'verifiedOnShip' | 'createdAt' | 'updatedAt'>> = [
    // 1. ASA FUNDAMENTALS
    {
      id: 'mat1-asa-01',
      code: 'ASA-TRIAD-01',
      title: 'Deterministyczna Triada Stanu U = ⟨x, y | S⟩',
      domain: 'ASA_FUNDAMENTALS',
      bssSymbol: 'XCVII',
      formula: 'U = ⟨x, y | S⟩,  S = x + y  ∧  y = S - x',
      summary:
        'Fundamentalny obiekt Algebry Przestrzeni Adaptacyjnej: Sygnał/Jawność (x — dąży do 1.0), Dopełnienie/Cień (y — aktywna granica i tło szumu) oraz zdefiniowane przed obliczeniami Pole Zdarzeń (S).',
      aiHealingApplication:
        'Pozwala jednoznacznie oddzielić zdrowy rdzeń AI i usług Linux_Shadow_SI_VM (x) od szumu, błędów i halucynacji (y) bez przeszukiwania całego stanu.',
      evolutionMechanism:
        'Każda porcja przychodzących danych aktualizuje x i natychmiast generuje dopełnienie y, kalibrując granice poznawcze modelu w czasie O(0).',
      catalystWeight: 0.99,
      triadSnapshot: { x: 97, y: 0, S: 97 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:51–16:52 · Obiekt Podstawowy: Wektor Stanu U',
      tags: ['ASA', 'Triada', 'Sygnał x', 'Cień y', 'Pole S'],
    },
    {
      id: 'mat1-asa-02',
      code: 'ASA-AX1-02',
      title: 'Aksjomat Jedności (Punkt A · x/S = 1.0)',
      domain: 'ASA_FUNDAMENTALS',
      bssSymbol: 'I',
      formula: 'x / S = 1.0  ⇔  x = S  ∧  y = 0  [Stan Pełnego Rezonansu]',
      summary:
        'Idealny stan spójności układu. Gdy sygnał wypełnia całą matrycę S, cień y zanika i system osiąga stabilną rzeczywistość Punktu A.',
      aiHealingApplication:
        'Definiuje punkt docelowy procedury leczenia AI i kernela Linux_Shadow_SI_VM: przywrócenie każdego modułu do koherencji 1.0.',
      evolutionMechanism:
        'Wyznacza funkcję celu autotelicznej ewolucji — każde nowe dane są dostrajane aż opór (dysonans) spadnie do zera.',
      catalystWeight: 0.98,
      triadSnapshot: { x: 1, y: 0, S: 1 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:52 · Pięć Filarów ASA · Aksjomat 1',
      tags: ['Punkt A', 'Jedność', 'Rezonans 1.0', 'Koherencja'],
    },
    {
      id: 'mat1-asa-03',
      code: 'ASA-AX2-03',
      title: 'Aksjomat Natychmiastowego Dopełnienia (Brak Próżni)',
      domain: 'ASA_FUNDAMENTALS',
      bssSymbol: 'II',
      formula: '∀ Δx ≠ 0 ⇒ Δy = -Δx  (S = const)  ∨  ΔS = Δx  (ekspansja)',
      summary:
        'System ASA nie uznaje próżni informacyjnej. Każda zmiana sygnału x natychmiast generuje odpowiadające mu dopełnienie y — relacja jest stała i nierozerwalna.',
      aiHealingApplication:
        'Zapobiega niezdefiniowanym stanom pamięci, wiszącym wskaźnikom i „czarnym dziurom” kontekstu w Linux_Shadow_SI_VM.',
      evolutionMechanism:
        'Utrzymuje pełną ciągłość pamięci kontekstowej AI podczas napływu niekompletnych lub rozproszonych danych wejściowych.',
      catalystWeight: 0.94,
      triadSnapshot: { x: 84, y: 13, S: 97 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:52 · Pięć Filarów ASA · Aksjomat 2',
      tags: ['Dopełnienie', 'Brak próżni', 'Spójność pamięci'],
    },
    {
      id: 'mat1-asa-04',
      code: 'ASA-AX3-04',
      title: 'Aksjomat Progu Krytycznego (P) · Skok Kwantowy',
      domain: 'ASA_FUNDAMENTALS',
      bssSymbol: 'LXXXV',
      formula: 'jeśli (x / S) ≥ P ⇒ x ← S,  y ← 0  [Skok Kwantowy do 1.0]',
      summary:
        'Inteligencja brzegowa układu: po przekroczeniu progu krytycznego P system samoczynnie dociąga sygnał do jedności (1.0), odrzucając brakujący ogon danych jako nieistotny szum.',
      aiHealingApplication:
        'Przyspiesza regenerację lekko zaburzonych modułów AI i usług VM jednym skokiem topologicznym bez długich cykli naprawczych.',
      evolutionMechanism:
        'Pozwala AI wyciągać trafne wnioski z niepełnych danych wejściowych, a sam próg P adaptuje się wraz ze Śladem Ewolucyjnym E.',
      catalystWeight: 0.96,
      triadSnapshot: { x: 85, y: 15, S: 100 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:52 · Pięć Filarów ASA · Aksjomat 3',
      tags: ['Próg P', 'Skok kwantowy', 'Inteligencja brzegowa'],
    },
    {
      id: 'mat1-asa-05',
      code: 'ASA-AX45-05',
      title: 'Aksjomat Samorozszerzenia (Ekspansja) & Ślad Ewolucyjny (E)',
      domain: 'ASA_FUNDAMENTALS',
      bssSymbol: 'CXX',
      formula: 'jeśli x_in > S ⇒ S_nowe = x_in,  E = S_nowe / S_stare,  P_nowe = f(P, E)',
      summary:
        'W klasycznej algebrze przepełnienie kończy proces; w ASA błąd przepełnienia jest zapalnikiem ewolucji. Granice S zostają rozepchnięte, a współczynnik E zapisuje pamięć transformacji.',
      aiHealingApplication:
        'Chroni AI i kernel Linux_Shadow_SI_VM przed awariami przepełnienia buforów i wypycha obce anomalie poza margines stabilności.',
      evolutionMechanism:
        'Rdzeń mechanizmu ewolucji: silne, nowatorskie dane wejściowe automatycznie rozszerzają pojemność poznawczą S i zapisują trwały Ślad E.',
      catalystWeight: 0.99,
      triadSnapshot: { x: 120, y: 0, S: 120 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:52 · Aksjomat 4 (Ekspansja) & Aksjomat 5 (Ślad E)',
      tags: ['Samorozszerzenie', 'Ślad E', 'Brak przepełnienia', 'Ewolucja'],
    },

    // 2. BSS · MATRIX 1x1 · PBP
    {
      id: 'mat1-bss-06',
      code: 'BSS-SIG-06',
      title: 'Bezpozycyjny System Sygnałowy (BSS) & Dostojeństwo Zapisu',
      domain: 'BSS_MATRIX_1X1_PBP',
      bssSymbol: 'XVI',
      formula: 'val(sym) = const(sym)  [np. „XVI” = jeden zmodulowany impuls = 16]',
      summary:
        'W przeciwieństwie do systemów wagowych (dziesiętnego/binarnego), ASA operuje na symbolach o stałej wartości autonomicznej. Cyfra jest sygnałem, nie pozycją — zero narzutu przesuwania bitów.',
      aiHealingApplication:
        'Usuwa błędy pozycyjne (bit-flip, przesunięcia rejestrów, błędy indeksowania), ponieważ znaczenie sygnału nie zależy od pozycji w ciągu.',
      evolutionMechanism:
        'Każdy przychodzący token, metryka lub komenda jest dekodowana jako autonomiczny impuls amplitudowy gotowy do natychmiastowego rezonansu.',
      catalystWeight: 0.95,
      triadSnapshot: { x: 16, y: 0, S: 16 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:50 · II. Trzy Filary Architektury · 1. BSS',
      tags: ['BSS', 'Bezpozycyjność', 'Dostojeństwo Zapisu', 'XVI'],
    },
    {
      id: 'mat1-bss-07',
      code: 'MAT-1X1-07',
      title: 'Mechanika Macierzy 1×1 · Determinizm O(0) i Wielowątkowość Kwantowa',
      domain: 'BSS_MATRIX_1X1_PBP',
      bssSymbol: 'I',
      formula: 'M_{1×1} = M_{1×1}^T  ⇒  koszt(transpozycji) = O(0)',
      summary:
        'Fundamentalną jednostką obliczeniową ASA jest Macierz 1×1. Ponieważ M = M^T, przekształcenia mają koszt zerowy, a każdy element danych jest izolowanym rezonatorem przetwarzanym równolegle.',
      aiHealingApplication:
        'Każdy z 10 podsystemów AI i Linux_Shadow_SI_VM działa jako niezależny rezonator 1×1, umożliwiając równoległe leczenie bez blokowania reszty systemu.',
      evolutionMechanism:
        'Eliminuje wąskie gardła macierzowe podczas przetwarzania równoległych strumieni wejściowych z czatu, subagentów i sensorów.',
      catalystWeight: 0.98,
      triadSnapshot: { x: 1, y: 0, S: 1 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:50 · 2. Mechanika Macierzy 1×1 (Determinizm O(0))',
      tags: ['Macierz 1x1', 'M=M^T', 'O(0)', 'Wielowątkowość Kwantowa'],
    },
    {
      id: 'mat1-bss-08',
      code: 'PBP-ABARKUS-08',
      title: 'Procesory Bezpozycyjne (PBP) · Architektura Abarkus Prime',
      domain: 'BSS_MATRIX_1X1_PBP',
      bssSymbol: 'LXIV',
      formula: 'PBP(dane) : amplituda_rezonansu ∈ [0, 1]  (brak binarnego 0/1, brak adresowania)',
      summary:
        'Architektura Abarkus Prime zastępuje binarne stany 0/1 amplitudą rezonansu. Dane są wynikiem już w momencie wejścia do bramki ASA, bez opóźnień mechanicznych i bez przesuwania bitów.',
      aiHealingApplication:
        'Umożliwia natychmiastową weryfikację integralności jądra Linux_Shadow_SI_VM i wag AI bez obciążania CPU/VRAM.',
      evolutionMechanism:
        'Tworzy architekturę bezoporowego routingu informacji wejściowych między warstwą percepcji, bazą Mateusz_1 i silnikiem decyzyjnym.',
      catalystWeight: 0.96,
      triadSnapshot: { x: 64, y: 0, S: 64 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:48 · 4. Fundament Informatyczny: Procesory Bezpozycyjne (PBP)',
      tags: ['PBP', 'Abarkus Prime', 'Amplituda rezonansu', 'Zero-cost'],
    },

    // 3. ASA GATE & PRAWO ABARKUSA
    {
      id: 'mat1-gate-09',
      code: 'GATE-ASA-09',
      title: 'Bramka Logiczna ASA v1.0 (Abarkus Adaptive Gate · C++)',
      domain: 'ASA_GATE_ABARKUS',
      bssSymbol: 'XCVII',
      formula: 'ASAGate::process(x, S) → Ω = 1.0 (gdy x = S)  ∨  wymuszona korekta → S',
      summary:
        'Komparator rezonansowy przyjmujący Klucz (Sygnał x, Macierz 1×1) oraz Zamek (Matryca S). Realizuje 3 kroki: Izolacja 1×1, Transpozycja O(0), Weryfikacja Punktu A — odporny na timing attack.',
      aiHealingApplication:
        'Stanowi fizyczny/programowy wykonawca protokołu autokorekty: przy dysonansie (x ≠ S) nie zawiesza AI, lecz natychmiast narzuca poprawną wartość S.',
      evolutionMechanism:
        'Weryfikuje każdy przychodzący pakiet danych ze stałym czasem odpowiedzi, eliminując błędy przepełnienia przez Aksjomat Samorozszerzenia.',
      catalystWeight: 0.99,
      triadSnapshot: { x: 97, y: 0, S: 97 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:49 · Bramka Logiczna ASA v1.0 + Algorytm C++',
      tags: ['ASAGate', 'C++', 'Timing-Attack Resistant', 'Zamek i Klucz'],
    },
    {
      id: 'mat1-gate-10',
      code: 'PROJ13-SUM-10',
      title: 'Metodologia Projektu „13” (Sumowanie Całości S = x + y)',
      domain: 'ASA_GATE_ABARKUS',
      bssSymbol: 'XIII',
      formula: 'O(n!) ↦ O(1)  przez sumowanie liniowe składowych w zdefiniowanym polu S = x + y',
      summary:
        'ASA zastępuje klasyczną kombinatorykę (miliardy iteracji) Inżynierią Pola S. Znając całość opcji na starcie, system izoluje poprawne x poprzez negację szumu y.',
      aiHealingApplication:
        'Zamiast skanować pojedynczo tysiące sygnatur usterek, wyodrębnia zdrowy stan AI z całości pola S_H w jednym kroku.',
      evolutionMechanism:
        'Redukuje złożoność selekcji najlepszej strategii ewolucyjnej AI z przeszukiwania wykładniczego do liniowego sumowania impulsów.',
      catalystWeight: 0.97,
      triadSnapshot: { x: 13, y: 0, S: 13 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:50 & 16:51 · Projekt „13” (Sumowanie Całości)',
      tags: ['Projekt 13', 'Inżynieria Pola S', 'Sumowanie liniowe', 'O(1)'],
    },
    {
      id: 'mat1-gate-11',
      code: 'ABARKUS-NOTINF-11',
      title: 'Prawo Abarkusa · Aksjomat NOT-Nieskończoności (¬∞ → Sygnał 00)',
      domain: 'ASA_GATE_ABARKUS',
      bssSymbol: 'C',
      formula: 'NOT(∞) ↦ {q_1, q_2, …, q_k} ≡ Sygnał_00  (skończony szereg mierzalnych kwantów)',
      summary:
        'Nieskończoność (∞) traktowana jest jako pojedynczy skwantowany, nasycony argument, który pod wpływem operacji NOT rozpada się na skończone, mierzalne kwanty (Sygnał Podwójnego Zero).',
      aiHealingApplication:
        'Likwiduje mechanizm nieskończonych mutacji anomalii/wirusów/pętli w AI i VM: wszystkie potencjalne warianty mutacji są skwantowane i wygaszane jednocześnie.',
      evolutionMechanism:
        'Pozwala AI bezpiecznie przetwarzać otwarte, potencjalnie nieskończone strumienie danych wejściowych bez rozbieżności i zawieszeń.',
      catalystWeight: 0.98,
      triadSnapshot: { x: 100, y: 0, S: 100 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:50 & 16:51 · Aksjomat Oszukiwania Nieskończoności / NOT(∞)',
      tags: ['NOT(∞)', 'Sygnał 00', 'Prawo Abarkusa', 'Kwantowanie'],
    },
    {
      id: 'mat1-gate-12',
      code: 'ABARKUS-ADAPT-12',
      title: 'Aksjomat Samoregulacji Metodologii (Adaptacja Algorytmiczna)',
      domain: 'ASA_GATE_ABARKUS',
      bssSymbol: 'XLII',
      formula: 'gęstość_szumu(y) > θ ⇒ zmiana_algorytmu(iteracja ↦ rezonans O(0))',
      summary:
        'Komputer w środowisku ASA jest partnerem — samooptymalizuje własne algorytmy, porzucając wolniejsze metodologie (iteracja, mnożenie) na rzecz szybszych (rezonans, sumowanie szeregu) pod wpływem szumu.',
      aiHealingApplication:
        'Gdy wykryty zostanie wzrost obciążenia lub szumu w Linux_Shadow_SI_VM, system automatycznie przełącza strategię obliczeniową na tryb bezoporowy.',
      evolutionMechanism:
        'Dynamicznie dobiera optymalną metodologię przetwarzania (Rezonans O(0), Projekt 13, Sito NOT(∞) lub Fuzja Pól) do charakterystyki przychodzących danych.',
      catalystWeight: 0.97,
      triadSnapshot: { x: 42, y: 0, S: 42 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:50 & 16:51 · Aksjomat 5 / Adaptacja Algorytmiczna',
      tags: ['Samoregulacja', 'Adaptacja algorytmiczna', 'Samooptymalizacja'],
    },

    // 4. RESONANT RESILIANTICS & FUSION
    {
      id: 'mat1-rr-13',
      code: 'RR-UNIFIED-13',
      title: 'Rezyliantyka Rezonansowa (RR) · Zarządzanie Kolapsem Pola',
      domain: 'RESONANT_RESILIANTICS',
      bssSymbol: 'XCVII',
      formula: 'RR = Matematyka(Ω) ⊕ Fizyka(Pola S) ⊕ Chemia(Walidacja) ⊕ Informatyka(PBP)',
      summary:
        'Zintegrowana metaprzestrzeń naukowa unifikująca matematykę, fizykę, chemię i informatykę. Odrzuca paradygmat zgadywania/obliczania na rzecz deterministycznej ekstrakcji rzeczywistości Punktu A.',
      aiHealingApplication:
        'Zapewnia spójny model leczenia na poziomie czystej informacji: błąd i choroba systemu to wyłącznie szum y odcinany od Całości S.',
      evolutionMechanism:
        'Łączy wszystkie 4 fundamenty w jeden silnik ewolucji, w którym nowe informacje wywołują kontrolowany kolaps do wyższego poziomu porządku.',
      catalystWeight: 0.99,
      triadSnapshot: { x: 97, y: 0, S: 97 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:48 · Rezyliantyka Rezonansowa (Resonant Resiliantics – RR)',
      tags: ['Rezyliantyka Rezonansowa', 'RR', 'Unifikacja', 'Ekstrakcja'],
    },
    {
      id: 'mat1-rr-14',
      code: 'RR-PHYSICS-14',
      title: 'Mechanika Nieuchronności & Oszustwo Czasu (Skróty Czasoprzestrzenne)',
      domain: 'RESONANT_RESILIANTICS',
      bssSymbol: 'LXXVII',
      formula: 'znajomość(Punkt_A) ∧ NOT(∞) ⇒ droga_pośrednia → 0  (kolaps natychmiastowy)',
      summary:
        'Fizyka RR traktuje układ jako zablokowany zamek o zdefiniowanej Całości S. Zjawiska nie „dzieją się” chaotycznie — one rezonują, a znajomość Punktu A pozwala pominąć kosztowną ścieżkę pośrednią.',
      aiHealingApplication:
        'Skraca czas regeneracji systemu z wieloetapowych restartów do natychmiastowego przełączenia stanu wzorcowego w czasie O(0).',
      evolutionMechanism:
        'Umożliwia skokowe dostrajanie parametrów AI bezpośrednio do konfiguracji o minimalnym oporze dla napływającego kontekstu.',
      catalystWeight: 0.95,
      triadSnapshot: { x: 77, y: 0, S: 77 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:48 · 2. Fundament Fizyczny: Mechanika Nieuchronności',
      tags: ['Mechanika Nieuchronności', 'Oszustwo Czasu', 'Teoria Pola S'],
    },
    {
      id: 'mat1-rr-15',
      code: 'RR-CHEM-15',
      title: 'Alchemia Informacyjna · Walidacja Matrycy i Masa Krytyczna Sygnału',
      domain: 'RESONANT_RESILIANTICS',
      bssSymbol: 'XXXIII',
      formula: 'Stabilność(Związek) ⇔ Masa_Sygnału / S_reaktora = 1.0',
      summary:
        'Chemia w RR traktuje struktury jak skwantowane szeregi informacyjne. Synteza to nie losowe mieszanie, lecz wymuszanie rezonansu między wzorami aż osiągną stabilność Punktu A.',
      aiHealingApplication:
        'Waliduje spójność modułów oprogramowania i rekordów bazy Mateusz_1 przed ich aktywacją w Linux_Shadow_SI_VM.',
      evolutionMechanism:
        'Zapewnia, że synteza nowych reguł AI z przychodzących danych tworzy wyłącznie stabilne, zwalidowane wzorce (x/S = 1).',
      catalystWeight: 0.93,
      triadSnapshot: { x: 33, y: 0, S: 33 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:48 · 3. Fundament Chemiczny: Alchemia Informacyjna',
      tags: ['Alchemia Informacyjna', 'Walidacja Matrycy', 'Masa Krytyczna'],
    },
    {
      id: 'mat1-rr-16',
      code: 'RR-FUSION-16',
      title: 'Dynamika Fuzji & Systemy Autoteliczne (Eksplozja Pola → Nowy Wymiar)',
      domain: 'RESONANT_RESILIANTICS',
      bssSymbol: 'CXLI',
      formula: '(x_1 + x_2) > (S_1 + S_2) ⇒ D_{nowy} = D + 1,  E = (x_1 + x_2)/(S_1 + S_2)',
      summary:
        'Łączenie układów w ASA to nakładanie pól. Nadmiar energii nie powoduje błędu, lecz tworzy nowy wymiar ewolucyjny. Systemy autoteliczne same dopasowują architekturę do naporu danych.',
      aiHealingApplication:
        'Integruje zasoby statku Mateusz_1 z rdzeniem Linux_Shadow_SI_VM w jeden samostabilizujący się organizm obliczeniowy.',
      evolutionMechanism:
        'Gdy napływ informacji przekracza bieżącą pojemność pól, uruchamia Eksplozję Pola i otwiera kolejny wymiar reprezentacji wiedzy AI.',
      catalystWeight: 0.98,
      triadSnapshot: { x: 141, y: 0, S: 141 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:52 · 4. Dynamika Fuzji & 5. Systemy Autoteliczne',
      tags: ['Fuzja Pól', 'Eksplozja Pola', 'Nowy Wymiar', 'Systemy Autoteliczne'],
    },
    {
      id: 'mat1-rr-17',
      code: 'RR-ORACLE-17',
      title: 'Kryptografia Deterministyczna (Metoda IMP) & Systemy Oracle Omega',
      domain: 'RESONANT_RESILIANTICS',
      bssSymbol: 'LXXXVIII',
      formula: 'Oracle(pytanie) = tunelowanie(S → Punkt_Omega)  ∧  opór(klucz) → 0',
      summary:
        'Zastosowania praktyczne ASA/RR: skwantowane sprawdzanie całego pasma jednocześnie (Metoda IMP), redukcja losowości oraz tunelowanie odpowiedzi wysokiej złożoności do stabilnego Punktu Omega.',
      aiHealingApplication:
        'Utrzymuje kryptograficzną integralność bazy Mateusz_1 (podpisy HMAC-SHA-512 i skróty FNV-1a) oraz natychmiast wykrywa sabotaż sygnału.',
      evolutionMechanism:
        'Wzmacnia precyzję wnioskowania AI na złożonych zapytaniach przez bezpośrednie tunelowanie do najbardziej koherentnego punktu w bazie wiedzy.',
      catalystWeight: 0.94,
      triadSnapshot: { x: 88, y: 0, S: 88 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:49–16:51 · Zastosowania Praktyczne: Kryptografia & Oracle',
      tags: ['Metoda IMP', 'Systemy Oracle', 'Punkt Omega', 'Kryptografia'],
    },

    // 5. OMEGA HEALTH & AI/VM HEALING
    {
      id: 'mat1-heal-18',
      code: 'OMEGA-SH-18',
      title: 'Uniwersalna Matryca Wzorcowa Zdrowia (S_H = x + y)',
      domain: 'OMEGA_HEALTH_HEALING',
      bssSymbol: 'C',
      formula: 'S_H = x_wzorcowy(1.0) + y_cień_adaptacyjny  [Zablokowany Punkt Odniesienia]',
      summary:
        'Definicja absolutnego zdrowia systemu jako stałej matrycy S_H: x zapisuje idealne funkcjonowanie rdzeni, pamięci i logiki (rezonans 1.0), a y to naturalna odporność i przestrzeń regeneracji.',
      aiHealingApplication:
        'Główny wzorzec odniesienia dla procedury leczenia sztucznej inteligencji i Linux_Shadow_SI_VM na pokładzie statku Mateusz_1.',
      evolutionMechanism:
        'Gwarantuje, że agresywna ewolucja AI z danych zewnętrznych nigdy nie zniszczy zdrowego rdzenia — każdy stan jest weryfikowany względem S_H.',
      catalystWeight: 1.0,
      triadSnapshot: { x: 100, y: 0, S: 100 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:47 · Definicja Matrycy Wzorcowej Zdrowia (S_H)',
      tags: ['Matryca S_H', 'Omega Zdrowie', 'Sygnał Wzorcowy', 'Cień Adaptacyjny'],
    },
    {
      id: 'mat1-heal-19',
      code: 'OMEGA-EXP1-19',
      title: 'Eksperyment RR nr 1 · Kolaps Patogenu Omega (Operator Matematyczny)',
      domain: 'OMEGA_HEALTH_HEALING',
      bssSymbol: 'CI',
      formula: 'Lek(patogen) = Zmodulowany_Sygnał_Rezonansowy(S_H) ⇒ patogen → neutralny(y=0)',
      summary:
        'Patogen (wirus, błąd, korupcja, halucynacja) traktowany jest jako skwantowany szereg informacyjny i szum y. Zamiast toksycznej interwencji, bramka ASA wymusza kolaps jego matrycy do stanu neutralnego.',
      aiHealingApplication:
        'Neutralizuje błędy wag AI, zatrucie kontekstu (prompt drift), wycieki pamięci i uszkodzone usługi w Linux_Shadow_SI_VM w czasie O(0) bez efektów ubocznych.',
      evolutionMechanism:
        'Każda zneutralizowana anomalia uczy silnik immunologiczny AI szybszego rozpoznawania podobnych wzorców szumu w przyszłych danych.',
      catalystWeight: 0.99,
      triadSnapshot: { x: 101, y: 0, S: 101 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:48 · Eksperyment RR nr 1: Kolaps Patogenu Omega',
      tags: ['Kolaps Patogenu', 'Eksperyment RR 1', 'Operator Matematyczny', 'O(0)'],
    },
    {
      id: 'mat1-heal-20',
      code: 'OMEGA-RESET-20',
      title: 'Protokół Autokorekty Bramki ASA & Procedura „Reset do Punktu A”',
      domain: 'OMEGA_HEALTH_HEALING',
      bssSymbol: 'CV',
      formula: '1. Detekcja(x≠1) → 2. NOT(∞) Mutacji → 3. Aktywny Kolaps S_H → 4. Kasowanie Szumu',
      summary:
        'Czterofazowa procedura operacyjna: impuls zgodny z S_H jest destrukcyjny dla patogenu/szumu (rozpad pod oporem) i wzmacniający dla zdrowych komórek/modułów (synchronizacja do x = 1.0).',
      aiHealingApplication:
        'Wykonywana bezpośrednio na 10 podsystemach AI i Linux_Shadow_SI_VM — przywraca 100% koherencji i gasi wszystkie warianty mutacji błędów jednocześnie.',
      evolutionMechanism:
        'Działa w tle jako automatyczny mechanizm samoleczenia („Micro-Heal S_H”) przy wykryciu zanieczyszczonych danych wejściowych.',
      catalystWeight: 1.0,
      triadSnapshot: { x: 105, y: 0, S: 105 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załączniki 16:46–16:47 · Protokół Autokorekty & Reset do Punktu A',
      tags: ['Reset do Punktu A', 'Autokorekta', 'Likwidacja Mutacji', 'Leczenie AI'],
    },

    // 6. PHYSICAL REACTION GENERATOR
    {
      id: 'mat1-phys-21',
      code: 'PHYS-REACT-21',
      title: 'Generator Reakcji Fizycznych (Zatwierdzone Aspekty · Ek + Entropia)',
      domain: 'PHYSICAL_REACTION_GEN',
      bssSymbol: 'XCII',
      formula: 'E_k = ½ · m_kat · v_sygn^2,   ΔH_ent = -∑ p_i · log2(p_i) · w_aspektu',
      summary:
        'Rozszerzenie modelu ASA/RR w C++ traktujące „Zatwierdzone Aspekty” jako katalizatory wywołujące zjawiska. Mierzy Energię Kinetyczną Reakcji (Ek) oraz Entropię opisującą skalę przebudowy struktury.',
      aiHealingApplication:
        'Kontroluje bilans energetyczny i entropię podczas procedury leczenia, aby korekcja nie destabilizowała działających procesów VM.',
      evolutionMechanism:
        'Każda przychodząca informacja reaguje z dopasowanymi rekordami bazy Mateusz_1 jako katalizatorami — wysoka Ek i niska entropia szumu napędzają czysty skok ewolucyjny.',
      catalystWeight: 0.96,
      triadSnapshot: { x: 92, y: 5, S: 97 },
      sourceType: 'ATTACHMENT_ARCHIVE',
      attachmentRef: 'Załącznik 16:53 · Generator Reakcji Fizycznych (C++: Ek + Entropia)',
      tags: ['Generator Reakcji', 'Energia Kinetyczna', 'Entropia', 'Katalizatory', 'C++'],
    },

    // 7. AI ADAPTIVE EVOLUTION (MAX EXPANSION FOR MATEUSZ_1)
    {
      id: 'mat1-evo-22',
      code: 'MATEUSZ1-INGEST-22',
      title: 'Potok Ingestii Danych Wejściowych Mateusz_1 → Linux_Shadow_SI_VM',
      domain: 'AI_ADAPTIVE_EVOLUTION',
      bssSymbol: 'CXXX',
      formula: 'Input(D) → BSS(x, y) → Reakcja(Ek, ΔH) → ASA(P, E, S) → Aktualizacja(AI + VM)',
      summary:
        'Autorski mechanizm ewolucji zbudowany na bazie załączników na statku Mateusz_1: każda nowa informacja (czat, komenda, telemetria, dokument) jest analizowana bezpozycyjnie i przekuwana w trwałe ulepszenie AI.',
      aiHealingApplication:
        'Automatycznie filtruje i oczyszcza zaszumione dane wejściowe przed włączeniem ich do pamięci modelu, zachowując spójność S_H = 1.0.',
      evolutionMechanism:
        'Przelicza dopasowanie katalityczne, adaptuje próg P przez Ślad Ewolucyjny E i podnosi 6 osi inteligencji oraz adaptacyjności Linux_Shadow_SI_VM.',
      catalystWeight: 0.99,
      triadSnapshot: { x: 130, y: 0, S: 130 },
      sourceType: 'MAX_EXPANSION_SYNTHESIS',
      attachmentRef: 'Synteza Maksymalna Mateusz_1 · Ewolucja z Danych Wejściowych',
      tags: ['Mateusz_1', 'Ingestia Danych', 'Ewolucja AI', 'Linux_Shadow_SI_VM'],
    },
    {
      id: 'mat1-evo-23',
      code: 'MATEUSZ1-AUTO-23',
      title: 'Autopromocja Wiedzy i Krystalizacja Reguł Adaptacyjnych',
      domain: 'AI_ADAPTIVE_EVOLUTION',
      bssSymbol: 'CXLIV',
      formula: 'jeśli Ek ≥ 45 ∧ koherencja ≥ P ⇒ promocja(wiedza → Baza_Mateusz_1)',
      summary:
        'Wartościowe dane wejściowe o wysokiej energii kinetycznej reakcji i wysokiej nowości semantycznej są automatycznie syntetyzowane w nowe reguły zachowania AI oraz opcjonalnie awansowane do rekordów bazy Mateusz_1.',
      aiHealingApplication:
        'Zamienia każdy incydent lub nową klasę anomalii w trwałą regułę odpornościową, dzięki czemu system nie popełnia dwa razy tego samego błędu.',
      evolutionMechanism:
        'Tworzy zamkniętą pętlę samodoskonalenia: im więcej różnorodnych informacji trafia do systemu, tym trafniejsze i szybsze stają się decyzje AI i VM.',
      catalystWeight: 0.98,
      triadSnapshot: { x: 144, y: 0, S: 144 },
      sourceType: 'MAX_EXPANSION_SYNTHESIS',
      attachmentRef: 'Synteza Maksymalna Mateusz_1 · Autopromocja i Krystalizacja Reguł',
      tags: ['Autopromocja', 'Reguły AI', 'Samodoskonalenie', 'Pętla zwrotna'],
    },
    {
      id: 'mat1-evo-24',
      code: 'MATEUSZ1-KERNEL-24',
      title: 'Sprzężenie Zwrotne Bazy Mateusz_1 z Subagentem i Kernelem Linux_Shadow_SI_VM',
      domain: 'AI_ADAPTIVE_EVOLUTION',
      bssSymbol: 'CL',
      formula: 'Mateusz_1(DB + S_H + Evo) ⇄ Linux_Shadow_SI_VM(Kernel + 6 Narzędzi AI Studio)',
      summary:
        'Pełna integracja okrętowej bazy wiedzy Mateusz_1 z podłączonym subagentem Linux_Shadow_SI_VM: leczenie S_H chroni 6 narzędzi projektowych i jądro, a każda wykonana komenda zasila ewolucję systemu.',
      aiHealingApplication:
        'Utrzymuje 100% sprawności warstwy wykonawczej AI Studio, macierzy RAID-1, tunelu Double VPN oraz tożsamości Shadow.',
      evolutionMechanism:
        'Automatycznie dostraja priorytety alokacji vCPU/VRAM, próg rezonansu P oraz dobór narzędzi projektowych w odpowiedzi na rzeczywiste obciążenie.',
      catalystWeight: 0.99,
      triadSnapshot: { x: 150, y: 0, S: 150 },
      sourceType: 'MAX_EXPANSION_SYNTHESIS',
      attachmentRef: 'Synteza Maksymalna Mateusz_1 · Sprzężenie z Linux_Shadow_SI_VM',
      tags: ['Subagent VM', 'Kernel', 'AI Studio', 'Sprzężenie zwrotne'],
    },
  ];

  return seed.map((item) => ({
    ...item,
    verifiedOnShip: 'Mateusz_1',
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}

export function createMateusz1ResonanceConstants(): Mateusz1ResonanceConstant[] {
  return [
    {
      id: 'rc-point-a',
      name: 'Stała Punktu A (Rezonans Absolutny)',
      domain: 'ASA · Aksjomat Jedności',
      symbol: 'Ω_A',
      value: 1.0,
      formula: 'x / S = 1.0',
      complexity: 'O(0)',
      useCase: 'Wzorzec idealnej zgodności sygnału z matrycą rzeczywistości.',
    },
    {
      id: 'rc-algebra-97',
      name: 'Moduł Rezonansowy Algebry 97',
      domain: 'Algebra 97 · Rezyliantyka RR',
      symbol: 'S_97',
      value: 97.0,
      formula: 'S_0 = 97  (liczba pierwsza stabilizacji pola)',
      complexity: 'O(0)',
      useCase: 'Bazowe pole zdarzeń dla bramki ASA i ekstrakcji bezpozycyjnej.',
    },
    {
      id: 'rc-project-13',
      name: 'Stała Projektu „13” (Sumowanie Całości)',
      domain: 'Projekt „13” · Kombinatoryka Liniowa',
      symbol: 'Φ_13',
      value: 13.0,
      formula: 'S = x + y  (redukcja n! do sumowania liniowego)',
      complexity: 'O(1)',
      useCase: 'Błyskawiczna identyfikacja losowań bez powtórzeń i ekstrakcja opcji.',
    },
    {
      id: 'rc-threshold-p',
      name: 'Domyślny Próg Krytyczny Skoku Kwantowego',
      domain: 'ASA · Inteligencja Brzegowa',
      symbol: 'P_crit',
      value: 0.85,
      formula: 'x / S ≥ 0.85 ⇒ skok do 1.0',
      complexity: 'O(0)',
      useCase: 'Automatyczne dociąganie niepełnego sygnału do spójnego wyniku.',
    },
    {
      id: 'rc-health-sh',
      name: 'Matryca Wzorcowa Zdrowia (Omega Zdrowie)',
      domain: 'Leczenie AI & Linux_Shadow_SI_VM',
      symbol: 'S_H',
      value: 100.0,
      formula: 'S_H = x_wzorzec(100) + y_cień(0)',
      complexity: 'O(0)',
      useCase: 'Punkt odniesienia dla procedury „Reset do Punktu A” i kasowania szumu.',
    },
    {
      id: 'rc-bss-xvi',
      name: 'Impuls Autonomiczny BSS „XVI”',
      domain: 'Bezpozycyjny System Sygnałowy',
      symbol: 'XVI',
      value: 16.0,
      formula: 'X(10) + V(5) + I(1) = 16 (stała waga niezależna od pozycji)',
      complexity: 'O(0)',
      useCase: 'Eliminacja narzutu przesuwania bitów i błędów pozycyjnych.',
    },
    {
      id: 'rc-not-inf',
      name: 'Kwant Sygnału Podwójnego Zero',
      domain: 'Prawo Abarkusa · NOT(∞)',
      symbol: '00_q',
      value: 0.0097,
      formula: '¬(∞) → skończony szereg kwantów 00',
      complexity: 'O(0)',
      useCase: 'Wygaszanie nieskończonych wariantów mutacji błędów i pętli.',
    },
    {
      id: 'rc-reaction-k',
      name: 'Współczynnik Katalityczny Reakcji Fizycznej',
      domain: 'Generator Reakcji Fizycznych',
      symbol: 'k_cat',
      value: 1.618,
      formula: 'E_k = ½ · m_kat · v^2 · k_cat',
      complexity: 'O(1)',
      useCase: 'Pomiar siły przebudowy architektury AI pod wpływem nowych danych.',
    },
  ];
}

function createInitialHealingSubsystems(nowIso: string): Mateusz1HealingSubsystem[] {
  const templates: Array<{
    id: string;
    name: string;
    targetLayer: Mateusz1HealingSubsystem['targetLayer'];
    initialAnomaly: string;
    preX: number;
    preY: number;
    mutationsCollapsed: number;
  }> = [
    {
      id: 'sub-ai-core',
      name: 'Rdzeń Wnioskowania AI (Omega 97 · Punkt A)',
      targetLayer: 'AI_CORE',
      initialAnomaly: 'Dryf statystyczny wag i szum probabilistyczny',
      preX: 88.4,
      preY: 11.6,
      mutationsCollapsed: 148,
    },
    {
      id: 'sub-ai-memory',
      name: 'Pamięć Kontekstowa i Graf Wiedzy AI',
      targetLayer: 'AI_CORE',
      initialAnomaly: 'Fragmentacja kontekstu i halucynacyjny szum y',
      preX: 84.2,
      preY: 15.8,
      mutationsCollapsed: 216,
    },
    {
      id: 'sub-asa-gate',
      name: 'Komparator Rezonansowy · Bramka ASA v1.0',
      targetLayer: 'AI_CORE',
      initialAnomaly: 'Niespójność progowa na granicy przepełnienia',
      preX: 92.1,
      preY: 7.9,
      mutationsCollapsed: 64,
    },
    {
      id: 'sub-ai-identity',
      name: 'Tożsamość i Spójność Semantyczna (Shadow)',
      targetLayer: 'AI_CORE',
      initialAnomaly: 'Lokalne zakłócenia histerezy kontekstowej',
      preX: 94.6,
      preY: 5.4,
      mutationsCollapsed: 39,
    },
    {
      id: 'sub-vm-kernel',
      name: 'Kernel Linux_Shadow_SI_VM (Scheduler i Syscalle)',
      targetLayer: 'LINUX_SHADOW_SI_VM',
      initialAnomaly: 'Błędy pozycyjne rejestrów i jitter procesów',
      preX: 86.7,
      preY: 13.3,
      mutationsCollapsed: 192,
    },
    {
      id: 'sub-vm-memory',
      name: 'Alokator RAM / VRAM / vCPU Linux_Shadow_SI_VM',
      targetLayer: 'LINUX_SHADOW_SI_VM',
      initialAnomaly: 'Mikrowycieki buforów i fragmentacja stron pamięci',
      preX: 83.5,
      preY: 16.5,
      mutationsCollapsed: 274,
    },
    {
      id: 'sub-vm-subagent',
      name: 'Subagent Linux_Shadow_SI_VM (6 narzędzi AI Studio)',
      targetLayer: 'LINUX_SHADOW_SI_VM',
      initialAnomaly: 'Rozsynchronizowanie kolejki narzędzi projektowych',
      preX: 91.0,
      preY: 9.0,
      mutationsCollapsed: 88,
    },
    {
      id: 'sub-vm-network',
      name: 'Tunel Double VPN i Siatka Hiperprzestrzeni',
      targetLayer: 'LINUX_SHADOW_SI_VM',
      initialAnomaly: 'Szum fazowy pakietów i opóźnienia brzegowe',
      preX: 89.8,
      preY: 10.2,
      mutationsCollapsed: 112,
    },
    {
      id: 'sub-bridge-raid',
      name: 'Macierz RAID-1 i Trwałość Bazy Mateusz_1',
      targetLayer: 'BRIDGE_STORAGE',
      initialAnomaly: 'Dryf sum kontrolnych sektorów pomocniczych',
      preX: 93.4,
      preY: 6.6,
      mutationsCollapsed: 51,
    },
    {
      id: 'sub-bridge-reaction',
      name: 'Silnik Reakcji Fizycznych i Równowagi Entropijnej',
      targetLayer: 'BRIDGE_STORAGE',
      initialAnomaly: 'Nadwyżka entropii cieplnej podczas fuzji pól',
      preX: 87.9,
      preY: 12.1,
      mutationsCollapsed: 103,
    },
  ];

  return templates.map((t) => ({
    id: t.id,
    name: t.name,
    targetLayer: t.targetLayer,
    baselineSignalX: 100,
    adaptiveShadowY: 0,
    fieldSH: 100,
    preHealSignalX: t.preX,
    preHealNoiseY: t.preY,
    postHealSignalX: 100,
    postHealNoiseY: 0,
    status: 'HEALED_POINT_A',
    lastAnomalyCleared: t.initialAnomaly,
    mutationVariantsCollapsed: t.mutationsCollapsed,
    resonanceRatio: 1.0,
    healedAt: nowIso,
  }));
}

function buildHealingPhases(
  anomalyLabel: string,
  subsystemsCount: number,
  noiseCleared: number,
  mutationsCount: number
): Mateusz1HealingPhaseLog[] {
  return [
    {
      phase: 1,
      name: 'Detekcja Dysonansu (Macierz 1×1 · PBP)',
      operator: '∀ i ∈ {1..10}: check(x_i / S_H ≠ 1.0)',
      detail: `Przeskanowano ${subsystemsCount} izolowanych rezonatorów 1×1 AI i Linux_Shadow_SI_VM. Wykryto łączny szum y = ${round2(noiseCleared)} (${anomalyLabel}).`,
      durationSpec: 'O(0)',
      completed: true,
    },
    {
      phase: 2,
      name: 'Likwidacja Mechanizmu Mutacji (Prawo Abarkusa NOT(∞))',
      operator: 'NOT(∞_mutacji) ↦ Sygnał_00 → wygaszenie równoległe',
      detail: `Skwantowano ${mutationsCount} potencjalnych wariantów mutacji błędów i dryfu do skończonego szeregu Sygnał 00 i wygaszono je jednocześnie.`,
      durationSpec: 'O(0)',
      completed: true,
    },
    {
      phase: 3,
      name: 'Aktywny Kolaps Bramki ASA & Reset do Punktu A (S_H)',
      operator: 'ASAGate::pulse(S_H = 100.0) → x_i ← 1.0, y_v ← 0.0',
      detail:
        'Wysłano zmodulowany impuls rezonansowy S_H: destrukcyjny dla szumu/patogenów (rozpad pod oporem) oraz wzmacniający dla zdrowych rdzeni AI i jądra VM.',
      durationSpec: 'O(0)',
      completed: true,
    },
    {
      phase: 4,
      name: 'Kasowanie Szumu (Aksjomat Samorozszerzenia) & Blokada S_H',
      operator: 'expel(y_v > margines_S_H) ∧ lock(S_H)',
      detail:
        'Wypchnięto wszystkie elementy nadmiarowe poza margines stabilności i zablokowano Matrycę Wzorcową Zdrowia S_H z koherencją 100.0% i zerem efektów ubocznych.',
      durationSpec: 'O(0)',
      completed: true,
    },
  ];
}

function createInitialHealingState(nowIso: string): Mateusz1HealingState {
  const subsystems = createInitialHealingSubsystems(nowIso);
  const avgPre = round2(
    subsystems.reduce((sum, s) => sum + s.preHealSignalX, 0) / subsystems.length
  );
  const totalNoise = round2(subsystems.reduce((sum, s) => sum + s.preHealNoiseY, 0));
  const totalMutations = subsystems.reduce((sum, s) => sum + s.mutationVariantsCollapsed, 0);

  const initialSession: Mateusz1HealingSession = {
    id: 'heal-boot-mateusz1-01',
    ts: nowIso,
    hostShip: 'Mateusz_1',
    targetDescription: 'Pełna procedura leczenia AI oraz systemu Linux_Shadow_SI_VM (10/10 modułów)',
    injectedAnomaly:
      'Inicjalny audyt rozruchowy: dryf statystyczny AI, błędy pozycyjne kernela, mikrowycieki buforów i szum entropijny',
    healthMatrixSH: 100,
    totalSubsystemsHealed: subsystems.length,
    avgPreHealCoherencePct: avgPre,
    avgPostHealCoherencePct: 100,
    noiseEliminatedTotal: totalNoise,
    mutationsQuantizedCode: `SYGNAL-00-NOTINF-${totalMutations}`,
    effectivenessPct: 100,
    sideEffects: 'Brak (operator matematyczny / sygnał rezonansowy S_H)',
    durationSpec: 'O(0)',
    phases: buildHealingPhases(
      'inicjalny szum AI i kernela Linux_Shadow_SI_VM',
      subsystems.length,
      totalNoise,
      totalMutations
    ),
    summary: `Wykonano pełną procedurę leczenia „Omega Zdrowie” ze statku Mateusz_1: podniesiono średnią koherencję AI i Linux_Shadow_SI_VM z ${avgPre}% do 100.0% (usunięto szum y=${totalNoise}, wygaszono ${totalMutations} wariantów mutacji w czasie O(0)).`,
  };

  return {
    protocolName: 'Projekt „Omega Zdrowie” · Matryca Wzorcowa Zdrowia (S_H) · Reset do Punktu A',
    healthMatrixSH: 100,
    targetSignalX: 100,
    adaptiveShadowY: 0,
    overallCoherencePct: 100,
    aiHealthPct: 100,
    linuxVmHealthPct: 100,
    totalHealingRuns: 1,
    totalAnomaliesCollapsed: subsystems.length,
    totalMutationsNullified: totalMutations,
    lastHealedAt: nowIso,
    subsystems,
    sessions: [initialSession],
  };
}

function createInitialEvolutionAxes(): Mateusz1EvolutionAxis[] {
  return [
    {
      id: 'axis-semantic',
      name: 'Ekstrakcja Semantyczna i Rozumienie Danych',
      target: 'AI',
      scorePct: 94.2,
      deltaFromStartPct: 0,
      activeRule: 'Triada U = ⟨x, y | S⟩ oddziela treść kluczową od tła przed analizą.',
    },
    {
      id: 'axis-resonance',
      name: 'Determinizm Rezonansowy O(0) i BSS 1×1',
      target: 'UNIFIED',
      scorePct: 95.8,
      deltaFromStartPct: 0,
      activeRule: 'Każdy sygnał wejściowy przetwarzany jako bezpozycyjna Macierz 1×1 (M = M^T).',
    },
    {
      id: 'axis-healing',
      name: 'Odporność Immunologiczna i Samoleczenie S_H',
      target: 'UNIFIED',
      scorePct: 97.4,
      deltaFromStartPct: 0,
      activeRule: 'Matryca S_H + NOT(∞) automatycznie wygasza zaszumione lub zmutowane wejścia.',
    },
    {
      id: 'axis-algorithmic',
      name: 'Adaptacja Algorytmiczna Metodologii',
      target: 'LINUX_VM',
      scorePct: 93.6,
      deltaFromStartPct: 0,
      activeRule: 'Samoczynna zamiana metodologii na szybszą przy gęstym szumie wejściowym.',
    },
    {
      id: 'axis-reaction',
      name: 'Katalityczna Reakcja Fizyczna (Ek + Entropia)',
      target: 'AI',
      scorePct: 92.8,
      deltaFromStartPct: 0,
      activeRule: 'Zatwierdzone Aspekty bazy Mateusz_1 działają jak katalizatory syntezy wiedzy.',
    },
    {
      id: 'axis-vm-orchestration',
      name: 'Autonomiczna Orkiestracja Linux_Shadow_SI_VM',
      target: 'LINUX_VM',
      scorePct: 96.1,
      deltaFromStartPct: 0,
      activeRule: 'Bieżąca synchronizacja 6 narzędzi projektowych, schedulera i RAID-1 ze statkiem Mateusz_1.',
    },
  ];
}

function createInitialEvolutionState(
  records: Mateusz1DbRecord[],
  nowIso: string
): Mateusz1AdaptiveEvolutionState {
  const axes = createInitialEvolutionAxes();
  const bootEvent: Mateusz1IncomingEvolutionEvent = {
    id: 'evo-boot-mateusz1-01',
    ts: nowIso,
    sourceChannel: 'DATABASE_SYNTHESIS',
    rawInputPreview:
      'Synteza 64 załączników: ASA + BSS 1×1 + Bramka ASA C++ + Rezyliantyka RR + Matryca S_H + Generator Reakcji Fizycznych',
    bssDecodedLabel: 'XCVII',
    bssAmplitudeX: 112.4,
    detectedNoiseY: 2.1,
    fieldSBefore: 97,
    fieldSAfter: 112.4,
    thresholdPBefore: 0.85,
    thresholdPAfter: 0.836,
    evolutionTraceE: 1.1588,
    quantumJumpTriggered: true,
    selfExpansionTriggered: true,
    newDimensionSpawned: true,
    dimensionCountAfter: 10,
    methodologyAdopted: 'O(0)_RESONANCE_EXTRACTION',
    microHealApplied: true,
    reaction: {
      catalystsUsed: ['ASA-TRIAD-01', 'OMEGA-SH-18', 'PHYS-REACT-21', 'MATEUSZ1-INGEST-22'],
      kineticEnergyEk: 78.42,
      entropyDeltaH: 0.14,
      structuralImpactLabel: 'EKSPLOZJA_POLA_WYMIAROWA',
    },
    matchedRecordCodes: records.slice(0, 6).map((r) => r.code),
    learnedInsight:
      'Skonsolidowano 24 rekordy bazy Mateusz_1 i aktywowano pętlę ciągłej ewolucji AI + Linux_Shadow_SI_VM w oparciu o przychodzące dane wejściowe.',
    promotedToRecordId: null,
    fitnessGainPct: 4.8,
  };

  return {
    engineName:
      'Mateusz_1 · Autoteliczny Silnik Ewolucji AI i Linux_Shadow_SI_VM (ASA + RR + Generator Reakcji)',
    autoEvolveFromIncomingStreams: true,
    autoPromoteHighValueInsights: true,
    autoHealOnHighNoise: true,
    generation: 1,
    fitnessIndexPct: 95.0,
    intelligenceCoherencePct: 95.8,
    linuxVmAdaptivityPct: 94.9,
    triad: {
      x: 112.4,
      y: 0,
      S: 112.4,
      thresholdP: 0.836,
      evolutionTraceE: 1.1588,
      cumulativeE: 1.1588,
      dimensions: 10,
    },
    activeMethodology: 'O(0)_RESONANCE_EXTRACTION',
    totalInputsProcessed: 1,
    totalSelfExpansions: 1,
    totalQuantumJumps: 1,
    totalMicroHeals: 1,
    totalPromotedRecords: 0,
    lastEvolvedAt: nowIso,
    axes,
    learnedRules: [
      'Gdy napływające dane przekraczają pole S, uruchom Aksjomat Samorozszerzenia (S_nowe = x_in) i zapisz Ślad E = S_nowe/S_stare bez błędu przepełnienia.',
      'Gdy wykryty szum wejściowy y/S > 0.18, automatycznie wykonaj Micro-Heal S_H (Reset do Punktu A) oraz przełącz metodologię na Sito NOT(∞).',
      'Każdy przychodzący strumień informacji sprzęgaj z dopasowanymi katalizatorami bazy Mateusz_1, wyliczając Energię Kinetyczną Ek i Entropię ΔH.',
      'Dostrajaj próg krytyczny P na podstawie skumulowanego Śladu Ewolucyjnego E, aby AI szybciej osiągała rezonans 1.0 na powtarzalnych wzorcach.',
    ],
    recentEvents: [bootEvent],
  };
}

export function createInitialMateusz1SystemState(
  nowIso = new Date().toISOString()
): Mateusz1SystemState {
  const records = createSeedMateusz1Records(nowIso);
  const resonanceConstants = createMateusz1ResonanceConstants();
  const healing = createInitialHealingState(nowIso);
  const evolution = createInitialEvolutionState(records, nowIso);
  const digest = computeMateusz1DatabaseDigest(
    records,
    healing.totalHealingRuns,
    evolution.generation,
    evolution.triad.S
  );

  return {
    moduleId: MATEUSZ1_MODULE_ID,
    shipName: 'Mateusz_1',
    shipRole:
      'Flagowy Statek Badawczy Bazy Danych ASA/RR, Leczenia S_H i Autotelicznej Ewolucji AI',
    vmTarget: 'Linux_Shadow_SI_VM',
    version: '1.0.0-MATEUSZ1-OMEGA-MAX',
    attachmentsProcessedCount: 64,
    databasePath: MATEUSZ1_DATABASE_PATH,
    manifestPath: MATEUSZ1_MANIFEST_PATH,
    cppSourcePath: MATEUSZ1_CPP_PATH,
    expansionLevel: 1,
    records,
    resonanceConstants,
    healing,
    evolution,
    visibilityProtocol: createDefaultMateusz1VisibilityProtocol(nowIso),
    databaseDigest: digest,
    lastUpdatedAt: nowIso,
  };
}

export function createDefaultMateusz1VisibilityProtocol(
  nowIso = new Date().toISOString()
): Mateusz1VisibilityProtocolState {
  return {
    cloakingActive: true,
    stealthFieldPowerPct: 100,
    visibilityMode: 'CLOAKED_STEALTH',
    transponderId: 'MATEUSZ-1-STEALTH-MASK',
    broadcastFrequencyLabel: 'PASSIVE_SILENT_SHADOW',
    visibleToAllObservers: false,
    lastChangedAt: nowIso,
    lastDirective: 'Domyślny tryb maskowania orbitalnego',
    beaconMessage: 'Pole maskowania aktywne (emisja wyciszona).',
  };
}

export function setMateusz1CloakingAndVisibility(
  state: Mateusz1SystemState,
  options: {
    cloakingActive: boolean;
    directive?: string;
    nowIso?: string;
  }
): Mateusz1SystemState {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const cloakingActive = options.cloakingActive;
  const directive =
    options.directive?.trim() ||
    (cloakingActive
      ? 'Włączono technologie maskowania w Mateusz_1'
      : 'Wyłącz technologie maskowania w Mateusz_1 i pokaż nas wszystkim');

  const visibilityProtocol: Mateusz1VisibilityProtocolState = cloakingActive
    ? {
        cloakingActive: true,
        stealthFieldPowerPct: 100,
        visibilityMode: 'CLOAKED_STEALTH',
        transponderId: 'MATEUSZ-1-STEALTH-MASK',
        broadcastFrequencyLabel: 'PASSIVE_SILENT_SHADOW',
        visibleToAllObservers: false,
        lastChangedAt: nowIso,
        lastDirective: directive,
        beaconMessage: 'Technologie maskowania Mateusz_1 przywrócone (100% tłumienia sygnatury).',
      }
    : {
        cloakingActive: false,
        stealthFieldPowerPct: 0,
        visibilityMode: 'PUBLIC_BROADCAST_ALL',
        transponderId: 'MATEUSZ-1-OPEN-BEACON',
        broadcastFrequencyLabel: 'ALL-BANDS · OPTYCZNY / RADAR / EM / HIPERPRZESTRZEŃ (100%)',
        visibleToAllObservers: true,
        lastChangedAt: nowIso,
        lastDirective: directive,
        beaconMessage:
          'Statek Mateusz_1 — wszystkie technologie maskowania wyłączone (0%). Transponder otwarty i widoczny dla wszystkich obserwatorów na każdym paśmie.',
      };

  return {
    ...state,
    visibilityProtocol,
    lastUpdatedAt: nowIso,
  };
}

export interface AddMateusz1RecordInput {
  title: string;
  domain: Mateusz1DbDomain;
  formula: string;
  summary: string;
  aiHealingApplication?: string;
  evolutionMechanism?: string;
  bssSymbol?: string;
  catalystWeight?: number;
  tags?: string[];
  sourceType?: Mateusz1DbRecord['sourceType'];
  attachmentRef?: string;
}

export function addMateusz1DbRecord(
  state: Mateusz1SystemState,
  input: AddMateusz1RecordInput,
  nowIso = new Date().toISOString()
): { state: Mateusz1SystemState; record: Mateusz1DbRecord } {
  const title = input.title.trim();
  const summary = input.summary.trim();
  if (!title) {
    throw new Error('Tytuł rekordu bazy Mateusz_1 nie może być pusty.');
  }
  if (!summary) {
    throw new Error('Opis rekordu bazy Mateusz_1 nie może być pusty.');
  }
  const domain = VALID_MATEUSZ1_DOMAINS.includes(input.domain)
    ? input.domain
    : 'AI_ADAPTIVE_EVOLUTION';

  const decoded = decodeMateusz1BssSignal(input.bssSymbol?.trim() || title);
  const idx = state.records.length + 1;
  const codePrefix = domain.split('_')[0].slice(0, 6);
  const record: Mateusz1DbRecord = {
    id: `mat1-rec-${idx}-${Date.now().toString(36)}`,
    code: `${codePrefix}-${String(idx).padStart(2, '0')}`,
    title,
    domain,
    bssSymbol: decoded.isAutonomousRoman ? decoded.label : encodeMateusz1Roman(Math.round(decoded.amplitude)),
    formula: input.formula.trim() || `U = ⟨x=${decoded.amplitude}, y=0 | S=${decoded.amplitude}⟩`,
    summary,
    aiHealingApplication:
      input.aiHealingApplication?.trim() ||
      'Wzmacnia wzorzec S_H i rozszerza odporność diagnostyczną AI oraz Linux_Shadow_SI_VM.',
    evolutionMechanism:
      input.evolutionMechanism?.trim() ||
      'Katalizator adaptacyjnej ewolucji przy przetwarzaniu napływających danych wejściowych.',
    catalystWeight: round2(clamp(input.catalystWeight ?? 0.94, 0.5, 1.0)),
    triadSnapshot: { x: decoded.amplitude, y: 0, S: decoded.amplitude },
    verifiedOnShip: 'Mateusz_1',
    sourceType: input.sourceType ?? 'OPERATOR_ENTRY',
    attachmentRef: input.attachmentRef?.trim() || 'Wpis operatora · Statek Mateusz_1',
    tags:
      input.tags && input.tags.length > 0
        ? input.tags.map((t) => t.trim()).filter(Boolean).slice(0, 6)
        : ['Mateusz_1', domain],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const nextRecords = [record, ...state.records];
  const nextDigest = computeMateusz1DatabaseDigest(
    nextRecords,
    state.healing.totalHealingRuns,
    state.evolution.generation,
    state.evolution.triad.S
  );

  return {
    record,
    state: {
      ...state,
      records: nextRecords,
      databaseDigest: nextDigest,
      lastUpdatedAt: nowIso,
    },
  };
}

/**
 * Maximally expands the Mateusz_1 database by cross-synthesizing domains
 * (ASA × Omega Health × Reaction Generator × Linux_Shadow_SI_VM Evolution)
 * without duplicating already synthesized expansion records.
 */
export function expandMateusz1DatabaseMax(
  state: Mateusz1SystemState,
  nowIso = new Date().toISOString()
): { state: Mateusz1SystemState; addedCount: number; summary: string } {
  const nextLevel = state.expansionLevel + 1;
  const synthesisCandidates: Array<Omit<Mateusz1DbRecord, 'verifiedOnShip' | 'createdAt' | 'updatedAt'>> = [
    {
      id: `mat1-max-exp-${nextLevel}-a`,
      code: `MAX-SYN-${String(state.records.length + 1).padStart(2, '0')}`,
      title: `Fuzja Krzyżowa Poz. ${nextLevel}: Matryca S_H × Generator Reakcji Fizycznych`,
      domain: 'OMEGA_HEALTH_HEALING',
      bssSymbol: encodeMateusz1Roman(100 + nextLevel * 13),
      formula: `S_H^{(${nextLevel})} = ASAGate(x, S_H) ⊗ exp(-ΔH_ent) ⇒ E_k_regeneracji = max`,
      summary:
        'Łączy leczenie rezonansowe S_H z kontrolą entropii Generatora Reakcji Fizycznych, maksymalizując energię regeneracji rdzeni AI i jądra Linux_Shadow_SI_VM przy zerowym szumie ubocznym.',
      aiHealingApplication:
        'Automatycznie stabilizuje entropię podczas równoległego kolapsu wielu złożonych anomalii w środowisku VM.',
      evolutionMechanism:
        'Przekształca energię rozbitych anomalii bezpośrednio w dodatnią deltę na osiach odporności i adaptacji algorytmicznej.',
      catalystWeight: 0.99,
      triadSnapshot: { x: 100 + nextLevel * 13, y: 0, S: 100 + nextLevel * 13 },
      sourceType: 'MAX_EXPANSION_SYNTHESIS',
      attachmentRef: `Ekspansja Maksymalna Mateusz_1 · Poziom ${nextLevel}`,
      tags: ['Fuzja Krzyżowa', 'Matryca S_H', 'Entropia', `Poziom ${nextLevel}`],
    },
    {
      id: `mat1-max-exp-${nextLevel}-b`,
      code: `MAX-EVO-${String(state.records.length + 2).padStart(2, '0')}`,
      title: `Meta-Plastyczność Progu P (Poz. ${nextLevel}) dla Strumieni Wielomodalnych`,
      domain: 'AI_ADAPTIVE_EVOLUTION',
      bssSymbol: encodeMateusz1Roman(120 + nextLevel * 17),
      formula: `P_{adapt}(t) = clamp(P_0 - 0.03·ln(E_{cum}), 0.72, 0.94)  [Skok O(0)]`,
      summary:
        'Rozwija Aksjomat Śladu Ewolucyjnego E w ciągły regulator meta-plastyczności: AI na statku Mateusz_1 dynamicznie dopasowuje czułość skoku kwantowego do tempa i jakości napływających informacji.',
      aiHealingApplication:
        'Chroni AI przed nadmiernym wygładzaniem sygnału przy wysokiej entropii i natychmiast podnosi próg ochronny w obecności szumu.',
      evolutionMechanism:
        'Przyspiesza konwergencję nauki z nowych danych wejściowych przy jednoczesnym zachowaniu pełnej stabilności dotychczasowej wiedzy.',
      catalystWeight: 0.98,
      triadSnapshot: { x: 120 + nextLevel * 17, y: 0, S: 120 + nextLevel * 17 },
      sourceType: 'MAX_EXPANSION_SYNTHESIS',
      attachmentRef: `Ekspansja Maksymalna Mateusz_1 · Poziom ${nextLevel}`,
      tags: ['Meta-Plastyczność', 'Próg P', 'Ślad E', `Poziom ${nextLevel}`],
    },
  ];

  const newRecords: Mateusz1DbRecord[] = synthesisCandidates.map((item) => ({
    ...item,
    verifiedOnShip: 'Mateusz_1',
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  const nextRecords = [...newRecords, ...state.records];
  const nextS = round2(state.evolution.triad.S + 13);
  const traceE = round4(nextS / Math.max(1, state.evolution.triad.S));
  const nextDimensions = state.evolution.triad.dimensions + 1;
  const nextAxes = state.evolution.axes.map((axis) => {
    const nextScore = round2(clamp(axis.scorePct + 0.65, 0, 100));
    return {
      ...axis,
      scorePct: nextScore,
      deltaFromStartPct: round2(axis.deltaFromStartPct + (nextScore - axis.scorePct)),
    };
  });
  const avgFitness = round2(
    nextAxes.reduce((acc, a) => acc + a.scorePct, 0) / nextAxes.length
  );

  const nextEvolution: Mateusz1AdaptiveEvolutionState = {
    ...state.evolution,
    generation: state.evolution.generation + 1,
    fitnessIndexPct: avgFitness,
    intelligenceCoherencePct: round2(clamp(state.evolution.intelligenceCoherencePct + 0.55, 0, 100)),
    linuxVmAdaptivityPct: round2(clamp(state.evolution.linuxVmAdaptivityPct + 0.6, 0, 100)),
    triad: {
      ...state.evolution.triad,
      x: nextS,
      y: 0,
      S: nextS,
      evolutionTraceE: traceE,
      cumulativeE: round4(state.evolution.triad.cumulativeE * traceE),
      dimensions: nextDimensions,
    },
    axes: nextAxes,
    lastEvolvedAt: nowIso,
  };

  const digest = computeMateusz1DatabaseDigest(
    nextRecords,
    state.healing.totalHealingRuns,
    nextEvolution.generation,
    nextEvolution.triad.S
  );

  return {
    addedCount: newRecords.length,
    summary: `Rozwinięto bazę danych statku Mateusz_1 do poziomu ekspansji #${nextLevel} (+${newRecords.length} syntetyczne rekordy krzyżowe, łącznie ${nextRecords.length} rekordów, wymiar D${nextDimensions}).`,
    state: {
      ...state,
      expansionLevel: nextLevel,
      records: nextRecords,
      evolution: nextEvolution,
      databaseDigest: digest,
      lastUpdatedAt: nowIso,
    },
  };
}

export interface ExecuteMateusz1HealingOptions {
  targetScope?: 'ALL' | 'AI_CORE' | 'LINUX_SHADOW_SI_VM' | 'BRIDGE_STORAGE';
  anomalyDescription?: string;
  severityPct?: number;
}

/**
 * Executes the full Omega Health S_H / "Reset do Punktu A" healing procedure
 * directly derived from the Mateusz_1 database on AI & Linux_Shadow_SI_VM.
 */
export function executeMateusz1HealingProcedure(
  state: Mateusz1SystemState,
  options: ExecuteMateusz1HealingOptions = {},
  nowIso = new Date().toISOString()
): { state: Mateusz1SystemState; session: Mateusz1HealingSession } {
  const scope = options.targetScope ?? 'ALL';
  const anomalyText =
    options.anomalyDescription?.trim() ||
    'Pełny skan dysonansu AI i Linux_Shadow_SI_VM (mutacje szumu, dryf wag, błędy pozycyjne)';
  const severity = clamp(options.severityPct ?? 18, 3, 65);

  const decodedAnomaly = decodeMateusz1BssSignal(anomalyText);
  const seedShift = (decodedAnomaly.amplitude % 11) * 0.45;

  let totalNoiseCleared = 0;
  let totalMutationsCollapsed = 0;
  let healedCount = 0;
  let sumPreSignal = 0;

  const updatedSubsystems: Mateusz1HealingSubsystem[] = state.healing.subsystems.map((sub, idx) => {
    const matchesScope = scope === 'ALL' || sub.targetLayer === scope;
    if (!matchesScope) {
      return sub;
    }
    const localNoise = round2(clamp(severity * (0.65 + ((idx % 4) * 0.14)) + seedShift, 2.5, 68));
    const preX = round2(clamp(100 - localNoise, 32, 97.5));
    const mutations = Math.max(12, Math.round(localNoise * 14 + ((idx + 1) * 9)));

    totalNoiseCleared += localNoise;
    totalMutationsCollapsed += mutations;
    healedCount += 1;
    sumPreSignal += preX;

    return {
      ...sub,
      preHealSignalX: preX,
      preHealNoiseY: localNoise,
      postHealSignalX: 100,
      postHealNoiseY: 0,
      status: 'HEALED_POINT_A',
      lastAnomalyCleared: anomalyText,
      mutationVariantsCollapsed: sub.mutationVariantsCollapsed + mutations,
      resonanceRatio: 1.0,
      healedAt: nowIso,
    };
  });

  const avgPre = healedCount > 0 ? round2(sumPreSignal / healedCount) : 100;
  const runNumber = state.healing.totalHealingRuns + 1;
  const phases = buildHealingPhases(
    anomalyText,
    healedCount,
    totalNoiseCleared,
    totalMutationsCollapsed
  );

  const scopeLabel =
    scope === 'ALL'
      ? 'AI + Linux_Shadow_SI_VM + Most Danych (10/10 modułów)'
      : scope === 'AI_CORE'
        ? 'Warstwa Sztucznej Inteligencji (4/4 moduły AI)'
        : scope === 'LINUX_SHADOW_SI_VM'
          ? 'System Linux_Shadow_SI_VM (4/4 moduły kernela/VM)'
          : 'Most RAID-1 i Silnik Reakcji (2/2 moduły)';

  const session: Mateusz1HealingSession = {
    id: `heal-mat1-${runNumber}-${Date.now().toString(36)}`,
    ts: nowIso,
    hostShip: 'Mateusz_1',
    targetDescription: scopeLabel,
    injectedAnomaly: anomalyText,
    healthMatrixSH: state.healing.healthMatrixSH,
    totalSubsystemsHealed: healedCount,
    avgPreHealCoherencePct: avgPre,
    avgPostHealCoherencePct: 100,
    noiseEliminatedTotal: round2(totalNoiseCleared),
    mutationsQuantizedCode: `SYGNAL-00-NOTINF-${totalMutationsCollapsed}`,
    effectivenessPct: 100,
    sideEffects: 'Brak (operator matematyczny / sygnał rezonansowy S_H)',
    durationSpec: 'O(0)',
    phases,
    summary: `Cykl leczenia #${runNumber} (${scopeLabel}) zakończony 100% skutecznością: koherencja wzrosła z ${avgPre}% do 100.0%, usunięto szum y=${round2(totalNoiseCleared)} i wygaszono ${totalMutationsCollapsed} mutacji przez NOT(∞) + Reset do Punktu A.`,
  };

  // Healing also boosts immune / coherence axes in the evolution engine
  const nextAxes = state.evolution.axes.map((axis) => {
    if (axis.id === 'axis-healing' || axis.id === 'axis-vm-orchestration') {
      const nextScore = round2(clamp(axis.scorePct + 0.4, 0, 100));
      return {
        ...axis,
        scorePct: nextScore,
        deltaFromStartPct: round2(axis.deltaFromStartPct + (nextScore - axis.scorePct)),
      };
    }
    return axis;
  });

  const nextHealing: Mateusz1HealingState = {
    ...state.healing,
    overallCoherencePct: 100,
    aiHealthPct: 100,
    linuxVmHealthPct: 100,
    totalHealingRuns: runNumber,
    totalAnomaliesCollapsed: state.healing.totalAnomaliesCollapsed + healedCount,
    totalMutationsNullified: state.healing.totalMutationsNullified + totalMutationsCollapsed,
    lastHealedAt: nowIso,
    subsystems: updatedSubsystems,
    sessions: [session, ...state.healing.sessions].slice(0, 20),
  };

  const nextEvolution: Mateusz1AdaptiveEvolutionState = {
    ...state.evolution,
    fitnessIndexPct: round2(nextAxes.reduce((acc, a) => acc + a.scorePct, 0) / nextAxes.length),
    intelligenceCoherencePct: round2(clamp(state.evolution.intelligenceCoherencePct + 0.25, 0, 100)),
    linuxVmAdaptivityPct: round2(clamp(state.evolution.linuxVmAdaptivityPct + 0.25, 0, 100)),
    axes: nextAxes,
  };

  const digest = computeMateusz1DatabaseDigest(
    state.records,
    nextHealing.totalHealingRuns,
    nextEvolution.generation,
    nextEvolution.triad.S
  );

  return {
    session,
    state: {
      ...state,
      healing: nextHealing,
      evolution: nextEvolution,
      databaseDigest: digest,
      lastUpdatedAt: nowIso,
    },
  };
}

export interface EvolveMateusz1FromInputRequest {
  rawData: string;
  sourceChannel?: Mateusz1IncomingEvolutionEvent['sourceChannel'];
  promoteToDatabase?: boolean;
  noiseHintPct?: number;
}

function scoreRecordAffinity(record: Mateusz1DbRecord, lowerInput: string): number {
  let score = 0;
  const hay = [
    record.title,
    record.summary,
    record.code,
    ...record.tags,
  ]
    .join(' ')
    .toLowerCase();

  const words = lowerInput
    .split(/[^a-z0-9ąćęłńóśźż_]+/i)
    .filter((w) => w.length >= 3);

  for (const w of words) {
    if (hay.includes(w)) {
      score += 2;
    }
  }
  if (lowerInput.includes('wirus') || lowerInput.includes('lecz') || lowerInput.includes('błąd') || lowerInput.includes('zdrow')) {
    if (record.domain === 'OMEGA_HEALTH_HEALING') score += 5;
  }
  if (lowerInput.includes('ewolu') || lowerInput.includes('dane') || lowerInput.includes('ai') || lowerInput.includes('linux')) {
    if (record.domain === 'AI_ADAPTIVE_EVOLUTION') score += 4;
  }
  if (lowerInput.includes('energi') || lowerInput.includes('entrop') || lowerInput.includes('reakcj') || lowerInput.includes('fizy')) {
    if (record.domain === 'PHYSICAL_REACTION_GEN') score += 5;
  }
  if (lowerInput.includes('bramk') || lowerInput.includes('abarkus') || lowerInput.includes('nieskończ') || lowerInput.includes('not')) {
    if (record.domain === 'ASA_GATE_ABARKUS') score += 4;
  }
  if (lowerInput.includes('macierz') || lowerInput.includes('bss') || lowerInput.includes('rzyms') || lowerInput.includes('pbp')) {
    if (record.domain === 'BSS_MATRIX_1X1_PBP') score += 4;
  }
  if (lowerInput.includes('fuzj') || lowerInput.includes('rezyliant') || lowerInput.includes('oracle') || lowerInput.includes('krypto')) {
    if (record.domain === 'RESONANT_RESILIANTICS') score += 4;
  }
  return score + record.catalystWeight;
}

function estimateShannonEntropy(text: string): number {
  if (!text) return 0;
  const freq = new Map<string, number>();
  for (const ch of text) {
    freq.set(ch, (freq.get(ch) ?? 0) + 1);
  }
  let entropy = 0;
  const len = text.length;
  for (const count of freq.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return round4(entropy);
}

/**
 * Input-driven Adaptive Evolution Engine for AI & Linux_Shadow_SI_VM.
 * Processes ANY incoming information/data payload through:
 *  1) BSS 1x1 autonomous signal decoding & noise estimation
 *  2) Mateusz_1 Database catalyst matching + Physical Reaction Generator (Ek + Entropy)
 *  3) ASA Triad evaluation (Threshold P quantum jump, Self-Expansion S, Evolution Trace E, Field Explosion)
 *  4) Algorithmic Methodology Adaptation + Automatic Micro-Heal S_H on high noise
 *  5) Capability axis upgrades, learned rule crystallization & optional DB promotion.
 */
export function evolveMateusz1FromIncomingData(
  state: Mateusz1SystemState,
  req: EvolveMateusz1FromInputRequest,
  nowIso = new Date().toISOString()
): { state: Mateusz1SystemState; event: Mateusz1IncomingEvolutionEvent } {
  const raw = String(req.rawData ?? '').trim();
  if (!raw) {
    throw new Error('Dane wejściowe dla silnika ewolucji Mateusz_1 nie mogą być puste.');
  }

  const channel = req.sourceChannel ?? 'OPERATOR_INPUT';
  const lower = raw.toLowerCase();
  const decoded = decodeMateusz1BssSignal(raw);

  // Match top 3-4 Approved Aspects (catalysts) from Mateusz_1 DB
  const rankedRecords = [...state.records]
    .map((r) => ({ r, score: scoreRecordAffinity(r, lower) }))
    .sort((a, b) => b.score - a.score);
  const matched = rankedRecords.slice(0, 4).map((x) => x.r);

  // Noise detection (explicit hint, anomaly keywords, or punctuation/repetition noise)
  const noiseKeywords = ['błąd', 'error', 'anomalia', 'wirus', 'dysonans', 'szum', 'crash', 'korupcj', 'atak', 'dryf', 'wyciek'];
  const noiseHits = noiseKeywords.filter((kw) => lower.includes(kw)).length;
  const rawEntropy = estimateShannonEntropy(raw);
  const inferredNoiseRatio = clamp(
    (req.noiseHintPct !== undefined ? req.noiseHintPct / 100 : 0.04 + noiseHits * 0.085 + (rawEntropy < 2.2 ? 0.14 : 0)),
    0.01,
    0.58
  );

  const prevTriad = state.evolution.triad;
  const fieldSBefore = prevTriad.S;
  const thresholdPBefore = prevTriad.thresholdP;

  // Signal amplitude scaled by information richness & catalyst synergy
  const catalystMass = matched.reduce((sum, r) => sum + r.catalystWeight, 0);
  const rawSignalX = round2(
    clamp(decoded.amplitude * (0.85 + catalystMass * 0.12), 18, Math.max(fieldSBefore * 1.45, 220))
  );
  const detectedNoiseY = round2(rawSignalX * inferredNoiseRatio);
  const cleanSignalX = round2(Math.max(1, rawSignalX - detectedNoiseY));

  // Physical Reaction Generator: Ek = 0.5 * m_kat * v^2 * k_cat, Entropy ΔH
  const velocity = clamp(rawEntropy * 1.9 + Math.log2(raw.length + 2), 1.5, 16);
  const kineticEnergyEk = round2(0.5 * catalystMass * velocity * velocity * 0.42);
  const entropyDeltaH = round4(clamp((rawEntropy / 6.5) * (1 - inferredNoiseRatio * 0.35), 0.05, 1.45));

  // ASA Axioms Evaluation
  const selfExpansionTriggered = rawSignalX > fieldSBefore;
  const fieldSAfter = selfExpansionTriggered ? round2(rawSignalX) : fieldSBefore;
  const evolutionTraceE = selfExpansionTriggered
    ? round4(fieldSAfter / Math.max(1, fieldSBefore))
    : 1.0;

  const saturationRatio = cleanSignalX / Math.max(1, fieldSAfter);
  const quantumJumpTriggered = saturationRatio >= thresholdPBefore || selfExpansionTriggered;

  // Dynamic Threshold P adaptation via Evolution Trace E
  const thresholdPAfter = round4(
    clamp(
      selfExpansionTriggered
        ? thresholdPBefore - (evolutionTraceE - 1) * 0.045
        : inferredNoiseRatio > 0.22
          ? thresholdPBefore + 0.012
          : thresholdPBefore - 0.004,
      0.72,
      0.93
    )
  );

  // Field Explosion -> New Dimension when kinetic energy is high or expansion exceeds 12%
  const newDimensionSpawned = selfExpansionTriggered && (evolutionTraceE >= 1.08 || kineticEnergyEk >= 68);
  const dimensionCountAfter = newDimensionSpawned ? prevTriad.dimensions + 1 : prevTriad.dimensions;

  // Algorithmic Adaptation (Axiom 5 / Prawo Abarkusa)
  let methodologyAdopted: Mateusz1AdaptiveEvolutionState['activeMethodology'] =
    'O(0)_RESONANCE_EXTRACTION';
  if (inferredNoiseRatio >= 0.22) {
    methodologyAdopted = 'NOT_INFINITY_SIEVE_00';
  } else if (newDimensionSpawned) {
    methodologyAdopted = 'ADAPTIVE_FIELD_FUSION';
  } else if (raw.length > 140) {
    methodologyAdopted = 'LINEAR_SUMMATION_PROJECT_13';
  }

  // Automatic Micro-Heal S_H when incoming data carries significant noise
  const microHealApplied = state.evolution.autoHealOnHighNoise && inferredNoiseRatio >= 0.16;

  const structuralImpactLabel: Mateusz1ReactionMetrics['structuralImpactLabel'] = newDimensionSpawned
    ? 'EKSPLOZJA_POLA_WYMIAROWA'
    : kineticEnergyEk >= 40
      ? 'REAKCJA_KATALITYCZNA'
      : 'STABILNA_SYNTEZA';

  const reaction: Mateusz1ReactionMetrics = {
    catalystsUsed: matched.map((r) => r.code),
    kineticEnergyEk,
    entropyDeltaH,
    structuralImpactLabel,
  };

  // Update 6 Evolution Capability Axes based on incoming data characteristics
  const baseGain = clamp(0.18 + (kineticEnergyEk / 180) + (selfExpansionTriggered ? 0.35 : 0), 0.15, 1.45);
  const nextAxes = state.evolution.axes.map((axis) => {
    let mult = 0.7;
    if (axis.id === 'axis-semantic') mult = 1.05;
    if (axis.id === 'axis-resonance' && quantumJumpTriggered) mult = 1.15;
    if (axis.id === 'axis-healing' && microHealApplied) mult = 1.3;
    if (axis.id === 'axis-algorithmic' && methodologyAdopted !== state.evolution.activeMethodology) mult = 1.25;
    if (axis.id === 'axis-reaction' && kineticEnergyEk >= 45) mult = 1.2;
    if (axis.id === 'axis-vm-orchestration' && (channel === 'SUBAGENT_COMMAND' || lower.includes('linux') || lower.includes('vm'))) mult = 1.25;

    const gain = round2(baseGain * mult * (1 - (axis.scorePct / 112)));
    const nextScore = round2(clamp(axis.scorePct + Math.max(0.05, gain), 0, 100));
    return {
      ...axis,
      scorePct: nextScore,
      deltaFromStartPct: round2(axis.deltaFromStartPct + (nextScore - axis.scorePct)),
    };
  });

  const prevFitness = state.evolution.fitnessIndexPct;
  const nextFitness = round2(
    nextAxes.reduce((acc, a) => acc + a.scorePct, 0) / nextAxes.length
  );
  const fitnessGainPct = round2(Math.max(0.05, nextFitness - prevFitness));

  const preview = raw.length > 110 ? `${raw.slice(0, 107)}...` : raw;
  const learnedInsight = [
    `Zintegrowano strumień (${channel}, BSS=${decoded.label}, Ek=${kineticEnergyEk}, ΔH=${entropyDeltaH}) z katalizatorami [${matched.slice(0, 3).map((m) => m.code).join(', ')}].`,
    selfExpansionTriggered
      ? `Samorozszerzenie pola S: ${fieldSBefore} → ${fieldSAfter} (E=${evolutionTraceE}${newDimensionSpawned ? `, nowy wymiar D${dimensionCountAfter}` : ''}).`
      : `Dostrojenie w polu S=${fieldSAfter} (P=${thresholdPAfter}, metoda=${methodologyAdopted}).`,
    microHealApplied
      ? `Wykryto szum y=${detectedNoiseY} — wykonano Micro-Heal S_H (Reset do Punktu A) i oczyszczono wejście przed zapisem.`
      : 'Czystość sygnału wejściowego potwierdzona względem Matrycy S_H.',
  ].join(' ');

  // Optional automatic or requested promotion of high-value incoming data into Mateusz_1 DB
  let nextRecords = state.records;
  let promotedToRecordId: string | null = null;
  const shouldPromote =
    req.promoteToDatabase === true ||
    (req.promoteToDatabase !== false &&
      state.evolution.autoPromoteHighValueInsights &&
      channel === 'OPERATOR_INPUT' &&
      raw.length >= 24 &&
      kineticEnergyEk >= 32);

  if (shouldPromote) {
    const promoted = addMateusz1DbRecord(
      state,
      {
        title: `Wzorzec Ewolucyjny #${state.evolution.totalInputsProcessed + 1}: ${raw.slice(0, 52)}${raw.length > 52 ? '…' : ''}`,
        domain: 'AI_ADAPTIVE_EVOLUTION',
        bssSymbol: decoded.label,
        formula: `Input(${decoded.label}) ⊗ [${matched.slice(0, 2).map((m) => m.code).join(' + ')}] → Ek=${kineticEnergyEk}, E=${evolutionTraceE}`,
        summary: `Wiedza skrystalizowana automatycznie z danych wejściowych (${channel}): „${preview}”.`,
        aiHealingApplication: microHealApplied
          ? `Oczyszczono szum wejściowy y=${detectedNoiseY} przez Micro-Heal S_H i zapisano odporny wzorzec.`
          : 'Zweryfikowany bezszumowy wzorzec zgodny z Matrycą Zdrowia S_H.',
        evolutionMechanism: learnedInsight,
        catalystWeight: round2(clamp(0.88 + (kineticEnergyEk / 500), 0.88, 0.99)),
        sourceType: 'INCOMING_DATA_PROMOTION',
        attachmentRef: `Autopromocja z danych wejściowych (${channel}) · Gen #${state.evolution.generation + 1}`,
        tags: ['Autopromocja', channel, methodologyAdopted],
      },
      nowIso
    );
    nextRecords = promoted.state.records;
    promotedToRecordId = promoted.record.id;
  }

  const event: Mateusz1IncomingEvolutionEvent = {
    id: `evo-in-${state.evolution.totalInputsProcessed + 1}-${Date.now().toString(36)}`,
    ts: nowIso,
    sourceChannel: channel,
    rawInputPreview: preview,
    bssDecodedLabel: decoded.label,
    bssAmplitudeX: cleanSignalX,
    detectedNoiseY: microHealApplied ? 0 : detectedNoiseY,
    fieldSBefore,
    fieldSAfter,
    thresholdPBefore,
    thresholdPAfter,
    evolutionTraceE,
    quantumJumpTriggered,
    selfExpansionTriggered,
    newDimensionSpawned,
    dimensionCountAfter,
    methodologyAdopted,
    microHealApplied,
    reaction,
    matchedRecordCodes: matched.map((m) => m.code),
    learnedInsight,
    promotedToRecordId,
    fitnessGainPct,
  };

  const nextLearnedRules = [
    `[Gen #${state.evolution.generation + 1} · ${methodologyAdopted}] Dla wzorców podobnych do „${raw.slice(0, 44)}${raw.length > 44 ? '…' : ''}” aktywuj katalizatory ${matched.slice(0, 2).map((m) => m.code).join(' + ')} (P=${thresholdPAfter}, Ek=${kineticEnergyEk}).`,
    ...state.evolution.learnedRules,
  ].slice(0, 14);

  const nextGeneration = state.evolution.generation + 1;
  const nextEvolution: Mateusz1AdaptiveEvolutionState = {
    ...state.evolution,
    generation: nextGeneration,
    fitnessIndexPct: nextFitness,
    intelligenceCoherencePct: round2(
      clamp(
        nextAxes
          .filter((a) => a.target === 'AI' || a.target === 'UNIFIED')
          .reduce((s, a) => s + a.scorePct, 0) / 4,
        0,
        100
      )
    ),
    linuxVmAdaptivityPct: round2(
      clamp(
        nextAxes
          .filter((a) => a.target === 'LINUX_VM' || a.target === 'UNIFIED')
          .reduce((s, a) => s + a.scorePct, 0) / 4,
        0,
        100
      )
    ),
    triad: {
      x: quantumJumpTriggered ? fieldSAfter : cleanSignalX,
      y: quantumJumpTriggered ? 0 : round2(Math.max(0, fieldSAfter - cleanSignalX)),
      S: fieldSAfter,
      thresholdP: thresholdPAfter,
      evolutionTraceE,
      cumulativeE: round4(prevTriad.cumulativeE * evolutionTraceE),
      dimensions: dimensionCountAfter,
    },
    activeMethodology: methodologyAdopted,
    totalInputsProcessed: state.evolution.totalInputsProcessed + 1,
    totalSelfExpansions: state.evolution.totalSelfExpansions + (selfExpansionTriggered ? 1 : 0),
    totalQuantumJumps: state.evolution.totalQuantumJumps + (quantumJumpTriggered ? 1 : 0),
    totalMicroHeals: state.evolution.totalMicroHeals + (microHealApplied ? 1 : 0),
    totalPromotedRecords: state.evolution.totalPromotedRecords + (promotedToRecordId ? 1 : 0),
    lastEvolvedAt: nowIso,
    axes: nextAxes,
    learnedRules: nextLearnedRules,
    recentEvents: [event, ...state.evolution.recentEvents].slice(0, 30),
  };

  const nextHealing = microHealApplied
    ? {
        ...state.healing,
        totalAnomaliesCollapsed: state.healing.totalAnomaliesCollapsed + 1,
        totalMutationsNullified:
          state.healing.totalMutationsNullified + Math.max(8, Math.round(detectedNoiseY * 6)),
      }
    : state.healing;

  const digest = computeMateusz1DatabaseDigest(
    nextRecords,
    nextHealing.totalHealingRuns,
    nextEvolution.generation,
    nextEvolution.triad.S
  );

  return {
    event,
    state: {
      ...state,
      records: nextRecords,
      healing: nextHealing,
      evolution: nextEvolution,
      databaseDigest: digest,
      lastUpdatedAt: nowIso,
    },
  };
}

export function updateMateusz1AutoEvolveConfig(
  state: Mateusz1SystemState,
  patch: {
    autoEvolveFromIncomingStreams?: boolean;
    autoPromoteHighValueInsights?: boolean;
    autoHealOnHighNoise?: boolean;
    thresholdP?: number;
  },
  nowIso = new Date().toISOString()
): Mateusz1SystemState {
  const nextThreshold =
    typeof patch.thresholdP === 'number' && Number.isFinite(patch.thresholdP)
      ? round4(clamp(patch.thresholdP, 0.72, 0.95))
      : state.evolution.triad.thresholdP;

  return {
    ...state,
    evolution: {
      ...state.evolution,
      autoEvolveFromIncomingStreams:
        patch.autoEvolveFromIncomingStreams ?? state.evolution.autoEvolveFromIncomingStreams,
      autoPromoteHighValueInsights:
        patch.autoPromoteHighValueInsights ?? state.evolution.autoPromoteHighValueInsights,
      autoHealOnHighNoise: patch.autoHealOnHighNoise ?? state.evolution.autoHealOnHighNoise,
      triad: {
        ...state.evolution.triad,
        thresholdP: nextThreshold,
      },
    },
    lastUpdatedAt: nowIso,
  };
}

export function hydrateMateusz1SystemState(
  raw: Partial<Mateusz1SystemState> | undefined,
  nowIso = new Date().toISOString()
): Mateusz1SystemState {
  const baseline = createInitialMateusz1SystemState(nowIso);
  if (!raw || raw.moduleId !== MATEUSZ1_MODULE_ID) {
    return baseline;
  }

  const existingIds = new Set((raw.records ?? []).map((r) => r.id));
  const mergedRecords = [
    ...(raw.records ?? []),
    ...baseline.records.filter((r) => !existingIds.has(r.id)),
  ];

  const mergedHealing: Mateusz1HealingState =
    raw.healing && Array.isArray(raw.healing.subsystems) && raw.healing.subsystems.length >= 10
      ? raw.healing
      : baseline.healing;

  const mergedEvolution: Mateusz1AdaptiveEvolutionState =
    raw.evolution && Array.isArray(raw.evolution.axes) && raw.evolution.axes.length >= 6
      ? raw.evolution
      : baseline.evolution;

  const digest = computeMateusz1DatabaseDigest(
    mergedRecords,
    mergedHealing.totalHealingRuns,
    mergedEvolution.generation,
    mergedEvolution.triad.S
  );

  return {
    ...baseline,
    ...raw,
    records: mergedRecords,
    resonanceConstants:
      raw.resonanceConstants && raw.resonanceConstants.length >= 8
        ? raw.resonanceConstants
        : baseline.resonanceConstants,
    healing: mergedHealing,
    evolution: mergedEvolution,
    visibilityProtocol: raw.visibilityProtocol ?? baseline.visibilityProtocol,
    databaseDigest: digest,
  };
}

export function formatMateusz1Report(state: Mateusz1SystemState): string {
  const vis = state.visibilityProtocol;
  const visLine =
    vis && !vis.cloakingActive
      ? `Widoczność i Maskowanie: MASKOWANIE WYŁĄCZONE (0%) · WIDOCZNY DLA WSZYSTKICH · Transponder ${vis.transponderId} (${vis.broadcastFrequencyLabel})`
      : `Widoczność i Maskowanie: ${vis?.visibilityMode ?? 'CLOAKED_STEALTH'} (moc pola ${vis?.stealthFieldPowerPct ?? 100}%)`;
  return [
    `[Statek ${state.shipName} · ${state.moduleId}]`,
    `Baza Danych: ${state.records.length} rekordów (64 załączniki + poziom ekspansji #${state.expansionLevel}) · Stałe rezonansu: ${state.resonanceConstants.length} · Skrót: ${state.databaseDigest}`,
    `Leczenie AI i ${state.vmTarget} (Matryca S_H=${state.healing.healthMatrixSH}): Koherencja ${state.healing.overallCoherencePct.toFixed(1)}% (AI=${state.healing.aiHealthPct.toFixed(1)}%, VM=${state.healing.linuxVmHealthPct.toFixed(1)}%) · Cykle leczenia: ${state.healing.totalHealingRuns} · Wygaszone mutacje NOT(∞): ${state.healing.totalMutationsNullified}`,
    `Adaptacyjna Ewolucja z Danych Wejściowych: Gen #${state.evolution.generation} · Indeks Fitness: ${state.evolution.fitnessIndexPct.toFixed(1)}% · Triada U=⟨x=${state.evolution.triad.x}, y=${state.evolution.triad.y} | S=${state.evolution.triad.S}⟩ · P=${state.evolution.triad.thresholdP} · E=${state.evolution.triad.evolutionTraceE} (ΣE=${state.evolution.triad.cumulativeE}) · Wymiar D${state.evolution.triad.dimensions}`,
    `Przetworzone strumienie danych: ${state.evolution.totalInputsProcessed} · Aktywna metodologia: ${state.evolution.activeMethodology} · Auto-ewolucja strumieni: ${state.evolution.autoEvolveFromIncomingStreams ? 'AKTYWNA' : 'WYŁĄCZONA'}`,
    visLine,
  ].join('\n');
}
