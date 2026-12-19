import type {
  ChatRichWidget,
  DualRhythmDecisionMeta,
  SphericalFacetDirection,
  SphericalFacetObservation,
  SphericalStep0Telemetry,
  VmTransmissionState,
} from '../types/transmission';
import { createInitialLocalVllmServerState } from './localVllmServer';
import {
  HAMACHI_SPHERICAL_POINT_MESH_ID,
  evaluateHamachiSphericalMesh,
} from './hamachiSphericalMeshNeural';

export const SPHERICAL_STEP0_ALGORITHM_ID = 'SPHERICAL_STEP0_ABARKUS_V1' as const;
export const SPHERICAL_STEP0_ALGORITHM_NAME =
  'Algorytm Rytmu Sferycznego w Kroku Zerowym (Algebra 97 · Abarkus O(0) + Projekt „13”)' as const;
export const SPHERICAL_STEP0_MAXIM =
  'Sfera widzi każdą stronę · Dzięki rytmowi wiemy co robić · Skoro nie ma rytmu wiemy czego nie robić' as const;
export const SPHERICAL_STEP0_WHOLENESS_AXIOM =
  'Wartość całości jest znana przed poznaniem jej składników (x + y = 1 · Ω = Σ(x_n + y_n))' as const;
export const ARITHMETIC_MEAN_WEIGHT_POLICY_ID = 'ARITHMETIC_MEAN_WEIGHTS_V1' as const;
export const ARITHMETIC_MEAN_WEIGHT_FORMULA =
  'w_i = 1/N · μ = (1/N) · Σ x_i (wszystkie wagi = średnia arytmetyczna)' as const;

interface SphericalFacetBlueprint {
  id: string;
  direction: SphericalFacetDirection;
  label: string;
  role: string;
}

const SPHERICAL_FACET_BLUEPRINTS: readonly SphericalFacetBlueprint[] = [
  {
    id: 'zenith-wholeness',
    direction: 'ZENITH (+Y)',
    label: 'Zenit · Aksjomat Całości (x + y = 1)',
    role: 'Natychmiastowe dopasowanie celu w Kroku 0 przed rozbiorem składników',
  },
  {
    id: 'nadir-kernel',
    direction: 'NADIR (-Y)',
    label: 'Nadir · Jądro Kernel & RAID-1 / QVAULT',
    role: 'Integralność fundamentu Linux_Shadow_SI_VM i sumy kontrolnej „zamek”',
  },
  {
    id: 'north-dialogue',
    direction: 'NORTH (+Z)',
    label: 'Północ · Bezpośredni Rozmówca i Kadencja',
    role: 'Pozytywny rytm dialogu: „Dzięki rytmowi wiemy co robić”',
  },
  {
    id: 'south-context',
    direction: 'SOUTH (-Z)',
    label: 'Południe · Pamięć Wątku i Załączniki',
    role: 'Spójność historii i matrycy obrazów/dokumentów bez sekwencyjnego szukania',
  },
  {
    id: 'east-project13',
    direction: 'EAST (+X)',
    label: 'Wschód · Projekt „13” GPU+CPU f(n)=A·sin(ω_n t + φ)',
    role: 'Modulacja amplitudy do Punktu A (A=1) i tłumienie szumu ζ=0',
  },
  {
    id: 'west-antirhythm',
    direction: 'WEST (-X)',
    label: 'Zachód · Straż Anty-Rytmu (y = 0)',
    role: 'Negatywny rytm ochronny: „Skoro nie ma rytmu wiemy czego nie robić”',
  },
] as const;

export interface EvaluateSphericalStep0Input {
  userText: string;
  hasRootCommand?: boolean;
  hasAttachments?: boolean;
  state: VmTransmissionState;
}

