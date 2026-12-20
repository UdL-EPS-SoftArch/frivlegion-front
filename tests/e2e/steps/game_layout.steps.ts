import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

const gameIframe = (page: import('playwright').Page) => page.locator('iframe[src*="/minigames/"]');

async function iframeHeight(page: import('playwright').Page): Promise<number> {
  return gameIframe(page).evaluate((el) => el.getBoundingClientRect().height);
}

Then(/^the game iframe should be at least (\d+) pixels tall$/, async function (minHeight: string) {
  await expect(gameIframe(this.page)).toBeVisible();
  // An iframe that loses its height falls back to the browser default of 150 px.
  await expect.poll(() => iframeHeight(this.page)).toBeGreaterThanOrEqual(Number(minHeight));
});

When('I switch the game to fullscreen', async function () {
  await expect(gameIframe(this.page)).toBeVisible();
  // A real click: browsers only allow fullscreen from a user gesture.
  await this.page.getByRole('button', { name: 'Fullscreen' }).click();
  await expect.poll(() => this.page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
});

Then('the game iframe should fill the screen height', async function () {
  const screenHeight = await this.page.evaluate(() => window.innerHeight);
  // Everything but the container's own padding and border goes to the game.
  await expect.poll(() => iframeHeight(this.page)).toBeGreaterThanOrEqual(screenHeight - 40);
});
