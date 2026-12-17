import React, { useMemo, useState } from 'react';
import { Calendar, Plus, RefreshCw, Search, UserPlus, Wallet, X } from 'lucide-react';
import { collectDueOrRenew, createAdmission } from '../services/gymService';
import {
  CalendarMode,
  Member,
  PaymentMethod,
  UserProfile,
} from '../types/gym';
import {
  daysRemaining,
  formatGymDate,
  formatNPR,
  todayISO,
} from '../utils/nepaliDate';

interface AdmissionsViewProps {
  profile: UserProfile;
  calendarMode: CalendarMode;
  members: Member[];
}

const PLAN_PRESETS = [
  { name: 'Monthly Standard', months: 1, fee: 3000 },
  { name: 'Quarterly Strength', months: 3, fee: 8500 },
  { name: 'Half-Year Cardio + Lift', months: 6, fee: 14500 },
  { name: 'Annual Transformation', months: 12, fee: 24000 },
];

export const AdmissionsView: React.FC<AdmissionsViewProps> = ({
  profile,
  calendarMode,
  members,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'due' | 'active' | 'expiring'>('all');
  const [staffFilter, setStaffFilter] = useState<string>('all');

  const [showAdmissionModal, setShowAdmissionModal] = useState(false);
  const [dueModal, setDueModal] = useState<{ member: Member; mode: 'due_clearance' | 'renewal' } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New admission form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [planName, setPlanName] = useState(PLAN_PRESETS[0].name);
  const [planMonths, setPlanMonths] = useState(PLAN_PRESETS[0].months);
  const [admissionDate, setAdmissionDate] = useState(todayISO());
  const [totalFee, setTotalFee] = useState(String(PLAN_PRESETS[0].fee));
  const [paidAmount, setPaidAmount] = useState(String(PLAN_PRESETS[0].fee));
  const [method, setMethod] = useState<PaymentMethod>('cash');

  // Collect due / renew form state
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('cash');
  const [collectDate, setCollectDate] = useState(todayISO());
  const [renewMonths, setRenewMonths] = useState(1);
  const [renewFee, setRenewFee] = useState('3000');

  const staffOptions = useMemo(() => {
    const map = new Map<string, string>();
    members.forEach((m) => map.set(m.enrolledByUid, `${m.enrolledByName} (${m.enrolledByRole === 'trainer' ? 'Trainer' : m.enrolledByRole === 'reception_staff' ? 'Reception' : 'Admin'})`));
    return Array.from(map.entries());
  }, [members]);

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.enrolledByName.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'due' && m.dueAmount > 0) ||
        (statusFilter === 'active' && daysRemaining(m.expiryDate) > 7) ||
        (statusFilter === 'expiring' && daysRemaining(m.expiryDate) <= 7);
      const matchesStaff = staffFilter === 'all' || m.enrolledByUid === staffFilter;
      return matchesSearch && matchesStatus && matchesStaff;
    });
  }, [members, search, statusFilter, staffFilter]);

  const handleSelectPreset = (name: string) => {
    const p = PLAN_PRESETS.find((x) => x.name === name);
    if (p) {
      setPlanName(p.name);
      setPlanMonths(p.months);
      setTotalFee(String(p.fee));
      setPaidAmount(String(p.fee));
    }
  };

  const handleCreateAdmission = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await createAdmission({
        fullName,
        phone,
        email,
        planName,
        planMonths,
        admissionDate,
        totalFee: Number(totalFee) || 0,
        paidAmount: Number(paidAmount) || 0,
        method,
        actor: profile,
      });
      setShowAdmissionModal(false);
      setFullName('');
      setPhone('');
      setEmail('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save admission.');
    } finally {
      setSubmitting(false);
    }
  };

  const openDueModal = (member: Member, mode: 'due_clearance' | 'renewal') => {
    setDueModal({ member, mode });
    setCollectDate(todayISO());
    if (mode === 'due_clearance') {
      setCollectAmount(String(member.dueAmount));
    } else {
      setRenewMonths(1);
      setRenewFee('3000');
      setCollectAmount(String(member.dueAmount + 3000));
    }
  };

  const handleDueOrRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dueModal) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await collectDueOrRenew({
        member: dueModal.member,
        mode: dueModal.mode,
        amount: Number(collectAmount) || 0,
        method: collectMethod,
        date: collectDate,
        renewMonths: dueModal.mode === 'renewal' ? renewMonths : undefined,
        renewFee: dueModal.mode === 'renewal' ? Number(renewFee) || 0 : undefined,
        actor: profile,
      });
      setDueModal(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalDueSum = filteredMembers.reduce((acc, m) => acc + m.dueAmount, 0);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold">Admissions & Member CRM</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track admission dates, paid fees, due balances, and which Trainer or Reception Staff enrolled each member.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdmissionModal(true)}
          className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Admission</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search member name, phone, or enrolled by..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(['all', 'due', 'active', 'expiring'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  statusFilter === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab === 'due' ? 'With Due' : tab}
              </button>
            ))}
          </div>

          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
          >
            <option value="all">All Enrolled By</option>
            {staffOptions.map(([uid, label]) => (
              <option key={uid} value={uid}>
                {label}
              </option>
            ))}
          </select>

          <div className="text-xs font-mono-num font-semibold text-amber-600 dark:text-amber-400 px-2">
            Filtered Dues: {formatNPR(totalDueSum)}
          </div>
        </div>
      </div>

      {/* Members Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filteredMembers.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <UserPlus className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
            <div className="text-sm font-semibold">No matching members</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Click New Admission above to enroll a member and start tracking dues.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Member</th>
                  <th className="py-3.5 px-4">Plan & Dates ({calendarMode})</th>
                  <th className="py-3.5 px-4">Enrolled By</th>
                  <th className="py-3.5 px-4 text-right">Paid</th>
                  <th className="py-3.5 px-4 text-right">Due</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredMembers.map((m) => {
                  const rem = daysRemaining(m.expiryDate);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{m.fullName}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                          {m.phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-semibold">{m.planName}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                          {formatGymDate(m.admissionDate, calendarMode)} ·{' '}
                          <span
                            className={
                              rem < 0
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : rem <= 7
                                ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {rem < 0 ? `Expired (${Math.abs(rem)}d ago)` : `${rem}d left`}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {m.enrolledByName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {m.enrolledByRole === 'trainer'
                            ? 'Trainer · Commission Eligible'
                            : m.enrolledByRole === 'reception_staff'
                            ? 'Reception · Salaried'
                            : 'Admin'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatNPR(m.paidAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-bold">
                        {m.dueAmount > 0 ? (
                          <span className="text-amber-600 dark:text-amber-400">{formatNPR(m.dueAmount)}</span>
                        ) : (
                          <span className="text-slate-400">Settled</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {m.dueAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => openDueModal(m, 'due_clearance')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/50 whitespace-nowrap"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>Pay Due</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openDueModal(m, 'renewal')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Renew</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Admission Modal */}
      {showAdmissionModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">New Member Admission</h2>
              <button
                type="button"
                onClick={() => setShowAdmissionModal(false)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-xs text-rose-600 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateAdmission} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Suman Shrestha"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9841000000"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Membership Plan</label>
                  <select
                    value={planName}
                    onChange={(e) => handleSelectPreset(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    {PLAN_PRESETS.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name} ({p.months}m)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Admission Date ({calendarMode === 'BS' ? formatGymDate(admissionDate, 'BS') : 'AD'})
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="date"
                      required
                      value={admissionDate}
                      onChange={(e) => setAdmissionDate(e.target.value)}
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Total Fee (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={totalFee}
                    onChange={(e) => setTotalFee(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Paid Now (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Method</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    <option value="cash">Cash</option>
                    <option value="qr">Fonepay / QR</option>
                    <option value="bank">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-xs">
                <span>
                  Enrolled under: <strong>{profile.displayName}</strong> (
                  {profile.role === 'trainer' ? 'Commission Eligible' : profile.role === 'reception_staff' ? 'Salaried Reception' : 'Admin'})
                </span>
                <span className="font-mono-num font-bold text-amber-600 dark:text-amber-400">
                  Due: {formatNPR(Math.max(0, (Number(totalFee) || 0) - (Number(paidAmount) || 0)))}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdmissionModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {submitting ? 'Saving...' : 'Confirm Admission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect Due / Renew Modal */}
      {dueModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">
                {dueModal.mode === 'renewal' ? 'Renew Membership' : 'Collect Due Balance'}
              </h2>
              <button
                type="button"
                onClick={() => setDueModal(null)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDueOrRenew} className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs space-y-1">
                <div className="font-semibold text-sm">{dueModal.member.fullName}</div>
                <div className="text-slate-500 dark:text-slate-400">
                  Current Due: <span className="font-mono-num font-bold text-amber-600">{formatNPR(dueModal.member.dueAmount)}</span>
                </div>
              </div>

              {dueModal.mode === 'renewal' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Extend Months</label>
                    <input
                      type="number"
                      min="1"
                      max="36"
                      value={renewMonths}
                      onChange={(e) => setRenewMonths(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Renewal Fee (NPR)</label>
                    <input
                      type="number"
                      min="0"
                      value={renewFee}
                      onChange={(e) => setRenewFee(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Amount Collected (NPR)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={collectAmount}
                    onChange={(e) => setCollectAmount(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Method</label>
                  <select
                    value={collectMethod}
                    onChange={(e) => setCollectMethod(e.target.value as PaymentMethod)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    <option value="cash">Cash</option>
                    <option value="qr">Fonepay / QR</option>
                    <option value="bank">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Payment Date ({formatGymDate(collectDate, calendarMode)})
                </label>
                <input
                  type="date"
                  required
                  value={collectDate}
                  onChange={(e) => setCollectDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDueModal(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                >
                  {submitting ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
