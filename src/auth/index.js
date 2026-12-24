// Sign-in is WorkOS until VITE_AUTH=better-auth is set for a build. Both give
// the rest of the site the same hook.
import * as workos from './workos';
import * as betterAuth from './betterAuth';

export const isBetterAuth = import.meta.env.VITE_AUTH === 'better-auth';

const provider = isBetterAuth ? betterAuth : workos;

export const { AuthProvider, useAuth } = provider;
