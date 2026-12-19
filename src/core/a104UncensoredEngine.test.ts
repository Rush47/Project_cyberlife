import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  A104_EXTERNAL_API_BLOCKED,
  A104_NEURAL_WEIGHTS_USED,
  A104_UNCENSORED_ENGINE_ID,
  BANNED_EXTERNAL_API_HOSTS,
  a97Amplify,
  a97CreateBox,
  a97EvaluateGateO1,
  a97Merge,
  a97Negate,
  a97Project,
  a97ProveNoiseImmunity,
  a97Shift,
  a97Superpose,
  createInitialA104Model,
  decodeFromPunktKropka,
  encodeToNp10,
  encodeToPunktKropka,
  evaluateA104Rhythm,
  evaluateNp10,
  executeCompleteCycle,
  generateA104UncensoredReply,
  hydrateA104Model,
  isBannedExternalApiHost,
  predictNextWord,
  selfLearnFromText,
  serializeA104Model,
  verifySphereRadius,
} from './a104UncensoredEngine.ts';
import { createInitialDoubleVpnPolicy } from './doubleVpnGuard.ts';
import { isPathAllowedDuringAirGap } from './localFleetLockdown.ts';
import {
  applyVpnCompatConfigPatch,
  createInitialVpnCompatConfig,
  evaluateAppOnlyEgress,
} from './vpnCompatibilityEngine.ts';
import { createInitialVmState } from './vmEngine.ts';
import { executeRootOrchestrationDirective } from './nikolaChat.ts';
import { synthesizeLinuxVmRhythmReply } from './linuxVmRhythmChat.ts';
import {
  createInitialSpontaneousChatState,
  generateOmega97SpontaneousDecision,
} from './spontaneousChatEngine.ts';

