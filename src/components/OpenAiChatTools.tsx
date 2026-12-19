import React, { useEffect, useRef, useState } from 'react';
import { shieldFetch } from '../core/clientShieldSession';
import { MAX_DOCUMENT_CHARS, MAX_NOTE_CHARS, MAX_NOTES, MAX_TURNS, OPENAI_MEMORY_KEY, normalizeOpenAiNotes, parseOpenAiNotes, sanitizeOpenAiHistory, type ChatTurn } from '../core/openAiChatMemory';

const labels = {
  chat: 'Rozmowa',
  vision: 'Analiza obrazu',
  web: 'Wyszukaj w sieci',
  document: 'Przeczytaj dokument',
  image: 'Wygeneruj obraz',
  transcribe: 'Przepisz nagranie',
  speech: 'Przeczytaj na głos',
};
type Mode = keyof typeof labels;
type Result = { text?: string; media?: string; sources?: Array<{ title: string; url: string }> };
type Status = { configured: boolean; locked: boolean };

function toDataUrl(file: File): Promise<string> {
  const aliases: Record<string, string> = { 'audio/x-wav': 'audio/wav', 'audio/x-m4a': 'audio/mp4' };
  const extension = file.name.split('.').pop()?.toLowerCase();
  const byExt: Record<string, string> = { wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4', webm: 'audio/webm', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  const inferred = extension ? byExt[extension] : undefined;
  const type = aliases[file.type] ?? (file.type && file.type !== 'application/octet-stream' ? file.type : inferred ?? '');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Nie udało się odczytać pliku.'));
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku.'));
    reader.readAsDataURL(file.slice(0, file.size, type));
  });
}

