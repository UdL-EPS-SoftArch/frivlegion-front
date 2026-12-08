import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

When('I reload the page', async function () {
  await this.page.reload();
});

When('I open the users page', async function () {
  await this.page.goto('http://localhost:3000/users');
});

When('the identity endpoint fails', async function () {
  // Simulate the API failing on GET /identity for the browser (e.g. a 500 or the API being down).
  await this.page.route('**/identity', (route: { fulfill: (r: object) => Promise<void> }) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
  );
});

Then(/^I should see the navigation link "([^"]*)"$/, async function (label: string) {
  await expect(this.page.getByRole('navigation').getByRole('link', { name: label, exact: true })).toBeVisible();
});

Then(/^I should not see the navigation link "([^"]*)"$/, async function (label: string) {
  // Wait for the session check to finish (the navbar shows Login or Logout) before asserting absence.
  const nav = this.page.getByRole('navigation');
  await expect(nav.getByRole('link', { name: 'Login', exact: true }).or(nav.getByRole('button', { name: 'Logout' }))).toBeVisible();
  await expect(nav.getByRole('link', { name: label, exact: true })).toHaveCount(0);
});

Then(/^I should see the users list with "([^"]*)"$/, async function (username: string) {
  await expect(this.page.locator('h1')).toHaveText('Users');
  await expect(this.page.getByRole('main').getByRole('link', { name: username, exact: true })).toBeVisible();
});

Then('I should see the admins only message', async function () {
  const forbidden = this.page.getByTestId('users-forbidden');
  await expect(forbidden).toBeVisible();
  await expect(forbidden).toContainText('Admins only');
});

Then('I should be on the login page', async function () {
  await this.page.waitForURL('**/login');
  await expect(this.page.locator('#username')).toBeVisible();
});

Then('I should see the catalog', async function () {
  await expect(this.page.getByRole('heading', { name: 'Minigame Catalog' })).toBeVisible();
});
