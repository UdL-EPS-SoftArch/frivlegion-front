import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

Given(/^I open the game page for "([^"]*)"$/, async function (gameId: string) {
  await this.page.goto(`http://localhost:3000/games/${encodeURIComponent(gameId)}`);
});

Then('I should see the game leaderboard section', async function () {
  const leaderboard = this.page.getByTestId('game-leaderboard');
  await expect(leaderboard).toBeVisible();
  await expect(leaderboard).toContainText('Top 10 Leaderboard');
});

When(/^the minigame emits a score of (\d+) for "([^"]*)"$/, async function (scoreStr: string, gameId: string) {
  const score = Number(scoreStr);
  await expect(this.page.getByTestId('game-leaderboard')).toBeVisible();
  await this.page.evaluate(
    ({
      targetGameId,
      targetScore,
    }: {
      targetGameId: string;
      targetScore: number;
    }) => {
      window.postMessage(
        {
          type: 'FRIVLEGION_SCORE',
          data: { gameId: targetGameId, score: targetScore },
        },
        window.location.origin
      );
    },
    { targetGameId: gameId, targetScore: score }
  );
});

Then(/^I should see a leaderboard entry for "([^"]*)" with score "([^"]*)" highlighted$/, async function (username: string, score: string) {
  const highlightedRow = this.page
    .locator('[data-testid="leaderboard-row"][data-highlighted="true"]')
    .filter({ hasText: username })
    .filter({ hasText: score })
    .first();
  await expect(highlightedRow).toBeVisible();
});
