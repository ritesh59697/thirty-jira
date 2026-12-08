import { kvs, WhereConditions } from '@forge/kvs';
import api, { route } from '@forge/api';
import { getSettings, regimeById } from './settings';
import { runSweep } from './sweep';
import { mask } from './text';

const DAY = 24 * 60 * 60 * 1000;
const key = (issueKey) => `case:${issueKey}`;
const fingerprint = (ids) => ids.map((s) => s.trim().toLowerCase()).filter(Boolean).sort().join('\n');

export const getCase = (issueKey) => kvs.get(key(issueKey));

async function put(c) {
  await kvs.set(key(c.issueKey), c);
  return c;
}

function log(c, accountId, action, detail) {
  c.log = [{ at: new Date().toISOString(), accountId, action, detail: detail || '' }, ...(c.log || [])];
}

/** Deadline maths. Calendar days from the date the request was received. */
export function clock(c, settings) {
  const regime = regimeById(settings, c.regimeId);
  const days = regime.days + (c.extended ? regime.extensionDays : 0);
  const received = new Date(c.receivedAt).getTime();
  const due = received + days * DAY;
  const now = Date.now();
  const left = Math.ceil((due - now) / DAY);
  const elapsed = Math.min(1, Math.max(0, (now - received) / (days * DAY)));
  let state = 'on_track';
  if (c.closedAt) state = 'closed';
  else if (left < 0) state = 'overdue';
  else if (left <= settings.dueSoonDays) state = 'due_soon';
  return { regime, days, dueAt: new Date(due).toISOString(), daysLeft: left, elapsed, state, canExtend: !c.extended && regime.extensionDays > 0 && !c.closedAt };
}

/** What still blocks closing. The workflow validator and the UI both use this list. */
export function blockers(c, settings) {
  const out = [];
  if (!c) return out;
  if (!c.sweptAt) out.push('Search Jira for the person.');
  else if (c.sweptFingerprint !== fingerprint(c.identifiers)) out.push('Identifiers changed since the last search: search again.');
  const options = settings.decisions[c.type] || [];
  const undecided = (c.findings || []).filter((f) => !c.decisions?.[f.id]);
  if (undecided.length) out.push(`${undecided.length} finding${undecided.length === 1 ? '' : 's'} still need a decision.`);
  const missingReason = Object.values(c.decisions || {}).filter((d) => options.find((o) => o.id === d.decision)?.needsReason && !d.reason);
  if (missingReason.length) out.push(`${missingReason.length} withheld item${missingReason.length === 1 ? '' : 's'} need a reason.`);
  if (!c.packPostedAt) out.push('Post the response pack.');
  else if (c.decidedAt && c.decidedAt > c.packPostedAt) out.push('Decisions changed since the last pack: post it again.');
  if (settings.requireSecondApprover) {
    if (!c.approval || c.approval.at < (c.packPostedAt || '')) out.push('A second person must approve the pack.');
  }
  return out;
}

/** Plain words for the clock, e.g. "6 days overdue". */
export function daysPhrase(k) {
  if (k.state === 'closed') return 'closed';
  if (k.daysLeft < 0) return `${-k.daysLeft} day${k.daysLeft === -1 ? '' : 's'} overdue`;
  if (k.daysLeft === 0) return 'due today';
  return `${k.daysLeft} day${k.daysLeft === 1 ? '' : 's'} left`;
}

/** The path to Done as ordered steps; the first one not done is the next thing to do. */
export function steps(c, settings) {
  if (!c) return [];
  const options = settings.decisions[c.type] || [];
  const swept = !!c.sweptAt && c.sweptFingerprint === fingerprint(c.identifiers);
  const total = (c.findings || []).length;
  const undecided = (c.findings || []).filter((f) => !c.decisions?.[f.id]).length;
  const missingReason = Object.values(c.decisions || {}).filter((d) => options.find((o) => o.id === d.decision)?.needsReason && !d.reason).length;
  const packFresh = !!c.packPostedAt && !(c.decidedAt && c.decidedAt > c.packPostedAt);
  const out = [
    { id: 'sweep', label: 'Find the person in Jira', done: swept,
      detail: !c.sweptAt ? 'Not run yet' : swept ? `${total} finding${total === 1 ? '' : 's'} in ${c.stats?.read ?? 0} issues` : 'Identifiers changed, search again' },
    { id: 'decide', label: 'Decide on every finding', done: swept && !undecided && !missingReason,
      detail: !c.sweptAt ? 'After the search' : undecided ? `${undecided} of ${total} left` : missingReason ? `${missingReason} need a reason` : total ? 'All decided' : 'Nothing to decide' },
    { id: 'pack', label: 'Post the response pack', done: packFresh,
      detail: !c.packPostedAt ? 'Not posted' : packFresh ? 'Posted' : 'Decisions changed, post it again' },
  ];
  if (settings.requireSecondApprover) {
    const ok = !!c.approval && c.approval.at >= (c.packPostedAt || '');
    out.push({ id: 'approve', label: 'Second person approves', done: ok, detail: ok ? 'Approved' : c.packPostedAt ? 'Someone other than the poster approves' : 'After the pack' });
  }
  return out;
}

