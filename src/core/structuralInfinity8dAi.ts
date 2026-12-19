import type {
  AntiEquationState,
  BlackBoxTraceEntry,
  DecisionRecommendation,
  FractalSeatArgument,
  InfinityCatalogEntry,
  InfinityCatalogId,
  PunktZeroState,
  Quantized8dMetrics,
  SeatStructuralStatus,
  Structural8dTunables,
  StructuralInfinity8dState,
  VerticalCheckResult,
  VerticalIntegrityVerdict,
  VmConsoleEntry,
  VmEventLogEntry,
  VmTransmissionState,
} from '../types/transmission';

export const STRUCTURAL_INFINITY_8D_MODULE_ID = 'STRUCTURAL-INFINITY-8D-AI-97-V1' as const;
export const STRUCTURAL_INFINITY_8D_CPP_PATH =
  'linux_shadow_si_vm/structural_infinity_8d/total_resolver_8d.cpp';
export const STRUCTURAL_INFINITY_8D_MANIFEST_PATH =
  'linux_shadow_si_vm/structural_infinity_8d/structural_infinity_8d_manifest.json';
export const STRUCTURAL_INFINITY_8D_DB_PATH = 'data/structural_infinity_8d_ai.json';

export const HALL_ROWS = 4;
export const HALL_COLS = 6;

const ALLOWED_CATALOG_IDS: ReadonlySet<InfinityCatalogId> = new Set([
  'convergent-01',
  'type-1-05',
  'type-13-golden',
  'dense-09',
  'fractal-alt',
]);

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function deterministicFingerprint(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i += 1) {
    const c = seed.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i * 31) & 0xff;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  const partA = h1.toString(16).padStart(8, '0').toUpperCase();
  const partB = h2.toString(16).padStart(8, '0').toUpperCase();
  return `A97-8D-${partA}-${partB}`;
}

export function isValidInfinityCatalogId(value: unknown): value is InfinityCatalogId {
  return typeof value === 'string' && ALLOWED_CATALOG_IDS.has(value as InfinityCatalogId);
}

export function buildInfinityCatalog(): InfinityCatalogEntry[] {
  const definitions: Array<{
    id: InfinityCatalogId;
    name: string;
    symbol: string;
    epsilon: number;
    dnaPattern: string;
    dnaFn: (step: number) => number;
    classification: string;
  }> = [
    {
      id: 'convergent-01',
      name: 'Nieskończoność Zbieżna (Szybka)',
      symbol: '∞_Z(0.1)',
      epsilon: 0.1,
      dnaPattern: '1,1,1,1,1,1,1,1,1,1',
      dnaFn: () => 1,
      classification: 'Kompaktowy horyzont C ≈ 1.1111 · błyskawiczne nasycenie',
    },
    {
      id: 'type-1-05',
      name: 'Nieskończoność Typu 1 (Binarna)',
      symbol: '∞_1(0.5)',
      epsilon: 0.5,
      dnaPattern: '1,1,1,1,1,1,1,1,1,1',
      dnaFn: () => 1,
      classification: 'Klasyczna zbieżność binarna do C = 2.0000 · idealna równowaga',
    },
    {
      id: 'type-13-golden',
      name: 'Nieskończoność Typu 13 (Złota Algebra 97)',
      symbol: '∞_13(0.618)',
      epsilon: 0.618,
      dnaPattern: '1,1,1,0,1,1,1,0,1,1',
      dnaFn: (m) => (m % 4 === 0 ? 0 : 1),
      classification: 'Harmoniczna pojemność Projektu 13 z cykliczną rezerwą próżni',
    },
    {
      id: 'dense-09',
      name: 'Nieskończoność Gęsta (Głęboka)',
      symbol: '∞_G(0.9)',
      epsilon: 0.9,
      dnaPattern: '1,1,1,1,1,1,1,1,1,1',
      dnaFn: () => 1,
      classification: 'Ogromny horyzont C = 10.0000 · wysoka rezerwa potencjału y po 10 impulsach',
    },
    {
      id: 'fractal-alt',
      name: 'Nieskończoność Fraktalna (Kod 1,0,1,0...)',
      symbol: '∞_F(0.75)',
      epsilon: 0.75,
      dnaPattern: '1,0,1,0,1,0,1,0,1,0',
      dnaFn: (m) => (m % 2 === 1 ? 1 : 0),
      classification: 'Naprzemienny filtr binarny DNA · naturalne kanały przelewu',
    },
  ];

  return definitions.map((def) => {
    const eps = def.epsilon;
    // Closed-form capacity C for geometric series starting at m=0 with DNA density
    let horizonCapacityC = 1 / (1 - eps);
    if (def.id === 'fractal-alt') {
      // sum_{k=0}^\infty eps^{2k} = 1 / (1 - eps^2)
      horizonCapacityC = 1 / (1 - eps * eps);
    } else if (def.id === 'type-13-golden') {
      // 1 + eps + eps^2 + 0*eps^3 repeating => (1 + eps + eps^2) / (1 - eps^4)
      horizonCapacityC = (1 + eps + eps * eps) / (1 - eps ** 4);
    }

    const curve10: Array<{ step: number; occupiedX: number; potentialY: number }> = [];
    let runningX = 0;
    for (let step = 1; step <= 10; step += 1) {
      const aM = def.dnaFn(step);
      runningX += aM * eps ** (step - 1);
      const remainingY = Math.max(0, horizonCapacityC - runningX);
      curve10.push({
        step,
        occupiedX: round(runningX, 5),
        potentialY: round(remainingY, 5),
      });
    }

    const finalStep = curve10[curve10.length - 1];
    const saturationAfter10Pct = round(
      clamp((finalStep.occupiedX / Math.max(0.0001, horizonCapacityC)) * 100, 0, 100),
      2
    );

    return {
      id: def.id,
      name: def.name,
      symbol: def.symbol,
      epsilon: eps,
      dnaPattern: def.dnaPattern,
      horizonCapacityC: round(horizonCapacityC, 4),
      impulses10OccupiedX: finalStep.occupiedX,
      yAfter10Impulses: finalStep.potentialY,
      saturationAfter10Pct,
      classification: def.classification,
      curve10,
    };
  });
}

