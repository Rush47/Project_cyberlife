import React, { useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Cpu,
  FileCode2,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  isValidSafeRasterImageDataUrl,
  type AddLocalKnowledgeInput,
} from '../core/localKnowledgeVault';
import type { LocalKnowledgeCategory, VmTransmissionState } from '../types/transmission';

interface InfrastructureVaultAndAlexandriaPanelProps {
  state: VmTransmissionState;
  busy?: boolean;
  onDownloadAlexandria: (postToChat?: boolean) => Promise<{ ok: boolean; error?: string }>;
  onEncryptVault: () => Promise<{ ok: boolean; error?: string }>;
  onVerifyVault: () => Promise<{ ok: boolean; error?: string }>;
  onEmergencyAiAction: (
    action: 'prepare' | 'drill' | 'activate_standby' | 'stand_down',
    postToChat?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  onImportKnowledgeItem?: (
    input: AddLocalKnowledgeInput
  ) => Promise<{ ok: boolean; deduplicated?: boolean; error?: string }>;
  onDeleteKnowledgeItem?: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onAskVmChat?: (prompt: string) => void;
  onOpenChat: () => void;
}

export const InfrastructureVaultAndAlexandriaPanel: React.FC<
  InfrastructureVaultAndAlexandriaPanelProps
> = ({
  state,
  busy = false,
  onDownloadAlexandria,
  onEncryptVault,
  onVerifyVault,
  onEmergencyAiAction,
  onImportKnowledgeItem,
  onDeleteKnowledgeItem,
  onAskVmChat,
  onOpenChat,
}) => {
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const [localErr, setLocalErr] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteCategory, setNoteCategory] = useState<Exclude<LocalKnowledgeCategory, 'photo'>>('note');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const alexandria = state.alexandriaArchive;
  const vault = state.cryptoVault;
  const aegis = state.emergencyAiContinuity;
  const knowledgeVault = state.localKnowledgeVault;

  const runAction = async (
    fn: () => Promise<{ ok: boolean; error?: string }>,
    okMsg: string
  ) => {
    setLocalErr(null);
    setLocalMsg(null);
    const res = await fn();
    if (res.ok) {
      setLocalMsg(okMsg);
    } else if (res.error) {
      setLocalErr(res.error);
    }
  };

