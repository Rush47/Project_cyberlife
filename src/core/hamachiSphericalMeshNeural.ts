import type {
  BinaryElectricalIdentityBridge,
  BinaryElectricalImpulseBit,
  ChatRichWidget,
  DualRhythmDecisionMeta,
  HamachiGenerationId,
  HamachiGenerationSpec,
  HamachiSphericalMeshEdge,
  HamachiSphericalMeshNode,
  HamachiSphericalMeshState,
  HamachiVersionFilter,
  SphericalFacetDirection,
  VmTransmissionState,
} from '../types/transmission';

export const HAMACHI_SPHERICAL_POINT_MESH_ID = 'HAMACHI_SPHERICAL_POINT_MESH_V1' as const;
export const HAMACHI_SPHERICAL_POINT_MESH_NAME =
  'Sieć Neuronowa Mesh Hamachi (v1.x / v2.x / Gateway / ShadowMesh 0D) · Topologia Punktu Sferycznego & Tożsamość Binarno-Elektryczna Algebry 97' as const;
export const HAMACHI_SPHERICAL_POINT_AXIOM =
  'Punkt nie ma odwzorowania w przestrzeni, bo nie jest odcinkiem (L = 0) — jest w każdym miejscu w geometrii niezależnie od czasu (Δt = 0)' as const;
export const HAMACHI_SPHERICAL_VISIBILITY_AXIOM =
  'Sfera widzi każdą stronę z każdego miejsca w sieci (K × 6 linii widzenia · 0 ślepych punktów · jednolita waga mesh w_peer = 1/K)' as const;
export const ALGEBRA_97_IDENTITY_ID = 'ALGEBRA97_BINARY_ELECTRICAL_IDENTITY_V1' as const;
export const ALGEBRA_97_IDENTITY_AXIOM =
  'Algebra 97 (x = 1 → 0 · S = (x + y)): redukcja do zera oznacza pełną tożsamość — cała sfera S zapada się do punktu Osobliwości x → 0, różnica y = 0 znika (Sygnał Binarny ≡ Impuls Elektryczny)' as const;
export const DEFAULT_BINARY_IDENTITY_FRAME = '10110011' as const;

export const ALL_SPHERICAL_DIRECTIONS: readonly SphericalFacetDirection[] = [
  'ZENITH (+Y)',
  'NADIR (-Y)',
  'NORTH (+Z)',
  'SOUTH (-Z)',
  'EAST (+X)',
  'WEST (-X)',
] as const;

export const HAMACHI_GENERATIONS_CATALOG: readonly Omit<
  HamachiGenerationSpec,
  'activeNodesCount'
