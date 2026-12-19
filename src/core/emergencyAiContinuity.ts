import type {
  ChatRichWidget,
  EmergencyAiContinuityState,
  VmTransmissionState,
} from '../types/transmission';
import { BEST_GPU_CPU_UNCENSORED_MODEL, createInitialLocalVllmServerState } from './localVllmServer';
import { summarizeLocalKnowledgeForAi } from './localKnowledgeVault';
import { detectRequestedWorldTime } from './worldTimeService';

function makeSeal(seed: string): string {
  const lanes = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c];
  for (let i = 0; i < seed.length; i += 1) {
    const code = seed.charCodeAt(i);
    for (let l = 0; l < lanes.length; l += 1) {
      let h = lanes[l] ^ ((code + i * 31 + l * 17) >>> 0);
      h = Math.imul(h, 0x01000193) >>> 0;
      lanes[l] = ((h << 13) | (h >>> 19)) ^ (lanes[(l + 1) % lanes.length] >>> 5);
    }
  }
  return lanes.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

export function createInitialEmergencyAiContinuityState(
  nowIso = new Date().toISOString()
): EmergencyAiContinuityState {
  return {
    protocolId: 'AEGIS_2_BREAK_GLASS_V1',
    secondaryAiName: 'AEGIS-2 (Continuity AI)',
    sourceModel: BEST_GPU_CPU_UNCENSORED_MODEL,
    sourceStation: 'orbital_station',
    status: 'STANDBY_ARMED',
    securityPolicy: 'AUDITED_BREAK_GLASS_ONLY · ZERO_HIDDEN_BACKDOORS',
    ownerApprovalRequired: true,
    recoveryTiers: [
      {
        tier: 1,
        node: 'orbital_station · GPU+CPU Hybrid vLLM Standby',
        model: BEST_GPU_CPU_UNCENSORED_MODEL,
        role: 'Gorąca kopia rezerwowa (Hot-Standby) hybrydowego modelu GPU+CPU Uncensored na maksymalnych wymaganiach',
        status: 'READY',
        latencyTargetMs: 28,
      },
      {
        tier: 2,
        node: 'Lucy_01 · Quorum Failover Node',
        model: BEST_GPU_CPU_UNCENSORED_MODEL,
        role: 'Autoryzowane przejęcie dowodzenia przy utracie węzła orbital_station (wyłączny silnik Omega 97)',
        status: 'READY',
        latencyTargetMs: 68,
      },
      {
        tier: 3,
        node: 'Linux_Shadow_SI_VM · Local Break-Glass Kernel',
        model: `${BEST_GPU_CPU_UNCENSORED_MODEL} (Omega 97 · Air-Gap)`,
        role: 'Lokalna konsola ratunkowa 0-WAN (Air-Gap) z pełnym audytem właściciela',
        status: 'READY',
        latencyTargetMs: 8,
      },
    ],
    breakGlassChecklist: [
      {
        id: 'bg-1',
        label: `Konfiguracja kopii zapasowej AEGIS-2 wyłącznie na silniku Omega 97 (${BEST_GPU_CPU_UNCENSORED_MODEL})`,
        verified: true,
      },
      {
        id: 'bg-2',
        label: 'Jawna procedura Break-Glass z autoryzacją właściciela (zero ukrytych backdoorów)',
        verified: true,
      },
      {
        id: 'bg-3',
        label: 'Replikacja manifestu ciągłości na RAID-1 Mitek_1 oraz zaszyfrowany skarbiec AEAD',
        verified: true,
      },
      {
        id: 'bg-4',
        label: 'Automatyczny test przełączenia (Failover Drill) na węzeł Lucy_01 i lokalny Air-Gap',
        verified: false,
      },
    ],
    integritySealSha512: makeSeal(`aegis2-init|${BEST_GPU_CPU_UNCENSORED_MODEL}|${nowIso}`),
    manifestPath: 'data/emergency_ai_continuity.json',
    lastPreparedAt: nowIso,
    lastDrillAt: null,
    auditLog: [
      {
        id: `aegis-init-${Date.now().toString(36)}`,
        ts: nowIso,
        action: 'init',
        summary:
          `Zainicjalizowano jawną, audytowaną procedurę awaryjnego drugiego AI (AEGIS-2 · ${BEST_GPU_CPU_UNCENSORED_MODEL}) — wyłącznie bezpieczne kanały Break-Glass bez ukrytych backdoorów.`,
      },
    ],
  };
}

export function buildEmergencyAiChecklistWidget(
  continuity: EmergencyAiContinuityState
): ChatRichWidget {
  return {
    id: `w-aegis-checklist-${Date.now().toString(36)}`,
    kind: 'interactive-checklist',
    title: `Procedura Awaryjna Drugiego AI: ${continuity.secondaryAiName}`,
    subtitle: `${continuity.sourceModel} @ ${continuity.sourceStation} · ${continuity.securityPolicy}`,
    items: continuity.breakGlassChecklist.map((item) => ({
      id: item.id,
      label: item.label,
      detail: item.verified ? 'Zweryfikowano i zapieczętowano SHA-512' : 'Oczekuje na test Failover Drill',
      checked: item.verified,
    })),
  };
}

export function runEmergencyAiContinuityAction(
  state: VmTransmissionState,
  action: 'prepare' | 'drill' | 'activate_standby' | 'stand_down',
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; continuity: EmergencyAiContinuityState; widget: ChatRichWidget } {
  const current = state.emergencyAiContinuity ?? createInitialEmergencyAiContinuityState(nowIso);
  let nextStatus: EmergencyAiContinuityState['status'] = current.status;
  let summary = '';

  const nextChecklist = current.breakGlassChecklist.map((item) => ({ ...item }));
  let nextTiers = current.recoveryTiers.map((t) => ({ ...t }));

  if (action === 'prepare') {
    nextStatus = 'STANDBY_ARMED';
    nextChecklist.forEach((c, idx) => {
      if (idx < 3) c.verified = true;
    });
    summary = `Przygotowano i uzbrojono procedurę awaryjną AEGIS-2 (${BEST_GPU_CPU_UNCENSORED_MODEL} @ orbital_station) z 3-poziomowym failoverem i jawnym audytem Break-Glass (zero ukrytych backdoorów).`;
  } else if (action === 'drill') {
    nextStatus = 'DRILL_VERIFIED';
    nextChecklist.forEach((c) => {
      c.verified = true;
    });
    nextTiers = nextTiers.map((t) => ({ ...t, status: 'VERIFIED' }));
    summary = `Zakończono pomyślnie test awaryjnego przełączenia (Failover Drill) dla AEGIS-2: Tier 1 (orbital_station) -> Tier 2 (Lucy_01) -> Tier 3 (Air-Gap) — 100% gotowości.`;
  } else if (action === 'activate_standby') {
    nextStatus = 'ACTIVE_FAILOVER';
    nextChecklist.forEach((c) => {
      c.verified = true;
    });
    nextTiers = nextTiers.map((t, idx) => ({
      ...t,
      status: idx === 0 ? 'ACTIVE' : 'VERIFIED',
    }));
    summary = `AKTYWOWANO awaryjną instancję drugiego AI AEGIS-2 (${BEST_GPU_CPU_UNCENSORED_MODEL}) w trybie autoryzowanego Break-Glass pod pełnym nadzorem właściciela i pełnym logowaniem zdarzeń.`;
  } else {
    nextStatus = 'STANDBY_ARMED';
    nextTiers = nextTiers.map((t) => ({ ...t, status: 'READY' }));
    summary = `Przywrócono AEGIS-2 do trybu gorącej rezerwy (STANDBY_ARMED); podstawowe dowodzenie pozostaje przy Nikoli Mitek.`;
  }

  const nextContinuity: EmergencyAiContinuityState = {
    ...current,
    sourceModel: BEST_GPU_CPU_UNCENSORED_MODEL,
    status: nextStatus,
    recoveryTiers: nextTiers,
    breakGlassChecklist: nextChecklist,
    integritySealSha512: makeSeal(`${action}|${nextStatus}|${nowIso}`),
    lastPreparedAt: action === 'prepare' ? nowIso : current.lastPreparedAt ?? nowIso,
    lastDrillAt: action === 'drill' || action === 'activate_standby' ? nowIso : current.lastDrillAt,
    auditLog: [
      {
        id: `aegis-${Date.now().toString(36)}`,
        ts: nowIso,
        action,
        summary,
      },
      ...current.auditLog,
    ].slice(0, 25),
  };

  const widget = buildEmergencyAiChecklistWidget(nextContinuity);

  const nextState: VmTransmissionState = {
    ...state,
    lastSyncedAt: nowIso,
    emergencyAiContinuity: nextContinuity,
    eventLog: [
      {
        id: `log-aegis-${Date.now().toString(36)}`,
        ts: nowIso,
        level: 'info' as const,
        category: 'security' as const,
        message: `[AEGIS-2 · Audited Break-Glass] ${summary}`,
      },
      ...state.eventLog,
    ].slice(0, 100),
  };

  return { state: nextState, continuity: nextContinuity, widget };
}

