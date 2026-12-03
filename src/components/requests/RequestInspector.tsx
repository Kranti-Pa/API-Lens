import { AlertTriangle, Terminal, X } from 'lucide-react';
import { useState } from 'react';
import { CopyButton } from '@/components/common/CopyButton';
import { MethodBadge, StatusBadge } from '@/components/common/StatusBadge';
import { toCurl } from '@/services/export/curl';
import { cn, formatDateTime, formatDuration, formatJson } from '@/utils/format';
import { requestPath } from '@/utils/request';
import type { BodyPreview, CapturedRequest, HeaderPair } from '@/types/capture';

type InspectorTab = 'overview' | 'req-headers' | 'res-headers' | 'req-body' | 'res-body';

interface RequestInspectorProps {
  request: CapturedRequest;
  onClose: () => void;
}

const TABS: { id: InspectorTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'req-headers', label: 'Req Headers' },
  { id: 'res-headers', label: 'Res Headers' },
  { id: 'req-body', label: 'Payload' },
  { id: 'res-body', label: 'Response' },
];

function HeadersList({ headers, emptyLabel }: { headers: HeaderPair[]; emptyLabel: string }) {
  if (headers.length === 0) {
    return <p className="text-xs text-zinc-500">{emptyLabel}</p>;
  }
  const copyText = headers.map((h) => `${h.name}: ${h.value}`).join('\n');
  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <CopyButton text={copyText} label="Copy headers" />
      </div>
      <div className="divide-y divide-white/5 rounded border border-white/10 bg-[#0b0d12]">
        {headers.map((header, idx) => (
          <div key={`${header.name}-${idx}`} className="grid grid-cols-[140px_1fr] gap-2 px-3 py-2 text-xs">
            <span className="truncate font-mono font-medium text-zinc-400" title={header.name}>
              {header.name}
            </span>
            <span className="break-all font-mono text-zinc-200">{header.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BodyViewer({ body, emptyLabel }: { body: BodyPreview; emptyLabel: string }) {
  if (body.kind === 'empty') {
    return <p className="text-xs text-zinc-500">{emptyLabel}</p>;
  }
  if (body.kind === 'unavailable') {
    return (
      <div className="rounded border border-white/10 bg-[#0b0d12] p-3 text-xs text-zinc-400">
        {body.reason}
      </div>
    );
  }
  const formatted = body.kind === 'json' ? formatJson(body.text) : body.text;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-zinc-500">
          {body.kind.toUpperCase()}
          {body.truncated ? ' (truncated to capture limit)' : ''}
        </span>
        <CopyButton text={formatted} label="Copy body" />
      </div>
      <pre className="max-h-[420px] overflow-auto rounded border border-white/10 bg-[#0b0d12] p-3 font-mono text-xs leading-relaxed text-zinc-200">
        {formatted}
      </pre>
    </div>
  );
}

export function RequestInspector({ request, onClose }: RequestInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('overview');
  const curl = toCurl(request);

  return (
    <aside className="flex h-full flex-col rounded-lg border border-white/10 bg-[#11141c]">
      <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <MethodBadge method={request.method} />
            <StatusBadge request={request} />
            <span className="font-mono text-xs text-zinc-400">
              {request.pending ? 'Pending' : formatDuration(request.durationMs)}
            </span>
          </div>
          <p className="mt-1.5 truncate font-mono text-xs text-zinc-100" title={request.url}>
            {requestPath(request.url)}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <CopyButton text={curl.command} label="Copy cURL" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="rounded p-1 text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {curl.warning && (
        <div className="flex items-center gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-[11px] text-amber-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{curl.warning}</span>
        </div>
      )}

      <div className="flex gap-1 border-b border-white/10 px-3 pt-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'rounded-t px-2.5 py-1.5 text-xs font-medium transition',
              tab === item.id
                ? 'border-b-2 border-indigo-400 bg-white/5 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto p-4">
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="space-y-2 rounded border border-white/10 bg-[#0b0d12] p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Full URL</span>
                <CopyButton text={request.url} label="Copy URL" />
              </div>
              <p className="break-all font-mono text-zinc-100">{request.url}</p>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded border border-white/10 bg-[#0b0d12] p-3 text-xs">
              <div>
                <dt className="text-zinc-500">Method</dt>
                <dd className="mt-0.5 font-mono text-zinc-200">{request.method}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Status</dt>
                <dd className="mt-0.5 font-mono text-zinc-200">
                  {request.status ?? (request.pending ? 'Pending' : 'None')}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Response Time</dt>
                <dd className="mt-0.5 font-mono text-zinc-200">
                  {request.pending ? 'Pending' : formatDuration(request.durationMs)}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Type</dt>
                <dd className="mt-0.5 font-mono uppercase text-zinc-200">{request.resourceType}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-zinc-500">Timestamp</dt>
                <dd className="mt-0.5 font-mono text-zinc-200">{formatDateTime(request.startedAt)}</dd>
              </div>
              {request.detail && (
                <div className="col-span-2">
                  <dt className="text-zinc-500">Detail</dt>
                  <dd className="mt-0.5 text-zinc-300">{request.detail}</dd>
                </div>
              )}
            </dl>

            <div className="space-y-2 rounded border border-white/10 bg-[#0b0d12] p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                <Terminal className="h-3.5 w-3.5" />
                <span>cURL Preview</span>
              </div>
              <pre className="overflow-auto font-mono text-[11px] leading-relaxed text-zinc-300">
                {curl.command}
              </pre>
            </div>
          </div>
        )}

        {tab === 'req-headers' && (
          <HeadersList headers={request.requestHeaders} emptyLabel="No request headers captured." />
        )}
        {tab === 'res-headers' && (
          <HeadersList
            headers={request.responseHeaders}
            emptyLabel="No response headers available (may be restricted by CORS)."
          />
        )}
        {tab === 'req-body' && (
          <BodyViewer body={request.requestBody} emptyLabel="No request payload." />
        )}
        {tab === 'res-body' && (
          <BodyViewer body={request.responseBody} emptyLabel="Empty response body." />
        )}
      </div>
    </aside>
  );
}