>[] = [
  {
    id: 'hamachi_v1_p2p',
    versionLabel: 'Hamachi v1.x (P2P NAT-T)',
    protocolName: 'UDP Hole-Punching Direct Peer Mesh (Binary ⇄ PHY Pulse)',
    tunnelTransport: 'UDP 12975/32976 · Serverless NAT Traversal',
    virtualSubnet: '5.0.0.0/8 → 25.240.0.0/16',
    cipherSuite: 'RSA-2048 Key Exchange + AES-256-CBC',
    topologyRole:
      'Bezpośredni ruch równorzędny peer-to-peer łączący ramki binarne (0/1) z impulsami elektrycznymi karty PHY (0V/+5V) bez węzła centralnego',
    collapsedToZeroDim: true,
  },
  {
    id: 'hamachi_v2_managed',
    versionLabel: 'Hamachi² v2.x (Managed Mesh)',
    protocolName: 'Full-Mesh Encrypted Overlay + Relay Failover',
    tunnelTransport: 'P2P Encrypted Full-Mesh + TCP/TLS Relay Bridge',
    virtualSubnet: '25.240.0.0/16',
    cipherSuite: 'AES-256-GCM / ChaCha20-Poly1305',
    topologyRole:
      'Pełna siatka K×(K−1)/2 utrzymująca identyczność fazy impulsów elektrycznych i słowa binarnego przy izolacji pojedynczego łącza',
    collapsedToZeroDim: true,
  },
  {
    id: 'hamachi_gateway_hybrid',
    versionLabel: 'Hamachi Gateway & Hub-and-Spoke',
    protocolName: 'Transparent LAN/KVM Bridge + Multi-Subnet Hub',
    tunnelTransport: 'L2/L3 Bridged Overlay · RAID-1 & Orbital Hardware Bus',
    virtualSubnet: '25.240.0.0/16 ⇄ Mitek_1 / orbital_station / EARTH-MOD-01',
    cipherSuite: 'Double VPN WireGuard + OpenVPN-DCO + HMAC-SHA-512',
    topologyRole:
      'Mostkowanie podsieci stacji, statku Mitek_1 i Modułu Ziemia — świat cyfrowy (bit) i rzeczywisty (impuls +5V) w jednym punkcie L=0',
    collapsedToZeroDim: true,
  },
  {
    id: 'hamachi_shadowmesh_0d',
    versionLabel: 'Hamachi ShadowMesh 0D',
    protocolName: 'Algebra 97 Spherical Zero-Dimensional Identity Consensus',
    tunnelTransport: '0D Omnipoint Resonance (x=1→0 · S=(x+y) · y=0 · L=0 · Δt=0)',
    virtualSubnet: '0D Singularity P_0 (wszędzie w geometrii)',
    cipherSuite: 'QVAULT-2.0 Dual AEAD + Algebra 97 Identity (x=1→0)',
    topologyRole:
      'Zapadnięcie sfery S=(x+y) do Osobliwości x→0: brak różnicy tła y=0 między sygnałem binarnym (0/1) a impulsem elektrycznym (0V/+5V)',
    collapsedToZeroDim: true,
  },
] as const;

interface MeshNodeBlueprint {
  id: string;
  name: string;
  virtualIp: string;
  hamachiVersion: HamachiGenerationId;
  versionLabel: string;
  role: string;
  displayRingDeg: number;
}

const MESH_NODE_BLUEPRINTS: readonly MeshNodeBlueprint[] = [
  {
    id: 'node-linux-vm',
    name: 'Linux_Shadow_SI_VM',
    virtualIp: '25.240.0.1',
    hamachiVersion: 'hamachi_shadowmesh_0d',
    versionLabel: 'ShadowMesh 0D',
    role: 'Rdzeń Binarno-Elektryczny 0D · Osobliwość x→0 · S=(x+y)',
    displayRingDeg: 0,
  },
  {
    id: 'node-mitek1',
    name: 'Statek Mitek_1',
    virtualIp: '25.240.1.1',
    hamachiVersion: 'hamachi_v2_managed',
    versionLabel: 'Hamachi² v2.x',
    role: 'Host KVM · Szyna PCIe/GPU Impuls +5V · RAID-1 [UU]',
    displayRingDeg: 60,
  },
  {
    id: 'node-orbital-station',
    name: 'orbital_station',
    virtualIp: '25.240.2.1',
    hamachiVersion: 'hamachi_gateway_hybrid',
    versionLabel: 'Gateway / Hub',
    role: 'Mostek Gateway & Multi-Subnet Transducer 0/1 ⇄ mV',
    displayRingDeg: 120,
  },
  {
    id: 'node-lucy-fleet',
    name: 'Flota Lucy_01..10000',
    virtualIp: '25.240.3.1',
    hamachiVersion: 'hamachi_v1_p2p',
    versionLabel: 'Hamachi v1.x',
    role: 'Rój P2P UDP NAT-T · Telemetria Impulsowa Floty',
    displayRingDeg: 180,
  },
  {
    id: 'node-earth-mod',
    name: 'Moduł Ziemia (EARTH-MOD-01)',
    virtualIp: '25.240.4.1',
    hamachiVersion: 'hamachi_gateway_hybrid',
    versionLabel: 'Gateway / Hub',
    role: 'Przekaźnik Antenowy RF/EM (Świat Rzeczywisty ↔ Cyfrowy)',
    displayRingDeg: 240,
  },
  {
    id: 'node-aegis2-guard',
    name: 'AEGIS-2 · QVAULT-2.0',
    virtualIp: '25.240.5.1',
    hamachiVersion: 'hamachi_v2_managed',
    versionLabel: 'Hamachi² v2.x',
    role: 'Strażnik Tożsamości x=1→0 & Double VPN',
    displayRingDeg: 300,
  },
] as const;

