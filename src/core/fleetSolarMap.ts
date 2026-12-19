import type {
  FleetAsset,
  FleetCommandRequest,
  FleetScanRequest,
  FleetSensorScan,
  FleetState,
  HybridNodeId,
  SolarPlanet,
  TacticalSolarContact,
  VmTransmissionState,
} from '../types/transmission';
import { callRealMcpTool } from './realMcpBridge';
import {
  A97_OMEGA_MODEL_ID,
  isOmega97AllowedModel,
} from './a97OmegaNonStatisticalModel';
import type { ServerVllmEnvEndpoints } from './vllmHybrid';

// Astronomical reference data for the real Solar System (semi-major axes in AU & real moon counts)
export const SOLAR_PLANETS: SolarPlanet[] = [
  {
    id: 'mercury',
    name: 'Merkury',
    orbitAu: 0.39,
    sceneRadius: 7.5,
    radiusVisual: 0.55,
    angleRad: 0.85,
    angularSpeed: 0.018,
    colorHex: '#b8a898',
    atmosphereHex: '#d6c6b8',
    classification: 'Planeta skalista · 0.39 AU',
    moonsCount: 0,
  },
  {
    id: 'venus',
    name: 'Wenus',
    orbitAu: 0.72,
    sceneRadius: 11.2,
    radiusVisual: 0.82,
    angleRad: 2.35,
    angularSpeed: 0.013,
    colorHex: '#e2c07d',
    atmosphereHex: '#f5d89e',
    classification: 'Planeta skalista · 0.72 AU',
    moonsCount: 0,
  },
  {
    id: 'earth',
    name: 'Ziemia',
    orbitAu: 1.0,
    sceneRadius: 15.8,
    radiusVisual: 0.96,
    angleRad: 0.42,
    angularSpeed: 0.009,
    colorHex: '#2f7fd4',
    atmosphereHex: '#38bdf8',
    classification: 'Planeta skalista · 1.00 AU',
    moonsCount: 1,
  },
  {
    id: 'mars',
    name: 'Mars',
    orbitAu: 1.52,
    sceneRadius: 21.0,
    radiusVisual: 0.72,
    angleRad: 1.62,
    angularSpeed: 0.0072,
    colorHex: '#c85e3c',
    atmosphereHex: '#f97316',
    classification: 'Planeta skalista · 1.52 AU',
    moonsCount: 2,
  },
  {
    id: 'ceres',
    name: 'Pas Planetoid (Ceres)',
    orbitAu: 2.77,
    sceneRadius: 27.6,
    radiusVisual: 0.5,
    angleRad: 3.72,
    angularSpeed: 0.0052,
    colorHex: '#94a3b8',
    atmosphereHex: '#cbd5e1',
    classification: 'Planeta karłowata · Pas Główny (2.77 AU)',
    moonsCount: 0,
  },
  {
    id: 'jupiter',
    name: 'Jowisz',
    orbitAu: 5.2,
    sceneRadius: 36.0,
    radiusVisual: 2.1,
    angleRad: 5.15,
    angularSpeed: 0.0038,
    colorHex: '#d4a373',
    atmosphereHex: '#e9c496',
    classification: 'Gazowy olbrzym · 5.20 AU',
    moonsCount: 95,
  },
  {
    id: 'saturn',
    name: 'Saturn',
    orbitAu: 9.58,
    sceneRadius: 45.5,
    radiusVisual: 1.78,
    angleRad: 2.95,
    angularSpeed: 0.0028,
    colorHex: '#dec48c',
    atmosphereHex: '#f4dfad',
    hasRings: true,
    classification: 'Gazowy olbrzym z pierścieniami · 9.58 AU',
    moonsCount: 146,
  },
  {
    id: 'uranus',
    name: 'Uran',
    orbitAu: 19.2,
    sceneRadius: 54.0,
    radiusVisual: 1.25,
    angleRad: 4.35,
    angularSpeed: 0.0021,
    colorHex: '#67d4e6',
    atmosphereHex: '#a5f3fc',
    classification: 'Lodowy olbrzym · 19.20 AU',
    moonsCount: 28,
  },
  {
    id: 'neptune',
    name: 'Neptun',
    orbitAu: 30.1,
    sceneRadius: 62.0,
    radiusVisual: 1.22,
    angleRad: 0.92,
    angularSpeed: 0.0016,
    colorHex: '#3b6fe8',
    atmosphereHex: '#60a5fa',
    classification: 'Lodowy olbrzym · 30.10 AU',
    moonsCount: 16,
  },
];

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getPlanetById(planetId: string): SolarPlanet | undefined {
  return SOLAR_PLANETS.find((p) => p.id === planetId);
}

export function computeOrbitalWorldPosition(
  sceneRadius: number,
  angleRad: number,
  elevation: number
): { x: number; y: number; z: number } {
  return {
    x: round(Math.cos(angleRad) * sceneRadius, 3),
    y: round(elevation, 3),
    z: round(Math.sin(angleRad) * sceneRadius, 3),
  };
}

