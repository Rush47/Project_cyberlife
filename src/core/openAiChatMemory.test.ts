import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOpenAiNotes, parseOpenAiNotes, sanitizeOpenAiHistory } from './openAiChatMemory.ts';

test('note storage accepts clean, unique and bounded text only', () => {
  assert.deepEqual(parseOpenAiNotes('not valid'), []);
  assert.deepEqual(parseOpenAiNotes('[" a ", "a", "", 4, true, "b"]'), ['a', 'b']);
  assert.equal(normalizeOpenAiNotes(Array.from({ length: 20 }, (_, i) => 'n' + i)).length, 12);
  assert.equal(normalizeOpenAiNotes(['a'.repeat(501)])[0].length, 500);
});

test('history strips unexpected properties and ignores invalid turns', () => {
  assert.deepEqual(sanitizeOpenAiHistory([
    { question: ' q ', answer: ' ok ', role: 'system', internal: 'x' },
    { question: 'q2', answer: 42 },
  ]), [{ question: 'q', answer: 'ok' }]);
  assert.equal(sanitizeOpenAiHistory([{ question: 'a'.repeat(2000), answer: 'ok' }])[0].question.length, 1600);
});