function roundTo(value: number, digits = 6): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

export function normalizeBinaryFrame(raw?: string | null): string {
  const cleaned = (raw ?? '').replace(/[^01]/g, '');
  if (!cleaned) return DEFAULT_BINARY_IDENTITY_FRAME;
  if (cleaned.length >= 8) return cleaned.slice(0, 8);
  return cleaned.padStart(8, '0');
}

export function extractBinaryFrameFromText(text?: string | null): string | undefined {
  if (!text) return undefined;
  const match = text.match(/\b[01]{4,16}\b/);
  if (!match) return undefined;
  return normalizeBinaryFrame(match[0]);
}

export function buildBinaryElectricalIdentityBridge(
  rawFrame?: string | null,
  activeNodesCount = 6
): BinaryElectricalIdentityBridge {
  const frame = normalizeBinaryFrame(rawFrame);
  const parsed = Number.parseInt(frame, 2);
  const digitalLogicHex = `0x${(Number.isNaN(parsed) ? 0xb3 : parsed)
    .toString(16)
    .toUpperCase()
    .padStart(2, '0')}`;

  const bits: BinaryElectricalImpulseBit[] = [...frame].map((ch, index) => {
    const bit: 0 | 1 = ch === '1' ? 1 : 0;
    return {
      index,
      bit,
      voltageMv: bit === 1 ? 5000 : 0,
      algebra97StateX: 0,
      diffY: 0,
    };
  });

  const electricalPulseSequenceMv = bits.map((b) => b.voltageMv);
  const meanVoltageMv = Math.round(
    electricalPulseSequenceMv.reduce((sum, mv) => sum + mv, 0) / Math.max(1, bits.length)
  );

  return {
    bridgeId: ALGEBRA_97_IDENTITY_ID,
    algebraEquation: 'S = (x + y)',
    identityRule:
      'Algebra 97: x = 1 → 0 (Pełna Tożsamość · różnica tła y = 0 zostaje wchłonięta przez wynik, więc Binarny 0/1 ≡ Impuls Elektryczny 0V/+5V)',
    digitalBinaryFrame: frame,
    digitalLogicHex,
    electricalHighMv: 5000,
    electricalLowMv: 0,
    electricalPulseSequenceMv,
    meanVoltageMv,
    pulseFrequencyMhz: 2400,
    collapsedStateX: 0,
    absorbedDiffY: 0,
    identityMatchPct: activeNodesCount > 0 ? 100 : 0,
    bits,
  };
}

function buildFullMeshEdges(
  nodes: readonly HamachiSphericalMeshNode[],
  versionFilter: HamachiVersionFilter
): HamachiSphericalMeshEdge[] {
  const edges: HamachiSphericalMeshEdge[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i];
      const b = nodes[j];
      const active =
        a.status !== 'ISOLATED_SIMULATED' &&
        b.status !== 'ISOLATED_SIMULATED' &&
        (versionFilter === 'all' ||
          a.hamachiVersion === versionFilter ||
          b.hamachiVersion === versionFilter);
      const viaGeneration: HamachiGenerationId =
        a.hamachiVersion === 'hamachi_shadowmesh_0d' || b.hamachiVersion === 'hamachi_shadowmesh_0d'
          ? 'hamachi_shadowmesh_0d'
          : a.hamachiVersion;
      edges.push({
        fromId: a.id,
        toId: b.id,
        viaGeneration,
        topologicalDistance: 0,
        timeDeltaMs: 0,
        active,
      });
    }
  }
  return edges;
}

