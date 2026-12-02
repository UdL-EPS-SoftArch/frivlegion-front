import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

When('I open my profile page', async function () {
  await this.page.goto('http://localhost:3000/profile');
  await expect(this.page.getByTestId('account-settings')).toBeVisible();
});

Then('I should see the score saved confirmation', async function () {
  await expect(this.page.getByText(/Score saved/)).toBeVisible();
});

Then(/^I should see the profile section "([^"]*)"$/, async function (title: string) {
  await expect(this.page.getByText(title, { exact: true })).toBeVisible();
});

Then(/^I should see "([^"]*)" in my recently played games$/, async function (gameTitle: string) {
  await expect(
    this.page.getByTestId('recently-played-item').filter({ hasText: gameTitle })
  ).toBeVisible();
});

Then(/^I should see "([^"]*)" in my best scores$/, async function (gameTitle: string) {
  await expect(
    this.page.getByTestId('best-score-item').filter({ hasText: gameTitle })
  ).toBeVisible();
});

When(/^I change my password to "([^"]*)" confirmed as "([^"]*)"$/, async function (password: string, confirmation: string) {
  await this.page.fill('#newPassword', password);
  await this.page.fill('#confirmPassword', confirmation);
  await this.page.getByRole('button', { name: 'Save changes' }).click();
});

Then(/^I should see the profile error "([^"]*)"$/, async function (message: string) {
  await expect(this.page.getByTestId('account-settings')).toContainText(message);
});

Given('I register a new throwaway player', async function () {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  await this.page.goto('http://localhost:3000/register');
  await this.page.fill('#username', `e2e_${suffix}`);
  await this.page.fill('#email', `e2e_${suffix}@example.com`);
  await this.page.fill('#password', 'password123');
  await this.page.click('button[type="submit"]');
});

When('I delete my account', async function () {
  await this.page.getByRole('button', { name: 'Delete account' }).click();
  await this.page.getByRole('button', { name: 'Yes, delete my account' }).click();
});

Then('I should be logged out', async function () {
  await this.page.waitForURL('http://localhost:3000/');
  await expect(this.page.getByRole('link', { name: 'Login', exact: true })).toBeVisible();
});