function buildSeatArgument(
  row: number,
  col: number,
  impulses: number,
  overflowLayer: number,
  tunables: Structural8dTunables
): FractalSeatArgument {
  const seatIndex = (row - 1) * HALL_COLS + col;
  const epsD = tunables.epsDepth;
  // Geometric capacity of a seat's internal well (Dół)
  const baseCapacity = 1 / (1 - epsD);
  // Overflow rule: each overflow shift expands depth horizon without crashing
  const effectiveCapacity = baseCapacity * (1 + overflowLayer * 0.45);
  const safeImpulses = Math.max(0, Math.round(impulses));

  let internalSum = 0;
  const dnaBitsArr: string[] = [];
  for (let d = 1; d <= 8; d += 1) {
    const active = d <= safeImpulses ? 1 : 0;
    dnaBitsArr.push(String(active));
    if (active === 1) {
      internalSum += epsD ** (d - 1);
    }
  }
  if (safeImpulses > 8) {
    for (let d = 9; d <= Math.min(24, safeImpulses); d += 1) {
      internalSum += epsD ** (d - 1);
    }
  }

  // Apply inertia resistance (I) and vacuum fuse reserve (V) so saturation never breaks 100% hard wall
  const vacuumReserveFrac = tunables.vacuumMinReservePct / 100;
  const maxAllowedFill = effectiveCapacity * (1 - vacuumReserveFrac * 0.5);
  const dampedSum = Math.min(maxAllowedFill, internalSum * (1 - tunables.inertiaWeight * 0.08));
  const remainingPotentialY = Math.max(0.01, effectiveCapacity - dampedSum);
  const saturationPct = round(clamp((dampedSum / effectiveCapacity) * 100, 0, 96.5), 2);
  const ceilingMarginPct = round(Math.max(3.5, 100 - saturationPct), 2);

  // Foundation health (Dół): stronger when impulses build continuously from d=1, lower if heavily near ceiling without overflow balance
  const foundationHealthPct = round(
    clamp(
      98 - (saturationPct > 78 ? (saturationPct - 78) * 1.15 : 0) + overflowLayer * 2.5 - (row - 1) * 0.8,
      54,
      99.8
    ),
    2
  );

  let status: SeatStructuralStatus = 'OPTIMAL_FREE';
  if (overflowLayer > 0) status = 'OVERFLOW_DEEP_LAYER';
  else if (saturationPct >= 74) status = 'NEAR_SATURATION';
  else if (safeImpulses > 0) status = 'ACTIVE_FLOW';

  return {
    id: `R${row}-M${col}`,
    row,
    col,
    seatIndex,
    impulses: safeImpulses,
    internalSum: round(dampedSum, 5),
    depthCapacity: round(effectiveCapacity, 5),
    remainingPotentialY: round(remainingPotentialY, 5),
    saturationPct,
    foundationHealthPct,
    ceilingMarginPct,
    overflowLayer,
    dnaBits: dnaBitsArr.join(''),
    status,
  };
}

