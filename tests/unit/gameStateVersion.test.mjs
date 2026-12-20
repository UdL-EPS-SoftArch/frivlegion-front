// Unit tests for optimistic locking of saved progress (src/lib/gameStateVersion.ts, API #62).
// Run with `npm run test:unit`.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  needsLookup,
  resolveSaveTarget,
  isStaleSaveStatus,
  GameStateConflictError,
} from '../../src/lib/gameStateVersion.ts';

const v0 = { selfUri: 'http://localhost:8080/gameStates/7', eTag: '"0"' };
const v3 = { selfUri: 'http://localhost:8080/gameStates/7', eTag: '"3"' };

describe('needsLookup', () => {
  test('only when this tab never looked at the saved state', () => {
    assert.equal(needsLookup(undefined), true);
    assert.equal(needsLookup(null), false);
    assert.equal(needsLookup(v0), false);
  });
});

describe('resolveSaveTarget', () => {
  test('a known version is updated with its own ETag, even if a newer one is stored', () => {
    assert.deepEqual(resolveSaveTarget(v0, v3),
      { kind: 'update', selfUri: v0.selfUri, ifMatch: '"0"' });
    assert.deepEqual(resolveSaveTarget(v0, null),
      { kind: 'update', selfUri: v0.selfUri, ifMatch: '"0"' });
  });

  test('a known version without ETag is updated without If-Match', () => {
    assert.deepEqual(resolveSaveTarget({ selfUri: v0.selfUri, eTag: null }, null),
      { kind: 'update', selfUri: v0.selfUri, ifMatch: null });
  });

  test('a tab that saw no state creates one, or conflicts if another tab created it', () => {
    assert.deepEqual(resolveSaveTarget(null, null), { kind: 'create' });
    assert.deepEqual(resolveSaveTarget(null, v3), { kind: 'conflict' });
  });

  test('a tab that never looked uses what is stored now', () => {
    assert.deepEqual(resolveSaveTarget(undefined, null), { kind: 'create' });
    assert.deepEqual(resolveSaveTarget(undefined, v3),
      { kind: 'update', selfUri: v3.selfUri, ifMatch: '"3"' });
  });
});

describe('isStaleSaveStatus', () => {
  test('409 and 412 mean the save was based on outdated progress', () => {
    assert.equal(isStaleSaveStatus(409), true);
    assert.equal(isStaleSaveStatus(412), true);
    for (const status of [200, 400, 401, 403, 404, 500, undefined]) {
      assert.equal(isStaleSaveStatus(status), false, `status ${status}`);
    }
  });
});

test('GameStateConflictError tells the player to reload', () => {
  const err = new GameStateConflictError();
  assert.equal(err.status, 409);
  assert.match(err.message, /another tab or device/);
  assert.ok(err instanceof Error);
});