  const handleLocalFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !onImportKnowledgeItem) return;
    setLocalErr(null);
    setLocalMsg(null);
    let importedCount = 0;
    for (const file of Array.from(files).slice(0, 8)) {
      try {
        if (file.type.startsWith('image/')) {
          if (file.type === 'image/svg+xml') {
            setLocalErr(`Plik SVG (${file.name}) odrzucony ze względów bezpieczeństwa — obsługiwane są wyłącznie obrazy PNG/JPEG/WEBP/GIF.`);
            continue;
          }
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result ?? ''));
            reader.onerror = () => reject(new Error('Błąd odczytu obrazu'));
            reader.readAsDataURL(file);
          });
          const res = await onImportKnowledgeItem({
            category: 'photo',
            title: file.name,
            filename: file.name,
            mimeType: file.type,
            dataUrl,
          });
          if (res.ok) importedCount += 1;
          else if (res.error) setLocalErr(res.error);
        } else {
          const textContent = await file.text();
          const res = await onImportKnowledgeItem({
            title: file.name,
            filename: file.name,
            mimeType: file.type || 'text/plain',
            textContent,
          });
          if (res.ok) importedCount += 1;
          else if (res.error) setLocalErr(res.error);
        }
      } catch {
        setLocalErr(`Nie udało się odczytać pliku ${file.name}.`);
      }
    }
    if (importedCount > 0) {
      setLocalMsg(`Zaimportowano lokalnie ${importedCount} materiał(y) do prywatnego skarbca Linux_Shadow_SI_VM (bez wysyłania do chmury).`);
    }
    e.target.value = '';
  };

  const handleAddNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onImportKnowledgeItem) return;
    const trimmedBody = noteBody.trim();
    if (!trimmedBody) {
      setLocalErr('Wpisz treść notatki lub kodu projektu przed zapisaniem.');
      return;
    }
    const safeTitle = noteTitle.trim() || `Notatka ${new Date().toLocaleTimeString('pl-PL')}`;
    const ext = noteCategory === 'project' ? 'json' : 'md';
    await runAction(
      () =>
        onImportKnowledgeItem({
          category: noteCategory,
          title: safeTitle,
          filename: `${safeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40) || 'wpis'}.${ext}`,
          textContent: trimmedBody,
        }),
      `Zapisano lokalnie (${noteCategory === 'project' ? 'Projekt' : 'Notatka'}): „${safeTitle}”.`
    );
    setNoteTitle('');
    setNoteBody('');
  };

  return (
    <div className="space-y-5">
      {localMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 px-4 py-2.5 text-xs font-mono text-emerald-200 flex items-center justify-between gap-3"
        >
          <span>{localMsg}</span>
          <button
            type="button"
            onClick={onOpenChat}
            className="px-3 py-1 rounded-lg border border-emerald-400/40 text-emerald-100 hover:bg-emerald-500/15 cursor-pointer shrink-0"
          >
            Otwórz Czat VM & AEGIS-2
          </button>
        </div>
      )}
      {localErr && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-950/20 px-4 py-2.5 text-xs font-mono text-rose-200"
        >
          {localErr}
        </div>
      )}

      {/* 1. Biblioteka Aleksandryjska — Sci-Fi Spacetime Transmission Simulation + Verified Historical Reconstruction */}
      <section
        data-testid="alexandria-archive-panel"
        className="rounded-xl border border-slate-800/80 bg-[#0b1019] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-amber-500/30 bg-amber-500/10 flex items-center justify-center shrink-0 mt-0.5">
              <BookOpen className="w-4 h-4 text-amber-300" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="font-display text-base font-semibold text-slate-100 tracking-tight">
                  Biblioteka Aleksandryjska · 48 p.n.e.
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  Symulacja Sci-Fi · Rekonstrukcja Historyczna
                </span>
              </div>
              <p className="text-xs font-mono text-slate-400">
                Nośna: <span className="text-slate-200">{alexandria?.spacetimeCarrier ?? 'Moduł Ziemia (EARTH-MOD-01)'}</span>
                {' · '}
                <span className={alexandria?.downloaded ? 'text-emerald-400 font-medium' : 'text-amber-300'}>
                  {alexandria?.downloaded
                    ? `Pobrano (${alexandria.documents.length} dzieł · ${alexandria.totalScrollsIndexed} zwojów)`
                    : 'Gotowy do transmisji'}
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="alexandria-download-btn"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => onDownloadAlexandria(true),
                  'Pobrano Archiwum Biblioteki Aleksandryjskiej (7 udokumentowanych dzieł) i otwarto czytnik w Czacie VM & AEGIS-2.'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-400 text-slate-950 text-xs font-semibold hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {alexandria?.downloaded ? 'Odśwież i wyślij do czatu' : 'Nawiąż transmisję'}
            </button>
          </div>
        </div>

        {alexandria?.downloaded && alexandria.documents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {alexandria.documents.map((doc) => (
              <div key={doc.id} className="rounded-lg border border-slate-800/90 bg-[#06090f] p-3.5 space-y-1.5 hover:border-slate-700 transition-colors">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="text-amber-300 font-semibold">{doc.catalogCode}</span>
                  <span className="text-slate-500">{doc.era}</span>
                </div>
                <div className="text-xs font-semibold text-slate-100 leading-snug">{doc.title}</div>
                <div className="text-[11px] text-slate-400">{doc.author}</div>
                <p className="text-[11px] text-slate-300/90 leading-relaxed line-clamp-3">{doc.summary}</p>
                <div className="text-[10px] font-mono text-emerald-400/90 pt-0.5 tabular-nums">
                  {doc.historicalStatus} · {doc.scrollCount} zw.
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-lg text-xs font-mono text-slate-400 border border-slate-800/80 bg-[#06090f] px-3.5 py-3">
            Kliknij „Nawiąż transmisję”, aby pobrać zweryfikowany katalog 7 historycznych dzieł szkoły aleksandryjskiej (Kallimach, Eratostenes, Euklides, Archimedes, Arystarch, Heron, Hypatia) i zapisać pakiet w <code>data/alexandria_archive_bundle.json</code>.
          </div>
        )}
      </section>

      {/* 2. Dual AEAD Quantum-Ready Crypto Vault */}
      <section
        data-testid="crypto-vault-panel"
        className="rounded-xl border border-slate-800/80 bg-[#0b1019] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-cyan-500/30 bg-cyan-500/10 flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="font-display text-base font-semibold text-slate-100 tracking-tight">
                  Skarbiec kryptograficzny QVAULT-2.0
                </h3>
                <span
                  className={`text-[11px] font-mono font-medium ${
                    vault?.encrypted && vault.integrityVerified ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {vault?.encrypted && vault.integrityVerified
                    ? 'Zaszyfrowano · Integralność 100%'
                    : 'Oczekuje na szyfrowanie'}
                </span>
              </div>
              <p className="text-xs font-mono text-slate-400">
                Algorytm:{' '}
                <span className="text-slate-300">
                  {vault?.algorithmSuite ?? 'AES-256-GCM + ChaCha20-Poly1305 (Dual AEAD) + HKDF-SHA-512 + HMAC-SHA-512'}
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="vault-encrypt-btn"
              disabled={busy}
              onClick={() =>
                void runAction(
                  onEncryptVault,
                  'Zaszyfrowano projekt i stan infrastruktury podwójnym AEAD (AES-256-GCM + ChaCha20-Poly1305 + HKDF-SHA-512).'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-400 text-slate-950 text-xs font-semibold hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Zaszyfruj projekt i infrastrukturę
            </button>
            <button
              type="button"
              data-testid="vault-verify-btn"
              disabled={busy || !vault?.encrypted}
              onClick={() =>
                void runAction(
                  onVerifyVault,
                  'Zweryfikowano pieczęć HMAC-SHA-512 oraz oba tagi AEAD (AES-256-GCM + ChaCha20-Poly1305) — 100% integralności.'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700/80 bg-[#0d1422] text-slate-200 text-xs font-mono hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Zweryfikuj AEAD
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
          <div className="rounded-lg border border-slate-800/90 bg-[#06090f] p-3">
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Zaindeksowane pliki</div>
            <div className="text-base font-semibold text-slate-100 tabular-nums mt-1">
              {vault?.encryptedFilesCount ?? 0} plików
            </div>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-[#06090f] p-3">
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Rozmiar szyfrogramu</div>
            <div className="text-base font-semibold text-cyan-300 tabular-nums mt-1">
              {vault?.ciphertextBytes ? `${(vault.ciphertextBytes / 1024).toFixed(1)} KB` : '0 KB'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-[#06090f] p-3">
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Korzeń Merkle SHA-512</div>
            <div className="text-xs font-semibold text-emerald-300 truncate mt-1.5">
              {vault?.merkleRootSha512 && vault.merkleRootSha512 !== 'pending'
                ? `${vault.merkleRootSha512.slice(0, 20)}…`
                : 'oczekuje'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-[#06090f] p-3">
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Plik skarbca</div>
            <div className="text-[11px] text-slate-300 truncate mt-1.5">
              {vault?.vaultFilePath ?? 'data/encrypted_vault/project_infrastructure.qvault.enc'}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Audited Break-Glass Emergency Secondary AI Continuity (AEGIS-2) */}
      <section
        data-testid="emergency-ai-panel"
        className="rounded-xl border border-slate-800/80 bg-[#0b1019] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center shrink-0 mt-0.5">
              <Cpu className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="font-display text-base font-semibold text-slate-100 tracking-tight">
                  Drugie AI awaryjne · {aegis?.secondaryAiName ?? 'AEGIS-2 (Continuity AI)'}
                </h3>
                <span className="text-[11px] font-mono text-emerald-400 font-medium">
                  {aegis?.status ?? 'STANDBY_ARMED'}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  · {aegis?.securityPolicy ?? 'AUDITED_BREAK_GLASS_ONLY'}
                </span>
              </div>
              <p className="text-xs font-mono text-slate-400">
                Model bazowy: <span className="text-slate-200">{aegis?.sourceModel ?? 'A97-Omega-Relational-Resonance-V8'}</span>
                {' @ '}
                <span className="text-cyan-300">{aegis?.sourceStation ?? 'orbital_station'}</span>
                {' · '}
                <code>{aegis?.manifestPath ?? 'data/emergency_ai_continuity.json'}</code>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="aegis-drill-btn"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => onEmergencyAiAction('drill', true),
                  'Zakończono Failover Drill AEGIS-2 (orbital_station -> Lucy_01 -> Air-Gap) — 100% gotowości.'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-xs font-semibold hover:bg-emerald-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Activity className="w-3.5 h-3.5" />
              Test przełączenia (Drill)
            </button>
            <button
              type="button"
              data-testid="aegis-activate-btn"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () =>
                    onEmergencyAiAction(
                      aegis?.status === 'ACTIVE_FAILOVER' ? 'stand_down' : 'activate_standby',
                      true
                    ),
                  aegis?.status === 'ACTIVE_FAILOVER'
                    ? 'Przywrócono AEGIS-2 do gorącej rezerwy (STANDBY_ARMED).'
                    : 'Aktywowano awaryjne drugie AI AEGIS-2 w trybie jawnego, audytowanego Break-Glass.'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-200 text-xs font-mono hover:bg-amber-500/20 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {aegis?.status === 'ACTIVE_FAILOVER' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  Powrót do Standby
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Aktywuj Break-Glass
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(aegis?.recoveryTiers ?? []).map((tier) => (
            <div key={tier.tier} className="rounded-lg border border-slate-800/90 bg-[#06090f] p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-emerald-400 font-semibold">TIER {tier.tier}</span>
                <span className="text-cyan-300 tabular-nums">
                  {tier.status} · {tier.latencyTargetMs} ms
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-100">{tier.node}</div>
              <div className="text-[11px] font-mono text-slate-300">{tier.model}</div>
              <p className="text-[11px] text-slate-400">{tier.role}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
          {(aegis?.breakGlassChecklist ?? []).map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2 rounded-lg border border-slate-800/80 bg-[#06090f] px-3 py-2 text-slate-300"
            >
              <CheckCircle2
                className={`w-3.5 h-3.5 shrink-0 ${item.verified ? 'text-emerald-400' : 'text-slate-600'}`}
              />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Offline Local Knowledge Vault (Projects, Notes & Safe Photos — Zero Cloud / No Google OAuth) */}
      <section
        data-testid="local-knowledge-vault-panel"
        className="rounded-xl border border-slate-800/80 bg-[#0b1019] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-cyan-500/30 bg-cyan-500/10 flex items-center justify-center shrink-0 mt-0.5">
              <FileCode2 className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="font-display text-base font-semibold text-slate-100 tracking-tight">
                  Prywatna baza materiałów (Projekty · Notatki · Zdjęcia)
                </h3>
                <span className="text-[11px] font-mono text-emerald-400 font-medium">
                  100% lokalnie · bez chmury Google
                </span>
              </div>
              <p className="text-xs font-mono text-slate-400">
                Indeks:{' '}
                <span className="text-slate-200 font-semibold tabular-nums">
                  {knowledgeVault?.projectsCount ?? 0} projektów · {knowledgeVault?.notesCount ?? 0} notatek ·{' '}
                  {knowledgeVault?.photosCount ?? 0} zdjęć
                </span>{' '}
                (deduplikacja SHA-256 · blokada SVG/XSS · gotowe do szyfrowania QVAULT-2.0)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              data-testid="local-knowledge-file-input"
              type="file"
              multiple
              accept=".md,.txt,.json,.ts,.tsx,.js,.jsx,.py,.yaml,.yml,.conf,.sh,.toml,.csv,image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => void handleLocalFilePick(e)}
              className="hidden"
            />
            {onImportKnowledgeItem && (
              <button
                type="button"
                data-testid="local-knowledge-upload-btn"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-400 text-slate-950 text-xs font-semibold hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Wgraj pliki projektów, notatki lub zdjęcia
              </button>
            )}
            {onAskVmChat && (
              <button
                type="button"
                data-testid="local-knowledge-analyze-chat-btn"
                onClick={() =>
                  onAskVmChat(
                    'Przeanalizuj moje lokalnie zaimportowane projekty, notatki i zdjęcia w Skarbcu Materiałów i zaproponuj konkretne usprawnienia systemu Linux_Shadow_SI_VM.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700/80 bg-[#0d1422] text-slate-200 text-xs font-mono hover:border-cyan-500/50 hover:text-cyan-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                Przeanalizuj w Czacie VM
              </button>
            )}
          </div>
        </div>

        {onImportKnowledgeItem && (
          <form onSubmit={(e) => void handleAddNoteSubmit(e)} className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
            <div className="lg:col-span-3">
              <input
                type="text"
                data-testid="local-knowledge-note-title"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Tytuł notatki lub projektu..."
                maxLength={100}
                className="w-full rounded-lg px-3 py-2 bg-[#06090f] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/80 transition-colors"
              />
            </div>
            <div className="lg:col-span-2">
              <select
                data-testid="local-knowledge-note-category"
                value={noteCategory}
                onChange={(e) =>
                  setNoteCategory(e.target.value === 'project' ? 'project' : 'note')
                }
                className="w-full rounded-lg px-2.5 py-2 bg-[#06090f] border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400/80 transition-colors"
              >
                <option value="note">Notatka (.md)</option>
                <option value="project">Projekt / Kod (.json)</option>
              </select>
            </div>
            <div className="lg:col-span-5">
              <input
                type="text"
                data-testid="local-knowledge-note-body"
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Wpisz treść notatki, pomysłu albo fragment projektu dla Linux_Shadow_SI_VM..."
                className="w-full rounded-lg px-3 py-2 bg-[#06090f] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/80 transition-colors"
              />
            </div>
            <div className="lg:col-span-2">
              <button
                type="submit"
                data-testid="local-knowledge-note-submit"
                disabled={busy}
                className="w-full h-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 border border-cyan-500/40 bg-cyan-500/12 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/20 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Dodaj wpis
              </button>
            </div>
          </form>
        )}

        {(knowledgeVault?.items?.length ?? 0) > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {knowledgeVault!.items.map((item) => (
              <div
                key={item.id}
                data-testid={`local-knowledge-item-${item.id}`}
                className="rounded-lg border border-slate-800/90 bg-[#06090f] p-3.5 flex flex-col justify-between gap-2.5 hover:border-slate-700 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="inline-flex items-center gap-1 text-cyan-400 font-semibold uppercase tracking-wide">
                      {item.category === 'photo' ? (
                        <ImageIcon className="w-3 h-3" />
                      ) : item.category === 'project' ? (
                        <FileCode2 className="w-3 h-3" />
                      ) : (
                        <FileText className="w-3 h-3" />
                      )}
                      {item.category}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {Math.max(1, Math.round(item.sizeBytes / 1024))} KB · {item.sha256.slice(0, 8)}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-100 truncate">{item.title}</div>
                  {item.category === 'photo' &&
                    item.dataUrl &&
                    isValidSafeRasterImageDataUrl(item.dataUrl) && (
                      <img
                        src={item.dataUrl}
                        alt={item.title}
                        className="w-full h-28 rounded-md object-cover border border-slate-800 bg-black"
                      />
                    )}
                  {item.textExcerpt && (
                    <p className="text-[11px] font-mono text-slate-400 line-clamp-3 break-words">
                      {item.textExcerpt}
                    </p>
                  )}
                </div>

                {onDeleteKnowledgeItem && (
                  <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px] font-mono">
                    <span className={item.sealedInVault ? 'text-emerald-400' : 'text-slate-500'}>
                      {item.sealedInVault ? 'QVAULT-2.0 OK' : 'Lokalny indeks'}
                    </span>
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            void runAction(
                              () => onDeleteKnowledgeItem(item.id),
                              `Usunięto materiał „${item.title}”.`
                            );
                          }}
                          className="px-2 py-0.5 rounded bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
                        >
                          Potwierdź
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-0.5 rounded border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                        >
                          Anuluj
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Usuń
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-lg text-xs font-mono text-slate-400 border border-slate-800/80 bg-[#06090f] px-3.5 py-3">
            Dodaj wybrane pliki projektów, własne notatki tekstowe lub zdjęcia z dysku — zostaną zapisane wyłącznie lokalnie i posłużą systemowi <code>Linux_Shadow_SI_VM</code> oraz <code>AEGIS-2</code> do analizy i rozbudowy bez dostępu do chmury Google.
          </div>
        )}
      </section>
    </div>
  );
};
