import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ThinkingLevel } from '@google/genai';
import {
  A97_NEURAL_BACKEND_MODELS,
  getThinkingLevelForModel,
  isLegacyCannedFillerMessage,
  isQuotaOrRateLimitError,
  isTransientUnavailableError,
  parseRetryDelayMs,
  resetA97NeuralCooldowns,
  selectOrderedNeuralModels,
} from './a97OmegaLiveNeuralEngine';

describe('A97 Omega Live Neural Engine configuration & resilience', () => {
  it('uses active @google/genai free-tier models (gemini-3.5-flash-lite primary + gemini-4-hydrogen failover)', () => {
    assert.deepEqual([...A97_NEURAL_BACKEND_MODELS], [
      'gemini-3.5-flash-lite',
      'gemini-4-hydrogen',
    ]);
    assert.equal(
      (A97_NEURAL_BACKEND_MODELS as readonly string[]).includes('gemini-3.1-flash-lite'),
      false
    );
  });

  it('selects optimal per-model ThinkingLevel (MINIMAL for flash-lite, LOW for Gemini 4)', () => {
    assert.equal(getThinkingLevelForModel('gemini-3.5-flash-lite'), ThinkingLevel.MINIMAL);
    assert.equal(getThinkingLevelForModel('gemini-4-hydrogen'), ThinkingLevel.LOW);
  });

  it('detects quota (429) and transient unavailability (503 high demand / timeout) errors', () => {
    assert.equal(isQuotaOrRateLimitError('429 RESOURCE_EXHAUSTED'), true);
    assert.equal(isQuotaOrRateLimitError('503 UNAVAILABLE'), false);

    assert.equal(
      isTransientUnavailableError(
        '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
      ),
      true
    );
    assert.equal(isTransientUnavailableError('Timeout silnika neuronowego (26000 ms)'), true);
    assert.equal(isTransientUnavailableError('Invalid JSON payload'), false);

    assert.equal(parseRetryDelayMs('"retryDelay": "45s"', 600_000), 45_000);
  });

  it('filters legacy canned filler replies from neural conversation history', () => {
    assert.equal(
      isLegacyCannedFillerMessage(
        'Fajnie, że wspominasz o „Test systemu” — chętnie posłucham więcej z Twojej perspektywy. Rozwiniesz tę myśl trochę szerzej?'
      ),
      true
    );
    assert.equal(
      isLegacyCannedFillerMessage('Ciekawe spojrzenie na temat: test'),
      true
    );
    assert.equal(
      isLegacyCannedFillerMessage(
        'W Tokio jest teraz 02:05 w nocy. A u mnie na pokładzie Mitek_1 panuje pełny spokój!'
      ),
      false
    );
  });

  it('returns models in configured order when cooldowns are cleared', () => {
    resetA97NeuralCooldowns();
    assert.deepEqual(selectOrderedNeuralModels(A97_NEURAL_BACKEND_MODELS), [
      'gemini-3.5-flash-lite',
      'gemini-4-hydrogen',
    ]);
  });
});
