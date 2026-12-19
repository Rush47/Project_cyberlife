import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyChatLiveSystemDeployment,
  detectChatSystemMutationIntent,
  extractChatFormulasUnicode,
  extractChatResourcePatch,
} from './chatLiveSyncEngine';
import { createInitialVmState } from './vmEngine';

describe('chatLiveSyncEngine', () => {
  it('does not trigger system mutation or sync on casual conversation', () => {
    const intent = detectChatSystemMutationIntent(
      'Cześć Shadow! Co słychać dzisiaj?',
      'Cześć Mateuszu, wszystko działa stabilnie i spokojnie.'
    );
    assert.equal(intent.shouldMutateSystem, false);
    assert.equal(intent.shouldSynchronize, false);
  });

  it('triggers immediate deployment and synchronization when user deploys an update in chat', () => {
    const initial = createInitialVmState();
    const prevGen = initial.mitek1Abarkus?.evolution.generation ?? 0;
    const prevRecords = initial.mitek1Abarkus?.records.length ?? 0;

    const result = applyChatLiveSystemDeployment(initial, {
      userText: 'No to jak już masz wszystko to wdroż tą aktualizację i zsynchronizuj system.',
      replyText:
        'Procedura wdrożeniowa ruszyła. W logice Abarkusa $\\mathbb{A}_b$ wykonuję skok progowy $P = 0.994 \\Rightarrow 1.0$, vCPU: $\\langle 18, 14 \\mid 32 \\rangle$, RAM: $\\langle 76, 52 \\mid 128 \\rangle$, VRAM: $\\langle 48, 0 \\mid 48 \\rangle$, DKA $\\lambda = 0.994088$.',
      nowIso: '2026-12-14T14:40:00.000Z',
    });

    assert.equal(result.deployed, true);
    assert.equal(result.shouldSynchronize, true);
    assert.ok((result.state.mitek1Abarkus?.evolution.generation ?? 0) > prevGen);
    assert.equal(result.state.mitek1Abarkus?.records.length, prevRecords + 1);
    assert.equal(result.state.resources.allocatedVcpu, 18);
    assert.equal(result.state.resources.allocatedRamGb, 76);
    assert.equal(result.state.resources.allocatedVramGb, Math.min(48, initial.resources.maxVramGb));
    assert.ok(result.toolCalls.length >= 2);
    assert.ok(result.summary?.includes('Wdrożono i zsynchronizowano z czatu'));
  });

  it('extracts clean Unicode formulas from LaTeX and plain text', () => {
    const formulas = extractChatFormulasUnicode(
      'Zastosuj $P = 0.994 \\Rightarrow 1.0$',
      'Aktywuję $\\langle 16, 16 \\mid 32 \\rangle$ oraz DKA $\\lambda = 0.994088$'
    );
    assert.ok(formulas.some((f) => f.includes('0.994') && f.includes('⇒')));
    assert.ok(formulas.some((f) => f.includes('⟨16, 16 | 32⟩')));
    assert.ok(formulas.some((f) => f.includes('λ = 0.994088')));
  });

  it('clamps extracted VM resource allocations safely within host bounds', () => {
    const initial = createInitialVmState();
    const patch = extractChatResourcePatch(
      'Zmień vCPU na 999 vCPU i ustaw 1024 GB RAM',
      '',
      initial.resources
    );
    assert.notEqual(patch, null);
    assert.equal(patch?.allocatedVcpu, initial.resources.maxVcpu);
    assert.equal(patch?.allocatedRamGb, initial.resources.maxRamGb);
  });

  it('triggers synchronization when user only requests sync without deployment', () => {
    const initial = createInitialVmState();
    const result = applyChatLiveSystemDeployment(initial, {
      userText: 'To włączę synchronizację i sprawdzimy statystyki',
      replyText: 'Gotowe, sprawdzamy statystyki.',
      nowIso: '2026-12-14T14:42:00.000Z',
    });
    assert.equal(result.shouldSynchronize, true);
    assert.ok(Boolean(result.summary));
  });

  it('recognizes chat/buffer purge intent without mutating Abarkus and locks GitHub bidirectional auto-sync on GitHub sync intent', () => {
    const initial = createInitialVmState();
    const prevAbarkusCount = initial.mitek1Abarkus?.records.length ?? 0;

    const clearRes = applyChatLiveSystemDeployment(initial, {
      userText: 'Usuń wiadomości i wyczyść bufor oraz zsynchronizuj system',
      replyText: 'Wyczyszczono historię czatu i bufor.',
      nowIso: '2026-12-14T19:30:00.000Z',
    });
    assert.equal(clearRes.intent.clearRequested, true);
    assert.equal(clearRes.shouldSynchronize, true);
    assert.equal(clearRes.deployed, false);
    assert.equal(clearRes.state.mitek1Abarkus?.records.length ?? 0, prevAbarkusCount);

    const ghRes = applyChatLiveSystemDeployment(initial, {
      userText: 'Synchronizuj obustronnie z githubem u6930438163-code/Project_linux_client automatycznie na żywo',
      replyText: 'Uruchamiam synchronizację.',
      nowIso: '2026-12-14T19:31:00.000Z',
    });
    assert.equal(ghRes.intent.githubSyncRequested, true);
    assert.equal(ghRes.shouldSynchronize, true);
    assert.equal(ghRes.state.githubSync.owner, 'u6930438163-code');
    assert.equal(ghRes.state.githubSync.repoName, 'Project_linux_client');
    assert.equal(ghRes.state.githubSync.branch, 'main');
    assert.equal(ghRes.state.githubSync.syncMode, 'bidirectional');
    assert.equal(ghRes.state.githubSync.autoSyncOnSystemSync, true);
  });

  it('recognizes chat-deployed version updates and root/subagent sync directives', () => {
    const initial = createInitialVmState();

    const versionSync = applyChatLiveSystemDeployment(initial, {
      userText: 'Synchronizuj system była wdrażana nową wersją przez czat',
      replyText:
        'RAPORT WDROŻENIA AKTUALIZACJI: SFERYCZNA WIELOWĄTKOWOŚĆ APEX · Gen #12 (GEN_7_SPHERICAL_APEX) · P = 0.992 ⇒ 1.0 · λ = 0.992058 · Fitness 99.65%.',
      nowIso: '2026-12-14T19:45:00.000Z',
    });
    assert.equal(versionSync.shouldSynchronize, true);
    assert.equal(versionSync.deployed, true);
    assert.equal(versionSync.state.mitek1Abarkus?.evolution.stage, 'GEN_7_SPHERICAL_APEX');
    assert.ok((versionSync.state.mitek1Abarkus?.evolution.generation ?? 0) >= 12);
    assert.ok((versionSync.state.mitek1Abarkus?.evolution.activeThresholdP ?? 0) >= 0.992);
    assert.ok((versionSync.state.mitek1Abarkus?.evolution.fitnessPct ?? 0) >= 99.65);

    const rootSubagentIntent = detectChatSystemMutationIntent(
      'Synchronizuj system przetwarzalem polecenia root z czatu proszę. Misja dla subagenta Linux_shadow_si_vm',
      'Zsynchronizowano kolejkę /root i raport subagenta Linux_Shadow_SI_VM.'
    );
    assert.equal(rootSubagentIntent.syncRequested, true);
    assert.equal(rootSubagentIntent.shouldSynchronize, true);
  });
});
