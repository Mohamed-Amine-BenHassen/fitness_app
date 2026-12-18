import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SESSIONS, TRAINING_KEYS } from '../src/core/program.js';
import { DEMO_IDS, demoFor } from '../src/core/demos.js';

const root = join(import.meta.dirname, '..');
const programIds = new Set(TRAINING_KEYS.flatMap((key) => SESSIONS[key].exercises.map((e) => e.id)));

test('every exercise in the program has a demo', () => {
  const missing = [...programIds].filter((id) => !demoFor(id));
  assert.deepEqual(missing, []);
});

test('no demo is orphaned from the program', () => {
  assert.deepEqual(DEMO_IDS.filter((id) => !programIds.has(id)), []);
});

test('every demo file exists and is precached for offline use', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  for (const id of DEMO_IDS) {
    const path = demoFor(id);
    assert.ok(existsSync(join(root, path)), `${path} is missing`);
    assert.ok(sw.includes(`'${path}'`), `${path} is not precached`);
  }
});

test('demoFor returns null for an exercise without a demo', () => {
  assert.equal(demoFor('my-custom-exercise'), null);
});
