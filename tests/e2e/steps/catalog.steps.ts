import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

When(/^I search the catalog for "([^"]*)"$/, async function (title: string) {
  const searchInput = this.page.locator('#catalog-search');
  await expect(searchInput).toBeVisible();
  await searchInput.fill(title);
});

When(/^I filter the catalog by category "([^"]*)"$/, async function (category: string) {
  const categorySelect = this.page.locator('#catalog-category');
  await expect(categorySelect).toBeVisible();
  await categorySelect.selectOption(category);
});

Then(/^I should see the game "([^"]*)" in the catalog grid$/, async function (title: string) {
  const card = this.page
    .locator('[data-slot="card"]')
    .filter({ has: this.page.locator('[data-slot="card-title"]', { hasText: title }) })
    .first();
  await expect(card).toBeVisible();
});

Then(/^I should not see the game "([^"]*)" in the catalog grid$/, async function (title: string) {
  const card = this.page
    .locator('[data-slot="card"]')
    .filter({ has: this.page.locator('[data-slot="card-title"]', { hasText: title }) });
  await expect(card).toHaveCount(0);
});

Then(/^I should see the empty catalog message "([^"]*)"$/, async function (message: string) {
  const emptyState = this.page.getByTestId('empty-catalog-state');
  await expect(emptyState).toBeVisible();
  await expect(emptyState).toContainText(message);
});