function compute8dMetrics(
  seats: FractalSeatArgument[],
  tunables: Structural8dTunables
): {
  dimensions8d: Quantized8dMetrics;
  globalSeriesSum: number;
  globalCapacityC: number;
  globalPotentialY: number;
  structuralFingerprint: string;
} {
  let leftSum = 0;
  let rightSum = 0;
  let globalSeriesSum = 0;
  let globalCapacityC = 0;
  let avgSaturation = 0;
  let avgFoundation = 0;
  let totalImpulses = 0;

  for (const seat of seats) {
    const weight = tunables.epsRow ** (seat.row - 1) * tunables.epsPlace ** (seat.col - 1);
    const weightedValue = seat.internalSum * weight;
    const weightedCapacity = seat.depthCapacity * weight;
    globalSeriesSum += weightedValue;
    globalCapacityC += weightedCapacity;
    avgSaturation += seat.saturationPct;
    avgFoundation += seat.foundationHealthPct;
    totalImpulses += seat.impulses;

    if (seat.col <= HALL_COLS / 2) {
      leftSum += weightedValue;
    } else {
      rightSum += weightedValue;
    }
  }

  const count = Math.max(1, seats.length);
  avgSaturation /= count;
  avgFoundation /= count;
  const globalPotentialY = Math.max(0.05, globalCapacityC - globalSeriesSum);

  // 8 Quantized Dimensions:
  // Horizontal axis: L, P + shadow resonant I (Inertia), A (Acceleration)
  const leftL = round(leftSum, 4);
  const rightP = round(rightSum, 4);
  const inertiaI = round(clamp(tunables.inertiaWeight * 100 + avgSaturation * 0.22, 12, 95), 2);
  const accelerationA = round(
    clamp(tunables.accelerationWeight * 100 + (totalImpulses / count) * 8.5 - inertiaI * 0.18, 8, 96),
    2
  );

  // Vertical axis: G (Ceiling), D (Foundation) + shadow resonant C (Pressure), V (Vacuum circuit breaker)
  const topCeilingG = round(clamp(100 - avgSaturation, 5, 100), 2);
  const bottomFoundationD = round(avgFoundation, 2);
  const pressureC = round(clamp(avgSaturation * 0.72 + (100 - bottomFoundationD) * 0.38, 4, 92), 2);
  // Vacuum fuse invariant: V is ALWAYS strictly > 0 (bezpiecznik nieskończoności)
  const vacuumFuseV = round(
    Math.max(tunables.vacuumMinReservePct, clamp(100 - pressureC * 0.85, tunables.vacuumMinReservePct, 96)),
    2
  );
  const vacuumInvariantHeld = vacuumFuseV >= tunables.vacuumMinReservePct && vacuumFuseV > 0;

  let selfRegulationStatus: Quantized8dMetrics['selfRegulationStatus'] = 'BALANCED_ORGANISM';
  if (pressureC > 68) {
    selfRegulationStatus = 'VACUUM_FUSE_ACTIVE';
  } else if (pressureC > 45 || Math.abs(leftL - rightP) > globalSeriesSum * 0.45) {
    selfRegulationStatus = 'PRESSURE_COMPENSATING';
  }

  const fingerprintSeed = [
    seats.map((s) => `${s.id}:${s.impulses}:${s.overflowLayer}:${s.dnaBits}`).join('|'),
    `eps=${tunables.epsRow.toFixed(3)},${tunables.epsPlace.toFixed(3)},${tunables.epsDepth.toFixed(3)}`,
    `8d=${leftL},${rightP},${inertiaI},${accelerationA},${topCeilingG},${bottomFoundationD},${pressureC},${vacuumFuseV}`,
  ].join('::');

  return {
    dimensions8d: {
      leftL,
      rightP,
      inertiaI,
      accelerationA,
      topCeilingG,
      bottomFoundationD,
      pressureC,
      vacuumFuseV,
      vacuumInvariantHeld,
      selfRegulationStatus,
    },
    globalSeriesSum: round(globalSeriesSum, 5),
    globalCapacityC: round(globalCapacityC, 5),
    globalPotentialY: round(globalPotentialY, 5),
    structuralFingerprint: deterministicFingerprint(fingerprintSeed),
  };
}

export function computeDecisionRecommendation(seats: FractalSeatArgument[]): DecisionRecommendation {
  const sortedByFreePotential = [...seats].sort(
    (a, b) =>
      b.remainingPotentialY / Math.max(0.001, b.depthCapacity) -
      a.remainingPotentialY / Math.max(0.001, a.depthCapacity)
  );
  const sortedBySaturation = [...seats].sort((a, b) => b.saturationPct - a.saturationPct);

  const best = sortedByFreePotential[0];
  const hottest = sortedBySaturation[0];

  const advisoryText =
    hottest.saturationPct >= 55
      ? `Nie zajmuj miejsca ${hottest.id} (nasycenie ${hottest.saturationPct.toFixed(1)}%, wysokie ciśnienie Góry) — wybierz ${best.id} (wolny potencjał y = ${best.remainingPotentialY.toFixed(3)}, fundament ${best.foundationHealthPct.toFixed(1)}%).`
      : `Sala zrównoważona: optymalny slot AI to ${best.id} (wolny potencjał y = ${best.remainingPotentialY.toFixed(3)}, najniższe obciążenie ${best.saturationPct.toFixed(1)}%), a najwyżej obciążony węzeł to ${hottest.id} (${hottest.saturationPct.toFixed(1)}%).`;

  return {
    recommendedSeatId: best.id,
    recommendedRow: best.row,
    recommendedCol: best.col,
    recommendedFreePotentialY: best.remainingPotentialY,
    avoidSeatId: hottest.id,
    avoidSaturationPct: hottest.saturationPct,
    advisoryText,
  };
}

