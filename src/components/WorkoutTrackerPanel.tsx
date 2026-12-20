import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  applyWorkoutRetention,
  cleanupExpiredWorkoutLogs,
  completeWorkoutLog,
} from '../services/gymService';
import { CalendarMode, WorkoutLog, WorkoutRetentionMode } from '../types/gym';
import { formatGymDate, todayISO } from '../utils/nepaliDate';
import { addDaysISO, formatDurationSec, weekStartISO } from '../utils/paymentHelpers';

interface WorkoutTrackerPanelProps {
  memberName: string;
  logs: WorkoutLog[];
  calendarMode: CalendarMode;
  retentionMode: WorkoutRetentionMode;
  onChangeRetentionMode: (mode: WorkoutRetentionMode) => void;
}

const WEEK_DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const WorkoutTrackerPanel: React.FC<WorkoutTrackerPanelProps> = ({
  memberName,
  logs,
  calendarMode,
  retentionMode,
  onChangeRetentionMode,
}) => {
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeLogs = useMemo(() => logs.filter((l) => l.status === 'in_progress'), [logs]);

  useEffect(() => {
    if (activeLogs.length === 0) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeLogs.length]);

  const sortedLogs = useMemo(() => {
    return [...logs].sort((a, b) => (b.startedAtMs || 0) - (a.startedAtMs || 0));
  }, [logs]);

  const visibleLogs = showAllLogs ? sortedLogs : sortedLogs.slice(0, 6);

  const today = todayISO();
  const currentWeekStart = weekStartISO(today);

  const weekDays = useMemo(() => {
    return WEEK_DAY_LABELS.map((label, idx) => {
      const iso = addDaysISO(currentWeekStart, idx);
      const count = logs.filter((l) => l.date === iso && l.status === 'completed').length;
      return { label, iso, count, isToday: iso === today };
    });
  }, [currentWeekStart, logs, today]);

  const weeklyCompleted = useMemo(
    () => logs.filter((l) => l.weekStart === currentWeekStart && l.status === 'completed').length,
    [logs, currentWeekStart]
  );

  const expiredCount = useMemo(
    () => logs.filter((l) => l.expiresAt < today).length,
    [logs, today]
  );

  const handleToggleRetention = async (next: WorkoutRetentionMode) => {
    onChangeRetentionMode(next);
    setBusy(true);
    setStatusMsg(null);
    try {
      await applyWorkoutRetention(logs, next);
      setStatusMsg(
        next === 'monthly'
          ? 'All saved logs switched to 1-Month retention (auto-deleted after 30 days).'
          : 'All saved logs switched to Weekly retention (auto-deleted after next week).'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCleanup = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const removed = await cleanupExpiredWorkoutLogs(logs);
      setStatusMsg(
        removed > 0
          ? `Removed ${removed} expired workout record(s).`
          : 'No expired records to remove yet.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportPdf = () => {
    window.print();
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-600" />
            <h2 className="font-display text-base font-bold">
              Daily Exercise Tracker &amp; Weekly Log
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tap <strong>Start</strong> and <strong>Complete</strong> on any exercise above. Weekly logs auto-expire after the repeating schedule unless you keep 1 month.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleToggleRetention('weekly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                retentionMode === 'weekly'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Weekly (Auto-Clear)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleToggleRetention('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                retentionMode === 'monthly'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Keep 1 Month
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>

          {expiredCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleCleanup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clean {expiredCount} Expired</span>
            </button>
          )}
        </div>
      </div>

      {/* Print-only summary header */}
      <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
        <div className="text-xl font-bold text-slate-900">
          Manoj Fitness — Workout Progress Report
        </div>
        <div className="text-xs text-slate-600 mt-1">
          Member: {memberName} · Generated: {formatGymDate(today, calendarMode)} · Retention:{' '}
          {retentionMode === 'monthly' ? '1 Month History' : 'Weekly Schedule'} · Completed this week:{' '}
          {weeklyCompleted}
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-900 text-xs text-cyan-800 dark:text-cyan-200 print:hidden">
          {statusMsg}
        </div>
      )}

      {/* Mon-Sun repeating weekly strip */}
      <div className="grid grid-cols-7 gap-2">
        {weekDays.map((day) => (
          <div
            key={day.iso}
            className={`rounded-xl p-2.5 text-center border ${
              day.isToday
                ? 'bg-cyan-50 dark:bg-cyan-950/50 border-cyan-500'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              {day.label}
            </div>
            <div
              className={`font-mono-num text-sm font-bold mt-0.5 ${
                day.count > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-400'
              }`}
            >
              {day.count}
            </div>
          </div>
        ))}
      </div>

      {/* Log List (last 6 shown by default) */}
      {sortedLogs.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
          No workouts started yet. Tap Start on an exercise in the guide above to begin tracking.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleLogs.map((log) => {
              const elapsedSec =
                log.status === 'in_progress'
                  ? Math.max(0, Math.round((nowMs - log.startedAtMs) / 1000))
                  : log.durationSec ?? 0;
              return (
                <div
                  key={log.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{log.exerciseName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      {log.muscle} · {log.setsReps} · {formatGymDate(log.date, calendarMode)} ·
                      Expires {formatGymDate(log.expiresAt, calendarMode)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-num text-xs font-bold text-slate-700 dark:text-slate-200">
                      {formatDurationSec(elapsedSec)}
                    </span>
                    {log.status === 'in_progress' ? (
                      <button
                        type="button"
                        onClick={() => completeWorkoutLog(log)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold print:hidden"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Complete</span>
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        Completed
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {sortedLogs.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllLogs((v) => !v)}
              className="w-full py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 print:hidden"
            >
              {showAllLogs ? (
                <>
                  <ChevronUp className="w-4 h-4" />
                  <span>Hide older logs</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" />
                  <span>Show {sortedLogs.length - 6} older log(s)</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
