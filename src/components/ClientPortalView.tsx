import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Coffee, Dumbbell, Flame, RefreshCw, ShoppingBag } from 'lucide-react';
import { sendRenewalRequest } from '../services/gymService';
import {
  AppSettings,
  CalendarMode,
  Member,
  Product,
  PTSession,
  UserProfile,
} from '../types/gym';
import { daysRemaining, formatGymDate, formatNPR } from '../utils/nepaliDate';
import {
  CORE_BODY_PARTS,
  MUSCLE_GROUPS,
  MuscleGroup,
  TRAINING_GUIDE_EXERCISES,
  TRAINING_TRACKS,
  TrainingTrack,
} from '../utils/trainingGuideData';
import { computeRankInfo } from '../utils/xpRanks';

interface ClientPortalViewProps {
  profile: UserProfile;
  calendarMode: CalendarMode;
  memberRecord: Member | null;
  ptSessions: PTSession[];
  products: Product[];
  appSettings: AppSettings;
}

export const ClientPortalView: React.FC<ClientPortalViewProps> = ({
  profile,
  calendarMode,
  memberRecord,
  ptSessions,
  products,
  appSettings,
}) => {
  const [selectedTrack, setSelectedTrack] = useState<TrainingTrack>('Core & Stability');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup>('Core');
  const [renewRequested, setRenewRequested] = useState(false);

  const myPT = useMemo(() => {
    if (!memberRecord) return ptSessions;
    return ptSessions.filter(
      (pt) => pt.memberId === memberRecord.id || pt.memberUserId === profile.uid
    );
  }, [ptSessions, memberRecord, profile.uid]);

  const remainingDays = memberRecord ? Math.max(0, daysRemaining(memberRecord.expiryDate)) : 0;
  const totalPlanDays = memberRecord ? Math.max(30, memberRecord.planMonths * 30) : 30;
  const daysRingPct = memberRecord ? Math.min(100, Math.max(5, Math.round((remainingDays / totalPlanDays) * 100))) : 0;

  // Compute subtle gamified XP from membership tenure + PT sessions
  const computedXp = (profile.xpPoints || 0) + myPT.length * 150 + (memberRecord ? 350 : 50);
  const rank = computeRankInfo(computedXp);

  const filteredExercises = useMemo(
    () =>
      TRAINING_GUIDE_EXERCISES.filter(
        (ex) => ex.track === selectedTrack && ex.muscle === selectedMuscle
      ),
    [selectedTrack, selectedMuscle]
  );

  const cafeItems = useMemo(
    () => products.filter((p) => p.category === 'cafe'),
    [products]
  );
  const storeItems = useMemo(
    () => products.filter((p) => p.category === 'supplement' || p.category === 'gear'),
    [products]
  );

  const handleRequestRenewal = async () => {
    if (!memberRecord || renewRequested) return;
    await sendRenewalRequest(memberRecord, profile);
    setRenewRequested(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Membership + XP Rank Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Membership Status & Days Remaining Ring */}
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-5">
              <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="7"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 34}
                    strokeDashoffset={2 * Math.PI * 34 * (1 - daysRingPct / 100)}
                    className="text-cyan-600 dark:text-cyan-400"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono-num text-lg font-bold">{remainingDays}</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">days</span>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-cyan-600 dark:text-cyan-400">
                  {memberRecord ? memberRecord.planName : 'Manoj Fitness Member'}
                </div>
                <h1 className="font-display text-xl font-bold mt-0.5">
                  {memberRecord ? memberRecord.fullName : profile.displayName}
                </h1>
                {memberRecord ? (
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono-num">
                    Enrolled {formatGymDate(memberRecord.admissionDate, calendarMode)} · Ends{' '}
                    {formatGymDate(memberRecord.expiryDate, calendarMode)}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Ask front desk or your trainer to link your active membership profile.
                  </div>
                )}
              </div>
            </div>

            {memberRecord && (
              <div className="sm:text-right shrink-0">
                <div className="text-xs text-slate-500 dark:text-slate-400">Due Balance</div>
                <div
                  className={`font-mono-num text-xl font-bold ${
                    memberRecord.dueAmount > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {memberRecord.dueAmount > 0 ? formatNPR(memberRecord.dueAmount) : 'Paid'}
                </div>
              </div>
            )}
          </div>

          {memberRecord && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Enrolled via <strong>{memberRecord.enrolledByName}</strong>
              </div>
              <button
                type="button"
                disabled={renewRequested}
                onClick={handleRequestRenewal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:bg-emerald-600 text-white text-xs font-semibold transition-colors"
              >
                {renewRequested ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Renewal Requested</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Request Renewal</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Subtle Gaming XP Rank Card */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Tier {rank.tier} Athlete Rank
                </div>
                <div className="font-display text-lg font-bold">{rank.name}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 font-mono-num">
              <Flame className="w-4 h-4" />
              <span>{profile.streakDays ?? 1}d streak</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-mono-num">
              <span className="font-semibold text-cyan-600 dark:text-cyan-400">{computedXp} XP</span>
              <span className="text-slate-500 dark:text-slate-400">
                {rank.nextXp ? `Next rank at ${rank.nextXp} XP` : 'Max Rank Achieved'}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-cyan-600 transition-all"
                style={{ width: `${rank.progressPct}%` }}
              />
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400">
            Earn XP automatically through consistent training blocks and Personal Training check-ins.
          </div>
        </div>
      </div>

      {/* My Personal Training Records */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-cyan-600" />
            <h2 className="font-display text-base font-bold">My Personal Training Log</h2>
          </div>
          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
            {myPT.length} session(s)
          </span>
        </div>

        {myPT.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
            No personal training sessions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {myPT.map((pt) => (
              <div key={pt.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold">{pt.focusArea || 'Strength Training'}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Trainer {pt.trainerName} · {formatGymDate(pt.sessionDate, calendarMode)}
                    {pt.notes ? ` · ${pt.notes}` : ''}
                  </div>
                </div>
                <div className="font-mono-num text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                  {formatNPR(pt.chargeAmount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Admin-Toggled Training Guide (Core & Stability, Full Body Heavy, Home, Cardio · 12 Muscle Groups) */}
      {appSettings.trainingGuideEnabled && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold">Workout & Training Guide</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Core & Stability, Full-Body Heavy, Home, and Cardio routines across all 12 muscle groups & core body parts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0">
              {TRAINING_TRACKS.map((track) => (
                <button
                  key={track}
                  type="button"
                  onClick={() => setSelectedTrack(track)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedTrack === track
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {track}
                </button>
              ))}
            </div>
          </div>

          {/* 12 Muscle Groups Selector (including Core & Shoulders) */}
          <div className="flex flex-wrap gap-1.5">
            {MUSCLE_GROUPS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMuscle(m)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                  selectedMuscle === m
                    ? 'bg-cyan-50 dark:bg-cyan-950/50 border-cyan-500 text-cyan-700 dark:text-cyan-300 font-semibold'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {(selectedMuscle === 'Core' || selectedTrack === 'Core & Stability') && (
            <div className="rounded-xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200/80 dark:border-cyan-900/60 p-3.5">
              <div className="text-[11px] font-semibold text-cyan-800 dark:text-cyan-300 mb-2">
                Core Anatomy Covered
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {CORE_BODY_PARTS.map((part) => (
                  <div
                    key={part}
                    className="text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white/80 dark:bg-slate-900/80 border border-cyan-100 dark:border-cyan-900/50 rounded-lg px-2.5 py-1.5"
                  >
                    {part}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredExercises.map((ex) => (
              <div
                key={ex.id}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold">{ex.name}</span>
                  <span className="font-mono-num text-xs font-semibold text-cyan-600 dark:text-cyan-400 shrink-0">
                    {ex.setsReps}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{ex.targetPart}</span>
                  {' · '}
                  {ex.muscle} · {ex.track} · Rest {ex.rest}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {ex.cue}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* In-Shop Supplements, Gear & Admin-Toggled Cafe Menu */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          className={`${
            appSettings.cafeEnabled ? 'lg:col-span-7' : 'lg:col-span-12'
          } rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6`}
        >
          <div className="flex items-center gap-2 mb-4">
            <ShoppingBag className="w-4 h-4 text-cyan-600" />
            <h2 className="font-display text-base font-bold">Gym Shop · Supplements & Gear</h2>
          </div>
          {storeItems.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ask front desk or your trainer about available protein, creatine, belts, and gloves.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {storeItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{item.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {item.category} · {item.stockQty > 0 ? `${item.stockQty} in stock` : 'Out of stock'}
                    </div>
                  </div>
                  <div className="font-mono-num text-sm font-bold text-cyan-600 dark:text-cyan-400 shrink-0">
                    {formatNPR(item.unitPrice)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {appSettings.cafeEnabled && (
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Coffee className="w-4 h-4 text-cyan-600" />
              <h2 className="font-display text-base font-bold">In-Shop Cafe Menu</h2>
            </div>
            {cafeItems.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cafe menu items will appear here once added by Admin.
              </p>
            ) : (
              <div className="space-y-2.5">
                {cafeItems.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                  >
                    <span className="text-sm font-medium">{c.name}</span>
                    <span className="font-mono-num text-sm font-bold text-cyan-600 dark:text-cyan-400">
                      {formatNPR(c.unitPrice)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
