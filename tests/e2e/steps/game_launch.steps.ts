import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

When(/^I click "Play Now" on the catalog game "([^"]*)"$/, async function (title: string) {
  const card = this.page
    .locator('[data-slot="card"]')
    .filter({ has: this.page.getByText(title, { exact: true }) })
    .first();
  await card.getByRole('link', { name: 'Play Now' }).click();
});

Then(/^I should be on the game page for "([^"]*)"$/, async function (gameId: string) {
  await this.page.waitForURL(`**/games/${gameId}`);
});

Then(/^the game player should load the minigame "([^"]*)"$/, async function (heading: string) {
  // The minigame runs inside the player's iframe; check its own page actually rendered.
  const game = this.page.frameLocator('iframe').first();
  await expect(game.locator('.title').first()).toHaveText(heading);
});
