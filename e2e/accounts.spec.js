import { test, expect, respond, signIn } from './fixtures';

test('login sends you to the sign-in service and back here', async ({ page, baseURL }) => {
  let authorize;
  await page.route('https://api.workos.com/user_management/authorize*', (route) => {
    authorize = new URL(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>sign-in page</p>' });
  });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Login' }).last().click();
  await expect(page.getByText('sign-in page')).toBeVisible();

  expect(authorize.searchParams.get('client_id')).toMatch(/^client_/);
  expect(authorize.searchParams.get('redirect_uri')).toBe(baseURL);
  expect(authorize.searchParams.get('code_challenge')).toBeTruthy();
});

test('your network asks you to log in', async ({ page }) => {
  await page.goto('/providers/your-network');
  await expect(page).toHaveURL(/\/login$/);
});

test('pricing cannot be bought signed out', async ({ page }) => {
  await page.goto('/pricing');
  await expect(page.getByText('You need to be logged in')).toBeVisible();
  await page.getByRole('button', { name: 'Select' }).click();
  await expect(page.getByRole('button', { name: 'Go To Checkout' })).toBeDisabled();
});

test('checkout sends the chosen price and follows the link', async ({ page }) => {
  await signIn(page);
  let sent;
  await page.route('https://api.iceperf.com/api/checkout/session', (route) => {
    if (route.request().method() === 'POST') sent = route.request();
    return respond(route, { url: '/payment-status?success=true' });
  });

  await page.goto('/pricing');
  await expect(page.getByText('You need to be logged in')).toBeHidden();
  await page.getByRole('button', { name: 'Select' }).click();
  await page.getByRole('button', { name: 'Go To Checkout' }).click();

  await expect(page.getByText('Your payment was successful')).toBeVisible();
  expect(sent.postDataJSON()).toEqual({ priceId: 'price_test_month' });
  expect(sent.headers().authorization).toMatch(/^Bearer /);
});

test('a subscriber cannot check out again', async ({ page }) => {
  await signIn(page, { subscription: { id: 'sub_test' } });
  await page.goto('/pricing');
  await expect(page.getByText('A subscription is already active')).toBeVisible();
  await page.getByRole('button', { name: 'Select' }).click();
  await expect(page.getByRole('button', { name: 'Go To Checkout' })).toBeDisabled();
});

test('someone who has paid for private testing can add credentials', async ({ page }) => {
  await signIn(page, { entitlements: ['private-turn-credentials'] });
  await page.goto('/results');
  await expect(page.getByRole('link', { name: 'Add Credentials' })).toBeVisible();
});