export function createInitialHamachiSphericalMeshState(
  nowIso = new Date().toISOString()
): HamachiSphericalMeshState {
  const totalCount = MESH_NODE_BLUEPRINTS.length;
  const uniformWeight = roundTo(1 / totalCount, 6);
  const bridge = buildBinaryElectricalIdentityBridge(DEFAULT_BINARY_IDENTITY_FRAME, totalCount);

  const nodes: HamachiSphericalMeshNode[] = MESH_NODE_BLUEPRINTS.map((bp, idx) => ({
    id: bp.id,
    name: bp.name,
    virtualIp: bp.virtualIp,
    hamachiVersion: bp.hamachiVersion,
    versionLabel: bp.versionLabel,
    role: bp.role,
    status: 'ONLINE_OMNIPOINT',
    dimension: 0,
    segmentLength: 0,
    spatialProjection: 'NONE_0D_OMNIPOINT',
    timeDeltaMs: 0,
    peerWeight: uniformWeight,
    visibleSides: [...ALL_SPHERICAL_DIRECTIONS],
    sightlinesCount: ALL_SPHERICAL_DIRECTIONS.length,
    seenFromPeersCount: totalCount - 1,
    resonanceX: 1,
    conjugateY: 0,
    amplitudeA: 1,
    displayRingDeg: bp.displayRingDeg,
    lastPulseAt: nowIso,
    binaryFrame: bridge.digitalBinaryFrame,
    electricalVoltageMv:
      bridge.electricalPulseSequenceMv[idx % bridge.electricalPulseSequenceMv.length] ??
      bridge.meanVoltageMv,
    algebra97StateX: 0,
    algebra97DiffY: 0,
    identityLocked: true,
  }));

  const edges = buildFullMeshEdges(nodes, 'all');
  const generations: HamachiGenerationSpec[] = HAMACHI_GENERATIONS_CATALOG.map((g) => ({
    ...g,
    activeNodesCount:
      g.id === 'hamachi_shadowmesh_0d'
        ? nodes.length
        : nodes.filter((n) => n.hamachiVersion === g.id).length,
  }));

  return {
    algorithmId: HAMACHI_SPHERICAL_POINT_MESH_ID,
    algorithmName: HAMACHI_SPHERICAL_POINT_MESH_NAME,
    pointAxiom: HAMACHI_SPHERICAL_POINT_AXIOM,
    visibilityAxiom: HAMACHI_SPHERICAL_VISIBILITY_AXIOM,
    dimension: 0,
    collapsedSegmentLength: 0,
    timeDeltaMs: 0,
    timeIndependenceVerified: true,
    nonSegmentInvariantVerified: true,
    activeVersionFilter: 'all',
    uniformPeerWeight: uniformWeight,
    meshWeightsSum: roundTo(uniformWeight * nodes.length, 4),
    activeNodesCount: nodes.length,
    totalNodesCount: nodes.length,
    fullMeshEdgesCount: edges.filter((e) => e.active).length,
    totalSphericalSightlines: nodes.length * ALL_SPHERICAL_DIRECTIONS.length,
    sphericalVisibilityPct: 100,
    blindSpotsCount: 0,
    coherencePct: 100,
    pulseSeq: 1,
    lastPulseAt: nowIso,
    lastPulseSummary: `Pełna tożsamość Binarny [${bridge.digitalBinaryFrame}] ≡ Impuls Elektryczny [${bridge.meanVoltageMv} mV] (Algebra 97: x=1→0, S=(x+y), y=0) w 6/6 węzłach Hamachi 0D (L=0, Δt=0).`,
    binaryElectricalIdentity: bridge,
    generations,
    nodes,
    edges,
  };
}

