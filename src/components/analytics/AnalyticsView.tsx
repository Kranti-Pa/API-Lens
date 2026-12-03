import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildAnalytics } from '@/services/requestAnalysis/analytics';
import { formatDuration } from '@/utils/format';
import type { CapturedRequest } from '@/types/capture';

const OUTCOME_COLORS = ['#10b981', '#f43f5e'];

export function AnalyticsView({ requests }: { requests: CapturedRequest[] }) {
  const report = buildAnalytics(requests);

  if (report.overTime.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-white/10 bg-[#11141c]/60 px-6 py-16 text-center">
        <p className="text-sm font-medium text-zinc-300">No completed requests to analyze yet</p>
        <p className="mt-1 text-xs text-zinc-500">
          Analytics are computed directly from real captured traffic. Start monitoring and make API calls.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">Request Analytics</h2>
          <p className="text-xs text-zinc-400">
            Computed from {requests.filter((r) => !r.pending).length} completed requests &middot; Avg
            response time:{' '}
            <span className="font-mono text-zinc-200">
              {report.averageMs === null ? '—' : formatDuration(report.averageMs)}
            </span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-white/10 bg-[#11141c] p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Requests Over Time
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.overTime}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" stroke="#71717a" fontSize={11} />
                <YAxis stroke="#71717a" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b0d12',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="success" name="Success" stackId="a" fill="#10b981" />
                <Bar dataKey="failed" name="Failed" stackId="a" fill="#f43f5e" />
                <Bar dataKey="other" name="Other" stackId="a" fill="#38bdf8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-white/10 bg-[#11141c] p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Successful vs Failed
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={report.outcome}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {report.outcome.map((entry, idx) => (
                    <Cell key={entry.name} fill={OUTCOME_COLORS[idx % OUTCOME_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b0d12',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-white/10 bg-[#11141c] p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            HTTP Status Distribution
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.statusDistribution}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
                <YAxis stroke="#71717a" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b0d12',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Requests" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-white/10 bg-[#11141c] p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Slowest &amp; Most Frequent Endpoints
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-[11px] font-medium text-zinc-500">Slowest (peak ms)</p>
              <div className="space-y-1.5">
                {report.slowest.map((item) => (
                  <div
                    key={item.endpoint}
                    className="flex items-center justify-between gap-2 rounded bg-[#0b0d12] px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate font-mono text-zinc-200" title={item.endpoint}>
                      {item.endpoint}
                    </span>
                    <span className="shrink-0 font-mono text-amber-300">
                      {formatDuration(item.durationMs)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-medium text-zinc-500">Most Frequent</p>
              <div className="space-y-1.5">
                {report.frequent.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 rounded bg-[#0b0d12] px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate font-mono text-zinc-200" title={item.name}>
                      {item.name}
                    </span>
                    <span className="shrink-0 font-mono text-indigo-300">{item.count}x</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
