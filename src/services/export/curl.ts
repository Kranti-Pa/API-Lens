import { REDACTED } from '@/services/requestCapture/constants';
import type { CapturedRequest } from '@/types/capture';

/** POSIX single quotes, which curl on Windows accepts when invoked as curl.exe. */
export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

export function toCurl(request: CapturedRequest): { command: string; warning: string | null } {
  const lines = [`curl -X ${request.method} ${shellQuote(request.url)}`];
  for (const header of request.requestHeaders) {
    if (!header.name || header.value === REDACTED) continue;
    lines.push(`-H ${shellQuote(`${header.name}: ${header.value}`)}`);
  }
  const body = request.requestBody;
  if ((body.kind === 'json' || body.kind === 'text') && body.text) {
    lines.push(`--data-raw ${shellQuote(body.text)}`);
  }
  const warning =
    request.redactedHeaderNames.length > 0
      ? `Sensitive headers were omitted: ${request.redactedHeaderNames.join(', ')}.`
      : null;
  return { command: lines.join(' \\\n  '), warning };
}
