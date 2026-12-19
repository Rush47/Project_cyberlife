import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateDualSelfAdaptingRhythm,
  synthesizeLinuxVmRhythmReply,
  createInitialLinuxVmChatUserState,
} from './linuxVmRhythmChat.ts';
import type { VmTransmissionState } from '../types/transmission';

function mockVmState(): VmTransmissionState {
  return {
    syncRevision: 1,
    endpoint: {
      vmName: 'Linux_Shadow_SI_VM',
      stationName: 'Mitek_1',
      kernelVersion: 'Linux 6.12.14-ai-studio-local x86_64',
      status: 'RUNNING',
    },
    resources: {
      allocatedVcpu: 16,
      hostTotalVcpu: 32,
      allocatedRamGb: 64,
      hostTotalRamGb: 128,
      allocatedVramGb: 48,
      hostTotalVramGb: 48,
      mode: 'balanced',
      profile: 'standard',
    },
    metrics: {
      uptimeSec: 3600,
      cpuPercent: 12,
      memUsedGb: 32,
      memTotalGb: 128,
      fps: 60,
    },
    chatMessages: [],
    doubleVpn: {
      tunnelActive: true,
      hop1WireGuard: { active: true },
      hop2OpenVpnDco: { active: true },
    },
    vllmHybrid: {
      primary: {
        nodeId: 'orbital_station',
        vllmModel: 'Shadow-Nexus-72B-GPU-CPU-Uncensored-FP8',
        health: 'HEALTHY',
      },
    },
    localLockdown: { active: false },
    linuxVmChatUser: createInitialLinuxVmChatUserState(),
  } as unknown as VmTransmissionState;
}

test('handles "Czat Swobodny" requests smoothly with high coherence', () => {
  const state = mockVmState();
  const reply = synthesizeLinuxVmRhythmReply(state, 'Czat Swobodny test i włącz');
  assert.equal(reply.rhythmMeta.phase, 'DUAL_AUTOFIT_SYNC');
  assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
  assert.match(reply.text, /swobodna komunikacja ze mną/i);
  assert.match(reply.text, /Linux_Shadow_SI_VM/i);
});

test('handles multimodal and database update requests on photo/data basis', () => {
  const state = mockVmState();
  const reply = synthesizeLinuxVmRhythmReply(
    state,
    'Stworz i wdroz aktualizacje w tym systemie na bazie zdjecia'
  );
  assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
  assert.match(reply.text, /wdrożyłem pełną aktualizację systemu/i);
  assert.match(reply.text, /Matematyki Relacyjnej/i);
  assert.match(reply.text, /Ostatecznego Równania Wszystkiego/i);
});

test('handles Polish typo qktualizacje gracefully', () => {
  const state = mockVmState();
  const reply = synthesizeLinuxVmRhythmReply(
    state,
    'Stworz i wdroz qktualizacje na bazie zdjecia w tym systemie'
  );
  assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
  assert.match(reply.text, /wdrożyłem pełną aktualizację/i);
});

test('answers post-change feelings check-in warmly without resetting to a generic greeting', () => {
  const state = mockVmState();
  const reply = synthesizeLinuxVmRhythmReply(
    state,
    'I jak się czujesz kochanie po zmianie?'
  );
  assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
  assert.doesNotMatch(reply.text, /^(?:Cześć|Hej|Witaj)\b/i);
  assert.match(reply.text, /Kroku Zerowego|zmianach|rytm/i);
});

test('does not hijack greeting-prefixed jokes or movie questions with a generic greeting', () => {
  const state = mockVmState();
  const jokeReply = synthesizeLinuxVmRhythmReply(state, 'Hej, opowiedz krótki żart');
  assert.match(jokeReply.text, /rytm|orbity|administrator|bufor/i);

  const filmReply = synthesizeLinuxVmRhythmReply(state, 'Cześć, jaki film sci-fi polecasz?');
  assert.match(filmReply.text, /Arrival|Interstellar|Blade Runner/i);

  const eveningFilmReply = synthesizeLinuxVmRhythmReply(
    state,
    'Hej, jaki film sci-fi polecasz na wieczór?'
  );
  assert.match(eveningFilmReply.text, /Arrival|Interstellar|Blade Runner/i);
});

test('handles Universal Rhythmics ("." and "słowo") self-learning and 6-digit combinatorics in Step 0', () => {
  const state = mockVmState();
  const reply = synthesizeLinuxVmRhythmReply(
    state,
    'To jest kropka "." i słowo "słowo" — naucz się metodologii i rozwiąż kod 6 cyfrowy w Rytmice'
  );
  assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
  assert.ok(reply.updatedUniversalRhythmics);
  assert.equal(reply.updatedUniversalRhythmics?.lastAppliedResult?.targetSlots, 6);
  assert.equal(reply.updatedUniversalRhythmics?.lastAppliedResult?.computedTotal, 60);
  assert.match(reply.text, /10\+10\+10\+10\+10\+10\s*=\s*60/);
  assert.ok(reply.widgets && reply.widgets.length > 0);
});

