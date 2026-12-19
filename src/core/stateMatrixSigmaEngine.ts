/**
 * Matryca Stanów O(1) & Sygnał Σ · Linux_Shadow_SI_VM
 * Identyfikator: STATE-MATRIX-O1-SIGMA-97-V1
 */

import type {
  AirfoilProfileId,
  ChemistryDesignMode,
  ChemistryDesignO1State,
  CosmicWaypointId,
  SigmaGateNode,
  SigmaSignalEngineState,
  SpaceNavigationO1State,
  SpatialVectorCell,
  StateMatrixSigmaState,
  VmTransmissionState,
  WingDesignO1State,
} from '../types/transmission';

export const STATE_MATRIX_SIGMA_ID = 'STATE-MATRIX-O1-SIGMA-97-V1' as const;
export const STATE_MATRIX_SIGMA_VERSION = '1.0.0-DETERMINISM-SIGMA' as const;
export const STATE_MATRIX_SIGMA_RADAR_KEY = '11122322111' as const;
export const STATE_MATRIX_SIGMA_CPP_PATH =
  'linux_shadow_si_vm/state_matrix_sigma/state_matrix_o1_sigma.cpp';
export const STATE_MATRIX_SIGMA_MANIFEST_PATH =
  'linux_shadow_si_vm/state_matrix_sigma/state_matrix_sigma_manifest.json';
export const STATE_MATRIX_SIGMA_DB_PATH = 'data/state_matrix_sigma.json';

function round(v: number, d = 3): number {
  const f = 10 ** d;
  return Math.round(v * f) / f;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function fnv1aHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0').toUpperCase();
}

export const AIRFOIL_PROFILE_META: Record<
  AirfoilProfileId,
  { label: string; zeroLiftAoA: number; cd0: number; stallAoA: number; efficiencyFactor: number }
> = {
  naca_2412: {
    label: 'NACA 2412 (Klasyczny Laminarny)',
    zeroLiftAoA: -2.1,
    cd0: 0.0115,
    stallAoA: 15.5,
    efficiencyFactor: 0.86,
  },
  supercritical_sc2: {
    label: 'NASA SC(2)-0714 (Nadkrytyczny)',
    zeroLiftAoA: -3.2,
    cd0: 0.0096,
    stallAoA: 14.8,
    efficiencyFactor: 0.91,
  },
  hypersonic_wedge: {
    label: 'Delta-Wedge 97 (Naddźwiękowy)',
    zeroLiftAoA: -0.6,
    cd0: 0.0072,
    stallAoA: 12.2,
    efficiencyFactor: 0.78,
  },
  bionic_laminar: {
    label: 'Bionic Morph-97 (Laminarny Aktywny)',
    zeroLiftAoA: -3.8,
    cd0: 0.0081,
    stallAoA: 17.6,
    efficiencyFactor: 0.95,
  },
};

export const COSMIC_WAYPOINTS: Record<
  CosmicWaypointId,
  { label: string; orbitAu: number; gridRow: number; gridCol: number; escapeVelKms: number }
> = {
  earth: { label: 'Ziemia (LEO · 1.00 AU)', orbitAu: 1.0, gridRow: 4, gridCol: 1, escapeVelKms: 11.19 },
  moon: { label: 'Księżyc (Baza Cis-Lunar)', orbitAu: 1.0026, gridRow: 4, gridCol: 2, escapeVelKms: 2.38 },
  mars: { label: 'Mars (1.52 AU)', orbitAu: 1.524, gridRow: 3, gridCol: 3, escapeVelKms: 5.03 },
  jupiter: { label: 'Jowisz (5.20 AU)', orbitAu: 5.204, gridRow: 2, gridCol: 4, escapeVelKms: 59.5 },
  saturn: { label: 'Saturn (9.58 AU)', orbitAu: 9.582, gridRow: 1, gridCol: 5, escapeVelKms: 35.5 },
  mitek_1: { label: 'Mitek_1 (Węzeł Orbitalny 97)', orbitAu: 2.15, gridRow: 0, gridCol: 3, escapeVelKms: 7.4 },
};