export function view(c, settings) {
  if (!c) return null;
  return { ...c, clock: clock(c, settings), blockers: blockers(c, settings), steps: steps(c, settings), decisionOptions: settings.decisions[c.type], reasons: settings.reasons };
}

export async function openCase({ issueKey, accountId, identifiers, type, regimeId, receivedAt }) {
  const settings = await getSettings();
  const existing = await getCase(issueKey);
  const ids = (identifiers || []).map((s) => String(s).trim()).filter(Boolean);
  if (!ids.length) throw new Error('Add at least one identifier (email, phone, name or customer ID).');
  const c = existing || { issueKey, openedAt: new Date().toISOString(), openedBy: accountId, findings: [], decisions: {}, log: [] };
  Object.assign(c, { identifiers: ids, type, regimeId: regimeById(settings, regimeId).id, receivedAt: receivedAt || c.receivedAt || new Date().toISOString() });
  log(c, accountId, existing ? 'updated' : 'opened', `${ids.length} identifier${ids.length === 1 ? '' : 's'} · ${type} · ${regimeById(settings, regimeId).label}`);
  return view(await put(c), settings);
}

export async function sweepCase({ issueKey, accountId }) {
  const settings = await getSettings();
  const c = await getCase(issueKey);
  if (!c) throw new Error(`No data request is open on ${issueKey}.`);
  const result = await runSweep({ caseIssueKey: issueKey, identifiers: c.identifiers, cfg: settings.sweep });
  // Keep decisions for findings that still exist.
  const still = new Set(result.findings.map((f) => f.id));
  c.decisions = Object.fromEntries(Object.entries(c.decisions || {}).filter(([id]) => still.has(id)));
  Object.assign(c, {
    findings: result.findings, accounts: result.accounts, notes: result.notes, stats: result.stats,
    sweptAt: new Date().toISOString(), sweptBy: accountId, sweptFingerprint: fingerprint(c.identifiers),
  });
  log(c, accountId, 'swept', `${result.stats.findings} findings in ${result.stats.read} issues`);
  return view(await put(c), settings);
}

export async function decide({ issueKey, accountId, findingIds, decision, reason }) {
  const settings = await getSettings();
  const c = await getCase(issueKey);
  const option = (settings.decisions[c.type] || []).find((o) => o.id === decision);
  if (!option) throw new Error('Unknown decision.');
  if (option.needsReason && !reason) throw new Error(`"${option.label}" needs a reason.`);
  const at = new Date().toISOString();
  for (const id of findingIds) c.decisions[id] = { decision, reason: option.needsReason ? reason : null, by: accountId, at };
  c.decidedAt = at;
  log(c, accountId, 'decided', `${findingIds.length} × ${option.label}${reason ? ` (${reason})` : ''}`);
  return view(await put(c), settings);
}

export async function extend({ issueKey, accountId, note }) {
  const settings = await getSettings();
  const c = await getCase(issueKey);
  if (!clock(c, settings).canExtend) throw new Error('This regime allows no (further) extension.');
  c.extended = true;
  log(c, accountId, 'extended', note || '');
  return view(await put(c), settings);
}

export async function approve({ issueKey, accountId }) {
  const settings = await getSettings();
  const c = await getCase(issueKey);
  if (!c.packPostedAt) throw new Error('Post the response pack before approving.');
  if (settings.requireSecondApprover && (accountId === c.sweptBy || accountId === c.packPostedBy)) {
    throw new Error('A second person must approve: you ran the search or posted the pack.');
  }
  c.approval = { by: accountId, at: new Date().toISOString() };
  log(c, accountId, 'approved', '');
  return view(await put(c), settings);
}

export async function markClosed(issueKey) {
  const c = await getCase(issueKey);
  if (!c || c.closedAt) return;
  c.closedAt = new Date().toISOString();
  log(c, 'workflow', 'closed', 'Issue moved to a done status');
  await put(c);
}

/** All cases, newest first, for the register page and the agent. */
export async function allCases() {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith('case:')).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany();
    page.results.forEach((r) => out.push(r.value));
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

export async function saveCase(c) {
  return put(c);
}

export async function listCases() {
  const settings = await getSettings();
  const out = await allCases();
  return out.map((c) => {
    const decided = Object.keys(c.decisions || {}).length;
    return {
      issueKey: c.issueKey, type: c.type, subject: mask(c.identifiers?.[0]), identifierCount: c.identifiers?.length || 0,
      receivedAt: c.receivedAt, findings: (c.findings || []).length, decided, sweptAt: c.sweptAt || null,
      clock: clock(c, settings), blockers: blockers(c, settings), steps: steps(c, settings),
    };
  }).sort((a, b) => (a.clock.state === 'closed') - (b.clock.state === 'closed') || a.clock.dueAt.localeCompare(b.clock.dueAt));
}

