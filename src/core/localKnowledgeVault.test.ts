import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addLocalKnowledgeItem,
  createInitialLocalKnowledgeVaultState,
  isValidSafeRasterImageDataUrl,
  markAllKnowledgeSealedInVault,
  removeLocalKnowledgeItem,
  sanitizeKnowledgeFilename,
  summarizeLocalKnowledgeForAi,
} from './localKnowledgeVault.ts';
import { createInitialVmState } from './vmEngine.ts';
import { synthesizeLinuxVmRhythmReply } from './linuxVmRhythmChat.ts';

describe('LocalKnowledgeVault (Offline Privacy-First Projects, Notes & Photos)', () => {
  it('sanitizes filenames against path traversal and enforces raster-only image allowlist', () => {
    assert.equal(sanitizeKnowledgeFilename('../../etc/passwd'), 'passwd');
    assert.equal(sanitizeKnowledgeFilename('..\\..\\secret\\note?.md'), 'note_.md');

    const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    assert.equal(isValidSafeRasterImageDataUrl(validPng), true);
    assert.equal(
      isValidSafeRasterImageDataUrl('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+'),
      false
    );
    assert.equal(isValidSafeRasterImageDataUrl('javascript:alert(1)'), false);
  });

  it('adds projects, notes, and photos cleanly, deduplicates identical entries, and summarizes context for AI', () => {
    const now = '2026-12-07T11:00:00.000Z';
    const initial = createInitialLocalKnowledgeVaultState(now);

    const noteRes = addLocalKnowledgeItem(
      initial,
      {
        category: 'note',
        title: 'Plan rozwoju Linux_Shadow_SI_VM',
        filename: 'plan_rozwoju.md',
        textContent: '# Plan\n1. Dodaj bezpieczny skarbiec lokalny.\n2. Rozwiń testy.',
      },
      now
    );
    assert.equal(noteRes.ok, true);
    if (!noteRes.ok) return;
    assert.equal(noteRes.state.notesCount, 1);
    assert.equal(noteRes.state.totalItems, 1);

    // Duplicate note deduplicates cleanly
    const dupRes = addLocalKnowledgeItem(
      noteRes.state,
      {
        category: 'note',
        title: 'Plan rozwoju Linux_Shadow_SI_VM',
        filename: 'plan_rozwoju.md',
        textContent: '# Plan\n1. Dodaj bezpieczny skarbiec lokalny.\n2. Rozwiń testy.',
      },
      now
    );
    assert.equal(dupRes.ok, true);
    if (!dupRes.ok) return;
    assert.equal(dupRes.deduplicated, true);
    assert.equal(dupRes.state.totalItems, 1);

    const projRes = addLocalKnowledgeItem(
      dupRes.state,
      {
        category: 'project',
        title: 'Konfiguracja klastra Mitek_1',
        filename: 'cluster.json',
        textContent: '{"nodes":["Mitek_1","Linux_Shadow_SI_VM"]}',
      },
      now
    );
    assert.equal(projRes.ok, true);
    if (!projRes.ok) return;
    assert.equal(projRes.state.projectsCount, 1);

    const photoRes = addLocalKnowledgeItem(
      projRes.state,
      {
        category: 'photo',
        title: 'Schemat stanowiska',
        filename: 'stanowisko.png',
        dataUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      },
      now
    );
    assert.equal(photoRes.ok, true);
    if (!photoRes.ok) return;
    assert.equal(photoRes.state.photosCount, 1);
    assert.equal(photoRes.state.totalItems, 3);

    const svgAttempt = addLocalKnowledgeItem(
      photoRes.state,
      {
        category: 'photo',
        filename: 'evil.svg',
        dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      },
      now
    );
    assert.equal(svgAttempt.ok, false);

    const summary = summarizeLocalKnowledgeForAi(photoRes.state);
    assert.ok(summary.includes('Plan rozwoju Linux_Shadow_SI_VM'));
    assert.ok(summary.includes('cluster.json'));
    assert.ok(summary.includes('Schemat stanowiska'));
    assert.ok(!summary.includes('data:image/png;base64'));

    const sealed = markAllKnowledgeSealedInVault(photoRes.state, now);
    assert.ok(sealed.items.every((i) => i.sealedInVault));

    const removed = removeLocalKnowledgeItem(sealed, projRes.item.id, now);
    assert.equal(removed.removed, true);
    assert.equal(removed.state.projectsCount, 0);
    assert.equal(removed.state.totalItems, 2);
  });

  it('integrates local knowledge materials into Linux_Shadow_SI_VM chat without Google cloud', () => {
    const now = '2026-12-07T11:05:00.000Z';
    const emptyState = createInitialVmState(now);
    const prompt =
      'Przeanalizuj moje lokalnie zaimportowane projekty, notatki i zdjęcia w Skarbcu Materiałów i zaproponuj konkretne usprawnienia systemu Linux_Shadow_SI_VM.';

    const emptyReply = synthesizeLinuxVmRhythmReply(emptyState, prompt, now);
    assert.ok(emptyReply.text.includes('100% lokalnym'));
    assert.ok(emptyReply.text.includes('bez dostępu do chmury Google Drive, Docs ani Tasks'));

    const added = addLocalKnowledgeItem(
      emptyState.localKnowledgeVault,
      {
        category: 'project',
        title: 'Architektura Modułu Rytmu',
        filename: 'rhythm_module.ts',
        textContent: 'export const RHYTHM_COHERENCE_TARGET = 100;',
      },
      now
    );
    assert.equal(added.ok, true);
    if (!added.ok) return;

    const populatedState = {
      ...emptyState,
      localKnowledgeVault: added.state,
    };
    const populatedReply = synthesizeLinuxVmRhythmReply(populatedState, prompt, now);
    assert.ok(populatedReply.text.includes('Architektura Modułu Rytmu'));
    assert.ok(populatedReply.text.includes('rhythm_module.ts'));
    assert.ok(populatedReply.text.includes('QVAULT-2.0'));
  });

  it('parses locally uploaded Google Takeout Keep JSON notes cleanly offline without cloud access', () => {
    const now = '2026-12-07T11:12:00.000Z';
    const initial = createInitialLocalKnowledgeVaultState(now);
    const keepJson = JSON.stringify({
      title: 'Pomysły na Linux_Shadow_SI_VM',
      listContent: [
        { text: 'Lokalny import notatek Takeout', isChecked: true },
        { text: 'Szyfrowanie QVAULT-2.0', isChecked: false },
      ],
      labels: [{ name: 'projekty' }, { name: 'pomysly' }],
      isPinned: true,
    });
    const res = addLocalKnowledgeItem(
      initial,
      {
        filename: 'Pomysly_Keep.json',
        textContent: keepJson,
      },
      now
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    assert.equal(res.item.category, 'note');
    assert.equal(res.item.title, 'Pomysły na Linux_Shadow_SI_VM');
    assert.ok(res.item.textExcerpt?.includes('[x] Lokalny import notatek Takeout'));
    assert.ok(res.item.tags.includes('takeout-lokalnie'));
    assert.ok(res.item.tags.includes('projekty'));
  });
});