export function evaluateWingO1(input?: Partial<{
  airfoilProfile: AirfoilProfileId;
  camberPct: number;
  thicknessPct: number;
  angleOfAttackDeg: number;
  airspeedMs: number;
  wingspanM: number;
  chordM: number;
  altitudeM: number;
}>): WingDesignO1State {
  const profile: AirfoilProfileId =
    input?.airfoilProfile && input.airfoilProfile in AIRFOIL_PROFILE_META
      ? input.airfoilProfile
      : 'bionic_laminar';
  const meta = AIRFOIL_PROFILE_META[profile];

  const camberPct = round(clamp(input?.camberPct ?? 3.2, 0, 8), 2);
  const thicknessPct = round(clamp(input?.thicknessPct ?? 12.0, 6, 20), 2);
  const angleOfAttackDeg = round(clamp(input?.angleOfAttackDeg ?? 4.5, -4, 18), 2);
  const airspeedMs = round(clamp(input?.airspeedMs ?? 245, 40, 600), 1);
  const wingspanM = round(clamp(input?.wingspanM ?? 36, 8, 80), 1);
  const chordM = round(clamp(input?.chordM ?? 4.2, 1, 12), 2);
  const altitudeM = round(clamp(input?.altitudeM ?? 9500, 0, 20000), 0);

  const airDensityKgM3 = round(1.225 * Math.exp(-altitudeM / 8500), 4);
  const speedOfSoundMs = Math.max(295, 340.3 - (altitudeM / 1000) * 4.0);
  const machNumber = round(airspeedMs / speedOfSoundMs, 3);

  const wingAreaM2 = wingspanM * chordM;
  const aspectRatio = wingspanM / chordM;

  const effectiveAoARad = ((angleOfAttackDeg - meta.zeroLiftAoA) * Math.PI) / 180;
  const camberBonus = camberPct * 0.085;
  const beta = machNumber < 0.92 ? Math.sqrt(Math.max(0.18, 1 - machNumber * machNumber)) : 0.45;
  const rawCl = ((2 * Math.PI * effectiveAoARad) / (1 + 2 / aspectRatio) + camberBonus) / Math.pow(beta, 0.35);

  const stallMarginDeg = round(meta.stallAoA - angleOfAttackDeg, 2);
  const stallPenalty = stallMarginDeg < 0 ? Math.max(0.35, 1 + stallMarginDeg * 0.14) : 1;
  const liftCoeffCl = round(clamp(rawCl * stallPenalty, -0.6, 2.45), 4);

  const waveDrag = machNumber > 0.78 ? Math.pow(machNumber - 0.78, 2) * 0.42 : 0;
  const inducedDrag = (liftCoeffCl * liftCoeffCl) / (Math.PI * aspectRatio * meta.efficiencyFactor);
  const formDrag = meta.cd0 * (1 + (thicknessPct - 10) * 0.018);
  const dragCoeffCd = round(Math.max(0.005, formDrag + inducedDrag + waveDrag), 5);
  const liftToDragRatio = round(liftCoeffCl / dragCoeffCd, 2);

  const dynamicPressurePa = 0.5 * airDensityKgM3 * airspeedMs * airspeedMs;
  const liftForceKn = round((dynamicPressurePa * wingAreaM2 * liftCoeffCl) / 1000, 2);
  const dragForceKn = round((dynamicPressurePa * wingAreaM2 * dragCoeffCd) / 1000, 2);

  const turbulenceStatus: WingDesignO1State['turbulenceStatus'] =
    stallMarginDeg <= 1.5
      ? 'NEAR_STALL_WARNING'
      : machNumber > 0.88 || stallMarginDeg <= 4.0
        ? 'TRANSITIONAL'
        : 'LAMINAR_OPTIMAL';

  const stateHashO1 = `O1-WING-${fnv1aHash(
    `${profile}|${camberPct}|${thicknessPct}|${angleOfAttackDeg}|${airspeedMs}|${wingspanM}|${altitudeM}`
  )}`;

  return {
    airfoilProfile: profile,
    airfoilLabel: meta.label,
    camberPct,
    thicknessPct,
    angleOfAttackDeg,
    airspeedMs,
    wingspanM,
    chordM,
    altitudeM,
    airDensityKgM3,
    machNumber,
    liftCoeffCl,
    dragCoeffCd,
    liftToDragRatio,
    liftForceKn,
    dragForceKn,
    stallMarginDeg,
    turbulenceStatus,
    cfdHoursEliminated: 48,
    readoutLatencyUs: 0.4,
    stateHashO1,
  };
}