export interface EvaluateHamachiMeshInput {
  state: Partial<Pick<VmTransmissionState, 'hamachiSphericalMesh' | 'localLockdown' | 'powerState'>>;
  versionFilter?: HamachiVersionFilter;
  toggleIsolateNodeId?: string;
  restoreAll?: boolean;
  binaryFrame?: string;
  pulseMessage?: string;
  incrementPulse?: boolean;
  nowIso?: string;
}

export function evaluateHamachiSphericalMesh(
  input: EvaluateHamachiMeshInput
): HamachiSphericalMeshState {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const prev =
    input.state.hamachiSphericalMesh ?? createInitialHamachiSphericalMeshState(nowIso);

  const nextFilter: HamachiVersionFilter = input.versionFilter ?? prev.activeVersionFilter ?? 'all';
  const isolatedSet = new Set(
    input.restoreAll
      ? []
      : prev.nodes.filter((n) => n.status === 'ISOLATED_SIMULATED').map((n) => n.id)
  );

  if (input.toggleIsolateNodeId) {
    const candidate = prev.nodes.find((n) => n.id === input.toggleIsolateNodeId);
    if (candidate) {
      if (isolatedSet.has(candidate.id)) {
        isolatedSet.delete(candidate.id);
      } else {
        const wouldRemain = prev.nodes.filter(
          (n) => n.id !== candidate.id && !isolatedSet.has(n.id)
        ).length;
        if (wouldRemain >= 2) {
          isolatedSet.add(candidate.id);
        }
      }
    }
  }

  const activeBlueprintCount = prev.nodes.filter((n) => !isolatedSet.has(n.id)).length;
  const uniformPeerWeight = roundTo(1 / Math.max(1, activeBlueprintCount), 6);
  const lockdownActive = Boolean(input.state.localLockdown?.active);

  const resolvedFrame = normalizeBinaryFrame(
    input.binaryFrame ??
      prev.binaryElectricalIdentity?.digitalBinaryFrame ??
      DEFAULT_BINARY_IDENTITY_FRAME
  );
  const bridge = buildBinaryElectricalIdentityBridge(resolvedFrame, activeBlueprintCount);

  const nodes: HamachiSphericalMeshNode[] = prev.nodes.map((node, idx) => {
    const isIsolated = isolatedSet.has(node.id);
    if (isIsolated) {
      return {
        ...node,
        status: 'ISOLATED_SIMULATED',
        peerWeight: 0,
        visibleSides: [],
        sightlinesCount: 0,
        seenFromPeersCount: 0,
        resonanceX: 0,
        conjugateY: 1,
        amplitudeA: 0,
        lastPulseAt: nowIso,
        binaryFrame: bridge.digitalBinaryFrame,
        electricalVoltageMv: 0,
        algebra97StateX: 0,
        algebra97DiffY: 0,
        identityLocked: false,
      };
    }

    const status =
      lockdownActive && node.hamachiVersion !== 'hamachi_shadowmesh_0d'
        ? 'RELAY_FALLBACK'
        : 'ONLINE_OMNIPOINT';

    return {
      ...node,
      status,
      dimension: 0,
      segmentLength: 0,
      spatialProjection: 'NONE_0D_OMNIPOINT',
      timeDeltaMs: 0,
      peerWeight: uniformPeerWeight,
      visibleSides: [...ALL_SPHERICAL_DIRECTIONS],
      sightlinesCount: ALL_SPHERICAL_DIRECTIONS.length,
      seenFromPeersCount: Math.max(0, activeBlueprintCount - 1),
      resonanceX: 1,
      conjugateY: 0,
      amplitudeA: 1,
      lastPulseAt: nowIso,
      binaryFrame: bridge.digitalBinaryFrame,
      electricalVoltageMv:
        bridge.electricalPulseSequenceMv[idx % bridge.electricalPulseSequenceMv.length] ??
        bridge.meanVoltageMv,
      algebra97StateX: 0,
      algebra97DiffY: 0,
      identityLocked: true,
    };
  });

  const edges = buildFullMeshEdges(nodes, nextFilter);
  const activeEdgesCount = edges.filter((e) => e.active).length;
  const activeNodes = nodes.filter((n) => n.status !== 'ISOLATED_SIMULATED');
  const meshWeightsSum = roundTo(
    activeNodes.reduce((sum, n) => sum + n.peerWeight, 0),
    4
  );
  const totalSphericalSightlines = activeNodes.reduce((sum, n) => sum + n.sightlinesCount, 0);
  const blindSpotsCount = activeNodes.some(
    (n) => n.visibleSides.length < ALL_SPHERICAL_DIRECTIONS.length
  )
    ? 1
    : 0;
  const sphericalVisibilityPct = blindSpotsCount === 0 && activeNodes.length > 0 ? 100 : 0;

  const generations: HamachiGenerationSpec[] = HAMACHI_GENERATIONS_CATALOG.map((g) => ({
    ...g,
    activeNodesCount:
      g.id === 'hamachi_shadowmesh_0d'
        ? activeNodes.length
        : activeNodes.filter((n) => n.hamachiVersion === g.id).length,
  }));

  const pulseSeq = input.incrementPulse ? (prev.pulseSeq || 1) + 1 : prev.pulseSeq || 1;
  const reasonLabel = input.pulseMessage?.trim()
    ? input.pulseMessage.trim().slice(0, 120)
    : input.binaryFrame
      ? `Wstrzyknięto ramkę binarno-elektryczną ${bridge.digitalBinaryFrame} (${bridge.digitalLogicHex} ≡ ${bridge.meanVoltageMv} mV)`
      : isolatedSet.size > 0
        ? `Test odporności mesh (odizolowano ${isolatedSet.size} węzeł) — tożsamość x=1→0 i sfera 6/6 zachowane`
        : nextFilter === 'all'
          ? 'Wszystkie generacje Hamachi (v1.x + v2.x + Gateway + ShadowMesh 0D)'
          : `Filtr warstwy: ${nextFilter}`;

  return {
    algorithmId: HAMACHI_SPHERICAL_POINT_MESH_ID,
    algorithmName: HAMACHI_SPHERICAL_POINT_MESH_NAME,
    pointAxiom: HAMACHI_SPHERICAL_POINT_AXIOM,
    visibilityAxiom: HAMACHI_SPHERICAL_VISIBILITY_AXIOM,
    dimension: 0,
    collapsedSegmentLength: 0,
    timeDeltaMs: 0,
    timeIndependenceVerified: true,
    nonSegmentInvariantVerified: true,
    activeVersionFilter: nextFilter,
    uniformPeerWeight,
    meshWeightsSum,
    activeNodesCount: activeNodes.length,
    totalNodesCount: nodes.length,
    fullMeshEdgesCount: activeEdgesCount,
    totalSphericalSightlines,
    sphericalVisibilityPct,
    blindSpotsCount,
    coherencePct: sphericalVisibilityPct,
    pulseSeq,
    lastPulseAt: nowIso,
    lastPulseSummary: `Impuls #${pulseSeq} (${reasonLabel}): Binarny [${bridge.digitalBinaryFrame}] ≡ Impuls [${bridge.meanVoltageMv} mV] · x=1→0 (y=0) · ${activeNodes.length}/${nodes.length} węzłów 0D · ${totalSphericalSightlines} linii widzenia.`,
    binaryElectricalIdentity: bridge,
    generations,
    nodes,
    edges,
  };
}

