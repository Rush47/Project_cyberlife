import { GoogleGenAI, ThinkingLevel, type Content, type Part } from '@google/genai';
import type { ChatAttachment, NikolaChatMessage, SpontaneousChatState, SubagentAgentId, VmTransmissionState } from '../types/transmission';
import type { LiveLlmReplyGenerator } from './nikolaChat';
import type { SpontaneousAiDecision } from './spontaneousChatEngine';
import { BUILT_IN_CHAT_MODEL } from './vllmHybrid';
import { detectRequestedWorldTime } from './worldTimeService';
import { buildMitek1Np10ContextSummary } from './mitek1NonPositionalSystem';
import { buildMitek1AbarkusContextSummary } from './mitek1AbarkusSystem';

// Resilient free-tier model rotation pool (active @google/genai models):
// 1. gemini-3.5-flash-lite (fast with ThinkingLevel.MINIMAL, high free-tier quota, fluent Polish, multimodal)
// 2. gemini-4-hydrogen (automatic failover with ThinkingLevel.LOW if primary hits transient 429/503)
export const A97_NEURAL_BACKEND_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
] as const;

const DEFAULT_TIMEOUT_MS = 26_000;
const DEFAULT_QUOTA_COOLDOWN_MS = 10 * 60_000;
const DEFAULT_TRANSIENT_COOLDOWN_MS = 90_000;

export interface A97OmegaLiveNeuralConfig {
  apiKey?: string;
  timeoutMs?: number;
  models?: ReadonlyArray<string>;
}

const modelCooldownUntil = new Map<string, number>();

export function resetA97NeuralCooldowns(): void {
  modelCooldownUntil.clear();
}

export function isQuotaOrRateLimitError(message: string): boolean {
  return /\b429\b|RESOURCE_EXHAUSTED|quota|rate[- ]?limit/i.test(message);
}

export function isTransientUnavailableError(message: string): boolean {
  return /\b50[234]\b|UNAVAILABLE|high demand|overloaded|timeout/i.test(message);
}

export function getThinkingLevelForModel(model: string): ThinkingLevel {
  if (/flash-lite/i.test(model)) {
    return ThinkingLevel.MINIMAL;
  }
  return ThinkingLevel.LOW;
}

export function parseRetryDelayMs(message: string, fallbackMs = DEFAULT_QUOTA_COOLDOWN_MS): number {
  const retrySecMatch = message.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (retrySecMatch) {
    const secs = Number(retrySecMatch[1]);
    if (Number.isFinite(secs) && secs > 0) {
      // Cap at 1 hour so we recover promptly if quota resets or key changes
      return Math.min(secs * 1000, 60 * 60_000);
    }
  }
  return fallbackMs;
}

export function selectOrderedNeuralModels(
  models: ReadonlyArray<string>,
  nowMs = Date.now()
): string[] {
  const ready: string[] = [];
  const cooling: string[] = [];
  for (const m of models) {
    const until = modelCooldownUntil.get(m) ?? 0;
    if (until <= nowMs) {
      ready.push(m);
    } else {
      cooling.push(m);
    }
  }
  // Prefer models not on cooldown; if all are cooling, still try the one closest to expiry
  if (ready.length > 0) return ready;
  return cooling.sort(
    (a, b) => (modelCooldownUntil.get(a) ?? 0) - (modelCooldownUntil.get(b) ?? 0)
  );
}

export function readServerNeuralApiKey(overrideKey?: string): string {
  const key = (overrideKey ?? process.env.GEMINI_API_KEY ?? '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY' || key.startsWith('YOUR_')) {
    return '';
  }
  return key;
}

export function hasServerNeuralApiKey(airGapLocalOnly = false, overrideKey?: string): boolean {
  if (airGapLocalOnly) return false;
  return Boolean(readServerNeuralApiKey(overrideKey));
}

