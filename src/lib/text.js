/** Atlassian Document Format -> plain text (good enough for matching and snippets). */
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  if (node.type === 'mention') return node.attrs?.text || '';
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'inlineCard' || node.type === 'blockCard') return node.attrs?.url || '';
  const inner = (node.content || []).map(adfToText).join('');
  const block = ['paragraph', 'heading', 'listItem', 'codeBlock', 'blockquote', 'tableRow'];
  return block.includes(node.type) ? `${inner}\n` : inner;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s().-]{7,}$/;

/** Classify one identifier and build the needles we look for. */
export function describeIdentifier(raw) {
  const value = String(raw || '').trim();
  if (!value) return null;
  if (EMAIL.test(value)) return { value, kind: 'email', needles: [value.toLowerCase()] };
  if (PHONE.test(value)) {
    const digits = value.replace(/\D/g, '');
    return { value, kind: 'phone', needles: [digits], digits };
  }
  return { value, kind: value.includes(' ') ? 'name' : 'id', needles: [value.toLowerCase()] };
}

/**
 * Find every occurrence of an identifier in a text.
 * Phones are matched on digits only, so "+91 98450-12345" and "9845012345" both hit.
 */
export function findOccurrences(text, ident) {
  if (!text) return [];
  const hits = [];
  if (ident.kind === 'phone') {
    // Map digit positions back to original string positions.
    const map = [];
    let digits = '';
    for (let i = 0; i < text.length; i += 1) {
      if (/\d/.test(text[i])) { map.push(i); digits += text[i]; }
    }
    const needle = ident.digits;
    const tail = needle.length > 10 ? needle.slice(-10) : needle; // local form without country code
    let from = 0;
    for (;;) {
      const at = digits.indexOf(tail, from);
      if (at < 0) break;
      hits.push({ start: map[at], end: map[at + tail.length - 1] + 1 });
      from = at + tail.length;
    }
    return hits;
  }
  const hay = text.toLowerCase();
  for (const needle of ident.needles) {
    let from = 0;
    for (;;) {
      const at = hay.indexOf(needle, from);
      if (at < 0) break;
      hits.push({ start: at, end: at + needle.length });
      from = at + needle.length;
    }
  }
  return hits;
}

/** A short excerpt around a hit, split so the UI can bold the match. */
export function snippet(text, hit, radius) {
  const a = Math.max(0, hit.start - radius);
  const b = Math.min(text.length, hit.end + radius);
  const clean = (s) => s.replace(/\s+/g, ' ');
  return {
    before: (a > 0 ? '… ' : '') + clean(text.slice(a, hit.start)),
    match: clean(text.slice(hit.start, hit.end)),
    after: clean(text.slice(hit.end, b)) + (b < text.length ? ' …' : ''),
  };
}

/** Mask an identifier for lists that do not need the full value (register page, agents). */
export function mask(value) {
  const v = String(value || '');
  if (v.includes('@')) {
    const [user, domain] = v.split('@');
    return `${user.slice(0, 2)}${'•'.repeat(Math.max(1, user.length - 2))}@${domain}`;
  }
  if (v.length <= 4) return '•'.repeat(v.length);
  return `${v.slice(0, 2)}${'•'.repeat(v.length - 4)}${v.slice(-2)}`;
}

/** JQL string literal (escape backslash and double quote). */
export function jqlString(s) {
  return `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}
