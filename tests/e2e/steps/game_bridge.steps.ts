import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { Page, Request, Route } from 'playwright';
import {
  emitScoreFromGame,
  emitStateFromGame,
  getGameFrame,
  messagesReceivedByGame,
  recordBridgeMessages,
} from '../support/game_frame.ts';

const API = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';
const UNTRUSTED_ORIGIN = 'http://untrusted.example';

/**
 * A random score that cannot disturb other scenarios: leaderboard.feature expects its 950 to stay
 * in the snake top 10, so every score posted here stays below that (1-899). Each check below is
 * scoped to one page or one fresh player, so these values never need to be globally unique.
 */
function harmlessScore(): number {
  return 1 + Math.floor(Math.random() * 899);
}

/** A value to recognise saved progress by. */
function unique(): number {
  return 100000 + Math.floor(Math.random() * 800000);
}

async function apiToken(page: { evaluate: <T>(fn: () => T) => Promise<T> }): Promise<string> {
  const token = await page.evaluate(() => localStorage.getItem('frivlegion_token'));
  if (!token) throw new Error('No session token in the browser');
  return token;
}

/** The logged-in player's saved state for a game, straight from the API (null when none). */
async function savedPayload(token: string, gameId: string): Promise<string | null> {
  const res = await fetch(`${API}/gameStates/search/findMine?gameId=${encodeURIComponent(gameId)}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/hal+json' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`findMine answered ${res.status}`);
  return (await res.json()).payload ?? null;
}

// --- Scores -------------------------------------------------------------------------------------

When(/^the minigame "([^"]*)" emits a unique score$/, async function (gameId: string) {
  this.uniqueScore = harmlessScore();
  await emitScoreFromGame(this.page, gameId, this.uniqueScore);
});

Then(/^the API should store that score as my best on "([^"]*)"$/, { timeout: 30000 }, async function (gameId: string) {
  // The front never sends the player: the API takes it from the JWT. Asking for this player's best
  // score proves both that the score arrived and that it was stored under the right player. The
  // player is new, so its best is this score (snake may also post a 0 at its own game over).
  const token = await apiToken(this.page);
  const identity = await fetch(`${API}/identity`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/hal+json' },
  });
  if (!identity.ok) throw new Error(`GET /identity answered ${identity.status}`);
  const playerId = (await identity.json()).id;
  await expect.poll(async () => {
    const res = await fetch(
      `${API}/scores/search/findFirstByPlayerIdAndGameIdOrderByScoreValueDesc?playerId=${playerId}&gameId=${encodeURIComponent(gameId)}`,
      { headers: { Accept: 'application/hal+json' } }
    );
    if (!res.ok) return `no score yet (${res.status})`;
    return (await res.json()).scoreValue;
  }, { timeout: 8000 }).toBe(this.uniqueScore);
});

// --- Saved state ----------------------------------------------------------------------------------

When('I record the messages the games receive', async function () {
  await recordBridgeMessages(this.page);
});

When(/^the minigame "([^"]*)" has stopped saving on its own$/, { timeout: 30000 }, async function (gameId: string) {
  // Snake starts by itself and, at its first game over (about 2 s later), saves its own state.
  // Wait for that save so it cannot overwrite the state the scenario saves next.
  // Memory Match only saves after the player's moves, so there is nothing to wait for.
  // (Both games have an #overlay element, so decide by game, not by the page's markup.)
  if (gameId !== 'snake') return;
  const frame = await getGameFrame(this.page, gameId);
  await expect(frame.locator('#overlay')).not.toHaveClass(/hidden/, { timeout: 15000 });
  const token = await apiToken(this.page);
  await expect.poll(() => savedPayload(token, gameId), { timeout: 8000 }).not.toBeNull();
});

When(/^the minigame "([^"]*)" saves a unique state$/, { timeout: 30000 }, async function (gameId: string) {
  this.savedState = { marker: `e2e-${unique()}`, bestScore: unique() };
  await emitStateFromGame(this.page, gameId, this.savedState);
  const token = await apiToken(this.page);
  await expect.poll(() => savedPayload(token, gameId), { timeout: 8000 }).toBe(JSON.stringify(this.savedState));
});

Then(/^the minigame "([^"]*)" should receive its saved state$/, { timeout: 30000 }, async function (gameId: string) {
  await expect.poll(async () => {
    const received = await messagesReceivedByGame(this.page, gameId, 'FRIVLEGION_LOAD_STATE');
    return received.map((m) => (m.data as { state?: unknown })?.state);
  }, { timeout: 8000 }).toContainEqual(this.savedState);
});

// --- Untrusted senders ----------------------------------------------------------------------------

When('I watch the score requests', async function () {
  this.postedScores = [] as number[];
  this.page.on('request', (request: Request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/scores') {
      try {
        this.postedScores.push(JSON.parse(request.postData() ?? '{}').scoreValue);
      } catch {
        // not JSON: not a score we care about
      }
    }
  });
});

/** The real game sends a unique score; resolves once its POST /scores has been sent. */
async function sendScoreAndWaitForRequest(page: Page, gameId: string): Promise<void> {
  const value = harmlessScore();
  const posted = page.waitForRequest(
    (request) =>
      request.method() === 'POST' &&
      new URL(request.url()).pathname === '/scores' &&
      request.postData()?.includes(`"scoreValue":${value}`) === true,
    { timeout: 15000 }
  );
  await emitScoreFromGame(page, gameId, value);
  await posted;
}

When(/^the bridge of "([^"]*)" is listening$/, { timeout: 30000 }, async function (gameId: string) {
  // "I open the game page" does not wait for React: a message posted before GameContainer has
  // registered its listener is lost, and the "ignored" check below would pass for nothing.
  // A real score that reaches the API proves the listener is in place.
  await sendScoreAndWaitForRequest(this.page, gameId);
});

When(/^a page from another origin posts a score of (\d+) for "([^"]*)"$/, async function (score: string, gameId: string) {
  // Serve a fake page on another origin and embed it in the game page; it posts to its parent.
  await this.page.route(`${UNTRUSTED_ORIGIN}/**`, (route: Route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<script>
        parent.postMessage({ type: 'FRIVLEGION_SCORE', data: { gameId: ${JSON.stringify(gameId)}, score: ${Number(score)} } }, '*');
        document.title = 'sent';
      </script>`,
    })
  );
  await this.page.evaluate((src: string) => {
    const iframe = document.createElement('iframe');
    iframe.id = 'untrusted-frame';
    iframe.src = src;
    document.body.appendChild(iframe);
  }, `${UNTRUSTED_ORIGIN}/evil.html`);
  const frame = await (await this.page.locator('#untrusted-frame').elementHandle())!.contentFrame();
  await frame!.waitForFunction(() => document.title === 'sent');
});

When(/^the game page itself posts a score of (\d+) for "([^"]*)"$/, async function (score: string, gameId: string) {
  // Same origin as the games, but not sent by the game iframe.
  await this.page.evaluate(({ id, value }: { id: string; value: number }) => {
    window.postMessage({ type: 'FRIVLEGION_SCORE', data: { gameId: id, score: value } }, window.location.origin);
  }, { id: gameId, value: Number(score) });
});

Then(/^the next score from "([^"]*)" reaches the API, but (\d+) never does$/, { timeout: 30000 }, async function (gameId: string, score: string) {
  // Messages to the page are handled in order: once a later score from the real game has been
  // sent, the untrusted one has already been handled, so no fixed wait is needed.
  await sendScoreAndWaitForRequest(this.page, gameId);
  expect(this.postedScores).not.toContain(Number(score));
  await expect(this.page.getByTestId('game-bridge-notice')).toHaveCount(0);
});
