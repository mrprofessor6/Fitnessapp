import React from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Dumbbell,
  Package,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AdminNotification,
  CalendarMode,
  Member,
  PaymentRecord,
  PayrollRecord,
  Product,
  PTSession,
  SaleRecord,
  UserProfile,
  UserRole,
} from '../types/gym';
import { currentMonthKey, daysRemaining, formatGymDate, formatNPR, todayISO } from '../utils/nepaliDate';
import { MemberFilterTab } from './AdmissionsView';
import { NavTab } from './AppShell';

interface OverviewDashboardProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  calendarMode: CalendarMode;
  members: Member[];
  payments: PaymentRecord[];
  products: Product[];
  sales: SaleRecord[];
  ptSessions: PTSession[];
  payroll: PayrollRecord[];
  notifications: AdminNotification[];
  onNavigate: (tab: NavTab, memberFilter?: MemberFilterTab) => void;
  onSeedDemo: () => Promise<void>;
  seeding: boolean;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  profile,
  effectiveRole,
  calendarMode,
  members,
  payments,
  products,
  sales,
  ptSessions,
  payroll,
  notifications,
  onNavigate,
  onSeedDemo,
  seeding,
}) => {
  const today = todayISO();
  const monthPrefix = currentMonthKey();
  const isAdmin = effectiveRole === 'admin';
  const isTrainer = effectiveRole === 'trainer';

  // Member status & payment completeness breakdown
  const activeMembers = members.filter((m) => daysRemaining(m.expiryDate) >= 0);
  const expiringSoonMembers = members.filter((m) => {
    const rem = daysRemaining(m.expiryDate);
    return rem >= 0 && rem <= 7;
  });
  const expiredMembers = members.filter((m) => daysRemaining(m.expiryDate) < 0);
  const fullyPaidMembers = members.filter((m) => m.dueAmount <= 0);
  const withDueMembers = members.filter((m) => m.dueAmount > 0);

  const totalCollectedFromMembers = members.reduce((acc, m) => acc + m.paidAmount, 0);
  const totalDues = members.reduce((acc, m) => acc + m.dueAmount, 0);
  const totalBilledMembers = totalCollectedFromMembers + totalDues;
  const feeRecoveryPct =
    totalBilledMembers > 0 ? Math.round((totalCollectedFromMembers / totalBilledMembers) * 100) : 100;
  const paidMemberPct =
    members.length > 0 ? Math.round((fullyPaidMembers.length / members.length) * 100) : 0;

  // Today & Month revenue metrics
  const todayPayments = payments
    .filter((p) => p.date === today)
    .reduce((acc, p) => acc + p.amount, 0);
  const todaySales = sales
    .filter((s) => s.date === today)
    .reduce((acc, s) => acc + s.totalAmount, 0);
  const todayPT = ptSessions
    .filter((pt) => pt.sessionDate === today)
    .reduce((acc, pt) => acc + pt.chargeAmount, 0);

  const monthAdmissions = payments
    .filter((p) => p.date.startsWith(monthPrefix))
    .reduce((acc, p) => acc + p.amount, 0);
  const monthSales = sales
    .filter((s) => s.date.startsWith(monthPrefix))
    .reduce((acc, s) => acc + s.totalAmount, 0);
  const monthPTSessions = ptSessions.filter((pt) => pt.sessionDate.startsWith(monthPrefix));
  const monthPTGross = monthPTSessions.reduce((acc, pt) => acc + pt.chargeAmount, 0);
  const monthPTMargin = monthPTSessions.reduce((acc, pt) => acc + pt.netMargin, 0);
  const monthTotalRev = monthAdmissions + monthSales + monthPTGross;

  const admPct = monthTotalRev > 0 ? Math.round((monthAdmissions / monthTotalRev) * 100) : 0;
  const storePct = monthTotalRev > 0 ? Math.round((monthSales / monthTotalRev) * 100) : 0;
  const ptPct = monthTotalRev > 0 ? Math.max(0, 100 - admPct - storePct) : 0;

  // Inventory & Payroll radar
  const lowStockItems = products.filter((p) => p.stockQty <= p.lowStockThreshold);
  const outOfStockCount = products.filter((p) => p.stockQty <= 0).length;
  const pendingPayroll = payroll.filter((p) => p.status === 'pending');
  const pendingPayrollAmt = pendingPayroll.reduce((acc, p) => acc + p.netPaid, 0);

  // Trainer-specific personal metrics
  const myMembers = members.filter((m) => m.enrolledByUid === profile.uid);
  const mySalesTotal = sales
    .filter((s) => s.recordedByUid === profile.uid)
    .reduce((acc, s) => acc + s.totalAmount, 0);
  const myPTTotal = ptSessions
    .filter((pt) => pt.trainerUid === profile.uid)
    .reduce((acc, pt) => acc + pt.chargeAmount, 0);
  const myPTCount = ptSessions.filter((pt) => pt.trainerUid === profile.uid).length;
  const totalPTMargin = ptSessions.reduce((acc, pt) => acc + pt.netMargin, 0);

  return (
    <div className="space-y-6">
      {/* Top Action Banner */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold [text-wrap:balance]">
            Welcome back, {profile.displayName}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAdmin
              ? '1-sight command center across active members, dues vs. paid status, store stock, PT, and payroll.'
              : isTrainer
              ? 'Your enrolled members, supplement & gear sales, and personal training logs count toward commission.'
              : 'Front-desk operations log. All admissions, dues, and sales are recorded under your account.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isAdmin && members.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedDemo}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Loading Sample Data...' : 'Load Sample Gym Data'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('admissions', 'all')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>New Admission</span>
          </button>
        </div>
      </div>

      {/* Row 1: 1-Sight Member & Payment KPI Strip (Clickable to filter & navigate) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('admissions', 'active')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-cyan-500 p-5 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Currently Active Members
            </span>
            <Users className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              {activeMembers.length}
            </span>
            <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
              / {members.length} total
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>
              {expiringSoonMembers.length} expiring ≤ 7d · {expiredMembers.length} expired
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-600 shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('admissions', 'paid')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 p-5 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Paid Completely
            </span>
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {fullyPaidMembers.length}
            </span>
            <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
              ({paidMemberPct}% cleared)
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>{formatNPR(totalCollectedFromMembers)} collected in fees</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('admissions', 'due')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500 p-5 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Members With Due
            </span>
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-bold text-amber-600 dark:text-amber-400">
              {withDueMembers.length}
            </span>
            <span className="font-mono-num text-xs font-semibold text-amber-600 dark:text-amber-400">
              · {formatNPR(totalDues)}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>Click to collect pending balances</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(isAdmin ? 'reports' : isTrainer ? 'payroll' : 'store')}
          className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-cyan-500 p-5 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isTrainer ? 'My Enrolled & Sales Volume' : "Today's Total Collection"}
            </span>
            <BarChart3 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-bold text-cyan-600 dark:text-cyan-400">
            {isTrainer ? formatNPR(mySalesTotal + myPTTotal) : formatNPR(todayPayments + todaySales + todayPT)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
            <span>
              {isTrainer
                ? `${myMembers.length} members · ${myPTCount} PT sessions`
                : `Month total: ${formatNPR(monthTotalRev)}`}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-cyan-600 shrink-0" />
          </div>
        </button>
      </div>

      {/* Row 2: 1-Sight Revenue Pulse & Operations Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Revenue & Collection Breakdown */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold">
                1-Sight Revenue &amp; Fee Recovery
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This month&apos;s income mix ({monthPrefix}) &amp; overall member payment health
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
              >
                <span>Open Reports</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="space-y-4">
            {/* Monthly Mix Bar */}
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Month Revenue Mix
                </span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {formatNPR(monthTotalRev)}
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                {admPct > 0 && (
                  <div
                    className="h-full bg-cyan-600"
                    style={{ width: `${admPct}%` }}
                    title={`Admissions & Dues ${admPct}%`}
                  />
                )}
                {storePct > 0 && (
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${storePct}%` }}
                    title={`Store POS ${storePct}%`}
                  />
                )}
                {ptPct > 0 && (
                  <div
                    className="h-full bg-amber-500"
                    style={{ width: `${ptPct}%` }}
                    title={`Personal Training ${ptPct}%`}
                  />
                )}
              </div>
              <div className="grid grid-cols-3 gap-3 mt-3 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-600 shrink-0" />
                    <span>Memberships</span>
                  </div>
                  <div className="font-mono-num font-bold mt-1">{formatNPR(monthAdmissions)}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <span>Store POS</span>
                  </div>
                  <div className="font-mono-num font-bold mt-1">{formatNPR(monthSales)}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                    <span>PT Gross</span>
                  </div>
                  <div className="font-mono-num font-bold mt-1">{formatNPR(monthPTGross)}</div>
                </div>
              </div>
            </div>

            {/* Fee Recovery Progress */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  Membership Fee Collection Rate
                </span>
                <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                  {feeRecoveryPct}% collected
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-amber-100 dark:bg-amber-950/50 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${feeRecoveryPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 font-mono-num">
                <span>Paid: {formatNPR(totalCollectedFromMembers)}</span>
                <span>Due: {formatNPR(totalDues)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 1-Sight Operations Radar (Clickable Shortcuts across all modules) */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold">Gym Health &amp; Quick Navigation</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jump directly to any operational queue from one view
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <button
              type="button"
              onClick={() => onNavigate('admissions', 'expiring')}
              className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-2 -mx-2 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">Expiring &amp; Expired Renewals</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {expiringSoonMembers.length} expiring in 7 days · {expiredMembers.length} expired
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-cyan-400 shrink-0 whitespace-nowrap">
                <span>View</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('admissions', 'due')}
              className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-2 -mx-2 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Users className="w-4 h-4 text-cyan-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">Pending Member Dues</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {withDueMembers.length} with due ({formatNPR(totalDues)}) · {fullyPaidMembers.length} paid in full
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-cyan-400 shrink-0 whitespace-nowrap">
                <span>Collect</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('store')}
              className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-2 -mx-2 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Package className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">Supplements &amp; Gear Inventory</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {products.length} catalog items · {lowStockItems.length} low stock · {outOfStockCount} out
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-cyan-400 shrink-0 whitespace-nowrap">
                <span>Store POS</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('pt')}
              className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-2 -mx-2 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Dumbbell className="w-4 h-4 text-cyan-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">Personal Training Margin</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {ptSessions.length} sessions · Net gym margin {formatNPR(totalPTMargin)} (Month {formatNPR(monthPTMargin)})
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-cyan-400 shrink-0 whitespace-nowrap">
                <span>PT Log</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('payroll')}
              className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-lg px-2 -mx-2 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Wallet className="w-4 h-4 text-amber-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">
                    {isAdmin ? 'Staff Payroll & Commissions' : 'My Payroll & Ledger'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {pendingPayroll.length > 0
                      ? `${pendingPayroll.length} pending payout(s) · ${formatNPR(pendingPayrollAmt)}`
                      : 'All recorded payroll slips settled'}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-cyan-400 shrink-0 whitespace-nowrap">
                <span>Open</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Row 3: Live Staff/Trainer Feed + Quick Floor Actions & Inventory Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <h2 className="font-display text-base font-bold">
                {isAdmin ? 'Live Staff & Trainer Activity' : 'Recent Payments & Enrollments'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(isAdmin ? 'reports' : 'admissions', 'all')}
              className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
            >
              <span>{isAdmin ? 'Full Audit' : 'View All'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(isAdmin ? notifications : payments).length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No activity recorded yet. Add an admission or sale to see real-time tracking.
            </div>
          ) : isAdmin ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.slice(0, 6).map((item) => (
                <div key={item.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.message}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {item.amount > 0 && (
                      <div className="font-mono-num text-sm font-bold text-cyan-600 dark:text-cyan-400">
                        {formatNPR(item.amount)}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-400">
                      {item.actorRole === 'trainer'
                        ? 'Trainer'
                        : item.actorRole === 'reception_staff'
                        ? 'Reception'
                        : 'Admin'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.slice(0, 6).map((pay) => (
                <div key={pay.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{pay.memberName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {formatGymDate(pay.date, calendarMode)} · By {pay.recordedByName}
                    </div>
                  </div>
                  <div className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {formatNPR(pay.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Stock & Quick Actions */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <h2 className="font-display text-base font-bold mb-4">Quick Floor Actions</h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('admissions', 'all')}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <UserPlus className="w-5 h-5 text-cyan-600 dark:text-cyan-400 mb-2" />
                <div className="text-sm font-semibold">Admission &amp; Due</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Enroll or collect</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('store')}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <Package className="w-5 h-5 text-cyan-600 dark:text-cyan-400 mb-2" />
                <div className="text-sm font-semibold">Sell Supplement</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Protein, gear &amp; POS</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pt')}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <Dumbbell className="w-5 h-5 text-cyan-600 dark:text-cyan-400 mb-2" />
                <div className="text-sm font-semibold">Log PT Charge</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Trainer session log</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate(isAdmin ? 'reports' : 'payroll')}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <CheckCircle2 className="w-5 h-5 text-cyan-600 dark:text-cyan-400 mb-2" />
                <div className="text-sm font-semibold">{isAdmin ? 'Audit Reports' : 'My Payouts'}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAdmin ? 'Per-user & P&L' : 'Salary & commission'}
                </div>
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-bold">Inventory Watchlist</h2>
              <button
                type="button"
                onClick={() => onNavigate('store')}
                className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
              >
                Manage Stock
              </button>
            </div>
            {lowStockItems.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No items below low-stock threshold.
              </p>
            ) : (
              <div className="space-y-2.5">
                {lowStockItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 text-xs py-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="font-medium truncate">{item.name}</span>
                    </div>
                    <span className="font-mono-num font-bold text-amber-600 dark:text-amber-400 shrink-0">
                      {item.stockQty} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
