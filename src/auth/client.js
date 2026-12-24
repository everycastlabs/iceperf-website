import { createAuthClient } from 'better-auth/react';
import { lastLoginMethodClient } from 'better-auth/client/plugins';
import { passkeyClient } from '@better-auth/passkey/client';

// Marked pure so that a WorkOS build, which never uses it, leaves it all out.
export const authClient = /* @__PURE__ */ createAuthClient({
  baseURL: import.meta.env.VITE_API_BASE_URI,
  // The API is on its own hostname, so the session cookie has to be asked for.
  fetchOptions: { credentials: 'include' },
  plugins: [/* @__PURE__ */ passkeyClient(), /* @__PURE__ */ lastLoginMethodClient()],
});
