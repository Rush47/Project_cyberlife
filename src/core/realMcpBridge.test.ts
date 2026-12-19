import assert from 'node:assert/strict';
import test from 'node:test';
import {
  callRealMcpTool,
  clearMcpSessionCache,
  disconnectMcpSession,
  getActiveMcpSessionSnapshot,
  listRealMcpTools,
  MCP_PROTOCOL_VERSION,
  parseMcpResponsePayload,
} from './realMcpBridge.ts';

test('realMcpBridge executes full MCP lifecycle (initialize, notifications/initialized, tools/list, SSE tools/call) and closes cleanly', async () => {
  clearMcpSessionCache();
  const calls: Array<{ method: string; rpcMethod?: string; sid: string | null }> = [];
  const activeSessions = new Set<string>();
  let sidCounter = 0;

  const mockFetch: typeof fetch = async (_input, init) => {
    const httpMethod = init?.method ?? 'GET';
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const sid = headers['Mcp-Session-Id'] ?? headers['mcp-session-id'] ?? null;

    if (httpMethod === 'DELETE') {
      calls.push({ method: 'DELETE', sid });
      if (sid) activeSessions.delete(sid);
      return new Response(null, { status: 204 });
    }

    const body = JSON.parse(String(init?.body ?? '{}')) as {
      id?: string;
      method?: string;
      params?: { name?: string };
    };
    calls.push({ method: httpMethod, rpcMethod: body.method, sid });

    if (body.method === 'initialize') {
      sidCounter += 1;
      const newSid = `sess-${sidCounter}`;
      activeSessions.add(newSid);
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: { tools: { listChanged: true } },
            serverInfo: { name: 'orbital-station-mcp', version: '2.1.0' },
          },
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Mcp-Session-Id': newSid,
          },
        }
      );
    }

    if (body.method === 'notifications/initialized') {
      assert.ok(sid && activeSessions.has(sid));
      return new Response(null, { status: 202 });
    }

    if (!sid || !activeSessions.has(sid)) {
      return new Response('Session not found', { status: 404 });
    }

    if (body.method === 'tools/list') {
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: {
            tools: [
              { name: 'mcp.orbital.hyperspace.scan', description: 'Scan hyperspace relays' },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json', 'Mcp-Session-Id': sid } }
      );
    }

    if (body.method === 'tools/call') {
      const ssePayload = [
        'event: message',
        `data: ${JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: {
            content: [{ type: 'text', text: JSON.stringify({ status: 'OK', sector: 'Sol' }) }],
          },
        })}`,
        '',
        '',
      ].join('\n');
      return new Response(ssePayload, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream', 'Mcp-Session-Id': sid },
      });
    }

    return new Response('Unsupported method', { status: 400 });
  };

  const endpointUrl = 'https://orbital-station.example.com/mcp';
  const listed = await listRealMcpTools({ endpointUrl, fetchImpl: mockFetch });
  assert.equal(listed.ok, true);
  assert.equal(listed.sessionId, 'sess-1');
  assert.equal(listed.protocolVersion, MCP_PROTOCOL_VERSION);
  assert.equal(listed.tools.length, 1);
  assert.equal(listed.tools[0]?.name, 'mcp.orbital.hyperspace.scan');

  // Reuses existing Mcp-Session-Id without repeating initialize
  const called = await callRealMcpTool<{ status: string; sector: string }>({
    endpointUrl,
    toolName: 'mcp.orbital.hyperspace.scan',
    fetchImpl: mockFetch,
  });
  assert.equal(called.ok, true);
  assert.equal(called.sessionId, 'sess-1');
  assert.deepEqual(called.data, { status: 'OK', sector: 'Sol' });
  assert.equal(
    calls.filter((c) => c.rpcMethod === 'initialize').length,
    1
  );

  // Simulate remote session expiration (404) -> automatic re-initialize and retry
  activeSessions.delete('sess-1');
  const recovered = await callRealMcpTool<{ status: string; sector: string }>({
    endpointUrl,
    toolName: 'mcp.orbital.hyperspace.scan',
    fetchImpl: mockFetch,
  });
  assert.equal(recovered.ok, true);
  assert.equal(recovered.sessionId, 'sess-2');
  assert.equal(getActiveMcpSessionSnapshot(endpointUrl).sessionId, 'sess-2');

  // Disconnect sends DELETE and removes session from cache
  const closed = await disconnectMcpSession({ endpointUrl, fetchImpl: mockFetch });
  assert.equal(closed.ok, true);
  assert.equal(closed.closedRemote, true);
  assert.equal(getActiveMcpSessionSnapshot(endpointUrl).active, false);
});

test('realMcpBridge propagates result.isError=true and fails honestly when endpoint missing or timed out', async () => {
  clearMcpSessionCache();

  const missing = await callRealMcpTool({ endpointUrl: '', toolName: 'mcp.test' });
  assert.equal(missing.ok, false);
  assert.equal(missing.configured, false);

  const errEndpoint = 'https://err-node.example.com/mcp';
  const mockErrorFetch: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { id?: string; method?: string };
    if (body.method === 'initialize') {
      return new Response(
        JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { protocolVersion: MCP_PROTOCOL_VERSION } }),
        { status: 200, headers: { 'Content-Type': 'application/json', 'Mcp-Session-Id': 'sess-err' } }
      );
    }
    if (body.method === 'notifications/initialized') {
      return new Response(null, { status: 202 });
    }
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: body.id,
        result: {
          isError: true,
          content: [{ type: 'text', text: 'Brak uprawnień telemetrycznych dla węzła' }],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', 'Mcp-Session-Id': 'sess-err' } }
    );
  };

  const toolErr = await callRealMcpTool({
    endpointUrl: errEndpoint,
    toolName: 'mcp.fail',
    fetchImpl: mockErrorFetch,
  });
  assert.equal(toolErr.ok, false);
  assert.equal(toolErr.isError, true);
  assert.ok(toolErr.error?.includes('Brak uprawnień telemetrycznych'));

  const abortFetch: typeof fetch = async (_input, init) => {
    return new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const abortErr = new Error('The operation was aborted.');
        abortErr.name = 'AbortError';
        reject(abortErr);
      });
    });
  };
  const timedOut = await callRealMcpTool({
    endpointUrl: 'https://slow-node.example.com/mcp',
    toolName: 'mcp.slow',
    timeoutMs: 500,
    fetchImpl: abortFetch,
  });
  assert.equal(timedOut.ok, false);
  assert.equal(timedOut.configured, true);
  assert.ok(timedOut.error?.includes('Przekroczono limit czasu'));
});

test('MCP rejects responses with unrelated request IDs', async () => {
  await assert.rejects(parseMcpResponsePayload(new Response(JSON.stringify({ jsonrpc: '2.0', id: 'other', result: {} })), 'expected'), /identyfikator/);
  await assert.rejects(parseMcpResponsePayload(new Response('data: {"jsonrpc":"2.0","id":"other","result":{}}\n\n', { headers: { 'Content-Type': 'text/event-stream' } }), 'expected'), /oczekiwanym ID/);
});
