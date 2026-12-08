const PLACEHOLDER = 'closed-account';

/** Every Atlassian account ID a case holds, with the latest time we stored data for it. */
export function accountsIn(c) {
  const seen = new Map();
  const note = (id, at) => {
    if (!id || id === PLACEHOLDER) return;
    const t = at || c.openedAt;
    if (!seen.has(id) || seen.get(id) < t) seen.set(id, t);
  };
  note(c.openedBy, c.openedAt);
  note(c.sweptBy, c.sweptAt);
  note(c.packPostedBy, c.packPostedAt);
  note(c.approval?.by, c.approval?.at);
  (c.accounts || []).forEach((a) => note(a.accountId, c.sweptAt));
  Object.values(c.decisions || {}).forEach((d) => note(d.by, d.at));
  (c.log || []).forEach((l) => note(l.accountId, l.at));
  (c.findings || []).forEach((f) => note(f.accountId, c.sweptAt));
  return seen;
}

/** Replace a closed account everywhere in a case and drop its name. */
export function scrub(c, closed) {
  const json = JSON.stringify(c, (k, v) => (typeof v === 'string' && closed.has(v) ? PLACEHOLDER : v));
  const out = JSON.parse(json);
  (out.accounts || []).forEach((a) => { if (a.accountId === PLACEHOLDER) a.displayName = 'Closed account'; });
  return out;
}

