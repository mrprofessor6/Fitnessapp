import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { AdmissionsView, MemberFilterTab } from './components/AdmissionsView';
import { AppShell, NavTab } from './components/AppShell';
import { AuthScreen, parsePortalFromUrl, syncPortalInUrl } from './components/AuthScreen';
import { ClientPortalView } from './components/ClientPortalView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewDashboard } from './components/OverviewDashboard';
import { PayrollAndTeamView } from './components/PayrollAndTeamView';
import { PersonalTrainingView } from './components/PersonalTrainingView';
import { ReportsView } from './components/ReportsView';
import { StoreInventoryView } from './components/StoreInventoryView';
import { auth, db, handleFirestoreError, OperationType, signOutUser } from './firebase';
import {
  cleanupExpiredWorkoutLogs,
  ensureAppSettings,
  ensureDefaultMembershipPlans,
  ensureUserProfile,
  markNotificationRead,
  seedDemoData,
} from './services/gymService';
import {
  AdminNotification,
  AppSettings,
  CalendarMode,
  ClientOrder,
  Member,
  MembershipPlan,
  PaymentRecord,
  PayrollRecord,
  Product,
  PTSession,
  RoleInvite,
  SaleRecord,
  StaffDirectoryEntry,
  ThemeMode,
  UserProfile,
  UserRole,
  WorkoutLog,
} from './types/gym';

const DEFAULT_SETTINGS: AppSettings = {
  gymName: 'Manoj Fitness',
  cafeEnabled: false,
  trainingGuideEnabled: true,
  workoutTrackerEnabled: false,
  defaultTrainerCommissionPct: 10,
  updatedBy: 'system',
};

