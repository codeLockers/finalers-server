'use strict';

const test = require('node:test');
const assert = require('node:assert');

const createApp = require('../src/app');

// Smoke test for the scaffold. Replace/extend with real endpoint tests.
test('createApp returns an Express application', () => {
  const app = createApp();
  assert.strictEqual(typeof app, 'function');
});