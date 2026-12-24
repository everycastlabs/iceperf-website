// Sign-in as it is when built with VITE_AUTH=better-auth.
import { test, expect, respond } from './fixtures';

const remember = (context, baseURL, value) =>
  context.addCookies([{ name: 'better-auth.last_used_login_method', value, url: baseURL }]);

const options = (page) => page.getByRole('main').or(page.locator('#root'));
const badge = (page) => page.getByText('Last used', { exact: true });
const hint = (page) => page.getByText('You last signed in with');
const signInButton = (page) => page.locator('form').getByRole('button', { name: /^Sign in/ });
const api = (page, path, body) => page.route(`https://api.iceperf.com${path}`, (route) => respond(route, body));
const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const TOKEN = `${part({ alg: 'none' })}.${part({ sub: 'u1', exp: 4102444800 })}.unsigned`;

// Nobody signed in, and both social providers set up.
test.beforeEach(async ({ page }) => {
  await api(page, '/api/auth/get-session', null);
  await api(page, '/api/sign-in-methods', { social: ['google', 'github'] });
});

async function signedIn(page, { entitlements = [] } = {}) {
  await api(page, '/api/auth/get-session', { user: { id: 'u1', email: 'tester@example.com', name: 'Test User' }, session: { id: 's1' } });
  await api(page, '/api/auth/token', { token: TOKEN });
  await api(page, '/api/me/entitlements', { entitlements });
  await api(page, '/api/get-customer/u1', { id: 'cus_test' });
  await api(page, '/api/get-active-subscription/cus_test', { subscription: null });
}

test('a first visit suggests nothing', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with GitHub' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in with a passkey' })).toBeVisible();
  await expect(badge(page)).toHaveCount(0);
  await expect(hint(page)).toHaveCount(0);
});

for (const [method, button, sentence] of [
  ['github', /Continue with GitHub/, 'GitHub.'],
  ['passkey', /Sign in with a passkey/, 'a passkey.'],
  ['email', /^Sign in Last used$/, 'your email and password.'],
]) {
  test(`points back to ${method} when that was used last`, async ({ page, context, baseURL }) => {
    await remember(context, baseURL, method);
    await page.goto('/login');
    await expect(hint(page)).toHaveText(`You last signed in with ${sentence}`);
    await expect(badge(page)).toHaveCount(1);
    await expect(page.getByRole('button', { name: button })).toContainText('Last used');
  });
}

test('puts the last used option first', async ({ page, context, baseURL }) => {
  await remember(context, baseURL, 'github');
  await page.goto('/login');
  await expect(badge(page)).toBeVisible();
  const names = await options(page).getByRole('button', { name: /Continue with|passkey|^Sign in$/ }).allTextContents();
  expect(names[0]).toContain('GitHub');
});

test('ignores a method it does not offer', async ({ page, context, baseURL }) => {
  await remember(context, baseURL, 'something-else');
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await expect(badge(page)).toHaveCount(0);
  await expect(hint(page)).toHaveCount(0);
});

test('has no hint when creating an account', async ({ page, context, baseURL }) => {
  await remember(context, baseURL, 'github');
  await page.goto('/login?mode=sign-up');
  await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();
  await expect(badge(page)).toHaveCount(0);
});

for (const elsewhere of ['https://elsewhere.example/', '//elsewhere.example', '/.//elsewhere.example', '/%2e//elsewhere.example']) {
  test(`signing in never leaves the site for returnTo=${elsewhere}`, async ({ page }) => {
    let sent;
    await page.route('https://api.iceperf.com/api/auth/sign-in/email', (route) => {
      if (route.request().method() === 'POST') sent = route.request().postDataJSON();
      return respond(route, {});
    });
    await page.goto(`/login?returnTo=${encodeURIComponent(elsewhere)}`);
    await page.locator('#hs-floating-input-email').fill('tester@example.com');
    await page.locator('#hs-floating-input-password').fill('correct-horse-battery');
    await signInButton(page).click();
    await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:\d+\/$/);
    expect(sent.email).toBe('tester@example.com');
  });
}

test('a signed-in visitor can check out with their token', async ({ page }) => {
  await signedIn(page);
  let sent;
  await page.route('https://api.iceperf.com/api/checkout/session', (route) => {
    if (route.request().method() === 'POST') sent = route.request();
    return respond(route, { url: '/payment-status?success=true' });
  });

  await page.goto('/pricing');
  await page.getByRole('button', { name: 'Select' }).click();
  await page.getByRole('button', { name: 'Go To Checkout' }).click();
  await expect(page.getByText('Your payment was successful')).toBeVisible();
  expect(sent.headers().authorization).toBe(`Bearer ${TOKEN}`);
});

test('someone who has paid for private testing can add credentials', async ({ page }) => {
  await signedIn(page, { entitlements: ['private-turn-credentials'] });
  await page.goto('/results');
  await expect(page.getByRole('link', { name: 'Add Credentials' })).toBeVisible();
});

test('your network asks you to log in', async ({ page }) => {
  await page.goto('/providers/your-network');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Sign in with a passkey' })).toBeVisible();
});
