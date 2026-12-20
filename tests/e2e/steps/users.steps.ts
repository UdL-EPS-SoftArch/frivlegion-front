import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

Then('I should be on a user page addressed by numeric id', async function () {
  await this.page.waitForURL(/\/users\/\d+$/);
});

When(/^I open the user page "([^"]*)"$/, async function (id: string) {
  await this.page.goto(`http://localhost:3000/users/${encodeURIComponent(id)}`);
});

Then('I should see the user not found message', async function () {
  const notFound = this.page.getByTestId('user-not-found');
  await expect(notFound).toBeVisible();
  await expect(notFound).toContainText('User not found');
});
