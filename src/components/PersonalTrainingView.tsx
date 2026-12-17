import React, { useMemo, useState } from 'react';
import { Dumbbell, Plus, X } from 'lucide-react';
import { recordPTSession } from '../services/gymService';
import {
  CalendarMode,
  Member,
  PTSession,
  StaffDirectoryEntry,
  UserProfile,
  UserRole,
} from '../types/gym';
import { formatGymDate, formatNPR, todayISO } from '../utils/nepaliDate';

interface PersonalTrainingViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  calendarMode: CalendarMode;
  members: Member[];
  staffList: StaffDirectoryEntry[];
  ptSessions: PTSession[];
}

export const PersonalTrainingView: React.FC<PersonalTrainingViewProps> = ({
  profile,
  effectiveRole,
  calendarMode,
  members,
  staffList,
  ptSessions,
}) => {
  const isAdmin = effectiveRole === 'admin';
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [trainerFilter, setTrainerFilter] = useState('all');

  const trainers = useMemo(() => {
    const list = staffList.filter((s) => s.role === 'trainer');
    if (effectiveRole === 'trainer' && !list.some((t) => t.uid === profile.uid)) {
      list.push({
        uid: profile.uid,
        displayName: profile.displayName,
        role: 'trainer',
        isActive: true,
      });
    }
    return list;
  }, [staffList, effectiveRole, profile]);

  const [memberId, setMemberId] = useState('');
  const [trainerUid, setTrainerUid] = useState('');
  const [sessionDate, setSessionDate] = useState(todayISO());
  const [focusArea, setFocusArea] = useState('Full Body Heavy');
  const [chargeAmount, setChargeAmount] = useState('2500');
  const [trainerPayout, setTrainerPayout] = useState('1500');
  const [notes, setNotes] = useState('');

  const openModal = () => {
    setErrorMsg(null);
    setMemberId(members[0]?.id ?? '');
    setTrainerUid(
      effectiveRole === 'trainer'
        ? profile.uid
        : trainers[0]?.uid ?? profile.uid
    );
    setSessionDate(todayISO());
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const member = members.find((m) => m.id === memberId);
    if (!member) {
      setErrorMsg('Please add or select a gym member first.');
      return;
    }
    const chosenTrainer =
      trainers.find((t) => t.uid === trainerUid) ?? {
        uid: profile.uid,
        displayName: profile.displayName,
      };
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await recordPTSession({
        member,
        trainerUid: chosenTrainer.uid,
        trainerName: chosenTrainer.displayName,
        sessionDate,
        focusArea,
        chargeAmount: Number(chargeAmount) || 0,
        trainerPayout: Number(trainerPayout) || 0,
        notes,
        actor: profile,
      });
      setShowModal(false);
      setNotes('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save PT log.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredSessions = useMemo(() => {
    return ptSessions.filter((s) => {
      if (effectiveRole === 'trainer' && !isAdmin) {
        return s.trainerUid === profile.uid || s.recordedByUid === profile.uid;
      }
      if (trainerFilter !== 'all') return s.trainerUid === trainerFilter;
      return true;
    });
  }, [ptSessions, effectiveRole, isAdmin, profile.uid, trainerFilter]);

  const totalCharge = filteredSessions.reduce((a, b) => a + b.chargeAmount, 0);
  const totalPayout = filteredSessions.reduce((a, b) => a + b.trainerPayout, 0);
  const totalMargin = filteredSessions.reduce((a, b) => a + b.netMargin, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold">Personal Training & Expenses</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Trainers log PT charges and trainer payouts directly with date tracking—automatically visible to Admin in real time.
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Log PT Session</span>
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">PT Charges Billed</div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold">{formatNPR(totalCharge)}</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Trainer Payout / Expenses</div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatNPR(totalPayout)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Gym Net PT Margin</div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-cyan-600 dark:text-cyan-400">
            {formatNPR(totalMargin)}
          </div>
        </div>
      </div>

      {isAdmin && trainers.length > 0 && (
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Filter Trainer:</span>
          <select
            value={trainerFilter}
            onChange={(e) => setTrainerFilter(e.target.value)}
            className="h-9 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium"
          >
            <option value="all">All Trainers</option>
            {trainers.map((t) => (
              <option key={t.uid} value={t.uid}>
                {t.displayName}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Sessions Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filteredSessions.length === 0 ? (
          <div className="py-14 text-center">
            <Dumbbell className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
            <div className="text-sm font-semibold">No PT sessions logged yet</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Log personal training charges and trainer payouts above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Date ({calendarMode})</th>
                  <th className="py-3.5 px-4">Member</th>
                  <th className="py-3.5 px-4">Trainer</th>
                  <th className="py-3.5 px-4">Focus & Notes</th>
                  <th className="py-3.5 px-4 text-right">Client Charge</th>
                  <th className="py-3.5 px-4 text-right">Trainer Expense</th>
                  <th className="py-3.5 px-4 text-right">Net Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredSessions.map((pt) => (
                  <tr key={pt.id}>
                    <td className="py-3.5 px-4 text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      {formatGymDate(pt.sessionDate, calendarMode)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold">{pt.memberName}</td>
                    <td className="py-3.5 px-4 text-xs font-medium">{pt.trainerName}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{pt.focusArea || 'Strength Training'}</div>
                      {pt.notes && <div className="truncate max-w-xs">{pt.notes}</div>}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold">
                      {formatNPR(pt.chargeAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-amber-600 dark:text-amber-400">
                      {formatNPR(pt.trainerPayout)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold text-cyan-600 dark:text-cyan-400">
                      {formatNPR(pt.netMargin)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Log PT Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">Log Personal Training</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-xs text-rose-600 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Member</label>
                <select
                  value={memberId}
                  onChange={(e) => setMemberId(e.target.value)}
                  required
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Trainer</label>
                  <select
                    value={trainerUid}
                    onChange={(e) => setTrainerUid(e.target.value)}
                    disabled={effectiveRole === 'trainer' && !isAdmin}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  >
                    {trainers.length === 0 ? (
                      <option value={profile.uid}>{profile.displayName}</option>
                    ) : (
                      trainers.map((t) => (
                        <option key={t.uid} value={t.uid}>
                          {t.displayName}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Date ({formatGymDate(sessionDate, calendarMode)})
                  </label>
                  <input
                    type="date"
                    required
                    value={sessionDate}
                    onChange={(e) => setSessionDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Client Charge (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={chargeAmount}
                    onChange={(e) => setChargeAmount(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Trainer Payout (NPR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={trainerPayout}
                    onChange={(e) => setTrainerPayout(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Focus Area</label>
                <input
                  type="text"
                  value={focusArea}
                  onChange={(e) => setFocusArea(e.target.value)}
                  placeholder="e.g., Chest & Triceps Heavy"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Session Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="PRs, weight targets, or injury notes"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                >
                  {submitting ? 'Saving...' : 'Save PT Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
