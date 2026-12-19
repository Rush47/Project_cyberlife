import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInitialAlexandriaArchiveState,
  executeAlexandriaSpacetimeDownload,
} from './alexandriaArchive';
import { createInitialVmState } from './vmEngine';

describe('Alexandria Spacetime Archive Simulation & Historical Reconstruction', () => {
  it('initializes in standby mode with honest sci-fi simulation provenance', () => {
    const init = createInitialAlexandriaArchiveState('2026-12-07T12:00:00.000Z');
    assert.equal(init.downloaded, false);
    assert.ok(init.simulationLabel.includes('Symulacja Sci-Fi'));
    assert.equal(init.documents.length, 0);
  });

  it('downloads 7 documented Alexandrian works and builds an interactive archive-reader widget', () => {
    const base = createInitialVmState('2026-12-07T12:00:00.000Z');
    const result = executeAlexandriaSpacetimeDownload(base, '2026-12-07T12:15:00.000Z');
    assert.equal(result.archive.downloaded, true);
    assert.equal(result.archive.documents.length, 7);
    assert.ok(result.archive.totalScrollsIndexed >= 150);
    assert.equal(result.widget.kind, 'archive-reader');
    if (result.widget.kind === 'archive-reader') {
      assert.equal(result.widget.documents.length, 7);
      assert.ok(result.widget.documents.some((d) => d.author.includes('Eratostenes')));
      assert.ok(result.widget.documents.some((d) => d.author.includes('Kallimach')));
    }
  });
});