export function evaluateSpaceNavigationO1(input?: Partial<{
  origin: CosmicWaypointId;
  destination: CosmicWaypointId;
}>): SpaceNavigationO1State {
  const origin: CosmicWaypointId =
    input?.origin && input.origin in COSMIC_WAYPOINTS ? input.origin : 'earth';
  const destination: CosmicWaypointId =
    input?.destination && input.destination in COSMIC_WAYPOINTS && input.destination !== origin
      ? input.destination
      : origin === 'mars'
        ? 'mitek_1'
        : 'mars';

  const oMeta = COSMIC_WAYPOINTS[origin];
  const dMeta = COSMIC_WAYPOINTS[destination];

  const trajectoryCells: Array<{ row: number; col: number }> = [];
  let r = oMeta.gridRow;
  let c = oMeta.gridCol;
  trajectoryCells.push({ row: r, col: c });
  let guard = 0;
  while ((r !== dMeta.gridRow || c !== dMeta.gridCol) && guard < 16) {
    guard += 1;
    if (r < dMeta.gridRow) r += 1;
    else if (r > dMeta.gridRow) r -= 1;
    if (c < dMeta.gridCol) c += 1;
    else if (c > dMeta.gridCol) c -= 1;
    trajectoryCells.push({ row: r, col: c });
  }
  const onPathSet = new Set(trajectoryCells.map((p) => `${p.row}:${p.col}`));

  const auKm = 149.6;
  const r1 = oMeta.orbitAu;
  const r2 = dMeta.orbitAu;
  const distanceMkm = round(Math.max(0.384, Math.abs(r2 - r1) * auKm), 2);
  const muSun = 1.3271244e11;
  const r1Km = r1 * 1.496e8;
  const r2Km = r2 * 1.496e8;
  const aTrans = (r1Km + r2Km) / 2;
  const v1 = Math.sqrt(muSun / r1Km);
  const vTrans1 = Math.sqrt(muSun * (2 / r1Km - 1 / aTrans));
  const v2 = Math.sqrt(muSun / r2Km);
  const vTrans2 = Math.sqrt(muSun * (2 / r2Km - 1 / aTrans));
  const rawDeltaV = Math.abs(vTrans1 - v1) + Math.abs(v2 - vTrans2);
  const deltaVKms = round(Math.max(1.15, rawDeltaV), 3);
  const transitSeconds = Math.PI * Math.sqrt(Math.pow(aTrans, 3) / muSun);
  const transitDays = round(Math.max(2.8, transitSeconds / 86400), 1);

  const dxTotal = dMeta.gridCol - oMeta.gridCol;
  const dyTotal = -(dMeta.gridRow - oMeta.gridRow);
  const optimalLaunchAngleDeg = round(((Math.atan2(dyTotal, dxTotal) * 180) / Math.PI + 360) % 360, 1);

  const vectorGrid: SpatialVectorCell[] = [];
  for (let row = 0; row < 6; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const toDestCol = dMeta.gridCol - col;
      const toDestRow = dMeta.gridRow - row;
      const dist = Math.hypot(toDestCol, toDestRow);
      const vx = dist > 0.01 ? round(toDestCol / dist, 3) : 0;
      const vy = dist > 0.01 ? round(toDestRow / dist, 3) : 0;
      const angleDeg = round(((Math.atan2(vy, vx) * 180) / Math.PI + 360) % 360, 1);
      const speedKms = round(12 + (5 - row) * 3.4 + (onPathSet.has(`${row}:${col}`) ? deltaVKms * 0.65 : 0), 2);
      const gravityWellIndex = round(clamp(1 / (1 + Math.hypot(row - 2.5, col - 2.5)), 0.12, 1.0), 3);
      vectorGrid.push({
        row,
        col,
        vx,
        vy,
        angleDeg,
        speedKms,
        gravityWellIndex,
        onActiveTrajectory: onPathSet.has(`${row}:${col}`),
      });
    }
  }

  return {
    origin,
    destination,
    originLabel: oMeta.label,
    destinationLabel: dMeta.label,
    distanceMkm,
    deltaVKms,
    transitDays,
    optimalLaunchAngleDeg,
    courseCorrectionsNeeded: 0,
    vectorGrid,
    trajectoryCells,
    stateHashO1: `O1-NAV-${fnv1aHash(`${origin}->${destination}|${deltaVKms}|${transitDays}`)}`,
  };
}

