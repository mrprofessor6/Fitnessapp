import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Plus, RefreshCw, Search, Settings, Trash2, UserPlus, Wallet, X, XCircle } from 'lucide-react';
import {
  activateApprovedRenewalOrder,
  approveClientOrder,
  collectDueOrRenew,
  createAdmission,
  DEFAULT_MEMBERSHIP_PLANS,
  deleteMembershipPlan,
  ensureDefaultMembershipPlans,
  rejectClientOrder,
  saveMembershipPlan,
} from '../services/gymService';
import {
  CalendarMode,
  ClientOrder,
  Member,
  MembershipPlan,
  PaymentMethod,
  PlanAudience,
  UserProfile,
  UserRole,
} from '../types/gym';
import {
  addMonthsISO,
  daysRemaining,
  formatGymDate,
  formatNPR,
  todayISO,
} from '../utils/nepaliDate';
import { formatPaymentMethod } from '../utils/paymentHelpers';

export type MemberFilterTab = 'all' | 'active' | 'due' | 'paid' | 'expiring';

interface AdmissionsViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  calendarMode: CalendarMode;
  members: Member[];
  membershipPlans: MembershipPlan[];
  clientOrders: ClientOrder[];
  allUsers?: UserProfile[];
  initialFilter?: MemberFilterTab;
}