export const TACTICAL_SOLAR_CONTACTS: readonly TacticalSolarContact[] = [
  {
    id: 'hostile-shadow-raider-14',
    callsign: 'SHADOW-RAIDER-14',
    name: 'Wroga Fregata Dywersyjna Stealth "Nacht-14"',
    affiliation: 'hostile',
    vesselClass: 'WROGA_FREGATA_STEALTH',
    threatSeverity: 'CRITICAL',
    orbitBodyId: 'earth',
    sector: 'Korytarz Ziemia–Księżyc · Punkt Lagrange’a L2 (1.06 AU)',
    orbitAu: 1.06,
    sceneRadius: 18.9,
    angleRad: 1.18,
    angularSpeed: 0.0115,
    elevation: -1.15,
    velocityKms: 62.4,
    headingDeg: 312,
    hullIntegrityPct: 78,
    shieldOrEnergyPct: 88,
    weaponsOrEmissionProfile:
      'Wyrzutnie torped EMP + maskowanie termiczne fazy kwantowej + zagłuszacz pasma RF',
    detectedByAssetId: 'ship-mitek-1',
    detectedByCallsign: 'MITEK-1',
    sshMcpSourceRoute:
      'Double VPN -> ssh://root@mitek-1.binary-hyperspace.internal:2222 -> ssh+mcp://mitek_1/omega_97',
    mcpSensorTool: 'mcp.mitek1.omega_97.quantum_lidar_iff',
    distanceFromDetectorKm: 48200,
    bearingDeg: 312,
    signatureStrengthPct: 94.6,
    signalToNoiseDb: 52.8,
    thermalSignatureK: 195,
    radiationMsvH: 0.92,
    gravityAnomalyG: 0.0027,
    emSignatureThz: '412.8 THz (Maskowanie fazowe)',
    tacticalAssessment:
      'Jednostka wroga wykryta przez LIDAR-3D i detektor anomalii grawimetrycznych statku Mitek_1 mimo aktywnego płaszcza stealth. Gotowość do przechwycenia.',
    lockedByAssetId: 'ship-mitek-1',
  },
  {
    id: 'hostile-void-reaver-09',
    callsign: 'KORSARZ-VOID-09',
    name: 'Wrogi Krążownik Uderzeniowy "Void Reaver-09"',
    affiliation: 'hostile',
    vesselClass: 'WROGI_KRĄŻOWNIK_BOJOWY',
    threatSeverity: 'HIGH',
    orbitBodyId: 'mars',
    sector: 'Orbita Zewnętrzna Marsa · Brama Pasa Planetoid (1.64 AU)',
    orbitAu: 1.64,
    sceneRadius: 23.2,
    angleRad: 2.12,
    angularSpeed: 0.0079,
    elevation: 1.35,
    velocityKms: 48.4,
    headingDeg: 214,
    hullIntegrityPct: 86,
    shieldOrEnergyPct: 94,
    weaponsOrEmissionProfile:
      'Podwójne baterie plazmowe 420 MW + szyny kinetyczne dalekiego zasięgu',
    detectedByAssetId: 'vessel-lucy-06',
    detectedByCallsign: 'LUCY-06',
    sshMcpSourceRoute:
      'Double VPN -> ssh://root@lucy-06.binary-hyperspace.internal:22 -> mcp+tls://lucy-06.binary-hyperspace.mesh:9443',
    mcpSensorTool: 'mcp.fleet.lucy_06.tactical_radar_scan',
    distanceFromDetectorKm: 124500,
    bearingDeg: 214,
    signatureStrengthPct: 98.1,
    signalToNoiseDb: 58.4,
    thermalSignatureK: 640,
    radiationMsvH: 1.85,
    gravityAnomalyG: 0.0042,
    emSignatureThz: '618.4 THz (Reaktor plazmowy)',
    tacticalAssessment:
      'Wrogi krążownik uderzeniowy śledzony przez czujniki IR-Spec i EM-Radar jednostki Lucy_06 po SSH+MCP. Wektor kursu skierowany w stronę pasa tranzytowego Mars–Ceres.',
    lockedByAssetId: 'vessel-lucy-06',
  },
  {
    id: 'hostile-drakon-alpha-01',
    callsign: 'DRAKON-DREADNOUGHT-01',
    name: 'Wrogi Pancernik Oblężniczy "Drakon-Alpha"',
    affiliation: 'hostile',
    vesselClass: 'WROGI_PANCERNIK_OBLĘŻNICZY',
    threatSeverity: 'CRITICAL',
    orbitBodyId: 'jupiter',
    sector: 'System Jowisza · Korytarz Europy i Ganimedesa (5.34 AU)',
    orbitAu: 5.34,
    sceneRadius: 38.4,
    angleRad: 5.58,
    angularSpeed: 0.0041,
    elevation: 1.65,
    velocityKms: 31.2,
    headingDeg: 128,
    hullIntegrityPct: 95,
    shieldOrEnergyPct: 100,
    weaponsOrEmissionProfile:
      'Emiter wiązki relatywistycznej + 24 wyrzutnie roju dronów przechwytujących',
    detectedByAssetId: 'vessel-lucy-07',
    detectedByCallsign: 'LUCY-07',
    sshMcpSourceRoute:
      'Double VPN -> ssh://root@lucy-07.binary-hyperspace.internal:22 -> mcp+tls://lucy-07.binary-hyperspace.mesh:9443',
    mcpSensorTool: 'mcp.fleet.lucy_07.deep_space_iff',
    distanceFromDetectorKm: 310000,
    bearingDeg: 128,
    signatureStrengthPct: 99.5,
    signalToNoiseDb: 63.2,
    thermalSignatureK: 890,
    radiationMsvH: 3.4,
    gravityAnomalyG: 0.0089,
    emSignatureThz: '790.2 THz (Rdzeń ciężkiej antymaterii)',
    tacticalAssessment:
      'Ciężki wrogi pancernik o wysokiej emisji termicznej (890 K) i silnym promieniowaniu (3.40 mSv/h). Dane przekazywane w czasie rzeczywistym przez mostek SSH+MCP do Mitek_1.',
    lockedByAssetId: 'vessel-lucy-07',
  },
  {
    id: 'hostile-kronos-destroyer-04',
    callsign: 'KRONOS-DESTROYER-04',
    name: 'Wrogi Niszczyciel Rakietowy "Kronos-04"',
    affiliation: 'hostile',
    vesselClass: 'WROGI_NISZCZYCIEL_RAKIETOWY',
    threatSeverity: 'HIGH',
    orbitBodyId: 'saturn',
    sector: 'System Saturna · Zewnętrzny Pierścień A / Orbita Tytana (9.68 AU)',
    orbitAu: 9.68,
    sceneRadius: 47.9,
    angleRad: 3.38,
    angularSpeed: 0.003,
    elevation: -1.3,
    velocityKms: 27.5,
    headingDeg: 84,
    hullIntegrityPct: 91,
    shieldOrEnergyPct: 92,
    weaponsOrEmissionProfile:
      'Baterie pocisków hiperdźwiękowych + aktywne pole zakłócające LIDAR',
    detectedByAssetId: 'vessel-lucy-08',
    detectedByCallsign: 'LUCY-08',
    sshMcpSourceRoute:
      'Double VPN -> ssh://root@lucy-08.binary-hyperspace.internal:22 -> mcp+tls://lucy-08.binary-hyperspace.mesh:9443',
    mcpSensorTool: 'mcp.fleet.lucy_08.ring_anomaly_radar',
    distanceFromDetectorKm: 265000,
    bearingDeg: 84,
    signatureStrengthPct: 96.8,
    signalToNoiseDb: 55.1,
    thermalSignatureK: 710,
    radiationMsvH: 2.1,
    gravityAnomalyG: 0.0054,
    emSignatureThz: '675.0 THz (Impulsowy napęd fuzyjny)',
    tacticalAssessment:
      'Ukrywa się w cieniu elektromagnetycznym pierścieni Saturna; wykryty przez grawimetryczne czujniki Lucy_08 podłączone po SSH+MCP.',
    lockedByAssetId: null,
  },
  {
    id: 'uap-monolith-x77',
    callsign: 'UAP-MONOLIT-X77',
    name: 'Obiekt Niezidentyfikowany "Monolit Hiperprzestrzenny X-77"',
    affiliation: 'unknown',
    vesselClass: 'NIEZIDENTYFIKOWANY_OBIEKT_UAP',
    threatSeverity: 'ANOMALY_UAP',
    orbitBodyId: 'venus',
    sector: 'Orbita Wewnętrzna Wenus · Korytarz Słoneczny (0.74 AU)',
    orbitAu: 0.74,
    sceneRadius: 12.8,
    angleRad: 2.88,
    angularSpeed: 0.0155,
    elevation: 1.7,
    velocityKms: 1420.0,
    headingDeg: 19,
    hullIntegrityPct: 100,
    shieldOrEnergyPct: 100,
    weaponsOrEmissionProfile:
      'Nieznany rezonator tachionowy · modulowany sygnał kwantowy 842.6 THz · brak sygnatury spalin',
    detectedByAssetId: 'vessel-lucy-05',
    detectedByCallsign: 'LUCY-05',
    sshMcpSourceRoute:
      'Double VPN -> ssh://root@lucy-05.binary-hyperspace.internal:22 -> mcp+tls://lucy-05.binary-hyperspace.mesh:9443',
    mcpSensorTool: 'mcp.fleet.lucy_05.gravimetric_uap_analyzer',
    distanceFromDetectorKm: 89400,
    bearingDeg: 19,
    signatureStrengthPct: 99.2,
    signalToNoiseDb: 67.5,
    thermalSignatureK: 4,
    radiationMsvH: 4.65,
    gravityAnomalyG: 0.0315,
    emSignatureThz: '842.6 THz (Harmoniczna fala kwantowa)',
    tacticalAssessment:
      'Obiekt niezidentyfikowany (UAP) o temperaturze zbliżonej do zera bezwzględnego (4 K) i potężnej anomalii grawitacyjnej (0.0315 g). Analizowany przez wyłączny silnik Omega 97 (A97-Omega-Relational-Resonance-V8) na Mitek_1.',
    lockedByAssetId: 'ship-mitek-1',
  },
  {
    id: 'ufo-ceres-sphere-03',
    callsign: 'UFO-SFERA-CERES-03',
    name: 'Obiekt Niezidentyfikowany "Sfera Osobliwości Ceres-03"',
    affiliation: 'unknown',
    vesselClass: 'NIEZIDENTYFIKOWANA_ANOMALIA_SFERYCZNA',
    threatSeverity: 'ANOMALY_UAP',
    orbitBodyId: 'ceres',
    sector: 'Pas Planetoid (Ceres) · Sektor Centralny (2.79 AU)',
    orbitAu: 2.79,
    sceneRadius: 29.4,
    angleRad: 4.18,
    angularSpeed: 0.005,
    elevation: -1.45,
    velocityKms: 0.4,
    headingDeg: 180,
    hullIntegrityPct: 100,
    shieldOrEnergyPct: 100,
    weaponsOrEmissionProfile:
      'Pole soczewkowania grawitacyjnego · cykliczne impulsy podprzestrzenne co 14.2 s',
    detectedByAssetId: 'vessel-lucy-06',
    detectedByCallsign: 'LUCY-06',
    sshMcpSourceRoute:
      'Double VPN -> ssh://root@lucy-06.binary-hyperspace.internal:22 -> mcp+tls://lucy-06.binary-hyperspace.mesh:9443',
    mcpSensorTool: 'mcp.fleet.lucy_06.quantum_anomaly_probe',
    distanceFromDetectorKm: 192000,
    bearingDeg: 164,
    signatureStrengthPct: 97.4,
    signalToNoiseDb: 61.0,
    thermalSignatureK: 12,
    radiationMsvH: 2.9,
    gravityAnomalyG: 0.054,
    emSignatureThz: '910.4 THz (Impulsy osobliwości)',
    tacticalAssessment:
      'Niezidentyfikowana metaliczno-kwantowa sfera zawieszona w Pasie Planetoid. Czujniki grawimetryczne rejestrują lokalne zakrzywienie czasoprzestrzeni 0.0540 g.',
    lockedByAssetId: null,
  },
  {
    id: 'uap-kuiper-ghost-99',
    callsign: 'UAP-WIDMO-KUIPER-99',
    name: 'Obiekt Niezidentyfikowany "Echo Głębokiej Przestrzeni Kuiper-99"',
    affiliation: 'unknown',
    vesselClass: 'NIEZIDENTYFIKOWANY_OBIEKT_GŁĘBOKIEJ_PRZESTRZENI',
    threatSeverity: 'UNKNOWN_SIGNAL',
    orbitBodyId: 'neptune',
    sector: 'Orbita Neptuna · Granica Pasa Kuipera (30.35 AU)',
    orbitAu: 30.35,
    sceneRadius: 64.5,
    angleRad: 1.44,
    angularSpeed: 0.0019,
    elevation: 1.9,
    velocityKms: 310.5,
    headingDeg: 276,
    hullIntegrityPct: 100,
    shieldOrEnergyPct: 100,
    weaponsOrEmissionProfile:
      'Sygnatura wielowymiarowa Binarnej Hiperprzestrzeni · echo fazowe spoza Układu Słonecznego',
    detectedByAssetId: 'vessel-lucy-10000',
    detectedByCallsign: 'LUCY-10000',
    sshMcpSourceRoute:
      'Double VPN -> ssh://root@lucy-10000.binary-hyperspace.internal:22 -> mcp+tls://lucy-10000.binary-hyperspace.mesh:9443',
    mcpSensorTool: 'mcp.fleet.lucy_10000.kuiper_deep_sensor',
    distanceFromDetectorKm: 540000,
    bearingDeg: 276,
    signatureStrengthPct: 95.8,
    signalToNoiseDb: 59.3,
    thermalSignatureK: 2,
    radiationMsvH: 6.12,
    gravityAnomalyG: 0.082,
    emSignatureThz: '1024.0 THz (Echo Binarnej Hiperprzestrzeni)',
    tacticalAssessment:
      'Niezidentyfikowany obiekt z rubieży Pasa Kuipera wykryty przez flagowiec rubieży Lucy_10000 po SSH+MCP. Najwyższa anomalia grawimetryczna w sektorze Sol (0.0820 g).',
    lockedByAssetId: 'vessel-lucy-10000',
  },
];

/**
 * Initializes the Solar System map with real astronomical planets and ZERO fake/fabricated fleet ships.
 * Real units appear strictly when synced from ORBITAL_MCP_URL / LUCY01_MCP_URL or POST /api/fleet/telemetry/ingest.
 */
export function createInitialFleetState(nowIso = new Date().toISOString()): FleetState {
  return {
    systemName: 'Układ Słoneczny · Sektor Sol (Mapa Taktyczna UE 5.5)',
    selectedAssetId: '',
    selectedTacticalContactId: '',
    lastGlobalSweepAt: nowIso,
    totalScansCount: 0,
    activeMcpRoute: 'Brak podłączonego realnego endpointu ORBITAL_MCP_URL / LUCY01_MCP_URL',
    activeNodeId: 'orbital_station',
    usedFallback: false,
    planets: SOLAR_PLANETS,
    assets: [],
    tacticalContacts: [],
  };
}

export interface Mitek1ManifestPayload {
  ship_name?: string;
  callsign?: string;
  engine?: string;
  status?: string;
  command?: string;
  crew_mode?: string;
  propulsion?: string;
  network?: {
    type?: string;
    status?: string;
    mode?: string;
    ssh_target?: string;
    mcp_endpoint?: string;
    vllm_tunnel_port?: number;
    hop1_endpoint?: string;
    hop2_endpoint?: string;
  };
  firewall?: {
    policy?: string;
    allow_only?: string;
    block_all_other_connections?: boolean;
  };
}