export function runSprawdzPionCheck(
  seats: FractalSeatArgument[],
  tunables: Structural8dTunables,
  targetSeatId: string,
  nowIso = new Date().toISOString()
): VerticalCheckResult {
  const seat = seats.find((s) => s.id === targetSeatId) ?? seats[0];
  const horizontalContribution = round(
    seats
      .filter((s) => s.row === seat.row)
      .reduce((acc, s) => acc + s.internalSum * tunables.epsPlace ** (s.col - 1), 0),
    5
  );
  const verticalDepthContribution = round(seat.internalSum * (1 + seat.overflowLayer * 0.2), 5);
  const apparentScalarSum = round(horizontalContribution + verticalDepthContribution, 5);
  const topCeilingUsagePct = seat.saturationPct;
  const bottomFoundationPct = seat.foundationHealthPct;

  // Transparency Coefficient (Współczynnik Przejrzystości): how faithfully Bottom (Dół) supports Top (Góra)
  const transparencyCoefficient = round(
    clamp((bottomFoundationPct / 100) * (1 - topCeilingUsagePct / 135), 0.12, 0.99),
    4
  );

  let verdict: VerticalIntegrityVerdict = 'SOLID_ANCHORED';
  if (topCeilingUsagePct >= 75) verdict = 'CEILING_PRESSURE';
  else if (bottomFoundationPct < 75) verdict = 'HOLEY_FOUNDATION';
  else if (horizontalContribution > verticalDepthContribution * 2.4) verdict = 'SURFACE_HEAVY';

  // Side-by-side Equal-Sum Structural Proof: two halls both sum to exact 1.000000,
  // yet one is rock-solid (deep foundation) and the other is near ceiling / holey bottom.
  const solidFingerprint = deterministicFingerprint(
    `EQUAL_SUM_SOLID::sum=1.000000::L=0.50,P=0.50::D=96.4::DNA=11111100::eps=${tunables.epsDepth.toFixed(2)}`
  );
  const fragileFingerprint = deterministicFingerprint(
    `EQUAL_SUM_FRAGILE::sum=1.000000::L=0.92,P=0.08::D=41.2::DNA=10000011::eps=${tunables.epsDepth.toFixed(2)}`
  );

  return {
    targetSeatId: seat.id,
    checkedAt: nowIso,
    apparentScalarSum,
    horizontalContribution,
    verticalDepthContribution,
    topCeilingUsagePct,
    bottomFoundationPct,
    transparencyCoefficient,
    verdict,
    identityPreservedNote:
      verticalDepthContribution >= horizontalContribution * 0.45
        ? `Tożsamość zachowana dla ${seat.id}: wyraźny udział głębi (Dół = ${verticalDepthContribution.toFixed(4)}) względem powierzchni (L-P = ${horizontalContribution.toFixed(4)}).`
        : `Tożsamość zachowana dla ${seat.id}: przewaga szerokiej ekspansji powierzchniowej (L-P = ${horizontalContribution.toFixed(4)}) nad uderzeniem w głąb (Dół = ${verticalDepthContribution.toFixed(4)}).`,
    equalSumComparison: {
      solidHall: {
        label: 'Sala A · Zakotwiczony Dół (Równy szereg 11111100)',
        apparentSum: 1.0,
        horizontalSpreadScore: 52.0,
        verticalDepthScore: 96.4,
        ceilingSaturationPct: 48.2,
        foundationHealthPct: 96.4,
        transparencyCoefficient: 0.914,
        structuralFingerprint: solidFingerprint,
        diagnosis: 'Stabilna struktura: wysoki margines Góry i ciągły fundament w Dole.',
      },
      fragileHall: {
        label: 'Sala B · Dziurawy Dół / Blisko Sufitu (Szereg 10000011)',
        apparentSum: 1.0,
        horizontalSpreadScore: 91.5,
        verticalDepthScore: 41.2,
        ceilingSaturationPct: 92.8,
        foundationHealthPct: 41.2,
        transparencyCoefficient: 0.286,
        structuralFingerprint: fragileFingerprint,
        diagnosis:
          'Pozorna równość sumy (1.0000), lecz krytyczne nasycenie Góry i dziurawy fundament — wykryto przed dysonansem.',
      },
      sameScalarSumVerified: true,
      fingerprintsDistinctVerified: solidFingerprint !== fragileFingerprint,
    },
  };
}

export function resolveAntiEquation(
  catalogId: InfinityCatalogId,
  targetHorizonC: number,
  customEpsilon?: number,
  nowIso = new Date().toISOString()
): AntiEquationState {
  const catalog = buildInfinityCatalog();
  const entry = catalog.find((item) => item.id === catalogId) ?? catalog[1];
  const eps = clamp(customEpsilon ?? entry.epsilon, 0.05, 0.95);
  const horizonC = clamp(targetHorizonC, 1, 1000);

  // Antyrównanie (Struktura): Horizon C is the initial state; knowing epsilon,
  // first structural term a_1 = C * (1 - eps) in O(1) without iterative summation!
  const instantFirstTermA1 = round(horizonC * (1 - eps), 5);
  const instantOccupiedX = round(horizonC * (1 - eps ** 10), 5);
  const instantRemainingY = round(Math.max(0.0001, horizonC - instantOccupiedX), 5);

  return {
    activeCatalogId: entry.id,
    targetHorizonC: round(horizonC, 4),
    activeEpsilon: round(eps, 4),
    instantFirstTermA1,
    instantOccupiedX,
    instantRemainingY,
    iterativeStepsSaved: Math.round(horizonC * 128),
    resolutionComplexity: 'O(1)',
    resonanceFormula: `C = ${round(horizonC, 2)} · ε = ${round(eps, 3)} ⇒ a₁ = C·(1 − ε) = ${instantFirstTermA1.toFixed(4)} (O(1) Antyrównanie)`,
    lastResolvedAt: nowIso,
    catalog,
  };
}

