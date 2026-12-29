import test from 'node:test';
import assert from 'node:assert/strict';
import { effectiveBuffer } from '../src/utils/pricing.js';

test('buffer follows the clarity score unless the user sets one', () => {
  assert.deepEqual([42, 60, 84, 85].map((s) => effectiveBuffer({}, s)), [25, 15, 15, 10]);
  assert.equal(effectiveBuffer({ customBufferPct: 0 }, 42), 0);
  assert.equal(effectiveBuffer({ customBufferPct: null }, 42), 25);
});
