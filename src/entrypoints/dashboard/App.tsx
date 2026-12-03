import {
  Activity,
  AlertTriangle,
  BarChart3,
  Download,
  LayoutDashboard,
  List,
  Play,
  Settings,
  Square,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AnalyticsView } from '@/components/analytics/AnalyticsView';
import { InsightsView } from '@/components/dashboard/InsightsView';
import { OverviewView } from '@/components/dashboard/OverviewView';
import { SettingsView } from '@/components/dashboard/SettingsView';
import { RequestFiltersBar } from '@/components/requests/RequestFiltersBar';
import { RequestInspector } from '@/components/requests/RequestInspector';
import { RequestTable } from '@/components/requests/RequestTable';
import { useDashboardSession } from '@/hooks/useExtensionSession';
import { exportFilename, toCsvExport, toJsonExport } from '@/services/export/logs';
import { DEFAULT_QUERY, filterRequests, type RequestQuery } from '@/services/requestAnalysis/filters';
import { detectInsights } from '@/services/requestAnalysis/insights';
import { downloadText } from '@/utils/download';
import { cn } from '@/utils/format';

type NavTab = 'overview' | 'requests' | 'insights' | 'analytics' | 'settings';

export default function App() {
  const { snapshot, loading, busy, error, start, stop, clear, updatePreferences } =
    useDashboardSession();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [query, setQuery] = useState<RequestQuery>(DEFAULT_QUERY);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sanitizedExport, setSanitizedExport] = useState(true);

  const requests = snapshot?.requests ?? [];
  const preferences = snapshot?.preferences;

  const filteredRequests = useMemo(() => {
    if (!preferences) return requests;
    return filterRequests(requests, query, preferences.slowThresholdMs);
  }, [requests, query, preferences]);

  const insightsCount = useMemo(() => {
    if (!preferences) return 0;
    return detectInsights(requests, preferences).length;
  }, [requests, preferences]);

  const selectedRequest = useMemo(
    () => requests.find((item) => item.id === selectedId) ?? null,
    [requests, selectedId],
  );

  function handleInspectRequest(requestId: string) {
    setSelectedId(requestId);
    setActiveTab('requests');
  }

  function handleExport(format: 'json' | 'csv') {
    const content =
      format === 'json'
        ? toJsonExport(filteredRequests, sanitizedExport)
        : toCsvExport(filteredRequests, sanitizedExport);
    const mime = format === 'json' ? 'application/json' : 'text/csv;charset=utf-8';
    downloadText(exportFilename(format), content, mime);
  }

  const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'requests', label: 'API Requests', icon: List, badge: requests.length },
    { id: 'insights', label: 'Issues & Insights', icon: AlertTriangle, badge: insightsCount },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex h-screen flex-col bg-[#0b0d12] text-zinc-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#11141c] px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm font-semibold tracking-tight">API Lens</h1>
              {snapshot && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                    !snapshot.supported
                      ? 'border-zinc-700 bg-zinc-800 text-zinc-400'
                      : snapshot.monitoring
                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/10 bg-white/5 text-zinc-400',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      snapshot.monitoring ? 'animate-pulse bg-emerald-400' : 'bg-zinc-500',
                    )}
                  />
                  {!snapshot.supported ? 'Unsupported' : snapshot.monitoring ? 'Monitoring' : 'Idle'}
                </span>
              )}
            </div>
            <p className="font-mono text-xs text-zinc-400">
              {snapshot?.domain ?? 'Connecting…'}
              {snapshot?.url ? ` — ${snapshot.url}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {snapshot && (
            <>
              <label className="flex items-center gap-1.5 rounded border border-white/10 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={sanitizedExport}
                  onChange={(e) => setSanitizedExport(e.target.checked)}
                  className="accent-indigo-500"
                />
                Sanitized export
              </label>

              <button
                type="button"
                disabled={filteredRequests.length === 0}
                onClick={() => handleExport('json')}
                className="inline-flex items-center gap-1.5 rounded border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </button>

              <button
                type="button"
                disabled={filteredRequests.length === 0}
                onClick={() => handleExport('csv')}
                className="inline-flex items-center gap-1.5 rounded border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>

              <button
                type="button"
                disabled={busy || requests.length === 0}
                onClick={() => void clear()}
                className="inline-flex items-center gap-1.5 rounded border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>

              <button
                type="button"
                disabled={busy || !snapshot.supported}
                onClick={() => void (snapshot.monitoring ? stop() : start())}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50',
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

              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                aria-label="Open settings"
                className="rounded border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-white/10"
              >
                <Settings className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="w-56 shrink-0 border-r border-white/10 bg-[#11141c]/70 p-3">
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-3 py-2 text-xs font-medium transition',
                    active
                      ? 'bg-indigo-500/15 text-indigo-200'
                      : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 overflow-auto p-5">
          {loading && <p className="text-xs text-zinc-400">Loading dashboard…</p>}

          {error && (
            <div className="mb-4 rounded border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {snapshot && !snapshot.supported && (
            <div className="mb-4 rounded border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              {snapshot.unsupportedReason ?? 'This page cannot be monitored.'}
            </div>
          )}

          {snapshot &&
            snapshot.supported &&
            !snapshot.monitoring &&
            snapshot.stopReason === 'permission' && (
              <div className="mb-4 rounded border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                {snapshot.stopMessage ??
                  'Monitoring paused after navigating to another origin. Click Start Monitoring on the tab to grant access.'}
              </div>
            )}

          {snapshot &&
            snapshot.supported &&
            !snapshot.monitoring &&
            snapshot.stopReason === 'error' && (
              <div className="mb-4 rounded border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {snapshot.stopMessage ?? 'Monitoring paused because script reinjection failed.'}
              </div>
            )}

          {snapshot &&
            snapshot.supported &&
            !snapshot.monitoring &&
            snapshot.stopReason === 'disconnected' && (
              <div className="mb-4 rounded border border-sky-500/25 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
                {snapshot.stopMessage ?? 'Monitoring was disconnected. Click Start Monitoring to resume.'}
              </div>
            )}

          {snapshot && preferences && (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  stats={snapshot.stats}
                  requests={requests}
                  preferences={preferences}
                  onInspectRequest={handleInspectRequest}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === 'requests' && (
                <div className="space-y-3">
                  <RequestFiltersBar
                    query={query}
                    onChange={setQuery}
                    totalCount={requests.length}
                    filteredCount={filteredRequests.length}
                  />
                  <div
                    className={cn(
                      'grid gap-4',
                      selectedRequest ? 'grid-cols-1 xl:grid-cols-[1.25fr_1fr]' : 'grid-cols-1',
                    )}
                  >
                    <RequestTable
                      requests={filteredRequests}
                      selectedId={selectedId}
                      slowThresholdMs={preferences.slowThresholdMs}
                      onSelect={(req) => setSelectedId(req.id)}
                    />
                    {selectedRequest && (
                      <RequestInspector
                        request={selectedRequest}
                        onClose={() => setSelectedId(null)}
                      />
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'insights' && (
                <InsightsView
                  requests={requests}
                  preferences={preferences}
                  onInspectRequest={handleInspectRequest}
                />
              )}

              {activeTab === 'analytics' && <AnalyticsView requests={requests} />}

              {activeTab === 'settings' && (
                <SettingsView
                  preferences={preferences}
                  busy={busy}
                  onSave={updatePreferences}
                  onClearLogs={clear}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