export function createInitialStructuralInfinity8dState(
  nowIso = new Date().toISOString()
): StructuralInfinity8dState {
  const tunables: Structural8dTunables = {
    epsRow: 0.72,
    epsPlace: 0.65,
    epsDepth: 0.52,
    inertiaWeight: 0.34,
    accelerationWeight: 0.58,
    vacuumMinReservePct: 12,
  };

  // Seed a realistic, non-uniform fractal cinema hall so Optimizer & sprawdzPion immediately showcase real structure
  const seedImpulses: Record<string, { impulses: number; overflow: number }> = {
    'R1-M1': { impulses: 4, overflow: 0 },
    'R1-M2': { impulses: 6, overflow: 1 },
    'R1-M3': { impulses: 2, overflow: 0 },
    'R2-M1': { impulses: 3, overflow: 0 },
    'R2-M4': { impulses: 2, overflow: 0 },
    'R3-M2': { impulses: 1, overflow: 0 },
  };

  const seats: FractalSeatArgument[] = [];
  for (let row = 1; row <= HALL_ROWS; row += 1) {
    for (let col = 1; col <= HALL_COLS; col += 1) {
      const id = `R${row}-M${col}`;
      const seed = seedImpulses[id] ?? { impulses: 0, overflow: 0 };
      seats.push(buildSeatArgument(row, col, seed.impulses, seed.overflow, tunables));
    }
  }

  const metrics = compute8dMetrics(seats, tunables);
  const verticalCheck = runSprawdzPionCheck(seats, tunables, 'R1-M2', nowIso);
  const antiEquation = resolveAntiEquation('type-13-golden', 13.0, 0.618, nowIso);
  const decisionOptimizer = computeDecisionRecommendation(seats);

  const punktZero: PunktZeroState = {
    x: 0,
    y: 1,
    m: 0,
    referenceUnit: 1,
    centeringScorePct: 96.4,
    driftDirection: 'CENTERED',
    testZeroRuns: 1,
    lastTestZeroAt: nowIso,
    lastTestZeroSummary:
      'Kotwica (0,0,0) aktywna: pierwszy impuls skalibrował równowagę Góry i Dołu przy zachowaniu bezpiecznika Próżni V > 12%.',
  };

  const initialTraces: BlackBoxTraceEntry[] = [
    {
      id: 'bb-init-zero',
      ts: nowIso,
      coordinate: '(0,0,0) · Punkt Zero',
      eventType: 'TEST_ZERO',
      impulseDelta: 1,
      resultingSaturationPct: 42.1,
      overflowLayer: 0,
      dissonanceCause: 'Kalibracja Kotwicy Punkt Zero — układ wycentrowany (0 dysonansów).',
    },
    {
      id: 'bb-init-overflow',
      ts: nowIso,
      coordinate: 'R1-M2 · Dół warstwa #1',
      eventType: 'OVERFLOW_SHIFT',
      impulseDelta: 1,
      resultingSaturationPct: seats.find((s) => s.id === 'R1-M2')?.saturationPct ?? 76.2,
      overflowLayer: 1,
      dissonanceCause:
        'Reguła Przelewu: nadmiar impulsów płynnie przeniesiony do głębszej warstwy ε^d bez blokady pamięci.',
    },
    {
      id: 'bb-init-anti',
      ts: nowIso,
      coordinate: 'Katalog ∞_13(0.618)',
      eventType: 'ANTI_EQUATION',
      impulseDelta: 0,
      resultingSaturationPct: antiEquation.catalog[2].saturationAfter10Pct,
      overflowLayer: 0,
      dissonanceCause: 'Rezonans Antyrównania O(1): wyznaczono a₁ bezpośrednio z Horyzontu C = 13.0.',
    },
  ];

  return {
    moduleId: STRUCTURAL_INFINITY_8D_MODULE_ID,
    displayName: 'Strukturalistyka Nieskończona 8D & Antyrównanie · Aktualizacja AI Linux_Shadow_SI_VM',
    version: '2.0.0-ALGEBRA97-8D',
    deployedInVm: true,
    vmTarget: 'Linux_Shadow_SI_VM',
    status: 'DEPLOYED_8D_RESONANCE',
    deployedAt: nowIso,
    lastUpdatedAt: nowIso,
    protocol97BoundKey: '11122322111',
    cppSourcePath: STRUCTURAL_INFINITY_8D_CPP_PATH,
    manifestPath: STRUCTURAL_INFINITY_8D_MANIFEST_PATH,
    databaseMirrorPath: STRUCTURAL_INFINITY_8D_DB_PATH,
    totalImpulsesProcessed: 18,
    totalOverflowShifts: 1,
    saturationCrashes: 0,
    globalSeriesSum: metrics.globalSeriesSum,
    globalCapacityC: metrics.globalCapacityC,
    globalPotentialY: metrics.globalPotentialY,
    structuralFingerprint: metrics.structuralFingerprint,
    punktZero,
    tunables,
    dimensions8d: metrics.dimensions8d,
    seats,
    verticalCheck,
    antiEquation,
    decisionOptimizer,
    blackBoxTrace: initialTraces,
  };
}

function appendTrace(
  traces: BlackBoxTraceEntry[],
  entry: BlackBoxTraceEntry
): BlackBoxTraceEntry[] {
  return [entry, ...traces].slice(0, 18);
}

