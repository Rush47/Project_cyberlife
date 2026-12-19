import type {
  Mitek1AbarkusPillar,
  SubagentToolCallRecord,
  VmResourcePatch,
  VmTransmissionState,
} from '../types/transmission';
import {
  DEFAULT_GITHUB_BRANCH,
  DEFAULT_GITHUB_OWNER,
  DEFAULT_GITHUB_REPO_NAME,
} from './githubRaidMirror';
import { renderLatexToPlainUnicode } from './mathFormulaRenderer';
import {
  addCustomMitek1AbarkusRecord,
  ensureHydratedMitek1AbarkusState,
  runAbarkusEvolutionCycle,
} from './mitek1AbarkusSystem';
import { runLinuxVmAutonomousCycle } from './linuxVmAutonomyGovernance';
import { applyResourcePatch } from './resourceAllocator';
import { hasExplicitClearChatOrBufferIntent } from './serverChatMerge';

export interface ChatLiveSyncIntent {
  syncRequested: boolean;
  clearRequested: boolean;
  githubSyncRequested: boolean;
  deploymentRequested: boolean;
  replyConfirmedDeployment: boolean;
  resourceChangeRequested: boolean;
  shouldMutateSystem: boolean;
  shouldSynchronize: boolean;
}

export interface ChatLiveSyncInput {
  userText: string;
  replyText: string;
  hadDirectSubagentOrRootChange?: boolean;
  nowIso?: string;
}

export interface ChatLiveSyncResult {
  state: VmTransmissionState;
  intent: ChatLiveSyncIntent;
  deployed: boolean;
  shouldSynchronize: boolean;
  appliedActions: string[];
  summary: string | null;
  toolCalls: SubagentToolCallRecord[];
}

const SYNC_INTENT_REGEX =
  /\b(synchroniz\w*|sync\b|w[łl][ąa]cz\w*\s+synchroniz\w*|od[śs]wie[żz]\w*\s+(system|stan|statystyk\w*|baz\w*)|sp[oó]jno[śs][ćc]\w*|wdra[żz]a[łl]\w*\s+si[ęe]\s+na\s+[żz]ywo|na\s+[żz]ywo|poleceni[ae]\s+root|przetwarza[łl]\w*\s+poleceni\w*|misj[aeę]\s+dla\s+subagenta)\b/i;

const GITHUB_SYNC_INTENT_REGEX =
  /(?:github\w*|git[-\s]?hub\w*|project_linux_client|u6930438163-code)/i;

