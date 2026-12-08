import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { getSettings, saveSettings, assertPrivacyTeam } from './lib/settings';
import { getCase, view, openCase, sweepCase, decide, extend, approve, postPack, listCases, blockers, packText, markClosed, daysPhrase } from './lib/cases';

const resolver = new Resolver();

const issueKeyOf = (ctx) => ctx.extension?.issue?.key;
const safe = (fn) => async (req) => {
  try {
    return { ok: true, data: await fn(req) };
  } catch (e) {
    return { ok: false, code: e.code || 'ERROR', error: e.message };
  }
};

resolver.define('bootstrap', safe(async ({ context }) => {
  const settings = await getSettings();
  let access = { ok: true };
  try { await assertPrivacyTeam(context.accountId, settings); } catch (e) { access = { ok: false, code: e.code, message: e.message }; }
  const issueKey = issueKeyOf(context);
  const c = issueKey && access.ok ? await getCase(issueKey) : null;
  let issueCreated = null;
  if (issueKey && access.ok && !c) {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}?fields=created,reporter`);
    if (res.ok) {
      const issue = await res.json();
      issueCreated = issue.fields.created;
    }
  }
  return {
    access, issueKey, issueCreated, case: view(c, settings),
    regimes: settings.regimes, defaultRegime: settings.defaultRegime, requestTypes: settings.requestTypes,
  };
}));

const guarded = (fn) => safe(async (req) => {
  await assertPrivacyTeam(req.context.accountId);
  return fn({ ...req.payload, issueKey: issueKeyOf(req.context) || req.payload.issueKey, accountId: req.context.accountId, siteUrl: req.context.siteUrl });
});

resolver.define('openCase', guarded(openCase));
resolver.define('sweep', guarded(sweepCase));
resolver.define('decide', guarded(decide));
resolver.define('extend', guarded(extend));
resolver.define('approve', guarded(approve));
resolver.define('postPack', guarded(postPack));
resolver.define('listCases', guarded(() => listCases()));

/* Admin page (Jira only shows it to Jira admins). */
const adminOnly = (context) => {
  if (context.moduleKey !== 'thirty-admin') throw Object.assign(new Error('Settings can only be changed from the Thirty admin page.'), { code: 'FORBIDDEN' });
};

resolver.define('adminLoad', safe(async ({ context }) => {
  adminOnly(context);
  const settings = await getSettings();
  const res = await api.asApp().requestJira(route`/rest/api/3/groups/picker?maxResults=50`);
  const groups = res.ok ? (await res.json()).groups.map((g) => g.name) : [];
  return { settings, groups };
}));
resolver.define('adminSave', safe(async ({ payload, context }) => {
  adminOnly(context);
  if (Array.isArray(payload.reasons)) payload.reasons = payload.reasons.map((r) => r.trim()).filter(Boolean);
  const allowed = ['privacyGroup', 'regimes', 'defaultRegime', 'reasons', 'dueSoonDays', 'requireSecondApprover', 'sweep'];
  const patch = Object.fromEntries(Object.entries(payload).filter(([k]) => allowed.includes(k)));
  return saveSettings(patch);
}));

export const handler = resolver.getDefinitions();

/* ---------- Workflow validator: the request cannot close until it is truly answered ---------- */

export async function closeGate(event) {
  const issueKey = event.issue?.key;
  const c = issueKey ? await getCase(issueKey) : null;
  if (!c) return { result: true }; // not a data request
  const b = blockers(c, await getSettings());
  return b.length
    ? { result: false, errorMessage: `Thirty: this data request is not answered yet. ${b.join(' ')}` }
    : { result: true };
}

/* Record the close time when the issue reaches a done status. */
export async function onIssueUpdated(event) {
  const items = event.changelog?.items || [];
  if (!items.some((i) => i.field === 'status')) return;
  if (event.issue?.fields?.status?.statusCategory?.key === 'done') await markClosed(event.issue.key);
}

/* ---------- Rovo actions, also exposed as MCP tools ---------- */

const accountOf = (payload, context) => context?.principal?.accountId || payload?.context?.accountId || context?.accountId;
const issueOf = (payload) => payload.issueKey || payload.context?.jira?.issueKey;

async function asAgent(payload, context, fn) {
  try {
    await assertPrivacyTeam(accountOf(payload, context));
    return await fn();
  } catch (e) {
    return `Thirty could not do that: ${e.message}`;
  }
}

export async function listRequests(payload, context) {
  return asAgent(payload, context, async () => {
    const all = await listCases();
    const open = all.filter((c) => c.clock.state !== 'closed');
    if (!open.length) return `No open data requests. ${all.length} closed: ${all.map((c) => c.issueKey).join(', ') || 'none'}.`;
    return open.map((c) => `${c.issueKey}: ${c.type} request (${c.subject}), ${c.clock.state.replace('_', ' ')}, due ${c.clock.dueAt.slice(0, 10)} (${daysPhrase(c.clock)}), ${c.findings} findings, ${c.decided} decided. ${c.blockers.length ? `Blocking close: ${c.blockers.join(' ')}` : 'Ready to close.'}`).join('\n');
  });
}

export async function getRequest(payload, context) {
  return asAgent(payload, context, async () => {
    const key = issueOf(payload);
    const c = key && (await getCase(key));
    if (!c) return `No data request is open on ${key || 'that issue'}.`;
    return packText(c, await getSettings());
  });
}

export async function sweepRequest(payload, context) {
  return asAgent(payload, context, async () => {
    const key = issueOf(payload);
    const v = await sweepCase({ issueKey: key, accountId: accountOf(payload, context) });
    return `Swept ${key}: ${v.stats.findings} findings in ${v.stats.read} issues (${v.stats.candidates} candidates). ${v.notes.length ? `Notes: ${v.notes.join(' ')}` : ''} Decisions are made by people in the Thirty panel on ${key}.`;
  });
}

export async function draftResponse(payload, context) {
  return asAgent(payload, context, async () => {
    const key = issueOf(payload);
    const c = key && (await getCase(key));
    if (!c) return `No data request is open on ${key || 'that issue'}.`;
    return `Use these decided findings to draft the reply to the requester. Only items marked Disclose (or Erase) may be described; never quote withheld items.\n${packText(c, await getSettings())}`;
  });
}

export { reportAccounts } from './lib/privacy';