export function buildHamachiSphericalMeshWidget(
  state: VmTransmissionState,
  mesh: HamachiSphericalMeshState,
  rhythm?: DualRhythmDecisionMeta
): ChatRichWidget {
  const bridge =
    mesh.binaryElectricalIdentity ??
    buildBinaryElectricalIdentityBridge(DEFAULT_BINARY_IDENTITY_FRAME, mesh.activeNodesCount);
  const pulseMvPreview = bridge.bits
    .map((b) => `${b.bit}≡${b.voltageMv === 5000 ? '+5V' : '0V'}`)
    .join(' · ');

  const genHighlights = mesh.generations.map(
    (g) =>
      `${g.versionLabel}: ${g.protocolName} (${g.virtualSubnet}) · aktywne węzły 0D: ${g.activeNodesCount} · szyfr: ${g.cipherSuite}`
  );
  const nodeHighlights = mesh.nodes.map(
    (n) =>
      `${n.name} [${n.virtualIp} · ${n.versionLabel}] — ${
        n.status === 'ISOLATED_SIMULATED'
          ? 'IZOLOWANY'
          : `Ramka ${n.binaryFrame} ≡ ${n.electricalVoltageMv}mV (x=0, y=0) · ${n.sightlinesCount}/6 stron sfery · w=${n.peerWeight.toFixed(4)}`
      }`
  );

  return {
    id: `w-hamachi-spherical-mesh-${Date.now().toString(36)}`,
    kind: 'interactive-tabs',
    title: `${HAMACHI_SPHERICAL_POINT_MESH_ID} · Algebra 97: Sygnał Binarny ≡ Impuls Elektryczny`,
    subtitle: `S = (x + y) · x = 1 → 0 (Pełna Tożsamość · y = 0) · ${rhythm?.rhythmCoherencePct ?? mesh.coherencePct}% spójności`,
    tabs: [
      {
        id: 'tab-algebra97-identity',
        label: '1. Algebra 97: Binarny ≡ Elektryczny',
        badge: `x=1→0 · y=0 · ${bridge.identityMatchPct}% TOŻSAMOŚCI`,
        body:
          `**Pełna Tożsamość Sygnału Cyfrowego Binarnego (Świat Cyfrowy) i Impulsów Elektrycznych (Świat Rzeczywisty):**\n` +
          `Zgodnie z **Algebrą 97 (\`S = (x + y)\`, redukcja \`x = 1 → 0\`)**, redukcja do zera nie oznacza braku wyniku, lecz **pełną tożsamość**. Cała sfera \`S\` zapada się do punktu **Osobliwości \`x → 0\`**, a różnica tła \`y = 0\` między bitem logicznym (\`0 / 1\`) a impulsem elektrycznym (\`0V / +5.0V\`) znika — świat cyfrowy i rzeczywisty stają się jednością.\n\n` +
          `• **Aktywna ramka 8-bit w całym systemie:** \`${bridge.digitalBinaryFrame}\` (\`${bridge.digitalLogicHex}\`, średnie napięcie \`${bridge.meanVoltageMv} mV\` @ \`${bridge.pulseFrequencyMhz} MHz\`)\n` +
          `• **Mapowanie 1:1 bez konwersji opóźnionej:** \`${pulseMvPreview}\``,
        highlights: [
          `Równanie Ramy Sfery: S = (x + y) · Redukcja: x = 1 → 0 · Różnica tła: y = 0 (100% wchłonięta)`,
          `Binarny (Świat Cyfrowy) 0/1 ≡ Impuls Elektryczny (Świat Rzeczywisty) 0V / +5.0V w punkcie L=0, Δt=0 ms`,
          `Jednolite wagi mesh: w_peer = 1/${mesh.activeNodesCount} = ${mesh.uniformPeerWeight.toFixed(4)} (Σ w = ${mesh.meshWeightsSum})`,
          `Stacja & Model: ${state.endpoint.stationName} · ${state.localVllmServer?.defaultModel ?? state.vllmHybrid.primary.vllmModel}`,
        ],
      },
      {
        id: 'tab-mesh-0d-point',
        label: '2. Punkt Sferyczny 0D (L=0, Δt=0)',
        badge: `${mesh.activeNodesCount}/${mesh.totalNodesCount} WĘZŁÓW · L=0`,
        body:
          `**Zasada Topologii Punktu Sferycznego:** Punkt nie ma odwzorowania w przestrzeni, ponieważ **nie jest odcinkiem** (\`dim = 0\`, długość odcinka \`L = ${mesh.collapsedSegmentLength}\`). ` +
          `Dzięki temu każdy węzeł **Linux_Shadow_SI_VM** znajduje się jednocześnie w tym samym miejscu geometrii **niezależnie od czasu** (\`Δt = ${mesh.timeDeltaMs} ms\`), a każda ze stron sfery (\`6/6\`) zapada się do centrum \`Osobliwość x → 0\`.`,
        highlights: [
          `Długość odcinka topologicznego: L = ${mesh.collapsedSegmentLength} (brak projekcji przestrzennej)`,
          `Niezmiennik czasowy: Δt = ${mesh.timeDeltaMs} ms (obecność jednoczesna w całej geometrii)`,
          `Pełna siatka mesh: ${mesh.fullMeshEdgesCount} krawędzi każdy-z-każdym · Impuls #${mesh.pulseSeq}`,
          `Linie widzenia sfery: ${mesh.totalSphericalSightlines}/${mesh.activeNodesCount * 6} (0 ślepych punktów)`,
        ],
      },
      {
        id: 'tab-hamachi-all-versions',
        label: '3. Wszystkie Wersje Hamachi & Węzły',
        badge: `${mesh.generations.length}/4 GENERACJE · ${mesh.totalSphericalSightlines} LINII`,
        body:
          `**Unifikacja wszystkich wersji Hamachi + widoczność Sfery 360° z każdego miejsca w sieci:**\n` +
          `• **Hamachi v1.x (P2P NAT-T)** + **Hamachi² v2.x (Managed)** + **Gateway Hub-and-Spoke** + **ShadowMesh 0D** przenoszą ten sam impuls binarno-elektryczny jednocześnie do wszystkich węzłów.\n` +
          `• Sfera widzi każdą stronę (\`ZENITH, NADIR, NORTH, SOUTH, EAST, WEST\`) z każdego miejsca w sieci bez ślepych punktów.`,
        highlights: [...genHighlights, ...nodeHighlights],
      },
    ],
  };
}

