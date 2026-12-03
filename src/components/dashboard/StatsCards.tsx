import { Activity, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { formatDuration } from '@/utils/format';
import type { RequestStats } from '@/types/capture';

export function StatsCards({ stats }: { stats: RequestStats }) {
  const cards = [
    {
      label: 'Total Requests',
      value: String(stats.total),
      icon: Activity,
      tone: 'text-indigo-400',
    },
    {
      label: 'Successful Requests',
      value: String(stats.success),
      icon: CheckCircle2,
      tone: 'text-emerald-400',
    },
    {
      label: 'Failed Requests',
      value: String(stats.failed),
      icon: AlertTriangle,
      tone: stats.failed > 0 ? 'text-rose-400' : 'text-zinc-400',
    },
    {
      label: 'Average Response Time',
      value: stats.averageMs === null ? '—' : formatDuration(stats.averageMs),
      icon: Clock,
      tone: 'text-amber-400',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-lg border border-white/10 bg-[#11141c] px-4 py-3.5"
          >
            <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
              <span>{card.label}</span>
              <Icon className={`h-4 w-4 ${card.tone}`} />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-zinc-100">
              {card.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
