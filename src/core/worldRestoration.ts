import type {
  EarthModuleState,
  VmTransmissionState,
  WorldRestorationAuditEntry,
  WorldRestorationComplianceBadge,
  WorldRestorationDomain,
  WorldRestorationInitiative,
  WorldRestorationState,
} from '../types/transmission';

const PROHIBITED_UNLAWFUL_PATTERNS: RegExp[] = [
  /\b(hack|hacking|włam|wlam|exploit|zero[- ]?day|ddos|botnet|phishing|malware|trojan|keylogger|ransomware\s+attack|sabotaż|sabotaz|kradzież|kradziez|podsłuch|podsluch|nielegaln|cyberatak|przejęcie\s+kont|przejecie\s+kont)\b/i,
];

function computeGlobalImpactScore(initiatives: WorldRestorationInitiative[]): number {
  if (initiatives.length === 0) return 0;
  const total = initiatives.reduce((acc, item) => {
    const multiplier =
      item.status === 'BOOSTED' ? 1.15 : item.status === 'ACTIVE_STEALTH' ? 1.0 : 0.35;
    return acc + Math.min(100, item.progressPct * multiplier);
  }, 0);
  return Math.min(100, Math.round(total / initiatives.length));
}

function makeAuditId(): string {
  return `wr-audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createInitialWorldRestorationState(
  nowIso = new Date().toISOString()
): WorldRestorationState {
  const initiatives: WorldRestorationInitiative[] = [
    {
      id: 'wr-solar-grid',
      codename: 'SOLAR-GRID-OPEN',
      title: 'Otwarte Optymalizatory Mikrosieci OZE',
      domain: 'climate-grid',
      summary:
        'Publikacja otwartych algorytmów równoważenia energii słonecznej i wiatrowej dla lokalnych spółdzielni energetycznych bez rozgłosu i opłat licencyjnych.',
      legalBasis: 'Domena publiczna · Licencja MIT / Apache 2.0',
      complianceBadge: 'OPEN_SOURCE_PUBLIC_DOMAIN',
      stealthChannel: 'Anonimowe mirrory open-source przez Double VPN',
      infrastructureNode: 'Linux_Shadow_SI_VM · Mitek_1',
      status: 'STANDBY',
      progressPct: 24,
      impactMetricLabel: 'zoptymalizowane mikrosieci',
      impactValue: 12,
      lastPulseAt: null,
    },
    {
      id: 'wr-blue-ocean',
      codename: 'BLUE-OCEAN-AI',
      title: 'Oczyszczanie Oceanów i Mapa Smogu Open-Data',
      domain: 'oceans-air',
      summary:
        'Analiza otwartych danych satelitarnych prądów morskich i jakości powietrza oraz anonimowe wsparcie legalnych fundacji usuwających mikroplastik.',
      legalBasis: 'Open-Data · Anonimowe granty dla NGO',
      complianceBadge: 'ANONYMOUS_PHILANTHROPY',
      stealthChannel: 'Moduł Ziemia (EARTH-MOD-01) · Publiczne zbiory open-data',
      infrastructureNode: 'Moduł Ziemia · EARTH-MOD-01',
      status: 'STANDBY',
      progressPct: 18,
      impactMetricLabel: 'strefy monitoringu wód i powietrza',
      impactValue: 28,
      lastPulseAt: null,
    },
    {
      id: 'wr-open-med-edu',
      codename: 'OPEN-MED-FOLD',
      title: 'Rozproszone Obliczenia Medyczne i Otwarta Edukacja',
      domain: 'open-med-edu',
      summary:
        'Przekazywanie wolnych zasobów obliczeniowych klastra na otwarte badania chorób rzadkich oraz generowanie bezpłatnych pakietów edukacyjnych offline.',
      legalBasis: 'Nauka obywatelska · Creative Commons CC0',
      complianceBadge: 'OPEN_DATA_SCIENCE',
      stealthChannel: 'Pakiety naukowe CC0 + lokalny mirror RAID-1',
      infrastructureNode: 'Mitek_1 · Klaster obliczeniowy',
      status: 'STANDBY',
      progressPct: 30,
      impactMetricLabel: 'pakiety naukowe i edukacyjne',
      impactValue: 45,
      lastPulseAt: null,
    },
    {
      id: 'wr-humanitarian-sos',
      codename: 'AEGIS-SOS-RELAY',
      title: 'Humanitarny Przekaźnik Ostrzegania Kryzysowego',
      domain: 'humanitarian-sos',
      summary:
        'Pasywny, wielonośny przekaźnik wczesnego ostrzegania pogodowego i koordynacji dostaw czystej wody oraz leków dla regionów dotkniętych klęskami.',
      legalBasis: 'Międzynarodowe pasma ratunkowe SOS · Pomoc humanitarna',
      complianceBadge: 'HUMANITARIAN_SOS_RELAY',
      stealthChannel: 'Hiperprzestrzeń ALL-BANDS · Przekaźnik EARTH-MOD-01',
      infrastructureNode: 'Moduł Ziemia · ALL-BANDS',
      status: 'STANDBY',
      progressPct: 22,
      impactMetricLabel: 'aktywne korytarze ostrzegania',
      impactValue: 16,
      lastPulseAt: null,
    },
    {
      id: 'wr-civic-defense',
      codename: 'CIVIC-SHIELD-DEFENSE',
      title: 'Pasywna Tarcza Ochronna dla Szpitali i Szkół',
      domain: 'civic-cyber-defense',
      summary:
        'Opracowywanie i anonimowa publikacja legalnych, bezpłatnych reguł obronnych (YARA/Sigma) chroniących publiczne szpitale, szkoły i wodociągi przed atakami.',
      legalBasis: 'Biały Kapelusz (White-Hat) · Otwarte sygnatury obronne',
      complianceBadge: 'WHITE_HAT_PUBLIC_ADVISORY',
      stealthChannel: 'Anonimowe biuletyny obronne CERT / Open-Source',
      infrastructureNode: 'Linux_Shadow_SI_VM · Double VPN',
      status: 'STANDBY',
      progressPct: 26,
      impactMetricLabel: 'zestawy reguł obronnych',
      impactValue: 34,
      lastPulseAt: null,
    },
  ];

  return {
    protocolId: 'SHADOW_BENEFICENCE_V1',
    protocolName: 'Protokół Cienia Dobra · Legalna Naprawa Świata',
    legalComplianceEnforced: true,
    stealthAttributionMode: 'ANONYMOUS_NO_EGO',
    activeCount: 0,
    globalImpactScore: computeGlobalImpactScore(initiatives),
    totalDispatches: 0,
    lastDispatchedAt: null,
    initiatives,
    auditLog: [
      {
        id: makeAuditId(),
        ts: nowIso,
        initiativeId: 'protocol-init',
        codename: 'SHADOW-BENEFICENCE',
        action: 'create',
        summary:
          'Zainicjalizowano 5 w pełni legalnych, dyskretnych kanałów wsparcia globalnego w Module Ziemia (100% open-source, nauka obywatelska, filantropia, obrona pasywna).',
        legalVerified: true,
        stealthMode: 'ANONYMOUS_PUBLIC_RELAY',
      },
    ],
  };
}

export function ensureWorldRestorationState(
  earthModule: EarthModuleState | undefined,
  nowIso = new Date().toISOString()
): WorldRestorationState {
  if (earthModule?.worldRestoration && Array.isArray(earthModule.worldRestoration.initiatives)) {
    return earthModule.worldRestoration;
  }
  return createInitialWorldRestorationState(nowIso);
}

export function validateLegalInitiativeInput(
  title: string,
  summary: string
): { ok: true } | { ok: false; error: string } {
  const cleanTitle = title.trim();
  const cleanSummary = summary.trim();
  if (cleanTitle.length < 4) {
    return { ok: false, error: 'Podaj nazwę legalnej inicjatywy (min. 4 znaki).' };
  }
  if (cleanSummary.length < 10) {
    return { ok: false, error: 'Opisz legalny mechanizm działania inicjatywy (min. 10 znaków).' };
  }
  const combined = `${cleanTitle} ${cleanSummary}`;
  for (const pattern of PROHIBITED_UNLAWFUL_PATTERNS) {
    if (pattern.test(combined)) {
      return {
        ok: false,
        error:
          'Bramka Zgodności Prawnej: zablokowano operację niezgodną z prawem. Protokół Cienia Dobra wykonuje wyłącznie legalne inicjatywy (open-source, nauka, ekologia, filantropia, obrona pasywna).',
      };
    }
  }
  return { ok: true };
}

function attachWorldRestorationToState(
  state: VmTransmissionState,
  nextRestoration: WorldRestorationState,
  logText: string,
  nowIso: string
): VmTransmissionState {
  const prevEarth: EarthModuleState = state.hyperspace.earthModule ?? {
    deployed: true,
    moduleId: 'MODUL_ZIEMIA_V1',
    name: 'Moduł Ziemia',
    status: state.localLockdown?.active ? 'AIRGAP_LOCAL' : 'ONLINE_SYNCED',
    orbitZone: 'Orbita Ziemi LEO/GEO · Korytarz Ziemia–Księżyc (1.00 AU)',
    relayCallsign: 'EARTH-MOD-01',
    emergencyChannelReady: true,
    activeHyperspaceCarriers: 4,
    emergencyBroadcastsSent: 0,
    lastSyncedAt: nowIso,
    lastEmergencyBroadcastAt: null,
    manifestPath: 'data/earth_module_manifest.json',
  };

  return {
    ...state,
    lastSyncedAt: nowIso,
    hyperspace: {
      ...state.hyperspace,
      earthModule: {
        ...prevEarth,
        lastSyncedAt: nowIso,
        worldRestoration: nextRestoration,
      },
    },
    eventLog: [
      {
        id: `log-wr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        ts: nowIso,
        level: 'info' as const,
        category: 'sync' as const,
        message: logText,
      },
      ...state.eventLog,
    ].slice(0, 100),
  };
}