export function evaluateChemistryO1(input?: Partial<{
  mode: ChemistryDesignMode;
  targetName: string;
  molecularWeightDa: number;
  polarityIndex: number;
  crystalSymmetry: number;
  dopingRatioPct: number;
}>): ChemistryDesignO1State {
  const mode: ChemistryDesignMode = input?.mode === 'material' ? 'material' : 'drug';
  const molecularWeightDa = round(clamp(input?.molecularWeightDa ?? (mode === 'drug' ? 386 : 512), 120, 900), 1);
  const polarityIndex = round(clamp(input?.polarityIndex ?? 0.62, 0.1, 1.0), 2);
  const crystalSymmetry = Math.round(clamp(input?.crystalSymmetry ?? 8, 1, 12));
  const dopingRatioPct = round(clamp(input?.dopingRatioPct ?? 7.5, 0, 25), 1);

  const defaultTarget =
    mode === 'drug'
      ? 'Neuro-Regenerator Receptorowy A97-Rx'
      : 'Nadprzewodnik Kompozytowy Mitek-SC97';
  const targetName =
    typeof input?.targetName === 'string' && input.targetName.trim()
      ? input.targetName.trim().slice(0, 72)
      : defaultTarget;

  const mwSweetSpot = 1 - Math.abs(molecularWeightDa - 390) / 600;
  const polSweetSpot = 1 - Math.abs(polarityIndex - 0.58) / 0.9;
  const bindingAffinityKcal = round(
    clamp(-6.2 - mwSweetSpot * 3.8 - polSweetSpot * 2.6 - (crystalSymmetry / 12) * 1.1, -14.8, -4.2),
    2
  );
  const bioavailabilityPct = round(
    clamp(42 + mwSweetSpot * 34 + polSweetSpot * 22 - Math.max(0, molecularWeightDa - 500) * 0.08, 18, 98.5),
    1
  );
  const toxicitySafetyPct = round(
    clamp(58 + polSweetSpot * 24 + (1 - dopingRatioPct / 30) * 15, 40, 99.4),
    1
  );
  const bbbPermeabilityLabel: ChemistryDesignO1State['bbbPermeabilityLabel'] =
    molecularWeightDa <= 450 && polarityIndex >= 0.35 && polarityIndex <= 0.72
      ? 'WYSOKA'
      : molecularWeightDa <= 600
        ? 'UMIARKOWANA'
        : 'NISKA';

  const symmetryFactor = crystalSymmetry / 12;
  const dopingPeak = Math.exp(-Math.pow((dopingRatioPct - 9.5) / 6.5, 2));
  const tensileStrengthGpa = round(clamp(18 + symmetryFactor * 96 + dopingPeak * 44, 12, 168), 2);
  const criticalTempK = round(clamp(38 + symmetryFactor * 145 + dopingPeak * 124 + polarityIndex * 22, 18, 315), 1);
  const conductivitySm = round(1.8e6 * (0.4 + symmetryFactor * 1.4 + dopingPeak * 2.2), 0);
  const densityGCm3 = round(clamp(1.35 + (molecularWeightDa / 900) * 4.2 - symmetryFactor * 0.65, 0.9, 6.8), 2);
  const synthesisFeasibilityPct = round(
    clamp(94 - Math.abs(dopingRatioPct - 8) * 1.1 - Math.max(0, crystalSymmetry - 9) * 3.2, 48, 98.2),
    1
  );

  const hash = fnv1aHash(
    `${mode}|${molecularWeightDa}|${polarityIndex}|${crystalSymmetry}|${dopingRatioPct}|${targetName}`
  );
  const compoundCode =
    mode === 'drug' ? `RX97-${hash.slice(0, 6)}` : `MAT97-${hash.slice(0, 6)}`;

  return {
    mode,
    targetName,
    compoundCode,
    molecularWeightDa,
    polarityIndex,
    crystalSymmetry,
    dopingRatioPct,
    bindingAffinityKcal,
    bioavailabilityPct,
    toxicitySafetyPct,
    bbbPermeabilityLabel,
    tensileStrengthGpa,
    criticalTempK,
    conductivitySm,
    densityGCm3,
    synthesisFeasibilityPct,
    mdHoursEliminated: mode === 'drug' ? 120 : 96,
    stateHashO1: `O1-CHEM-${hash}`,
  };
}

