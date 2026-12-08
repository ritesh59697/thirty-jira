import api, { route } from '@forge/api';
import { adfToText, describeIdentifier, findOccurrences, snippet, jqlString } from './text';

const FIELDS = ['summary', 'description', 'environment', 'comment', 'reporter', 'assignee', 'creator', 'project', 'issuetype', 'status', 'created', 'updated'];

async function jira(path, init) {
  const res = await api.asApp().requestJira(path, init);
  if (!res.ok) {
    const text = await res.text();
    const err = new Error(`Jira ${res.status}: ${text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

/** Run one JQL and return issue keys. Bad JQL (e.g. a JSM-only field on a Jira-only site) yields [] plus a note. */
async function keysFor(jql, cfg, notes, label) {
  const keys = [];
  let nextPageToken;
  try {
    do {
      const body = { jql, fields: ['summary'], maxResults: cfg.pageSize };
      if (nextPageToken) body.nextPageToken = nextPageToken;
      const page = await jira(route`/rest/api/3/search/jql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      (page.issues || []).forEach((i) => keys.push(i.key));
      nextPageToken = page.nextPageToken;
    } while (nextPageToken && keys.length < cfg.maxIssues);
  } catch (e) {
    notes.push(`${label}: skipped (${e.status === 400 ? 'not available on this site' : e.message})`);
  }
  return keys;
}

async function accountsFor(ident) {
  if (ident.kind !== 'email' && ident.kind !== 'name') return [];
  try {
    const users = await jira(route`/rest/api/3/user/search?query=${ident.value}&maxResults=10`);
    return users
      .filter((u) => (ident.kind === 'email' ? (u.emailAddress || '').toLowerCase() === ident.value.toLowerCase() || users.length === 1 : (u.displayName || '').toLowerCase() === ident.value.toLowerCase()))
      .map((u) => ({ accountId: u.accountId, displayName: u.displayName, accountType: u.accountType }));
  } catch {
    return [];
  }
}

async function loadIssues(keys) {
  const out = [];
  for (let i = 0; i < keys.length; i += 50) {
    const chunk = keys.slice(i, i + 50);
    const page = await jira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jql: `key in (${chunk.join(',')})`, fields: FIELDS, maxResults: 50 }),
    });
    out.push(...(page.issues || []));
  }
  // Search can truncate comments; fetch the rest where needed.
  for (const issue of out) {
    const c = issue.fields.comment;
    if (c && c.total > (c.comments || []).length) {
      const all = await jira(route`/rest/api/3/issue/${issue.key}/comment?maxResults=5000`);
      issue.fields.comment = { ...c, comments: all.comments };
    }
  }
  return out;
}

/**
 * The sweep.
 * Stage 1 (recall): JQL text search for every identifier, plus account-role queries for any matching Jira account.
 * Stage 2 (verify): read each candidate and find the exact location (summary, description, environment, comment N).
 * Candidates JQL found but we could not place stay in the list as "indexed elsewhere", never silently dropped.
 */
export async function runSweep({ caseIssueKey, identifiers, cfg }) {
  const idents = identifiers.map(describeIdentifier).filter(Boolean);
  const notes = [];
  const recall = new Map(); // key -> Set of reasons
  const add = (keys, why) => keys.forEach((k) => {
    if (k === caseIssueKey) return;
    if (!recall.has(k)) recall.set(k, new Set());
    recall.get(k).add(why);
  });

  const accounts = [];
  for (const ident of idents) {
    add(await keysFor(`text ~ ${jqlString(`"${ident.value}"`)}`, cfg, notes, `Text search for ${ident.kind}`), `text:${ident.value}`);
    if (ident.kind === 'phone' && ident.digits && ident.digits !== ident.value) {
      add(await keysFor(`text ~ ${jqlString(ident.digits)}`, cfg, notes, 'Digits-only phone search'), `text:${ident.value}`);
    }
    for (const acc of await accountsFor(ident)) {
      if (accounts.find((a) => a.accountId === acc.accountId)) continue;
      accounts.push(acc);
      const id = jqlString(acc.accountId);
      add(await keysFor(`reporter = ${id} OR assignee = ${id} OR creator = ${id}`, cfg, notes, 'Account roles'), `account:${acc.accountId}`);
      add(await keysFor(`"Request participants" = ${id}`, cfg, notes, 'JSM request participants'), `participant:${acc.accountId}`);
      add(await keysFor(`watcher = ${id}`, cfg, notes, 'Watchers'), `watcher:${acc.accountId}`);
    }
  }

  const keys = [...recall.keys()].slice(0, cfg.maxIssues);
  if (recall.size > cfg.maxIssues) notes.push(`Recall found ${recall.size} issues; only the first ${cfg.maxIssues} were read. Raise the limit on the admin page.`);
  const issues = await loadIssues(keys);

  const findings = [];
  const accountIds = new Set(accounts.map((a) => a.accountId));
  for (const issue of issues) {
    const f = issue.fields;
    const base = {
      issueKey: issue.key,
      issueSummary: f.summary,
      project: f.project?.name,
      issueType: f.issuetype?.name,
      status: f.status?.name,
      recall: [...(recall.get(issue.key) || [])].map((r) => r.split(':')[0]),
    };
    let placed = false;
    const locations = [
      { location: 'summary', label: 'Summary', text: f.summary || '', at: f.updated },
      { location: 'description', label: 'Description', text: adfToText(f.description), at: f.updated },
      { location: 'environment', label: 'Environment', text: adfToText(f.environment), at: f.updated },
      ...((f.comment?.comments) || []).map((c, i) => ({
        location: 'comment', commentId: c.id, label: `Comment ${i + 1} by ${c.author?.displayName || 'unknown'}`,
        text: adfToText(c.body), at: c.created, internal: (c.jsdPublic === false),
      })),
    ];
    for (const loc of locations) {
      const matched = [];
      let first = null;
      for (const ident of idents) {
        const hits = findOccurrences(loc.text, ident);
        if (hits.length) { matched.push(ident.value); first = first || hits[0]; }
      }
      if (!matched.length) continue;
      placed = true;
      findings.push({
        ...base,
        id: `${issue.key}|${loc.location}|${loc.commentId || ''}`,
        location: loc.location,
        commentId: loc.commentId || null,
        where: loc.label,
        at: loc.at,
        internal: !!loc.internal,
        matched,
        excerpt: snippet(loc.text, first, cfg.snippetRadius),
        verified: true,
      });
    }
    const roles = [['reporter', f.reporter], ['assignee', f.assignee], ['creator', f.creator]]
      .filter(([, u]) => u && accountIds.has(u.accountId)).map(([r]) => r);
    if (roles.length) {
      placed = true;
      findings.push({
        ...base, id: `${issue.key}|role|`, location: 'role', commentId: null,
        where: `Person on the issue (${roles.join(', ')})`, at: f.created, matched: roles, excerpt: null, verified: true,
      });
    }
    if (!placed) {
      findings.push({
        ...base, id: `${issue.key}|indexed|`, location: 'indexed', commentId: null,
        where: 'Indexed elsewhere (custom field, attachment or watcher list): open the issue to check',
        at: f.updated, matched: [], excerpt: null, verified: false,
      });
    }
  }

  return {
    findings: findings.slice(0, cfg.maxFindings),
    accounts,
    notes,
    stats: { candidates: recall.size, read: issues.length, findings: findings.length },
  };
}
