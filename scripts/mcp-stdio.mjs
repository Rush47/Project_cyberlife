#!/usr/bin/env node
// Local MCP server for Codex CLI. No listener, HTTP address, token export or cloud relay.
import { createInterface } from 'node:readline';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const exec = promisify(execFile);
const filename = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(filename), '..');
const protocols = new Set(['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25']);
const schema = { type: 'object', properties: {}, additionalProperties: false };
const tools = [
  { name: 'project_status', description: 'Read selected persisted application status. A snapshot is not proof of a live remote connection.', inputSchema: schema, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { name: 'git_status', description: 'Read current local Git branch, HEAD and working tree status; does not fetch or push.', inputSchema: schema, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
  { name: 'host_status', description: 'Read actual operating system metrics of the machine running this MCP process, not a remote VM.', inputSchema: schema, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } },
];
const safeString = value => typeof value === 'string' ? value.slice(0, 120) : null;
const safeNumber = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
const safeBoolean = value => typeof value === 'boolean' ? value : null;

async function invoke(name) {
  if (name === 'host_status') return { source: 'local_os', observedAt: new Date().toISOString(), platform: os.platform(), release: os.release(), architecture: os.arch(), cpuCount: os.cpus().length, totalMemoryBytes: os.totalmem(), freeMemoryBytes: os.freemem(), uptimeSeconds: os.uptime() };
  if (name === 'git_status') {
    const run = async args => (await exec('git', args, { cwd: root, timeout: 5000, maxBuffer: 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } })).stdout.trim();
    const [branch, head, changes] = await Promise.all([run(['rev-parse','--abbrev-ref','HEAD']), run(['rev-parse','HEAD']), run(['status','--porcelain','--untracked-files=normal'])]);
    return { source: 'local_git', branch, head, dirty: Boolean(changes), changedEntries: changes ? changes.split('\n').length : 0, remoteVerified: false };
  }
  if (name === 'project_status') {
    const p = path.join(root, 'data', 'vm-transmission-state.json');
    let metadata;
    try { metadata = await stat(p); } catch (e) { if (e?.code === 'ENOENT') return { source: 'local_snapshot', available: false, remoteVerified: false }; throw e; }
    if (!metadata.isFile() || metadata.size > 32 * 1024 * 1024) throw new Error('Invalid or oversized local state snapshot');
    const raw = JSON.parse(await readFile(p, 'utf8'));
    const state = raw?.state ?? raw;
    return { source: 'local_snapshot', available: true, snapshotAt: metadata.mtime.toISOString(), ageMs: Math.max(0, Date.now() - metadata.mtimeMs), powerState: safeString(state?.powerState), syncRevision: safeNumber(state?.syncRevision), github: { lastSyncStatus: safeString(state?.githubSync?.lastSyncStatus), lastSyncAt: safeString(state?.githubSync?.lastSyncAt) }, reportedMcpConnected: safeBoolean(state?.hyperspace?.liveSourceConnected), remoteVerified: false };
  }
  throw new Error('Unknown tool');
}

function respond(id, result) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n'); }
function error(id, code, message) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n'); }
let initialized = false;
let ready = false;
async function handle(line) {
  let request;
  try { request = JSON.parse(line); } catch { error(null, -32700, 'Parse error'); return; }
  if (!request || Array.isArray(request) || request.jsonrpc !== '2.0' || typeof request.method !== 'string') { error(null, -32600, 'Invalid request'); return; }
  const { id, method, params } = request;
  if (id === undefined) { if (method === 'notifications/initialized' && initialized) ready = true; return; }
  if (method === 'initialize') {
    if (initialized) return error(id, -32600, 'Already initialized');
    initialized = true;
    const requested = params?.protocolVersion;
    return respond(id, { protocolVersion: protocols.has(requested) ? requested : '2025-11-25', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'project_linux_client_local', version: '1.0.0' } });
  }
  if (method === 'ping') return respond(id, {});
  if (!ready) return error(id, -32002, 'Initialize the MCP session first');
  if (method === 'tools/list') return respond(id, { tools });
  if (method !== 'tools/call') return error(id, -32601, 'Method not found');
  const name = params?.name;
  if (!tools.some(t => t.name === name)) return error(id, -32602, 'Unknown tool');
  const args = params?.arguments ?? {};
  if (!args || typeof args !== 'object' || Array.isArray(args) || Object.keys(args).length) return error(id, -32602, 'No arguments accepted');
  try {
    const result = await invoke(name);
    return respond(id, { content: [{ type: 'text', text: JSON.stringify(result) }], isError: false });
  } catch {
    return respond(id, { content: [{ type: 'text', text: 'Local diagnostic failed. Check process permissions and project state.' }], isError: true });
  }
}

async function register() {
  const options = { cwd: root, timeout: 20000, maxBuffer: 1024 * 1024 };
  const status = await exec('codex', ['login','status'], options);
  if (!/logged in using chatgpt/i.test(status.stdout + status.stderr)) throw new Error('Run codex login with your ChatGPT account first');
  await exec('codex', ['mcp','add','project_linux_client','--',process.execPath,filename], options);
  process.stdout.write('Registered project_linux_client via stdio. Restart Codex and run codex mcp list.\n');
}

if (process.argv[2] === '--register') {
  register().catch(() => { console.error('Registration failed: verify Codex installation, ChatGPT login and whether the MCP name already exists.'); process.exitCode = 1; });
} else {
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  let queue = Promise.resolve();
  input.on('line', line => {
    queue = queue.then(() => line.length > 1024 * 1024 ? error(null, -32600, 'Request too large') : handle(line)).catch(() => error(null, -32603, 'Internal error'));
  });
  input.on('close', () => { void queue; });
}
