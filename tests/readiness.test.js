import test from 'node:test';
import assert from 'node:assert/strict';
import { getReadinessGate } from '../src/utils/readiness.js';

const slots = ['Pages', 'Features', 'Content Owner', 'Deadline', 'Budget', 'Definition of Done'];
const full = { clarity_score: 100, items: slots.map((slot) => ({ slot, status: 'Confirmed' })) };
const badge = (a) => getReadinessGate(a).badge;

test('ready only when nothing is left to ask', () => {
  assert.equal(badge(full), 'READY');
  assert.equal(badge({ ...full, items: full.items.slice(1) }), 'CONDITIONAL');
  assert.equal(badge({ ...full, client_questions: [{ priority: 'Blocker' }] }), 'CONDITIONAL');
  assert.equal(badge({ clarity_score: 40 }), 'DRAFT');
});
