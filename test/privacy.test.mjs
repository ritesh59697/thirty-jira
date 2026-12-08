import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountsIn, scrub } from '../src/lib/privacy-core.js';

const c = {
  openedBy: 'a1', openedAt: '2026-12-01', sweptBy: 'a2', sweptAt: '2026-12-02',
  accounts: [{ accountId: 's1', displayName: 'Gob' }],
  decisions: { x: { by: 'a2', at: '2026-12-03' } },
  log: [{ accountId: 'a1', at: '2026-12-04' }],
};

test('collects every account with its latest time', () => {
  const m = accountsIn(c);
  assert.deepEqual([...m.keys()].sort(), ['a1', 'a2', 's1']);
  assert.equal(m.get('a1'), '2026-12-04');
});

test('scrub replaces a closed account and its name', () => {
  const out = scrub(c, new Set(['s1', 'a1']));
  assert.equal(out.accounts[0].accountId, 'closed-account');
  assert.equal(out.accounts[0].displayName, 'Closed account');
  assert.equal(out.openedBy, 'closed-account');
  assert.equal(out.sweptBy, 'a2');
  assert.ok(!accountsIn(out).has('a1'));
});