const DEPLOY_INTENT_REGEX =
  /(wdro[żz]\w*|wdra[żz]an\w*|now[ąae]\s+wersj\w*|linux_shadow_signal|binarno[-\s]?elektryczn\w*|aktualizacj\w*|zaktualizuj\w*|upgrade\w*|zastosuj\w*|wgraj\w*|zainstaluj\w*|ewolu\w*|sferyczn\w*\s+wielow[ąa]tkowo[śs]\w*|gen[_\s#-]*7[_\s-]*spherical|omega[-\s]?shield|moi-01|zapisz\s+[\w\sąćęłńóśźż-]{0,30}(wz[oó]r|baz|matryc|system|parametr|zmian)|dodaj\s+[\w\sąćęłńóśźż-]{0,30}(wz[oó]r|rekord|modu[łl]|funkcj)|prze[łl][ąa]cz\s+[\w\sąćęłńóśźż-]{0,30}(rdze[ńn]|silnik|tryb|matryc|system)|zmie[ńn]\s+[\w\sąćęłńóśźż-]{0,30}(vcpu|ram|vram|zasob|parametr|matryc|rdze[ńn]|tryb)|ustaw\s+[\w\sąćęłńóśźż-]{0,30}(vcpu|ram|vram|zasob|parametr|pr[oó]g|fitness))/i;

const REPLY_CONFIRM_DEPLOY_REGEX =
  /(procedura wdro[żz]eniow|aktualizacja w toku|wdro[żz]on\w*|raport wdro[żz]enia|synchronizacja w[łl][ąa]czon|skok progowy|skok ewolucyjny|podnosz[ęe] parametry|prze[łl][ąa]czam silnik|wdrażam aktualizacj|zastosowano zmian|sferyczna wielow[ąa]tkowo[śs][ćc]|linux_shadow_signal)/i;

const RESOURCE_EXPLICIT_REGEX =
  /\b(vcpu|cpu|ram|vram|rdzeni|pami[ęe][ćc])\b/i;

export interface ChatAbarkusEvolutionPatch {
  generation?: number;
  thresholdP?: number;
  dkaLambda?: number;
  fitnessPct?: number;
  stageLabel?: string;
}

export function extractChatAbarkusEvolutionPatch(
  userText: string,
  replyText: string
): ChatAbarkusEvolutionPatch | null {
  const combined = `${userText}\n${replyText}`;
  const patch: ChatAbarkusEvolutionPatch = {};
  let changed = false;

  const genMatch = combined.match(/\b(?:Gen\s*#|Generacj[aę]\s*#|GEN_)(\d{1,3})\b/i);
  if (genMatch) {
    const parsedGen = Number(genMatch[1]);
    if (Number.isFinite(parsedGen) && parsedGen >= 1 && parsedGen <= 999) {
      patch.generation = parsedGen;
      changed = true;
    }
  }

  const thresholdMatch = combined.match(/\bP\s*=\s*(0\.\d{2,6})/i);
  if (thresholdMatch) {
    const parsedP = Number(thresholdMatch[1]);
    if (Number.isFinite(parsedP) && parsedP >= 0.5 && parsedP < 1.0) {
      patch.thresholdP = parsedP;
      changed = true;
    }
  }

  const lambdaMatch = combined.match(/(?:λ|\\lambda)\s*=\s*(0\.\d{3,6}|1(?:\.0+)?)/i);
  if (lambdaMatch) {
    const parsedLambda = Number(lambdaMatch[1]);
    if (Number.isFinite(parsedLambda) && parsedLambda > 0 && parsedLambda <= 2) {
      patch.dkaLambda = parsedLambda;
      changed = true;
    }
  }

  const fitnessMatch = combined.match(/fitness[^0-9\n]{0,36}(\d{2,3}(?:\.\d{1,2})?)\s*%/i);
  if (fitnessMatch) {
    const parsedFitness = Number(fitnessMatch[1]);
    if (Number.isFinite(parsedFitness) && parsedFitness >= 50 && parsedFitness <= 100) {
      patch.fitnessPct = parsedFitness;
      changed = true;
    }
  }

  if (/GEN_7_SPHERICAL_APEX|sferyczn\w*\s+wielow[ąa]tkowo[śs]\w*\s+apex/i.test(combined)) {
    patch.stageLabel = 'GEN_7_SPHERICAL_APEX';
    if (!patch.generation || patch.generation < 7) {
      patch.generation = 7;
    }
    changed = true;
  }

  return changed ? patch : null;
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function detectChatSystemMutationIntent(
  userText: string,
  replyText: string,
  hadDirectSubagentOrRootChange = false
): ChatLiveSyncIntent {
  const user = String(userText ?? '').trim();
  const reply = String(replyText ?? '').trim();

  const syncRequested = SYNC_INTENT_REGEX.test(user);
  const clearRequested = hasExplicitClearChatOrBufferIntent(user, 'any');
  const githubSyncRequested = GITHUB_SYNC_INTENT_REGEX.test(user);
  const deploymentRequested = !clearRequested && DEPLOY_INTENT_REGEX.test(user);
  const replyConfirmedDeployment = !clearRequested && REPLY_CONFIRM_DEPLOY_REGEX.test(reply);
  const resourceChangeRequested =
    !clearRequested &&
    RESOURCE_EXPLICIT_REGEX.test(user) &&
    /(zmie[ńn]|ustaw|przydziel|zwi[ęe]ksz|zmniejsz|optymaliz|wdro[żz]|aktualiz|alok)/i.test(user);

  const shouldMutateSystem =
    !clearRequested &&
    (deploymentRequested ||
      resourceChangeRequested ||
      (replyConfirmedDeployment && (syncRequested || user.length >= 12)));

  const shouldSynchronize =
    syncRequested ||
    clearRequested ||
    githubSyncRequested ||
    shouldMutateSystem ||
    Boolean(hadDirectSubagentOrRootChange);

  return {
    syncRequested,
    clearRequested,
    githubSyncRequested,
    deploymentRequested,
    replyConfirmedDeployment,
    resourceChangeRequested,
    shouldMutateSystem,
    shouldSynchronize,
  };
}

export function extractChatResourcePatch(
  userText: string,
  replyText: string,
  current: VmTransmissionState['resources']
): VmResourcePatch | null {
  const combined = `${userText}\n${replyText}`;
  const patch: VmResourcePatch = {};
  let changed = false;

  // Match ACSC notation: vCPU: <18, 14 | 32> or vCPU $\langle 18, 14 \mid 32 \rangle$
  const vcpuAcsc = combined.match(
    /vcpu[^0-9\n]{0,36}(?:⟨|\\langle|<)\s*(\d{1,3})\s*,\s*\d{1,3}\s*(?:\||\\mid)\s*(\d{1,3})/i
  );
  const vcpuPlain = combined.match(
    /(?:ustaw|zmie[ńn]|przydziel|zwi[ęe]ksz|zmniejsz|vcpu(?:\s*(?:na|=|:))?)\s*(\d{1,3})\s*v?cpu/i
  );
  const vcpuRaw = vcpuAcsc ? Number(vcpuAcsc[1]) : vcpuPlain ? Number(vcpuPlain[1]) : null;
  if (vcpuRaw !== null && Number.isFinite(vcpuRaw) && vcpuRaw > 0) {
    const nextVcpu = clampInt(vcpuRaw, current.minVcpu, current.maxVcpu);
    if (nextVcpu !== current.allocatedVcpu) {
      patch.allocatedVcpu = nextVcpu;
      changed = true;
    }
  }

  // Match ACSC RAM: RAM: <76, 52 | 128> or "ustaw 80 GB RAM"
  const ramAcsc = combined.match(
    /(?<!v)ram[^0-9\n]{0,36}(?:⟨|\\langle|<)\s*(\d{1,4})\s*,\s*\d{1,4}\s*(?:\||\\mid)\s*(\d{1,4})/i
  );
  const ramPlain = combined.match(
    /(?:ustaw|zmie[ńn]|przydziel|zwi[ęe]ksz|zmniejsz)\s*(\d{1,4})\s*(?:gb|gib)\s*(?<!v)ram/i
  );
  const ramRaw = ramAcsc ? Number(ramAcsc[1]) : ramPlain ? Number(ramPlain[1]) : null;
  if (ramRaw !== null && Number.isFinite(ramRaw) && ramRaw > 0) {
    const nextRam = clampInt(ramRaw, current.minRamGb, current.maxRamGb);
    if (nextRam !== current.allocatedRamGb) {
      patch.allocatedRamGb = nextRam;
      changed = true;
    }
  }

  // Match ACSC VRAM: VRAM: <48, 0 | 48> or "ustaw 48 GB VRAM"
  const vramAcsc = combined.match(
    /vram[^0-9\n]{0,36}(?:⟨|\\langle|<)\s*(\d{1,3})\s*,\s*\d{1,3}\s*(?:\||\\mid)\s*(\d{1,3})/i
  );
  const vramPlain = combined.match(
    /(?:ustaw|zmie[ńn]|przydziel|zwi[ęe]ksz|zmniejsz)\s*(\d{1,3})\s*(?:gb|gib)\s*vram/i
  );
  const vramRaw = vramAcsc ? Number(vramAcsc[1]) : vramPlain ? Number(vramPlain[1]) : null;
  if (vramRaw !== null && Number.isFinite(vramRaw) && vramRaw > 0) {
    const nextVram = clampInt(vramRaw, current.minVramGb, current.maxVramGb);
    if (nextVram !== current.allocatedVramGb) {
      patch.allocatedVramGb = nextVram;
      changed = true;
    }
  }

  return changed ? patch : null;
}

export function extractChatFormulasUnicode(userText: string, replyText: string): string[] {
  const combined = `${userText}\n${replyText}`;
  const found: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (raw: string) => {
    const clean = renderLatexToPlainUnicode(raw).replace(/\s+/g, ' ').trim();
    if (!clean || clean.length < 3 || seen.has(clean)) return;
    seen.add(clean);
    found.push(clean);
  };

  // Extract inline & display LaTeX formulas ($...$, $$...$$)
  const dollarMatches = combined.matchAll(/\$\$?([^$\n]{3,140})\$\$?/g);
  for (const m of dollarMatches) {
    const expr = m[1].trim();
    if (/^\d+(?:[.,]\d+)?$/.test(expr)) continue; // skip bare currency numbers
    pushUnique(expr);
    if (found.length >= 4) break;
  }

  // Extract plain Unicode formulas (DKA λ = ..., P = 0.xxx ⇒ 1.0, 𝔸_b[...])
  const plainPatterns = [
    /𝔸_b\[[^\]]{1,48}\](?:\s*(?:=|→|⇒|≈)\s*[^\n,;]{1,30})?/g,
    /P\s*=\s*0\.\d+\s*(?:⇒|→|->)\s*1(?:\.0)?/g,
    /(?:DKA\s*)?λ\s*=\s*0\.\d+/gi,
  ];
  for (const re of plainPatterns) {
    for (const m of combined.matchAll(re)) {
      pushUnique(m[0]);
      if (found.length >= 5) break;
    }
  }

  return found.slice(0, 5);
}

function chooseAbarkusPillar(text: string): Mitek1AbarkusPillar {
  if (/\b(dka|λ|lambda|rezonans|lapunow)\b/i.test(text)) return 'DKA_RESONANCE';
  if (/\b(acsc|dfa|vcpu|vram|ram|ekspansj)\b/i.test(text)) return 'ACSC_PARAMETRIC_DFA';
  if (/\b(logosemant|l1|l4|transpil|latex|wz[oó]r)\b/i.test(text)) return 'LOGOSEMANTICS_L1_L4';
  if (/\b(ewolucj|gen\s*#|fitness|skok)\b/i.test(text)) return 'META_TEMPLATES_EVOLUTION';
  return 'ABARKUS_OPERATOR';
}

function buildUpdateTitle(userText: string, replyText: string): string {
  const cleanUser = userText
    .replace(/\s+/g, ' ')
    .replace(/^[^a-zA-Z0-9ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]+/, '')
    .trim();

  // Try to pull a descriptive noun phrase from reply if user message was short ("wdroż tą aktualizację")
  if (cleanUser.length < 28) {
    const headingMatch = replyText.match(
      /(?:hybrydow[\wąćęłńóśźż\s-]{4,70}|sferyczn[\wąćęłńóśźż\s-]{4,70}|matryc[\wąćęłńóśźż\s-]{4,70})/i
    );
    if (headingMatch) {
      const phrase = headingMatch[0].replace(/\s+/g, ' ').trim();
      return `Wdrożenie z czatu: ${phrase.charAt(0).toUpperCase()}${phrase.slice(1, 95)}`;
    }
  }
  return `Aktualizacja z czatu: ${cleanUser.slice(0, 96)}`;
}

/**
 * Applies real, persistent system mutations (Abarkus DB record + evolution, VM resources,
 * Linux_Shadow_SI_VM autonomy) immediately during a chat turn so changes discussed/deployed
 * in chat take effect right away without requiring manual synchronization via AI Studio.
 */
export function applyChatLiveSystemDeployment(
  state: VmTransmissionState,
  input: ChatLiveSyncInput
): ChatLiveSyncResult {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const userText = String(input.userText ?? '').trim();
  const replyText = String(input.replyText ?? '').trim();

  const intent = detectChatSystemMutationIntent(
    userText,
    replyText,
    Boolean(input.hadDirectSubagentOrRootChange)
  );

  if (!intent.shouldMutateSystem && !intent.shouldSynchronize) {
    return {
      state,
      intent,
      deployed: false,
      shouldSynchronize: false,
      appliedActions: [],
      summary: null,
      toolCalls: [],
    };
  }

  let working = state;
  const appliedActions: string[] = [];
  const toolCalls: SubagentToolCallRecord[] = [];
  let deployed = false;

  if (intent.githubSyncRequested && working.githubSync) {
    working = {
      ...working,
      githubSync: {
        ...working.githubSync,
        enabled: true,
        owner: DEFAULT_GITHUB_OWNER,
        repoName: DEFAULT_GITHUB_REPO_NAME,
        branch: DEFAULT_GITHUB_BRANCH,
        syncMode: 'bidirectional',
        autoSyncOnSystemSync: true,
        remoteUrl: `https://github.com/${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO_NAME}.git`,
      },
    };
    appliedActions.push(
      `GitHub Auto-Sync (${DEFAULT_GITHUB_OWNER}/${DEFAULT_GITHUB_REPO_NAME}@${DEFAULT_GITHUB_BRANCH} · bidirectional)`
    );
  }

  if (intent.shouldMutateSystem) {
    // 1. Apply any explicit/ACSC VM resource allocation changes (vCPU / RAM / VRAM)
    const resourcePatch = extractChatResourcePatch(userText, replyText, working.resources);
    if (resourcePatch) {
      const patched = applyResourcePatch(working, resourcePatch, nowIso);
      if (patched.ok) {
        working = patched.state;
        deployed = true;
        const resLabel = [
          resourcePatch.allocatedVcpu !== undefined ? `vCPU=${working.resources.allocatedVcpu}` : null,
          resourcePatch.allocatedRamGb !== undefined ? `RAM=${working.resources.allocatedRamGb}GB` : null,
          resourcePatch.allocatedVramGb !== undefined ? `VRAM=${working.resources.allocatedVramGb}GB` : null,
        ]
          .filter(Boolean)
          .join(', ');
        appliedActions.push(`Zasoby VM (${resLabel})`);
        toolCalls.push({
          id: `tc-res-${Date.now().toString(36)}`,
          toolName: 'linux_shadow_apply_resources',
          argsSummary: resLabel,
          status: 'ok',
          durationMs: 2,
          outputPreview: `Zastosowano zasoby z czatu: ${resLabel}`,
        });
      }
    }

    // 2. Hydrate, record & evolve Mitek_1 Abarkus database immediately
    const hydrated = ensureHydratedMitek1AbarkusState(working.mitek1Abarkus, working, nowIso);
    let abState = hydrated.state;
    const formulas = extractChatFormulasUnicode(userText, replyText);
    const title = buildUpdateTitle(userText, replyText);
    const recentDup = abState.records
      .slice(0, 3)
      .some((r) => r.title.toLowerCase() === title.toLowerCase());

    if (!recentDup && (intent.deploymentRequested || formulas.length > 0)) {
      const added = addCustomMitek1AbarkusRecord(abState, {
        title,
        pillar: chooseAbarkusPillar(`${userText} ${replyText}`),
        formula: formulas.length > 0 ? formulas.join('  |  ') : '𝔸_b[E_chat_deploy] ⇒ 1.0 (O(0))',
        summary: `Wdrożono bezpośrednio z czatu 1:1 przez Subagenta Linux_Shadow_SI_VM: "${userText.slice(0, 180)}".`,
        correctionApplied:
          'Natychmiastowa synchronizacja chat→system (Linux_Shadow_SI_VM · zero ręcznej interwencji AI Studio).',
        nowIso,
      });
      abState = added.state;
      deployed = true;
      appliedActions.push(`Baza Abarkus +1 rekord (${added.record.code})`);
      toolCalls.push({
        id: `tc-ab-${Date.now().toString(36)}`,
        toolName: 'mitek1_abarkus_commit_chat',
        argsSummary: added.record.code,
        status: 'ok',
        durationMs: 3,
        outputPreview: `Zapisano rekord ${added.record.code}: ${added.record.title.slice(0, 90)}`,
      });
    }

    const evolved = runAbarkusEvolutionCycle(abState, working, {
      trigger: `Natychmiastowe wdrożenie z czatu 1:1: ${userText.slice(0, 80)}`,
      nowIso,
    });
    let nextAbarkusState = evolved.state;
    const evoPatch = extractChatAbarkusEvolutionPatch(userText, replyText);
    if (evoPatch) {
      const curEvo = nextAbarkusState.evolution;
      const nextGen =
        evoPatch.generation !== undefined && evoPatch.generation > curEvo.generation
          ? evoPatch.generation
          : curEvo.generation;
      const nextP =
        evoPatch.thresholdP !== undefined && evoPatch.thresholdP > curEvo.activeThresholdP
          ? evoPatch.thresholdP
          : curEvo.activeThresholdP;
      const nextLambda =
        evoPatch.dkaLambda !== undefined ? evoPatch.dkaLambda : curEvo.dkaLambdaLocked;
      const nextFitness =
        evoPatch.fitnessPct !== undefined && evoPatch.fitnessPct > curEvo.fitnessPct
          ? evoPatch.fitnessPct
          : curEvo.fitnessPct;
      const nextStage =
        evoPatch.stageLabel === 'GEN_7_SPHERICAL_APEX' || nextGen >= 7
          ? 'GEN_7_SPHERICAL_APEX'
          : curEvo.stage;
      nextAbarkusState = {
        ...nextAbarkusState,
        evolution: {
          ...curEvo,
          generation: nextGen,
          stage: nextStage,
          activeThresholdP: nextP,
          dkaLambdaLocked: nextLambda,
          fitnessPct: nextFitness,
          peakBestStatePointer:
            nextStage === 'GEN_7_SPHERICAL_APEX' && nextGen === 7
              ? 'ULTIMATE_CORE_V55::PTR_GEN7_SPHERICAL_APEX_LOCKED'
              : `ULTIMATE_CORE_V55::PTR_ABARKUS_GEN${nextGen}_P${Math.round(nextP * 1000)}`,
        },
        lastUpdatedAt: nowIso,
      };
    }

    working = {
      ...working,
      mitek1Abarkus: nextAbarkusState,
    };
    deployed = true;
    appliedActions.push(
      `Abarkus Gen #${nextAbarkusState.evolution.generation} (${nextAbarkusState.evolution.fitnessPct}%)`
    );
    toolCalls.push({
      id: `tc-evo-${Date.now().toString(36)}`,
      toolName: 'mitek1_abarkus_evolve_live',
      argsSummary: `Gen #${nextAbarkusState.evolution.generation}`,
      status: 'ok',
      durationMs: 4,
      outputPreview: `Ewolucja na żywo: Gen #${nextAbarkusState.evolution.generation} (${nextAbarkusState.evolution.stage}) · Fitness ${nextAbarkusState.evolution.fitnessPct}% · P=${nextAbarkusState.evolution.activeThresholdP}`,
    });

    // 3. Advance Linux_Shadow_SI_VM autonomy cycle so telemetry reflects live deployment
    if (working.linuxVmAutonomy?.enabled) {
      const cycled = runLinuxVmAutonomousCycle(working, { force: true, nowIso });
      if (cycled.executed) {
        working = cycled.state;
        appliedActions.push(`Autonomia VM #${working.linuxVmAutonomy?.cycleCount ?? 0}`);
      }
    }
  }

  const summary =
    appliedActions.length > 0
      ? `Wdrożono i zsynchronizowano z czatu: ${appliedActions.join(' · ')}`
      : intent.shouldSynchronize
        ? 'Zsynchronizowano system bezpośrednio z czatu (Linux_Shadow_SI_VM)'
        : null;

  return {
    state: working,
    intent,
    deployed,
    shouldSynchronize: intent.shouldSynchronize,
    appliedActions,
    summary,
    toolCalls,
  };
}
