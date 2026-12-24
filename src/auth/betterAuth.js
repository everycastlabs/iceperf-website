import PropTypes from 'prop-types';
import { useCallback, useMemo } from 'react';

import { authClient } from './client';
import { safeReturnTo } from './returnTo';

const API = import.meta.env.VITE_API_BASE_URI;

export const AuthProvider = ({ children }) => children;

AuthProvider.propTypes = {
  children: PropTypes.node,
};

// The API takes a short-lived token. It is kept until just before it expires.
let cached;

const fetchToken = async (userId) => {
  if (cached?.userId === userId && cached.expires > Date.now() + 30_000) {
    return cached.token;
  }
  const resp = await fetch(`${API}/api/auth/token`, { credentials: 'include' });
  if (!resp.ok) {
    throw new Error('Not signed in');
  }
  const { token } = await resp.json();
  const { exp } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  cached = { userId, token, expires: exp * 1000 };
  return token;
};

const goToLogin = (params) => window.location.assign(`/login?${new URLSearchParams(params)}`);

export const useAuth = () => {
  const { data: session, isPending } = authClient.useSession();
  const id = session?.user.id;
  const email = session?.user.email;
  const name = session?.user.name;

  const user = useMemo(() => {
    if (!id) {
      return undefined;
    }
    const [firstName = '', ...rest] = (name ?? '').split(' ');
    return { id, email, firstName, lastName: rest.join(' ') };
  }, [id, email, name]);

  const getAccessToken = useCallback(async () => {
    const userId = id ?? (isPending ? (await authClient.getSession()).data?.user.id : undefined);
    if (!userId) {
      throw new Error('Not signed in');
    }
    return fetchToken(userId);
  }, [id, isPending]);

  // Our tokens do not say what someone has paid for, so the API is asked.
  const getEntitlements = useCallback(async (accessToken) => {
    const resp = await fetch(`${API}/api/me/entitlements`, { headers: { Authorization: `Bearer ${accessToken}` } });
    return resp.ok ? (await resp.json()).entitlements : [];
  }, []);

  return {
    isLoading: isPending,
    user,
    getAccessToken,
    getEntitlements,
    signIn: (options) => goToLogin({ returnTo: safeReturnTo(options?.state?.returnTo) }),
    signUp: () => goToLogin({ mode: 'sign-up' }),
    signOut: async () => {
      await authClient.signOut();
      cached = undefined;
      window.location.assign('/');
    },
  };
};