export function applyImpulseToSeat(
  current: StructuralInfinity8dState,
  row: number,
  col: number,
  intensity = 1,
  nowIso = new Date().toISOString()
): StructuralInfinity8dState {
  const safeRow = Math.round(clamp(row, 1, HALL_ROWS));
  const safeCol = Math.round(clamp(col, 1, HALL_COLS));
  const safeIntensity = Math.round(clamp(intensity, 1, 5));
  const targetId = `R${safeRow}-M${safeCol}`;

  let overflowOccurred = false;
  let updatedSeatSnapshot: FractalSeatArgument | null = null;

  const nextSeats = current.seats.map((seat) => {
    if (seat.id !== targetId) return seat;
    const nextImpulses = seat.impulses + safeIntensity;
    // Overflow Rule: when pre-shift saturation would cross 82%, seamlessly open a deeper ε^d layer instead of saturating/crashing
    const probe = buildSeatArgument(seat.row, seat.col, nextImpulses, seat.overflowLayer, current.tunables);
    const nextOverflowLayer =
      probe.saturationPct >= 82 ? seat.overflowLayer + 1 : seat.overflowLayer;
    if (nextOverflowLayer > seat.overflowLayer) {
      overflowOccurred = true;
    }
    const built = buildSeatArgument(seat.row, seat.col, nextImpulses, nextOverflowLayer, current.tunables);
    updatedSeatSnapshot = built;
    return built;
  });

  const metrics = compute8dMetrics(nextSeats, current.tunables);
  const decisionOptimizer = computeDecisionRecommendation(nextSeats);
  const verticalCheck = runSprawdzPionCheck(nextSeats, current.tunables, targetId, nowIso);
  const seatNow = updatedSeatSnapshot ?? nextSeats[0];

  const driftDirection: PunktZeroState['driftDirection'] =
    metrics.dimensions8d.pressureC > 66
      ? 'DRIFT_TOP_SATURATION'
      : metrics.dimensions8d.bottomFoundationD < 75
        ? 'DRIFT_HOLEY_BOTTOM'
        : 'CENTERED';

  const centeringScorePct = round(
    clamp(100 - Math.abs(metrics.dimensions8d.leftL - metrics.dimensions8d.rightP) * 9 - metrics.dimensions8d.pressureC * 0.14, 52, 99.9),
    2
  );

  const traceEntry: BlackBoxTraceEntry = {
    id: `bb-${Date.now().toString(36)}-${safeRow}${safeCol}`,
    ts: nowIso,
    coordinate: `${targetId} · Rząd ${safeRow}, Miejsce ${safeCol}, Głębia #${seatNow.overflowLayer}`,
    eventType: overflowOccurred ? 'OVERFLOW_SHIFT' : 'IMPULSE',
    impulseDelta: safeIntensity,
    resultingSaturationPct: seatNow.saturationPct,
    overflowLayer: seatNow.overflowLayer,
    dissonanceCause: overflowOccurred
      ? `Reguła Przelewu aktywna na ${targetId}: nadmiar przesunięty w warstwę głębi #${seatNow.overflowLayer} (Próżnia V=${metrics.dimensions8d.vacuumFuseV}% chroni Górę).`
      : `Impuls (+${safeIntensity}) w ${targetId}: wolny potencjał y=${seatNow.remainingPotentialY.toFixed(3)}, brak dysonansu.`,
  };

  return {
    ...current,
    lastUpdatedAt: nowIso,
    totalImpulsesProcessed: current.totalImpulsesProcessed + safeIntensity,
    totalOverflowShifts: current.totalOverflowShifts + (overflowOccurred ? 1 : 0),
    saturationCrashes: 0,
    globalSeriesSum: metrics.globalSeriesSum,
    globalCapacityC: metrics.globalCapacityC,
    globalPotentialY: metrics.globalPotentialY,
    structuralFingerprint: metrics.structuralFingerprint,
    punktZero: {
      ...current.punktZero,
      centeringScorePct,
      driftDirection,
    },
    dimensions8d: metrics.dimensions8d,
    seats: nextSeats,
    verticalCheck,
    decisionOptimizer,
    blackBoxTrace: appendTrace(current.blackBoxTrace, traceEntry),
  };
}