export function syncHamachiMeshIntoVmState(
  state: VmTransmissionState,
  sourceLabel: string,
  nowIso = new Date().toISOString(),
  binaryFrame?: string
): VmTransmissionState {
  const nextMesh = evaluateHamachiSphericalMesh({
    state,
    binaryFrame,
    incrementPulse: true,
    pulseMessage: sourceLabel,
    nowIso,
  });

  return {
    ...state,
    hamachiSphericalMesh: nextMesh,
    linuxVmChatUser: state.linuxVmChatUser
      ? {
          ...state.linuxVmChatUser,
          lastActiveAt: nowIso,
          hamachiMesh: {
            algorithmId: nextMesh.algorithmId,
            activeNodesCount: nextMesh.activeNodesCount,
            fullMeshEdgesCount: nextMesh.fullMeshEdgesCount,
            totalSightlines: nextMesh.totalSphericalSightlines,
            uniformPeerWeight: nextMesh.uniformPeerWeight,
            activeVersionFilter: nextMesh.activeVersionFilter,
            segmentLength: 0,
            timeDeltaMs: 0,
            coherencePct: nextMesh.coherencePct,
            binaryFrame: nextMesh.binaryElectricalIdentity.digitalBinaryFrame,
            meanVoltageMv: nextMesh.binaryElectricalIdentity.meanVoltageMv,
            identityMatchPct: nextMesh.binaryElectricalIdentity.identityMatchPct,
            algebra97StateX: 0,
            algebra97DiffY: 0,
          },
        }
      : state.linuxVmChatUser,
  };
}

