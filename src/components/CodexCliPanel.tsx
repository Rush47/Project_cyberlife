import React, { useCallback, useEffect, useState } from 'react';
import { shieldFetch } from '../core/clientShieldSession';

type CliStatus = { installed: boolean; loggedIn: boolean; chatgpt: boolean; registered: boolean };
type LoginFlow = { phase: 'pending' | 'finished' | 'failed'; deviceCode: string | null; verificationUrl: string | null };

async function request<T>(route: string, body?: Record<string, unknown>): Promise<T> {
  const response = await shieldFetch('/api/codex-cli/' + route, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error(result.error || 'Operacja nie powiodła się.');
  return result as T;
}

export function CodexCliPanel() {
  const [status, setStatus] = useState<CliStatus | null>(null);
  const [flowId, setFlowId] = useState<string | null>(null);
  const [flow, setFlow] = useState<LoginFlow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try { setStatus(await request<CliStatus>('status')); }
    catch (e) { setStatus(null); setError(e instanceof Error ? e.message : 'Brak połączenia.'); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!flowId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await request<LoginFlow>('login/poll', { flowId });
        if (!active) return;
        setFlow(next);
        if (next.phase === 'pending') timer = setTimeout(poll, 2000);
        else { setFlowId(null); if (next.phase === 'failed') setError('Logowanie nie powiodło się lub wygasło.'); await refresh(); }
      } catch (e) {
        if (active) { setFlowId(null); setFlow(null); setError(e instanceof Error ? e.message : 'Błąd logowania.'); }
      }
    };
    void poll();
    return () => { active = false; clearTimeout(timer); };
  }, [flowId, refresh]);
  const act = async (action: 'login' | 'register' | 'cancel') => {
    setBusy(true); setError('');
    try {
      if (action === 'login') { setFlow(null); const data = await request<{ flowId: string }>('login/start', {}); setFlowId(data.flowId); }
      else if (action === 'register') { await request('mcp/register', {}); await refresh(); }
      else { await request('login/cancel', { flowId }); setFlowId(null); setFlow(null); await refresh(); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Operacja nie powiodła się.'); }
    finally { setBusy(false); }
  };
  const button = 'min-h-[44px] rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-100 hover:border-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <section className="space-y-4 rounded-xl border border-slate-700 bg-[#0b1019] p-4 text-slate-100">
      <div>
        <h2 className="text-lg font-semibold">ChatGPT / Codex CLI</h2>
        <p className="text-sm text-slate-400">Lokalny MCP przez stdio. Bez publicznego adresu IP, portu MCP i klucza API OpenAI.</p>
      </div>
      <dl className="grid gap-2 text-sm sm:grid-cols-2" aria-live="polite">
        <dt>Codex CLI na hoście</dt><dd>{status ? (status.installed ? 'Zainstalowany' : 'Brak instalacji') : 'Niezweryfikowany'}</dd>
        <dt>Logowanie ChatGPT</dt><dd>{status ? (status.chatgpt ? 'Zalogowano' : status.loggedIn ? 'Inny rodzaj logowania' : 'Niezalogowano') : 'Niezweryfikowane'}</dd>
        <dt>Lokalna konfiguracja MCP</dt><dd>{status?.registered ? 'Zarejestrowano' : 'Niepotwierdzona'}</dd>
        <dt>Połączenie zdalne Mitek_1</dt><dd>Niezweryfikowane przez ten moduł</dd>
      </dl>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={busy || Boolean(flowId) || !status?.installed || status.loggedIn} onClick={() => void act('login')}>Zaloguj do ChatGPT</button>
        <button type="button" className={button} disabled={busy || !status?.chatgpt || Boolean(flowId)} onClick={() => void act('register')}>Podłącz lokalny MCP</button>
        <button type="button" className={button} disabled={busy} onClick={() => { setError(''); void refresh(); }}>Odśwież status</button>
      </div>
      {flowId && <div className="space-y-3 rounded-lg border border-slate-600 p-3" aria-live="polite">
        <p className="text-sm">Zainicjowano logowanie na hoście aplikacji. Kontynuuj tylko, jeśli sam je uruchomiłeś.</p>
        {flow?.deviceCode && flow.verificationUrl === 'https://auth.openai.com/codex/device' ? <>
          <p>Jednorazowy kod: <code className="select-all font-semibold text-cyan-300">{flow.deviceCode}</code></p>
          <a className="inline-block text-cyan-300 underline" href="https://auth.openai.com/codex/device" target="_blank" rel="noopener noreferrer">Otwórz oficjalną stronę OpenAI</a>
          <p className="text-sm text-slate-400">Wpisz kod wyłącznie na stronie OpenAI. Nie udostępniaj go innym osobom.</p>
        </> : <p className="text-sm text-slate-400">Oczekiwanie na kod z Codex CLI...</p>}
        <button type="button" className={button} disabled={busy} onClick={() => void act('cancel')}>Anuluj</button>
      </div>}
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <p className="text-xs text-slate-400">Logowanie jest zapisywane przez Codex na jego własnym koncie systemowym. Panel nie odczytuje tokenów. Rejestracja MCP nie oznacza jeszcze aktywnej sesji ani połączenia z telefoniczną aplikacją ChatGPT. Po rejestracji uruchom nową sesję Codex i sprawdź narzędzie host_status.</p>
      <details className="text-sm text-slate-300"><summary className="cursor-pointer">Alternatywa: terminal hosta</summary><pre className="mt-2 overflow-auto text-xs">{'codex login --device-auth\nnode scripts/mcp-stdio.mjs --register\ncodex mcp list'}</pre></details>
    </section>
  );
}
