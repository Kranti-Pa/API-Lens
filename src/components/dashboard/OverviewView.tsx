import { AlertCircle, ArrowRight, Info } from 'lucide-react';
import { MethodBadge, StatusBadge } from '@/components/common/StatusBadge';
import { StatsCards } from '@/components/dashboard/StatsCards';
import { detectInsights } from '@/services/requestAnalysis/insights';
import { formatDuration, formatTime } from '@/utils/format';
import { CAPTURE_LIMITATION } from '@/utils/limitations';
import { requestPath } from '@/utils/request';
import type { CapturedRequest, Preferences, RequestStats } from '@/types/capture';

interface OverviewViewProps {
  stats: RequestStats;
  requests: CapturedRequest[];
  preferences: Preferences;
  onInspectRequest: (requestId: string) => void;
  onNavigateTab: (tab: 'requests' | 'insights') => void;
}

export function OverviewView({
  stats,
  requests,
  preferences,
  onInspectRequest,
  onNavigateTab,
}: OverviewViewProps) {
  const insights = detectInsights(requests, preferences).slice(0, 5);
  const recent = requests.slice(-8).reverse();

  return (
    <div className="space-y-5">
      <StatsCards stats={stats} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-white/10 bg-[#11141c] p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">Recent Requests</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('requests')}
              className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
            >
              View all <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {recent.length === 0 ? (
            <p className="mt-4 text-xs text-zinc-500">
              No requests captured yet. Start monitoring and interact with the webpage.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-white/5">
              {recent.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => onInspectRequest(req.id)}
                  className="flex w-full items-center justify-between gap-3 py-2 text-left transition hover:bg-white/[0.03]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <MethodBadge method={req.method} />
                    <span className="truncate font-mono text-xs text-zinc-200">
                      {requestPath(req.url)}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <StatusBadge request={req} />
                    <span className="w-14 text-right font-mono text-[11px] text-zinc-400">
                      {req.pending ? '…' : formatDuration(req.durationMs)}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {formatTime(req.startedAt)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-white/10 bg-[#11141c] p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">Top Issues &amp; Insights</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('insights')}
              className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
            >
              View all <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {insights.length === 0 ? (
            <p className="mt-4 text-xs text-zinc-500">
              No errors, slow responses, or repeated call patterns detected yet.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {insights.map((insight) => (
                <div
                  key={insight.id}
                  className="rounded border border-white/10 bg-[#0b0d12] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-medium text-zinc-100">
                      <AlertCircle
                        className={
                          insight.severity === 'error'
                            ? 'h-3.5 w-3.5 text-rose-400'
                            : insight.severity === 'warning'
                              ? 'h-3.5 w-3.5 text-amber-400'
                              : 'h-3.5 w-3.5 text-sky-400'
                        }
                      />
                      {insight.title}
                    </span>
                    {insight.requestId && (
                      <button
                        type="button"
                        onClick={() => onInspectRequest(insight.requestId!)}
                        className="text-[11px] text-indigo-400 hover:text-indigo-300"
                      >
                        Inspect
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-zinc-400">{insight.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-white/10 bg-[#11141c]/70 p-3.5 text-xs text-zinc-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
        <p>{CAPTURE_LIMITATION}</p>
      </div>
    </div>
  );
}