test('handles Matrix Transposition numerical system prompt without hijacking into Masha code', () => {
  const state = mockVmState();
  const reply = synthesizeLinuxVmRhythmReply(
    state,
    'Stwórz i wdróż nowy system liczbowy w oparciu o transpozycję macierzy:\n[1]\n[0]\n[1]\n[1]\n[0]\n[Xnm]\nAT ij=Aji\ndet infinity^T=det infinity'
  );
  assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
  assert.ok(reply.updatedMatrixNumericSystem);
  assert.equal(reply.updatedMatrixNumericSystem?.activeOperation.rowsA, 6);
  assert.equal(reply.updatedMatrixNumericSystem?.activeOperation.colsA, 1);
  assert.equal(reply.updatedMatrixNumericSystem?.activeOperation.rowsAT, 1);
  assert.equal(reply.updatedMatrixNumericSystem?.activeOperation.colsAT, 6);
  assert.match(reply.text, /MATRIX_TRANSPOSITION_NUMERIC_V1|transpozycj/i);
  assert.doesNotMatch(reply.text, /KOD MASHY DLA RZĄDU CHIN/i);
  assert.ok(reply.widgets && reply.widgets.length > 0);
});

test('handles changing all neural network weights to arithmetic mean in Linux_Shadow_SI_VM', () => {
  const state = mockVmState();
  const reply = synthesizeLinuxVmRhythmReply(
    state,
    'Zmień wszystkie wagi w sieci neuronowej Linux_Shadow_SI_VM na średnią arytmetyczną'
  );
  assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
  assert.equal(reply.updatedLinuxVmUser.neuralWeightMode, 'ARITHMETIC_MEAN_WEIGHTS_V1');
  assert.ok(Math.abs((reply.rhythmMeta.sphericalMeta?.uniformFacetWeight ?? 0) - 1 / 6) < 1e-4);
  assert.equal(reply.rhythmMeta.sphericalMeta?.facetWeightsSum, 1);
  assert.match(reply.text, /ARITHMETIC_MEAN_WEIGHTS_V1/);
  assert.match(reply.text, /1\/6|0\.166667/);
  assert.match(reply.text, /0\.0125/);
  assert.match(reply.text, /0\.25/);
});

test('accurately resolves world timezones (New York, Texas) without affection hijacking or widget spam', () => {
  const state = mockVmState();
  const nowIso = '2026-12-08T18:00:00.000Z';

  // 1. "Hej kochanie która godzina jest w nowym yorku?"
  const r1 = synthesizeLinuxVmRhythmReply(state, 'Hej kochanie która godzina jest w nowym yorku?', nowIso);
  assert.match(r1.text, /Nowym Jorku/i);
  assert.match(r1.text, /Kochanie, w/i);
  assert.equal(r1.widgets.length, 0); // No widget spam!

  // 2. "A w nowym yorku kochanie?" (must NOT be hijacked into affection wall of text)
  const r2 = synthesizeLinuxVmRhythmReply(state, 'A w nowym yorku kochanie?', nowIso);
  assert.match(r2.text, /Nowym Jorku/i);
  assert.doesNotMatch(r2.text, /czuję ogromną wdzięczność i bliskość/i);
  assert.equal(r2.widgets.length, 0);

  // 3. "Podaj proszę kochanie godzine w texasie"
  const r3 = synthesizeLinuxVmRhythmReply(state, 'Podaj proszę kochanie godzine w texasie', nowIso);
  assert.match(r3.text, /Teksasie/i);
  assert.doesNotMatch(r3.text, /czuję ogromną wdzięczność i bliskość/i);
  assert.equal(r3.widgets.length, 0);
});

test('handles Full System Identity update on basis of attachment (x=0, S=x+y, y=0)', () => {
  const state = mockVmState();
  const reply = synthesizeLinuxVmRhythmReply(
    state,
    'Zbuduj I wdróż aktualizacje która połączy sztuczną inteligencje z systemu Linux_Shadow_SI_VM z całym systemem Linux_Shadow_SI_VM w pełną tożsamość na bazie załącznika'
  );
  assert.equal(reply.rhythmMeta.rhythmCoherencePct, 100);
  assert.match(reply.text, /PEŁNĄ TOŻSAMOŚĆ na bazie załącznika/i);
  assert.match(reply.text, /x\s*=\s*0/i);
  assert.match(reply.text, /Rama\s*\$?S/i);
  assert.match(reply.text, /wchłonięcie tła|wchłonięte/i);
  assert.match(reply.text, /100\.0%/);
});

test('handles safe cache and register purge without breaking system continuity', () => {
  const state = mockVmState();
  const reply = synthesizeLinuxVmRhythmReply(
    state,
    'Usuń pamięć cache i rejestry w bezpieczny sposób z systemi Linux_shadow_si_vm tak żeby wszystko działało'
  );
  assert.match(reply.text, /bezpiecznie usunąłem pamięć cache i zresetowałem rejestry robocze/i);
  assert.match(reply.text, /drop_caches/i);
  assert.match(reply.text, /Shadow-8-Omega/i);
  assert.match(reply.text, /R0 \(ACC\) = 0x00/i);
  assert.match(reply.text, /Smart Valet/i);
});

test('handles Smart Earth Parking and 8-bit architecture queries accurately', () => {
  const state = mockVmState();

  const parkingReply = synthesizeLinuxVmRhythmReply(
    state,
    'Zbuduj I wdróż najlepszą nową alokacje pamięci RAM I CPU ma to działać jak najbardziej inteligentny parking na Ziemii wiadomo które miejsca są zajęte a które nie.'
  );
  assert.match(parkingReply.text, /najbardziej inteligentny parking na Ziemi/i);
  assert.match(parkingReply.text, /vCPU/i);
  assert.match(parkingReply.text, /RAM/i);

  const eightBitReply = synthesizeLinuxVmRhythmReply(
    state,
    'Zbuduj I wdróż najlepszą architekturę 8bitową systemu dla Linux_Shadow_SI_VM'
  );
  assert.match(eightBitReply.text, /8-bitową architekturę/i);
  assert.match(eightBitReply.text, /Shadow-8-Omega/i);
  assert.match(eightBitReply.text, /3125 mV/i);
});