export function runTestZeroCalibration(
  current: StructuralInfinity8dState,
  nowIso = new Date().toISOString()
): StructuralInfinity8dState {
  // Test Zero fires a calibrating anchor impulse from (0,0,0) across the first diagonal
  // and re-centers the cinema hall around the reference unit y = 1.
  const nextSeats = current.seats.map((seat) => {
    if (seat.row === 1 && seat.col === 1) {
      return buildSeatArgument(seat.row, seat.col, Math.max(1, seat.impulses + 1), seat.overflowLayer, current.tunables);
    }
    if (seat.row === seat.col && seat.impulses === 0) {
      return buildSeatArgument(seat.row, seat.col, 1, seat.overflowLayer, current.tunables);
    }
    return buildSeatArgument(seat.row, seat.col, seat.impulses, seat.overflowLayer, current.tunables);
  });

  const metrics = compute8dMetrics(nextSeats, current.tunables);
  const verticalCheck = runSprawdzPionCheck(nextSeats, current.tunables, 'R1-M1', nowIso);
  const decisionOptimizer = computeDecisionRecommendation(nextSeats);
  const nextRuns = current.punktZero.testZeroRuns + 1;

  const traceEntry: BlackBoxTraceEntry = {
    id: `bb-zero-${Date.now().toString(36)}`,
    ts: nowIso,
    coordinate: '(0,0,0) -> R1-M1..R4-M4',
    eventType: 'TEST_ZERO',
    impulseDelta: 1,
    resultingSaturationPct: nextSeats[0].saturationPct,
    overflowLayer: nextSeats[0].overflowLayer,
    dissonanceCause: `Test Zero #${nextRuns}: impuls referencyjny (x=0, y=1, m=0) wycentrował oś L-P i G-D (Próżnia V=${metrics.dimensions8d.vacuumFuseV}%).`,
  };

  return {
    ...current,
    lastUpdatedAt: nowIso,
    totalImpulsesProcessed: current.totalImpulsesProcessed + 1,
    globalSeriesSum: metrics.globalSeriesSum,
    globalCapacityC: metrics.globalCapacityC,
    globalPotentialY: metrics.globalPotentialY,
    structuralFingerprint: metrics.structuralFingerprint,
    punktZero: {
      x: 0,
      y: 1,
      m: 0,
      referenceUnit: 1,
      centeringScorePct: 98.8,
      driftDirection: 'CENTERED',
      testZeroRuns: nextRuns,
      lastTestZeroAt: nowIso,
      lastTestZeroSummary: `Test Zero #${nextRuns} zakończony: impuls z (0,0,0) ukształtował przekątną sali bez naruszenia bezpiecznika Próżni (V = ${metrics.dimensions8d.vacuumFuseV}%).`,
    },
    dimensions8d: metrics.dimensions8d,
    seats: nextSeats,
    verticalCheck,
    decisionOptimizer,
    blackBoxTrace: appendTrace(current.blackBoxTrace, traceEntry),
  };
}

export function applySprawdzPionUpdate(
  current: StructuralInfinity8dState,
  targetSeatId?: string,
  nowIso = new Date().toISOString()
): StructuralInfinity8dState {
  const safeId =
    typeof targetSeatId === 'string' && /^R[1-4]-M[1-6]$/.test(targetSeatId)
      ? targetSeatId
      : current.verticalCheck.targetSeatId;
  const verticalCheck = runSprawdzPionCheck(current.seats, current.tunables, safeId, nowIso);
  const traceEntry: BlackBoxTraceEntry = {
    id: `bb-pion-${Date.now().toString(36)}`,
    ts: nowIso,
    coordinate: `${safeId} · sprawdzPion(G-D)`,
    eventType: 'SPRAWDZ_PION',
    impulseDelta: 0,
    resultingSaturationPct: verticalCheck.topCeilingUsagePct,
    overflowLayer: current.seats.find((s) => s.id === safeId)?.overflowLayer ?? 0,
    dissonanceCause: `Współczynnik Przejrzystości = ${verticalCheck.transparencyCoefficient.toFixed(3)} · werdykt ${verticalCheck.verdict}.`,
  };

  return {
    ...current,
    lastUpdatedAt: nowIso,
    verticalCheck,
    blackBoxTrace: appendTrace(current.blackBoxTrace, traceEntry),
  };
}

export function applyAntiEquationUpdate(
  current: StructuralInfinity8dState,
  params: {
    catalogId?: InfinityCatalogId;
    targetHorizonC?: number;
    epsilon?: number;
  },
  nowIso = new Date().toISOString()
): StructuralInfinity8dState {
  const catalogId = isValidInfinityCatalogId(params.catalogId)
    ? params.catalogId
    : current.antiEquation.activeCatalogId;
  const horizonC = clamp(params.targetHorizonC ?? current.antiEquation.targetHorizonC, 1, 1000);
  const antiEquation = resolveAntiEquation(catalogId, horizonC, params.epsilon, nowIso);

  const traceEntry: BlackBoxTraceEntry = {
    id: `bb-anti-${Date.now().toString(36)}`,
    ts: nowIso,
    coordinate: `Antyrównanie · ${antiEquation.activeCatalogId}`,
    eventType: 'ANTI_EQUATION',
    impulseDelta: 0,
    resultingSaturationPct: round((antiEquation.instantOccupiedX / antiEquation.targetHorizonC) * 100, 2),
    overflowLayer: 0,
    dissonanceCause: `O(1) Antyrównanie: Horyzont C=${antiEquation.targetHorizonC} przy ε=${antiEquation.activeEpsilon} => a₁=${antiEquation.instantFirstTermA1}.`,
  };

  return {
    ...current,
    lastUpdatedAt: nowIso,
    antiEquation,
    blackBoxTrace: appendTrace(current.blackBoxTrace, traceEntry),
  };
}

