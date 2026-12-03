export function inspectUrl(url: string): { supported: boolean; reason: string | null } {
  if (!url) return { supported: false, reason: 'This tab has no address yet.' };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { supported: false, reason: 'This address cannot be monitored.' };
  }

  const blocked = new Set([
    'chrome:',
    'chrome-extension:',
    'edge:',
    'about:',
    'devtools:',
    'view-source:',
    'chrome-untrusted:',
    'brave:',
    'opera:',
    'vivaldi:',
  ]);
  if (blocked.has(parsed.protocol)) {
    return {
      supported: false,
      reason: 'Browser pages cannot be monitored. Open a normal website and start again.',
    };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:' && parsed.protocol !== 'file:') {
    return { supported: false, reason: 'Only http, https, and local files can be monitored.' };
  }
  if (parsed.hostname === 'chrome.google.com' || parsed.hostname === 'chromewebstore.google.com') {
    return { supported: false, reason: 'The Chrome Web Store cannot be monitored.' };
  }
  return { supported: true, reason: null };
}

export function pageDomain(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'file:') return 'Local file';
    return parsed.hostname || parsed.origin;
  } catch {
    return 'This tab';
  }
}