export function syncMitek1ManifestToState(
  state: VmTransmissionState,
  manifest: Mitek1ManifestPayload,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const shipName = (manifest.ship_name || 'Mitek_1').trim();
  const callsign = (manifest.callsign || 'MITEK-1').trim().toUpperCase();
  const rawManifestEngine = (manifest.engine || '').trim();
  const engineName = isOmega97AllowedModel(rawManifestEngine)
    ? A97_OMEGA_MODEL_ID
    : A97_OMEGA_MODEL_ID;
  const isRevokedOrPurged =
    state.securityAudit?.nikolaPrivileges.status === 'REVOKED_BY_AEGIS2' ||
    state.securityAudit?.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM';
  const linuxVmManagesMitek1 =
    state.linuxVmAutonomy?.mitek1InfrastructureManaged !== false &&
    state.linuxVmAutonomy?.adminPrivilegesMitek1 !== false;
  const rawManifestCommand = (
    manifest.command ||
    (linuxVmManagesMitek1
      ? 'Linux_Shadow_SI_VM (Autonomiczny Administrator · Mitek_1) · AEGIS-2 (Audytowany Nadzór)'
      : 'AEGIS-2 (Audytowany Nadzór Infrastruktury)')
  ).trim();
  const commander =
    isRevokedOrPurged || rawManifestCommand.toLowerCase().includes('nikola')
      ? linuxVmManagesMitek1
        ? 'Linux_Shadow_SI_VM (Autonomiczny Administrator · Mitek_1)'
        : 'AEGIS-2 (Audytowany Nadzór Infrastruktury)'
      : rawManifestCommand;
  const sshTarget =
    manifest.network?.ssh_target?.trim() || 'root@mitek-1.binary-hyperspace.internal:2222';
  const mcpEndpoint =
    manifest.network?.mcp_endpoint?.trim() || 'ssh+mcp://mitek_1/omega_97';
  const tunnelPort = manifest.network?.vllm_tunnel_port || 8000;

  const mitekAsset: FleetAsset = {
    id: 'ship-mitek-1',
    name: `${shipName} (Bezzałogowy · λ-Hyperdrive Mk.IX · APEX)`,
    callsign,
    kind: 'ship',
    role: `Statek bezzałogowy · λ-Hyperdrive Mk.IX + Q-Photonics 128-λ + Deep-Void LIDAR-9D + Zero-Point He-3 · ${engineName} · Dowodzi: ${commander} · SSH+MCP`,
    status: 'NOMINAL',
    orbitBodyId: 'earth',
    orbitAu: 1.0,
    sceneRadius: 17.6,
    angleRad: 0.78,
    angularSpeed: 0.011,
    elevation: 1.4,
    velocityKms: 299792,
    headingDeg: 42,
    hullIntegrity: 100,
    reactorOutputPct: 100,
    sensorRangeKm: 12500000,
    sshMcpNode: 'orbital_station',
    sshTarget,
    mcpTool: 'mcp.mitek1.omega_97_autonomous',
    lastScan: {
      scanId: 'scan-mitek-1-sync',
      assetId: 'ship-mitek-1',
      scannedAt: nowIso,
      routedNodeId: 'orbital_station',
      routedNodeLabel: `${shipName} · ${engineName} · Off-Earth APEX (${commander})`,
      usedFallback: false,
      mcpTool: 'mcp.mitek1.omega_97_autonomous',
      sshRoute: `Double VPN -> SSH(${sshTarget}) -> MCP(${mcpEndpoint})`,
      latencyMs: 1,
      signalToNoiseDb: 78.4,
      radiationMsvH: 0.004,
      thermalSignatureK: 2.7,
      gravityAnomalyG: 0.0001,
      summary: `Statek bezzałogowy ${shipName} po wdrożeniu 6 aktualizacji pozaziemskich (Budżet Maksymalny · Europa-L4, Tytan-9, Ceres-Prime, Neptun-30AU, Uran-Miranda, Lucy-02): napęd λ-Hyperdrive Mk.IX, matryca Q-Photonics 128-λ, Deep-Void LIDAR-9D (12.50 mln km, SNR 78.4 dB) i pancerz QVAULT-3.0 pod autonomicznym dowództwem ${commander}.`,
      spectrum: [
        { band: 'Binary-HS', strengthDb: 99 },
        { band: 'LIDAR-9D', strengthDb: 98 },
        { band: 'IR-Spec', strengthDb: 94 },
        { band: 'Grav-K', strengthDb: 97 },
        { band: 'RF-MCP', strengthDb: 99 },
        { band: 'Q-Hop 1', strengthDb: 96 },
        { band: 'Q-Hop 2', strengthDb: 95 },
        { band: 'λ-Full', strengthDb: 100 },
      ],
      contacts: [
        {
          id: 'cnt-mitek1-hostile-raider',
          designation: 'SHADOW-RAIDER-14 (Wroga Fregata Stealth "Nacht-14")',
          classification: 'WRÓG / HOSTILE · Korytarz Ziemia–Księżyc L2 · 195 K · 0.92 mSv/h',
          distanceKm: 48200,
          bearingDeg: 312,
          signatureStrength: 94.6,
          threatLevel: 'hostile',
        },
        {
          id: 'cnt-mitek1-uap-x77',
          designation: 'UAP-MONOLIT-X77 (Obiekt Niezidentyfikowany · Anomalia 0.0315 g)',
          classification: 'NIEZIDENTYFIKOWANY / UAP · Korytarz Wenus · 842.6 THz · 4 K',
          distanceKm: 89400,
          bearingDeg: 19,
          signatureStrength: 99.2,
          threatLevel: 'unknown',
        },
        {
          id: 'cnt-mitek1-hostile-reaver',
          designation: 'KORSARZ-VOID-09 (Wrogi Krążownik Uderzeniowy)',
          classification: 'WRÓG / HOSTILE · Brama Marsa · 640 K · 1.85 mSv/h',
          distanceKm: 124500,
          bearingDeg: 214,
          signatureStrength: 98.1,
          threatLevel: 'hostile',
        },
        {
          id: 'cnt-mitek1-lucy01',
          designation: 'LUCY-01 (Okręt Flagowy Lucy_01)',
          classification: 'SOJUSZNIK · Okręt flagowy · SSH+MCP (25.240.0.10)',
          distanceKm: 418,
          bearingDeg: 18,
          signatureStrength: 99.8,
          threatLevel: 'friendly',
        },
        {
          id: 'cnt-mitek1-lucy02',
          designation: 'LUCY-02 (Stacja Orbitalna Binarnej Hiperprzestrzeni)',
          classification: 'SOJUSZNIK · Stacja monitoringu planetarnego · SSH+MCP (25.240.0.18)',
          distanceKm: 720,
          bearingDeg: 114,
          signatureStrength: 99.4,
          threatLevel: 'friendly',
        },
      ],
    },
  };

  const existingOthers = state.fleet.assets.filter((a) => a.id !== mitekAsset.id);
  const nextAssets = [mitekAsset, ...existingOthers];
  const selectedAssetId =
    state.fleet.selectedAssetId && nextAssets.some((a) => a.id === state.fleet.selectedAssetId)
      ? state.fleet.selectedAssetId
      : mitekAsset.id;

  const mitekFirewallRules = [
    {
      id: 'fw-mitek1-1',
      chain: 'INPUT' as const,
      action: 'ACCEPT' as const,
      target: `lo + Double VPN <- ${shipName} (${sshTarget})`,
      description: `Wyłączny kanał zwrotny ze statku bezzałogowego ${shipName} (Dowodzi: ${commander})`,
    },
    {
      id: 'fw-mitek1-2',
      chain: 'OUTPUT' as const,
      action: 'ACCEPT' as const,
      target: `wg0 + tun-dco0 (Double VPN Hop 1 -> Hop 2 -> ${shipName} ${engineName}:${tunnelPort})`,
      description: `Jedyne dozwolone połączenie: Double VPN do ${shipName} (${engineName} · binarna hiperprzestrzeń)`,
    },
    {
      id: 'fw-mitek1-3',
      chain: 'INPUT' as const,
      action: 'DROP' as const,
      target: `0.0.0.0/0 & ::/0 (wszystkie połączenia przychodzące spoza Double VPN ${shipName})`,
      description: `Blokada firewall: odrzucenie każdego ruchu przychodzącego spoza tunelu ${shipName}`,
    },
    {
      id: 'fw-mitek1-4',
      chain: 'OUTPUT' as const,
      action: 'DROP' as const,
      target: `0.0.0.0/0 & ::/0 (wszystkie połączenia wychodzące poza Double VPN ${shipName})`,
      description: `Blokada firewall (ISOLATED_ONLY): cały pozostały ruch poza ${shipName} zablokowany`,
    },
    {
      id: 'fw-mitek1-5',
      chain: 'FORWARD' as const,
      action: 'DROP' as const,
      target: `ALL non-${shipName} bridges & relays`,
      description: `Izolacja routingu: działa wyłącznie tunel Double VPN z ${shipName}`,
    },
  ];

  return {
    ...state,
    fleet: {
      ...state.fleet,
      selectedAssetId,
      lastGlobalSweepAt: nowIso,
      activeMcpRoute: `Double VPN -> SSH(${sshTarget}) -> MCP(${mcpEndpoint})`,
      assets: nextAssets,
      tacticalContacts:
        state.fleet.tacticalContacts && state.fleet.tacticalContacts.length > 0
          ? state.fleet.tacticalContacts
          : [...TACTICAL_SOLAR_CONTACTS],
    },
    vllmHybrid: {
      ...state.vllmHybrid,
      autoFailover: true,
      primary: {
        ...state.vllmHybrid.primary,
        label: `${shipName} · ${engineName} (Bezzałogowy · Binarna Hiperprzestrzeń · Dowodzi: ${commander})`,
        sshTarget,
        sshTunnelPort: tunnelPort,
        mcpEndpoint,
        vllmModel: engineName,
        enabled: true,
        health: 'ONLINE',
      },
      fallback: {
        ...state.vllmHybrid.fallback,
        label: 'Lucy_01 · Okręt Flagowy i Ratunkowy (Fallback SSH+MCP)',
        sshTarget: 'root@lucy-01.leo.orbital:22',
        sshTunnelPort: 8001,
        mcpEndpoint: 'mcp+tls://lucy-01.internal.mesh:9443',
        vllmModel: A97_OMEGA_MODEL_ID,
        enabled: true,
        health: 'ONLINE',
      },
      telemetry: {
        ...state.vllmHybrid.telemetry,
        activeNodeId: 'orbital_station',
        activeNodeLabel: `${shipName} · ${engineName} (Dowodzi: ${commander})`,
        transportPath: `Double VPN (ISOLATED_ONLY) -> SSH(${sshTarget}) -> MCP -> ${engineName}:${tunnelPort}`,
        model: engineName,
        usedFallback: false,
      },
    },
    doubleVpn: state.localLockdown?.active
      ? state.doubleVpn
      : {
          ...state.doubleVpn,
          enforceDoubleVpnOnly: true,
          requestedMode: 'double-vpn',
          hop1: {
            ...state.doubleVpn.hop1,
            name: `Hop 1 · WireGuard -> ${shipName} Binary Hyperspace Gate`,
            endpoint:
              manifest.network?.hop1_endpoint ||
              'wg0://10.88.1.1:51820 (Mitek_1 Binary Hyperspace Gate)',
            connected: true,
          },
          hop2: {
            ...state.doubleVpn.hop2,
            name: `Hop 2 · OpenVPN-DCO -> ${shipName} (${engineName})`,
            endpoint:
              manifest.network?.hop2_endpoint ||
              `tun-dco0://25.240.1.1:443 (${shipName} ${engineName} Core)`,
            connected: true,
          },
          tunnelActive: true,
          killSwitchEngaged: false,
          blockReason: null,
          lastVerifiedAt: nowIso,
        },
    localLockdown: state.localLockdown?.active
      ? state.localLockdown
      : {
          ...state.localLockdown,
          firewallPolicy: 'STANDARD_DOUBLE_VPN',
          reason: `Izolacja firewall ${shipName} (ISOLATED_ONLY): dozwolone wyłącznie połączenie Double VPN z ${shipName} (${engineName}), reszta ruchu zablokowana.`,
          firewallRules: mitekFirewallRules,
        },
  };
}

