/* global HTMLRewriter, caches */
import { publicDataFor } from '../src/util/apiPaths';

// How long a page may wait for results before going out without them.
const DATA_TIMEOUT_MS = 1500;
// The API recalculates every 5 minutes.
const DATA_TTL_SECONDS = 60;

async function fetchResults(env, ctx, apiPath) {
  const url = new URL(apiPath, env.VITE_API_BASE_URI).toString();
  const cache = caches.default;
  const cached = await cache.match(url);
  if (cached) {
    return cached.json();
  }

  // The service binding avoids a trip out to the internet and back.
  const request = new Request(url, { signal: AbortSignal.timeout(DATA_TIMEOUT_MS) });
  const response = await (env.API ? env.API.fetch(request) : fetch(request));
  if (!response.ok) {
    return null;
  }

  const entry = { data: await response.json(), fetchedAt: Date.now() };
  ctx.waitUntil(cache.put(url, new Response(JSON.stringify(entry), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${DATA_TTL_SECONDS}` },
  })));
  return entry;
}

async function pageWithData(request, env, ctx, page) {
  // The page differs each time the results do, so it is never a 304 of an
  // earlier copy.
  const headers = new Headers(request.headers);
  headers.delete('If-None-Match');
  headers.delete('If-Modified-Since');

  const [asset, results] = await Promise.all([
    env.ASSETS.fetch(new Request(request, { headers })),
    fetchResults(env, ctx, page.apiPath).catch((error) => {
      console.warn(`no data for ${page.apiPath}: ${error.message}`);
      return null;
    }),
  ]);
  if (!results || !asset.ok || !asset.headers.get('Content-Type')?.includes('text/html')) {
    return asset;
  }

  // "<" is escaped so that nothing in the data can end the script element.
  const json = JSON.stringify({ path: page.apiPath, ...results }).replaceAll('<', '\\u003c');
  const response = new Response(asset.body, asset);
  response.headers.delete('ETag');
  response.headers.set('Cache-Control', 'no-cache');

  return new HTMLRewriter()
    .on('title', { element: (title) => title.setInnerContent(`${page.title} · ICEPerf`) })
    .on('head', {
      element: (head) => head.append(`<script id="initial-data" type="application/json">${json}</script>`, { html: true }),
    })
    .transform(response);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Login needs a secure context, so never serve the app over plain HTTP.
    if (url.protocol === 'http:' && url.hostname === 'iceperf.com') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    const page = request.method === 'GET' && publicDataFor(url.pathname);
    return page ? pageWithData(request, env, ctx, page) : env.ASSETS.fetch(request);
  },
};