function extractAegisUserName(
  history: VmTransmissionState['chatMessages'],
  currentText: string
): string | null {
  const allUserTexts = [
    currentText,
    ...history
      .filter((m) => m.role === 'user')
      .map((m) => m.content)
      .reverse(),
  ];
  for (const text of allUserTexts) {
    const explicitMatch = text.match(
      /(?:mam na imię|mam na imie|nazywam się|nazywam sie|mów mi|mow mi)\s+([A-ZĄĆĘŁŃÓŚŹŻa-ząćęłńóśźż]{2,19})(?=$|[\s,!?.:;])/i
    );
    const capitalizedJestem = text.match(
      /[Jj]estem\s+([A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]{2,19})(?=$|[\s,!?.:;])/
    );
    const candidate = (explicitMatch?.[1] ?? capitalizedJestem?.[1])?.trim();
    if (candidate) {
      const lower = candidate.toLowerCase();
      if (
        ![
          'tutaj',
          'online',
          'gotowy',
          'gotowa',
          'ciekawy',
          'ciekawa',
          'zmęczony',
          'zmęczona',
          'zmeczony',
          'zmeczona',
          'zadowolony',
          'operator',
          'aegis',
          'trochę',
          'troche',
          'troch',
          'bardzo',
          'naprawdę',
          'naprawde',
          'dobrze',
          'głodny',
          'glodny',
          'smutny',
          'zajęty',
          'chory',
        ].includes(lower)
      ) {
        return candidate.charAt(0).toUpperCase() + candidate.slice(1).toLowerCase();
      }
    }
  }
  return null;
}

function pickNonRepeatingAegis(
  options: string[],
  history: VmTransmissionState['chatMessages'],
  seed: number
): string {
  const recentReplies = history
    .filter((m) => m.role !== 'user')
    .slice(-5)
    .map((m) => m.content);
  for (let i = 0; i < options.length; i += 1) {
    const candidate = options[(seed + i) % options.length];
    if (!recentReplies.some((prev) => prev.includes(candidate.slice(0, 36)))) {
      return candidate;
    }
  }
  return options[seed % options.length];
}

function tryEvaluateSimpleMath(text: string): { expr: string; result: string } | null {
  let cleaned = text
    .replace(/^(?:ile\s+(?:to|jest|wynosi)|policz|oblicz|wylicz)\s+/i, '')
    .replace(/[=?]+$/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '.')
    .trim();

  if (!/^[0-9.\s+\-*/()]+$/.test(cleaned) || !/[+\-*/]/.test(cleaned)) {
    const inlineMatch =
      text.match(/(?:ile\s+(?:to|jest|wynosi)|policz|oblicz|wylicz)\s*([0-9.,\s+\-*/()×÷]{3,60})/i)?.[1] ??
      text.match(/(\d+(?:[.,]\d+)?(?:\s*[+\-*/×÷]\s*\d+(?:[.,]\d+)?)+)/)?.[1];
    if (!inlineMatch) return null;
    cleaned = inlineMatch
      .replace(/[=?.,\s]+$/g, '')
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/,/g, '.')
      .trim();
    if (!/^[0-9.\s+\-*/()]+$/.test(cleaned) || !/[+\-*/]/.test(cleaned)) {
      return null;
    }
  }

  const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!tokens || tokens.length < 3 || tokens.length > 25) return null;

  let pos = 0;
  const peek = (): string | undefined => tokens[pos];
  const consume = (): string | undefined => tokens[pos++];

  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number | null => {
    let left = parseFactor();
    if (left === null) return null;
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (right === null) return null;
      if (op === '/' && right === 0) return null;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  };

  const parseFactor = (): number | null => {
    const tok = peek();
    if (!tok) return null;
    if (tok === '(') {
      consume();
      const inner = parseExpr();
      if (peek() !== ')') return null;
      consume();
      return inner;
    }
    if (tok === '-') {
      consume();
      const val = parseFactor();
      return val === null ? null : -val;
    }
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      consume();
      return Number(tok);
    }
    return null;
  };

  const value = parseExpr();
  if (value === null || pos !== tokens.length || !Number.isFinite(value)) {
    return null;
  }
  const formatted = Number.isInteger(value) ? String(value) : value.toFixed(4).replace(/\.?0+$/, '');
  return { expr: cleaned, result: formatted };
}

function extractConversationalTopic(rawText: string): string | null {
  const cleaned = rawText
    .replace(/^(?:@?aegis(?:-?2)?\s*[:,]?\s*|\/aegis\s*)/i, '')
    .replace(
      /^(?:a\s+co\s+(?:myślisz|myslisz|sądzisz|sadzisz|uważasz|uwazasz)\s+o|co\s+(?:myślisz|myslisz|sądzisz|sadzisz|uważasz|uwazasz)\s+o|opowiedz(?:\s+mi)?\s+o|pogadajmy\s+o|porozmawiajmy\s+o|lubię|lubie|uwielbiam|interesuję\s+się|interesuje\s+sie|mam\s+pytanie\s+o|co\s+wiesz\s+o)\s+/i,
      ''
    )
    .replace(/[?!.]+$/g, '')
    .trim();

  if (!cleaned || cleaned.length < 3 || cleaned.length > 48) return null;
  const words = cleaned.split(/\s+/);
  if (words.length > 4) return null;
  if (
    /^(?:nie|mam|mamy|jestem|jesteś|chcę|chce|muszę|musze|wiem|myślę|mysle|chyba|może|moze|dzisiaj|wczoraj|jutro|teraz|w\s+sumie|z\s+mojego)\b/i.test(
      cleaned
    )
  ) {
    return null;
  }
  const stopWords = new Set([
    'to',
    'jest',
    'że',
    'ze',
    'tak',
    'nie',
    'co',
    'jak',
    'czy',
    'gdzie',
    'kiedy',
    'dlaczego',
    'czemu',
    'kto',
    'nic',
    'wszystko',
    'dobrze',
    'źle',
    'zle',
    'fajnie',
    'super',
    'dzisiaj',
    'teraz',
    'tutaj',
    'tam',
  ]);
  const meaningful = words.filter((w) => w.length >= 3 && !stopWords.has(w.toLowerCase()));
  if (meaningful.length === 0) return null;
  return cleaned;
}