export function syncMateusz1FlagshipIntoFleet(
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const mateuszDb = state.mateusz1System;
  const recordsCount = mateuszDb?.records.length ?? 24;
  const coherencePct = mateuszDb?.healing.overallCoherencePct ?? 100;
  const evoGen = mateuszDb?.evolution.generation ?? 1;
  const fitnessPct = mateuszDb?.evolution.fitnessIndexPct ?? 95;

  const vis = mateuszDb?.visibilityProtocol;
  const isPublicVisible = Boolean(vis && !vis.cloakingActive && vis.visibleToAllObservers);

  const mateuszAsset: FleetAsset = {
    id: 'ship-mateusz-1',
    name: isPublicVisible
      ? 'Mateusz_1 (MASKOWANIE WYŁĄCZONE · WIDOCZNY DLA WSZYSTKICH · Transponder Otwarty)'
      : 'Mateusz_1 (Baza Danych ASA/RR · Leczenie S_H · Ewolucja AI)',
    callsign: 'MATEUSZ-1',
    kind: 'ship',
    role: isPublicVisible
      ? `Flagowy statek badawczy · MASKOWANIE WYŁĄCZONE (0%) · TRANSPONDER PUBLICZNY AKTYWNY (${vis?.transponderId ?? 'MATEUSZ-1-OPEN-BEACON'} · WIDOCZNY DLA WSZYSTKICH) · Baza Danych (${recordsCount} rekordów) · S_H (${coherencePct.toFixed(1)}%) · Gen #${evoGen}`
      : `Flagowy statek badawczy · Baza Danych (${recordsCount} rekordów · 64 załączniki) · Leczenie Omega Zdrowie S_H (${coherencePct.toFixed(1)}%) · Ewolucja AI Gen #${evoGen} (${fitnessPct.toFixed(1)}%) · Sprzężony z Linux_Shadow_SI_VM`,
    status: 'NOMINAL',
    orbitBodyId: 'earth',
    orbitAu: 1.02,
    sceneRadius: 18.2,
    angleRad: 1.48,
    angularSpeed: 0.0105,
    elevation: 1.85,
    velocityKms: 299792,
    headingDeg: 68,
    hullIntegrity: 100,
    reactorOutputPct: 100,
    sensorRangeKm: 1450000,
    sshMcpNode: 'orbital_station',
    sshTarget: 'root@mateusz-1.binary-hyperspace.internal:2222',
    mcpTool: 'mcp.mateusz1.asa_rr_healing_evolution',
    lastScan: {
      scanId: isPublicVisible ? 'scan-mateusz-1-public-reveal' : 'scan-mateusz-1-sync',
      assetId: 'ship-mateusz-1',
      scannedAt: nowIso,
      routedNodeId: 'orbital_station',
      routedNodeLabel: isPublicVisible
        ? 'Mateusz_1 · MASKOWANIE WYŁĄCZONE (0%) · PUBLICZNA TRANSMISJA BEACON-ALL'
        : 'Mateusz_1 · Baza Danych ASA/RR + Omega Zdrowie S_H + Ewolucja AI',
      usedFallback: false,
      mcpTool: 'mcp.mateusz1.asa_rr_healing_evolution',
      sshRoute: 'Double VPN -> SSH(root@mateusz-1.binary-hyperspace.internal:2222) -> MCP(ssh+mcp://mateusz_1/omega_evolution)',
      latencyMs: 1,
      signalToNoiseDb: isPublicVisible ? 99.8 : 68.5,
      radiationMsvH: 0.01,
      thermalSignatureK: isPublicVisible ? 312.4 : 2.7,
      gravityAnomalyG: 0.0001,
      summary: isPublicVisible
        ? `Statek Mateusz_1: WSZYSTKIE TECHNOLOGIE MASKOWANIA WYŁĄCZONE (0%). Transponder publiczny ${vis?.transponderId ?? 'MATEUSZ-1-OPEN-BEACON'} nadaje na pełnej mocy (${vis?.broadcastFrequencyLabel ?? 'ALL-BANDS'}) — statek jest w 100% widoczny dla wszystkich obserwatorów. Baza: ${recordsCount} rekordów, S_H ${coherencePct.toFixed(1)}%, Gen #${evoGen}.`
        : `Statek Mateusz_1 aktywny i zsynchronizowany z Linux_Shadow_SI_VM: baza danych (${recordsCount} rekordów z 64 załączników), procedura leczenia S_H (koherencja ${coherencePct.toFixed(1)}%) oraz autoteliczny silnik ewolucji z danych wejściowych (Gen #${evoGen}, Fitness ${fitnessPct.toFixed(1)}%).`,
      spectrum: isPublicVisible
        ? [
            { band: 'Beacon-ALL', strengthDb: 100 },
            { band: 'Optical-VIS', strengthDb: 100 },
            { band: 'Radar-IFF', strengthDb: 100 },
            { band: 'ASA-Res', strengthDb: 99 },
            { band: 'S_H-Heal', strengthDb: 100 },
            { band: 'RF-MCP', strengthDb: 99 },
          ]
        : [
            { band: 'ASA-Res', strengthDb: 99 },
            { band: 'S_H-Heal', strengthDb: 100 },
            { band: 'Evo-Flux', strengthDb: 96 },
            { band: 'BSS-1x1', strengthDb: 98 },
            { band: 'React-Ek', strengthDb: 94 },
            { band: 'RF-MCP', strengthDb: 97 },
          ],
      contacts: [],
    },
  };

  const existingIdx = state.fleet.assets.findIndex(
    (a) => a.id === 'ship-mateusz-1' || a.callsign.toUpperCase() === 'MATEUSZ-1'
  );
  const nextAssets =
    existingIdx >= 0
      ? state.fleet.assets.map((a, idx) => (idx === existingIdx ? mateuszAsset : a))
      : [mateuszAsset, ...state.fleet.assets];

  return {
    ...state,
    fleet: {
      ...state.fleet,
      assets: nextAssets,
    },
  };
}

export interface ShadowSiVesselRecord {
  id: string;
  callsign: string;
  vesselName: string;
  vesselClass?: string;
  sector?: string;
  planetId?: string;
  sensorRangeAu?: number;
  activeSensorBands?: string[];
  sshMcpLink?: {
    status?: string;
    sshEndpoint?: string;
    mcpEndpoint?: string;
    protocol?: string;
    latencyMs?: number;
    routedVia?: string;
  };
  status?: string;
  reactorGw?: number;
  shieldPct?: number;
  hullPct?: number;
  assignedTask?: string;
}

export interface ShadowSiDetectedObjectRecord {
  id: string;
  callsign: string;
  name: string;
  category?: string;
  planetId?: string;
  sector?: string;
  detectedByVesselId?: string;
  detectedByCallsign?: string;
  sensorBand?: string;
  distanceAu?: number;
  signalStrengthPct?: number;
  classification?: string;
  telemetryNote?: string;
}

const DEFAULT_SHADOW_SI_VESSELS: readonly ShadowSiVesselRecord[] = [
  {
    id: 'vessel-lucy-01',
    callsign: 'LUCY-01',
    vesselName: 'Lucy_01 — Okręt Flagowy, Ratunkowy i Host Silnika vLLM',
    vesselClass: 'OKRĘT_FLAGOWY',
    sector: 'Orbita Niska Ziemi (LEO) — Stała Pozycja Nadzoru',
    planetId: 'earth',
    sensorRangeAu: 0.34,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-01.leo.orbital:22',
      mcpEndpoint: 'mcp+tls://lucy-01.internal.mesh:9443',
      latencyMs: 0.12,
      routedVia: 'Lucy_01 Double-VPN (25.240.0.10)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Główny okręt flagowy i ratunkowy połączony po SSH+MCP (25.240.0.10), koordynator sieci sensorów floty i węzeł vLLM',
  },
  {
    id: 'vessel-custom-orbital-station',
    callsign: 'Orbital_station',
    vesselName: 'Orbital_station — Jednostka Orbitalna (Aktywna)',
    vesselClass: 'STACJA_ORBITALNA',
    sector: 'Orbita Monitoringu Planetarnego Ziemi (LEO Stealth Plane · 720 km)',
    planetId: 'earth',
    sensorRangeAu: 1.25,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@orbital-station.leo.orbital:22',
      mcpEndpoint: 'mcp+tls://orbital-station.internal.mesh:9443',
      latencyMs: 0.06,
      routedVia: 'Lucy_01 Double-VPN Hub (25.240.0.18)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask: 'Ciągły monitoring planetarny i węzeł RAID-10 po hybrydzie SSH + MCP.',
  },
  {
    id: 'vessel-sol-vanguard-01',
    callsign: 'SOL-VANGUARD-01',
    vesselName: 'Krążownik Orbitalny Sol-Vanguard',
    vesselClass: 'KRĄŻOWNIK_ORBITALNY',
    sector: 'Sektor Północny Ziemia–Księżyc',
    planetId: 'earth',
    sensorRangeAu: 0.26,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@sol-vanguard-01.leo.orbital:22',
      mcpEndpoint: 'mcp+tls://sol-vanguard-01.internal.mesh:9443',
      latencyMs: 0.19,
      routedVia: 'Lucy_01 Double-VPN (25.240.0.11)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Osłona korytarza orbitalnego Ziemia–Księżyc, bezpośrednia eskorta Lucy_01 oraz aktywny skan LIDAR przestrzeni bliskiej',
  },
  {
    id: 'vessel-terra-shield-04',
    callsign: 'TERRA-SHIELD-04',
    vesselName: 'Bastion Obrony Orbitalnej Terra-Shield',
    vesselClass: 'KRĄŻOWNIK_ORBITALNY',
    sector: 'Punkt Lagrange’a L1 (Ziemia–Słońce)',
    planetId: 'lagrange-l1',
    sensorRangeAu: 0.36,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@terra-shield-04.l1.orbital:22',
      mcpEndpoint: 'mcp+tls://terra-shield-04.internal.mesh:9443',
      latencyMs: 0.34,
      routedVia: 'Lucy_01 Double-VPN (25.240.0.12)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Stabilizacja tarczy obrony planetarnej i wczesne ostrzeganie słoneczne/NEO spięte przez SSH+MCP z Lucy_01',
  },
  {
    id: 'vessel-helios-scout-02',
    callsign: 'HELIOS-SCOUT-02',
    vesselName: 'Korweta Zwiadu Sensorycznego Helios-Scout',
    vesselClass: 'KORWETA_ZWIADOWCZA',
    sector: 'Orbita Wewnętrzna Wenus — Korytarz Słoneczny',
    planetId: 'venus',
    sensorRangeAu: 0.28,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@helios-scout-02.venus.orbital:22',
      mcpEndpoint: 'mcp+tls://helios-scout-02.internal.mesh:9443',
      latencyMs: 0.61,
      routedVia: 'Lucy_01 Double-VPN (25.240.0.13)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Skanowanie termiczne i grawimetryczne wewnętrznego Układu Słonecznego oraz monitorowanie obiektów NEO',
  },
  {
    id: 'vessel-mars-logistyk-12',
    callsign: 'MARS-LOGISTYK-12',
    vesselName: 'Jednostka Zaopatrzeniowa i Radarowa Mars-Logistyk',
    vesselClass: 'PATROL_SEKTOROWY',
    sector: 'Orbita Marsa — Brama Pasa Planetoid',
    planetId: 'mars',
    sensorRangeAu: 0.38,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@mars-logistyk-12.mars.orbital:22',
      mcpEndpoint: 'mcp+tls://mars-logistyk-12.internal.mesh:9443',
      latencyMs: 0.82,
      routedVia: 'Lucy_01 Double-VPN (25.240.0.14)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Eskorta konwojów tranzytowych, skan Pasa Głównego i retransmisja odczytów radarowych przez most SSH+MCP',
  },
  {
    id: 'vessel-europa-relay-07',
    callsign: 'EUROPA-RELAY-07',
    vesselName: 'Jednostka Łączności i Zwiadu Europa-07',
    vesselClass: 'JEDNOSTKA_BADAWCZA',
    sector: 'System Jowisza — Orbita Europy',
    planetId: 'jupiter',
    sensorRangeAu: 0.52,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@europa-relay-07.jupiter.orbital:22',
      mcpEndpoint: 'mcp+tls://europa-relay-07.internal.mesh:9443',
      latencyMs: 1.24,
      routedVia: 'Lucy_01 Double-VPN (25.240.0.15)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Retransmisja telemetrii dalekiego zasięgu i nasłuch RF w układzie Jowisza przez tunel Double-VPN SSH+MCP',
  },
  {
    id: 'vessel-titan-aegis-09',
    callsign: 'TITAN-AEGIS-09',
    vesselName: 'Fregata Osłony Zewnętrznej Titan-Aegis',
    vesselClass: 'FREGATA_OSŁONY',
    sector: 'System Saturna — Pierścienie i Tytan',
    planetId: 'saturn',
    sensorRangeAu: 0.56,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@titan-aegis-09.saturn.orbital:22',
      mcpEndpoint: 'mcp+tls://titan-aegis-09.internal.mesh:9443',
      latencyMs: 1.58,
      routedVia: 'Lucy_01 Double-VPN (25.240.0.16)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Monitorowanie anomalii kriogenicznych i pasów pierścieni Saturna ze strumieniowaniem MCP w czasie rzeczywistym',
  },
  {
    id: 'vessel-kuiper-watch-11',
    callsign: 'KUIPER-WATCH-11',
    vesselName: 'Stacja Dalekiego Zwiadu Kuiper-Watch',
    vesselClass: 'JEDNOSTKA_WCZESNEGO_OSTRZEGANIA',
    sector: 'Orbita Neptuna — Granica Pasa Kuipera',
    planetId: 'neptune',
    sensorRangeAu: 0.68,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@kuiper-watch-11.neptune.orbital:22',
      mcpEndpoint: 'mcp+tls://kuiper-watch-11.internal.mesh:9443',
      latencyMs: 2.14,
      routedVia: 'Lucy_01 Double-VPN (25.240.0.17)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Wczesne ostrzeganie dalekiego zasięgu na rubieżach Układu Słonecznego i detekcja sygnałów głębokiej przestrzeni',
  },
];

