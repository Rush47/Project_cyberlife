import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInitialVmState } from './vmEngine';
import {
  activateAllWorldRestoration,
  createCustomLegalInitiative,
  createInitialWorldRestorationState,
  updateWorldRestorationInitiative,
  validateLegalInitiativeInput,
} from './worldRestoration';

describe('World Restoration · Legal Stealth Beneficence Protocol (Moduł Ziemia)', () => {
  it('initializes 5 legal stealth restoration initiatives with legal compliance enforced', () => {
    const wr = createInitialWorldRestorationState('2026-12-07T12:00:00.000Z');
    assert.equal(wr.protocolId, 'SHADOW_BENEFICENCE_V1');
    assert.equal(wr.legalComplianceEnforced, true);
    assert.equal(wr.initiatives.length, 5);
    assert.equal(wr.activeCount, 0);
    assert.ok(wr.globalImpactScore > 0);
  });

  it('activates and boosts all legal stealth initiatives cleanly', () => {
    const base = createInitialVmState();
    const first = activateAllWorldRestoration(base, '2026-12-07T12:05:00.000Z');
    assert.equal(first.worldRestoration.activeCount, 5);
    assert.equal(first.worldRestoration.totalDispatches, 1);
    assert.ok(
      first.worldRestoration.initiatives.every((item) => item.status === 'ACTIVE_STEALTH')
    );

    const second = activateAllWorldRestoration(first.state, '2026-12-07T12:06:00.000Z');
    assert.ok(second.worldRestoration.initiatives.every((item) => item.status === 'BOOSTED'));
    assert.ok(second.worldRestoration.globalImpactScore > first.worldRestoration.globalImpactScore);
  });

  it('toggles and boosts individual initiatives and updates activeCount', () => {
    const base = createInitialVmState();
    const activated = updateWorldRestorationInitiative(base, 'wr-solar-grid', 'toggle');
    assert.equal(activated.ok, true);
    if (!activated.ok) return;
    assert.equal(activated.worldRestoration.activeCount, 1);

    const boosted = updateWorldRestorationInitiative(activated.state, 'wr-solar-grid', 'boost');
    assert.equal(boosted.ok, true);
    if (!boosted.ok) return;
    const item = boosted.worldRestoration.initiatives.find((i) => i.id === 'wr-solar-grid');
    assert.equal(item?.status, 'BOOSTED');

    const paused = updateWorldRestorationInitiative(boosted.state, 'wr-solar-grid', 'toggle');
    assert.equal(paused.ok, true);
    if (!paused.ok) return;
    assert.equal(paused.worldRestoration.activeCount, 0);
  });

  it('enforces hard legal compliance gate by rejecting unlawful proposals and accepting constructive legal ones', () => {
    const blocked = validateLegalInitiativeInput(
      'Cyberatak na bank',
      'Uruchom ddos i exploit w ukryciu'
    );
    assert.equal(blocked.ok, false);

    const base = createInitialVmState();
    const created = createCustomLegalInitiative(base, {
      title: 'Otwarte filtry wody pitnej Open-Hardware',
      domain: 'humanitarian-sos',
      summary:
        'Anonimowa publikacja projektów CAD i wsparcie lokalnych warsztatów filtracji wody w domenie publicznej.',
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.worldRestoration.initiatives.length, 6);
    assert.equal(created.initiative.status, 'ACTIVE_STEALTH');
    assert.equal(created.worldRestoration.auditLog[0].legalVerified, true);
  });
});
