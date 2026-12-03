import { Lock } from 'lucide-react';
import { MethodBadge, StatusBadge } from '@/components/common/StatusBadge';
import { cn, formatDuration, formatTime } from '@/utils/format';
import { requestPath } from '@/utils/request';
import type { CapturedRequest } from '@/types/capture';

interface RequestTableProps {
  requests: CapturedRequest[];
  selectedId: string | null;
  slowThresholdMs: number;
  onSelect: (request: CapturedRequest) => void;
}

export function RequestTable({
  requests,
  selectedId,
  slowThresholdMs,
  onSelect,
}: RequestTableProps) {
  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#11141c]/60 px-6 py-14 text-center">
        <p className="text-sm font-medium text-zinc-300">No requests match your current view</p>
        <p className="mt-1 text-xs text-zinc-500">
          Start monitoring and interact with the webpage, or adjust your search and filters.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-white/10 bg-[#11141c]">
      <div className="max-h-[calc(100vh-270px)] overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-white/10 bg-[#141822] text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="px-3 py-2.5">Method</th>
              <th className="px-3 py-2.5">Endpoint</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5">Type</th>
              <th className="px-3 py-2.5 text-right">Time</th>
              <th className="px-3 py-2.5 text-right">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {requests.map((req) => {
              const selected = req.id === selectedId;
              const isSlow = !req.pending && req.durationMs >= slowThresholdMs;
              return (
                <tr
                  key={req.id}
                  onClick={() => onSelect(req)}
                  className={cn(
                    'cursor-pointer transition-colors hover:bg-white/[0.04]',
                    selected && 'bg-indigo-500/15 hover:bg-indigo-500/20',
                  )}
                >
                  <td className="whitespace-nowrap px-3 py-2">
                    <MethodBadge method={req.method} />
                  </td>
                  <td className="max-w-[340px] px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-mono text-xs text-zinc-100" title={req.url}>
                        {requestPath(req.url)}
                      </span>
                      {req.redactedHeaderNames.length > 0 && (
                        <span title={`Redacted headers: ${req.redactedHeaderNames.join(', ')}`}>
                          <Lock className="h-3 w-3 shrink-0 text-amber-400/80" />
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <StatusBadge request={req} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] uppercase text-zinc-400">
                    {req.resourceType}
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-3 py-2 text-right font-mono',
                      isSlow ? 'font-semibold text-amber-300' : 'text-zinc-300',
                    )}
                  >
                    {req.pending ? '…' : formatDuration(req.durationMs)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-[11px] text-zinc-500">
                    {formatTime(req.startedAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