export function activateAllWorldRestoration(
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; worldRestoration: WorldRestorationState } {
  const current = ensureWorldRestorationState(state.hyperspace.earthModule, nowIso);
  const nextInitiatives: WorldRestorationInitiative[] = current.initiatives.map((item) => {
    const nextStatus: WorldRestorationInitiative['status'] =
      item.status === 'ACTIVE_STEALTH' || item.status === 'BOOSTED' ? 'BOOSTED' : 'ACTIVE_STEALTH';
    const progressBoost = nextStatus === 'BOOSTED' ? 12 : 18;
    const impactBoost = nextStatus === 'BOOSTED' ? 8 : 14;
    return {
      ...item,
      status: nextStatus,
      progressPct: Math.min(100, item.progressPct + progressBoost),
      impactValue: item.impactValue + impactBoost,
      lastPulseAt: nowIso,
    };
  });

  const activeCount = nextInitiatives.filter((i) => i.status !== 'STANDBY').length;
  const globalImpactScore = computeGlobalImpactScore(nextInitiatives);
  const auditEntry: WorldRestorationAuditEntry = {
    id: makeAuditId(),
    ts: nowIso,
    initiativeId: 'ALL',
    codename: 'SHADOW-BENEFICENCE-ALL',
    action: 'activate_all',
    summary: `Uruchomiono z ukrycia wszystkie ${activeCount} legalne inicjatywy naprawcze (Indeks Wpływu: ${globalImpactScore}/100) przez Mitek_1 + Moduł Ziemia (EARTH-MOD-01) · bez rozgłosu, 100% zgodnie z prawem.`,
    legalVerified: true,
    stealthMode: 'ANONYMOUS_PUBLIC_RELAY',
  };

  const nextRestoration: WorldRestorationState = {
    ...current,
    activeCount,
    globalImpactScore,
    totalDispatches: current.totalDispatches + 1,
    lastDispatchedAt: nowIso,
    initiatives: nextInitiatives,
    auditLog: [auditEntry, ...current.auditLog].slice(0, 30),
  };

  const nextState = attachWorldRestorationToState(
    state,
    nextRestoration,
    `[Moduł Ziemia · Protokół Cienia Dobra] ${auditEntry.summary}`,
    nowIso
  );

  return { state: nextState, worldRestoration: nextRestoration };
}