export function OpenAiChatTools() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [mode, setMode] = useState<Mode>('vision');
  const [prompt, setPrompt] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [useHistory, setUseHistory] = useState(true);
  const [useNotes, setUseNotes] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteError, setNoteError] = useState('');
  const [notes, setNotes] = useState<string[]>(() => {
    try { return parseOpenAiNotes(window.localStorage.getItem(OPENAI_MEMORY_KEY)); }
    catch { return []; }
  });
  const request = useRef<AbortController | null>(null);
  const fileMode = mode === 'vision' || mode === 'transcribe' || mode === 'document';
  const saveNotes = (updated: string[]) => {
    try {
      if (updated.length) window.localStorage.setItem(OPENAI_MEMORY_KEY, JSON.stringify(updated));
      else window.localStorage.removeItem(OPENAI_MEMORY_KEY);
      setNotes(updated);
      setNoteError('');
      return true;
    } catch {
      setNoteError('Nie można zmienić pamięci w tej przeglądarce.');
      return false;
    }
  };

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void shieldFetch('/api/chat/openai/status', { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Nie udało się sprawdzić konfiguracji OpenAI.');
        const data = await response.json();
        if (!controller.signal.aborted) setStatus(data);
      })
      .catch(() => { if (!controller.signal.aborted) setError('Nie udało się sprawdzić konfiguracji OpenAI.'); });
    return () => controller.abort();
  }, [open]);
  useEffect(() => () => request.current?.abort(), []);

  const run = async (event: React.FormEvent) => {
    event.preventDefault();
    if (request.current || !status?.configured || status.locked || (fileMode && !file)) return;
    setBusy(true); setError(''); setResult(null);
    const controller = new AbortController();
    request.current = controller;
    try {
      const fileData = fileMode && mode !== 'document' && file ? await toDataUrl(file) : undefined;
      const document = mode === 'document' && file ? await file.text() : undefined;
      if (document !== undefined && (document.length > MAX_DOCUMENT_CHARS || !document.trim())) throw new Error('Dokument powinien zawierać do 24 tys. znaków tekstu.');
      const response = await shieldFetch('/api/chat/openai/run', {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, prompt: mode === 'transcribe' ? undefined : prompt, file: fileData, document,
          ...(mode === 'chat' && useHistory ? { history } : {}),
          ...(mode === 'chat' && useNotes ? { notes } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Nie udało się wykonać żądania.');
      if (!controller.signal.aborted) {
        setResult(data);
        if (mode === 'chat' && useHistory && typeof data.text === 'string') {
          setHistory(previous => sanitizeOpenAiHistory([...previous, { question: prompt, answer: data.text }]));
        }
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Błąd połączenia.');
    } finally { request.current = null; setBusy(false); }
  };

  return <details onToggle={event => {
    if (event.currentTarget.open) { setStatus(null); setError(''); }
    setOpen(event.currentTarget.open);
  }} className="rounded-xl border border-zinc-700 bg-[#15181f] p-3 text-sm text-zinc-200">
    <summary className="cursor-pointer font-semibold">OpenAI: obraz, rozmowa, wyszukiwanie i głos</summary>
    {open && <div className="mt-3 space-y-3">
      <p className="text-xs text-zinc-400">To osobny panel. Nic nie jest wysyłane automatycznie z czatu Shadow ani z pulpitu VM. Dopiero przycisk wysyła wybrane dane do OpenAI API, rozliczanego osobno od ChatGPT Plus.</p>
      {!status && !error && <p role="status">Sprawdzam konfigurację hosta…</p>}
      {status?.locked && <p role="status">Blokada sieci lub Air-Gap jest aktywny.</p>}
      {status && !status.configured && <p>OpenAI API nie jest włączone. Wyłącznie z ChatGPT Plus możesz analizować obraz w <a className="underline" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT</a> lub w zalogowanym terminalu Codex: <code>codex --image obraz.png</code>.</p>}
      {status?.configured && !status.locked && <form className="space-y-3" onSubmit={run}>
        <label className="block">Funkcja <select className="ml-2 bg-zinc-900 p-2" value={mode} disabled={busy} onChange={event => {
          setMode(event.target.value as Mode); setPrompt(''); setFile(null); setResult(null); setError('');
        }}>
          {Object.entries(labels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></label>
        {mode !== 'transcribe' && <label className="block">{mode === 'vision' ? 'Pytanie o obraz (opcjonalne)' : mode === 'document' ? 'Pytanie o dokument (opcjonalne)' : 'Treść'}
          <textarea className="mt-1 block w-full rounded border border-zinc-700 bg-zinc-900 p-2" rows={2} value={prompt} required={mode !== 'vision' && mode !== 'document'} maxLength={mode === 'speech' ? 4000 : 8000} disabled={busy} onChange={event => setPrompt(event.target.value)} />
        </label>}
        {fileMode && <label className="block">{mode === 'vision' ? 'Obraz PNG, JPEG lub WebP (do 5 MiB)' : mode === 'document' ? 'Dokument tekstowy TXT, MD, CSV lub JSON (do 24 tys. znaków)' : 'Nagranie MP3, WAV, M4A lub WebM (do 5 MiB)'}
          <input key={mode} className="mt-1 block w-full" type="file" required disabled={busy} accept={mode === 'vision' ? '.png,.jpeg,.jpg,.webp' : mode === 'document' ? '.txt,.md,.csv,.json' : '.mp3,.wav,.m4a,.webm'} onChange={event => {
            const picked = event.target.files?.[0] ?? null;
            if (picked && mode === 'document' && (!/\.(txt|md|csv|json)$/i.test(picked.name) || picked.size > MAX_DOCUMENT_CHARS * 4)) {
              event.target.value = ''; setFile(null); setError('Wybierz krótki plik TXT, MD, CSV lub JSON.');
            } else if (picked && picked.size > 5 * 1024 * 1024) { event.target.value = ''; setFile(null); setError('Plik przekracza 5 MiB.'); }
            else { setFile(picked); setError(''); }
          }} />
        </label>}
        {mode === 'chat' && <details className="space-y-2 rounded border border-zinc-700 p-2">
          <summary className="cursor-pointer">Pamięć rozmowy i notatki</summary>
          <label className="block"><input type="checkbox" checked={useHistory} disabled={busy} onChange={event => {
            setUseHistory(event.target.checked);
            if (!event.target.checked) { setHistory([]); }
          }} /> Używaj ostatnich odpowiedzi w tej rozmowie ({history.length}/{MAX_TURNS})</label>
          {history.length > 0 && <button className="underline" type="button" disabled={busy} onClick={() => { setHistory([]); setResult(null); }}>Wyczyść kontekst rozmowy</button>}
          <label className="block"><input type="checkbox" checked={useNotes} disabled={busy || !notes.length} onChange={event => setUseNotes(event.target.checked)} /> Dołącz wyświetlone notatki do pytań wysyłanych do OpenAI</label>
          <p className="text-xs text-zinc-400">Historia znika po odświeżeniu. Notatki zostają tylko w tej przeglądarce; nie wpisuj haseł ani kluczy.</p>
          {notes.length > 0 && <ul className="list-disc space-y-1 pl-5">{notes.map(note => <li className="break-words" key={note}>{note} <button type="button" disabled={busy} className="underline" onClick={() => {
            const remaining = notes.filter(item => item !== note);
            if (saveNotes(remaining) && !remaining.length) setUseNotes(false);
          }}>Usuń</button></li>)}</ul>}
          <label className="block">Nowa notatka <input className="ml-1 rounded bg-zinc-900 p-2" value={noteDraft} maxLength={MAX_NOTE_CHARS} disabled={busy || notes.length >= MAX_NOTES} onChange={event => setNoteDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} /></label>
          <button type="button" className="underline" disabled={busy || !noteDraft.trim() || notes.length >= MAX_NOTES} onClick={() => {
            if (saveNotes(normalizeOpenAiNotes([...notes, noteDraft]))) setNoteDraft('');
          }}>Zapisz w przeglądarce</button>
          {noteError && <p role="alert" className="text-rose-300">{noteError}</p>}
        </details>}
        {mode === 'speech' && <p className="text-xs text-zinc-400">Nagranie będzie miało głos syntetyczny.</p>}
        <button type="submit" className="rounded border border-cyan-600 px-3 py-2 disabled:opacity-40" disabled={busy || (fileMode && !file)}>{busy ? 'Przetwarzanie…' : 'Wyślij do OpenAI'}</button>
        {busy && <button className="ml-2 px-2 py-2 underline" type="button" onClick={() => request.current?.abort()}>Anuluj oczekiwanie</button>}
      </form>}
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {result && <div className="space-y-2" aria-live="polite">
        {result.text && <p className="whitespace-pre-wrap break-words">{result.text}</p>}
        {Boolean(result.sources?.length) && <ul className="list-disc space-y-1 pl-5">{result.sources?.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline">{source.title}</a></li>)}</ul>}
        {result.media?.startsWith('data:image/png;base64,') && <><img src={result.media} alt="Obraz wygenerowany przez OpenAI" className="max-h-80 rounded" /><a className="underline" href={result.media} download="openai-obraz.png">Pobierz PNG</a></>}
        {result.media?.startsWith('data:audio/mpeg;base64,') && <><audio controls src={result.media} /><a className="underline" href={result.media} download="openai-glos.mp3">Pobierz MP3</a></>}
      </div>}
    </div>}
  </details>;
}