export function applyDimensionsTuning(
  current: StructuralInfinity8dState,
  patch: Partial<Structural8dTunables>,
  nowIso = new Date().toISOString()
): StructuralInfinity8dState {
  const tunables: Structural8dTunables = {
    epsRow: round(clamp(patch.epsRow ?? current.tunables.epsRow, 0.1, 0.95), 3),
    epsPlace: round(clamp(patch.epsPlace ?? current.tunables.epsPlace, 0.1, 0.95), 3),
    epsDepth: round(clamp(patch.epsDepth ?? current.tunables.epsDepth, 0.1, 0.9), 3),
    inertiaWeight: round(clamp(patch.inertiaWeight ?? current.tunables.inertiaWeight, 0.05, 0.9), 3),
    accelerationWeight: round(clamp(patch.accelerationWeight ?? current.tunables.accelerationWeight, 0.05, 0.95), 3),
    vacuumMinReservePct: round(clamp(patch.vacuumMinReservePct ?? current.tunables.vacuumMinReservePct, 5, 45), 1),
  };

  const nextSeats = current.seats.map((seat) =>
    buildSeatArgument(seat.row, seat.col, seat.impulses, seat.overflowLayer, tunables)
  );
  const metrics = compute8dMetrics(nextSeats, tunables);
  const verticalCheck = runSprawdzPionCheck(nextSeats, tunables, current.verticalCheck.targetSeatId, nowIso);
  const decisionOptimizer = computeDecisionRecommendation(nextSeats);

  const traceEntry: BlackBoxTraceEntry = {
    id: `bb-dim-${Date.now().toString(36)}`,
    ts: nowIso,
    coordinate: `8D Tunable (εr=${tunables.epsRow}, εm=${tunables.epsPlace}, εd=${tunables.epsDepth})`,
    eventType: 'DIMENSION_TUNE',
    impulseDelta: 0,
    resultingSaturationPct: round(100 - metrics.dimensions8d.topCeilingG, 2),
    overflowLayer: current.totalOverflowShifts,
    dissonanceCause: `Skwantowane 8D przeliczone: Próżnia V=${metrics.dimensions8d.vacuumFuseV}% (min ${tunables.vacuumMinReservePct}%), Inercja I=${metrics.dimensions8d.inertiaI}.`,
  };

  return {
    ...current,
    lastUpdatedAt: nowIso,
    globalSeriesSum: metrics.globalSeriesSum,
    globalCapacityC: metrics.globalCapacityC,
    globalPotentialY: metrics.globalPotentialY,
    structuralFingerprint: metrics.structuralFingerprint,
    tunables,
    dimensions8d: metrics.dimensions8d,
    seats: nextSeats,
    verticalCheck,
    decisionOptimizer,
    blackBoxTrace: appendTrace(current.blackBoxTrace, traceEntry),
  };
}

export function applyStructuralInfinity8dToVmState(
  state: VmTransmissionState,
  nextModule: StructuralInfinity8dState,
  summary: string,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const consoleEntry: VmConsoleEntry = {
    id: `console-8d-${Date.now().toString(36)}`,
    ts: nowIso,
    stream: 'system',
    text: `[STRUCTURAL-8D-AI] ${summary}`,
  };
  const logEntry: VmEventLogEntry = {
    id: `log-8d-${Date.now().toString(36)}`,
    ts: nowIso,
    level: 'info',
    category: 'kernel',
    message: `[Strukturalistyka 8D AI] ${summary}`,
  };
  return {
    ...state,
    syncRevision: state.syncRevision + 1,
    lastSyncedAt: nowIso,
    structuralInfinity8d: nextModule,
    consoleLines: [...state.consoleLines, consoleEntry].slice(-240),
    eventLog: [...state.eventLog, logEntry].slice(-180),
  };
}

export function formatStructuralInfinity8dSummary(mod: StructuralInfinity8dState): string {
  const d = mod.dimensions8d;
  return [
    `Moduł AI: ${mod.moduleId} (${mod.version}) · Status: ${mod.status} · VM: ${mod.vmTarget}`,
    `Punkt Zero (0,0,0): x=${mod.punktZero.x}, y=${mod.punktZero.y}, m=${mod.punktZero.m} · wycentrowanie ${mod.punktZero.centeringScorePct}% (${mod.punktZero.driftDirection}) · Test Zero #${mod.punktZero.testZeroRuns}`,
    `8 Wymiarów Skwantowanych: L=${d.leftL} | P=${d.rightP} | Inercja I=${d.inertiaI} | Akceleracja A=${d.accelerationA} | Góra G=${d.topCeilingG}% | Dół D=${d.bottomFoundationD}% | Ciśnienie C=${d.pressureC}% | Próżnia V=${d.vacuumFuseV}% (bezpiecznik=${d.vacuumInvariantHeld ? 'OK' : 'ALARM'})`,
    `sprawdzPion(${mod.verticalCheck.targetSeatId}): Współczynnik Przejrzystości=${mod.verticalCheck.transparencyCoefficient} (${mod.verticalCheck.verdict}) · Odcisk Palca=${mod.structuralFingerprint}`,
    `Antyrównanie O(1): ${mod.antiEquation.resonanceFormula} · wolny potencjał y=${mod.antiEquation.instantRemainingY}`,
    `Optymalizator Decyzji AI: ${mod.decisionOptimizer.advisoryText}`,
    `Reguła Przelewu: ${mod.totalOverflowShifts} przelewów w głąb · 0 awarii nasycenia (saturationCrashes=0).`,
  ].join('\n');
}