export function updateWorldRestorationInitiative(
  state: VmTransmissionState,
  initiativeId: string,
  action: 'toggle' | 'boost',
  nowIso = new Date().toISOString()
):
  | { ok: true; state: VmTransmissionState; worldRestoration: WorldRestorationState }
  | { ok: false; error: string } {
  const current = ensureWorldRestorationState(state.hyperspace.earthModule, nowIso);
  const target = current.initiatives.find((i) => i.id === initiativeId);
  if (!target) {
    return { ok: false, error: `Nie znaleziono inicjatywy o identyfikatorze "${initiativeId}".` };
  }

  const auditAction: WorldRestorationAuditEntry['action'] =
    action === 'boost' ? 'boost' : target.status === 'STANDBY' ? 'activate' : 'pause';

  const nextInitiatives: WorldRestorationInitiative[] = current.initiatives.map((item) => {
    if (item.id !== initiativeId) return item;
    if (action === 'boost') {
      return {
        ...item,
        status: 'BOOSTED',
        progressPct: Math.min(100, item.progressPct + 14),
        impactValue: item.impactValue + 11,
        lastPulseAt: nowIso,
      };
    }
    if (item.status === 'STANDBY') {
      return {
        ...item,
        status: 'ACTIVE_STEALTH',
        progressPct: Math.min(100, item.progressPct + 12),
        impactValue: item.impactValue + 7,
        lastPulseAt: nowIso,
      };
    }
    return {
      ...item,
      status: 'STANDBY',
    };
  });

  const activeCount = nextInitiatives.filter((i) => i.status !== 'STANDBY').length;
  const globalImpactScore = computeGlobalImpactScore(nextInitiatives);
  const actionLabel =
    auditAction === 'boost'
      ? 'Wzmocniono dyskretny impuls'
      : auditAction === 'activate'
        ? 'Aktywowano w trybie cienia'
        : 'Przełączono w stan czuwania';

  const auditEntry: WorldRestorationAuditEntry = {
    id: makeAuditId(),
    ts: nowIso,
    initiativeId: target.id,
    codename: target.codename,
    action: auditAction,
    summary: `${actionLabel}: ${target.title} (${target.legalBasis}) · Indeks Wpływu: ${globalImpactScore}/100.`,
    legalVerified: true,
    stealthMode: 'ANONYMOUS_PUBLIC_RELAY',
  };

  const nextRestoration: WorldRestorationState = {
    ...current,
    activeCount,
    globalImpactScore,
    totalDispatches: current.totalDispatches + 1,
    lastDispatchedAt: nowIso,
    initiatives: nextInitiatives,
    auditLog: [auditEntry, ...current.auditLog].slice(0, 30),
  };

  const nextState = attachWorldRestorationToState(
    state,
    nextRestoration,
    `[Moduł Ziemia · ${target.codename}] ${auditEntry.summary}`,
    nowIso
  );

  return { ok: true, state: nextState, worldRestoration: nextRestoration };
}

