import test from 'node:test';
import assert from 'node:assert/strict';
import { placeholder } from '../src/index.ts';

test('placeholder returns ready', () => {
  assert.equal(placeholder(), 'ready');
});
