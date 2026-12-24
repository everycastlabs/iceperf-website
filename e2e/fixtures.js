// Every test runs against the built site with the outside world replaced: the
// API answers from e2e/fixtures, analytics is swallowed and sign-in is faked.
// Nothing reaches production, WorkOS or Stripe.
import { readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

export { expect };

const load = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url)));

const API = {
  '/api/results/all': load('results-all'),
  '/api/results/provider': load('results-provider'),
  '/api/provider/cloudflare': load('provider-cloudflare'),
  '/api/get-active-products': load('products'),
  // Better Auth: nobody signed in, both social providers set up.
  '/api/auth/get-session': null,
  '/api/sign-in-methods': { social: ['google', 'github'] },
  // Not on the site yet (#35); with no results it shows nothing.
  '/api/turn-to-turn': {},
};

// Just after the newest test run in the fixtures. The trend charts only show
// recent points, so the clock is pinned here to keep the fixtures from ageing.
const NOW = new Date(
  Math.max(...API['/api/provider/cloudflare'].day7data.throughput.map((run) => Date.parse(run.date))) + 60 * 60 * 1000,
);

const AUTHENTICATE = 'https://api.workos.com/user_management/authenticate';

const cors = (request) => ({
  'access-control-allow-origin': new URL(request.headers().referer ?? 'http://127.0.0.1').origin,
  'access-control-allow-headers': '*',
  'access-control-allow-credentials': 'true',
});

export const respond = (route, body, status = 200) =>
  route.fulfill({
    status,
    headers: cors(route.request()),
    contentType: 'application/json',
    body: route.request().method() === 'OPTIONS' ? '' : JSON.stringify(body),
  });

export const test = base.extend({
  // Anything a test should not have caused: it fails the test afterwards.
  problems: [async ({ page }, use) => {
    const problems = [];
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
    page.on('console', (message) => {
      // The browser reports the refused sign-in check below as an error.
      if (message.type() === 'error' && message.location().url !== AUTHENTICATE) {
        problems.push(`console error: ${message.text()}`);
      }
    });
    await use(problems);
    expect(problems).toEqual([]);
  }, { auto: true }],

  stubs: [async ({ page, baseURL, problems }, use) => {
    await page.clock.setFixedTime(NOW);

    // Routes registered later take priority, so this catch-all goes first.
    await page.route((url) => url.origin !== new URL(baseURL).origin, (route) => {
      problems.push(`request to the outside world: ${route.request().url()}`);
      return route.abort();
    });
    await page.route(/^https:\/\/[^/]*posthog\.com\//, (route) =>
      route.fulfill({ status: 200, headers: cors(route.request()), body: '' }));
    // On every load the sign-in library asks whether there is a session.
    await page.route(AUTHENTICATE, (route) => respond(route, { error: 'invalid_grant' }, 400));
    await page.route('https://api.iceperf.com/**', (route) => {
      const { pathname } = new URL(route.request().url());
      if (!(pathname in API)) {
        problems.push(`no fixture for ${pathname}`);
        return respond(route, {}, 404);
      }
      return respond(route, API[pathname]);
    });

    await use();
  }, { auto: true }],
});

// A signed-in session, as the sign-in library leaves it: a refresh token in the
// browser, swapped for an access token when the page loads.
export async function signIn(page, { subscription = null } = {}) {
  const user = { object: 'user', id: 'user_test', email: 'tester@example.com', first_name: 'Test', last_name: 'User' };
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const accessToken = [
    part({ alg: 'none' }),
    part({ sub: user.id, sid: 'session_test', exp: 4102444800, entitlements: [] }),
    'unsigned',
  ].join('.');

  await page.addInitScript(() => window.localStorage.setItem('workos:refresh-token', 'test-refresh-token'));
  await page.route(AUTHENTICATE, (route) =>
    respond(route, { user, access_token: accessToken, refresh_token: 'test-refresh-token' }));
  await page.route(`https://api.iceperf.com/api/get-customer/${user.id}`, (route) => respond(route, { id: 'cus_test' }));
  await page.route('https://api.iceperf.com/api/get-active-subscription/cus_test', (route) =>
    respond(route, { subscription }));
}