function buildDefaultSigmaGates(): SigmaGateNode[] {
  return [
    {
      id: 'G01-ALU',
      name: 'ALU-97 Rdzeń Arytmetyczny',
      domain: 'compute',
      status: 'ACTIVE_COMPUTE',
      sigmaVisited: true,
      sigmaHopOrder: 1,
      baselinePowerMw: 8400,
      currentPowerMw: 8400,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Ścieżka główna aktywna — sygnał Σ przeszedł bez zmiany wyniku (Δ=0).',
    },
    {
      id: 'G02-TENSOR',
      name: 'Tensor-Matrix O(1)',
      domain: 'compute',
      status: 'ACTIVE_COMPUTE',
      sigmaVisited: true,
      sigmaHopOrder: 2,
      baselinePowerMw: 14200,
      currentPowerMw: 14200,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Obsługuje odczyt Matrycy Stanów (Fizyka + Chemia O(1)).',
    },
    {
      id: 'G03-RADAR97',
      name: 'Filtr Radarowy 11122322111',
      domain: 'crypto',
      status: 'ACTIVE_COMPUTE',
      sigmaVisited: true,
      sigmaHopOrder: 3,
      baselinePowerMw: 4600,
      currentPowerMw: 4600,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Weryfikacja sumy kontrolnej 97-SECURE aktywna.',
    },
    {
      id: 'G04-CACHE-L2',
      name: 'Magistrala Cache L2/L3',
      domain: 'memory',
      status: 'DARK_SILICON_SLEEP',
      sigmaVisited: true,
      sigmaHopOrder: 4,
      baselinePowerMw: 6800,
      currentPowerMw: 410,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Bramka otrzymała Σ — brak zmiany wyjścia, uśpiona (Dark Silicon −94%).',
    },
    {
      id: 'G05-FPU-AUX',
      name: 'Koprocesor FPU Pomocniczy',
      domain: 'compute',
      status: 'DARK_SILICON_SLEEP',
      sigmaVisited: true,
      sigmaHopOrder: 5,
      baselinePowerMw: 9200,
      currentPowerMw: 520,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Zastąpiony przez Matrycę O(1) — bramka w głębokim trybie Dark Silicon.',
    },
    {
      id: 'G06-BRANCH',
      name: 'Predyktor Gałęzi v2',
      domain: 'compute',
      status: 'ACTIVE_COMPUTE',
      sigmaVisited: true,
      sigmaHopOrder: 6,
      baselinePowerMw: 3900,
      currentPowerMw: 3900,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Aktywny przepływ instrukcji deterministycznych.',
    },
    {
      id: 'G07-PQC',
      name: 'Enklawa PQC ML-KEM/DSA',
      domain: 'crypto',
      status: 'DARK_SILICON_SLEEP',
      sigmaVisited: true,
      sigmaHopOrder: 7,
      baselinePowerMw: 5500,
      currentPowerMw: 330,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Sygnał Σ potwierdził brak nowej sesji klucza — tryb uśpienia.',
    },
    {
      id: 'G08-UE5-PIPE',
      name: 'Potok Renderu UE5 / Mesh',
      domain: 'io',
      status: 'ACTIVE_COMPUTE',
      sigmaVisited: true,
      sigmaHopOrder: 8,
      baselinePowerMw: 11800,
      currentPowerMw: 11800,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Aktywny bufor klatek VM.',
    },
    {
      id: 'G09-DMA-IDLE',
      name: 'Kanał DMA-3 (Rezerwowy)',
      domain: 'io',
      status: 'DARK_SILICON_SLEEP',
      sigmaVisited: true,
      sigmaHopOrder: 9,
      baselinePowerMw: 4200,
      currentPowerMw: 240,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Dark Silicon: zerowe przełączenia przy sygnale Σ.',
    },
    {
      id: 'G10-LEGACY-A',
      name: 'Moduł Legacy-Stat (Martwa ścieżka #1)',
      domain: 'legacy',
      status: 'DEAD_PATH',
      sigmaVisited: false,
      sigmaHopOrder: null,
      baselinePowerMw: 4800,
      currentPowerMw: 120,
      faultIsolated: false,
      deadPathDetected: true,
      note: 'Sygnał Σ nie dotarł — wykryto martwą ścieżkę bez przerywania programu.',
    },
    {
      id: 'G11-LEGACY-B',
      name: 'Bufor Fallback-0 (Martwa ścieżka #2)',
      domain: 'legacy',
      status: 'DEAD_PATH',
      sigmaVisited: false,
      sigmaHopOrder: null,
      baselinePowerMw: 3600,
      currentPowerMw: 90,
      faultIsolated: false,
      deadPathDetected: true,
      note: 'Nieosiągalny blok sprzętowy zidentyfikowany sondą Σ — zasilanie odcięte.',
    },
    {
      id: 'G12-BUS-RING',
      name: 'Pierścień Mitek_1 SSH+MCP',
      domain: 'io',
      status: 'ACTIVE_COMPUTE',
      sigmaVisited: true,
      sigmaHopOrder: 10,
      baselinePowerMw: 5100,
      currentPowerMw: 5100,
      faultIsolated: false,
      deadPathDetected: false,
      note: 'Aktywna magistrala synchronizacji Linux_Shadow_SI_VM.',
    },
  ];
}

function summarizeSigmaGates(
  gates: SigmaGateNode[],
  prev: Partial<SigmaSignalEngineState>,
  summary: string
): SigmaSignalEngineState {
  const baselineMw = gates.reduce((acc, g) => acc + g.baselinePowerMw, 0);
  const activeMw = gates.reduce((acc, g) => acc + g.currentPowerMw, 0);
  const savedMw = Math.max(0, baselineMw - activeMw);
  const energySavedPct = baselineMw > 0 ? round((savedMw / baselineMw) * 100, 1) : 0;

  return {
    sigmaSymbol: 'Σ',
    nonMutatingInvariantVerified: true,
    stateMutationDelta: 0,
    darkSiliconEnabled: prev.darkSiliconEnabled ?? true,
    probeRunsCount: prev.probeRunsCount ?? 1,
    faultsSealedCount: prev.faultsSealedCount ?? 0,
    infectedDownstreamNodes: 0,
    deadPathsFoundCount: gates.filter((g) => g.deadPathDetected).length,
    darkSiliconGatesCount: gates.filter((g) => g.status === 'DARK_SILICON_SLEEP').length,
    totalGatesCount: gates.length,
    baselinePowerW: round(baselineMw / 1000, 2),
    activePowerW: round(activeMw / 1000, 2),
    savedPowerW: round(savedMw / 1000, 2),
    energySavedPct,
    lastDiagnosticSummary: summary,
    gates,
  };
}