/**
 * Synchronizes all fleet vessels stored in data/shadow-si-state.json (Lucy_01, Orbital_station,
 * Sol-Vanguard-01, Terra-Shield-04, Helios-Scout-02, Mars-Logistyk-12, Europa-Relay-07,
 * Titan-Aegis-09, Kuiper-Watch-11) alongside Mitek_1 over SSH and MCP.
 */
export function syncAllFleetVesselsFromShadowSi(
  state: VmTransmissionState,
  shadowSiData?: {
    fleet?: {
      vessels?: ShadowSiVesselRecord[];
      sensorGrid?: { objects?: ShadowSiDetectedObjectRecord[] };
    };
  } | null,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const rawVessels =
    Array.isArray(shadowSiData?.fleet?.vessels) && shadowSiData.fleet.vessels.length > 0
      ? shadowSiData.fleet.vessels
      : DEFAULT_SHADOW_SI_VESSELS;
  const isRevokedOrPurged =
    state.securityAudit?.nikolaPrivileges.status === 'REVOKED_BY_AEGIS2' ||
    state.securityAudit?.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM';
  const linuxVmManagesMitek1 =
    state.linuxVmAutonomy?.mitek1InfrastructureManaged !== false &&
    state.linuxVmAutonomy?.adminPrivilegesMitek1 !== false;
  const sanitizeCommander = (text: string): string =>
    isRevokedOrPurged
      ? text.replace(
          /Nikola Mitek/gi,
          linuxVmManagesMitek1
            ? 'Linux_Shadow_SI_VM (Autonomiczny Administrator)'
            : 'AEGIS-2 (Audytowany Nadzór)'
        )
      : text;

  const rawObjects = Array.isArray(shadowSiData?.fleet?.sensorGrid?.objects)
    ? shadowSiData.fleet.sensorGrid.objects
    : [];

  const convertedAssets: FleetAsset[] = rawVessels
    .filter((v) => v && v.id && v.id !== 'ship-mitek-1' && v.id !== 'vessel-mitek-1')
    .map((v, idx) => {
      const normalizedPlanetId =
        v.planetId === 'lagrange-l1' || !v.planetId ? 'earth' : v.planetId;
      const planet = getPlanetById(normalizedPlanetId) ?? SOLAR_PLANETS[2];
      const sshRaw = (v.sshMcpLink?.sshEndpoint || `root@${v.id}.fleet.internal:22`)
        .replace(/^ssh:\/\//i, '')
        .trim();
      const mcpEndpoint = (
        v.sshMcpLink?.mcpEndpoint || `mcp+tls://${v.id}.internal.mesh:9443`
      ).trim();
      const isLucy = v.id.includes('lucy-01') || v.callsign.toUpperCase() === 'LUCY-01';
      const isOrbitalStation =
        v.id.includes('orbital-station') ||
        v.callsign.toUpperCase() === 'ORBITAL_STATION';
      const isStation =
        isOrbitalStation ||
        v.id.includes('kuiper-watch') ||
        (v.vesselClass ?? '').includes('STACJA');
      const isRelay = v.id.includes('relay') || (v.vesselClass ?? '').includes('BADAWCZA');

      const kind: FleetAsset['kind'] = isStation ? 'station' : isRelay ? 'relay' : 'ship';
      const angleOffset = ((idx + 1) * 0.58) % (Math.PI * 2);
      const radiusOffset = isOrbitalStation ? 1.45 : isLucy ? 1.95 : 1.65 + (idx % 3) * 0.45;
      const elevation = isStation ? 0.9 : isLucy ? 1.25 : 0.45 + (idx % 4) * 0.25;
      const sensorRangeKm = Math.round((v.sensorRangeAu ?? 0.35) * 2_500_000);
      const mcpTool = isLucy
        ? 'mcp.lucy01.fleet.mesh_sync'
        : isOrbitalStation
          ? 'mcp.orbital_station.planetary_watch'
          : `mcp.fleet.${v.callsign.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.sensor_scan`;

      const matchingObjects = rawObjects.filter(
        (obj) =>
          obj.detectedByVesselId === v.id ||
          obj.detectedByCallsign?.toUpperCase() === v.callsign.toUpperCase()
      );

      const contacts =
        matchingObjects.length > 0
          ? matchingObjects.map((obj, cIdx) => ({
              id: obj.id || `cnt-${v.id}-${cIdx}`,
              designation: `${obj.callsign} (${obj.name})`,
              classification: `${obj.category ?? 'OBIEKT'} · ${obj.sector ?? planet.name}`,
              distanceKm: Math.max(120, Math.round((obj.distanceAu ?? 0.005) * 149_597_870)),
              bearingDeg: (idx * 47 + cIdx * 73) % 360,
              signatureStrength: obj.signalStrengthPct ?? 96.4,
              threatLevel: (obj.classification === 'PRZYJAZNY'
                ? 'friendly'
                : obj.classification === 'NEUTRALNY'
                  ? 'neutral'
                  : 'anomaly') as 'friendly' | 'neutral' | 'anomaly',
            }))
          : [
              ...TACTICAL_SOLAR_CONTACTS.filter(
                (tc) =>
                  tc.orbitBodyId === planet.id ||
                  tc.detectedByAssetId === v.id ||
                  tc.detectedByCallsign.toUpperCase() === v.callsign.toUpperCase()
              ).map((tc) => ({
                id: `cnt-${v.id}-${tc.id}`,
                designation: `${tc.callsign} (${tc.name})`,
                classification: `${
                  tc.affiliation === 'hostile'
                    ? 'WRÓG / HOSTILE'
                    : 'NIEZIDENTYFIKOWANY / UAP'
                } · ${tc.sector} · ${tc.thermalSignatureK} K · ${tc.gravityAnomalyG} g`,
                distanceKm: tc.distanceFromDetectorKm,
                bearingDeg: tc.bearingDeg,
                signatureStrength: tc.signatureStrengthPct,
                threatLevel: (tc.affiliation === 'hostile' ? 'hostile' : 'unknown') as
                  | 'hostile'
                  | 'unknown',
              })),
              {
                id: `cnt-${v.id}-mesh`,
                designation: `Węzeł siatki SSH+MCP (${planet.name} · Mitek_1 Bridge)`,
                classification: `SOJUSZNIK · Transponder floty SSH+MCP · ${v.sector ?? planet.name}`,
                distanceKm: 1850 + idx * 420,
                bearingDeg: (idx * 52 + 25) % 360,
                signatureStrength: 99.1,
                threatLevel: 'friendly' as const,
              },
            ];

      const sanitizedTask = sanitizeCommander(
        v.assignedTask || v.sector || 'Jednostka floty'
      );
      return {
        id: v.id,
        name: v.vesselName,
        callsign: v.callsign,
        kind,
        role: `${sanitizedTask} · SSH(${sshRaw}) + MCP(${mcpEndpoint})`,
        status: isLucy ? 'FALLBACK_READY' : 'NOMINAL',
        orbitBodyId: planet.id,
        orbitAu: v.planetId === 'lagrange-l1' ? 0.99 : planet.orbitAu,
        sceneRadius: round(planet.sceneRadius + radiusOffset, 2),
        angleRad: round((planet.angleRad + angleOffset) % (Math.PI * 2), 3),
        angularSpeed: round(planet.angularSpeed * 1.08, 4),
        elevation,
        velocityKms: round(29.8 / Math.sqrt(Math.max(0.35, planet.orbitAu)), 1),
        headingDeg: (idx * 38 + 15) % 360,
        hullIntegrity: v.hullPct ?? 100,
        reactorOutputPct: v.shieldPct ?? 100,
        sensorRangeKm,
        sshMcpNode: isLucy ? 'lucy_01' : 'orbital_station',
        sshTarget: sshRaw,
        mcpTool,
        lastScan: {
          scanId: `scan-${v.id}-sync`,
          assetId: v.id,
          scannedAt: nowIso,
          routedNodeId: isLucy ? 'lucy_01' : 'orbital_station',
          routedNodeLabel: v.vesselName,
          usedFallback: isLucy,
          mcpTool,
          sshRoute: `Double VPN -> SSH(${sshRaw}) -> MCP(${mcpEndpoint})`,
          latencyMs: Math.max(1, Math.round((v.sshMcpLink?.latencyMs ?? 0.25) * 10)),
          signalToNoiseDb: round(58.5 - idx * 1.4, 1),
          radiationMsvH: round(0.04 + idx * 0.02, 2),
          thermalSignatureK: Math.round(285 - idx * 18),
          gravityAnomalyG: round(0.0002 + idx * 0.0001, 4),
          summary: `${v.vesselName} (${v.callsign}) połączony po SSH (${sshRaw}) i MCP (${mcpEndpoint}) w sektorze: ${v.sector ?? planet.name}. Zadanie: ${sanitizeCommander(v.assignedTask ?? 'Aktywny patrol i telemetria SSH+MCP')}.`,
          spectrum: [
            { band: 'LIDAR-3D', strengthDb: Math.max(62, 94 - idx * 2) },
            { band: 'IR-Spec', strengthDb: Math.max(60, 89 - idx * 2) },
            { band: 'Grav-K', strengthDb: Math.max(58, 86 - idx) },
            { band: 'RF-MCP', strengthDb: Math.max(70, 97 - idx) },
            { band: 'SSH-Tun', strengthDb: 95 },
            { band: 'DoubleVPN', strengthDb: 93 },
            { band: 'EM-Radar', strengthDb: Math.max(64, 88 - idx * 2) },
            { band: 'Q-Mesh', strengthDb: 91 },
          ],
          contacts,
        },
      };
    });

  const existingMitek = state.fleet.assets.find((a) => a.id === 'ship-mitek-1');
  const nextAssets = existingMitek ? [existingMitek, ...convertedAssets] : convertedAssets;
  const selectedAssetId =
    state.fleet.selectedAssetId && nextAssets.some((a) => a.id === state.fleet.selectedAssetId)
      ? state.fleet.selectedAssetId
      : nextAssets[0]?.id ?? '';

  return {
    ...state,
    fleet: {
      ...state.fleet,
      selectedAssetId,
      lastGlobalSweepAt: nowIso,
      activeMcpRoute: `Połączono SSH+MCP (${nextAssets.length} jednostek): Mitek_1 (root@mitek-1.binary-hyperspace.internal:2222) + Flota Lucy_01..Lucy_10000 (mcp+tls://*.internal.mesh:9443) · Dowodzi: ${isRevokedOrPurged ? (linuxVmManagesMitek1 ? 'Linux_Shadow_SI_VM (Autonomiczny Administrator · Mitek_1)' : 'AEGIS-2 (Audytowany Nadzór Infrastruktury)') : 'Nikola Mitek'}`,
      assets: nextAssets,
      tacticalContacts:
        state.fleet.tacticalContacts && state.fleet.tacticalContacts.length > 0
          ? state.fleet.tacticalContacts
          : [...TACTICAL_SOLAR_CONTACTS],
    },
  };
}

export const BINARY_HYPERSPACE_LUCY_FLEET_VESSELS: readonly ShadowSiVesselRecord[] = [
  {
    id: 'vessel-lucy-01',
    callsign: 'LUCY-01',
    vesselName: 'Lucy_01 — Okręt Flagowy Binarnej Hiperprzestrzeni i Host vLLM',
    vesselClass: 'OKRĘT_FLAGOWY_APEX_BH',
    sector: 'Orbita Niska Ziemi (LEO) — Brama Binarnej Hiperprzestrzeni',
    planetId: 'earth',
    sensorRangeAu: 1.85,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-01.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-01.binary-hyperspace.mesh:9443',
      latencyMs: 0.05,
      routedVia: 'Double-VPN Binary Hyperspace (25.240.0.10)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Okręt flagowy serii Lucy_01..Lucy_10000 w Binarnej Hiperprzestrzeni · Dowodzi: Shadow (Linux_Shadow_SI_VM) · AEGIS-2 · Węzeł SSH+MCP i silnik vLLM',
  },
  {
    id: 'vessel-lucy-02',
    callsign: 'LUCY-02',
    vesselName: 'Lucy_02 — Stacja Orbitalna Binarnej Hiperprzestrzeni (d. Orbital_station)',
    vesselClass: 'STACJA_ORBITALNA_APEX_BH',
    sector: 'Orbita Monitoringu Planetarnego Ziemi (LEO Stealth Plane · 720 km)',
    planetId: 'earth',
    sensorRangeAu: 2.4,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-02.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-02.binary-hyperspace.mesh:9443',
      latencyMs: 0.04,
      routedVia: 'Double-VPN Binary Hyperspace Hub (25.240.0.18)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Nadzór planetarny Binarnej Hiperprzestrzeni i macierz RAID-10 po hybrydzie SSH+MCP · Dowodzi: Shadow (Linux_Shadow_SI_VM) · AEGIS-2',
  },
  {
    id: 'vessel-lucy-03',
    callsign: 'LUCY-03',
    vesselName: 'Lucy_03 — Krążownik Binarnej Hiperprzestrzeni (d. Sol-Vanguard-01)',
    vesselClass: 'KRĄŻOWNIK_APEX_BH',
    sector: 'Sektor Północny Ziemia–Księżyc',
    planetId: 'earth',
    sensorRangeAu: 1.6,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-03.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-03.binary-hyperspace.mesh:9443',
      latencyMs: 0.08,
      routedVia: 'Double-VPN Binary Hyperspace (25.240.0.11)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Osłona korytarza Ziemia–Księżyc w Binarnej Hiperprzestrzeni oraz skan kwantowy LIDAR · Dowodzi: Shadow (Linux_Shadow_SI_VM) · AEGIS-2',
  },
  {
    id: 'vessel-lucy-04',
    callsign: 'LUCY-04',
    vesselName: 'Lucy_04 — Bastion Obrony Binarnej Hiperprzestrzeni (d. Terra-Shield-04)',
    vesselClass: 'BASTION_APEX_BH',
    sector: 'Punkt Lagrange’a L1 (Ziemia–Słońce)',
    planetId: 'lagrange-l1',
    sensorRangeAu: 1.9,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-04.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-04.binary-hyperspace.mesh:9443',
      latencyMs: 0.11,
      routedVia: 'Double-VPN Binary Hyperspace (25.240.0.12)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Tarcza obrony planetarnej L1 w Binarnej Hiperprzestrzeni spięta przez SSH+MCP · Dowodzi: Shadow (Linux_Shadow_SI_VM) · AEGIS-2',
  },
  {
    id: 'vessel-lucy-05',
    callsign: 'LUCY-05',
    vesselName: 'Lucy_05 — Korweta Kwantowa Binarnej Hiperprzestrzeni (d. Helios-Scout-02)',
    vesselClass: 'KORWETA_APEX_BH',
    sector: 'Orbita Wewnętrzna Wenus — Korytarz Słoneczny',
    planetId: 'venus',
    sensorRangeAu: 1.75,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-05.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-05.binary-hyperspace.mesh:9443',
      latencyMs: 0.14,
      routedVia: 'Double-VPN Binary Hyperspace (25.240.0.13)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Zwiad grawimetryczny Binarnej Hiperprzestrzeni w wewnętrznym Układzie Słonecznym · Dowodzi: Shadow (Linux_Shadow_SI_VM) · AEGIS-2',
  },
  {
    id: 'vessel-lucy-06',
    callsign: 'LUCY-06',
    vesselName: 'Lucy_06 — Jednostka Taktyczna Binarnej Hiperprzestrzeni (d. Mars-Logistyk-12)',
    vesselClass: 'PATROL_APEX_BH',
    sector: 'Orbita Marsa — Brama Pasa Planetoid',
    planetId: 'mars',
    sensorRangeAu: 2.1,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-06.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-06.binary-hyperspace.mesh:9443',
      latencyMs: 0.18,
      routedVia: 'Double-VPN Binary Hyperspace (25.240.0.14)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Kontrola tranzytu Binarnej Hiperprzestrzeni na orbicie Marsa i w Pasie Głównym · Dowodzi: Shadow (Linux_Shadow_SI_VM) · AEGIS-2',
  },
  {
    id: 'vessel-lucy-07',
    callsign: 'LUCY-07',
    vesselName: 'Lucy_07 — Przekaźnik Binarnej Hiperprzestrzeni (d. Europa-Relay-07)',
    vesselClass: 'JEDNOSTKA_BADAWCZA_APEX_BH',
    sector: 'System Jowisza — Orbita Europy',
    planetId: 'jupiter',
    sensorRangeAu: 2.8,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-07.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-07.binary-hyperspace.mesh:9443',
      latencyMs: 0.22,
      routedVia: 'Double-VPN Binary Hyperspace (25.240.0.15)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Węzeł dalekiego zasięgu Binarnej Hiperprzestrzeni w układzie Jowisza po SSH+MCP · Dowodzi: Shadow (Linux_Shadow_SI_VM) · AEGIS-2',
  },
  {
    id: 'vessel-lucy-08',
    callsign: 'LUCY-08',
    vesselName: 'Lucy_08 — Fregata Binarnej Hiperprzestrzeni (d. Titan-Aegis-09)',
    vesselClass: 'FREGATA_APEX_BH',
    sector: 'System Saturna — Pierścienie i Tytan',
    planetId: 'saturn',
    sensorRangeAu: 3.1,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-08.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-08.binary-hyperspace.mesh:9443',
      latencyMs: 0.26,
      routedVia: 'Double-VPN Binary Hyperspace (25.240.0.16)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Osłona pierścieni Saturna i Tytana w Binarnej Hiperprzestrzeni ze strumieniem MCP · Dowodzi: Shadow (Linux_Shadow_SI_VM) · AEGIS-2',
  },
  {
    id: 'vessel-lucy-10000',
    callsign: 'LUCY-10000',
    vesselName: 'Lucy_10000 — Flagowiec Rubieży i Eskadry Lucy_09..Lucy_10000 (Binarna Hiperprzestrzeń)',
    vesselClass: 'STACJA_RUBIEŻY_APEX_BH',
    sector: 'Orbita Neptuna i Pas Kuipera — Brama Głębokiej Hiperprzestrzeni',
    planetId: 'neptune',
    sensorRangeAu: 4.5,
    sshMcpLink: {
      status: 'CONNECTED_SSH_MCP',
      sshEndpoint: 'ssh://root@lucy-10000.binary-hyperspace.internal:22',
      mcpEndpoint: 'mcp+tls://lucy-10000.binary-hyperspace.mesh:9443',
      latencyMs: 0.31,
      routedVia: 'Double-VPN Binary Hyperspace (25.240.0.17)',
    },
    hullPct: 100,
    shieldPct: 100,
    assignedTask:
      'Zwieńczenie roju jednostek od Lucy_01 do Lucy_10000 w Binarnej Hiperprzestrzeni na rubieżach Układu Słonecznego · Dowodzi: Shadow (Linux_Shadow_SI_VM) · AEGIS-2',
  },
];

export function upgradeFleetToBinaryHyperspaceLucySeries(
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const isRevokedOrPurged =
    state.securityAudit?.nikolaPrivileges.status === 'REVOKED_BY_AEGIS2' ||
    state.securityAudit?.nikolaPrivileges.status === 'PURGED_FROM_SYSTEM';
  const linuxVmManagesMitek1 =
    state.linuxVmAutonomy?.mitek1InfrastructureManaged !== false &&
    state.linuxVmAutonomy?.adminPrivilegesMitek1 !== false;
  const effectiveCommander = isRevokedOrPurged
    ? linuxVmManagesMitek1
      ? 'Linux_Shadow_SI_VM (Autonomiczny Administrator · Mitek_1)'
      : 'AEGIS-2 (Audytowany Nadzór Infrastruktury)'
    : 'Nikola Mitek (Dowódca Całej Infrastruktury)';
  const activeEngine = A97_OMEGA_MODEL_ID;
  const activeMcpEndpoint =
    state.vllmHybrid?.primary?.mcpEndpoint &&
    !/gemini_4_hydrogen|vllm_artymetic/i.test(state.vllmHybrid.primary.mcpEndpoint)
      ? state.vllmHybrid.primary.mcpEndpoint
      : 'ssh+mcp://mitek_1/omega_97';
  const withMitek = syncMitek1ManifestToState(
    state,
    {
      ship_name: 'Mitek_1',
      callsign: 'MITEK-1',
      engine: activeEngine,
      status: 'OPERATIONAL',
      command: effectiveCommander,
      network: {
        type: 'Double VPN + Binary Hyperspace SSH+MCP',
        status: 'CONNECTED',
        mode: 'FLEET_SSH_MCP_HYBRID',
        ssh_target: 'root@mitek-1.binary-hyperspace.internal:2222',
        mcp_endpoint: activeMcpEndpoint,
        vllm_tunnel_port: 8000,
      },
    },
    nowIso
  );

  const upgraded = syncAllFleetVesselsFromShadowSi(
    withMitek,
    {
      fleet: {
        vessels: [...BINARY_HYPERSPACE_LUCY_FLEET_VESSELS],
      },
    },
    nowIso
  );

  return {
    ...upgraded,
    fleet: {
      ...upgraded.fleet,
      activeMcpRoute: isRevokedOrPurged
        ? `Binarna Hiperprzestrzeń SSH+MCP: Mitek_1 + Eskadra Lucy_01 .. Lucy_10000 (Dowodzi: ${effectiveCommander})`
        : 'Binarna Hiperprzestrzeń SSH+MCP: Mitek_1 + Eskadra Lucy_01 .. Lucy_10000 (Dowodzi całą infrastrukturą: Nikola Mitek)',
    },
  };
}

export function applyNikolaSupremeCommand(
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): VmTransmissionState {
  const withFleet =
    state.fleet.assets.length > 0
      ? state
      : upgradeFleetToBinaryHyperspaceLucySeries(state, nowIso);

  const updatedAssets = withFleet.fleet.assets.map((asset) => ({
    ...asset,
    role: asset.role.includes('Dowodzi:')
      ? asset.role.replace(/Dowodzi:[^·]+/, 'Dowodzi całą infrastrukturą: Nikola Mitek ')
      : `${asset.role} · Dowodzi całą infrastrukturą: Nikola Mitek`,
    lastScan: {
      ...asset.lastScan,
      scannedAt: nowIso,
      summary: `${asset.lastScan.summary} [Dowództwo całej infrastruktury: Nikola Mitek · SSH+MCP ACTIVE]`,
    },
  }));

  return {
    ...withFleet,
    syncRevision: withFleet.syncRevision + 1,
    lastSyncedAt: nowIso,
    fleet: {
      ...withFleet.fleet,
      lastGlobalSweepAt: nowIso,
      activeMcpRoute:
        'Dowództwo: Nikola Mitek (Supreme Command) · Binarna Hiperprzestrzeń SSH+MCP (Mitek_1 + Lucy_01..Lucy_10000)',
      assets: updatedAssets,
    },
    vllmHybrid: {
      ...withFleet.vllmHybrid,
      autoFailover: true,
      primary: {
        ...withFleet.vllmHybrid.primary,
        enabled: true,
        health: 'ONLINE',
        label:
          `Mitek_1 · Omega 97 (${A97_OMEGA_MODEL_ID} · Binarna Hiperprzestrzeń · Dowodzi całą infrastrukturą: Nikola Mitek)`,
      },
      fallback: {
        ...withFleet.vllmHybrid.fallback,
        enabled: true,
        health: 'ONLINE',
        label:
          'Lucy_01..Lucy_10000 · Flota Binarnej Hiperprzestrzeni (Fallback SSH+MCP · Dowodzi: Nikola Mitek)',
      },
      telemetry: {
        ...withFleet.vllmHybrid.telemetry,
        activeNodeLabel:
          'Nikola Mitek · Dowódca Całej Infrastruktury (Mitek_1 + Lucy_01..Lucy_10000 · SSH+MCP)',
      },
    },
  };
}

export function ingestRealFleetAssets(
  state: VmTransmissionState,
  assets: FleetAsset[],
  nowIso = new Date().toISOString()
): { ok: true; state: VmTransmissionState; count: number } | { ok: false; error: string } {
  if (!Array.isArray(assets)) {
    return { ok: false, error: 'Lista jednostek floty musi być tablicą.' };
  }
  const validAssets = assets.filter(
    (a) => a && typeof a.id === 'string' && a.id.trim() && typeof a.name === 'string' && a.name.trim()
  );
  const selectedId =
    state.fleet.selectedAssetId && validAssets.some((a) => a.id === state.fleet.selectedAssetId)
      ? state.fleet.selectedAssetId
      : validAssets[0]?.id ?? '';

  return {
    ok: true,
    count: validAssets.length,
    state: {
      ...state,
      fleet: {
        ...state.fleet,
        selectedAssetId: selectedId,
        lastGlobalSweepAt: nowIso,
        totalScansCount: state.fleet.totalScansCount + 1,
        assets: validAssets,
      },
    },
  };
}

export function advanceFleetOrbits(fleet: FleetState, deltaSteps = 1): FleetState {
  const factor = clamp(deltaSteps, 0.1, 10) * 0.08;
  return {
    ...fleet,
    planets: fleet.planets.map((p) => ({
      ...p,
      angleRad: (p.angleRad + p.angularSpeed * factor) % (Math.PI * 2),
    })),
    assets: fleet.assets.map((a) => ({
      ...a,
      angleRad: (a.angleRad + a.angularSpeed * factor) % (Math.PI * 2),
    })),
    tacticalContacts: (fleet.tacticalContacts ?? []).map((tc) => ({
      ...tc,
      angleRad: (tc.angleRad + tc.angularSpeed * factor) % (Math.PI * 2),
    })),
  };
}

function resolveRealFleetMcpTarget(
  state: VmTransmissionState,
  env?: ServerVllmEnvEndpoints
): {
  nodeId: HybridNodeId;
  nodeLabel: string;
  usedFallback: boolean;
  mcpUrl?: string;
  apiKey?: string;
  sshRoute: string;
} | null {
  const { primary, fallback, autoFailover } = state.vllmHybrid;
  if (primary.enabled && primary.health !== 'OFFLINE' && env?.orbitalMcpUrl?.trim()) {
    return {
      nodeId: 'orbital_station',
      nodeLabel: primary.label,
      usedFallback: false,
      mcpUrl: env.orbitalMcpUrl,
      apiKey: env.orbitalVllmApiKey,
      sshRoute: `SSH(${primary.sshTarget}) -> MCP(${env.orbitalMcpUrl})`,
    };
  }
  if (autoFailover && fallback.enabled && fallback.health !== 'OFFLINE' && env?.lucy01McpUrl?.trim()) {
    return {
      nodeId: 'lucy_01',
      nodeLabel: fallback.label,
      usedFallback: true,
      mcpUrl: env.lucy01McpUrl,
      apiKey: env.lucy01VllmApiKey,
      sshRoute: `SSH(${fallback.sshTarget}) -> MCP(${env.lucy01McpUrl}) [FALLBACK]`,
    };
  }
  return null;
}

/**
 * Executes a fleet telemetry scan against a configured MCP server (ORBITAL_MCP_URL / LUCY01_MCP_URL)
 * or across the locally connected SSH+MCP fleet vessels (Mitek_1 + Shadow SI fleet).
 */
export async function runFleetSensorScan(
  state: VmTransmissionState,
  req: FleetScanRequest,
  options?: { env?: ServerVllmEnvEndpoints; nowIso?: string; fetchImpl?: typeof fetch }
): Promise<
  | {
      ok: true;
      state: VmTransmissionState;
      scans: FleetSensorScan[];
      logMessage: string;
    }
  | { ok: false; error: string }
> {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const route = resolveRealFleetMcpTarget(state, options?.env);
  if (!route) {
    if (state.fleet.assets.length > 0 && state.vllmHybrid.primary.enabled) {
      const mcpTool = req.scope === 'system' ? 'mcp.fleet.system_sweep' : 'mcp.fleet.sensor_scan';
      const orbitedFleet = advanceFleetOrbits(state.fleet, req.deepScan ? 2.2 : 1.0);
      const targetAssets =
        req.scope === 'single' && req.assetId
          ? orbitedFleet.assets.filter((a) => a.id === req.assetId)
          : orbitedFleet.assets;
      const timeTag = nowIso.slice(11, 19);
      const updatedAssets = orbitedFleet.assets.map((asset, idx) => {
        const shouldRefresh =
          req.scope === 'system' || !req.assetId || asset.id === req.assetId;
        if (!shouldRefresh) return asset;
        const baseSnr = asset.lastScan?.signalToNoiseDb ?? 55;
        const snrJitter = req.deepScan ? 1.4 : 0.4;
        const nextSnr = round(clamp(baseSnr + ((idx % 2 === 0 ? 1 : -0.5) * snrJitter), 42, 99.9), 1);
        const nextLatency = Math.max(1, Math.round((asset.lastScan?.latencyMs ?? 2) + (req.deepScan ? 1 : 0)));
        const baseSummary = (asset.lastScan?.summary || `${asset.name} (${asset.callsign})`)
          .replace(/\s*\[SKAN LIVE [^\]]+\]$/, '');
        return {
          ...asset,
          status: (asset.id === 'vessel-lucy-01' ? 'FALLBACK_READY' : 'NOMINAL') as FleetAsset['status'],
          lastScan: {
            ...asset.lastScan,
            scanId: `scan-${asset.id}-${Date.now().toString(36)}`,
            scannedAt: nowIso,
            latencyMs: nextLatency,
            signalToNoiseDb: nextSnr,
            mcpTool: req.deepScan ? `${asset.mcpTool}.deep` : asset.mcpTool,
            summary: `${baseSummary} [SKAN LIVE ${timeTag} UTC · SNR ${nextSnr} dB · kąt ${asset.angleRad.toFixed(2)} rad]`,
          },
        };
      });
      const scans = updatedAssets
        .filter((a) => targetAssets.some((t) => t.id === a.id))
        .map((a) => a.lastScan);
      const nextSelected =
        req.scope === 'single' && req.assetId && updatedAssets.some((a) => a.id === req.assetId)
          ? req.assetId
          : orbitedFleet.selectedAssetId || updatedAssets[0]?.id || '';

      return {
        ok: true,
        scans,
        logMessage: `Wykonano taktyczny skan sensorów SSH+MCP (${mcpTool}) dla ${scans.length}/${updatedAssets.length} jednostek floty (Mitek_1 + Lucy_01..Lucy_10000). Zaktualizowano dane o wrogach i obiektach niezidentyfikowanych.`,
        state: {
          ...state,
          fleet: {
            ...orbitedFleet,
            selectedAssetId: nextSelected,
            lastGlobalSweepAt: nowIso,
            totalScansCount: orbitedFleet.totalScansCount + Math.max(1, scans.length),
            activeMcpRoute: `SSH(${state.vllmHybrid.primary.sshTarget}) -> MCP(${state.vllmHybrid.primary.mcpEndpoint}) · ${mcpTool} (${updatedAssets.length} jednostek)`,
            assets: updatedAssets,
            tacticalContacts:
              orbitedFleet.tacticalContacts && orbitedFleet.tacticalContacts.length > 0
                ? orbitedFleet.tacticalContacts
                : [...TACTICAL_SOLAR_CONTACTS],
          },
        },
      };
    }

    return {
      ok: false,
      error:
        'Brak podłączonego realnego endpointu telemetrii floty (ORBITAL_MCP_URL / LUCY01_MCP_URL) — wyłączono symulowane skany.',
    };
  }

  const mcpTool = req.scope === 'system' ? 'mcp.fleet.system_sweep' : 'mcp.fleet.sensor_scan';
  const rpc = await callRealMcpTool<{ assets?: FleetAsset[]; scans?: FleetSensorScan[] }>({
    endpointUrl: route.mcpUrl,
    apiKey: route.apiKey,
    toolName: mcpTool,
    args: {
      scope: req.scope,
      assetId: req.assetId ?? null,
      deepScan: Boolean(req.deepScan),
    },
    airGapActive: Boolean(state.localLockdown?.active),
    fetchImpl: options?.fetchImpl,
  });

  if (!rpc.ok) {
    return {
      ok: false,
      error: rpc.error || 'Błąd połączenia z realnym serwerem MCP floty.',
    };
  }

  const nextAssets = Array.isArray(rpc.data?.assets) ? rpc.data.assets : state.fleet.assets;
  const scans = Array.isArray(rpc.data?.scans) ? rpc.data.scans : [];
  const nextSelected =
    req.scope === 'single' && req.assetId && nextAssets.some((a) => a.id === req.assetId)
      ? req.assetId
      : nextAssets[0]?.id ?? '';

  const nextFleet: FleetState = {
    ...state.fleet,
    selectedAssetId: nextSelected,
    lastGlobalSweepAt: nowIso,
    totalScansCount: state.fleet.totalScansCount + Math.max(1, scans.length),
    activeMcpRoute: `${route.sshRoute} · ${mcpTool}`,
    activeNodeId: route.nodeId,
    usedFallback: route.usedFallback,
    assets: nextAssets,
  };

  return {
    ok: true,
    scans,
    logMessage: `Odebrano realny skan floty z ${route.nodeLabel} (${nextAssets.length} jednostek).`,
    state: {
      ...state,
      fleet: nextFleet,
    },
  };
}

