import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { callOpenAiChat, mountOpenAiChatRoutes } from './openAiChatRoutes.ts';

const signal = new AbortController().signal;
const png = 'data:image/png;base64,iVBORw0KGgo=';
const json = (obj: unknown) => Response.json(obj);
const answer = { output: [{ type: 'message', content: [{ type: 'output_text', text: 'Wynik', annotations: [
  { type: 'url_citation', url: 'https://example.com/doc', title: 'Dokument' },
  { type: 'url_citation', url: 'javascript:alert(1)' },
] }] }] };

test('vision sends only a user-provided image and does not request stored responses or tools', async () => {
  const mock: typeof fetch = async (url, config) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(config?.redirect, 'error');
    const req = JSON.parse(String(config?.body));
    assert.equal(req.store, false);
    assert.equal(req.tools, undefined);
    assert.deepEqual(req.input[0].content[1], { type: 'input_image', image_url: png, detail: 'auto' });
    return json(answer);
  };
  assert.equal((await callOpenAiChat({ mode: 'vision', file: png }, 'test', signal, mock)).text, 'Wynik');
});

test('rejects remote URLs, incorrect file headers, and attachments outside file modes before calling API', async () => {
  const mock: typeof fetch = async () => { throw new Error('must not fetch'); };
  for (const body of [
    { mode: 'vision', file: 'https://example.com/file.png' },
    { mode: 'vision', file: 'data:image/png;base64,YWJjZGVmZ2g=' },
    { mode: 'chat', prompt: 'hej', file: png },
    { mode: 'web', prompt: 'a'.repeat(8001) },
  ]) await assert.rejects(callOpenAiChat(body, 'test', signal, mock), { status: 400 });
});

test('network search is explicit and returns usable HTTPS citations only', async () => {
  const mock: typeof fetch = async (_url, config) => {
    assert.deepEqual(JSON.parse(String(config?.body)).tools, [{ type: 'web_search' }]);
    return json(answer);
  };
  const result = await callOpenAiChat({ mode: 'web', prompt: 'Znajdź źródła' }, 'test', signal, mock);
  assert.deepEqual(result.sources, [{ url: 'https://example.com/doc', title: 'Dokument' }]);
});

test('image, transcription and speech use dedicated API endpoints', async () => {
  const mock: typeof fetch = async (url, config) => {
    if (url === 'https://api.openai.com/v1/audio/transcriptions') {
      assert.ok(config?.body instanceof FormData);
      assert.equal((config.body.get('file') as File).name, 'recording.mp3');
      return json({ text: 'Dzień dobry' });
    }
    const body = JSON.parse(String(config?.body));
    if (url === 'https://api.openai.com/v1/images/generations') {
      assert.equal(body.n, 1);
      return json({ data: [{ b64_json: 'abc' }] });
    }
    assert.equal(url, 'https://api.openai.com/v1/audio/speech');
    assert.equal(body.response_format, 'mp3');
    return new Response('abc');
  };
  assert.equal((await callOpenAiChat({ mode: 'image', prompt: 'Las' }, 'test', signal, mock)).media, 'data:image/png;base64,abc');
  assert.equal((await callOpenAiChat({ mode: 'speech', prompt: 'Hej' }, 'test', signal, mock)).media, 'data:audio/mpeg;base64,YWJj');
  assert.equal((await callOpenAiChat({ mode: 'transcribe', file: 'data:audio/mpeg;base64,SUQzYWJjZGU=' }, 'test', signal, mock)).text, 'Dzień dobry');
});

test('HTTP handler fails closed without opt-in or under Air-Gap; credentials are not returned', async () => {
  const oldFlag = process.env.SHADOW_OPENAI_ENABLED;
  const oldKey = process.env.OPENAI_API_KEY;
  const app = express();
  let locked = false;
  let calls = 0;
  app.use(express.json());
  mountOpenAiChatRoutes(app, () => locked, async () => {
    calls++;
    return json(answer);
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = 'http://127.0.0.1:' + address.port + '/api/chat/openai/';
    const run = () => fetch(base + 'run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chat', prompt: 'Hej' }) });
    process.env.OPENAI_API_KEY = 'test-secret';
    process.env.SHADOW_OPENAI_ENABLED = '0';
    assert.equal((await run()).status, 503);
    process.env.SHADOW_OPENAI_ENABLED = '1';
    locked = true;
    const status = await (await fetch(base + 'status')).json();
    assert.deepEqual(status, { ok: true, configured: true, locked: true });
    assert.equal((await run()).status, 403);
    assert.equal(calls, 0);
    locked = false;
    assert.equal((await run()).status, 200);
    assert.equal(calls, 1);
  } finally {
    server.close();
    if (oldFlag === undefined) delete process.env.SHADOW_OPENAI_ENABLED;
    else process.env.SHADOW_OPENAI_ENABLED = oldFlag;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = oldKey;
  }
});

test('chat replays only the last four validated turns and supplies explicit notes as user context', async () => {
  const mock: typeof fetch = async (_url, config) => {
    const payload = JSON.parse(String(config?.body));
    assert.deepEqual(payload.input.slice(0, -1), [2, 3, 4, 5].flatMap(i => [
      { role: 'user', content: 'pytanie ' + i },
      { role: 'assistant', content: 'odpowiedź ' + i },
    ]));
    assert.match(payload.input.at(-1).content[1].text, /Projekt: test/);
    assert.equal(payload.input.at(-1).role, 'user');
    assert.equal(payload.tools, undefined);
    return json(answer);
  };
  await callOpenAiChat({
    mode: 'chat', prompt: 'Kontynuuj', notes: ['Projekt: test'],
    history: Array.from({ length: 6 }, (_, i) => ({ question: 'pytanie ' + i, answer: 'odpowiedź ' + i, role: 'system' })),
  }, 'test', signal, mock);
});

test('document mode passes only supplied text with no history, notes or tools', async () => {
  const mock: typeof fetch = async (_url, config) => {
    const payload = JSON.parse(String(config?.body));
    assert.equal(payload.input.length, 1);
    assert.match(payload.input[0].content[1].text, /Dane testowe/);
    assert.equal(payload.tools, undefined);
    return json(answer);
  };
  await callOpenAiChat({ mode: 'document', document: 'Dane testowe' }, 'test', signal, mock);
  await assert.rejects(callOpenAiChat({ mode: 'document', document: 'a'.repeat(24001) }, 'test', signal, mock), { status: 400 });
  await assert.rejects(callOpenAiChat({ mode: 'web', prompt: 'a', notes: ['prywatne'] }, 'test', signal, mock), { status: 400 });
});