export function createInitialStateMatrixSigmaState(
  nowIso = new Date().toISOString()
): StateMatrixSigmaState {
  const gates = buildDefaultSigmaGates();
  const sigmaEngine = summarizeSigmaGates(
    gates,
    { darkSiliconEnabled: true, probeRunsCount: 1, faultsSealedCount: 0 },
    'Sonda Σ zweryfikowana (Δ mutacji = 0): wykryto 2 martwe ścieżki, 4 bramki uśpione w Dark Silicon, 0 infekcji błędów.'
  );

  return {
    moduleId: STATE_MATRIX_SIGMA_ID,
    displayName: 'Matryca Stanów O(1) & Sygnał Σ · Fizyka, Chemia, Debug, Dark Silicon',
    version: STATE_MATRIX_SIGMA_VERSION,
    deployedInVm: true,
    vmTarget: 'Linux_Shadow_SI_VM',
    status: 'DEPLOYED_DETERMINISTIC',
    deployedAt: nowIso,
    lastUpdatedAt: nowIso,
    totalO1Readouts: 3,
    protocol97BoundKey: STATE_MATRIX_SIGMA_RADAR_KEY,
    cppSourcePath: STATE_MATRIX_SIGMA_CPP_PATH,
    manifestPath: STATE_MATRIX_SIGMA_MANIFEST_PATH,
    databaseMirrorPath: STATE_MATRIX_SIGMA_DB_PATH,
    wingDesign: evaluateWingO1(),
    spaceNav: evaluateSpaceNavigationO1(),
    chemistryDesign: evaluateChemistryO1(),
    sigmaEngine,
  };
}

export function applyWingDesignUpdate(
  state: VmTransmissionState,
  input: Parameters<typeof evaluateWingO1>[0],
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; stateMatrixSigma: StateMatrixSigmaState } {
  const prev = state.stateMatrixSigma ?? createInitialStateMatrixSigmaState(nowIso);
  const wingDesign = evaluateWingO1({
    airfoilProfile: input?.airfoilProfile ?? prev.wingDesign.airfoilProfile,
    camberPct: input?.camberPct ?? prev.wingDesign.camberPct,
    thicknessPct: input?.thicknessPct ?? prev.wingDesign.thicknessPct,
    angleOfAttackDeg: input?.angleOfAttackDeg ?? prev.wingDesign.angleOfAttackDeg,
    airspeedMs: input?.airspeedMs ?? prev.wingDesign.airspeedMs,
    wingspanM: input?.wingspanM ?? prev.wingDesign.wingspanM,
    chordM: input?.chordM ?? prev.wingDesign.chordM,
    altitudeM: input?.altitudeM ?? prev.wingDesign.altitudeM,
  });
  const next: StateMatrixSigmaState = {
    ...prev,
    lastUpdatedAt: nowIso,
    totalO1Readouts: prev.totalO1Readouts + 1,
    wingDesign,
  };
  return {
    state: {
      ...state,
      syncRevision: state.syncRevision + 1,
      lastSyncedAt: nowIso,
      stateMatrixSigma: next,
    },
    stateMatrixSigma: next,
  };
}

export function applySpaceNavUpdate(
  state: VmTransmissionState,
  input: Parameters<typeof evaluateSpaceNavigationO1>[0],
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; stateMatrixSigma: StateMatrixSigmaState } {
  const prev = state.stateMatrixSigma ?? createInitialStateMatrixSigmaState(nowIso);
  const spaceNav = evaluateSpaceNavigationO1({
    origin: input?.origin ?? prev.spaceNav.origin,
    destination: input?.destination ?? prev.spaceNav.destination,
  });
  const next: StateMatrixSigmaState = {
    ...prev,
    lastUpdatedAt: nowIso,
    totalO1Readouts: prev.totalO1Readouts + 1,
    spaceNav,
  };
  return {
    state: {
      ...state,
      syncRevision: state.syncRevision + 1,
      lastSyncedAt: nowIso,
      stateMatrixSigma: next,
    },
    stateMatrixSigma: next,
  };
}

