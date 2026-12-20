import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { Frame } from 'playwright';
import { getGameFrame } from '../support/game_frame.ts';
import { apiToken, bestScore, myPlayerId, savedPayload } from '../support/player_api.ts';

/**
 * Plays a round through the game's own UI, so the score and state that reach the API are the ones
 * the game sends itself (with its own GAME_ID and payload), not ones the test injects.
 */
const rounds: Record<string, (frame: Frame) => Promise<void>> = {
  // Snake moves on its own and hits a wall within a few seconds: just let it end.
  snake: async () => {},

  // Read each card's hidden face to know the pairs, then match them like a perfect player.
  'memory-match': async (frame) => {
    await expect(frame.locator('.card')).toHaveCount(16);
    const symbols = await frame.locator('.card .card-back').allTextContents();
    const pairs = new Map<string, number[]>();
    symbols.forEach((symbol, index) => pairs.set(symbol, [...(pairs.get(symbol) ?? []), index]));
    for (const [first, second] of pairs.values()) {
      await frame.locator(`.card[data-index="${first}"]`).click();
      await frame.locator(`.card[data-index="${second}"]`).click();
      await expect(frame.locator(`.card[data-index="${second}"]`)).toHaveClass(/matched/);
    }
  },

  // Click the first free cell on each turn until the round ends (win, loss or draw).
  'tic-tac-toe': async (frame) => {
    const overlay = frame.locator('#overlay');
    for (let move = 0; move < 5 && (await overlay.getAttribute('class'))?.includes('hidden'); move++) {
      const free = frame.locator('.cell:not(:disabled):not(.mark-x):not(.mark-o)').first();
      await free.click();
      // Wait for the AI's answer (or the end of the round) before the next move.
      await expect.poll(async () =>
        !(await overlay.getAttribute('class'))?.includes('hidden') ||
        (await frame.locator('.cell:not(:disabled):not(.mark-x):not(.mark-o)').count()) > 0
      ).toBe(true);
    }
  },
};

When(/^I play a full round of "([^"]*)"$/, { timeout: 60000 }, async function (gameId: string) {
  const play = rounds[gameId];
  if (!play) throw new Error(`No way to play ${gameId} in the tests yet`);
  const frame = await getGameFrame(this.page, gameId);
  await play(frame);
  // Every game shows its end-of-round overlay when the round is over.
  await expect(frame.locator('#overlay')).not.toHaveClass(/hidden/, { timeout: 20000 });
});

Then(/^the API should have a score from "([^"]*)" for me$/, { timeout: 30000 }, async function (gameId: string) {
  const playerId = await myPlayerId(await apiToken(this.page));
  await expect.poll(() => bestScore(playerId, gameId), { timeout: 10000 }).not.toBeNull();
});

Then(/^the API should have saved progress from "([^"]*)" for me$/, { timeout: 30000 }, async function (gameId: string) {
  const token = await apiToken(this.page);
  await expect.poll(() => savedPayload(token, gameId), { timeout: 10000 }).not.toBeNull();
});
