import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { Express } from 'express';

const run = promisify(execFile);
const cwd = process.cwd();
const script = path.join(cwd, 'scripts', 'mcp-stdio.mjs');
const options = { cwd, timeout: 15000, maxBuffer: 128 * 1024 };
type Flow = { id: string; phase: 'pending' | 'finished' | 'failed'; code: string | null; buffer: string; child: ChildProcess; timer: ReturnType<typeof setTimeout> };
let flow: Flow | null = null;
let registering = false;
const loginPending = () => flow?.phase === 'pending';

async function loginStatus() {
  try {
    const result = await run('codex', ['login', 'status'], options);
    const chatgpt = /logged in using chatgpt/i.test(result.stdout + result.stderr);
    return { installed: true, loggedIn: true, chatgpt, mode: chatgpt ? 'chatgpt' : 'other' };
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    return { installed: err.code !== 'ENOENT', loggedIn: false, chatgpt: false, mode: 'none' };
  }
}

async function mcpRegistered() {
  try {
    const result = await run('codex', ['mcp', 'get', 'project_linux_client', '--json'], options);
    const config = JSON.parse(result.stdout);
    const transport = config.transport ?? config;
    return transport.command === process.execPath && Array.isArray(transport.args) && transport.args[0] === script && config.enabled !== false;
  } catch { return false; }
}

function terminate(f: Flow) {
  clearTimeout(f.timer);
  f.code = null;
  f.buffer = '';
  if (f.phase === 'pending') { f.phase = 'failed'; f.child.kill('SIGTERM'); }
}

export function mountCodexCliRoutes(app: Express, isLocked: () => boolean) {
  // Mounted after the application's central authenticated operator guard.
  app.get('/api/codex-cli/status', async (_req, res) => {
    if (isLocked()) return res.status(403).json({ ok: false, error: 'Tryb Air-Gap jest aktywny.' });
    const [status, registered] = await Promise.all([loginStatus(), mcpRegistered()]);
    return res.json({ ok: true, ...status, registered, transport: 'stdio', remoteVerified: false });
  });

  app.post('/api/codex-cli/login/start', async (_req, res) => {
    if (isLocked()) return res.status(403).json({ ok: false, error: 'Tryb Air-Gap jest aktywny.' });
    if (loginPending()) return res.status(409).json({ ok: false, error: 'Logowanie jest już uruchomione. Poczekaj na jego zakończenie lub anuluj w tym samym panelu.' });
    const status = await loginStatus();
    if (!status.installed) return res.status(503).json({ ok: false, error: 'Codex CLI nie jest zainstalowany na hoście aplikacji.' });
    if (status.loggedIn) return res.status(409).json({ ok: false, error: status.chatgpt ? 'Codex jest już zalogowany przez ChatGPT.' : 'Codex używa innej metody logowania. Zmień ją w terminalu hosta.' });
    if (loginPending()) return res.status(409).json({ ok: false, error: 'Logowanie już trwa.' });
    const child = spawn('codex', ['login', '--device-auth'], { cwd, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NO_COLOR: '1' } });
    const f: Flow = { id: randomUUID(), phase: 'pending', code: null, buffer: '', child, timer: setTimeout(() => { if (flow === f) terminate(f); }, 12 * 60_000) };
    flow = f;
    const consume = (chunk: Buffer) => {
      if (f.phase !== 'pending') return;
      if (isLocked()) { terminate(f); return; }
      f.buffer = (f.buffer + chunk.toString('utf8')).replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '').slice(-8192);
      // Only expose the short device code from the official CLI, never raw output or credentials.
      if (f.buffer.includes('https://auth.openai.com/codex/device')) {
        const match = f.buffer.match(/\b[A-Z0-9]{4,8}-[A-Z0-9]{4,8}\b/);
        if (match) f.code = match[0];
      }
    };
    child.stdout?.on('data', consume);
    child.stderr?.on('data', consume);
    child.on('error', () => terminate(f));
    child.on('close', code => {
      clearTimeout(f.timer);
      if (f.phase === 'pending') f.phase = code === 0 ? 'finished' : 'failed';
      f.code = null; f.buffer = '';
    });
    return res.json({ ok: true, flowId: f.id });
  });

  app.post('/api/codex-cli/login/poll', (req, res) => {
    if (!flow || typeof req.body?.flowId !== 'string' || flow.id !== req.body.flowId) return res.status(404).json({ ok: false, error: 'Sesja logowania wygasła.' });
    if (isLocked()) { terminate(flow); return res.status(403).json({ ok: false, error: 'Tryb Air-Gap jest aktywny.' }); }
    return res.json({ ok: true, phase: flow.phase, deviceCode: flow.code, verificationUrl: flow.code ? 'https://auth.openai.com/codex/device' : null });
  });

  app.post('/api/codex-cli/login/cancel', (req, res) => {
    if (!flow || flow.id !== req.body?.flowId) return res.status(404).json({ ok: false, error: 'Nie znaleziono sesji.' });
    terminate(flow);
    return res.json({ ok: true });
  });

  app.post('/api/codex-cli/mcp/register', async (_req, res) => {
    if (isLocked()) return res.status(403).json({ ok: false, error: 'Tryb Air-Gap jest aktywny.' });
    if (registering) return res.status(409).json({ ok: false, error: 'Rejestracja już trwa.' });
    registering = true;
    try {
      if (!(await loginStatus()).chatgpt) return res.status(409).json({ ok: false, error: 'Najpierw zaloguj Codex przez ChatGPT.' });
      if (!(await mcpRegistered())) await run(process.execPath, [script, '--register'], { ...options, timeout: 45000 });
      const registered = await mcpRegistered();
      return res.status(registered ? 200 : 502).json({ ok: registered, registered, error: registered ? undefined : 'Nie potwierdzono konfiguracji MCP. Sprawdź codex mcp get project_linux_client.' });
    } catch { return res.status(502).json({ ok: false, error: 'Nie udało się zarejestrować MCP. Sprawdź wersję CLI i istniejący wpis MCP.' }); }
    finally { registering = false; }
  });
}