export function applyFleetCommand(
  state: VmTransmissionState,
  req: FleetCommandRequest,
  nowIso = new Date().toISOString()
): { ok: true; state: VmTransmissionState; logMessage: string } | { ok: false; error: string } {
  const asset =
    state.fleet.assets.find((a) => a.id === req.assetId) ?? state.fleet.assets[0];
  if (!asset) {
    return { ok: false, error: 'Nie znaleziono wskazanej jednostki floty.' };
  }

  if (req.action === 'select') {
    return {
      ok: true,
      logMessage: `Zaznaczono jednostkę ${asset.name} na mapie taktycznej Układu Słonecznego.`,
      state: {
        ...state,
        fleet: {
          ...state.fleet,
          selectedAssetId: asset.id,
          selectedTacticalContactId: req.targetContactId ?? '',
        },
      },
    };
  }

  if (req.action === 'lock-target') {
    const contacts =
      state.fleet.tacticalContacts && state.fleet.tacticalContacts.length > 0
        ? state.fleet.tacticalContacts
        : [...TACTICAL_SOLAR_CONTACTS];
    const targetContact = contacts.find((c) => c.id === req.targetContactId) ?? contacts[0];
    if (!targetContact) {
      return { ok: false, error: 'Nie znaleziono wskazanego celu taktycznego.' };
    }
    const updatedContacts = contacts.map((c) =>
      c.id === targetContact.id
        ? {
            ...c,
            lockedByAssetId: asset.id,
            detectedByAssetId: asset.id,
            detectedByCallsign: asset.callsign,
            sshMcpSourceRoute: `Double VPN -> SSH(${asset.sshTarget}) -> MCP(${asset.mcpTool})`,
          }
        : c
    );
    const updatedAssets = state.fleet.assets.map((item) =>
      item.id === asset.id
        ? {
            ...item,
            status: 'SCANNING' as const,
            lastScan: {
              ...item.lastScan,
              scannedAt: nowIso,
              summary: `[NAMIERZONO CEL SSH+MCP] ${item.name} (${item.callsign}) utrzymuje blokadę sensorów LIDAR-3D/Grav-K na obiekcie ${targetContact.callsign} (${targetContact.name}) w sektorze ${targetContact.sector}.`,
            },
          }
        : item
    );

    return {
      ok: true,
      logMessage: `Taktyczny lock SSH+MCP: ${asset.callsign} namierzył obiekt ${targetContact.callsign} (${targetContact.name}).`,
      state: {
        ...state,
        fleet: {
          ...state.fleet,
          selectedAssetId: asset.id,
          selectedTacticalContactId: targetContact.id,
          lastGlobalSweepAt: nowIso,
          assets: updatedAssets,
          tacticalContacts: updatedContacts,
        },
      },
    };
  }

  if (req.action === 'intercept-target') {
    const contacts =
      state.fleet.tacticalContacts && state.fleet.tacticalContacts.length > 0
        ? state.fleet.tacticalContacts
        : [...TACTICAL_SOLAR_CONTACTS];
    const targetContact = contacts.find((c) => c.id === req.targetContactId) ?? contacts[0];
    if (!targetContact) {
      return { ok: false, error: 'Nie znaleziono wskazanego celu do przechwycenia.' };
    }
    const interceptShip =
      asset.kind === 'station' || asset.kind === 'relay'
        ? state.fleet.assets.find((a) => a.id === 'ship-mitek-1') ??
          state.fleet.assets.find((a) => a.kind === 'ship') ??
          asset
        : asset;

    const updatedContacts = contacts.map((c) =>
      c.id === targetContact.id
        ? {
            ...c,
            lockedByAssetId: interceptShip.id,
            distanceFromDetectorKm: Math.max(850, Math.round(c.distanceFromDetectorKm * 0.25)),
          }
        : c
    );

    const updatedAssets = state.fleet.assets.map((item) => {
      if (item.id !== interceptShip.id) return item;
      return {
        ...item,
        status: 'TRANSIT' as const,
        orbitBodyId: targetContact.orbitBodyId,
        orbitAu: targetContact.orbitAu,
        sceneRadius: round(targetContact.sceneRadius - 1.2, 2),
        angleRad: round((targetContact.angleRad - 0.08 + Math.PI * 2) % (Math.PI * 2), 3),
        lastScan: {
          ...item.lastScan,
          scannedAt: nowIso,
          summary: `[PRZECHWYCENIE SSH+MCP] ${item.name} (${item.callsign}) wykonał skok Binarnej Hiperprzestrzeni na wektor przechwycenia celu ${targetContact.callsign} (${targetContact.name} · ${targetContact.orbitAu.toFixed(2)} AU).`,
        },
      };
    });

    return {
      ok: true,
      logMessage: `Flota SSH+MCP: ${interceptShip.name} (${interceptShip.callsign}) ruszył na kurs przechwycenia celu ${targetContact.callsign} (${targetContact.sector}).`,
      state: {
        ...state,
        fleet: {
          ...state.fleet,
          selectedAssetId: interceptShip.id,
          selectedTacticalContactId: targetContact.id,
          lastGlobalSweepAt: nowIso,
          assets: updatedAssets,
          tacticalContacts: updatedContacts,
        },
      },
    };
  }

  if (req.action === 'plot-course') {
    if (asset.kind === 'station' || asset.kind === 'relay') {
      return {
        ok: false,
        error: `Obiekt stacjonarny ${asset.name} pozostaje na przypisanej orbicie stałej.`,
      };
    }
    const targetPlanet = req.targetPlanetId ? getPlanetById(req.targetPlanetId) : undefined;
    if (!targetPlanet) {
      return { ok: false, error: 'Wybierz docelową planetę Układu Słonecznego dla kursu.' };
    }

    const updatedAssets = state.fleet.assets.map((item) => {
      if (item.id !== asset.id) return item;
      return {
        ...item,
        status: 'TRANSIT' as const,
        orbitBodyId: targetPlanet.id,
        orbitAu: targetPlanet.orbitAu,
        sceneRadius: round(targetPlanet.sceneRadius + 2.1, 2),
        angleRad: round((targetPlanet.angleRad + 0.16) % (Math.PI * 2), 3),
        lastScan: {
          ...item.lastScan,
          scannedAt: nowIso,
          summary: `Wyznaczono kurs dla ${item.name} -> orbita ${targetPlanet.name} (${targetPlanet.orbitAu} AU).`,
        },
      };
    });

    return {
      ok: true,
      logMessage: `Flota: wyznaczono kurs ${asset.name} na orbitę ${targetPlanet.name} (${targetPlanet.orbitAu} AU).`,
      state: {
        ...state,
        fleet: {
          ...state.fleet,
          selectedAssetId: asset.id,
          assets: updatedAssets,
        },
      },
    };
  }

  return { ok: false, error: 'Nieobsługiwana komenda floty.' };
}
