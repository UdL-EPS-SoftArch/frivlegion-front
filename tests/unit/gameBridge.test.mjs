// Unit tests for the game bridge (src/lib/gameBridge.ts), run with Node's built-in test runner:
// `npm run test:unit`. Node 24 strips the TypeScript types itself, so no extra tooling is needed.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIDGE_MESSAGES,
  parseBridgeMessage,
  loadStateMessage,
  serializeState,
  parseSavedPayload,
  gameApiUri,
} from '../../src/lib/gameBridge.ts';

const iframeWindow = { name: 'game iframe' };
const context = { expectedOrigin: 'http://localhost:3000', expectedSource: iframeWindow, gameId: 'snake' };
const fromGame = (data, overrides = {}) => ({ origin: context.expectedOrigin, source: iframeWindow, data, ...overrides });

describe('FRIVLEGION_SCORE', () => {
  test('a valid score becomes a score action', () => {
    const msg = fromGame({ type: BRIDGE_MESSAGES.SCORE, data: { gameId: 'snake', score: 950 } });
    assert.deepEqual(parseBridgeMessage(msg, context), { kind: 'score', score: 950 });
  });

  test('accepts scoreValue and numeric strings, and fields at the top level', () => {
    assert.deepEqual(parseBridgeMessage(fromGame({ type: BRIDGE_MESSAGES.SCORE, scoreValue: '12' }), context),
      { kind: 'score', score: 12 });
  });

  test('rejects negative, fractional and non-numeric scores', () => {
    for (const score of [-1, 1.5, 'abc', null, NaN, Infinity]) {
      const action = parseBridgeMessage(fromGame({ type: BRIDGE_MESSAGES.SCORE, data: { score } }), context);
      assert.equal(action.kind, 'ignore', `score ${score} should be ignored`);
    }
  });
});

describe('FRIVLEGION_SAVE_STATE', () => {
  test('a state becomes a saveState action', () => {
    const state = { level: 3, snake: [[1, 2]] };
    const msg = fromGame({ type: BRIDGE_MESSAGES.SAVE_STATE, data: { gameId: 'snake', state } });
    assert.deepEqual(parseBridgeMessage(msg, context), { kind: 'saveState', state });
  });

  test('accepts `payload` as an alias of `state`', () => {
    const msg = fromGame({ type: BRIDGE_MESSAGES.SAVE_STATE, data: { payload: 'raw' } });
    assert.deepEqual(parseBridgeMessage(msg, context), { kind: 'saveState', state: 'raw' });
  });

  test('a message without state is ignored', () => {
    const msg = fromGame({ type: BRIDGE_MESSAGES.SAVE_STATE, data: { gameId: 'snake' } });
    assert.equal(parseBridgeMessage(msg, context).kind, 'ignore');
  });
});

describe('FRIVLEGION_LOAD_STATE', () => {
  test('a request from the game becomes a loadState action', () => {
    assert.deepEqual(parseBridgeMessage(fromGame({ type: BRIDGE_MESSAGES.LOAD_STATE }), context), { kind: 'loadState' });
  });

  test('the message sent to the game has the shape the SDK reads', () => {
    assert.deepEqual(loadStateMessage({ level: 2 }), { type: 'FRIVLEGION_LOAD_STATE', data: { state: { level: 2 } } });
  });
});

describe('security checks', () => {
  const score = { type: BRIDGE_MESSAGES.SCORE, data: { score: 10 } };

  test('ignores messages from another origin', () => {
    assert.equal(parseBridgeMessage(fromGame(score, { origin: 'https://evil.example' }), context).kind, 'ignore');
  });

  test('ignores same-origin messages that do not come from the game iframe', () => {
    assert.equal(parseBridgeMessage(fromGame(score, { source: { name: 'other window' } }), context).kind, 'ignore');
  });

  test('ignores everything while the iframe window is unknown', () => {
    assert.equal(parseBridgeMessage(fromGame(score), { ...context, expectedSource: null }).kind, 'ignore');
  });

  test('ignores messages that name another game', () => {
    const msg = fromGame({ type: BRIDGE_MESSAGES.SCORE, data: { gameId: 'memory-match', score: 10 } });
    assert.equal(parseBridgeMessage(msg, context).kind, 'ignore');
  });

  test('ignores non-bridge data and unknown types', () => {
    for (const data of [null, 'text', 42, [], {}, { type: 7 }, { type: 'SOMETHING_ELSE' }]) {
      assert.equal(parseBridgeMessage(fromGame(data), context).kind, 'ignore', JSON.stringify(data));
    }
  });
});

describe('state serialization', () => {
  test('objects are stored as JSON and read back', () => {
    const state = { level: 4, cells: [1, 2, 3] };
    assert.deepEqual(parseSavedPayload(serializeState(state)), state);
  });

  test('strings are stored as they are', () => {
    assert.equal(serializeState('{"a":1}'), '{"a":1}');
  });

  test('an invalid stored payload throws, so the page can show the error', () => {
    assert.throws(() => parseSavedPayload('not json'));
  });
});

describe('gameApiUri', () => {
  const base = 'http://localhost:8080';

  test('uses an absolute self link as it is', () => {
    assert.equal(gameApiUri('http://api.example/games/snake', 'snake', base), 'http://api.example/games/snake');
  });

  test('makes a relative uri absolute', () => {
    assert.equal(gameApiUri('/games/snake', 'snake', base), 'http://localhost:8080/games/snake');
  });

  test('builds it from the id when there is no link', () => {
    assert.equal(gameApiUri(undefined, 'memory match', base + '/'), 'http://localhost:8080/games/memory%20match');
  });
});
