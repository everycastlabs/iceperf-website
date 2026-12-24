// Where to go after signing in. Only ever a page on this site.
export const safeReturnTo = (value) => {
  if (!value) {
    return '/';
  }
  const url = new URL(value, window.location.origin);
  if (url.origin !== window.location.origin || url.pathname === '/login') {
    return '/';
  }
  return `${url.pathname}${url.search}`;
};