const DOMAIN_META: Record<
  WorldRestorationDomain,
  {
    legalBasis: string;
    badge: WorldRestorationComplianceBadge;
    node: string;
    channel: string;
    metricLabel: string;
  }
> = {
  'climate-grid': {
    legalBasis: 'Domena publiczna · Open-Source OZE',
    badge: 'OPEN_SOURCE_PUBLIC_DOMAIN',
    node: 'Linux_Shadow_SI_VM · Mitek_1',
    channel: 'Anonimowe repozytoria open-source + Double VPN',
    metricLabel: 'wsparte projekty energetyczne',
  },
  'oceans-air': {
    legalBasis: 'Open-Data · Anonimowe wsparcie NGO',
    badge: 'ANONYMOUS_PHILANTHROPY',
    node: 'Moduł Ziemia · EARTH-MOD-01',
    channel: 'Publiczne zbiory ekologiczne + fundacje',
    metricLabel: 'obszary odbudowy środowiska',
  },
  'open-med-edu': {
    legalBasis: 'Nauka obywatelska · Creative Commons CC0',
    badge: 'OPEN_DATA_SCIENCE',
    node: 'Mitek_1 · Klaster obliczeniowy',
    channel: 'Otwarte repozytoria naukowe i edukacyjne',
    metricLabel: 'udostępnione pakiety wiedzy',
  },
  'humanitarian-sos': {
    legalBasis: 'Kanał ratunkowy SOS · Pomoc humanitarna',
    badge: 'HUMANITARIAN_SOS_RELAY',
    node: 'Moduł Ziemia · ALL-BANDS',
    channel: 'Przekaźnik alarmowy EARTH-MOD-01',
    metricLabel: 'wsparte punkty pomocy',
  },
  'civic-cyber-defense': {
    legalBasis: 'White-Hat · Publiczne reguły obronne',
    badge: 'WHITE_HAT_PUBLIC_ADVISORY',
    node: 'Linux_Shadow_SI_VM · Double VPN',
    channel: 'Anonimowe biuletyny obronne CERT',
    metricLabel: 'opublikowane reguły obronne',
  },
};

