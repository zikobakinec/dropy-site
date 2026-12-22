// The browser's storage can be switched off (all cookies blocked, some in-app
// browsers): every touch of it then throws, and the site was a white page
// (audit A6-05). Everything here just forgets instead.

export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* kept only while the page is open */
  }
}