export const AdmissionsView: React.FC<AdmissionsViewProps> = ({
  profile,
  effectiveRole,
  calendarMode,
  members,
  membershipPlans,
  clientOrders,
  allUsers = [],
  initialFilter,
}) => {
  const isAdmin = effectiveRole === 'admin';
  const isTrainer = effectiveRole === 'trainer';
  const [search, setSearch] = useState('');
  const [reviewingOrderId, setReviewingOrderId] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<MemberFilterTab>(initialFilter ?? 'all');
  const [staffFilter, setStaffFilter] = useState<string>('all');

  useEffect(() => {
    if (initialFilter) {
      setStatusFilter(initialFilter);
    }
  }, [initialFilter]);

  const [showAdmissionModal, setShowAdmissionModal] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [dueModal, setDueModal] = useState<{ member: Member; mode: 'due_clearance' | 'renewal' } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activePlans = useMemo(() => {
    const source = membershipPlans.length > 0 ? membershipPlans : DEFAULT_MEMBERSHIP_PLANS;
    return source
      .filter((p) => p.isActive)
      .sort((a, b) => a.audience.localeCompare(b.audience) || a.durationMonths - b.durationMonths);
  }, [membershipPlans]);

  const studentPlans = useMemo(() => activePlans.filter((p) => p.audience === 'student'), [activePlans]);
  const regularPlans = useMemo(() => activePlans.filter((p) => p.audience === 'regular'), [activePlans]);

  // New admission form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [linkedUserId, setLinkedUserId] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [planName, setPlanName] = useState(DEFAULT_MEMBERSHIP_PLANS[0].name);
  const [planMonths, setPlanMonths] = useState(DEFAULT_MEMBERSHIP_PLANS[0].durationMonths);
  const [admissionDate, setAdmissionDate] = useState(todayISO());
  const [totalFee, setTotalFee] = useState(String(DEFAULT_MEMBERSHIP_PLANS[0].price));
  const [paidAmount, setPaidAmount] = useState(String(DEFAULT_MEMBERSHIP_PLANS[0].price));
  const [method, setMethod] = useState<PaymentMethod>('cash');

  // Collect due / renew form state
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('cash');
  const [collectDate, setCollectDate] = useState(todayISO());
  const [renewPlanId, setRenewPlanId] = useState('');
  const [renewMonths, setRenewMonths] = useState(1);
  const [renewFee, setRenewFee] = useState('1200');

  // Admin Plan editor state
  const [editingPlanId, setEditingPlanId] = useState<string | undefined>(undefined);
  const [pName, setPName] = useState('');
  const [pAudience, setPAudience] = useState<PlanAudience>('student');
  const [pMonths, setPMonths] = useState('1');
  const [pPrice, setPPrice] = useState('1200');
  const [pActive, setPActive] = useState(true);

  const staffOptions = useMemo(() => {
    const map = new Map<string, string>();
    members.forEach((m) =>
      map.set(
        m.enrolledByUid,
        `${m.enrolledByName} (${
          m.enrolledByRole === 'trainer'
            ? 'Trainer'
            : m.enrolledByRole === 'reception_staff'
            ? 'Reception'
            : 'Admin'
        })`
      )
    );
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
        (statusFilter === 'paid' && m.dueAmount <= 0) ||
        (statusFilter === 'active' && daysRemaining(m.expiryDate) >= 0) ||
        (statusFilter === 'expiring' && daysRemaining(m.expiryDate) <= 7);
      const matchesStaff = staffFilter === 'all' || m.enrolledByUid === staffFilter;
      return matchesSearch && matchesStatus && matchesStaff;
    });
  }, [members, search, statusFilter, staffFilter]);

  const openAdmissionModal = () => {
    const first = activePlans[0] ?? DEFAULT_MEMBERSHIP_PLANS[0];
    setSelectedPlanId(first.id);
    setPlanName(first.name);
    setPlanMonths(first.durationMonths);
    setTotalFee(String(first.price));
    setPaidAmount(String(first.price));
    setAdmissionDate(todayISO());
    setLinkedUserId('');
    setErrorMsg(null);
    setShowAdmissionModal(true);
  };

  const unlinkedClientAccounts = useMemo(() => {
    const linkedIds = new Set(members.map((m) => m.userId).filter(Boolean));
    return allUsers.filter((u) => u.role === 'client' && !linkedIds.has(u.uid));
  }, [allUsers, members]);

  const handleSelectPlan = (planId: string) => {
    setSelectedPlanId(planId);
    const p = activePlans.find((x) => x.id === planId);
    if (p) {
      setPlanName(p.name);
      setPlanMonths(p.durationMonths);
      setTotalFee(String(p.price));
      setPaidAmount(String(p.price));
    }
  };

  const handleSelectRenewPlan = (planId: string) => {
    setRenewPlanId(planId);
    const p = activePlans.find((x) => x.id === planId);
    if (p && dueModal) {
      setRenewMonths(p.durationMonths);
      setRenewFee(String(p.price));
      setCollectAmount(String(dueModal.member.dueAmount + p.price));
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
        userId: linkedUserId || undefined,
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
      setLinkedUserId('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save admission.');
    } finally {
      setSubmitting(false);
    }
  };

  const openDueModal = (member: Member, mode: 'due_clearance' | 'renewal') => {
    setDueModal({ member, mode });
    setCollectDate(todayISO());
    setErrorMsg(null);
    if (mode === 'due_clearance') {
      setCollectAmount(String(member.dueAmount));
    } else {
      const first = activePlans[0] ?? DEFAULT_MEMBERSHIP_PLANS[0];
      setRenewPlanId(first.id);
      setRenewMonths(first.durationMonths);
      setRenewFee(String(first.price));
      setCollectAmount(String(member.dueAmount + first.price));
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

  const startEditPlan = (plan?: MembershipPlan) => {
    if (!plan) {
      setEditingPlanId(undefined);
      setPName('');
      setPAudience('student');
      setPMonths('1');
      setPPrice('1200');
      setPActive(true);
    } else {
      setEditingPlanId(plan.id);
      setPName(plan.name);
      setPAudience(plan.audience);
      setPMonths(String(plan.durationMonths));
      setPPrice(String(plan.price));
      setPActive(plan.isActive);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await saveMembershipPlan({
        id: editingPlanId,
        name: pName,
        audience: pAudience,
        durationMonths: Number(pMonths) || 1,
        price: Number(pPrice) || 0,
        isActive: pActive,
      });
      startEditPlan(undefined);
    } finally {
      setSubmitting(false);
    }
  };

  const totalDueSum = filteredMembers.reduce((acc, m) => acc + m.dueAmount, 0);
  const computedExpiry = addMonthsISO(admissionDate, Math.max(1, planMonths));

  const pendingRenewals = useMemo(() => {
    return clientOrders.filter((o) => {
      if (o.orderType !== 'renewal' || o.status !== 'pending') return false;
      if (isTrainer && profile.role === 'trainer') {
        return !o.enrolledByUid || o.enrolledByUid === profile.uid;
      }
      return true;
    });
  }, [clientOrders, isTrainer, profile.role, profile.uid]);

  // Previously approved new-user renewal orders that had no linked member record yet
  const unactivatedApprovedRenewals = useMemo(() => {
    const memberByUserId = new Set(members.map((m) => m.userId).filter(Boolean));
    return clientOrders.filter(
      (o) =>
        o.orderType === 'renewal' &&
        o.status === 'approved' &&
        !o.memberId &&
        !memberByUserId.has(o.userId)
    );
  }, [clientOrders, members]);

  const handleApproveRenewal = async (order: ClientOrder) => {
    setOrderNotice(null);
    setReviewingOrderId(order.id);
    try {
      const res = await approveClientOrder(order, profile);
      const daysLabel =
        res.daysLeft !== undefined && res.expiryDate
          ? ` Active until ${formatGymDate(res.expiryDate, calendarMode)} (${res.daysLeft}d left).`
          : '';
      setOrderNotice(
        res.createdMember
          ? `Activated new member ${order.customerName} (${formatNPR(order.totalAmount)}).${daysLabel}`
          : `Approved renewal for ${order.customerName} (${formatNPR(order.totalAmount)}).${daysLabel}`
      );
    } catch (err) {
      setOrderNotice(err instanceof Error ? err.message : 'Unable to approve renewal.');
    } finally {
      setReviewingOrderId(null);
    }
  };

  const handleActivatePastRenewal = async (order: ClientOrder) => {
    setOrderNotice(null);
    setReviewingOrderId(order.id);
    try {
      const res = await activateApprovedRenewalOrder(order, profile);
      const daysLabel =
        res.daysLeft !== undefined && res.expiryDate
          ? ` Valid until ${formatGymDate(res.expiryDate, calendarMode)} (${res.daysLeft}d left).`
          : '';
      setOrderNotice(
        `Activated membership days for ${order.customerName} (${order.itemName}).${daysLabel}`
      );
    } catch (err) {
      setOrderNotice(err instanceof Error ? err.message : 'Unable to activate membership.');
    } finally {
      setReviewingOrderId(null);
    }
  };

  const handleRejectRenewal = async (order: ClientOrder) => {
    setOrderNotice(null);
    setReviewingOrderId(order.id);
    try {
      await rejectClientOrder(order, profile, 'Rejected during payment check');
      setOrderNotice(`Rejected renewal request from ${order.customerName}.`);
    } catch (err) {
      setOrderNotice(err instanceof Error ? err.message : 'Unable to reject renewal.');
    } finally {
      setReviewingOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold">Admissions & Member CRM</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Select Student or Regular/Worker membership plans for automatic pricing, expiry calculation, and due tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                startEditPlan(undefined);
                setShowPlanModal(true);
              }}
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Settings className="w-4 h-4 text-cyan-600" />
              <span>Manage Plans</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAdmissionModal}
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Admission</span>
          </button>
        </div>
      </div>

      {/* Pending Member Renewal Requests Queue */}
      {(pendingRenewals.length > 0 || unactivatedApprovedRenewals.length > 0 || orderNotice) && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-cyan-200 dark:border-cyan-900/70 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-600" />
              <h2 className="font-display text-sm font-bold">
                Pending Renewal Approvals ({pendingRenewals.length})
              </h2>
            </div>
            {isTrainer && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Showing new requests &amp; members enrolled by you
              </span>
            )}
          </div>

          {orderNotice && (
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
              <span>{orderNotice}</span>
              <button
                type="button"
                onClick={() => setOrderNotice(null)}
                className="text-xs font-semibold text-cyan-600 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {pendingRenewals.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingRenewals.map((order) => {
                const busy = reviewingOrderId === order.id;
                const canReview =
                  profile.role === 'admin' ||
                  profile.role === 'reception_staff' ||
                  (profile.role === 'trainer' &&
                    (!order.enrolledByUid || order.enrolledByUid === profile.uid));
                return (
                  <div
                    key={order.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold">
                        {order.customerName}{' '}
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                          · {order.itemName}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                        {formatNPR(order.totalAmount)} · {formatPaymentMethod(order.paymentMethod)}
                        {order.paymentRef ? ` · Ref: ${order.paymentRef}` : ''} ·{' '}
                        {formatGymDate(order.date, calendarMode)}
                        {!order.memberId ? ' · New user — activates plan & days' : ''}
                      </div>
                    </div>
                    {canReview && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleApproveRenewal(order)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRejectRenewal(order)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 disabled:opacity-50 text-xs font-semibold whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {unactivatedApprovedRenewals.length > 0 && (
            <div className="pt-3 border-t border-amber-200 dark:border-amber-900/60 space-y-2.5">
              <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                Approved Orders Missing Member Days ({unactivatedApprovedRenewals.length})
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                These payments were approved earlier without creating a linked member profile. Click Activate &amp; Add Days to add remaining days directly to the member&apos;s account.
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {unactivatedApprovedRenewals.map((order) => {
                  const busy = reviewingOrderId === order.id;
                  return (
                    <div
                      key={order.id}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">
                          {order.customerName}{' '}
                          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                            · {order.itemName}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                          {formatNPR(order.totalAmount)} · Approved {formatGymDate(order.date, calendarMode)}
                          {order.reviewedByName ? ` · By ${order.reviewedByName}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleActivatePastRenewal(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{busy ? 'Activating...' : 'Activate & Add Days'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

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
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            {(['all', 'active', 'due', 'paid', 'expiring'] as const).map((tab) => (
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
                {tab === 'due' ? 'With Due' : tab === 'paid' ? 'Paid Full' : tab}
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
              {isAdmin && unlinkedClientAccounts.length > 0 && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Link to Registered User Account (optional)
                  </label>
                  <select
                    value={linkedUserId}
                    onChange={(e) => {
                      const uid = e.target.value;
                      setLinkedUserId(uid);
                      const u = unlinkedClientAccounts.find((acc) => acc.uid === uid);
                      if (u) {
                        if (!fullName.trim()) setFullName(u.displayName);
                        if (!phone.trim() && u.phone) setPhone(u.phone);
                        if (!email.trim() && u.email) setEmail(u.email);
                      }
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    <option value="">Create walk-in / unlinked record</option>
                    {unlinkedClientAccounts.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} {u.email ? `(${u.email})` : u.phone ? `(${u.phone})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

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
                  <label className="block text-xs font-medium mb-1">Membership Plan (Auto-Calculates)</label>
                  <select
                    value={selectedPlanId}
                    onChange={(e) => handleSelectPlan(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    {studentPlans.length > 0 && (
                      <optgroup label="Student Plans">
                        {studentPlans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.durationMonths}m) — {formatNPR(p.price)}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {regularPlans.length > 0 && (
                      <optgroup label="Members & Workers">
                        {regularPlans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.durationMonths}m) — {formatNPR(p.price)}
                          </option>
                        ))}
                      </optgroup>
                    )}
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
                  <label className="block text-xs font-medium mb-1">Plan Fee (NPR)</label>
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
                    <option value="fonepay">Fonepay / QR</option>
                    <option value="esewa">eSewa</option>
                    <option value="khalti">Khalti</option>
                    <option value="bank">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span>
                    Enrolled by <strong>{profile.displayName}</strong> (
                    {profile.role === 'trainer' ? 'Commission Eligible' : profile.role === 'reception_staff' ? 'Salaried Reception' : 'Admin'})
                  </span>
                  <span className="font-mono-num font-bold text-amber-600 dark:text-amber-400">
                    Due: {formatNPR(Math.max(0, (Number(totalFee) || 0) - (Number(paidAmount) || 0)))}
                  </span>
                </div>
                <div className="text-slate-500 dark:text-slate-400 font-mono-num">
                  Duration: {planMonths} month(s) · Valid until {formatGymDate(computedExpiry, calendarMode)}
                </div>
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
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">Select Renewal Plan</label>
                    <select
                      value={renewPlanId}
                      onChange={(e) => handleSelectRenewPlan(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    >
                      {activePlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.durationMonths}m) — {formatNPR(p.price)}
                        </option>
                      ))}
                    </select>
                  </div>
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
                </>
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
                    <option value="fonepay">Fonepay / QR</option>
                    <option value="esewa">eSewa</option>
                    <option value="khalti">Khalti</option>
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

      {/* Admin Manage Membership Plans Modal */}
      {showPlanModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold">Manage Membership Plans</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure duration (months) and prices for Students and Members/Workers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {membershipPlans.length === 0 && (
              <div className="p-3.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 flex items-center justify-between gap-3">
                <span className="text-xs">Load the initial Student & Members/Workers plans into Firestore?</span>
                <button
                  type="button"
                  onClick={() => ensureDefaultMembershipPlans()}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white text-xs font-semibold shrink-0"
                >
                  Load Initial Plans
                </button>
              </div>
            )}

            {/* Existing Plans List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              {(membershipPlans.length > 0 ? membershipPlans : DEFAULT_MEMBERSHIP_PLANS).map((plan) => (
                <div key={plan.id} className="p-3.5 flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{plan.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      {plan.audience === 'student' ? 'Student' : 'Members & Workers'} · {plan.durationMonths} month(s) · {formatNPR(plan.price)}
                      {!plan.isActive ? ' · Inactive' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditPlan(plan as MembershipPlan)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                    >
                      Edit
                    </button>
                    {membershipPlans.length > 0 && (
                      <button
                        type="button"
                        onClick={() => deleteMembershipPlan(plan.id)}
                        title="Delete Plan"
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Add / Edit Form */}
            <form onSubmit={handleSavePlan} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-bold">
                {editingPlanId ? 'Edit Membership Plan' : 'Add New Plan'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Plan Name</label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="e.g., Student — 3 Months"
                    className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select
                    value={pAudience}
                    onChange={(e) => setPAudience(e.target.value as PlanAudience)}
                    className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="student">Student</option>
                    <option value="regular">Members & Workers</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Months</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    required
                    value={pMonths}
                    onChange={(e) => setPMonths(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Price (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
                  />
                </div>
                <div className="flex items-end">
                  <label className="inline-flex items-center gap-2 text-xs font-medium pb-2">
                    <input
                      type="checkbox"
                      checked={pActive}
                      onChange={(e) => setPActive(e.target.checked)}
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                {editingPlanId && (
                  <button
                    type="button"
                    onClick={() => startEditPlan(undefined)}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-semibold"
                  >
                    New Instead
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                >
                  {submitting ? 'Saving...' : editingPlanId ? 'Update Plan' : 'Add Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
