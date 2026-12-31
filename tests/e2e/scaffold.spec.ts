import { expect, test } from '@playwright/test';

test('renders the ERP application shell', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'ERP application shell' })).toBeVisible();
});
