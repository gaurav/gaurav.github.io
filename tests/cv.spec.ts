import { expect, test } from '@playwright/test';

const visible = (page: import('@playwright/test').Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) => elements.filter((e) => (e as HTMLElement).offsetParent !== null).length);

test('the CV starts short and shows more at each detail level', async ({ page }) => {
  await page.goto('/cv/');
  await expect(page.getByRole('radio', { name: 'Short' })).toBeChecked();

  const short = await visible(page, '.cv li');
  expect(short).toBeGreaterThan(5);
  expect(await visible(page, '.cv [data-priority="3"]')).toBe(0);
  await expect(page.locator('.role .summary').first()).toBeVisible();

  await page.getByRole('radio', { name: 'Standard' }).check();
  await expect(page).toHaveURL(/detail=2/);
  const standard = await visible(page, '.cv li');
  expect(standard).toBeGreaterThan(short);
  await expect(page.locator('.role .summary').first()).toBeHidden();
  await expect(page.locator('.role .description').first()).toBeVisible();

  await page.getByRole('radio', { name: 'Full' }).check();
  expect(await visible(page, '.cv li')).toBeGreaterThan(standard);
});

test('the detail level and topic can be set from the URL', async ({ page }) => {
  await page.goto('/cv/?detail=3&topic=scala');
  await expect(page.getByRole('radio', { name: 'Full' })).toBeChecked();
  await expect(page.getByRole('combobox')).toHaveValue('scala');
  // Roles with nothing in Scala are hidden; RENCI, where I use it, is not.
  await expect(page.locator('#renci-semantic-web-technologist')).toBeVisible();
  await expect(page.locator('#paper-terminal-software-architect')).toBeHidden();
});

test('without JavaScript the whole CV is shown', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/cv/');
  await expect(page.locator('.cv [data-priority="3"]').first()).toBeVisible();
  await expect(page.locator('.role .description').first()).toBeVisible();
  await context.close();
});

test('the short CV prints on at most three pages', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'page.pdf() is only available in Chromium');
  test.skip(test.info().project.name !== 'chromium', 'paper size does not depend on the viewport');
  await page.goto('/cv/');
  await page.emulateMedia({ media: 'print' });
  const pdf = await page.pdf({ format: 'Letter' });
  // Count page objects in the PDF.
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
  expect(pages).toBeGreaterThan(0);
  expect(pages).toBeLessThanOrEqual(3);
});
