import { createAuthClient } from 'better-auth/react';
import { lastLoginMethodClient } from 'better-auth/client/plugins';
import { passkeyClient } from '@better-auth/passkey/client';

export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_API_BASE_URI,
  // The API is on its own hostname, so the session cookie has to be asked for.
  fetchOptions: { credentials: 'include' },
  plugins: [passkeyClient(), lastLoginMethodClient()],
});
