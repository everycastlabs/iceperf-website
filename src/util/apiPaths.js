import { getProviderIdFromName, providersList } from '../constants';

export const providerPath = (id) => `/api/provider/${id}?runs=list`;
export const resultsPath = (select) => `/api/results/${select}`;
export const runPath = (id, date) => `/api/provider/${id}/throughput?run=${encodeURIComponent(date)}`;

const RESULTS_PAGES = {
  '/results': 'all',
  '/providers/results': 'provider',
  '/projects/results': 'ossProject',
};

// What a signed out visitor's page asks the API for, so the Worker can send it
// along with the page. Null for pages that show no public results.
export function publicDataFor(pathname) {
  const path = pathname.replace(/(.)\/$/, '$1');

  if (RESULTS_PAGES[path]) {
    return { apiPath: resultsPath(RESULTS_PAGES[path]), title: 'TURN server results' };
  }

  const [, section, name, rest] = path.split('/');
  if (rest !== undefined || (section !== 'providers' && section !== 'projects') || name === 'your-network') {
    return null;
  }
  const id = getProviderIdFromName(name);
  return id ? { apiPath: providerPath(id), provider: id, title: `${providersList[id].name} TURN performance` } : null;
}
