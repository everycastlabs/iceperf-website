export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Login needs a secure context, so never serve the app over plain HTTP.
    if (url.protocol === 'http:' && url.hostname === 'iceperf.com') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
