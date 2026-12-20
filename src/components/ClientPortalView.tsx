import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Dumbbell,
  Flame,
  Play,
  Receipt,
  RefreshCw,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import { completeWorkoutLog, startWorkoutLog } from '../services/gymService';
import {
  AppSettings,
  CalendarMode,
  ClientOrder,
  ClientOrderType,
  Member,
  MembershipPlan,
  Product,
  PTSession,
  UserProfile,
  WorkoutLog,
  WorkoutRetentionMode,
} from '../types/gym';
import { daysRemaining, formatGymDate, formatNPR } from '../utils/nepaliDate';
import { formatPaymentMethod } from '../utils/paymentHelpers';
import {
  CORE_BODY_PARTS,
  MUSCLE_GROUPS,
  MuscleGroup,
  TRAINING_GUIDE_EXERCISES,
  TRAINING_TRACKS,
  TrainingTrack,
} from '../utils/trainingGuideData';
import { computeRankInfo } from '../utils/xpRanks';
import { ClientCheckoutModal } from './ClientCheckoutModal';
import { WorkoutTrackerPanel } from './WorkoutTrackerPanel';

interface ClientPortalViewProps {
  profile: UserProfile;
  calendarMode: CalendarMode;
  memberRecord: Member | null;
  membershipPlans: MembershipPlan[];
  ptSessions: PTSession[];
  products: Product[];
  clientOrders: ClientOrder[];
  workoutLogs: WorkoutLog[];
  appSettings: AppSettings;
}