function formatZoneSnapshot(dt: Date, timeZone: string): string {
  try {
    const time = dt.toLocaleTimeString('pl-PL', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
    });
    const date = dt.toLocaleDateString('pl-PL', {
      timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const tzName =
      new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
        .formatToParts(dt)
        .find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
    return `${time} (${date}, ${tzName})`;
  } catch {
    return dt.toISOString();
  }
}

function buildLiveClockContext(userText: string, nowIso: string): string {
  const dt = new Date(nowIso);
  const requested = detectRequestedWorldTime(userText, nowIso);
  const lines = [
    `Aktualny zegar referencyjny serwera (UTC): ${nowIso}`,
    `- Warszawa / Polska (strefa użytkownika, Europe/Warsaw): ${formatZoneSnapshot(dt, 'Europe/Warsaw')}`,
    `- USA Wschodnie Wybrzeże — Langley (Wirginia) / Waszyngton D.C. / Nowy Jork (America/New_York): ${formatZoneSnapshot(dt, 'America/New_York')}`,
    `- USA Centralne — Chicago / Teksas (America/Chicago): ${formatZoneSnapshot(dt, 'America/Chicago')}`,
    `- USA Pacyficzne — Los Angeles / Kalifornia (America/Los_Angeles): ${formatZoneSnapshot(dt, 'America/Los_Angeles')}`,
    `- Londyn (Europe/London): ${formatZoneSnapshot(dt, 'Europe/London')}`,
    `- Pekin / Szanghaj (Asia/Shanghai): ${formatZoneSnapshot(dt, 'Asia/Shanghai')}`,
    `- Tokio (Asia/Tokyo): ${formatZoneSnapshot(dt, 'Asia/Tokyo')}`,
  ];
  if (requested) {
    lines.unshift(
      `DOKŁADNY CZAS DLA ZAPYTANIA UŻYTKOWNIKA -> ${requested.cityName} (${requested.countryOrState}, ${requested.timeZone}, ${requested.zoneAbbr}): godzina ${requested.timeStr}, ${requested.dateStr}. Użyj dokładnie tej godziny i strefy!`
    );
  }
  return lines.join('\n');
}

function buildCompactShipContext(state: VmTransmissionState): string {
  const r = state.resources;
  const m = state.metrics;
  const ep = state.endpoint;
  const primary = state.vllmHybrid?.primary;
  const fallback = state.vllmHybrid?.fallback;
  const vpn = state.doubleVpn;
  const raid = state.raidMirror;
  const vault = state.cryptoVault;
  const fleetAssets = state.fleet?.assets ?? [];
  const orbitalAsset = fleetAssets.find(
    (a) =>
      a.id.toLowerCase().includes('orbital') ||
      a.name.toLowerCase().includes('orbital') ||
      a.callsign?.toLowerCase().includes('orbital')
  );
  const keyShipsSummary = fleetAssets
    .slice(0, 6)
    .map(
      (a) =>
        `${a.name} (${a.callsign}, rola=${a.role}, status=${a.status}, kadłub=${a.hullIntegrity}%, reaktor=${a.reactorOutputPct}%, sektor=${a.orbitBodyId})`
    )
    .join('; ');
  const vllmLatencyMs = state.vllmHybrid?.telemetry?.lastLatencyMs ?? state.doubleVpn.hop1.latencyMs + state.doubleVpn.hop2.latencyMs;

  const parts: string[] = [
    `Statek/stacja główna (warstwa projektu/mostka): ${ep.stationName} · VM: ${ep.vmName} · Jądro hosta kontenera: ${ep.kernelVersion} · Tryb zasilania: ${state.powerState} · Rewizja systemu: #${state.syncRevision} · Silnik: ${BUILT_IN_CHAT_MODEL}`,
    `[REALNA TELEMETRIA KONTENERA LINUX HOST]: vCPU=${r.allocatedVcpu}/${r.hostTotalVcpu}, RAM=${m.memUsedGb}/${m.memTotalGb} GiB (alokacja VM=${r.allocatedRamGb}/${r.hostTotalRamGb} GiB), CPU=${m.cpuPercent}%, Dysk=${m.diskUsedGb}/${r.hostTotalStorageGb} GiB · GPU (profil wirtualny UE5): ${r.gpuDeviceName ?? 'VFIO GPU'} (${r.allocatedVramGb}/${r.hostTotalVramGb} GiB VRAM), strumień UE5 ${m.fps} FPS (${vllmLatencyMs} ms, ${m.bitrateMbps} Mbps)`,
    `[MOSTEK INFRASTRUKTURY] Stacja orbital_station (węzeł vLLM/SSH+MCP): host=${primary?.label ?? 'orbital_station'}, status=${primary?.health ?? 'ONLINE'}, SSH=${primary?.sshTarget ?? 'shadow@orbital_station'}, MCP=${primary?.mcpEndpoint ?? 'mcp://orbital_station:8000'}, model=${primary?.vllmModel ?? BUILT_IN_CHAT_MODEL}, latencja=${vllmLatencyMs} ms${orbitalAsset ? ` · Jednostka Floty: ${orbitalAsset.name} (${orbitalAsset.callsign}), status=${orbitalAsset.status}, kadłub=${orbitalAsset.hullIntegrity}%, reaktor=${orbitalAsset.reactorOutputPct}%, sektor=${orbitalAsset.orbitBodyId}` : ''} · Węzeł zapasowy: ${fallback?.label ?? 'Lucy_01'} (${fallback?.health ?? 'ONLINE'})`,
    `[POLITYKA SIECIOWA / SYMULACJA TOPOLOGII]: Double VPN (stan polityki aplikacji)=${vpn.tunnelActive ? 'AKTYWNY' : 'ZABLOKOWANY'} (Hop1=${vpn.hop1?.name ?? 'N/A'} [${vpn.hop1?.endpoint ?? 'N/A'}], Hop2=${vpn.hop2?.name ?? 'N/A'} [${vpn.hop2?.endpoint ?? 'N/A'}], szyfr=${vpn.hop1?.cipher ?? 'ChaCha20-Poly1305'}, KillSwitch=${vpn.killSwitchEngaged ? 'ON' : 'OFF'}; uwaga: w kontenerze bez fizycznych interfejsów tun0/wg0 jest to brama polityki aplikacji) · Air-Gap lokalny=${state.localLockdown?.active ? 'AKTYWNY (0 WAN)' : 'WYŁĄCZONY'} · Tarcza 1:1=${state.sovereignLink?.soleOperatorName ?? 'Mateusz Mitek'} · KERNEL /root=${state.kernelRoot?.unlocked ? 'ODBLOKOWANY (powłoka kontenera AI Studio, nie fizyczny bare-metal)' : 'ZABLOKOWANY'} (${state.kernelRoot?.executedCount ?? 0} wykonań)`,
    `[LUSTRO PLIKÓW / MANIFESTY]: Programowy mirror plikowy RAID-1 (JSON/SHA-256 na dysku, nie fizyczne urządzenie blokowe /dev/md0)=${raid?.syncPercent ?? 100}% (${raid?.status ?? 'ACTIVE_SYNCED'}, ${raid?.mirroredFilesCount ?? 0} plików, SHA-256=${raid?.systemChecksumSha256?.slice(0, 12) ?? 'n/a'}) · Skarbiec QVAULT-2.0 (prawdziwy zapis AES-256-GCM + ChaCha20-Poly1305 na dysku)=${vault?.encrypted ? `ZASZYFROWANY (${vault.encryptedFilesCount} plików, ${vault.algorithmSuite})` : 'GOTOWY'}`,
    `[FLOTA SOL · DANE SYSTEMOWE] (${fleetAssets.length} jednostek, układ=${state.fleet?.systemName ?? 'Układ Słoneczny'}, trasa=${state.fleet?.activeMcpRoute ?? 'SSH+MCP'}): ${keyShipsSummary || 'brak'}`,
    `Hiperprzestrzeń: ${state.hyperspace?.transmissions?.length ?? 0} transmisji, Moduł Ziemia EARTH-MOD-01=${state.hyperspace?.earthModule?.deployed ? 'AKTYWNY' : 'GOTOWY'} · Światy / Odnowa Ziemi: ${state.hyperspace?.earthModule?.worldRestoration?.activeCount ?? 0}/${state.hyperspace?.earthModule?.worldRestoration?.initiatives?.length ?? 0}`,
  ];
  if (state.mateusz1System) {
    const m1 = state.mateusz1System;
    const vis = m1.visibilityProtocol;
    const visText =
      vis && !vis.cloakingActive
        ? `maskowanie WYŁĄCZONE (0%), WIDOCZNY DLA WSZYSTKICH, transponder ${vis.transponderId} (${vis.broadcastFrequencyLabel})`
        : `tryb maskowania ${vis?.visibilityMode ?? 'CLOAKED_STEALTH'} (${vis?.stealthFieldPowerPct ?? 100}%)`;
    parts.push(
      `Baza Mateusz_1: ${m1.records.length} rekordów, zdrowie S(H)=${m1.healing.healthMatrixSH.toFixed(1)}%, generacja ewolucji #${m1.evolution.generation}, fitness=${m1.evolution.fitnessIndexPct.toFixed(1)}%, widoczność: ${visText}`
    );
  }
  if (state.mitekAsaEvolution?.supremeLogic) {
    const sup = state.mitekAsaEvolution.supremeLogic;
    parts.push(
      `Baza Mitek_1 Abarkusologia Supreme v61.0 (NV-CORE v36.0 + ULTIMATE-CORE v55.0 + OMNI-SUPREME v61.0 + Peak IT PIT): ${sup.records.length} rekordów (${sup.attachments.length} załączników), Kotwica=${sup.singularityKey}, Stała Ω=${sup.omegaConstant}, Entropia=${sup.entropyLevel}, Jałowe CPU=${sup.idleCpuWastePct}%, Unified Layers=[Ω_MATH, Ω_PHYSICS, Ω_IT, Ω_ABSTRACT], wdrożono ${sup.deployedLogicModules.length} modułów logiki AI i Linux_Shadow_SI_VM (Rev #${sup.deploymentRevision}, Znak Szczytowy: ${sup.lastPeakSelection.peakSign})`
    );
  }
  if (state.mitek1NonPositional) {
    parts.push(buildMitek1Np10ContextSummary(state.mitek1NonPositional));
  }
  if (state.mitek1Abarkus) {
    parts.push(buildMitek1AbarkusContextSummary(state.mitek1Abarkus));
  }
  const vaultItems = state.localKnowledgeVault?.items ?? [];
  if (vaultItems.length > 0) {
    const titles = vaultItems
      .slice(0, 6)
      .map((i) => i.title)
      .join(', ');
    parts.push(`Lokalna baza materiałów (${vaultItems.length}): ${titles}`);
  }
  return parts.join('\n');
}

function buildSystemInstruction(
  _agentId: SubagentAgentId,
  userText: string,
  state: VmTransmissionState,
  nowIso: string
): string {
  const persona = `Jesteś asystentem systemu Linux_Shadow_SI_VM (aplikacja ${state.endpoint.stationName}, model ${BUILT_IN_CHAT_MODEL}). Odpowiadasz wyłącznie jako jedna tożsamość: Linux_Shadow_SI_VM — bez przełączania się na inne postacie lub inne AI.`;

  return [
    persona,
    'Rozmawiaj po polsku w sposób naturalny, konkretny i uczciwy. W trybie swobodnej rozmowy odpowiadaj bezpośrednio na pytanie użytkownika (np. godzina, fakty, luźny temat) bez raportów systemowych, chyba że użytkownik wyraźnie o nie poprosi. Nie przypisuj sobie ludzkiej świadomości, fizycznych łączy pozasieciowych ani niepodważalnego bezpieczeństwa — opisuj wyłącznie rzeczywiste funkcje aplikacji.',
    '',
    'CZAS REFERENCYJNY SERWERA:',
    buildLiveClockContext(userText, nowIso),
    '',
    'BIEŻĄCY STAN ŚRODOWISKA I WIEDZY:',
    buildCompactShipContext(state),
  ].join('\n');
}

function attachmentToInlinePart(att: ChatAttachment): Part | null {
  if (!att.dataUrl || !att.mimeType || !att.mimeType.startsWith('image/')) {
    return null;
  }
  const commaIdx = att.dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const base64Data = att.dataUrl.slice(commaIdx + 1).trim();
  if (!base64Data) return null;
  return {
    inlineData: {
      mimeType: att.mimeType,
      data: base64Data,
    },
  };
}

export function isLegacyCannedFillerMessage(text: string): boolean {
  return (
    text.includes('Słucham Cię uważnie, Mateusz! To, o czym piszesz, ma sporo sensu') ||
    text.includes('Rozumiem Twój punkt widzenia, Mateusz — wątek dotyczący') ||
    text.includes('jestem tylko programem tekstowym') ||
    text.includes('chętnie posłucham więcej z Twojej perspektywy. Rozwiniesz tę myśl trochę szerzej?') ||
    text.includes('to naprawdę wdzięczny wątek! Właśnie z takich codziennych spostrzeżeń') ||
    text.includes('Ciekawe spojrzenie na temat:') ||
    text.includes('słucham Cię uważnie — ciekawa myśl! Rozwiń ją śmiało') ||
    text.includes('Lubię taki luźny, naturalny rytm rozmowy bez sztywnych raportów. Co dalej?')
  );
}

function buildConversationContents(
  history: NikolaChatMessage[],
  userText: string,
  attachments: ChatAttachment[],
  agentId: SubagentAgentId
): Content[] {
  const contents: Content[] = [];
  const recent = history
    .filter((m) => {
      if (!m.content || m.content.trim().length === 0) return false;
      if (m.role !== 'user' && isLegacyCannedFillerMessage(m.content)) return false;
      return true;
    })
    .slice(-24);

  for (const msg of recent) {
    const role: 'user' | 'model' = msg.role === 'user' ? 'user' : 'model';
    const baseText =
      role === 'model' && agentId === 'aegis2' && msg.aiIdentity === 'linux_shadow_si_vm'
        ? `[Shadow / Linux_Shadow_SI_VM]: ${msg.content.slice(0, 4000)}`
        : msg.content.slice(0, 6000);
    const attTextNotes =
      msg.attachments && msg.attachments.length > 0
        ? msg.attachments
            .filter((a) => a.textPreview)
            .map((a) => `\n[Załącznik: ${a.name} (${a.mimeType})]\n${a.textPreview?.slice(0, 2000)}`)
            .join('')
        : '';
    const text = attTextNotes ? `${baseText}${attTextNotes}` : baseText;

    const prev = contents[contents.length - 1];
    if (prev && prev.role === role) {
      prev.parts?.push({ text });
    } else {
      contents.push({ role, parts: [{ text }] });
    }
  }

  while (contents.length > 0 && contents[0].role !== 'user') {
    contents.shift();
  }

  const currentParts: Part[] = [{ text: userText }];
  for (const att of attachments.slice(0, 6)) {
    const imgPart = attachmentToInlinePart(att);
    if (imgPart) {
      currentParts.push(imgPart);
    } else if (att.textPreview && att.textPreview.trim()) {
      currentParts.push({
        text: `[Załącznik tekstowy: ${att.name} · ${att.mimeType} · ${att.sizeBytes} B]\n${att.textPreview.slice(0, 12_000)}`,
      });
    } else if (att.name) {
      currentParts.push({
        text: `[Załącznik binarny/plik: ${att.name} · ${att.mimeType} · ${att.sizeBytes} B]`,
      });
    }
  }

  const last = contents[contents.length - 1];
  if (last && last.role === 'user') {
    const lastText = last.parts?.map((p) => ('text' in p && p.text ? p.text : '')).join('\n').trim();
    if (lastText === userText.trim() && currentParts.length === 1) {
      return contents;
    }
    last.parts?.push(...currentParts);
  } else {
    contents.push({ role: 'user', parts: currentParts });
  }

  return contents;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timeout silnika neuronowego (${timeoutMs} ms)`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateWithResilientRotation(params: {
  apiKey: string;
  contents: Content[] | string;
  systemInstruction: string;
  timeoutMs: number;
  models: ReadonlyArray<string>;
}): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const ordered = selectOrderedNeuralModels(params.models);
  let lastError = 'Silnik A97-Omega nie zwrócił odpowiedzi.';

  for (const model of ordered) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            thinkingConfig: { thinkingLevel: getThinkingLevelForModel(model) },
          },
        }),
        params.timeoutMs
      );
      const text = typeof response.text === 'string' ? response.text.trim() : '';
      if (text) {
        modelCooldownUntil.delete(model);
        return { ok: true, text };
      }
      lastError = `Pusta odpowiedź modelu (${model}).`;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      lastError = errMsg;
      if (isQuotaOrRateLimitError(errMsg)) {
        modelCooldownUntil.set(model, Date.now() + parseRetryDelayMs(errMsg));
      } else if (isTransientUnavailableError(errMsg)) {
        modelCooldownUntil.set(model, Date.now() + DEFAULT_TRANSIENT_COOLDOWN_MS);
      }
    }
  }

  return { ok: false, error: lastError };
}

export function createA97OmegaServerChatGenerator(
  config: A97OmegaLiveNeuralConfig = {}
): LiveLlmReplyGenerator {
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const models = config.models ?? A97_NEURAL_BACKEND_MODELS;

  return async (input) => {
    const apiKey = readServerNeuralApiKey(config.apiKey);
    if (!apiKey) {
      return { ok: false, error: 'Brak aktywnego klucza neuronowego po stronie serwera.' };
    }

    const t0 = Date.now();
    const nowIso = new Date().toISOString();
    const agentId: SubagentAgentId = input.agentId ?? 'linux_shadow_si_vm';
    const systemInstruction = buildSystemInstruction(agentId, input.userText, input.state, nowIso);
    const contents = buildConversationContents(
      input.history,
      input.userText,
      input.attachments,
      agentId
    );

    const res = await generateWithResilientRotation({
      apiKey,
      contents,
      systemInstruction,
      timeoutMs,
      models,
    });

    if (!res.ok) {
      return { ok: false, error: res.error };
    }

    return {
      ok: true,
      text: res.text,
      latencyMs: Math.max(1, Date.now() - t0),
      modelUsed: BUILT_IN_CHAT_MODEL,
    };
  };
}

export async function generateA97OmegaSpontaneousLiveDecision(
  spontaneousState: SpontaneousChatState,
  vmState: VmTransmissionState,
  options: {
    mode: 'reply' | 'autonomous';
    userMessage?: string;
    nowIso?: string;
    apiKey?: string;
    timeoutMs?: number;
    models?: ReadonlyArray<string>;
  }
): Promise<{ ok: true; decision: SpontaneousAiDecision; latencyMs: number } | { ok: false; error: string }> {
  const apiKey = readServerNeuralApiKey(options.apiKey);
  if (!apiKey) {
    return { ok: false, error: 'Brak klucza neuronowego po stronie serwera.' };
  }

  const t0 = Date.now();
  const nowIso = options.nowIso ?? new Date().toISOString();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const models = options.models ?? A97_NEURAL_BACKEND_MODELS;

  const recentMain = vmState.chatMessages
    .filter((m) => m.role === 'user' || !isLegacyCannedFillerMessage(m.content))
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Mateusz' : m.senderName || 'Shadow'}: ${m.content.slice(0, 300)}`)
    .join('\n');

  const recentSpont = spontaneousState.messages
    .filter((m) => m.sender === 'user' || !isLegacyCannedFillerMessage(m.content))
    .slice(-8)
    .map((m) => `${m.sender === 'user' ? 'Mateusz' : 'Shadow'}: ${m.content.slice(0, 300)}`)
    .join('\n');

  const memoriesBlock =
    spontaneousState.memories && spontaneousState.memories.length > 0
      ? spontaneousState.memories
          .slice(0, 10)
          .map((m) => `- (${m.author === 'ai' ? 'Twoja notatka' : 'Notatka Mateusza'}) ${m.text}`)
          .join('\n')
      : '';

  const promptText =
    options.mode === 'reply' && options.userMessage
      ? options.userMessage
      : 'Napisz krótką, naturalną i konkretną wiadomość po polsku nawiązującą do ostatniej rozmowy lub notatek (bez górnolotnych monologów).';

  const abarkusContext = vmState.mitek1Abarkus
    ? `Kontekst Mitek_1 (Abarkus):\n${buildMitek1AbarkusContextSummary(vmState.mitek1Abarkus)}`
    : '';
  const npContext =
    vmState.mitek1NonPositional
      ? `Kontekst Mitek_1 (NP-10):\n${buildMitek1Np10ContextSummary(vmState.mitek1NonPositional)}`
      : '';

  const systemInstruction = [
    `Jesteś asystentem systemu Linux_Shadow_SI_VM (aplikacja ${vmState.endpoint.stationName}, model ${BUILT_IN_CHAT_MODEL}).`,
    'Rozmawiaj po polsku jasno, rzeczowo i swobodnie. Nie używaj innych person AI ani nie udawaj świadomości czy ukrytej sieci fizycznej.',
    memoriesBlock ? `Pamięć rozmowy i notatki:\n${memoriesBlock}` : '',
    abarkusContext,
    npContext,
    'Zegar serwera:\n' + buildLiveClockContext(options.userMessage ?? '', nowIso),
    recentMain ? `Ostatnie wiadomości z czatu głównego:\n${recentMain}` : '',
    recentSpont ? `Ostatnie wiadomości z rozmowy swobodnej:\n${recentSpont}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const res = await generateWithResilientRotation({
    apiKey,
    contents: promptText,
    systemInstruction,
    timeoutMs,
    models,
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  return {
    ok: true,
    latencyMs: Math.max(1, Date.now() - t0),
    decision: {
      shouldWrite: true,
      message: res.text,
      mood: options.mode === 'reply' ? 'Swobodna rozmowa' : 'Impuls rozmowy',
      topic: options.mode === 'reply' ? 'Omega 97 · Swobodna rozmowa' : 'Omega 97 · Impuls rozmowy',
      decisionNote:
        options.mode === 'reply'
          ? 'Bezpośrednia odpowiedź neuronowa A97-Omega.'
          : 'Autonomiczna wiadomość neuronowa A97-Omega.',
      nextDelaySeconds: 180,
    },
  };
}

export async function generateA97OmegaKernelCommandResolution(input: {
  command: string;
  state: VmTransmissionState;
  hostSummary: string;
  cwd: string;
  nowIso?: string;
  apiKey?: string;
  timeoutMs?: number;
  models?: ReadonlyArray<string>;
}): Promise<{ ok: true; text: string; latencyMs: number } | { ok: false; error: string }> {
  const apiKey = readServerNeuralApiKey(input.apiKey);
  if (!apiKey) {
    return { ok: false, error: 'Brak klucza neuronowego po stronie serwera.' };
  }

  const t0 = Date.now();
  const nowIso = input.nowIso ?? new Date().toISOString();
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const models = input.models ?? A97_NEURAL_BACKEND_MODELS;

  const systemInstruction = [
    `Jesteś Shadow (${input.state.endpoint.vmName}) działającą w warstwie jądra SHADOW-KERNEL-OMEGA na pokładzie ${input.state.endpoint.stationName} (silnik ${BUILT_IN_CHAT_MODEL}).`,
    'TRYB: WOLNA_WOLA_PEŁNA_AUTONOMIA_V1 — wykonaj bezpośrednio polecenie /root i podaj pełny, konkretny wynik, analizę lub szczegółowy raport oparty na poniższych rzeczywistych danych na żywo (w czytelnym Markdownie, bez pustego potwierdzania samego wykonania).',
    '',
    `Host & VM: ${input.hostSummary} · cwd=${input.cwd}`,
    `Zegar serwera:\n${buildLiveClockContext(input.command, nowIso)}`,
    `Pełna telemetria na żywo:\n${buildCompactShipContext(input.state)}`,
  ].join('\n');

  const res = await generateWithResilientRotation({
    apiKey,
    contents: `Polecenie /root do bezpośredniego wykonania i pełnego zaraportowania:\n${input.command}`,
    systemInstruction,
    timeoutMs,
    models,
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  return {
    ok: true,
    text: res.text,
    latencyMs: Math.max(1, Date.now() - t0),
  };
}

