import test from 'node:test';
import assert from 'node:assert/strict';
import { redactSensitive } from '../src/utils/pii.js';

test('redacts phones, emails, API keys and PANs', () => {
  const input = 'Call 9876543210, mail a@b.co, key AIzaSyA1234567890abcdef, PAN ABCDE1234F';
  const { text, count } = redactSensitive(input);
  assert.equal(count, 4);
  assert.doesNotMatch(text, /9876543210|a@b\.co|AIza|ABCDE1234F/);
});

test('leaves ordinary numbers alone', () => {
  assert.equal(redactSensitive('Budget 50000, version 2.5, 15/03/2027').count, 0);
});