export const ClientPortalView: React.FC<ClientPortalViewProps> = ({
  profile,
  calendarMode,
  memberRecord,
  membershipPlans,
  ptSessions,
  products,
  clientOrders,
  workoutLogs,
  appSettings,
}) => {
  const [selectedTrack, setSelectedTrack] = useState<TrainingTrack>('Core & Stability');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup>('Core');
  const [checkoutState, setCheckoutState] = useState<{
    mode: ClientOrderType;
    product?: Product;
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [showAllPT, setShowAllPT] = useState(false);
  const [retentionMode, setRetentionMode] = useState<WorkoutRetentionMode>('weekly');
  const retentionInitRef = React.useRef(false);

  useEffect(() => {
    if (!retentionInitRef.current && workoutLogs.length > 0) {
      retentionInitRef.current = true;
      if (workoutLogs.some((l) => l.retentionMode === 'monthly')) {
        setRetentionMode('monthly');
      }
    }
  }, [workoutLogs]);
  const [busyExerciseId, setBusyExerciseId] = useState<string | null>(null);

  const myPT = useMemo(() => {
    const list = !memberRecord
      ? ptSessions
      : ptSessions.filter(
          (pt) => pt.memberId === memberRecord.id || pt.memberUserId === profile.uid
        );
    return [...list].sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  }, [ptSessions, memberRecord, profile.uid]);

  const visiblePT = showAllPT ? myPT : myPT.slice(0, 6);

  const myOrders = useMemo(() => {
    return [...clientOrders]
      .filter((o) => o.userId === profile.uid)
      .sort((a, b) => {
        const aTime = a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
          ? Number((a.createdAt as { toMillis: () => number }).toMillis())
          : 0;
        const bTime = b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
          ? Number((b.createdAt as { toMillis: () => number }).toMillis())
          : 0;
        return bTime - aTime || b.date.localeCompare(a.date);
      });
  }, [clientOrders, profile.uid]);

  const visibleOrders = showAllOrders ? myOrders : myOrders.slice(0, 6);
  const pendingRenewal = myOrders.find(
    (o) => o.orderType === 'renewal' && o.status === 'pending'
  );

  const remainingDays = memberRecord ? Math.max(0, daysRemaining(memberRecord.expiryDate)) : 0;
  const totalPlanDays = memberRecord ? Math.max(30, memberRecord.planMonths * 30) : 30;
  const daysRingPct = memberRecord
    ? Math.min(100, Math.max(5, Math.round((remainingDays / totalPlanDays) * 100)))
    : 0;

  // Subtle gamified XP from membership tenure + PT sessions + completed workouts
  const completedWorkouts = workoutLogs.filter((w) => w.status === 'completed').length;
  const computedXp =
    (profile.xpPoints || 0) +
    myPT.length * 150 +
    completedWorkouts * 25 +
    (memberRecord ? 350 : 50);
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

  const activeLogByExerciseId = useMemo(() => {
    const map = new Map<string, WorkoutLog>();
    workoutLogs.forEach((l) => {
      if (l.status === 'in_progress') {
        map.set(l.exerciseId, l);
      }
    });
    return map;
  }, [workoutLogs]);

  const handleStartExercise = async (ex: (typeof TRAINING_GUIDE_EXERCISES)[number]) => {
    setBusyExerciseId(ex.id);
    try {
      await startWorkoutLog({
        userId: profile.uid,
        exerciseId: ex.id,
        exerciseName: ex.name,
        muscle: ex.muscle,
        track: ex.track,
        setsReps: ex.setsReps,
        retentionMode,
      });
    } finally {
      setBusyExerciseId(null);
    }
  };

  const handleCompleteExercise = async (log: WorkoutLog) => {
    setBusyExerciseId(log.exerciseId);
    try {
      await completeWorkoutLog(log);
    } finally {
      setBusyExerciseId(null);
    }
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-3 text-xs text-emerald-800 dark:text-emerald-200 print:hidden">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Membership + XP Rank Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch print:hidden">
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
                    Select any membership plan below to subscribe and pay via Fonepay, eSewa, Khalti, or Cash.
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

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {memberRecord ? (
                <>
                  Enrolled via <strong>{memberRecord.enrolledByName}</strong>
                  {pendingRenewal ? ' · Renewal pending approval' : ''}
                </>
              ) : (
                <span>No active plan linked yet</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCheckoutState({ mode: 'renewal' })}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{memberRecord ? 'Renew / Change Plan' : 'Subscribe / Renew Plan'}</span>
            </button>
          </div>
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

      {/* My Orders, Renewals & Purchases History (Last 6 + Show/Hide Arrow) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 print:hidden">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-cyan-600" />
            <h2 className="font-display text-base font-bold">
              My Orders, Renewals &amp; Purchases
            </h2>
          </div>
          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
            {myOrders.length} total
          </span>
        </div>

        {myOrders.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
            No plan renewals, supplement purchases, or cafe orders yet. Use the buttons below to buy or renew directly.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleOrders.map((order) => (
                <div
                  key={order.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold truncate">
                        {order.quantity > 1 ? `${order.quantity}× ` : ''}
                        {order.itemName}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {order.orderType === 'renewal'
                          ? 'Plan Renewal'
                          : order.orderType === 'cafe_order'
                          ? 'Cafe Order'
                          : 'Store Purchase'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num mt-0.5">
                      {formatGymDate(order.date, calendarMode)} ·{' '}
                      {formatPaymentMethod(order.paymentMethod)}
                      {order.paymentRef ? ` · Ref: ${order.paymentRef}` : ''}
                      {order.reviewedByName ? ` · By ${order.reviewedByName}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-num text-sm font-bold text-slate-800 dark:text-slate-100">
                      {formatNPR(order.totalAmount)}
                    </span>
                    {order.status === 'approved' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approved
                      </span>
                    ) : order.status === 'rejected' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        <XCircle className="w-3.5 h-3.5" />
                        Rejected
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        <Clock className="w-3.5 h-3.5" />
                        Pending
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {myOrders.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllOrders((v) => !v)}
                className="w-full py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                {showAllOrders ? (
                  <>
                    <ChevronUp className="w-4 h-4" />
                    <span>Hide older items</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" />
                    <span>Show {myOrders.length - 6} more order(s)</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* In-Shop Supplements, Gear & Admin-Toggled Cafe Menu */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
        <div
          className={`${
            appSettings.cafeEnabled ? 'lg:col-span-7' : 'lg:col-span-12'
          } rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6`}
        >
          <div className="flex items-center gap-2 mb-4">
            <ShoppingBag className="w-4 h-4 text-cyan-600" />
            <h2 className="font-display text-base font-bold">Gym Shop · Supplements &amp; Gear</h2>
          </div>
          {storeItems.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ask front desk or your trainer about available protein, creatine, belts, and gloves.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {storeItems.map((item) => {
                const out = item.stockQty <= 0;
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{item.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                          {item.category} · {out ? 'Out of stock' : `${item.stockQty} in stock`}
                        </div>
                      </div>
                      <div className="font-mono-num text-sm font-bold text-cyan-600 dark:text-cyan-400 shrink-0">
                        {formatNPR(item.unitPrice)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={out}
                      onClick={() => setCheckoutState({ mode: 'store_order', product: item })}
                      className="w-full h-9 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      {out ? 'Out of Stock' : 'Buy Now'}
                    </button>
                  </div>
                );
              })}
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
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{c.name}</div>
                      <div className="font-mono-num text-xs font-bold text-cyan-600 dark:text-cyan-400">
                        {formatNPR(c.unitPrice)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCheckoutState({ mode: 'cafe_order', product: c })}
                      className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold shrink-0 whitespace-nowrap"
                    >
                      Order
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* My Personal Training Records (Last 6 + Show/Hide) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 print:hidden">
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
          <div className="space-y-3">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visiblePT.map((pt) => (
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

            {myPT.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllPT((v) => !v)}
                className="w-full py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
              >
                {showAllPT ? (
                  <>
                    <ChevronUp className="w-4 h-4" />
                    <span>Hide older sessions</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" />
                    <span>Show {myPT.length - 6} more session(s)</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Admin-Toggled Training Guide */}
      {appSettings.trainingGuideEnabled && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5 print:hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold">Workout &amp; Training Guide</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Core &amp; Stability, Full-Body Heavy, Home, and Cardio routines across all 12 muscle groups &amp; core body parts.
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
            {filteredExercises.map((ex) => {
              const activeLog = activeLogByExerciseId.get(ex.id);
              const isBusy = busyExerciseId === ex.id;
              return (
                <div
                  key={ex.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">{ex.name}</span>
                      <span className="font-mono-num text-xs font-semibold text-cyan-600 dark:text-cyan-400 shrink-0">
                        {ex.setsReps}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {ex.targetPart}
                      </span>
                      {' · '}
                      {ex.muscle} · {ex.track} · Rest {ex.rest}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {ex.cue}
                    </p>
                  </div>

                  {appSettings.workoutTrackerEnabled && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex justify-end">
                      {activeLog ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleCompleteExercise(activeLog)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Complete Exercise</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStartExercise(ex)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Start</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* V2 Daily Exercise Tracker Panel (Admin-togglable) */}
      {appSettings.workoutTrackerEnabled && (
        <WorkoutTrackerPanel
          memberName={memberRecord?.fullName || profile.displayName}
          logs={workoutLogs}
          calendarMode={calendarMode}
          retentionMode={retentionMode}
          onChangeRetentionMode={setRetentionMode}
        />
      )}

      {/* Checkout Modal for Renewal, Store Buy, and Cafe Order */}
      {checkoutState && (
        <ClientCheckoutModal
          mode={checkoutState.mode}
          profile={profile}
          memberRecord={memberRecord}
          membershipPlans={membershipPlans}
          product={checkoutState.product}
          appSettings={appSettings}
          onClose={() => setCheckoutState(null)}
          onSuccess={(msg) => setToastMsg(msg)}
        />
      )}
    </div>
  );
};