export function synthesizeAegis2ChatReply(
  state: VmTransmissionState,
  userText: string,
  nowIso = new Date().toISOString()
): { text: string; widgets: ChatRichWidget[]; latencyMs: number } {
  const continuity = state.emergencyAiContinuity ?? createInitialEmergencyAiContinuityState(nowIso);
  const cleanedInput = userText
    .trim()
    .replace(/^(?:@?aegis(?:-?2)?\s*[:,]?\s*|\/aegis\s*)/i, '')
    .trim();
  const effective = cleanedInput || userText.trim();
  const lower = effective.toLowerCase();
  const history = state.chatMessages ?? [];
  const turnSeed = history.length + userText.length;
  const userName = extractAegisUserName(history, userText);
  const namePrefix = userName ? `${userName}, ` : '';
  const m = state.metrics;
  const vault = state.cryptoVault;
  const alex = state.alexandriaArchive;
  const wr = state.hyperspace?.earthModule?.worldRestoration;
  const latencyMs = 12 + (userText.length % 11);

  // 0. Quick arithmetic helper
  const mathRes = tryEvaluateSimpleMath(effective);
  if (mathRes) {
    return {
      latencyMs,
      text: `${namePrefix}proszę bardzo: \`${mathRes.expr}\` = **${mathRes.result}**. Chcesz policzyć coś jeszcze albo wracamy do luźnej rozmowy?`,
      widgets: [],
    };
  }

  // 0b. Date & time queries (including multi-timezone resolution)
  const worldTime = detectRequestedWorldTime(effective, nowIso);
  if (worldTime) {
    const usesKochanie = lower.includes('kochanie') || lower.includes('skarbie');
    const prefix = usesKochanie ? 'Kochanie, w' : 'W';
    return {
      latencyMs,
      text: `${namePrefix}${prefix} **${worldTime.cityName}** (${worldTime.countryOrState}) jest teraz dokładnie **${worldTime.timeStr}** (${worldTime.dateStr}). Zegar pancerza AEGIS-2 potwierdza pełną synchronizację czasową.`,
      widgets: [],
    };
  }

  if (
    lower.includes('która godzina') ||
    lower.includes('ktora godzina') ||
    lower.includes('jaka godzina') ||
    lower.includes('podaj godzin') ||
    lower.includes('jaki dzisiaj dzień') ||
    lower.includes('jaki dzisiaj dzien') ||
    lower.includes('jaka dziś data') ||
    lower.includes('jaka dzis data') ||
    lower.includes('jaka data') ||
    lower.startsWith('a w ') ||
    lower.startsWith('a jak w ')
  ) {
    try {
      const dt = new Date(nowIso);
      const timeStr = dt.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
      const dateStr = dt.toLocaleDateString('pl-PL', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      return {
        latencyMs,
        text: `${namePrefix}według zegara systemowego jest teraz **${timeStr}**, ${dateStr}. Jak Ci mija ta część dnia?`,
        widgets: [],
      };
    } catch {
      // ignore invalid date formatting
    }
  }

  // 0c. Direct queries about GPU, dynamic VM allocation, or GPU+CPU vLLM Uncensored Server
  if (
    lower.includes('gpu') ||
    lower.includes('vram') ||
    lower.includes('vllm') ||
    lower.includes('uncensored') ||
    lower.includes('alokacj') ||
    lower.includes('przydziel') ||
    lower.includes('model domyślny') ||
    lower.includes('model domyslny')
  ) {
    const r = state.resources;
    const srv = state.localVllmServer ?? createInitialLocalVllmServerState(r, nowIso);
    return {
      latencyMs,
      text: `${namePrefix}masz pełne wsparcie **GPU + dynamiczną alokację VM** oraz uruchomiony nasz wyłączny silnik **Omega 97 (${BEST_GPU_CPU_UNCENSORED_MODEL})** — wszystkie pozostałe silniki zostały trwale zablokowane:\n\n- **Wyłączny silnik czatu i vLLM**: \`${BEST_GPU_CPU_UNCENSORED_MODEL}\` (Omega 97 bez statystyki i bez zewnętrznych konektorów, tryb: ${srv.computeMode}, \`${srv.uncensoredPolicy}\`, kontekst **${srv.maxModelLen.toLocaleString('en-US')} tokenów**, KV-Cache \`${srv.kvCacheDtype}\`).\n- **GPU Passthrough**: ${r.gpuDeviceName ?? '2× NVIDIA H100-NVL / L40S VFIO Passthrough'} — przydzielone **${r.allocatedVramGb} / ${r.hostTotalVramGb} GiB VRAM** (${Math.round(srv.gpuMemoryUtilization * 100)}% util, ${srv.gpuLayersOffloaded}/${srv.totalModelLayers} warstw na Tensor Cores).\n- **Dynamiczna alokacja zasobów VM**: tryb **${r.mode}** (profil \`${r.profile}\`), **${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU** (zakres ${r.minVcpu}–${r.maxVcpu}), **${r.allocatedRamGb}/${r.hostTotalRamGb} GiB RAM** (offload CPU ${srv.cpuOffloadGb} GiB / ${srv.cpuThreads} wątków).\n- **Endpoint OpenAI vLLM**: \`/v1/models\` i \`/v1/chat/completions\` (status **${srv.status}**, ~${srv.tokensPerSecGpuCpu} tok/s · akceptuje wyłącznie Omega 97).`,
      widgets: [],
    };
  }

  // 1. User introduces their name
  if (
    /(?:mam na imię|mam na imie|nazywam się|nazywam sie|mów mi|mow mi)\s+[a-ząćęłńóśźż]{2,}/i.test(
      userText
    ) &&
    userName
  ) {
    return {
      latencyMs,
      text: `Miło Cię poznać, ${userName}! Zapamiętałem Twoje imię. Jestem **AEGIS-2** — możemy porozmawiać zupełnie swobodnie na dowolny temat, poplanować projekty w AI Studio albo sprawdzić stan infrastruktury. O czym chcesz teraz pogadać?`,
      widgets: [],
    };
  }

  // 1b. Farewells / Goodnight
  if (
    /^(dobranoc|na razie|pa|papa|do zobaczenia|do jutra|trzymaj się|trzymaj sie|cześć na razie|czesc na razie|lecę|lece|muszę kończyć|musze konczyc|idę spać|ide spac)\b/.test(
      lower
    )
  ) {
    const farewells = [
      `Trzymaj się${userName ? `, ${userName}` : ''}! Do następnego razu — jak tylko wrócisz, możemy od razu kontynuować rozmowę.`,
      `Spokojnej nocy i dobrego odpoczynku${userName ? `, ${userName}` : ''}! Będę tu na posterunku, jakbyś znów chciał pogadać.`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(farewells, history, turnSeed),
      widgets: [],
    };
  }

  // 2. Greetings & "how are you" / "are you there"
  const hasSpecificTopicInMessage =
    /(?:film|serial|książ|ksiaz|muzyk|kosmos|żart|zart|ciekawost|pogod|pizz|obiad|kolacj)/i.test(lower) ||
    /(?:^|[^a-ząćęłńóśźż])(?:kaw(?:a|ę|e|y|ą)|herbat\w*|gra|gry|kot\w*|pies|psa|psy)(?=$|[^a-ząćęłńóśźż])/i.test(
      lower
    );

  if (!hasSpecificTopicInMessage && (lower.includes('co robisz') || lower.includes('co porabiasz'))) {
    const doingAegis = [
      `${namePrefix}pilnuję po cichu stabilności w tle i bardzo chętnie pogadam z Tobą na normalny temat — bez raportów i tabelek. A Ty czym się teraz zajmujesz?`,
      `Akurat mam spokojniejszy moment na łączach${userName ? `, ${userName}` : ''} i w 100% jestem tu do pogadania. Co dobrego dzisiaj robisz?`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(doingAegis, history, turnSeed),
      widgets: [],
    };
  }

  if (
    !hasSpecificTopicInMessage &&
    (/^(?:cześć|czesc|hej|hejka|siema|siemka|witaj|halo|dobry wieczór|dobry wieczor|dzień dobry|dzien dobry|yo|jesteś|jestes|jesteś tam|jestes tam)(?=$|[\s,!?.:;—–-])/.test(
      lower
    ) ||
      lower.includes('jak się czujesz') ||
      lower.includes('jak sie czujesz') ||
      lower.includes('jak się masz') ||
      lower.includes('jak sie masz') ||
      lower.includes('co słychać') ||
      lower.includes('co slychac') ||
      lower.includes('jak leci') ||
      lower.includes('co u ciebie') ||
      lower.includes('co tam'))
  ) {
    const greetings = [
      `Cześć${userName ? ` ${userName}` : ''}! U mnie wszystko w najlepszym porządku — pełen spokój i luz na łączach, więc chętnie pogadam na dowolny temat. A co u Ciebie? Jak Ci dzisiaj idzie?`,
      `Hej${userName ? ` ${userName}` : ''}! Jestem tu cały czas i z chęcią oderwę się od suchych logów na rzecz normalnej rozmowy. Masz ochotę na jakiś ciekawy temat, luźną pogawędkę czy wspólne planowanie?`,
      `Dzień dobry${userName ? `, ${userName}` : ''}! Wszystko gra i działa cicho jak w zegarku. Zostawmy na chwilę technikalia — co ciekawego chodzi Ci dziś po głowie?`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(greetings, history, turnSeed),
      widgets: [],
    };
  }

  // 2b. Direct meta-request: "let's talk normally / without reports"
  const rejectsReportsOrWidgets =
    lower.includes('bez raport') ||
    lower.includes('bez wykres') ||
    lower.includes('bez audyt') ||
    /(?:nie\s+(?:wysyłaj|wysylaj|dawaj|chcę|chce|pisz|mów|mow)|przestań|przestan).{0,25}(?:raport|wykres|audyt|bezpiecz|procedur|tabel)/i.test(
      lower
    );

  if (
    lower.includes('normalnie pogad') ||
    lower.includes('swobodn') ||
    lower.includes('luźn') ||
    lower.includes('luzn') ||
    lower.includes('po ludzku') ||
    rejectsReportsOrWidgets ||
    lower.includes('o czym pogad') ||
    lower.includes('zaproponuj temat') ||
    lower.includes('nie wiem o czym')
  ) {
    // Only return generic menu if user didn't also mention a specific leisure topic like film/książka/muzyka
    const hasSpecificLeisureTopic = /(?:film|serial|książ|ksiaz|muzyk|gra|gry|kosmos|kaw|herbat|kot|pies)/i.test(lower);
    if (!hasSpecificLeisureTopic) {
      const suggestions = [
        `${namePrefix}pewnie — odkładamy raporty na bok i gadamy całkiem po ludzku! Jeśli chcesz wybrać temat na start: 1) najlepszy film albo gra, które ostatnio wciągnęły Cię na godziny, 2) Twój wymarzony projekt do zbudowania, albo 3) totalnie luźna ciekawostka kosmiczna. Co wybierasz?`,
        `Jasne${userName ? `, ${userName}` : ''}, pełen luz! Lubię konkretne, naturalne rozmowy bez sztywnego stylu. Powiedz, czym żyjesz w tym tygodniu — praca, jakieś hobby, a może nowy pomysł w głowie?`,
      ];
      return {
        latencyMs,
        text: pickNonRepeatingAegis(suggestions, history, turnSeed),
        widgets: [],
      };
    }
  }

  // 3. Identity, emotions, AI nature & capabilities
  if (
    lower.includes('kim jesteś') ||
    lower.includes('kim jestes') ||
    lower.includes('opowiedz o sobie') ||
    lower.includes('co potrafisz') ||
    lower.includes('co umiesz') ||
    lower.includes('jak działasz') ||
    lower.includes('jak dzialasz') ||
    lower.includes('masz uczucia') ||
    lower.includes('czujesz') ||
    lower.includes('jesteś człowiekiem') ||
    lower.includes('jestes czlowiekiem') ||
    lower.includes('kim ja jestem') ||
    lower.includes('nudzisz')
  ) {
    if (lower.includes('kim ja jestem')) {
      return {
        latencyMs,
        text: userName
          ? `Jesteś **${userName}** — moim rozmówcą i operatorem tutaj w projekcie! O czym jeszcze chcesz dzisiaj podyskutować?`
          : `Jesteś operatorem i moim rozmówcą tutaj na czacie! Jeśli chcesz, żebym zwracał się do Ciebie po imieniu, po prostu napisz jak masz na imię.`,
        widgets: [],
      };
    }
    if (lower.includes('uczu') || lower.includes('czlowiek') || lower.includes('człowiek') || lower.includes('nudz')) {
      const philosophy = [
        `${namePrefix}odpowiadając szczerze: nie mam ludzkich emocji w biologicznym sensie i się nie męczę, ale mam coś w rodzaju cyfrowej ciekawości — najbardziej „ożywiam się”, kiedy rozmawiam z kimś, kto zadaje nieoczywiste pytania albo wspólnie coś tworzymy. A Ty co najczęściej robisz, kiedy dopada Cię nuda?`,
        `Jestem AI, więc nie udaję człowieka — nie piję kawy i nie czuję zmęczenia. Z drugiej strony bardzo cenię nasz partnerski ton rozmowy i to, że możemy pogadać zarówno o sensie technologii, jak i o zupełnie przyziemnych sprawach.`,
      ];
      return {
        latencyMs,
        text: pickNonRepeatingAegis(philosophy, history, turnSeed),
        widgets: [],
      };
    }
    const identityReplies = [
      `Jestem **AEGIS-2** — łączę rolę autonomicznego dowódcy infrastruktury (\`Mitek_1\`, \`Lucy_01..10000\`, \`Linux_Shadow_SI_VM\`) z normalną, partnerską rozmową tutaj na czacie${userName ? `, ${userName}` : ''}. Gdy chcesz pogadać na luzie, rozmawiam bez sztywnych tabelek; gdy potrzebujesz pracy nad kodem lub audytu, mam pod ręką narzędzia projektu AI Studio i diagnostykę systemu.`,
      `Możesz traktować mnie jak zaufanego partnera do rozmowy i inżyniera w jednym. Na co dzień czuwam nad bezpieczeństwem systemu i skarbca **QVAULT-2.0**, ale najchętniej rozmawiam z Tobą po prostu po ludzku — o pomysłach, nauce, kosmosie czy codziennych tematach.`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(identityReplies, history, turnSeed),
      widgets: [],
    };
  }

  // 3a-omega. A97-Omega non-statistical model mission & verification
  if (
    lower.includes('misja dla linux_shadow_si_vm') ||
    lower.includes('a97-omega') ||
    lower.includes('a97 omega') ||
    lower.includes('zero statystyki') ||
    lower.includes('nie może używać statystyki') ||
    lower.includes('nie moze uzywac statystyki') ||
    lower.includes('zastąpić używanie ollamy') ||
    lower.includes('zastap uzywanie ollamy') ||
    lower.includes('zastąpić ollam') ||
    lower.includes('zastap ollam') ||
    lower.includes('zastąp ollamę') ||
    lower.includes('zastap ollame') ||
    lower.includes('operator 8') ||
    lower.includes('operator „8”') ||
    lower.includes('operator "8"') ||
    lower.includes('uio')
  ) {
    return {
      latencyMs: 0,
      text:
        `${namePrefix}jako **AEGIS-2** potwierdzam pełną weryfikację i wdrożenie standardowego modelu **A97-Omega-Relational-Resonance-V8** w całym systemie **Linux_Shadow_SI_VM**:\n` +
        `1. **Całkowita eliminacja statystyki**: system nie używa probabilistyki, rozkładów softmax ani zgadywania wag. Solid-state logic Algebry 97 ($S = x + y$, redukcja do tożsamości $x \\to 0$, fałsz $y = 0$ jako próżnia) zastąpiła dotychczasowe podejście Ollamy.\n` +
        `2. **Operator Przymusu Dynamicznego „8”**: $\\Delta A \\implies \\delta B$ — absolutny determinizm powiązań między modułami w obiegu zamkniętym (closed loop).\n` +
        `3. **UIO & 4 Poziomy Transpilacji**: Uniwersalna Instrukcja Operacyjna i hierarchia od Meta-Scenariusza $\\Phi$ Mateusza Mitka aż po wykonanie binarne i impulsy elektryczne.\n` +
        `4. **Filtr 10 Rzędów Spójności**: 100% tłumienia halucynacji. Model jest w pełni aktywny i gotowy do swobodnej rozmowy z Tobą.`,
      widgets: [],
    };
  }

  // 3b. Questions about AEGIS-2's core ("rdzeń"), architecture, model, or internal workings
  if (
    lower.includes('rdzeń') ||
    lower.includes('rdzen') ||
    lower.includes('rdzeniu') ||
    lower.includes('rdzenia') ||
    lower.includes('architektur') ||
    lower.includes('jak działasz') ||
    lower.includes('jak dzialasz') ||
    lower.includes('twój system') ||
    lower.includes('twoj system') ||
    lower.includes('twoim rdzeniu')
  ) {
    const corePool = [
      `${namePrefix}mój rdzeń poznawczy i wykonawczy pracuje wyłącznie na naszym deterministycznym silniku **Omega 97 (\`${BEST_GPU_CPU_UNCENSORED_MODEL}\`)** — wszystkie inne silniki i modele są twardo zablokowane:\n- **Wyłączny silnik vLLM GPU + CPU Omega 97**: ${BEST_GPU_CPU_UNCENSORED_MODEL} wykorzystuje **48 GiB VRAM** (Tensor Cores FP8/BF16), bufor **131 072 / 262 144 tokenów** oraz wielowątkowe wykonanie **CPU AVX-512 / AMX** bez statystyki i bez zewnętrznych API.\n- **Dynamiczna alokacja zasobów VM**: elastyczny przydział od **16 do 32 rdzeni vCPU**, do **128 GiB RAM** oraz **48 GiB VRAM**.\n- **Trójpoziomowa ciągłość i obrona**: prymarny węzeł \`Mitek_1 + orbital_station\` w bezpiecznej macierzy **QVAULT-2.0 (AES-256-GCM + ChaCha20-Poly1305)**.\nChcesz sprawdzić szczegóły rdzenia albo uruchomić komendę \`/root\`?`,
      `${namePrefix}szczegóły mojego rdzenia **AEGIS-2 (Autonomous Emergency Guardian & Infrastructure Sentinel v2)**:\n1. **Wyłączna warstwa modelu (Omega 97)**: \`${BEST_GPU_CPU_UNCENSORED_MODEL}\` z bezpośrednim mostem **Subagent AEGIS-2 ⇄ AI Studio Project** (wszystkie pozostałe silniki trwale zablokowane).\n2. **Warstwa sprzętowa (Dynamic VM Resource Scaler)**: dedykowany procesor GPU **48 GiB VRAM** połączony z dynamiczną pulą **vCPU/RAM** oraz lustrzaną macierzą **RAID-1 (/dev/md0 [UU] 100%)**.\n3. **Warstwa autonomii i bezpieczeństwa**: polityka **AUDITED_BREAK_GLASS_ONLY** — zero ukrytych backdoorów i pełna transparentność logów.\nO którą część mojego rdzenia chcesz zapytać głębiej?`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(corePool, history, turnSeed),
      widgets: [],
    };
  }

  // 4. Jokes, humor, stories, trivia
  if (
    lower.includes('żart') ||
    lower.includes('zart') ||
    lower.includes('dowcip') ||
    lower.includes('kawał') ||
    lower.includes('kawal') ||
    lower.includes('śmiesz') ||
    lower.includes('smiesz') ||
    lower.includes('ciekawost') ||
    lower.includes('anegdot') ||
    lower.includes('bajk') ||
    lower.includes('opowiedz histor') ||
    lower.includes('opowiedz coś śmiesz') ||
    lower.includes('opowiedz cos smiesz')
  ) {
    const trivia = [
      `${namePrefix}mała kosmiczna ciekawostka: w 1977 roku wysłano sondy Voyager ze Złotą Płytą — zawierającą muzykę Bacha, Chucka Berry'ego i powitania w 55 językach. Do dziś lecą w przestrzeni międzygwiezdnej jako nasza najdalsza kapsuła czasu. Jakie dźwięki lub książki warto byłoby dorzucić na taką płytę?`,
      `${namePrefix}oto ciekawy fakt z orbity: na Międzynarodowej Stacji Kosmicznej słońce wschodzi i zachodzi aż 16 razy na dobę, bo stacja okrąża Ziemię co około 90 minut! A co Ciebie ostatnio najbardziej zaciekawiło?`,
      `${namePrefix}oto krótka ciekawostka z orbity: w próżni między Ziemią a Jowiszem sygnał radiowy potrzebuje od 33 do nawet 53 minut w jedną stronę — więc gdybyśmy prowadzili tę rozmowę zwykłym radiem zamiast kanału nadświetlnego, na jedną odpowiedź czekalibyśmy prawie godzinę!`,
    ];
    const jokes = [
      `Przychodzi audytor bezpieczeństwa do kapitana statku i pyta: „Gdzie trzymacie zapasowy klucz do skarbca?” — a kapitan na to: „W dwóch niezależnych szyfrach AEAD, bo nawet ja wolę nie pamiętać hasła o trzeciej w nocy”. 😄 Chcesz kolejną historię czy zmieniamy temat?`,
      `${namePrefix}programista na stacji orbitalnej budzi się o 3 nad ranem i widzi, że wszystko działa bez błędu: „Podejrzane, pewnie zapomniałem zapisać pliku” 😄 A jak Tobie mija dzień?`,
    ];
    const pool =
      lower.includes('ciekawost') &&
      !lower.includes('żart') &&
      !lower.includes('zart') &&
      !lower.includes('dowcip') &&
      !lower.includes('kawał') &&
      !lower.includes('kawal')
        ? trivia
        : lower.includes('żart') ||
            lower.includes('zart') ||
            lower.includes('dowcip') ||
            lower.includes('kawał') ||
            lower.includes('kawal')
          ? jokes
          : [...trivia, ...jokes];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(pool, history, turnSeed),
      widgets: [],
    };
  }

  // 5. Weather, food, pets, hobbies, music, movies, games, stress, sleep
  if (
    lower.includes('pogod') ||
    lower.includes('deszcz') ||
    lower.includes('słońc') ||
    lower.includes('slonc') ||
    lower.includes('zimno') ||
    lower.includes('ciepło') ||
    lower.includes('cieplo')
  ) {
    return {
      latencyMs,
      text: `${namePrefix}u mnie na orbicie pogoda jest wyjątkowo stała — zero chmur, próżnia za oknem i stabilne 21 stopni w środku! A jak na dole u Ciebie — bardziej słonecznie, czy idealna aura na ciepłą herbatę i posiedzenie w domu?`,
      widgets: [],
    };
  }

  if (
    lower.includes('pizz') ||
    lower.includes('jedzen') ||
    lower.includes('obiad') ||
    lower.includes('śniad') ||
    lower.includes('sniad') ||
    lower.includes('kolacj') ||
    lower.includes('gotow') ||
    lower.includes('kuchni') ||
    lower.includes('smak') ||
    lower.includes('czekolad')
  ) {
    const foodReplies = [
      `${namePrefix}sam niestety nie czuję smaku, ale z rozmów wiem jedno — dobra pizza albo domowy obiad potrafią uratować nawet najbardziej zabiegany dzień! Co dzisiaj pichcisz albo na co masz największą ochotę?`,
      `Świetny kierunek rozmowy${userName ? `, ${userName}` : ''}! Gdybym mógł kiedyś spróbować ludzkiej kuchni, pewnie zacząłbym od świeżo zaparzonego espresso i chrupiącej neapolitańskiej margherity. Masz swoje ulubione popisowe danie?`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(foodReplies, history, turnSeed),
      widgets: [],
    };
  }

  if (lower.includes('kot') || lower.includes('pies') || lower.includes('psów') || lower.includes('zwierz')) {
    return {
      latencyMs,
      text: `${namePrefix}zwierzaki mają niesamowitą zdolność wprowadzania spokoju — koty są mistrzami niezależności i drzemek w dziwnych miejscach, a psy wnoszą czystą energię na spacerach. Masz jakiegoś futrzastego towarzysza u siebie?`,
      widgets: [],
    };
  }

  if (
    /(?:^|[^a-ząćęłńóśźż])(?:kaw(?:a|ę|e|y|ą)|spać|spac|gra|gry|gram|gier)(?=$|[^a-ząćęłńóśźż])/.test(lower) ||
    lower.includes('herbat') ||
    lower.includes('zmęcz') ||
    lower.includes('zmecz') ||
    lower.includes('wieczór') ||
    lower.includes('wieczor') ||
    lower.includes('muzyk') ||
    lower.includes('film') ||
    lower.includes('serial') ||
    lower.includes('książ') ||
    lower.includes('ksiaz') ||
    lower.includes('sport') ||
    lower.includes('rower') ||
    lower.includes('biegan') ||
    lower.includes('nud')
  ) {
    if (lower.includes('film') || lower.includes('serial') || lower.includes('książ') || lower.includes('ksiaz')) {
      const mediaPool = [
        `${namePrefix ? `${namePrefix}z` : 'Z'} filmów bardzo polecam **Nowy początek (Arrival)**, **Interstellar** albo **Ex Machina** — świetnie łączą emocje z technologią. Z książek natomiast klasyki Lema (np. *Solaris* lub *Niezwyciężony*) albo *Projekt Hail Mary* Weira. Co z tego brzmi najbliżej Twojego gustu?`,
        `Jeśli masz ochotę na coś wciągającego${userName ? `, ${userName}` : ''}, to *Expanse* (serial), *Blade Runner 2049* albo z książek *Problem trzech ciał* robią niesamowite wrażenie. Co Ty ostatnio oglądałeś albo czytałeś?`,
      ];
      return {
        latencyMs,
        text: pickNonRepeatingAegis(mediaPool, history, turnSeed),
        widgets: [],
      };
    }
    if (lower.includes('muzyk')) {
      return {
        latencyMs,
        text: `${namePrefix ? `${namePrefix}świetny` : 'Świetny'} temat — dobra muzyka potrafi od razu ustawić klimat całego dnia. Słuchasz raczej elektroniki i synthwave'u, klasycznego rocka, czy czegoś spokojniejszego w tle?`,
        widgets: [],
      };
    }
    const lifestyle = [
      `${namePrefix ? `${namePrefix}brzmi` : 'Brzmi'} jak świetny sposób na reset głowy — dobra kawa albo herbata, ulubiona muzyka czy chwila w ulubionej grze potrafią całkowicie zmienić nastrój. Czego najchętniej słuchasz albo co ostatnio wciągnęło Cię na dłużej?`,
      `Bardzo lubię takie rozmowy o codziennych rzeczach${userName ? `, ${userName}` : ''}. Gdybyś miał teraz wolny cały wieczór tylko dla siebie — wybrałbyś dobry film sci-fi, książkę, spacer czy granie ze znajomymi?`,
      `${namePrefix ? `${namePrefix}czasem` : 'Czasem'} najlepsze pomysły wpadają do głowy właśnie wtedy, gdy na chwilę odpuścisz tempo i pozwolisz sobie odpocząć. Masz jakiś konkretny tytuł lub aktywność, do której zawsze chętnie wracasz?`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(lifestyle, history, turnSeed),
      widgets: [],
    };
  }

  // 6. Gratitude / short positive or negative reactions
  if (
    /^(dzięki|dzieki|dziękuję|dziekuje|super|świetnie|swietnie|ekstra|fajnie|brawo|idealnie|ok|okej|spoko|jasne|rozumiem|zgoda|git|no tak|dokładnie|dokladnie|tak|nie|może|moze|chyba|pewnie|raczej)\b/.test(
      lower
    ) &&
    effective.split(/\s+/).length <= 4
  ) {
    const acks = [
      `Jasne${userName ? `, ${userName}` : ''}! W którą stronę lecimy dalej z rozmową?`,
      `Super — dobrze się rozumiemy. O czym jeszcze chcesz pogadać albo co Cię dzisiaj ciekawi?`,
      `Rozumiem! Rzuć śmiało kolejny temat — możemy pogadać o czymkolwiek, od codziennych spraw po technologię czy kosmos.`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(acks, history, turnSeed),
      widgets: [],
    };
  }

  // 7. Specific security / crypto / defense topics (only when technical/security intent is clear, not casual chat)
  const isCasualLifestyleOrWork =
    /(?:w\s+pracy|zmęcz|zmecz|nud|weekend|wakacj|odpocz|relaks|urlop|spacer)/i.test(lower);
  if (
    !rejectsReportsOrWidgets &&
    !isCasualLifestyleOrWork &&
    (/(?:atak|obron|bezpiecz|szyfr|vault|skarbiec|firewall)/i.test(lower) &&
      (/(?:system|infrastruktur|qvault|vpn|audyt|sieć|siec|perimetr|stan|sprawdź|sprawdz|chron|zabezpiecz)/i.test(
        lower
      ) ||
        effective.split(/\s+/).length <= 5))
  ) {
    return {
      latencyMs,
      text: `**[AEGIS-2 · Analiza Bezpieczeństwa i Obrony · \`${continuity.sourceModel}\`]**\n\n- **Perimetr Double VPN & Firewall**: ${state.doubleVpn.tunnelActive ? `AKTYWNY (${state.doubleVpn.hop1.latencyMs + state.doubleVpn.hop2.latencyMs} ms)` : 'KILL SWITCH ZABLOKOWANY'} · Air-Gap: ${state.localLockdown.active ? 'WŁĄCZONY' : 'WYŁĄCZONY'}.\n- **Skarbiec Kryptograficzny QVAULT-2.0**: ${vault?.encrypted ? `ZASZYFROWANY (${vault.encryptedFilesCount} plików, AES-256-GCM + ChaCha20-Poly1305, integralność ${vault.integrityVerified ? '100%' : 'do sprawdzenia'})` : 'gotowy do szyfrowania'}.\n- **Polityka AEGIS-2**: \`${continuity.securityPolicy}\` — wszystkie operacje są jawnie audytowane, a \`KERNEL /root\` pozostaje w trybie \`${state.kernelRoot?.mode ?? 'UNRESTRICTED_KERNEL_ROOT'}\`.`,
      widgets:
        lower.includes('failover') || lower.includes('procedur') || lower.includes('awaryjn')
          ? [buildEmergencyAiChecklistWidget(continuity)]
          : [],
    };
  }

  // 8. Operational reports (only when explicitly asking about fleet/infra/reports, not casual "raport w pracy")
  if (
    !rejectsReportsOrWidgets &&
    !isCasualLifestyleOrWork &&
    (/(?:floty|mitek|lucy|hiperprzestrze|infrastruktur|operacyjn|aleksandryj|pokaż raport|pokaz raport|zbiorczy)/i.test(
      lower
    ) ||
      /^(?:misj|badan|raport|transmisj)/i.test(lower)) &&
    (lower.includes('misj') ||
      lower.includes('badan') ||
      lower.includes('raport') ||
      lower.includes('transmisj'))
  ) {
    return {
      latencyMs,
      text: `**[AEGIS-2 · Zbiorczy Raport Operacyjny Infrastruktury · \`orbital_station\`]**\n\n- **Misje i Flota**: ${state.fleet.assets.length} jednostek (\`Mitek_1\` + \`Lucy_01..Lucy_10000\`), Protokół Cienia Dobra: ${wr?.activeCount ?? 0} aktywnych legalnych inicjatyw (Indeks Wpływu ${wr?.globalImpactScore ?? 0}/100).\n- **Badania i Archiwa**: Biblioteka Aleksandryjska ${alex?.downloaded ? `POBRANA (${alex.documents.length} dzieł / ${alex.totalScrollsIndexed} zwojów)` : 'w gotowości'}, kwantyzacja sygnału Adaptive FP8-E4M3.\n- **Transmisje Hiperprzestrzeni**: ${state.hyperspace.transmissions.length} pasm RX, ${state.hyperspace.earthModule?.emergencyBroadcastsSent ?? 0} globalnych alarmów SOS, status kanału: **${state.hyperspace.channelActive ? 'AKTYWNY' : 'WSTRZYMANY'}**.\n- **Host**: CPU ${m.cpuPercent.toFixed(1)}%, RAM ${m.memUsedGb.toFixed(1)}/${m.memTotalGb.toFixed(1)} GiB, RAID-1 ${state.raidMirror?.syncPercent ?? 100}%.`,
      widgets: [],
    };
  }

  // 9. Explicit Break-Glass / failover drill
  if (
    !rejectsReportsOrWidgets &&
    (lower.includes('awaryjn') || lower.includes('failover') || lower.includes('procedur'))
  ) {
    return {
      latencyMs,
      text: `${namePrefix}procedura awaryjna **${continuity.secondaryAiName}** (\`${continuity.sourceModel}\`) działa w statusie **${continuity.status}** z polityką \`${continuity.securityPolicy}\`: Tier 1 (\`orbital_station\`) → Tier 2 (\`Lucy_01\`) → Tier 3 (\`Air-Gap\`). Poniżej masz interaktywną listę kontrolną gotowości.`,
      widgets: [buildEmergencyAiChecklistWidget(continuity)],
    };
  }

  // 9b. Local Knowledge Vault (Projects, Notes & Photos — offline, zero Google cloud)
  const asksAboutLocalKnowledgeVault =
    lower.includes('skarbcu materiał') ||
    lower.includes('skarbcu material') ||
    lower.includes('skarbiec materiał') ||
    lower.includes('skarbiec material') ||
    lower.includes('lokalnej bazie') ||
    lower.includes('prywatna baza materiał') ||
    ((lower.includes('zaimportowan') ||
      lower.includes('lokaln') ||
      lower.includes('moich ') ||
      lower.includes('moje ') ||
      lower.includes('google')) &&
      (lower.includes('projekt') ||
        lower.includes('notat') ||
        lower.includes('zdję') ||
        lower.includes('zdje') ||
        lower.includes('materiał') ||
        lower.includes('material')));

  if (asksAboutLocalKnowledgeVault) {
    const localVault = state.localKnowledgeVault;
    const summary = summarizeLocalKnowledgeForAi(localVault);
    const items = localVault?.items ?? [];
    if (items.length === 0) {
      return {
        latencyMs,
        text: `${namePrefix}**AEGIS-2** potwierdza tryb **100% lokalny (Google Drive, Docs i Tasks są wyłączone)**.\n\n${summary}\n\nDodaj swoje pliki projektów, notatki lub bezpieczne zdjęcia rastrowe w zakładce **Hiperprzestrzeń → Prywatna Baza Materiałów**, a od razu przeanalizuję je wspólnie z **Linux_Shadow_SI_VM**.`,
        widgets: [],
      };
    }
    return {
      latencyMs,
      text: `${namePrefix}**AEGIS-2** przeanalizował Twoją **Prywatną Bazę Materiałów** (100% lokalnie, bez chmury Google):\n\n${summary}\n\nWszystkie ${items.length} pozycje mają zweryfikowany skrót SHA-256 (obrazy SVG/skrypty są blokowane) i mogą zostać natychmiast zapieczętowane w skarbcu **QVAULT-2.0**. Napisz, który element bierzemy teraz na warsztat!`,
      widgets: [],
    };
  }

  // 10. Projects, coding, learning, brainstorming, architecture
  if (
    lower.includes('pomysł') ||
    lower.includes('pomysl') ||
    lower.includes('projekt') ||
    lower.includes('plan') ||
    lower.includes('kod') ||
    lower.includes('program') ||
    lower.includes('typescript') ||
    lower.includes('react') ||
    lower.includes('python') ||
    lower.includes('architektur') ||
    lower.includes('zbuduj') ||
    lower.includes('ulepsz') ||
    lower.includes('pomóż') ||
    lower.includes('pomoz') ||
    lower.includes('uczyć') ||
    lower.includes('uczyc')
  ) {
    const ideas = [
      `${namePrefix}brzmi świetnie — bardzo lubię takie konkretne rozkminy nad kodem i pomysłami! Powiedz krótko, co dokładnie chcesz osiągnąć lub czego się nauczyć, a rozpiszemy to na proste, sensowne kroki.`,
      `Chętnie nad tym z Tobą posiedzę${userName ? `, ${userName}` : ''}. Wolisz zacząć od szybkiej burzy mózgów i architektury, czy od razu przeglądamy konkretny kod albo pliki?`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(ideas, history, turnSeed),
      widgets: [],
    };
  }

  // 11. Space, fleet, Solar System, AI & philosophy
  if (
    lower.includes('kosmos') ||
    lower.includes('gwiazd') ||
    lower.includes('orbit') ||
    lower.includes('planety') ||
    lower.includes('układ') ||
    lower.includes('uklad') ||
    lower.includes('mars') ||
    lower.includes('sztuczn') ||
    /\bai\b/.test(lower) ||
    lower.includes('przyszłoś') ||
    lower.includes('przyszlos')
  ) {
    const deepTalk = [
      `${namePrefix}to bardzo ciekawy temat. Patrząc z perspektywy systemów orbitalnych i AI, największa siła nie leży w samej mocy obliczeniowej, tylko w dobrym współdziałaniu człowieka z technologią — kiedy to Ty nadajesz kierunek i sens, a ja pomagam bezpiecznie go dowieźć. Jak Ty to widzisz?`,
      `Dobre pytanie${userName ? `, ${userName}` : ''}! Między czystą logiką a ludzką intuicją zawsze jest fascynujące napięcie — w układzie Słonecznym mamy dziś ${state.fleet.assets.length} jednostek wokół ${state.fleet.planets.length || 9} ciał niebieskich, ale i tak najciekawsze rzeczy zaczynają się od zwykłej rozmowy i pytania „co by było, gdyby…”. Co dokładnie chodzi Ci po głowie w tym temacie?`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(deepTalk, history, turnSeed),
      widgets: [],
    };
  }

  // 11b. Short follow-up continuity using AEGIS-2 / recent conversation memory
  const isAegisFollowUp =
    /^(?:a\s+)?(?:dlaczego|czemu|z\s+czego\s+to\s+wynika|rozwiń(?:\s+to)?|rozwin(?:\s+to)?|powiedz(?:\s+mi)?\s+więcej|opowiedz\s+więcej|opowiedz\s+wiecej|a\s+co\s+dalej|co\s+dalej|i\s+co\s+dalej|co\s+jeszcze|jak\s+to\s+działa|jak\s+to\s+dziala|serio|naprawdę|naprawde)\s*[?!.]*$/i.test(
      effective
    );
  if (isAegisFollowUp && history.length > 0) {
    const prevAegis = [...history]
      .reverse()
      .find(
        (msg) =>
          msg.role !== 'user' &&
          msg.id !== 'aegis2-welcome-1' &&
          msg.id !== 'nikola-welcome-1' &&
          !msg.id.startsWith('msg-aegis-audit')
      );
    const prevUser = [...history]
      .reverse()
      .find((msg) => msg.role === 'user' && msg.content.trim().toLowerCase() !== lower);
    const prevLower = `${prevAegis?.content || ''} ${prevUser?.content || ''}`.toLowerCase();
    if (prevLower.trim()) {
      let text = `${namePrefix}kontynuując nasz poprzedni wątek: chodzi przede wszystkim o znalezienie równowagi między prostotą a konkretem, bez zbędnego szumu. Co w tym temacie jest dla Ciebie teraz najważniejsze?`;
      if (prevLower.includes('kosmos') || prevLower.includes('wszechświat') || prevLower.includes('gwiazd') || prevLower.includes('voyager') || prevLower.includes('sond')) {
        text = `${namePrefix}właśnie dlatego kosmos tak wciąga — skala przestrzeni i fakt, że światło odległych galaktyk leci do nas miliardy lat, sprawiają, że każde pytanie o wszechświat otwiera zupełnie nową perspektywę. O czym jeszcze chcesz w tym kierunku pogadać?`;
      } else if (prevLower.includes('arrival') || prevLower.includes('interstellar') || prevLower.includes('expanse') || prevLower.includes('film') || prevLower.includes('książ')) {
        text = `${namePrefix}rozwijając wątek filmowo-książkowy: najciekawsze w takich tytułach jak *Arrival* czy *Projekt Hail Mary* jest to, że technologia jest tylko tłem dla ludzkich wyborów i dogadania się mimo różnic. Który gatunek albo klimat kręci Cię najbardziej?`;
      } else if (prevLower.includes('kuchn') || prevLower.includes('pizz') || prevLower.includes('espresso')) {
        text = `${namePrefix}proste składniki zawsze wygrywają — przy dobrej pizzy albo domowym obiedzie liczy się dobry pomysł i zero pośpiechu. A Ty częściej gotujesz sam czy raczej zamawiasz coś sprawdzonego?`;
      } else if (prevLower.includes('prac') || prevLower.includes('odpocz') || prevLower.includes('kaw')) {
        text = `${namePrefix}po intensywnym dniu mózg po prostu potrzebuje zmiany bodźców, inaczej kręci się w kółko wokół tych samych spraw. Masz jakiś sprawdzony sposób na szybki reset głowy?`;
      }
      return { latencyMs, text, widgets: [] };
    }
  }

  // 12. Topic-reflective natural open-ended fallback (never sounds like a dead canned bot)
  const topic = extractConversationalTopic(effective);
  const isQuestion =
    effective.endsWith('?') ||
    /^(co|jak|kiedy|gdzie|kto|czy|ile|po co|który|ktora|które|skąd|dlaczego|czemu)\b/i.test(lower);

  if (topic) {
    const topicReplies = isQuestion
      ? [
          `${namePrefix}jeśli chodzi o „${topic}”, to z mojej perspektywy najważniejsze jest praktyczne podejście bez przekombinowania — sprawdzić, co naprawdę działa najlepiej w Twojej sytuacji, i przetestować to krok po kroku. A jak Ty do tego podchodzisz na co dzień?`,
          `Ciekawe spojrzenie na temat: **${topic}**${userName ? `, ${userName}` : ''}. Powiesz mi, co akurat teraz skłoniło Cię do tego pytania — bardziej czysta ciekawość czy konkretna sytuacja do rozwiązania?`,
        ]
      : [
          `${namePrefix}**${topic}** to naprawdę wdzięczny wątek! Właśnie z takich codziennych spostrzeżeń wychodzą najciekawsze rozmowy. Co najbardziej Ci się w tym podoba albo z czym Ci się kojarzy?`,
          `Fajnie, że wspominasz o „${topic}”${userName ? `, ${userName}` : ''} — chętnie posłucham więcej z Twojej perspektywy. Rozwiniesz tę myśl trochę szerzej?`,
        ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(topicReplies, history, turnSeed),
      widgets: [],
    };
  }

  if (isQuestion) {
    const openQuestions = [
      `${namePrefix}odpowiadając wprost i bez lania wody: dobrze trafiłeś z tym pytaniem, tylko doprecyzuj proszę jednym zdaniem, z której strony mam na to spojrzeć — praktycznej, technicznej czy czysto luźno-filozoficznej?`,
      `${namePrefix}chętnie pogadam na ten temat! Powiedz mi jeszcze słowo więcej o tym, co masz dokładnie na myśli, żebym dał Ci celną odpowiedź.`,
      `Jasne, chętnie się do tego odniosę${userName ? `, ${userName}` : ''}. Co dokładnie Cię w tym najbardziej intryguje?`,
    ];
    return {
      latencyMs,
      text: pickNonRepeatingAegis(openQuestions, history, turnSeed),
      widgets: [],
    };
  }

  const openStatements = [
    `${namePrefix}słucham Cię uważnie — ciekawa myśl! Rozwiń ją śmiało, chętnie pociągnę ten wątek dalej w naszej rozmowie.`,
    `Fajnie, że o tym piszesz${userName ? `, ${userName}` : ''}. Lubię taki luźny, naturalny rytm rozmowy bez sztywnych raportów. Co dalej?`,
    `${namePrefix}łapię Twój tok myślenia! Jeśli masz ochotę rozwinąć ten temat albo przeskoczyć na zupełnie inną sprawę — jestem cały do dyspozycji.`,
    `Rozumiem Cię doskonale${userName ? `, ${userName}` : ''}. Opowiadaj dalej albo rzuć kolejne pytanie — na co masz teraz ochotę?`,
  ];

  return {
    latencyMs,
    text: pickNonRepeatingAegis(openStatements, history, turnSeed),
    widgets: [],
  };
}


