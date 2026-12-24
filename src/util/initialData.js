// The results the Worker put into the page. Each call parses afresh, because the
// pages rearrange what they are given.
export function initialData(apiPath) {
  const element = typeof document !== 'undefined' && document.getElementById('initial-data');
  if (!element) {
    return undefined;
  }
  try {
    const { path, data, fetchedAt } = JSON.parse(element.textContent);
    return path === apiPath ? { data, fetchedAt } : undefined;
  } catch {
    return undefined;
  }
}
