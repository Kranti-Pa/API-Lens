import { ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DEFAULT_PREFERENCES } from '@/services/storage/preferences';
import { CAPTURE_LIMITATION } from '@/utils/limitations';
import type { Preferences } from '@/types/capture';

interface SettingsViewProps {
  preferences: Preferences;
  busy: boolean;
  onSave: (next: Preferences) => Promise<void>;
  onClearLogs: () => Promise<void>;
}

export function SettingsView({ preferences, busy, onSave, onClearLogs }: SettingsViewProps) {
  const [draft, setDraft] = useState<Preferences>(preferences);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft(preferences);
  }, [preferences]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onSave(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-base font-semibold text-zinc-100">Privacy &amp; Capture Settings</h2>
        <p className="text-xs text-zinc-400">
          All captured traffic stays local in your browser. Sensitive headers, URL credentials, and
          common secret JSON fields are automatically redacted.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4 rounded-lg border border-white/10 bg-[#11141c] p-4"
      >
        <label className="flex items-start justify-between gap-4 rounded border border-white/10 bg-[#0b0d12] p-3">
          <div>
            <span className="block text-xs font-semibold text-zinc-100">
              Capture Request &amp; Response Bodies (Opt-in)
            </span>
            <span className="mt-0.5 block text-[11px] text-zinc-400">
              Disabled by default for privacy. When enabled, text and JSON bodies up to the byte
              limit are cloned and redacted locally.
            </span>
          </div>
          <input
            type="checkbox"
            checked={draft.captureBodies}
            onChange={(e) => setDraft({ ...draft, captureBodies: e.target.checked })}
            className="mt-1 h-4 w-4 accent-indigo-500"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="block text-zinc-300">Max Body Size (bytes)</span>
            <input
              type="number"
              min={1024}
              max={65536}
              step={1024}
              value={draft.maxBodyBytes}
              onChange={(e) => setDraft({ ...draft, maxBodyBytes: Number(e.target.value) })}
              className="w-full rounded border border-white/10 bg-[#0b0d12] px-3 py-1.5 font-mono text-zinc-100 outline-none focus:border-indigo-500/60"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="block text-zinc-300">Slow Threshold (ms)</span>
            <input
              type="number"
              min={100}
              max={60000}
              step={100}
              value={draft.slowThresholdMs}
              onChange={(e) => setDraft({ ...draft, slowThresholdMs: Number(e.target.value) })}
              className="w-full rounded border border-white/10 bg-[#0b0d12] px-3 py-1.5 font-mono text-zinc-100 outline-none focus:border-indigo-500/60"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="block text-zinc-300">Repeated Call Window (ms)</span>
            <input
              type="number"
              min={1000}
              max={120000}
              step={1000}
              value={draft.repeatWindowMs}
              onChange={(e) => setDraft({ ...draft, repeatWindowMs: Number(e.target.value) })}
              className="w-full rounded border border-white/10 bg-[#0b0d12] px-3 py-1.5 font-mono text-zinc-100 outline-none focus:border-indigo-500/60"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="block text-zinc-300">Max Retained Requests / Tab</span>
            <input
              type="number"
              min={50}
              max={1000}
              step={50}
              value={draft.maxRequests}
              onChange={(e) => setDraft({ ...draft, maxRequests: Number(e.target.value) })}
              className="w-full rounded border border-white/10 bg-[#0b0d12] px-3 py-1.5 font-mono text-zinc-100 outline-none focus:border-indigo-500/60"
            />
          </label>
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_PREFERENCES)}
            className="text-xs text-zinc-400 hover:text-zinc-200"
          >
            Restore defaults
          </button>
          <div className="flex items-center gap-3">
            {saved && <span className="text-xs text-emerald-400">Saved</span>}
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              Save Settings
            </button>
          </div>
        </div>
      </form>

      <div className="flex items-center justify-between rounded-lg border border-rose-500/20 bg-rose-500/5 p-4">
        <div>
          <p className="text-xs font-semibold text-zinc-100">Clear Captured Logs</p>
          <p className="text-[11px] text-zinc-400">
            Immediately removes all captured requests for this tab from memory and session storage.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onClearLogs()}
          className="inline-flex items-center gap-1.5 rounded border border-rose-500/30 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear All Logs
        </button>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-white/10 bg-[#11141c]/70 p-3.5 text-xs text-zinc-400">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
        <p>{CAPTURE_LIMITATION}</p>
      </div>
    </div>
  );
}
