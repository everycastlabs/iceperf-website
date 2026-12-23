// Fetch from the API as the signed-in user. The token is read for each request
// because access tokens are short lived and getAccessToken refreshes them.
export const apiFetch = async (path, getAccessToken, options = {}) => {
  const token = await getAccessToken().catch(() => null);
  const headers = token ? { ...options.headers, Authorization: `Bearer ${token}` } : options.headers;
  return fetch(`${import.meta.env.VITE_API_BASE_URI}${path}`, { ...options, headers });
};
