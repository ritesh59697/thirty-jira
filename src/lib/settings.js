import { kvs } from '@forge/kvs';
import api, { route } from '@forge/api';
import defaults from '../config/defaults.json';

const SETTINGS_KEY = 'settings';

export async function getSettings() {
  const saved = (await kvs.get(SETTINGS_KEY)) || {};
  return { ...defaults, ...saved, sweep: { ...defaults.sweep, ...(saved.sweep || {}) } };
}

export async function saveSettings(patch) {
  const saved = (await kvs.get(SETTINGS_KEY)) || {};
  const next = { ...saved, ...patch };
  await kvs.set(SETTINGS_KEY, next);
  return getSettings();
}

export function regimeById(settings, id) {
  return settings.regimes.find((r) => r.id === id) || settings.regimes.find((r) => r.id === settings.defaultRegime);
}

/** Groups the account belongs to (names), read as the app so it works from Rovo actions too. */
export async function groupsOf(accountId) {
  const res = await api.asApp().requestJira(route`/rest/api/3/user/groups?accountId=${accountId}`);
  if (!res.ok) return [];
  const body = await res.json();
  return body.map((g) => g.name);
}

/**
 * Sweeps run as the app and see every project, so only the privacy team may run them.
 * Until an admin picks the group, nobody can (the admin page says so).
 */
export async function assertPrivacyTeam(accountId, settings) {
  const s = settings || (await getSettings());
  if (!s.privacyGroup) {
    const err = new Error('Thirty is not set up yet: a Jira admin must choose the privacy team group on the Thirty admin page.');
    err.code = 'NOT_CONFIGURED';
    throw err;
  }
  const groups = await groupsOf(accountId);
  if (!groups.includes(s.privacyGroup)) {
    const err = new Error(`Only members of "${s.privacyGroup}" can work on data requests.`);
    err.code = 'FORBIDDEN';
    throw err;
  }
  return s;
}
