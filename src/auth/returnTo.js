// Where to go after signing in. Only ever a page on this site.
export const safeReturnTo = (value) => {
  if (!value) {
    return '/';
  }
  const url = new URL(value, window.location.origin);
  // A path starting with two slashes would be read as another site's address.
  if (url.origin !== window.location.origin || url.pathname === '/login' || url.pathname.startsWith('//')) {
    return '/';
  }
  return `${url.pathname}${url.search}`;
};