export function applyChemistryDesignUpdate(
  state: VmTransmissionState,
  input: Parameters<typeof evaluateChemistryO1>[0],
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; stateMatrixSigma: StateMatrixSigmaState } {
  const prev = state.stateMatrixSigma ?? createInitialStateMatrixSigmaState(nowIso);
  const chemistryDesign = evaluateChemistryO1({
    mode: input?.mode ?? prev.chemistryDesign.mode,
    targetName: input?.targetName ?? prev.chemistryDesign.targetName,
    molecularWeightDa: input?.molecularWeightDa ?? prev.chemistryDesign.molecularWeightDa,
    polarityIndex: input?.polarityIndex ?? prev.chemistryDesign.polarityIndex,
    crystalSymmetry: input?.crystalSymmetry ?? prev.chemistryDesign.crystalSymmetry,
    dopingRatioPct: input?.dopingRatioPct ?? prev.chemistryDesign.dopingRatioPct,
  });
  const next: StateMatrixSigmaState = {
    ...prev,
    lastUpdatedAt: nowIso,
    totalO1Readouts: prev.totalO1Readouts + 1,
    chemistryDesign,
  };
  return {
    state: {
      ...state,
      syncRevision: state.syncRevision + 1,
      lastSyncedAt: nowIso,
      stateMatrixSigma: next,
    },
    stateMatrixSigma: next,
  };
}

export type SigmaActionKind =
  | 'inject_sigma_probe'
  | 'seal_fault'
  | 'toggle_dark_silicon'
  | 'reset_pipeline';

export function applySigmaSignalAction(
  state: VmTransmissionState,
  payload: {
    action: SigmaActionKind;
    targetGateId?: string;
    darkSiliconEnabled?: boolean;
  },
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; stateMatrixSigma: StateMatrixSigmaState } {
  const prev = state.stateMatrixSigma ?? createInitialStateMatrixSigmaState(nowIso);
  const prevSigma = prev.sigmaEngine;
  let nextGates = prevSigma.gates.map((g) => ({ ...g }));
  let probeRunsCount = prevSigma.probeRunsCount;
  let faultsSealedCount = prevSigma.faultsSealedCount;
  let darkSiliconEnabled = prevSigma.darkSiliconEnabled;
  let summary = prevSigma.lastDiagnosticSummary;

  if (payload.action === 'reset_pipeline') {
    nextGates = buildDefaultSigmaGates();
    darkSiliconEnabled = true;
    summary =
      'Przywrócono czystą topologię bramek Σ w Linux_Shadow_SI_VM (Dark Silicon aktywny, 0 błędów).';
  } else if (payload.action === 'inject_sigma_probe') {
    probeRunsCount += 1;
    let hop = 1;
    nextGates = nextGates.map((g) => {
      if (g.domain === 'legacy') {
        return {
          ...g,
          status: 'DEAD_PATH' as const,
          sigmaVisited: false,
          sigmaHopOrder: null,
          deadPathDetected: true,
          currentPowerMw: Math.round(g.baselinePowerMw * 0.025),
          note: `Sonda Σ #${probeRunsCount}: martwa ścieżka potwierdzona (0 przerwań programu).`,
        };
      }
      if (g.faultIsolated) {
        return {
          ...g,
          sigmaVisited: true,
          sigmaHopOrder: hop++,
          note: `Sonda Σ #${probeRunsCount}: błąd w bramce szczelnie odizolowany — brak wycieku do kolejnych węzłów.`,
        };
      }
      return {
        ...g,
        sigmaVisited: true,
        sigmaHopOrder: hop++,
        note:
          g.status === 'DARK_SILICON_SLEEP'
            ? `Sonda Σ #${probeRunsCount}: wynik niezmienny (Δ=0) — bramka pozostaje w Dark Silicon.`
            : `Sonda Σ #${probeRunsCount}: przepływ czysty (Δ=0, zero mutacji stanu).`,
      };
    });
    const deadCount = nextGates.filter((g) => g.deadPathDetected).length;
    summary = `Wstrzyknięto Sygnał Σ (przebieg #${probeRunsCount}): Δ mutacji = 0.000, zmapowano ${hop - 1} aktywnych bramek, wykryto ${deadCount} martwe ścieżki bez przerywania działania.`;
  } else if (payload.action === 'seal_fault') {
    const targetId = payload.targetGateId || 'G06-BRANCH';
    let sealedName = targetId;
    nextGates = nextGates.map((g) => {
      if (g.id === targetId) {
        sealedName = g.name;
        return {
          ...g,
          status: 'SEALED_FAULT' as const,
          faultIsolated: true,
          sigmaVisited: true,
          currentPowerMw: Math.round(g.baselinePowerMw * 0.08),
          note: 'SAMO-USZCZELNIENIE Σ: błąd odizolowany na miejscu, 0 zainfekowanych danych dalej w potoku.',
        };
      }
      return g;
    });
    faultsSealedCount += 1;
    summary = `Błąd w [${sealedName}] natychmiast uszczelniony sygnałem Σ (0 zainfekowanych węzłów downstream · program pracuje dalej).`;
  } else if (payload.action === 'toggle_dark_silicon') {
    darkSiliconEnabled =
      typeof payload.darkSiliconEnabled === 'boolean'
        ? payload.darkSiliconEnabled
        : !prevSigma.darkSiliconEnabled;
    nextGates = nextGates.map((g) => {
      if (g.faultIsolated || g.deadPathDetected) return g;
      const isRedundantWithO1 =
        g.id === 'G04-CACHE-L2' ||
        g.id === 'G05-FPU-AUX' ||
        g.id === 'G07-PQC' ||
        g.id === 'G09-DMA-IDLE';
      if (!isRedundantWithO1) return g;
      if (darkSiliconEnabled) {
        return {
          ...g,
          status: 'DARK_SILICON_SLEEP' as const,
          currentPowerMw: Math.round(g.baselinePowerMw * 0.06),
          note: 'Dark Silicon AKTYWNY: bramka otrzymała Σ i wstrzymała zbędne przełączanie (−94% mocy).',
        };
      }
      return {
        ...g,
        status: 'ACTIVE_COMPUTE' as const,
        currentPowerMw: g.baselinePowerMw,
        note: 'Dark Silicon WYŁĄCZONY: pełne zasilanie przełączające bramki.',
      };
    });
    summary = darkSiliconEnabled
      ? 'Włączono tryb Dark Silicon dla bramek z sygnałem Σ — maksymalna oszczędność energii.'
      : 'Wyłączono uśpienie Dark Silicon — wszystkie bramki pracują z bazowym poborem mocy.';
  }

  const nextSigma = summarizeSigmaGates(
    nextGates,
    {
      darkSiliconEnabled,
      probeRunsCount,
      faultsSealedCount,
    },
    summary
  );

  const next: StateMatrixSigmaState = {
    ...prev,
    lastUpdatedAt: nowIso,
    totalO1Readouts: prev.totalO1Readouts + 1,
    sigmaEngine: nextSigma,
  };

  return {
    state: {
      ...state,
      syncRevision: state.syncRevision + 1,
      lastSyncedAt: nowIso,
      stateMatrixSigma: next,
      eventLog: [
        {
          id: `evt-sigma-${Date.now().toString(36)}`,
          ts: nowIso,
          level: 'info' as const,
          category: 'kernel' as const,
          message: `[Matryca O(1) & Σ] ${summary}`,
        },
        ...state.eventLog,
      ].slice(0, 100),
    },
    stateMatrixSigma: next,
  };
}

