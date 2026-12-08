import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeIdentifier, findOccurrences, adfToText, snippet, mask, jqlString } from '../src/lib/text.js';

test('email matches case-insensitively', () => {
  const id = describeIdentifier('Priya.Customer@Example.com');
  assert.equal(id.kind, 'email');
  assert.equal(findOccurrences('Reply to priya.customer@example.com asap', id).length, 1);
});

test('phone matches across formats and country code', () => {
  const id = describeIdentifier('+91 98450 12345');
  assert.equal(id.kind, 'phone');
  const text = 'call 98450-12345 or (984) 501-2345 tomorrow';
  const hits = findOccurrences(text, id);
  assert.equal(hits.length, 2);
  assert.equal(text.slice(hits[0].start, hits[0].end), '98450-12345');
});

test('name is matched as a phrase', () => {
  const id = describeIdentifier('Asha Rao');
  assert.equal(id.kind, 'name');
  assert.equal(findOccurrences('Customer asha rao wrote in', id).length, 1);
  assert.equal(findOccurrences('Asha and Rao', id).length, 0);
});

test('adf to text keeps comment text and mentions', () => {
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi ' }, { type: 'mention', attrs: { text: '@Sam' } }] }] };
  assert.equal(adfToText(doc).trim(), 'Hi @Sam');
});

test('snippet, mask and jql escaping', () => {
  const s = snippet('aaaa target bbbb', { start: 5, end: 11 }, 2);
  assert.equal(s.match, 'target');
  assert.equal(mask('priya@example.com'), 'pr•••@example.com');
  assert.equal(jqlString('say "hi"'), '"say \\"hi\\""');
});
