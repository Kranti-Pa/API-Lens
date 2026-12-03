import { cn } from '@/utils/format';
import { statusTone } from '@/utils/request';
import type { CapturedRequest, ErrorKind } from '@/types/capture';

const METHOD_STYLES: Record<string, string> = {
  GET: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  POST: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  PUT: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  PATCH: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  DELETE: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export function MethodBadge({ method }: { method: string }) {
  const upper = method.toUpperCase();
  const style = METHOD_STYLES[upper] ?? 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30';
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide',
        style,
      )}
    >
      {upper}
    </span>
  );
}

export function StatusBadge({
  request,
}: {
  request: Pick<CapturedRequest, 'pending' | 'errorKind' | 'status'>;
}) {
  const tone = statusTone(request as CapturedRequest);

  let label: string;
  let style: string;

  if (tone === 'pending') {
    label = 'Pending';
    style = 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30';
  } else if (tone === 'network') {
    const kindLabels: Record<ErrorKind, string> = {
      none: 'Network',
      network: 'Network',
      abort: 'Aborted',
      timeout: 'Timeout',
    };
    label = kindLabels[request.errorKind] ?? 'Network';
    style = 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  } else if (tone === '2xx') {
    label = String(request.status);
    style = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  } else if (tone === '3xx') {
    label = String(request.status);
    style = 'bg-sky-500/15 text-sky-300 border-sky-500/30';
  } else if (tone === '4xx') {
    label = String(request.status);
    style = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  } else {
    label = String(request.status);
    style = 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium',
        style,
      )}
    >
      {label}
    </span>
  );
}