/* ---------- Response pack (ADF), posted as an internal comment ---------- */

const t = (text, marks) => ({ type: 'text', text, ...(marks ? { marks } : {}) });
const p = (...content) => ({ type: 'paragraph', content });
const cell = (content, header) => ({ type: header ? 'tableHeader' : 'tableCell', content: [p(...content)] });

export function buildPack(c, settings, siteUrl) {
  const k = clock(c, settings);
  const label = (id) => (settings.decisions[c.type] || []).find((o) => o.id === id)?.label || id;
  const groups = {};
  for (const f of c.findings) {
    const d = c.decisions[f.id];
    const g = d ? d.decision : 'undecided';
    (groups[g] = groups[g] || []).push({ f, d });
  }
  const content = [
    { type: 'heading', attrs: { level: 3 }, content: [t(`Thirty · response pack · ${c.type === 'erasure' ? 'erasure' : 'access'} request`)] },
    p(t(`Regime: ${k.regime.label}. Received ${c.receivedAt.slice(0, 10)}, due ${k.dueAt.slice(0, 10)}${c.extended ? ' (extended)' : ''}. Sweep ${c.sweptAt?.slice(0, 16).replace('T', ' ')} UTC: ${c.stats?.findings ?? 0} findings in ${c.stats?.read ?? 0} issues.`)),
  ];
  for (const [g, items] of Object.entries(groups)) {
    content.push({ type: 'heading', attrs: { level: 4 }, content: [t(`${g === 'undecided' ? 'Undecided' : label(g)} (${items.length})`)] });
    content.push({
      type: 'table', attrs: { isNumberColumnEnabled: false, layout: 'default' },
      content: [
        { type: 'tableRow', content: [cell([t('Issue')], true), cell([t('Where')], true), cell([t('Excerpt / reason')], true)] },
        ...items.map(({ f, d }) => ({
          type: 'tableRow',
          content: [
            cell([t(f.issueKey, siteUrl ? [{ type: 'link', attrs: { href: `${siteUrl}/browse/${f.issueKey}` } }] : undefined)]),
            cell([t(f.where)]),
            cell([t(d?.reason ? `Reason: ${d.reason}` : f.excerpt ? `${f.excerpt.before}${f.excerpt.match}${f.excerpt.after}` : '—')]),
          ],
        })),
      ],
    });
  }
  if (c.type === 'erasure' && groups.erase?.length) {
    content.push({ type: 'panel', attrs: { panelType: 'warning' }, content: [p(t('Jira keeps earlier summary and description text in the issue history. Deleting a comment removes it; editing a field does not erase its history. Record how each item was erased before closing.'))] });
  }
  if (c.notes?.length) content.push(p(t(`Sweep notes: ${c.notes.join(' · ')}`, [{ type: 'em' }])));
  return { type: 'doc', version: 1, content };
}

export async function postPack({ issueKey, accountId, siteUrl }) {
  const settings = await getSettings();
  const c = await getCase(issueKey);
  if (!c.sweptAt) throw new Error('Run a sweep first.');
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ body: buildPack(c, settings, siteUrl), properties: [{ key: 'sd.public.comment', value: { internal: true } }] }),
  });
  if (!res.ok) throw new Error(`Could not post the pack (${res.status}).`);
  const posted = await res.json();
  Object.assign(c, { packPostedAt: new Date().toISOString(), packPostedBy: accountId, packCommentId: posted.id });
  log(c, accountId, 'pack posted', `internal comment ${posted.id}`);
  return view(await put(c), settings);
}

/** Plain-text pack for agents (no personal data beyond what the requester needs to review). */
export function packText(c, settings) {
  const k = clock(c, settings);
  const label = (id) => (settings.decisions[c.type] || []).find((o) => o.id === id)?.label || 'Undecided';
  const status = k.state === 'closed' ? `closed${c.closedAt ? ` on ${c.closedAt.slice(0, 10)}` : ''}` : `${k.state.replace('_', ' ')}, ${daysPhrase(k)}`;
  const counts = {};
  for (const f of c.findings) { const l = label(c.decisions[f.id]?.decision); counts[l] = (counts[l] || 0) + 1; }
  const lines = [
    `${c.issueKey}: ${c.type} request under ${k.regime.label}, due ${k.dueAt.slice(0, 10)}. Status: ${status}.`,
    `${c.findings.length} findings in total: ${Object.entries(counts).map(([l, n]) => `${n} ${l}`).join(', ') || 'none'}.`,
  ];
  for (const f of c.findings) {
    const d = c.decisions[f.id];
    lines.push(`- [${label(d?.decision)}${d?.reason ? `: ${d.reason}` : ''}] ${f.issueKey} · ${f.where}${f.excerpt ? ` · "${f.excerpt.before}${f.excerpt.match}${f.excerpt.after}"` : ''}`);
  }
  const b = blockers(c, settings);
  lines.push(b.length ? `Still blocking close: ${b.join(' ')}` : 'Nothing blocks closing.');
  return lines.join('\n');
}