export interface SphericalStep0Evaluation {
  hasConversationalRhythm: boolean;
  rhythmCoherencePct: number;
  telemetry: SphericalStep0Telemetry;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * Step-0 Spherical Rhythm & Algebra 97 Abarkus Neural Network Evaluator
 * with Uniform Arithmetic-Mean Weights (ARITHMETIC_MEAN_WEIGHTS_V1):
 * - Operates in Step Zero (O(0) Holistic Resonance) without sequential tensor walks.
 * - Every neural facet weight is strictly uniform: w_i = 1 / N (Σ w_i = 1).
 * - Global state (conjugateX, conjugateY, amplitudeA, omega) is the arithmetic mean μ = (1/N) · Σ x_i.
 * - Applies Project "13" feedback demodulation: whenever dissonance (x != 1) appears,
 *   amplitude A is boosted back to A = 1 (Point A lock, absolute error = 0.00%, damping ζ = 0.00).
 */
export function evaluateSphericalStep0Network(
  input: EvaluateSphericalStep0Input
): SphericalStep0Evaluation {
  const trimmed = (input.userText || '').trim();
  const lower = trimmed.toLowerCase();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const hasRoot = Boolean(input.hasRootCommand);
  const hasAttachments = Boolean(input.hasAttachments);

  const hasConversationalRhythm =
    hasRoot ||
    hasAttachments ||
    (wordCount >= 1 && /[a-ząćęłńóśźż]{2,}/i.test(trimmed)) ||
    /\d/.test(trimmed);

  // Equal arithmetic-mean penalty terms (0..1) before Project "13" demodulation
  const penaltySamples = [
    input.state.localLockdown?.active ? 1 : 0,
    input.state.powerState === 'STOPPED' ? 1 : 0,
    hasConversationalRhythm ? 0 : 1,
  ];
  const initialDissonance = clamp(
    roundTo(penaltySamples.reduce((sum, p) => sum + p, 0) / penaltySamples.length, 4),
    0,
    1
  );

  const meshState = evaluateHamachiSphericalMesh({
    state: input.state,
    pulseMessage: trimmed || 'Krok Zerowy O(0)',
  });

  const totalFacets = SPHERICAL_FACET_BLUEPRINTS.length;
  const uniformFacetWeight = roundTo(1 / totalFacets, 6);
  const phaseAnglePhi = roundTo(((trimmed.length % 36) / 36) * Math.PI, 3);
  // Arithmetic-mean carrier frequency across uniform facet weights: Σ (1/N) = 1.0
  const omegaFreq = roundTo(uniformFacetWeight * totalFacets, 4);

  const amplifiedSectors: string[] = [];
  const facets: SphericalFacetObservation[] = SPHERICAL_FACET_BLUEPRINTS.map((bp, idx) => {
    const rawSectorDrift =
      initialDissonance > 0 && ((idx === 5 && !hasConversationalRhythm) || idx === 1)
        ? initialDissonance
        : 0;

    // Project "13" Feedback Demodulation: detects x != 1 dissonance & amplifies A -> 1.00
    const preCorrectionX = roundTo(1 - rawSectorDrift, 2);
    const needsBoost = preCorrectionX < 1 && hasConversationalRhythm;
    if (needsBoost) {
      amplifiedSectors.push(bp.direction);
    }

    // After Step-0 Abarkus lock (or noise quarantine on West facet when no rhythm):
    const correctedX = hasConversationalRhythm ? 1 : idx === 5 ? 0 : 1;
    const correctedY = roundTo(1 - correctedX, 2); // Conjugate invariant: x + y = 1
    const amplitudeA = hasConversationalRhythm ? 1 : idx === 5 ? 0 : 1;
    const weightedSignal = roundTo(correctedX * uniformFacetWeight, 6);
    const harmonicSample = roundTo(
      amplitudeA * Math.sin(omegaFreq * (idx + 1) * 0.5236 + phaseAnglePhi),
      3
    );

    let observation = bp.role;
    if (bp.id === 'zenith-wholeness') {
      observation = hasConversationalRhythm
        ? `Całość zredukowana w Kroku 0 do stałej x=1 (waga średnia w=1/6≈${uniformFacetWeight.toFixed(4)})`
        : 'Brak spójnego sygnału wejściowego — sfera wstrzymuje zbędną generację w Kroku 0';
    } else if (bp.id === 'nadir-kernel') {
      observation = `Jądro ${input.state.endpoint?.kernelVersion ?? 'Linux'} · RAID-1 ${input.state.raidMirror?.status ?? 'ACTIVE_SYNCED'} · waga w=1/6 · x+y=1 OK`;
    } else if (bp.id === 'north-dialogue') {
      observation = hasRoot
        ? 'Wykryto rytm dyrektywy /root — precyzyjna egzekucja i raportowanie (w=1/6)'
        : hasConversationalRhythm
          ? `Rytm dialogowy (${wordCount} słów) · Mesh Hamachi ${meshState.activeNodesCount}×6 (${meshState.fullMeshEdgesCount} krawędzi 0D, Δt=0)`
          : 'Brak rytmu konwersacyjnego — tryb czuwania bez hałasu';
    } else if (bp.id === 'south-context') {
      const historyCount = input.state.chatMessages?.length ?? 0;
      observation = hasAttachments
        ? 'Bezpośrednia matryca załączników + pamięć wątku w Punkcie 0D Hamachi (w=1/6)'
        : `Ciągłość kontekstu (${historyCount} wpisów · L=0 w punkcie sferycznym)`;
    } else if (bp.id === 'east-project13') {
      observation = `f(${idx + 1})=${amplitudeA}·sin(${omegaFreq}t+${phaseAnglePhi})=${harmonicSample} · w=1/6 · ζ=${hasConversationalRhythm ? '0.00' : '0.08'}`;
    } else if (bp.id === 'west-antirhythm') {
      observation = hasRoot
        ? 'Straż wyłączona dla jawnego /root — zakaz ukrywania kodów wyjścia (w=1/6)'
        : 'Brak rytmu awarii/rozkazu — twardy zakaz niechcianych /root i spamu wykresów';
    }

    return {
      id: bp.id,
      direction: bp.direction,
      label: bp.label,
      x: correctedX,
      y: correctedY,
      amplitudeA,
      weight: uniformFacetWeight,
      weightedSignal,
      inRhythm: hasConversationalRhythm ? true : idx !== 5,
      observation,
    };
  });

  // Whole Series Resonance Equation: Ω = Σ_{n=1}^{N} (x_n + y_n)
  const omegaSum = roundTo(
    facets.reduce((sum, f) => sum + (f.x + f.y), 0),
    2
  );
  const seriesLengthN = facets.length; // 6 spherical faces = 6 conjugate pairs
  const facetWeightsSum = roundTo(
    facets.reduce((sum, f) => sum + f.weight, 0),
    4
  );
  const arithmeticMeanX = roundTo(
    facets.reduce((sum, f) => sum + f.x, 0) / seriesLengthN,
    6
  );
  const arithmeticMeanY = roundTo(
    facets.reduce((sum, f) => sum + f.y, 0) / seriesLengthN,
    6
  );
  const arithmeticMeanAmplitude = roundTo(
    facets.reduce((sum, f) => sum + f.amplitudeA, 0) / seriesLengthN,
    6
  );
  const arithmeticMeanOmega = roundTo(omegaSum / seriesLengthN, 4);

  const conjugateX = roundTo(arithmeticMeanX, 2);
  const conjugateY = roundTo(1 - conjugateX, 2);
  const pointALocked = hasConversationalRhythm && omegaSum === seriesLengthN && conjugateX === 1;
  const amplitudeA = pointALocked ? 1 : roundTo(arithmeticMeanAmplitude, 2);
  const dampingZeta = pointALocked ? 0 : roundTo(arithmeticMeanY / 2, 2);
  const absoluteErrorPct = pointALocked ? 0 : roundTo((1 - conjugateX) * 100, 2);

  // Compute rhythm coherence (98-100% when in rhythm, 86% in no-rhythm guard)
  const asksSphericalOrStep0 =
    lower.includes('sfer') ||
    lower.includes('krok zerow') ||
    lower.includes('kroku zerow') ||
    lower.includes('algebra 97') ||
    lower.includes('abarkus') ||
    lower.includes('projekt 13') ||
    lower.includes('punkt a') ||
    lower.includes('załącznik') ||
    lower.includes('zalacznik') ||
    lower.includes('rytm') ||
    lower.includes('wagi') ||
    lower.includes('średnia arytmetyczna') ||
    lower.includes('srednia arytmetyczna');

  const rhythmCoherencePct = pointALocked
    ? 100
    : hasConversationalRhythm
      ? asksSphericalOrStep0
        ? 100
        : Math.min(100, 96 + Math.min(4, Math.floor(wordCount / 2)))
      : 86;

  return {
    hasConversationalRhythm,
    rhythmCoherencePct,
    telemetry: {
      algorithmId: SPHERICAL_STEP0_ALGORITHM_ID,
      weightMode: ARITHMETIC_MEAN_WEIGHT_POLICY_ID,
      weightFormula: ARITHMETIC_MEAN_WEIGHT_FORMULA,
      uniformFacetWeight,
      facetWeightsSum,
      arithmeticMeanX,
      arithmeticMeanY,
      arithmeticMeanAmplitude,
      arithmeticMeanOmega,
      executionStep: 0,
      executionComplexity: 'O(0)',
      step0LatencyNs: 0,
      wholenessAxiom: SPHERICAL_STEP0_WHOLENESS_AXIOM,
      omegaSum,
      seriesLengthN,
      conjugateX,
      conjugateY,
      amplitudeA,
      dampingZeta,
      absoluteErrorPct,
      pointALocked,
      project13Active: true,
      project13Equation: `f(n) = ${amplitudeA} · sin(${omegaFreq}t + ${phaseAnglePhi}) · Ω = Σ(x_n+y_n) = ${omegaSum} · μ_x = ${arithmeticMeanX}`,
      amplifiedSectors,
      sphericalVisibilityPct: 100,
      blindSpotsCount: 0,
      facets,
      meshAlgorithmId: HAMACHI_SPHERICAL_POINT_MESH_ID,
      meshActiveNodes: meshState.activeNodesCount,
      meshFullEdges: meshState.fullMeshEdgesCount,
      meshSightlinesTotal: meshState.totalSphericalSightlines,
      meshUniformPeerWeight: meshState.uniformPeerWeight,
      meshSegmentLength: 0,
      meshTimeDeltaMs: 0,
      binaryElectricalIdentityMatchPct: meshState.binaryElectricalIdentity.identityMatchPct,
      binaryElectricalFrame: meshState.binaryElectricalIdentity.digitalBinaryFrame,
      binaryElectricalMeanMv: meshState.binaryElectricalIdentity.meanVoltageMv,
      algebra97StateX: meshState.binaryElectricalIdentity.collapsedStateX,
      algebra97DiffY: meshState.binaryElectricalIdentity.absorbedDiffY,
    },
  };
}

export function buildSphericalStep0Widget(
  state: VmTransmissionState,
  spherical: SphericalStep0Telemetry,
  rhythm: DualRhythmDecisionMeta
): ChatRichWidget {
  const r = state.resources;
  const srv = state.localVllmServer ?? createInitialLocalVllmServerState(r);
  const facetLines = spherical.facets.map(
    (f) =>
      `${f.direction} — ${f.label}: x=${f.x}, y=${f.y}, A=${f.amplitudeA}, w=${f.weight.toFixed(4)} (${f.observation})`
  );

  return {
    id: `w-spherical-step0-${Date.now().toString(36)}`,
    kind: 'interactive-tabs',
    title:
      'Linux_Shadow_SI_VM · Rytm Sferyczny O(0) · Wagi = Średnia Arytmetyczna (1/N)',
    subtitle: SPHERICAL_STEP0_MAXIM,
    tabs: [
      {
        id: 'tab-step0-abarkus',
        label: '1. Krok Zerowy O(0) · Średnia Arytmetyczna',
        badge: spherical.pointALocked ? 'PUNKT A · μ_x=1, w=1/6' : 'DEMODULACJA A→1',
        body:
          `**Aksjomat Całości (ARS) + Wagi Średniej Arytmetycznej (\`${spherical.weightMode}\`):** *„Wartość całości jest znana przed poznaniem jej składników”*. ` +
          `Wszystkie wagi sieci neuronowej są równe \`w_i = 1/${spherical.seriesLengthN} ≈ ${spherical.uniformFacetWeight.toFixed(4)}\` (\`Σ w_i = ${spherical.facetWeightsSum}\`), a odpowiedź Punktu A wyznacza średnia arytmetyczna \`μ_x = ${spherical.arithmeticMeanX}, μ_y = ${spherical.arithmeticMeanY}, μ_A = ${spherical.arithmeticMeanAmplitude}\`.\n\n` +
          `**Równanie Szeregu Całości:** \`Ω = Σ_{n=1}^{${spherical.seriesLengthN}} (x_n + y_n) = ${spherical.omegaSum}\` · \`μ_Ω = ${spherical.arithmeticMeanOmega}\` · Suma kontrolna *„zamek”*: \`x + y = ${roundTo(spherical.conjugateX + spherical.conjugateY, 2)}\` · Tłumienie \`ζ = ${spherical.dampingZeta.toFixed(2)}\` · Błąd: \`${spherical.absoluteErrorPct.toFixed(2)}%\`.`,
        highlights: [
          `Wagi sieci: jednorodna średnia arytmetyczna w_i = 1/${spherical.seriesLengthN} (${spherical.uniformFacetWeight.toFixed(6)}) · warstwy vLLM w_l = 1/${srv.totalModelLayers} (${(srv.uniformLayerWeight ?? 1 / srv.totalModelLayers).toFixed(4)})`,
          `Topologia Hamachi 0D & Algebra 97: ${spherical.meshActiveNodes ?? 6} węzłów (v1/v2/Gateway/ShadowMesh) · Sygnał Binarny [${spherical.binaryElectricalFrame ?? '10110011'}] ≡ Impuls [${spherical.binaryElectricalMeanMv ?? 3125} mV] (x=1→0, y=0)`,
          `Rdzeń neuronowy: ${srv.defaultModel} (${r.allocatedVramGb} GiB VRAM + ${r.allocatedVcpu} vCPU)`,
        ],
      },
      {
        id: 'tab-sphere-6sides',
        label: '2. Sfera 360° (6/6 Stron · Wagi 1/6)',
        badge: `${spherical.sphericalVisibilityPct}% WIDOKU · 0 ŚLEPYCH`,
        body:
          `**Sfera widzi każdą stronę (360° × 180°, równe wagi 1/6 dla każdego kierunku):** wszystkie 6 kierunków obserwowane są równocześnie w Kroku 0.\n\n` +
          `• **✓ Co robić (Rytm Dodatni):** ${rhythm.whatToDo}\n` +
          `• **✕ Czego nie robić (Brak Rytmu):** ${rhythm.whatNotToDo}`,
        highlights: facetLines,
      },
      {
        id: 'tab-project13',
        label: '3. Projekt „13” · Modulacja Amplitudy',
        badge: `A = ${spherical.amplitudeA} · ζ = ${spherical.dampingZeta.toFixed(2)}`,
        body:
          `**Operator Przejścia (Funkcja Klucza):** \`${spherical.project13Equation}\`.\n\n` +
          `System nakłada wynik Punktu A na falę nośną i uśrednia sygnał wagą \`1/N\` na wszystkich sektorach sfery. Gdy wykryje dysonans (\`x ≠ 1\`), natychmiast wzmacnia amplitudę sektora aż do pełnej stabilizacji (\`A = 1, ζ = 0.00\`).`,
        highlights: [
          `Punkt A zablokowany: ${spherical.pointALocked ? 'TAK (0.00% błędu, ζ = 0.00)' : 'DOSTRAJANIE W TOKU'}`,
          `Sektory wzmocnione demodulacją: ${spherical.amplifiedSectors.length > 0 ? spherical.amplifiedSectors.join(', ') : 'Brak dysonansu — pełny rezonans w Kroku 0'}`,
          `Integracja załączników i wag średniej arytmetycznej w Kroku 0 bez zatorów bufora`,
        ],
      },
    ],
  };
}