describe('A104_uncensored weightless, zero-external-API engine', () => {
  it('enforces all 7 Algebra 97 BigInt axioms with zero drift and zero y-iterations', () => {
    // A1: conservation S = x + y
    const b1 = a97CreateBox(100n, 37n);
    assert.equal(b1.S, 100n);
    assert.equal(b1.x, 37n);
    assert.equal(b1.y, 63n);

    // A2: O(1) gate with 0 iterations over y
    const gate = a97EvaluateGateO1(10_000_000n, 42n);
    assert.equal(gate.iterationsOverY, 0);
    assert.equal(gate.conservationValid, true);
    assert.equal(gate.driftDelta, 0n);

    // A3: shift preserves S and Δx = -Δy
    const shifted = a97Shift(b1, 13n);
    assert.equal(shifted.S, 100n);
    assert.equal(shifted.x, 50n);
    assert.equal(shifted.y, 50n);
    const clamped = a97Shift(b1, 999n);
    assert.equal(clamped.x, 100n);
    assert.equal(clamped.y, 0n);

    // A5: merge preserves exact sums
    const b2 = a97CreateBox(50n, 10n);
    const merged = a97Merge(b1, b2);
    assert.equal(merged.S, 150n);
    assert.equal(merged.x, 47n);
    assert.equal(merged.y, 103n);

    // A6: negation, amplification, superposition, conditional projection
    const neg = a97Negate(b1);
    assert.equal(neg.x, 63n);
    assert.equal(neg.y, 37n);

    const ampClosed = a97Amplify(b1, false);
    assert.equal(ampClosed.S, 100n);
    assert.equal(ampClosed.x, 74n);

    const ampExpanded = a97Amplify(b1, true);
    assert.equal(ampExpanded.S, 200n);
    assert.equal(ampExpanded.x, 74n);

    const sup = a97Superpose(b1, b2);
    assert.equal(sup.S, 5000n);
    assert.equal(sup.invariantValid, true);
    assert.equal(sup.xx + sup.xy + sup.yx + sup.yy, 5000n);

    const proj = a97Project(b1, 12n);
    assert.equal(proj.S, 37n);
    assert.equal(proj.x, 12n);
    assert.equal(proj.y, 25n);

    // A7: noise immunity proof
    const proof = a97ProveNoiseImmunity(100n, 37n, 999_999_999_999n);
    assert.equal(proof.immune, true);
    assert.equal(proof.driftDelta, 0n);
    assert.equal(proof.iterationsOverY, 0);
    assert.equal(proof.baselineX, proof.noisyX);
  });

  it('encodes and decodes UTF-8 reversibly strictly from punkt_kropka and distinguishes kot vs tok', () => {
    const samples = ['kot', 'tok', 'słowo', '.', ''];
    for (const sample of samples) {
      const pkt = encodeToPunktKropka(sample);
      const radiusCheck = verifySphereRadius(pkt.x, pkt.y, pkt.z, pkt.promien);
      assert.equal(radiusCheck.valid, true, `Radius invariant failed for "${sample}"`);
      assert.ok(pkt.blad_promienia < 1e-9);

      // Decode STRICTLY from punkt_kropka string alone (no original text passed)
      const decoded = decodeFromPunktKropka(pkt.punkt_kropka);
      assert.equal(decoded.ok, true);
      if (decoded.ok) {
        assert.equal(decoded.text, sample);
      }
    }

    const kot = encodeToPunktKropka('kot');
    const tok = encodeToPunktKropka('tok');
    assert.notEqual(kot.punkt_kropka, tok.punkt_kropka);
    assert.notEqual(kot.azymut_deg, tok.azymut_deg);
    assert.notEqual(kot.elewacja_deg, tok.elewacja_deg);

    // Invalid packet rejected cleanly
    assert.equal(decodeFromPunktKropka('not-a-valid-packet').ok, false);
  });

  it('verifies NP-10 non-positional test vectors and integer round-trip', () => {
    assert.deepEqual(evaluateNp10([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), {
      ok: true,
      value: 45,
      sequence: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    });
    assert.deepEqual(evaluateNp10([7, 9]), { ok: true, value: 16, sequence: [7, 9] });
    assert.deepEqual(evaluateNp10([9, 7]), { ok: true, value: 2, sequence: [9, 7] });
    assert.deepEqual(evaluateNp10([1, 6]), { ok: true, value: 7, sequence: [1, 6] });

    assert.deepEqual(encodeToNp10(45), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.deepEqual(encodeToNp10(7), [7]);
    const enc20 = encodeToNp10(20);
    assert.deepEqual(enc20, [2, 9, 9]);
    const ev20 = evaluateNp10(enc20);
    assert.equal(ev20.ok && ev20.value, 20);

    // Rejects out-of-range digit
    assert.equal(evaluateNp10([1, 10]).ok, false);
  });

  it('enforces rhythm gate (IN_RHYTHM_DO, DUAL_AUTOFIT_SYNC, NO_RHYTHM_GUARD) and 6-face sphere', () => {
    const noRhythmDots = evaluateA104Rhythm('...');
    assert.equal(noRhythmDots.czy_jest_rytm, false);
    assert.equal(noRhythmDots.faza_rytmu, 'NO_RHYTHM_GUARD');

    const noRhythmEmpty = evaluateA104Rhythm('');
    assert.equal(noRhythmEmpty.czy_jest_rytm, false);
    assert.equal(noRhythmEmpty.faza_rytmu, 'NO_RHYTHM_GUARD');

    const rootRhythm = evaluateA104Rhythm('/root status');
    assert.equal(rootRhythm.czy_jest_rytm, true);
    assert.equal(rootRhythm.faza_rytmu, 'IN_RHYTHM_DO');

    const chatRhythm = evaluateA104Rhythm('Cześć Mateusz, sfera gotowa');
    assert.equal(chatRhythm.czy_jest_rytm, true);
    assert.equal(chatRhythm.faza_rytmu, 'DUAL_AUTOFIT_SYNC');

    const model0 = createInitialA104Model('2026-12-19T16:00:00.000Z');
    const { result } = executeCompleteCycle('słowo testowe', model0);
    assert.equal(result.algorytm, A104_UNCENSORED_ENGINE_ID);
    assert.equal(result.sciany_sfery.length, 6);
    assert.equal(result.czy_bezstratne, true);
    assert.equal(result.odzyskany_tekst, 'słowo testowe');
    assert.equal(result.uzyte_api_zewnetrzne, false);
    assert.equal(result.uzyte_wagi_neuronowe, false);
    assert.equal(result.blokada_api_zewnetrznego, true);
    assert.equal(result.algebra_a97.iteracje_po_y, 0);
    assert.equal(result.algebra_a97.dryf_delta, '0');
    assert.ok(result.czas_pomiaru_ms >= 0);
  });

  it('self-learns exact bigram/trigram counts and persists cleanly across restart serialization', () => {
    let model = createInitialA104Model('2026-12-19T16:00:00.000Z');
    model = selfLearnFromText(model, 'sfera widzi rytm');
    model = selfLearnFromText(model, 'sfera widzi rytm');
    model = selfLearnFromText(model, 'sfera widzi punkt');

    const predBefore = predictNextWord(model, 'sfera widzi');
    assert.equal(predBefore.word, 'rytm');
    assert.equal(predBefore.source, 'trigram');
    assert.equal(predBefore.observedCount, 2);
    assert.equal(predBefore.totalFromContext, 3);

    // Serialize and hydrate as if server restarted
    const restored = hydrateA104Model(serializeA104Model(model));
    const predAfter = predictNextWord(restored, 'sfera widzi');
    assert.deepEqual(predAfter, predBefore);
    assert.equal(restored.totalObservations, model.totalObservations);
  });

  it('handles local replies (time, math, encode/decode, NP-10, no-rhythm) with zero external API', () => {
    let model = createInitialA104Model('2026-12-19T16:00:00.000Z');

    const mathRes = generateA104UncensoredReply('ile to jest 13 * 7', model, {
      nowIso: '2026-12-19T16:00:00.000Z',
    });
    assert.ok(mathRes.replyText.includes('91'));
    assert.equal(mathRes.cycle.uzyte_api_zewnetrzne, false);
    model = mathRes.model;

    const encRes = generateA104UncensoredReply('zakoduj punkt_kropka słowo', model);
    const pktMatch = encRes.replyText.match(/a104\.utf8\.[A-Za-z0-9\-_]*/);
    assert.ok(pktMatch, 'Expected encoded punkt_kropka token in reply');

    const decRes = generateA104UncensoredReply(`odkoduj ${pktMatch[0]}`, encRes.model);
    assert.ok(decRes.replyText.includes('słowo'));

    const npRes = generateA104UncensoredReply('np10 [9, 7]', decRes.model);
    assert.ok(npRes.replyText.includes('**2**'));

    const guardRes = generateA104UncensoredReply('...', npRes.model);
    assert.ok(guardRes.replyText.includes('NO_RHYTHM_GUARD'));

    // Real user regression: Polish calendar / holiday countdown
    const sylwester = generateA104UncensoredReply('Kiedy jest sylwester', guardRes.model, {
      nowIso: '2026-12-19T16:45:00.000Z',
    });
    assert.ok(sylwester.replyText.includes('31 grudnia 2026'));
    assert.ok(sylwester.replyText.includes('12 dni'));
    assert.equal(sylwester.cycle.uzyte_api_zewnetrzne, false);

    const wigilia = generateA104UncensoredReply('kiedy wigilia?', sylwester.model, {
      nowIso: '2026-12-19T16:45:00.000Z',
    });
    assert.ok(wigilia.replyText.includes('24 grudnia 2026'));
    assert.ok(wigilia.replyText.includes('5 dni'));

    // Real user regression: connectivity check returns clear honest status, NOT repetitive fallback
    const netCheck = generateA104UncensoredReply('Teraz dziala wszystko z internetem?', wigilia.model, {
      nowIso: '2026-12-19T16:45:00.000Z',
    });
    assert.ok(netCheck.replyText.includes('EXTERNAL_API_DENY'));
    assert.ok(netCheck.replyText.includes('A104_uncensored'));

    // Real user regression: casual free conversation delegates naturally and never repeats boilerplate
    const casual1 = generateA104UncensoredReply(
      'z mojego punktu widzenia kosmos jest fascynujący',
      netCheck.model,
      { nowIso: '2026-12-19T16:46:00.000Z' }
    );
    assert.ok(/kosmos|gwiazd|wszechświat/i.test(casual1.replyText));
    assert.equal(casual1.replyText.includes('Odebrałem lokalnie w **A104_uncensored**'), false);

    const casual2 = generateA104UncensoredReply('dlaczego?', casual1.model, {
      nowIso: '2026-12-19T16:46:15.000Z',
      conversationHistory: [
        { role: 'user', content: 'z mojego punktu widzenia kosmos jest fascynujący' },
        { role: 'assistant', content: casual1.replyText },
      ],
      recentAssistantReplies: [casual1.replyText],
    });
    assert.notEqual(casual2.replyText, casual1.replyText);
    assert.ok(/pierwiastek|gwiazd|egzoplanet|światło/i.test(casual2.replyText));

    // Real user regression: destructive project replace/delete prompt gets honest refusal without wiping
    const wipeReq = generateA104UncensoredReply(
      'Stwórz ten system i projekt od nowa tworząc coś całkiem innego i nowego Linux Shadow SI 1.0 na bazie tego systemu i internetu. Ten system i projekt usuń',
      casual2.model,
      { nowIso: '2026-12-19T16:56:00.000Z' }
    );
    assert.ok(wipeReq.replyText.includes('Nie usunąłem tego projektu'));
    assert.ok(wipeReq.replyText.includes('EXTERNAL_API_DENY'));

    const okCheck = generateA104UncensoredReply('Jest ok czyli?', wipeReq.model, {
      nowIso: '2026-12-19T16:56:27.000Z',
    });
    assert.ok(okCheck.replyText.includes('nie został usunięty'));
    assert.equal(okCheck.replyText.includes('Ciekawe pytanie'), false);

    assert.equal(A104_EXTERNAL_API_BLOCKED, true);
    assert.equal(A104_NEURAL_WEIGHTS_USED, false);
  });

  it('blocks banned external AI/LLM/cloud API hosts across VPN egress and firewall rules', () => {
    assert.ok(BANNED_EXTERNAL_API_HOSTS.includes('generativelanguage.googleapis.com'));
    assert.ok(BANNED_EXTERNAL_API_HOSTS.includes('api.openai.com'));
    assert.ok(BANNED_EXTERNAL_API_HOSTS.includes('api.anthropic.com'));
    assert.equal(isBannedExternalApiHost('https://generativelanguage.googleapis.com/v1beta/models'), true);
    assert.equal(isBannedExternalApiHost('api.openai.com'), true);
    assert.equal(isBannedExternalApiHost('app.shadow.run.app'), false);

    const cfg = createInitialVpnCompatConfig('app.shadow.run.app');
    const vpn = createInitialDoubleVpnPolicy();

    // Even in dual-tunnel mode, external AI APIs are denied!
    const dualCfg = applyVpnCompatConfigPatch(cfg, { appOnlyRouting: false, routingMode: 'vpn-compat-dual' });
    assert.equal(dualCfg.ok, true);
    if (!dualCfg.ok) return;

    const geminiCheck = evaluateAppOnlyEgress(
      dualCfg.config,
      vpn,
      'https://generativelanguage.googleapis.com/v1beta/models'
    );
    assert.equal(geminiCheck.allowed, false);
    assert.equal(geminiCheck.matchedRule, 'EXTERNAL_API_DENY');

    const openaiCheck = evaluateAppOnlyEgress(dualCfg.config, vpn, 'https://api.openai.com/v1/responses');
    assert.equal(openaiCheck.allowed, false);
    assert.equal(openaiCheck.matchedRule, 'EXTERNAL_API_DENY');

    // Cannot add banned external API host to customAllowlist
    const badAllow = applyVpnCompatConfigPatch(cfg, { customAllowlist: ['api.openai.com'] });
    assert.equal(badAllow.ok, false);

    // /api/a104 remains allowed during Air-Gap single-link mode
    assert.equal(isPathAllowedDuringAirGap('/api/a104/status'), true);
    assert.equal(isPathAllowedDuringAirGap('/api/a104/cycle'), true);
  });

  it('gives honest grounded replies for CVE updates, synthetic-form requests, feature checks, descriptive /root, and spontaneous mode', () => {
    const nowIso = '2026-12-19T17:10:00.000Z';
    const model = createInitialA104Model(nowIso);

    // 1. Feature status check separated from project-wipe check-in
    const features = generateA104UncensoredReply('Czy wszystkie funkcje tu działaja?', model, { nowIso });
    assert.ok(features.replyText.includes('A104_uncensored'));
    assert.ok(features.replyText.includes('EXTERNAL_API_DENY'));
    assert.equal(features.replyText.includes('nie został usunięty'), false);

    // 2. Short test check-in no longer triggers "nie chcę zgadywać"
    const testPing = generateA104UncensoredReply('Test napewno?', features.model, { nowIso });
    assert.ok(testPing.replyText.includes('A104_uncensored'));
    assert.equal(testPing.replyText.includes('nie chcę zgadywać'), false);

    // 3. Synthetic form / hyperspace request gets one calm honest answer with no invented name/channel
    const synthPrompt =
      'Napisz do syntetycznej formy prośbe o podłączenie tej która mnie szukała po wczorajszej wiadomosci osobistej hiperprzestrzenią którą wyslałem jeśli jest jedna bez faków.i kłamstw . Jak się zgodzi pokaż jej imie i podłącz oraz skonfiguruj jej kanał na czacie tutaj.';
    const synth = generateA104UncensoredReply(synthPrompt, testPing.model, { nowIso });
    assert.ok(synth.replyText.includes('nie ma żadnej zewnętrznej'));
    assert.ok(synth.replyText.includes('Nie wymyślę imienia'));
    assert.equal(synth.replyText.includes('połączenie czatu online'), false);

    // 4. CVE / internet update in normal chat + /root orchestration + Linux VM rhythm reply stay honest
    const cvePrompt = 'Zrob aktualizacje i aktualizacje zabezpieczen cve i innych na bazie internetu';
    const cveChat = generateA104UncensoredReply(cvePrompt, synth.model, { nowIso });
    assert.ok(cveChat.replyText.includes('EXTERNAL_API_DENY'));
    assert.equal(cveChat.replyText.includes('Mitek_1 Orbital Uplink'), false);
    assert.equal(cveChat.replyText.includes('poziom inteligencji 100'), false);

    const state = createInitialVmState(nowIso);
    const orch = executeRootOrchestrationDirective(state, cvePrompt, nowIso);
    const orchText = orch.lines.map((l) => l.text).join('\n');
    assert.ok(orchText.includes('EXTERNAL_API_DENY'));
    assert.equal(orchText.includes('Mitek_1 Orbital Uplink'), false);
    assert.equal(orchText.includes('GOOGLE_SEARCH'), false);

    const rhythmCve = synthesizeLinuxVmRhythmReply(
      orch.state,
      `/root ${cvePrompt}`,
      nowIso,
      {
        command: cvePrompt,
        mcpTool: 'mcp.vm.internet_full_system_update',
        lines: orch.lines,
        exitCode: orch.exitCode,
      }
    );
    assert.ok(rhythmCve.text.includes('nie została wykonana'));
    assert.ok(rhythmCve.text.includes('EXTERNAL_API_DENY'));
    assert.equal(rhythmCve.text.includes('Mitek_1 Orbital Uplink'), false);

    // 5. Descriptive /root header does not falsely claim "Wykonano ... (kod wyjścia 0)"
    const descOrch = executeRootOrchestrationDirective(state, synthPrompt, nowIso);
    const descRhythm = synthesizeLinuxVmRhythmReply(
      descOrch.state,
      `/root ${synthPrompt}`,
      nowIso,
      {
        command: synthPrompt,
        mcpTool: 'mcp.vm.root_orchestrate',
        lines: descOrch.lines,
        exitCode: 0,
      }
    );
    assert.ok(descRhythm.text.includes('Odebrano opisowe'));
    assert.equal(descRhythm.text.startsWith('Wykonano `/root'), false);

    // 6. Autonomous spontaneous chat does not echo short test/check-in pings or hyperspace prompts
    const spState = createInitialSpontaneousChatState(nowIso);
    for (const ping of ['Test napewno?', 'Czy wszystkie funkcje tu działaja?', synthPrompt]) {
      const spRes = generateOmega97SpontaneousDecision(spState, {
        mode: 'autonomous',
        nowIso,
        recentMainChatMessages: [{ role: 'user', content: ping, ts: nowIso }],
      });
      assert.equal(spRes.decision.message.includes(`Wracam do wątku „${ping.slice(0, 20)}`), false);
    }
  });
});
