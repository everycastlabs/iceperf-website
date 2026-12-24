import { test, expect } from './fixtures';

test('the home page and its menu work @phone', async ({ page, isMobile }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'IcePerf' }).first()).toBeVisible();
  if (isMobile) {
    await page.getByRole('button', { name: 'Toggle navigation' }).click();
  }
  await page.getByRole('link', { name: 'Pricing', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Pricing' })).toBeVisible();
});

test('results shows each provider figure with its unit', async ({ page }) => {
  await page.goto('/results');
  await expect(page.getByRole('heading', { name: 'TURN Throughput' })).toBeVisible();
  await expect(page.getByText('in megabits per second')).toBeVisible();

  const table = page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'udp (Mbit/s)' }) });
  const cloudflare = table.getByRole('row').filter({ hasText: 'Cloudflare' });
  // Figures are cut to one decimal place, not rounded.
  await expect(cloudflare).toContainText('38.2');
  await expect(cloudflare).toContainText('136.0');
  await expect(cloudflare).toContainText('137.3');
  await expect(page.getByText('MB/s', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'STUN Response Time' })).toBeVisible();
});

test('results stacks the figures on a phone @phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone layout only');
  await page.goto('/results');
  await expect(page.getByRole('heading', { name: 'TURN Throughput' })).toBeVisible();
  await expect(page.getByRole('table').first()).toBeHidden();
  await expect(page.getByText('38.2').filter({ visible: true })).toBeVisible();
});

test('the providers results page loads', async ({ page }) => {
  await page.goto('/providers/results');
  await expect(page.getByRole('heading', { name: 'TURN Throughput' })).toBeVisible();
});

test('a provider page shows figures, trends and a single test @phone', async ({ page }) => {
  await page.goto('/providers/cloudflare');
  await expect(page.getByRole('heading', { name: 'Cloudflare', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: '4.2 ms' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: '38.7 ms' }).first()).toBeVisible();
  // Trend lines drawn from the last 7 days.
  const comparison = page.getByText('Average TURN Latency - protocol comparison');
  await expect(comparison).toBeVisible();
  await expect(comparison.locator('..').locator('.recharts-line-curve')).toHaveCount(3);

  await expect(page.getByRole('heading', { name: 'Throughput during a single test' })).toBeVisible();
  const runs = page.getByRole('combobox').getByRole('option');
  await expect(runs).toHaveCount(3);
  await expect(runs.first()).toHaveText(/\d.*\(UDP, TCP, TLS\)/);
  await expect(page.getByText(/^\d+ Mbit\/s$/).first()).toBeAttached();
});

test('a provider page survives a reload of a deep link', async ({ page }) => {
  await page.goto('/providers/cloudflare');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Cloudflare', level: 2 })).toBeVisible();
});
