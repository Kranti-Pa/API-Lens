import type { CapturedRequest } from '@/types/capture';

export interface ExportRow {
  url: string;
  method: string;
  status: number | null;
  timestamp: string;
  durationMs: number;
  resourceType: string;
  errorKind: string;
  detail: string | null;
  redacted: boolean;
  requestHeaders?: { name: string; value: string }[];
  responseHeaders?: { name: string; value: string }[];
  requestBody?: string | null;
  responseBody?: string | null;
}

function bodyText(request: CapturedRequest, key: 'requestBody' | 'responseBody'): string | null {
  const body = request[key];
  if (body.kind === 'text' || body.kind === 'json') return body.text;
  if (body.kind === 'empty') return '';
  return null;
}

export function toExportRows(requests: CapturedRequest[], sanitized: boolean): ExportRow[] {
  return requests
    .filter((request) => !request.pending)
    .map((request) => {
      const row: ExportRow = {
        url: request.url,
        method: request.method,
        status: request.status,
        timestamp: new Date(request.startedAt).toISOString(),
        durationMs: request.durationMs,
        resourceType: request.resourceType,
        errorKind: request.errorKind,
        detail: request.detail,
        redacted: request.redactedHeaderNames.length > 0,
      };
      if (!sanitized) {
        row.requestHeaders = request.requestHeaders;
        row.responseHeaders = request.responseHeaders;
        row.requestBody = bodyText(request, 'requestBody');
        row.responseBody = bodyText(request, 'responseBody');
      }
      return row;
    });
}

export function toJsonExport(requests: CapturedRequest[], sanitized: boolean): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      sanitized,
      requests: toExportRows(requests, sanitized),
    },
    null,
    2,
  );
}

function csvCell(value: string | number | boolean | null): string {
  if (value === null || value === undefined) return '""';
  const raw = String(value);
  const guarded = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function toCsvExport(requests: CapturedRequest[], sanitized: boolean): string {
  const headers = [
    'url',
    'method',
    'status',
    'timestamp',
    'durationMs',
    'resourceType',
    'errorKind',
    'detail',
    'redacted',
  ];
  if (!sanitized) headers.push('requestBody', 'responseBody');
  const lines = [headers.join(',')];
  for (const row of toExportRows(requests, sanitized)) {
    const cells = [
      row.url,
      row.method,
      row.status,
      row.timestamp,
      row.durationMs,
      row.resourceType,
      row.errorKind,
      row.detail,
      row.redacted,
    ];
    if (!sanitized) cells.push(row.requestBody ?? '', row.responseBody ?? '');
    lines.push(cells.map((cell) => csvCell(cell)).join(','));
  }
  return lines.join('\n');
}

export function exportFilename(extension: 'json' | 'csv'): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `api-lens-${stamp}.${extension}`;
}