function ManojFitnessApp() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('mf_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [calendarMode, setCalendarMode] = useState<CalendarMode>(() => {
    const saved = localStorage.getItem('mf_cal');
    return saved === 'AD' ? 'AD' : 'BS';
  });

  const [urlPortalRole, setUrlPortalRole] = useState<UserRole | null>(() => parsePortalFromUrl());
  const [selectedPortal, setSelectedPortal] = useState<UserRole>(() => parsePortalFromUrl() ?? 'client');
  const [portalMismatchDismissed, setPortalMismatchDismissed] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [memberFilter, setMemberFilter] = useState<MemberFilterTab>('all');
  const [seeding, setSeeding] = useState(false);

  // Firestore Collections State
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [membershipPlans, setMembershipPlans] = useState<MembershipPlan[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [staffList, setStaffList] = useState<StaffDirectoryEntry[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [ptSessions, setPtSessions] = useState<PTSession[]>([]);
  const [payroll, setPayroll] = useState<PayrollRecord[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [roleInvites, setRoleInvites] = useState<RoleInvite[]>([]);
  const [clientOrders, setClientOrders] = useState<ClientOrder[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const cleanupDoneRef = useRef<string | null>(null);

  // Apply Dark/Light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('mf_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('mf_cal', calendarMode);
  }, [calendarMode]);

  // Auth Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setProfileError(null);
      if (user) {
        try {
          const prof = await ensureUserProfile(user);
          setProfile(prof);
          setActiveTab(prof.role === 'client' ? 'client' : 'overview');
          setPortalMismatchDismissed(false);
          if (prof.role === 'admin') {
            await Promise.all([
              ensureAppSettings(prof.uid),
              ensureDefaultMembershipPlans(),
            ]);
          }
        } catch (err) {
          console.error('Failed loading profile:', err);
          setProfileError(
            err instanceof Error
              ? err.message
              : 'Unable to load your Manoj Fitness account profile.'
          );
        }
      } else {
        setProfile(null);
        setPreviewRole(null);
        setPortalMismatchDismissed(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Adjust default tab when Admin previews another role
  const effectiveRole: UserRole =
    profile?.role === 'admin' && previewRole ? previewRole : profile?.role ?? 'client';

  useEffect(() => {
    if (effectiveRole === 'client') {
      setActiveTab('client');
    } else if (activeTab === 'client' && effectiveRole !== 'admin') {
      setActiveTab('overview');
    } else if (activeTab === 'reports' && effectiveRole !== 'admin') {
      setActiveTab('overview');
    }
  }, [effectiveRole]);

  // Firestore Real-time Subscriptions (strictly gated on authReady && profile)
  const uid = profile?.uid;
  const role = profile?.role;

  useEffect(() => {
    if (!authReady || !uid || !role) return;

    const unsubs: Array<() => void> = [];

    // 0. Live profile listener so role promotions reflect immediately
    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
      )
    );

    // 1. App Settings
    unsubs.push(
      onSnapshot(
        doc(db, 'appSettings', 'features'),
        (snap) => {
          if (snap.exists()) setAppSettings(snap.data() as AppSettings);
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'appSettings/features')
      )
    );

    // 2. Membership Plans (Student vs Regular durations & pricing)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'membershipPlans'), limit(40)),
        (snap) => setMembershipPlans(snap.docs.map((d) => d.data() as MembershipPlan)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'membershipPlans')
      )
    );

    // 3. Products
    unsubs.push(
      onSnapshot(
        query(collection(db, 'products'), limit(60)),
        (snap) => setProducts(snap.docs.map((d) => d.data() as Product)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'products')
      )
    );

    // 4. Staff Directory (non-PII roles & names)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'staffDirectory'), limit(40)),
        (snap) => setStaffList(snap.docs.map((d) => d.data() as StaffDirectoryEntry)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'staffDirectory')
      )
    );

    const isOps = role === 'admin' || role === 'trainer' || role === 'reception_staff';

    if (isOps) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'members'), limit(120)),
          (snap) => setMembers(snap.docs.map((d) => d.data() as Member)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'members')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'payments'), limit(150)),
          (snap) => setPayments(snap.docs.map((d) => d.data() as PaymentRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'sales'), limit(150)),
          (snap) => setSales(snap.docs.map((d) => d.data() as SaleRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'sales')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'ptSessions'), limit(150)),
          (snap) => setPtSessions(snap.docs.map((d) => d.data() as PTSession)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'ptSessions')
        )
      );

      const payrollQuery =
        role === 'admin'
          ? query(collection(db, 'payroll'), limit(100))
          : query(collection(db, 'payroll'), where('staffUid', '==', uid), limit(50));

      unsubs.push(
        onSnapshot(
          payrollQuery,
          (snap) => setPayroll(snap.docs.map((d) => d.data() as PayrollRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'payroll')
        )
      );
    } else {
      // Client-scoped queries (never triggers blanket PII read)
      unsubs.push(
        onSnapshot(
          query(collection(db, 'members'), where('userId', '==', uid), limit(5)),
          (snap) => setMembers(snap.docs.map((d) => d.data() as Member)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'members')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'ptSessions'), where('memberUserId', '==', uid), limit(50)),
          (snap) => setPtSessions(snap.docs.map((d) => d.data() as PTSession)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'ptSessions')
        )
      );
    }

    // Client orders (ops read all recent orders; clients read only their own)
    const ordersQuery = isOps
      ? query(collection(db, 'clientOrders'), limit(100))
      : query(collection(db, 'clientOrders'), where('userId', '==', uid), limit(60));
    unsubs.push(
      onSnapshot(
        ordersQuery,
        (snap) => setClientOrders(snap.docs.map((d) => d.data() as ClientOrder)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'clientOrders')
      )
    );

    // Personal workout logs (always scoped to current uid)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'workoutLogs'), where('userId', '==', uid), limit(120)),
        (snap) => {
          const logs = snap.docs.map((d) => d.data() as WorkoutLog);
          setWorkoutLogs(logs);
          if (cleanupDoneRef.current !== uid && logs.length > 0) {
            cleanupDoneRef.current = uid;
            cleanupExpiredWorkoutLogs(logs).catch(() => {});
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'workoutLogs')
      )
    );

    if (role === 'admin') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(25)),
          (snap) => setNotifications(snap.docs.map((d) => d.data() as AdminNotification)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(60)),
          (snap) => setAllUsers(snap.docs.map((d) => d.data() as UserProfile)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'roleInvites'), limit(40)),
          (snap) => setRoleInvites(snap.docs.map((d) => d.data() as RoleInvite)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'roleInvites')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, role]);

  const handleSeedDemo = async () => {
    if (!profile || profile.role !== 'admin') return;
    setSeeding(true);
    try {
      await seedDemoData(profile);
    } finally {
      setSeeding(false);
    }
  };

  if (fbUser && profileError) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Account Setup Interrupted
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
            {profileError}
          </p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex-1 h-10 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={signOutUser}
              className="h-10 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!authReady || (fbUser && !profile)) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-slate-600 dark:text-slate-300 gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-cyan-600" />
        <span className="text-sm font-medium">Loading Manoj Fitness...</span>
      </div>
    );
  }

  const handleSelectPortal = (nextRole: UserRole) => {
    setSelectedPortal(nextRole);
    setUrlPortalRole(nextRole);
    syncPortalInUrl(nextRole);
  };

  if (!fbUser || !profile) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        selectedPortal={selectedPortal}
        onSelectPortal={handleSelectPortal}
      />
    );
  }

  if (urlPortalRole && urlPortalRole !== profile.role && !portalMismatchDismissed) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        selectedPortal={urlPortalRole}
        onSelectPortal={handleSelectPortal}
        portalMismatch={{
          expectedRole: urlPortalRole,
          actualProfile: profile,
          onOpenAuthorized: () => {
            setUrlPortalRole(profile.role);
            setSelectedPortal(profile.role);
            syncPortalInUrl(profile.role);
            setPortalMismatchDismissed(true);
          },
          onSignOut: signOutUser,
        }}
      />
    );
  }

  const matchingClientMembers = members.filter((m) => m.userId === profile.uid);
  const clientMemberRecord =
    matchingClientMembers.length > 0
      ? [...matchingClientMembers].sort((a, b) => b.expiryDate.localeCompare(a.expiryDate))[0]
      : profile.role === 'admin' && previewRole === 'client'
      ? members[0] ?? null
      : null;

  return (
    <AppShell
      profile={profile}
      effectiveRole={effectiveRole}
      previewRole={previewRole}
      onChangePreviewRole={setPreviewRole}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      calendarMode={calendarMode}
      onToggleCalendar={() => setCalendarMode((m) => (m === 'BS' ? 'AD' : 'BS'))}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      notifications={notifications}
      onMarkRead={markNotificationRead}
      onSignOut={signOutUser}
    >
      {activeTab === 'overview' && (
        <OverviewDashboard
          profile={profile}
          effectiveRole={effectiveRole}
          calendarMode={calendarMode}
          members={members}
          payments={payments}
          products={products}
          sales={sales}
          ptSessions={ptSessions}
          payroll={payroll}
          notifications={notifications}
          onNavigate={(tab, nextFilter) => {
            if (nextFilter) setMemberFilter(nextFilter);
            setActiveTab(tab);
          }}
          onSeedDemo={handleSeedDemo}
          seeding={seeding}
        />
      )}

      {activeTab === 'admissions' && (
        <AdmissionsView
          profile={profile}
          effectiveRole={effectiveRole}
          calendarMode={calendarMode}
          members={members}
          membershipPlans={membershipPlans}
          clientOrders={clientOrders}
          allUsers={allUsers}
          initialFilter={memberFilter}
        />
      )}

      {activeTab === 'store' && (
        <StoreInventoryView
          profile={profile}
          effectiveRole={effectiveRole}
          calendarMode={calendarMode}
          products={products}
          sales={sales}
          clientOrders={clientOrders}
          appSettings={appSettings}
        />
      )}

      {activeTab === 'pt' && (
        <PersonalTrainingView
          profile={profile}
          effectiveRole={effectiveRole}
          calendarMode={calendarMode}
          members={members}
          staffList={staffList}
          ptSessions={ptSessions}
        />
      )}

      {activeTab === 'payroll' && (
        <PayrollAndTeamView
          profile={profile}
          effectiveRole={effectiveRole}
          calendarMode={calendarMode}
          allUsers={allUsers}
          staffList={staffList}
          roleInvites={roleInvites}
          payroll={payroll}
          members={members}
          payments={payments}
          sales={sales}
          appSettings={appSettings}
        />
      )}

      {activeTab === 'reports' && effectiveRole === 'admin' && (
        <ReportsView
          calendarMode={calendarMode}
          allUsers={allUsers}
          members={members}
          payments={payments}
          sales={sales}
          ptSessions={ptSessions}
          payroll={payroll}
          appSettings={appSettings}
        />
      )}

      {activeTab === 'client' && (
        <ClientPortalView
          profile={profile}
          calendarMode={calendarMode}
          memberRecord={clientMemberRecord}
          membershipPlans={membershipPlans}
          ptSessions={ptSessions}
          products={products}
          clientOrders={clientOrders}
          workoutLogs={workoutLogs}
          appSettings={appSettings}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ManojFitnessApp />
    </ErrorBoundary>
  );
}
