import type { HeaderPair } from '@/types/capture';

export function pairsFromHeadersInit(headers: HeadersInit | undefined): HeaderPair[] {
  if (!headers) return [];
  const pairs: HeaderPair[] = [];
  if (typeof Headers !== 'undefined' && headers instanceof Headers) {
    headers.forEach((value, name) => {
      pairs.push({ name, value });
    });
    return pairs;
  }
  if (Array.isArray(headers)) {
    for (const pair of headers) {
      if (!Array.isArray(pair) || pair.length < 2) continue;
      pairs.push({ name: String(pair[0]), value: String(pair[1]) });
    }
    return pairs;
  }
  for (const [name, value] of Object.entries(headers)) {
    pairs.push({ name, value: String(value) });
  }
  return pairs;
}

export function contentTypeFromPairs(pairs: HeaderPair[]): string {
  const match = pairs.find((header) => header.name.toLowerCase() === 'content-type');
  return match?.value ?? '';
}

export function contentTypeOf(headers: HeadersInit | undefined): string {
  return contentTypeFromPairs(pairsFromHeadersInit(headers));
}