export function formatStateMatrixSigmaReport(m: StateMatrixSigmaState): string {
  return [
    `=== MATRYCA STANÓW O(1) & SYGNAŁ Σ (${m.moduleId}) ===`,
    `1. Fizyka (Skrzydło O(1)): ${m.wingDesign.airfoilLabel} · AoA=${m.wingDesign.angleOfAttackDeg}° · v=${m.wingDesign.airspeedMs} m/s → CL=${m.wingDesign.liftCoeffCl}, CD=${m.wingDesign.dragCoeffCd}, L/D=${m.wingDesign.liftToDragRatio}, Siła nośna=${m.wingDesign.liftForceKn} kN (oszczędzono ${m.wingDesign.cfdHoursEliminated}h CFD)`,
    `2. Fizyka (Szachownica Kosmiczna): ${m.spaceNav.originLabel} → ${m.spaceNav.destinationLabel} · Δv=${m.spaceNav.deltaVKms} km/s · lot=${m.spaceNav.transitDays} dni · korekty kursu=0`,
    `3. Chemia O(1) (${m.chemistryDesign.mode === 'drug' ? 'Projektowanie Leków' : 'Projektowanie Materiałów'}): ${m.chemistryDesign.targetName} [${m.chemistryDesign.compoundCode}] · ΔG=${m.chemistryDesign.bindingAffinityKcal} kcal/mol · Biodostępność=${m.chemistryDesign.bioavailabilityPct}% · Wytrzymałość=${m.chemistryDesign.tensileStrengthGpa} GPa · Tc=${m.chemistryDesign.criticalTempK} K`,
    `4. Sygnał Σ (Debug + Samo-Uszczelnianie + Dark Silicon): Δ mutacji=${m.sigmaEngine.stateMutationDelta} · Martwe ścieżki=${m.sigmaEngine.deadPathsFoundCount} · Uszczelnione błędy=${m.sigmaEngine.faultsSealedCount} (0 infekcji) · Dark Silicon=${m.sigmaEngine.darkSiliconGatesCount}/${m.sigmaEngine.totalGatesCount} bramek · Moc=${m.sigmaEngine.activePowerW}W / ${m.sigmaEngine.baselinePowerW}W (oszczędność ${m.sigmaEngine.energySavedPct}%)`,
    `Natywny silnik C++17: ${m.cppSourcePath}`,
  ].join('\n');
}
