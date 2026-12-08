import { privacy } from '@forge/api';
import { allCases, saveCase } from './cases';
import { accountsIn, scrub } from './privacy-core';

const BATCH = Number(process.env.PRIVACY_BATCH || 90);

/** Scheduled weekly: report stored accounts to Atlassian and erase closed ones. */
export async function reportAccounts() {
  const cases = await allCases();
  const accounts = new Map();
  for (const c of cases) {
    for (const [id, at] of accountsIn(c)) if (!accounts.has(id) || accounts.get(id) < at) accounts.set(id, at);
  }
  const list = [...accounts].map(([accountId, updatedAt]) => ({ accountId, updatedAt }));
  const closed = new Set();
  for (let i = 0; i < list.length; i += BATCH) {
    const updates = (await privacy.reportPersonalData(list.slice(i, i + BATCH))) || [];
    updates.filter((u) => u.status === 'closed').forEach((u) => closed.add(u.accountId));
  }
  if (!closed.size) return { reported: list.length, closed: 0 };
  for (const c of cases) {
    if ([...accountsIn(c).keys()].some((id) => closed.has(id))) await saveCase(scrub(c, closed));
  }
  return { reported: list.length, closed: closed.size };
}
