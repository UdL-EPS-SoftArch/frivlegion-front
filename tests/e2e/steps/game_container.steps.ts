import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { Route } from 'playwright';

When('the score API fails', async function () {
  // Make POST /scores answer 500 for the browser; the leaderboard reads (GET) still work.
  await this.page.route('**/scores', (route: Route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Score service unavailable"}' })
      : route.continue()
  );
});

Then(/^I should see the game message "([^"]*)"$/, async function (text: string) {
  const notice = this.page.getByTestId('game-bridge-notice');
  await expect(notice).toBeVisible();
  await expect(notice).toHaveAttribute('data-tone', 'info');
  await expect(notice).toContainText(text);
});

Then(/^I should see the game error "([^"]*)"$/, async function (text: string) {
  const notice = this.page.getByTestId('game-bridge-notice');
  await expect(notice).toBeVisible();
  await expect(notice).toHaveAttribute('data-tone', 'error');
  await expect(notice).toContainText(text);
});
