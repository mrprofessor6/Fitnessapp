import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  AppSettings,
  CalendarMode,
  Member,
  PaymentRecord,
  PayrollRecord,
  PTSession,
  ReportPeriod,
  SaleRecord,
  UserProfile,
} from '../types/gym';
import { formatGymDate, formatNPR, todayISO } from '../utils/nepaliDate';

interface ReportsViewProps {
  calendarMode: CalendarMode;
  allUsers: UserProfile[];
  members: Member[];
  payments: PaymentRecord[];
  sales: SaleRecord[];
  ptSessions: PTSession[];
  payroll: PayrollRecord[];
  appSettings: AppSettings;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  calendarMode,
  allUsers,
  members,
  payments,
  sales,
  ptSessions,
  payroll,
  appSettings,
}) => {
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [refDate, setRefDate] = useState(todayISO());

  const matchesPeriod = (dateStr: string) => {
    if (!dateStr) return false;
    if (period === 'daily') return dateStr.slice(0, 10) === refDate.slice(0, 10);
    if (period === 'monthly') return dateStr.slice(0, 7) === refDate.slice(0, 7);
    return dateStr.slice(0, 4) === refDate.slice(0, 4);
  };

  const pPayments = useMemo(() => payments.filter((p) => matchesPeriod(p.date)), [payments, period, refDate]);
  const pSales = useMemo(() => sales.filter((s) => matchesPeriod(s.date)), [sales, period, refDate]);
  const pPT = useMemo(() => ptSessions.filter((pt) => matchesPeriod(pt.sessionDate)), [ptSessions, period, refDate]);
  const pMembers = useMemo(() => members.filter((m) => matchesPeriod(m.admissionDate)), [members, period, refDate]);
  const pPayroll = useMemo(
    () =>
      payroll.filter((pr) =>
        period === 'annual' ? pr.monthKey.startsWith(refDate.slice(0, 4)) : pr.monthKey === refDate.slice(0, 7)
      ),
    [payroll, period, refDate]
  );

  const admissionRevenue = pPayments.reduce((a, b) => a + b.amount, 0);
  const storeRevenue = pSales.reduce((a, b) => a + b.totalAmount, 0);
  const ptGrossRevenue = pPT.reduce((a, b) => a + b.chargeAmount, 0);
  const ptExpense = pPT.reduce((a, b) => a + b.trainerPayout, 0);
  const payrollExpense = pPayroll.filter((p) => p.status === 'paid').reduce((a, b) => a + b.netPaid, 0);

  const totalRevenue = admissionRevenue + storeRevenue + ptGrossRevenue;
  const totalExpenses = ptExpense + payrollExpense;
  const netSurplus = totalRevenue - totalExpenses;

  // Per-User Login & Transaction Attribution Audit
  const perUserRows = useMemo(() => {
    const map = new Map<
      string,
      {
        uid: string;
        name: string;
        email: string;
        role: string;
        commissionEligible: boolean;
        commissionRatePct: number;
        enrolledMembers: Member[];
        admissionsAmount: number;
        storeAmount: number;
        ptChargeAmount: number;
        ptPayoutAmount: number;
      }
    >();

    const ensureRow = (uid: string, name: string, email: string | undefined, role: string) => {
      if (!map.has(uid)) {
        const userDoc = allUsers.find((u) => u.uid === uid);
        const finalRole = userDoc?.role ?? role;
        map.set(uid, {
          uid,
          name: userDoc?.displayName ?? name,
          email: userDoc?.email ?? email ?? '—',
          role: finalRole,
          commissionEligible: finalRole === 'trainer',
          commissionRatePct:
            finalRole === 'trainer'
              ? userDoc?.commissionRatePct ?? appSettings.defaultTrainerCommissionPct ?? 10
              : 0,
          enrolledMembers: [],
          admissionsAmount: 0,
          storeAmount: 0,
          ptChargeAmount: 0,
          ptPayoutAmount: 0,
        });
      }
      return map.get(uid)!;
    };

    allUsers
      .filter((u) => u.role === 'trainer' || u.role === 'reception_staff' || u.role === 'admin')
      .forEach((u) => ensureRow(u.uid, u.displayName, u.email, u.role));

    pMembers.forEach((m) => {
      const r = ensureRow(m.enrolledByUid, m.enrolledByName, m.enrolledByEmail, m.enrolledByRole);
      r.enrolledMembers.push(m);
    });

    pPayments.forEach((p) => {
      const r = ensureRow(p.recordedByUid, p.recordedByName, p.recordedByEmail, p.recordedByRole);
      r.admissionsAmount += p.amount;
    });

    pSales.forEach((s) => {
      const r = ensureRow(s.recordedByUid, s.recordedByName, s.recordedByEmail, s.recordedByRole);
      r.storeAmount += s.totalAmount;
    });

    pPT.forEach((pt) => {
      const r = ensureRow(pt.trainerUid, pt.trainerName, pt.trainerEmail, 'trainer');
      r.ptChargeAmount += pt.chargeAmount;
      r.ptPayoutAmount += pt.trainerPayout;
    });

    return Array.from(map.values());
  }, [allUsers, pMembers, pPayments, pSales, pPT, appSettings.defaultTrainerCommissionPct]);

  const maxBar = Math.max(1, admissionRevenue, storeRevenue, ptGrossRevenue);

  const exportCsv = () => {
    const headers = [
      'Name',
      'Login Email',
      'Role',
      'Customers Enrolled',
      'Enrolled Member Names',
      'Admissions & Dues (NPR)',
      'Supplements & Gear Sales (NPR)',
      'PT Charges (NPR)',
      'Commission Rate (%)',
      'Estimated Commission (NPR)',
    ];
    const lines = [headers.join(',')];
    perUserRows.forEach((r) => {
      const estComm = r.commissionEligible
        ? Math.round(((r.admissionsAmount + r.storeAmount) * r.commissionRatePct) / 100)
        : 0;
      const memberNames = r.enrolledMembers.map((m) => m.fullName).join('; ');
      lines.push(
        [
          `"${r.name}"`,
          `"${r.email}"`,
          `"${r.role}"`,
          r.enrolledMembers.length,
          `"${memberNames}"`,
          r.admissionsAmount,
          r.storeAmount,
          r.ptChargeAmount,
          r.commissionRatePct,
          estComm,
        ].join(',')
      );
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manoj-fitness-report-${period}-${refDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold">Financial & Per-User Attribution Reports</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Daily, Monthly, and Annual analytics with complete Trainer & Reception Staff login audit.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Download CSV</span>
        </button>
      </div>

      {/* Period Filter */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {(['daily', 'monthly', 'annual'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                period === p
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {formatGymDate(refDate, calendarMode)}
          </span>
          <input
            type="date"
            value={refDate}
            onChange={(e) => setRefDate(e.target.value)}
            className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
          />
        </div>
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Gross Revenue ({period})</div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
            {formatNPR(totalRevenue)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Admissions + Store + PT Charges
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Trainer Payouts & Payroll Paid</div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatNPR(totalExpenses)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            PT {formatNPR(ptExpense)} · Salary {formatNPR(payrollExpense)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Net Operating Surplus</div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-cyan-600 dark:text-cyan-400">
            {formatNPR(netSurplus)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {pMembers.length} new enrollments in period
          </div>
        </div>
      </div>

      {/* Revenue Stream Bar Breakdown */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-bold">Revenue Mix</h2>
        <div className="space-y-3">
          {[
            { label: 'Admissions & Dues Collected', val: admissionRevenue, color: 'bg-cyan-600' },
            { label: 'Supplements & Gym Gear Sales', val: storeRevenue, color: 'bg-emerald-500' },
            { label: 'Personal Training Charges', val: ptGrossRevenue, color: 'bg-slate-700 dark:bg-slate-400' },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium">{row.label}</span>
                <span className="font-mono-num font-bold">{formatNPR(row.val)}</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${row.color}`}
                  style={{ width: `${Math.round((row.val / maxBar) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Per-User Login & Transaction Audit Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-base font-bold">
            User Login, Enrolled Customers & Commission Audit
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Exact breakdown of which Trainer or Reception Staff logged in, which members they enrolled, and their transaction totals.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">User & Login Detail</th>
                <th className="py-3.5 px-4">Role & Commission Policy</th>
                <th className="py-3.5 px-4">Customers Enrolled</th>
                <th className="py-3.5 px-4 text-right">Admissions / Dues</th>
                <th className="py-3.5 px-4 text-right">Store Sales</th>
                <th className="py-3.5 px-4 text-right">PT Billed</th>
                <th className="py-3.5 px-4 text-right">Commission Est.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {perUserRows.map((row) => {
                const estCommission = row.commissionEligible
                  ? Math.round(((row.admissionsAmount + row.storeAmount) * row.commissionRatePct) / 100)
                  : 0;
                return (
                  <tr key={row.uid}>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold">{row.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                        {row.email}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold">
                        {row.role === 'trainer'
                          ? 'Trainer'
                          : row.role === 'reception_staff'
                          ? 'Reception Staff'
                          : 'Admin'}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {row.commissionEligible
                          ? `Eligible (${row.commissionRatePct}%)`
                          : row.role === 'reception_staff'
                          ? 'Salaried · No Commission'
                          : 'Owner'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono-num text-xs font-bold">
                        {row.enrolledMembers.length} member(s)
                      </div>
                      {row.enrolledMembers.length > 0 && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs truncate">
                          {row.enrolledMembers.map((m) => m.fullName).join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num">
                      {formatNPR(row.admissionsAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num">
                      {formatNPR(row.storeAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num">
                      {formatNPR(row.ptChargeAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold">
                      {row.commissionEligible ? (
                        <span className="text-cyan-600 dark:text-cyan-400">
                          {formatNPR(estCommission)}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs font-normal">Salaried</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
