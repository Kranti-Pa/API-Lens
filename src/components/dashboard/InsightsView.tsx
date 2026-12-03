import { AlertOctagon, AlertTriangle, Info } from 'lucide-react';
import { useState } from 'react';
import { detectInsights, type InsightSeverity } from '@/services/requestAnalysis/insights';
import { cn, formatTime } from '@/utils/format';
import type { CapturedRequest, Preferences } from '@/types/capture';

interface InsightsViewProps {
  requests: CapturedRequest[];
  preferences: Preferences;
  onInspectRequest: (requestId: string) => void;
}

export function InsightsView({ requests, preferences, onInspectRequest }: InsightsViewProps) {
  const [severity, setSeverity] = useState<'all' | InsightSeverity>('all');
  const allInsights = detectInsights(requests, preferences);
  const insights =
    severity === 'all' ? allInsights : allInsights.filter((item) => item.severity === severity);

  const counts = {
    all: allInsights.length,
    error: allInsights.filter((i) => i.severity === 'error').length,
    warning: allInsights.filter((i) => i.severity === 'warning').length,
    info: allInsights.filter((i) => i.severity === 'info').length,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">Issues &amp; Insights</h2>
          <p className="text-xs text-zinc-400">
            Rule-based detection for HTTP errors, network failures, slow responses (&ge;{' '}
            {preferences.slowThresholdMs} ms), and repeated calls.
          </p>
        </div>

        <div className="flex gap-1.5 rounded-lg border border-white/10 bg-[#11141c] p-1 text-xs">
          {(['all', 'error', 'warning', 'info'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setSeverity(level)}
              className={cn(
                'rounded px-2.5 py-1 capitalize transition',
                severity === level
                  ? 'bg-indigo-500/20 text-indigo-200'
                  : 'text-zinc-400 hover:text-zinc-200',
              )}
            >
              {level} ({counts[level]})
            </button>
          ))}
        </div>
      </div>

      {insights.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/10 bg-[#11141c]/60 px-6 py-14 text-center">
          <p className="text-sm font-medium text-zinc-300">No issues detected</p>
          <p className="mt-1 text-xs text-zinc-500">
            Captured traffic looks healthy under your current thresholds.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {insights.map((insight) => {
            const Icon =
              insight.severity === 'error'
                ? AlertOctagon
                : insight.severity === 'warning'
                  ? AlertTriangle
                  : Info;
            const iconTone =
              insight.severity === 'error'
                ? 'text-rose-400'
                : insight.severity === 'warning'
                  ? 'text-amber-400'
                  : 'text-sky-400';

            return (
              <div
                key={insight.id}
                className="flex items-start justify-between gap-4 rounded-lg border border-white/10 bg-[#11141c] p-3.5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconTone)} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-100">{insight.title}</span>
                      <span className="truncate font-mono text-[11px] text-zinc-400">
                        {insight.endpoint}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-300">{insight.explanation}</p>
                    <p className="mt-1 font-mono text-[11px] text-zinc-500">
                      {formatTime(insight.startedAt)}
                    </p>
                  </div>
                </div>

                {insight.requestId && (
                  <button
                    type="button"
                    onClick={() => onInspectRequest(insight.requestId!)}
                    className="shrink-0 rounded border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
                  >
                    Inspect
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
