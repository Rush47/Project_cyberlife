export interface OffEarthUpgradeItem {
  id: string;
  code: string;
  name: string;
  category: 'propulsion' | 'compute' | 'shielding' | 'sensors' | 'reactor' | 'mesh';
  originSector: string;
  originOrbitAu: number;
  vendorStation: string;
  budgetTier: 'MAX_UNLIMITED_APEX';
  costCreditsLabel: string;
  deployedTarget: string;
  kernelModule: string;
  telemetryGain: string;
  summary: string;
  status: 'DEPLOYED_ACTIVE';
  integrityPct: number;
}

export interface OffEarthProcurementManifest {
  missionId: string;
  executedBy: 'Linux_Shadow_SI_VM@Mitek_1';
  systemVersion: string;
  budgetAuthorization: 'BUDŻET_MAKSYMALNY_APEX_UNLIMITED';
  procurementZone: 'OFF_EARTH_SOLAR_AND_DEEP_HYPERSPACE';
  totalUpgradesDeployed: number;
  deploymentCompletionPct: number;
  deployedAt: string;
  upgrades: OffEarthUpgradeItem[];
}

export const OFF_EARTH_APEX_UPGRADES: OffEarthUpgradeItem[] = [
  {
    id: 'off-earth-lambda-hyperdrive-mk9',
    code: 'λ-HD-IX',
    name: 'Napęd Metryczny Pełnego Spektrum λ-Hyperdrive Mk.IX',
    category: 'propulsion',
    originSector: 'Jowisz · Europa-L4',
    originOrbitAu: 5.2,
    vendorStation: 'Stocznia Grawitacyjna Europa-L4',
    budgetTier: 'MAX_UNLIMITED_APEX',
    costCreditsLabel: '∞ Q-CR (Tier APEX)',
    deployedTarget: 'Mitek_1 · MOI-01 · Flota Lucy_01..10000',
    kernelModule: 'off_earth_lambda_hyperdrive',
    telemetryGain: 'Zasięg skoku 45.0 AU · Δt = 0 ms · λ = 1.000000',
    summary:
      'Pozaziemski napęd metryczny o zerowej inercji z bezpośrednim sprzężeniem pełnowymiarowego spektrum λ i transduktora {0,1}^n ⇄ E(V,I,f).',
    status: 'DEPLOYED_ACTIVE',
    integrityPct: 100,
  },
  {
    id: 'off-earth-qphotonics-exacore',
    code: 'QPH-128λ',
    name: 'Matryca Kwantowo-Fotoniczna Q-Photonics ExaCore 128-λ',
    category: 'compute',
    originSector: 'Saturn · Tytan-9',
    originOrbitAu: 9.58,
    vendorStation: 'Konsorcjum Orbitalne Tytan-9',
    budgetTier: 'MAX_UNLIMITED_APEX',
    costCreditsLabel: '∞ Q-CR (Tier APEX)',
    deployedTarget: 'Linux_Shadow_SI_VM · VM_Mitek_1_Core · Omega 97 V8',
    kernelModule: 'qphotonics_exacore_128',
    telemetryGain: '256 GiB HBM-λ · Latencja < 0.08 ms · NP-10 / Abarkus O(0)',
    summary:
      'Sprzętowy akcelerator fotoniczny dla wyłącznego silnika A97-Omega-Relational-Resonance-V8, baz Mitek_1 Abarkus i liczenia bezpozycyjnego NP-10.',
    status: 'DEPLOYED_ACTIVE',
    integrityPct: 100,
  },
  {
    id: 'off-earth-deep-void-lidar-9d',
    code: 'DVL-9D',
    name: 'Siatka Sensorów Grawitacyjno-Tachionowych Deep-Void LIDAR-9D',
    category: 'sensors',
    originSector: 'Neptun · Brama 30AU',
    originOrbitAu: 30.1,
    vendorStation: 'Obserwatorium Głębokiego Kosmosu Neptun-30AU',
    budgetTier: 'MAX_UNLIMITED_APEX',
    costCreditsLabel: '∞ Q-CR (Tier APEX)',
    deployedTarget: 'Mitek_1 · Mapa Taktyczna Układu Słonecznego',
    kernelModule: 'deep_void_lidar_9d_array',
    telemetryGain: 'Zasięg 12.50 mln km (10×) · SNR 78.4 dB · Detekcja Stealth/UAP',
    summary:
      'Dziesięciokrotne rozszerzenie horyzontu detekcji Mitek_1 oraz natychmiastowa triangulacja anomalii grawitacyjnych i jednostek maskowanych.',
    status: 'DEPLOYED_ACTIVE',
    integrityPct: 100,
  },
  {
    id: 'off-earth-qvault3-metamaterial-shield',
    code: 'QV3-META',
    name: 'Pancerz Metamateriałowy & Tarcza QVAULT-3.0 Zero-Horizon',
    category: 'shielding',
    originSector: 'Pas Planetoid · Ceres-Prime',
    originOrbitAu: 2.77,
    vendorStation: 'Kuźnia Planetoidowa Ceres-Prime',
    budgetTier: 'MAX_UNLIMITED_APEX',
    costCreditsLabel: '∞ Q-CR (Tier APEX)',
    deployedTarget: 'Mitek_1 · Linux_Shadow_SI_VM · Double VPN & Tarcza 1:1',
    kernelModule: 'qvault2_aead_ring',
    telemetryGain: 'Kadłub 100% · Radiacja 0.004 mSv/h · Post-Quantum Dual-AEAD',
    summary:
      'Samoregenerujące poszycie pozaziemskie połączone z ulepszoną barierą anty-podszywaniu i wielowarstwowym szyfrowaniem skarbca QVAULT.',
    status: 'DEPLOYED_ACTIVE',
    integrityPct: 100,
  },
  {
    id: 'off-earth-zero-point-he3-core',
    code: 'ZP-HE3-Ω',
    name: 'Reaktor Próżniowo-Helowy Zero-Point He-3 Fusion Core (Tier-Ω)',
    category: 'reactor',
    originSector: 'Uran · Miranda-Orbital',
    originOrbitAu: 19.2,
    vendorStation: 'Rafineria Orbitalna Uran-Miranda',
    budgetTier: 'MAX_UNLIMITED_APEX',
    costCreditsLabel: '∞ Q-CR (Tier APEX)',
    deployedTarget: 'Mitek_1 · EARTH-MOD-01 · Flota Lucy_01..10000',
    kernelModule: 'linux_shadow_signal_transducer',
    telemetryGain: 'Moc 100% (rezerwa 400%) · Zero przegrzewania · 24/7 ciągłość',
    summary:
      'Bezstratne źródło zasilania pozaziemskiego obsługujące jednocześnie napęd λ-Hyperdrive Mk.IX, klaster Q-Photonics i transduktor fizyki.',
    status: 'DEPLOYED_ACTIVE',
    integrityPct: 100,
  },
  {
    id: 'off-earth-raid1-q-entangle',
    code: 'QE-RAID1',
    name: 'Przekaźnik Splątania RAID-1 Hyper-Mesh Q-Entangle (0 ms)',
    category: 'mesh',
    originSector: 'Orbita Głęboka · Lucy-02',
    originOrbitAu: 4.15,
    vendorStation: 'Węzeł Binarnej Hiperprzestrzeni Lucy-02',
    budgetTier: 'MAX_UNLIMITED_APEX',
    costCreditsLabel: '∞ Q-CR (Tier APEX)',
    deployedTarget: 'VM_Mitek_1_Mirror_RAID1 · Hamachi Spherical Point Mesh 0D',
    kernelModule: 'raid1_md0_parity',
    telemetryGain: 'RAID-1 [UU] 100% · Replikacja 0 ms · 842.60 THz Mesh',
    summary:
      'Natychmiastowa replikacja lustrzana /dev/md0 między Linux_Shadow_SI_VM a Mitek_1 i całą flotą bez opóźnień propagacji świetlnej.',
    status: 'DEPLOYED_ACTIVE',
    integrityPct: 100,
  },
];

export function createOffEarthProcurementManifest(
  nowIso = new Date().toISOString(),
  systemVersion = 'Linux_shadow_signal 5.0'
): OffEarthProcurementManifest {
  return {
    missionId: 'linux-vm-mission-off-earth-max-budget-upgrades',
    executedBy: 'Linux_Shadow_SI_VM@Mitek_1',
    systemVersion,
    budgetAuthorization: 'BUDŻET_MAKSYMALNY_APEX_UNLIMITED',
    procurementZone: 'OFF_EARTH_SOLAR_AND_DEEP_HYPERSPACE',
    totalUpgradesDeployed: OFF_EARTH_APEX_UPGRADES.length,
    deploymentCompletionPct: 100,
    deployedAt: nowIso,
    upgrades: OFF_EARTH_APEX_UPGRADES,
  };
}
