import { RotateCcw, Search } from 'lucide-react';
import { DEFAULT_QUERY, type RequestQuery, type RequestSort } from '@/services/requestAnalysis/filters';

interface RequestFiltersBarProps {
  query: RequestQuery;
  onChange: (next: RequestQuery) => void;
  totalCount: number;
  filteredCount: number;
}

const METHODS = ['', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export function RequestFiltersBar({
  query,
  onChange,
  totalCount,
  filteredCount,
}: RequestFiltersBarProps) {
  const hasFilters =
    query.search !== '' ||
    query.method !== '' ||
    query.status !== 'all' ||
    query.resourceType !== 'all' ||
    query.outcome !== 'all' ||
    query.sort !== 'newest';

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#11141c] p-2.5">
      <div className="relative min-w-[200px] flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
        <input
          type="text"
          value={query.search}
          onChange={(e) => onChange({ ...query, search: e.target.value })}
          placeholder="Search URL or endpoint…"
          className="w-full rounded border border-white/10 bg-[#0b0d12] py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500/60"
        />
      </div>

      <select
        value={query.method}
        onChange={(e) => onChange({ ...query, method: e.target.value })}
        aria-label="Filter by HTTP method"
        className="rounded border border-white/10 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/60"
      >
        {METHODS.map((m) => (
          <option key={m || 'all'} value={m}>
            {m || 'All Methods'}
          </option>
        ))}
      </select>

      <select
        value={query.status}
        onChange={(e) => onChange({ ...query, status: e.target.value as RequestQuery['status'] })}
        aria-label="Filter by status code group"
        className="rounded border border-white/10 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/60"
      >
        <option value="all">All Status</option>
        <option value="2xx">2xx Success</option>
        <option value="3xx">3xx Redirect</option>
        <option value="4xx">4xx Client Error</option>
        <option value="5xx">5xx Server Error</option>
        <option value="network">Network Error</option>
      </select>

      <select
        value={query.resourceType}
        onChange={(e) =>
          onChange({ ...query, resourceType: e.target.value as RequestQuery['resourceType'] })
        }
        aria-label="Filter by request type"
        className="rounded border border-white/10 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/60"
      >
        <option value="all">Fetch &amp; XHR</option>
        <option value="fetch">Fetch</option>
        <option value="xhr">XHR</option>
      </select>

      <select
        value={query.outcome}
        onChange={(e) => onChange({ ...query, outcome: e.target.value as RequestQuery['outcome'] })}
        aria-label="Filter by outcome"
        className="rounded border border-white/10 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/60"
      >
        <option value="all">All Outcomes</option>
        <option value="success">Successful</option>
        <option value="failed">Failed</option>
        <option value="slow">Slow</option>
      </select>

      <select
        value={query.sort}
        onChange={(e) => onChange({ ...query, sort: e.target.value as RequestSort })}
        aria-label="Sort requests"
        className="rounded border border-white/10 bg-[#0b0d12] px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/60"
      >
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
        <option value="slowest">Slowest first</option>
        <option value="fastest">Fastest first</option>
        <option value="status-desc">Status (high → low)</option>
        <option value="status-asc">Status (low → high)</option>
      </select>

      {hasFilters && (
        <button
          type="button"
          onClick={() => onChange(DEFAULT_QUERY)}
          className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:bg-white/10"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      )}

      <span className="ml-auto font-mono text-[11px] text-zinc-500">
        {filteredCount} / {totalCount}
      </span>
    </div>
  );
}
