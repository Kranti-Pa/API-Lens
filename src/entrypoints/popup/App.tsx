import { Activity, ExternalLink, Play, Square } from 'lucide-react';
import { MethodBadge, StatusBadge } from '@/components/common/StatusBadge';
import { usePopupSession } from '@/hooks/useExtensionSession';
import { cn, formatDuration } from '@/utils/format';

export default function App() {
  const { snapshot, loading, busy, error, start, stop, openDashboard } = usePopupSession();

  return (
    <div className="flex w-[380px] flex-col bg-[#0b0d12] text-zinc-100">
      <header className="flex items-center justify-between border-b border-white/10 bg-[#11141c] px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-500/20 text-indigo-400">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold leading-none">API Lens</h1>
            <p className="mt-1 max-w-[170px] truncate font-mono text-[11px] text-zinc-400">
              {snapshot?.domain ?? 'Loading…'}
            </p>
          </div>
        </div>

        {snapshot && (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
              !snapshot.supported
                ? 'border-zinc-700 bg-zinc-800/80 text-zinc-400'
                : snapshot.monitoring
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-white/5 text-zinc-400',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                !snapshot.supported
                  ? 'bg-zinc-500'
                  : snapshot.monitoring
                    ? 'animate-pulse bg-emerald-400'
                    : 'bg-zinc-500',
              )}
            />
            {!snapshot.supported ? 'Unsupported' : snapshot.monitoring ? 'Live' : 'Idle'}
          </span>
        )}
      </header>

      <main className="space-y-3.5 p-4">
        {loading && <p className="text-xs text-zinc-400">Connecting to tab…</p>}

        {error && (
          <div className="rounded border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {snapshot && !snapshot.supported && (
          <div className="rounded border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {snapshot.unsupportedReason ?? 'This page cannot be monitored.'}
          </div>
        )}

        {snapshot && snapshot.supported && !snapshot.monitoring && snapshot.stopReason === 'permission' && (
          <div className="rounded border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {snapshot.stopMessage ??
              'Monitoring paused after navigating to a new origin. Click Start Monitoring to grant access.'}
          </div>
        )}

        {snapshot && snapshot.supported && !snapshot.monitoring && snapshot.stopReason === 'error' && (
          <div className="rounded border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {snapshot.stopMessage ?? 'Monitoring paused because script reinjection failed.'}
          </div>
        )}

        {snapshot && snapshot.supported && !snapshot.monitoring && snapshot.stopReason === 'disconnected' && (
          <div className="rounded border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
            {snapshot.stopMessage ?? 'Monitoring was disconnected. Click Start Monitoring to resume.'}
          </div>
        )}

        {snapshot && (
          <>
            <button
              type="button"
              disabled={busy || !snapshot.supported}
              onClick={() => void (snapshot.monitoring ? stop() : start())}
              className={cn(
                'flex w-full items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
                snapshot.monitoring
                  ? 'border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                  : 'bg-indigo-600 text-white hover:bg-indigo-500',
              )}
            >
              {snapshot.monitoring ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop Monitoring
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Start Monitoring
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded border border-white/10 bg-[#11141c] p-2.5">
                <span className="text-[11px] text-zinc-400">Requests</span>
                <p className="mt-0.5 font-mono text-lg font-semibold text-zinc-100">
                  {snapshot.stats.total}
                </p>
              </div>
              <div className="rounded border border-white/10 bg-[#11141c] p-2.5">
                <span className="text-[11px] text-zinc-400">Failed</span>
                <p
                  className={cn(
                    'mt-0.5 font-mono text-lg font-semibold',
                    snapshot.stats.failed > 0 ? 'text-rose-400' : 'text-zinc-100',
                  )}
                >
                  {snapshot.stats.failed}
                </p>
              </div>
            </div>

            <div className="rounded border border-white/10 bg-[#11141c]">
              <div className="border-b border-white/10 px-3 py-2 text-[11px] font-medium text-zinc-400">
                Recent Calls
              </div>
              {snapshot.recent.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-zinc-500">
                  No API calls captured yet.
                </p>
              ) : (
                <div className="divide-y divide-white/5">
                  {snapshot.recent.slice(0, 5).map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <MethodBadge method={item.method} />
                        <span className="truncate font-mono text-[11px] text-zinc-200">
                          {item.path}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <StatusBadge request={item} />
                        <span className="w-11 text-right font-mono text-[10px] text-zinc-400">
                          {item.pending ? '…' : formatDuration(item.durationMs)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#11141c] px-4 py-2.5">
        <button
          type="button"
          onClick={() => void openDashboard()}
          className="flex w-full items-center justify-center gap-1.5 rounded border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open Full Dashboard
        </button>
      </footer>
    </div>
  );
}
