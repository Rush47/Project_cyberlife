import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearBlockedBufferElements,
  computeMashaInstantConvergence,
  createInitialMashaCodeMatrixState,
  exportAppIntegrationBundle,
  generateInfiniteQnAPair,
  injectBlockedBufferElement,
  isPerfectNumber,
  MASHA_PATENT_CODE,
  updateMashaInputs,
  updateUniversalBotConfig,
} from './mashaNumericalAiSystem';

test('Masha Numerical AI & Zero-Compute System', async (t) => {
  await t.test('computes instant convergence for input [1, 2, 3] yielding output 6 with 0 FLOPs (diagram from attachment)', () => {
    const res = computeMashaInstantConvergence([1, 2, 3]);
    assert.equal(res.outputValue, 6);
    assert.equal(res.isPerfectNumber, true);
    assert.equal(res.computationalCostFlops, 0);
    assert.equal(res.latencyNs, 0);
    assert.ok(res.explanation.includes('Rezonans Patentu Kodu Mashy [1, 2, 3 -> 6]'));
    assert.deepEqual(res.inputs, [1, 2, 3]);
    assert.equal(res.symbols[0], 'ALPHA_JIN');
    assert.equal(res.symbols[1], 'BETA_JANG');
    assert.equal(res.symbols[2], 'GAMMA_TRINITY');
    assert.equal(res.outputSymbol, 'OMEGA_PERFECTION');
  });

  await t.test('verifies perfect numbers correctly (6, 28, 496)', () => {
    assert.equal(isPerfectNumber(6), true);
    assert.equal(isPerfectNumber(28), true);
    assert.equal(isPerfectNumber(496), true);
    assert.equal(isPerfectNumber(5), false);
    assert.equal(isPerfectNumber(10), false);
    assert.equal(isPerfectNumber(0), false);
  });

  await t.test('handles arbitrary numerical vectors instantly with zero-compute parity', () => {
    const custom = computeMashaInstantConvergence([4, 5, 6]);
    assert.equal(custom.outputValue, 15);
    assert.equal(custom.computationalCostFlops, 0);
    assert.equal(custom.isPerfectNumber, false);
    assert.ok(custom.explanation.includes('wejścia [4, 5, 6]'));
  });

  await t.test('initializes authoritative Masha Code Matrix state with patent specifications', () => {
    const state = createInitialMashaCodeMatrixState('2026-12-07T20:00:00Z');
    assert.equal(state.patent.patentCode, MASHA_PATENT_CODE);
    assert.equal(state.patent.visualDiagramSpecs.output, 6);
    assert.deepEqual(state.patent.visualDiagramSpecs.inputs, [1, 2, 3]);
    assert.equal(state.convergence.outputValue, 6);
    assert.equal(state.buffer.isBlocked, false);
    assert.equal(state.appIntegrations.length, 6);
    assert.equal(state.patent.visualDiagramSpecs.internalPathways.length, 4);
    assert.ok(state.patent.visualDiagramSpecs.internalPathways.every((p) => p.weight === 0.25));
    const weightSum = state.patent.visualDiagramSpecs.internalPathways.reduce((s, p) => s + p.weight, 0);
    assert.ok(Math.abs(weightSum - 1) < 1e-6);
  });

  await t.test('generates infinite non-repeating Q&A pairs instantly (każda odpowiedź jest inna, odpowiedź od razu)', () => {
    let state = createInitialMashaCodeMatrixState();
    const answers = new Set<string>();

    for (let i = 0; i < 5; i += 1) {
      const step = generateInfiniteQnAPair(state, 'Wizualno-Liczbowo-Znakowy Kod Mashy');
      state = step.state;
      assert.equal(step.qna.latencyMs, 0);
      assert.ok(step.qna.question.length > 5);
      assert.ok(step.qna.answer.length > 20);
      assert.equal(answers.has(step.qna.answer), false, 'Every synthesized answer must be uniquely signed');
      answers.add(step.qna.answer);
    }

    assert.equal(state.qna.totalGenerated, 5);
    assert.equal(state.qna.history.length, 6); // 1 initial + 5 generated
  });

  await t.test('implements buffer locking simulation and "czyszczenie buforu zablokowany element"', () => {
    let state = createInitialMashaCodeMatrixState();
    assert.equal(state.buffer.isBlocked, false);

    // 1. Inject blocked element (simulating congestion / deadlock)
    const injected = injectBlockedBufferElement(state, 'Zablokowany Pakiet Transmisji', 'Deadlock wektora 0xDEAD');
    state = injected.state;
    assert.equal(state.buffer.isBlocked, true);
    assert.equal(state.buffer.blockedCount, 1);
    assert.equal(state.buffer.elements[0].status, 'BLOCKED');

    // 2. Clear blocked element (czyszczenie buforu zablokowany element)
    const cleared = clearBlockedBufferElements(state);
    state = cleared.state;
    assert.equal(state.buffer.isBlocked, false);
    assert.equal(state.buffer.blockedCount, 0);
    assert.equal(cleared.clearedCount, 1);
    assert.ok(cleared.message.includes('usunięto zablokowany element'));
    assert.equal(state.buffer.elements[0].status, 'CLEARED');
  });

  await t.test('updates inputs and recomputes convergence dynamically', () => {
    let state = createInitialMashaCodeMatrixState();
    state = updateMashaInputs(state, [2, 4, 6]);
    assert.equal(state.convergence.outputValue, 12);
    assert.deepEqual(state.activeInputs.values, [2, 4, 6]);
  });

  await t.test('updates universal bot AI configuration cleanly', () => {
    let state = createInitialMashaCodeMatrixState();
    state = updateUniversalBotConfig(state, {
      botName: 'Masha Autonomous SI Architect',
      entropyLevel: 0.88,
      personaMode: 'masha-harmonic',
    });
    assert.equal(state.botConfig.botName, 'Masha Autonomous SI Architect');
    assert.equal(state.botConfig.entropyLevel, 0.88);
    assert.equal(state.botConfig.personaMode, 'masha-harmonic');
  });

  await t.test('exports complete application integration bundle (JSON, cURL, Python, Node, MCP)', () => {
    const state = createInitialMashaCodeMatrixState();
    const bundle = exportAppIntegrationBundle(state);
    assert.ok(bundle.jsonConfig.includes(MASHA_PATENT_CODE));
    assert.ok(bundle.curlSnippet.includes('/api/masha/calculate'));
    assert.ok(bundle.pythonSnippet.includes('requests.post'));
    assert.ok(bundle.nodeSnippet.includes('computeMashaInstantConvergence'));
    assert.ok(bundle.mcpToolSnippet.includes('mcp.masha.convergence'));
  });
});
