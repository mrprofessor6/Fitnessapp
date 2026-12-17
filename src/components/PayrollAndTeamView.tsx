import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Settings2, UserPlus, Wallet, X } from 'lucide-react';
import {
  createOrUpdatePayroll,
  createRoleInvite,
  updateAppSettings,
  updateUserRoleAndComp,
} from '../services/gymService';
import {
  ActorRole,
  AppSettings,
  CalendarMode,
  PaymentRecord,
  PayrollRecord,
  RoleInvite,
  SaleRecord,
  UserProfile,
  UserRole,
} from '../types/gym';
import { currentMonthKey, formatGymDate, formatNPR, todayISO } from '../utils/nepaliDate';

interface PayrollAndTeamViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  calendarMode: CalendarMode;
  allUsers: UserProfile[];
  roleInvites: RoleInvite[];
  payroll: PayrollRecord[];
  payments: PaymentRecord[];
  sales: SaleRecord[];
  appSettings: AppSettings;
}

export const PayrollAndTeamView: React.FC<PayrollAndTeamViewProps> = ({
  profile,
  effectiveRole,
  calendarMode,
  allUsers,
  roleInvites,
  payroll,
  payments,
  sales,
  appSettings,
}) => {
  const isAdmin = effectiveRole === 'admin';
  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Payroll modal state
  const [selectedStaffUid, setSelectedStaffUid] = useState('');
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [baseSalary, setBaseSalary] = useState('18000');
  const [commissionBonus, setCommissionBonus] = useState('0');
  const [deductions, setDeductions] = useState('0');

  // Invite modal state
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<ActorRole>('trainer');
  const [invSalary, setInvSalary] = useState('18000');
  const [invCommission, setInvCommission] = useState('10');

  const teamMembers = useMemo(
    () => allUsers.filter((u) => u.role === 'trainer' || u.role === 'reception_staff'),
    [allUsers]
  );

  // Calculate suggested commission from Trainer's brought-in admissions + supplement/gear sales
  const getSuggestedCommission = (user: UserProfile) => {
    if (user.role !== 'trainer') return 0;
    const rate = (user.commissionRatePct ?? appSettings.defaultTrainerCommissionPct ?? 10) / 100;
    const payVol = payments
      .filter((p) => p.recordedByUid === user.uid && p.commissionEligible)
      .reduce((a, b) => a + b.amount, 0);
    const saleVol = sales
      .filter((s) => s.recordedByUid === user.uid && s.commissionEligible)
      .reduce((a, b) => a + b.totalAmount, 0);
    return Math.round((payVol + saleVol) * rate);
  };

  const openPayrollModal = () => {
    const first = teamMembers[0];
    if (first) {
      setSelectedStaffUid(first.uid);
      setBaseSalary(String(first.baseSalary ?? 18000));
      setCommissionBonus(String(getSuggestedCommission(first)));
    }
    setDeductions('0');
    setShowPayrollModal(true);
  };

  const handleStaffSelectChange = (uid: string) => {
    setSelectedStaffUid(uid);
    const u = teamMembers.find((x) => x.uid === uid);
    if (u) {
      setBaseSalary(String(u.baseSalary ?? 18000));
      setCommissionBonus(String(getSuggestedCommission(u)));
    }
  };

  const handleSavePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = teamMembers.find((x) => x.uid === selectedStaffUid);
    if (!u || (u.role !== 'trainer' && u.role !== 'reception_staff')) return;
    setSubmitting(true);
    try {
      await createOrUpdatePayroll({
        staffUid: u.uid,
        staffName: u.displayName,
        staffEmail: u.email,
        staffRole: u.role,
        monthKey,
        baseSalary: Number(baseSalary) || 0,
        commissionBonus: u.role === 'trainer' ? Number(commissionBonus) || 0 : 0,
        deductions: Number(deductions) || 0,
        status: 'pending',
      });
      setShowPayrollModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkPaid = async (rec: PayrollRecord) => {
    await createOrUpdatePayroll({
      id: rec.id,
      staffUid: rec.staffUid,
      staffName: rec.staffName,
      staffEmail: rec.staffEmail,
      staffRole: rec.staffRole,
      monthKey: rec.monthKey,
      baseSalary: rec.baseSalary,
      commissionBonus: rec.commissionBonus,
      deductions: rec.deductions,
      status: 'paid',
      paidDate: todayISO(),
    });
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createRoleInvite({
        email: invEmail,
        displayName: invName,
        role: invRole,
        baseSalary: Number(invSalary) || 0,
        commissionRatePct: invRole === 'trainer' ? Number(invCommission) || 0 : 0,
        adminUid: profile.uid,
      });
      setShowInviteModal(false);
      setInvName('');
      setInvEmail('');
    } finally {
      setSubmitting(false);
    }
  };

  const visiblePayroll = isAdmin
    ? payroll
    : payroll.filter((p) => p.staffUid === profile.uid);

  const totalPaid = visiblePayroll
    .filter((p) => p.status === 'paid')
    .reduce((a, b) => a + b.netPaid, 0);
  const totalPending = visiblePayroll
    .filter((p) => p.status === 'pending')
    .reduce((a, b) => a + b.netPaid, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold">Payroll, Commissions & Team Roles</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Trainers earn salary plus commissions on brought-in admissions and store sales; Reception Staff receive fixed salaried payroll.
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowInviteModal(true)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Trainer / Staff</span>
            </button>
            <button
              type="button"
              onClick={openPayrollModal}
              disabled={teamMembers.length === 0}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Run Payroll</span>
            </button>
          </div>
        )}
      </div>

      {/* Payroll Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Disbursed Payroll</div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatNPR(totalPaid)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending Payouts</div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatNPR(totalPending)}
          </div>
        </div>
      </div>

      {/* Payroll Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-cyan-600" />
          <h2 className="font-display text-base font-bold">Salary & Commission Payout Ledger</h2>
        </div>
        {visiblePayroll.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            No payroll records yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Staff / Trainer</th>
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-4 text-right">Base Salary</th>
                  <th className="py-3 px-4 text-right">Commission</th>
                  <th className="py-3 px-4 text-right">Net Payout</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {visiblePayroll.map((pr) => (
                  <tr key={pr.id}>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold">{pr.staffName}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {pr.staffRole === 'trainer' ? 'Trainer · Commission Eligible' : 'Reception Staff · Salaried'}
                        {pr.staffEmail ? ` · ${pr.staffEmail}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs">{pr.monthKey}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num">{formatNPR(pr.baseSalary)}</td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-cyan-600 dark:text-cyan-400">
                      {pr.staffRole === 'trainer' ? formatNPR(pr.commissionBonus) : 'N/A (Salaried)'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold">{formatNPR(pr.netPaid)}</td>
                    <td className="py-3.5 px-4 text-right">
                      {pr.status === 'paid' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Paid {pr.paidDate ? `(${formatGymDate(pr.paidDate, calendarMode)})` : ''}
                        </span>
                      ) : isAdmin ? (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(pr)}
                          className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                        >
                          Mark Paid
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">Pending</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admin Controls: Team Roster & V2 Feature Flags */}
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Team Roster & Role Assignment */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <h2 className="font-display text-base font-bold mb-4">Registered Users & Role Permissions</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {allUsers.map((u) => (
                <div key={u.uid} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{u.displayName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {u.email || u.phone || u.uid}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={u.role}
                      disabled={u.email === 'dollareyprofessor6@gmail.com'}
                      onChange={(e) =>
                        updateUserRoleAndComp({
                          user: u,
                          role: e.target.value as UserRole,
                          baseSalary: u.baseSalary ?? 18000,
                          commissionRatePct: e.target.value === 'trainer' ? u.commissionRatePct || 10 : 0,
                        })
                      }
                      className="h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      <option value="admin">Admin</option>
                      <option value="trainer">Trainer (Commission)</option>
                      <option value="reception_staff">Reception Staff</option>
                      <option value="client">Client</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>

            {roleInvites.length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Pending Email Invitations
                </div>
                <div className="space-y-1.5">
                  {roleInvites.map((inv) => (
                    <div key={inv.id} className="text-xs flex items-center justify-between">
                      <span>
                        {inv.displayName} ({inv.email}) — <strong>{inv.role === 'trainer' ? 'Trainer' : 'Reception'}</strong>
                      </span>
                      <span className={inv.claimed ? 'text-emerald-600' : 'text-amber-600'}>
                        {inv.claimed ? 'Active' : 'Awaiting Google Sign-In'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Admin V2 Feature Toggles */}
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-cyan-600" />
              <h2 className="font-display text-base font-bold">Version 2 Feature Toggles</h2>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-sm font-semibold">In-Shop Cafe & Coffee POS</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Show cafe items in Store POS and Client menu
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateAppSettings(profile.uid, { cafeEnabled: !appSettings.cafeEnabled })
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    appSettings.cafeEnabled
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {appSettings.cafeEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-sm font-semibold">10-Muscle Training Guide</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Home, Cardio & Heavy Full-Body guide in Client Portal
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateAppSettings(profile.uid, {
                      trainingGuideEnabled: !appSettings.trainingGuideEnabled,
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    appSettings.trainingGuideEnabled
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {appSettings.trainingGuideEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Run Payroll Modal */}
      {showPayrollModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">Generate Salary & Commission</h2>
              <button
                type="button"
                onClick={() => setShowPayrollModal(false)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePayroll} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Team Member</label>
                <select
                  value={selectedStaffUid}
                  onChange={(e) => handleStaffSelectChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {teamMembers.map((t) => (
                    <option key={t.uid} value={t.uid}>
                      {t.displayName} ({t.role === 'trainer' ? 'Trainer' : 'Reception'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Month (YYYY-MM)</label>
                  <input
                    type="month"
                    required
                    value={monthKey}
                    onChange={(e) => setMonthKey(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Base Salary (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={baseSalary}
                    onChange={(e) => setBaseSalary(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Trainer Commission (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    disabled={teamMembers.find((x) => x.uid === selectedStaffUid)?.role !== 'trainer'}
                    value={teamMembers.find((x) => x.uid === selectedStaffUid)?.role === 'trainer' ? commissionBonus : '0'}
                    onChange={(e) => setCommissionBonus(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Deductions (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    value={deductions}
                    onChange={(e) => setDeductions(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPayrollModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                >
                  {submitting ? 'Saving...' : 'Save Payroll'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invite Trainer / Reception Staff Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">Invite Trainer or Reception Staff</h2>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleInviteSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  placeholder="e.g., Hari Bahadur"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Google Email Address</label>
                <input
                  type="email"
                  required
                  value={invEmail}
                  onChange={(e) => setInvEmail(e.target.value)}
                  placeholder="trainer@gmail.com"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Role</label>
                <select
                  value={invRole}
                  onChange={(e) => setInvRole(e.target.value as ActorRole)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  <option value="trainer">Trainer (Commission Eligible on Admissions & Store)</option>
                  <option value="reception_staff">Reception Staff (Salaried, No Commission)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Base Salary (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={invSalary}
                    onChange={(e) => setInvSalary(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Commission Rate (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    disabled={invRole !== 'trainer'}
                    value={invRole === 'trainer' ? invCommission : '0'}
                    onChange={(e) => setInvCommission(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num disabled:opacity-50"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                >
                  {submitting ? 'Creating Invite...' : 'Save Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
