/**
 * Tester devices: the owner's phone and computer test without the daily limit.
 * Opening the site once with ?tester=<the secret TESTER_KEY> keeps the key in this browser (and takes it out of the
 * address bar at once, so it stays out of the history); ?tester=off forgets it. Every sheet request then carries it
 * in the `x-tester` header. If the server does not know it (`x-tester: off`), the page forgets it too.
 */
const KEY = 'fsg-tester';

const read = (): string => {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};

export const tester = $state({ key: read() });

/** the key from the address, if any: kept (or forgotten with "off"), then taken out of the address */
export function takeFromAddress(): void {
  const url = new URL(location.href);
  const sent = url.searchParams.get('tester');
  if (sent === null) return;
  setKey(sent.trim() === 'off' ? '' : sent.trim());
  url.searchParams.delete('tester');
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
}

export function setKey(key: string): void {
  tester.key = key;
  try {
    if (key) localStorage.setItem(KEY, key);
    else localStorage.removeItem(KEY);
  } catch {
    /* private windows: for this visit only */
  }
}

/** after an answer: the server did not recognise the key, so it is wrong (or switched off there) */
export function checkAnswer(res: Response): void {
  if (res.headers.get('x-tester') === 'off') setKey('');
}
