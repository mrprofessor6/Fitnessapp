import React from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Database,
  Dumbbell,
  Package,
  UserPlus,
} from 'lucide-react';
import {
  AdminNotification,
  CalendarMode,
  Member,
  PaymentRecord,
  Product,
  PTSession,
  SaleRecord,
  UserProfile,
  UserRole,
} from '../types/gym';
import { formatGymDate, formatNPR, todayISO } from '../utils/nepaliDate';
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
  notifications: AdminNotification[];
  onNavigate: (tab: NavTab) => void;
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
  notifications,
  onNavigate,
  onSeedDemo,
  seeding,
}) => {
  const today = todayISO();
  const isAdmin = effectiveRole === 'admin';
  const isTrainer = effectiveRole === 'trainer';

  const todayPayments = payments
    .filter((p) => p.date === today)
    .reduce((acc, p) => acc + p.amount, 0);
  const todaySales = sales
    .filter((s) => s.date === today)
    .reduce((acc, s) => acc + s.totalAmount, 0);
  const totalDues = members.reduce((acc, m) => acc + m.dueAmount, 0);
  const lowStockItems = products.filter((p) => p.stockQty <= p.lowStockThreshold);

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
              ? 'Live operations summary across admissions, dues, supplements, PT charges, and staff logs.'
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
            onClick={() => onNavigate('admissions')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>New Admission</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isTrainer ? 'My Enrolled Members' : "Today's Cash & QR Collected"}
          </div>
          <div className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
            {isTrainer ? myMembers.length : formatNPR(todayPayments + todaySales)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isTrainer
              ? 'Commission-eligible member sign-ups'
              : `Admissions & Dues ${formatNPR(todayPayments)} · Store ${formatNPR(todaySales)}`}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Member Dues
          </div>
          <div className="mt-2 font-mono-num text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatNPR(totalDues)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Across {members.filter((m) => m.dueAmount > 0).length} of {members.length} members
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {isTrainer ? 'My Store & PT Volume' : 'Personal Training Net Margin'}
          </div>
          <div className="mt-2 font-mono-num text-2xl font-bold text-cyan-600 dark:text-cyan-400">
            {isTrainer ? formatNPR(mySalesTotal + myPTTotal) : formatNPR(totalPTMargin)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isTrainer
              ? `${myPTCount} PT sessions · Store ${formatNPR(mySalesTotal)}`
              : `${ptSessions.length} PT sessions logged`}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Low Stock Alerts
          </div>
          <div className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
            {lowStockItems.length}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {lowStockItems.length > 0
              ? `${lowStockItems[0].name} (${lowStockItems[0].stockQty} left)`
              : 'All supplements & gear stocked'}
          </div>
        </div>
      </div>

      {/* Main Split: Recent Activity + Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Payments & Live Feed */}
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
              onClick={() => onNavigate(isAdmin ? 'reports' : 'admissions')}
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
                onClick={() => onNavigate('admissions')}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <UserPlus className="w-5 h-5 text-cyan-600 dark:text-cyan-400 mb-2" />
                <div className="text-sm font-semibold">Admission & Due</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Enroll or collect</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('store')}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 border border-slate-200 dark:border-slate-800 text-left transition-colors"
              >
                <Package className="w-5 h-5 text-cyan-600 dark:text-cyan-400 mb-2" />
                <div className="text-sm font-semibold">Sell Supplement</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Protein, gear & POS</div>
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
            <h2 className="font-display text-base font-bold mb-3">Inventory Watchlist</h2>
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