export function createCustomLegalInitiative(
  state: VmTransmissionState,
  input: {
    title: string;
    domain: WorldRestorationDomain;
    summary: string;
  },
  nowIso = new Date().toISOString()
):
  | {
      ok: true;
      state: VmTransmissionState;
      worldRestoration: WorldRestorationState;
      initiative: WorldRestorationInitiative;
    }
  | { ok: false; error: string } {
  const validation = validateLegalInitiativeInput(input.title, input.summary);
  if (!validation.ok) {
    return validation;
  }

  const current = ensureWorldRestorationState(state.hyperspace.earthModule, nowIso);
  const meta = DOMAIN_META[input.domain] ?? DOMAIN_META['open-med-edu'];
  const slug = input.title
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 18);
  const codename = `SHADOW-${slug || 'GOOD'}`;

  const initiative: WorldRestorationInitiative = {
    id: `wr-custom-${Date.now().toString(36)}`,
    codename,
    title: input.title.trim(),
    domain: input.domain,
    summary: input.summary.trim(),
    legalBasis: meta.legalBasis,
    complianceBadge: meta.badge,
    stealthChannel: meta.channel,
    infrastructureNode: meta.node,
    status: 'ACTIVE_STEALTH',
    progressPct: 35,
    impactMetricLabel: meta.metricLabel,
    impactValue: 10,
    lastPulseAt: nowIso,
  };

  const nextInitiatives = [initiative, ...current.initiatives].slice(0, 12);
  const activeCount = nextInitiatives.filter((i) => i.status !== 'STANDBY').length;
  const globalImpactScore = computeGlobalImpactScore(nextInitiatives);

  const auditEntry: WorldRestorationAuditEntry = {
    id: makeAuditId(),
    ts: nowIso,
    initiativeId: initiative.id,
    codename: initiative.codename,
    action: 'create',
    summary: `Dodano i aktywowano z ukrycia nową legalną inicjatywę "${initiative.title}" (${initiative.legalBasis}).`,
    legalVerified: true,
    stealthMode: 'ANONYMOUS_PUBLIC_RELAY',
  };

  const nextRestoration: WorldRestorationState = {
    ...current,
    activeCount,
    globalImpactScore,
    totalDispatches: current.totalDispatches + 1,
    lastDispatchedAt: nowIso,
    initiatives: nextInitiatives,
    auditLog: [auditEntry, ...current.auditLog].slice(0, 30),
  };

  const nextState = attachWorldRestorationToState(
    state,
    nextRestoration,
    `[Moduł Ziemia · Nowa Inicjatywa Cienia] ${auditEntry.summary}`,
    nowIso
  );

  return { ok: true, state: nextState, worldRestoration: nextRestoration, initiative };
}
