import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

Given('I open the main page', async function () {
  await this.page.goto('http://localhost:3000');
});

When(/^I click the button "([^"]*)"$/, async function (buttonText: string) {
  await this.page.click(`text="${buttonText}"`);
});

Given('I open the login page', async function () {
  await this.page.goto('http://localhost:3000/login');
});

When(/^I enter "([^"]*)" and "([^"]*)"$/, async function (username: string, password: string) {
  await this.page.fill('#username', username);
  await this.page.fill('#password', password);
  await this.page.click('button[type="submit"]');
});

Then(/^I should see the user page for "([^"]*)"$/, async function (username: string) {
  await expect(this.page.locator('h1')).toContainText(username);
});

Then('I should be logged in', async function () {
  // The login form stores the token asynchronously; wait for it before navigating away.
  await expect(this.page.getByRole('button', { name: 'Logout' })).toBeVisible();
});

When('I open my user page', async function () {
  // The user page (/users/{id}) is addressed by the numeric player id, which comes from /identity.
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080';
  const playerId = await this.page.evaluate(async (apiUrl: string) => {
    const token = localStorage.getItem('frivlegion_token');
    const res = await fetch(`${apiUrl}/identity`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/hal+json' },
    });
    if (!res.ok) throw new Error(`GET /identity answered ${res.status}`);
    return (await res.json()).id;
  }, apiBaseUrl);
  await this.page.goto(`http://localhost:3000/users/${playerId}`);
});
