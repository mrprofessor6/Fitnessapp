import React, { useState } from 'react';
import { ConfirmationResult } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Dumbbell,
  ExternalLink,
  Lock,
  LogOut,
  Mail,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  confirmPhoneOtpWithName,
  FIREBASE_PROJECT_ID,
  sendPhoneOtp,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../firebase';
import { ThemeMode, UserProfile, UserRole } from '../types/gym';

export interface PortalDefinition {
  role: UserRole;
  slug: 'admin' | 'trainer' | 'staff' | 'client';
  label: string;
  shortLabel: string;
  subtitle: string;
  highlights: string[];
  allowAltAuth: boolean;
}

export const ROLE_PORTALS: PortalDefinition[] = [
  {
    role: 'client',
    slug: 'client',
    label: 'Gym Member Portal',
    shortLabel: 'Gym Member',
    subtitle: 'Check remaining days, XP rank, Personal Training logs, and the Core & 12-muscle guide.',
    highlights: ['Membership countdown & dues', 'Personal training records', 'Core & 12-muscle workout guide'],
    allowAltAuth: true,
  },
  {
    role: 'trainer',
    slug: 'trainer',
    label: 'Trainer Portal',
    shortLabel: 'Trainer',
    subtitle: 'Enroll members, record PT charges & payouts, sell supplements/gear, and track commissions.',
    highlights: ['Admissions & supplement sales', 'PT charges & payout tracking', 'Commission & team ledger'],
    allowAltAuth: true,
  },
  {
    role: 'reception_staff',
    slug: 'staff',
    label: 'Reception Staff Portal',
    shortLabel: 'Reception Staff',
    subtitle: 'Process daily admissions, due collections, store POS orders, and view your monthly payroll.',
    highlights: ['Front-desk admissions & dues', 'Supplements & gear billing', 'Monthly salary & bonus slips'],
    allowAltAuth: true,
  },
  {
    role: 'admin',
    slug: 'admin',
    label: 'Owner / Admin Portal',
    shortLabel: 'Owner / Admin',
    subtitle: 'Manage membership plans, payroll & bonuses, live alerts, team roles, and full reports.',
    highlights: ['Membership plans & pricing', 'Payroll, commissions & roles', 'Daily, monthly & annual reports'],
    allowAltAuth: false,
  },
];

export function parsePortalFromUrl(): UserRole | null {
  if (typeof window === 'undefined') return null;
  const param = new URLSearchParams(window.location.search).get('portal')?.toLowerCase();
  if (param === 'admin') return 'admin';
  if (param === 'trainer') return 'trainer';
  if (param === 'staff' || param === 'reception' || param === 'reception_staff') return 'reception_staff';
  if (param === 'client' || param === 'member') return 'client';
  return null;
}

export function syncPortalInUrl(role: UserRole | null) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (!role) {
    url.searchParams.delete('portal');
  } else {
    const portal = ROLE_PORTALS.find((p) => p.role === role);
    if (portal) {
      url.searchParams.set('portal', portal.slug);
    }
  }
  window.history.replaceState({}, '', url.toString());
}

function getPortalIcon(role: UserRole) {
  if (role === 'admin') return <Crown className="w-4 h-4" />;
  if (role === 'trainer') return <Dumbbell className="w-4 h-4" />;
  if (role === 'reception_staff') return <UserCheck className="w-4 h-4" />;
  return <Users className="w-4 h-4" />;
}

interface AuthErrorState {
  kind: 'unauthorized-domain' | 'phone-disabled' | 'email-disabled' | 'generic';
  message: string;
}

interface AuthScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  selectedPortal: UserRole;
  onSelectPortal: (role: UserRole) => void;
  portalMismatch?: {
    expectedRole: UserRole;
    actualProfile: UserProfile;
    onOpenAuthorized: () => void;
    onSignOut: () => void;
  } | null;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  theme,
  onToggleTheme,
  selectedPortal,
  onSelectPortal,
  portalMismatch,
}) => {
  const [authTab, setAuthTab] = useState<'google' | 'email' | 'phone'>('google');
  const [emailMode, setEmailMode] = useState<'signin' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+977');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorState | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : 'manojfitness.vercel.app';

  const activePortal =
    ROLE_PORTALS.find((p) => p.role === selectedPortal) ?? ROLE_PORTALS[0];

  const handlePortalChange = (role: UserRole) => {
    onSelectPortal(role);
    syncPortalInUrl(role);
    setAuthError(null);
    if (role === 'admin') {
      setAuthTab('google');
    }
  };

  const handleCopyPortalLink = async (slug: string) => {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    const url = `${window.location.origin}/?portal=${slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 1800);
  };

  const handleCopyDomain = async () => {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(currentHostname);
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 1800);
  };

  const classifyAuthError = (err: unknown, context: 'google' | 'email' | 'phone'): AuthErrorState => {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('auth/unauthorized-domain')) {
      return {
        kind: 'unauthorized-domain',
        message: `Domain "${currentHostname}" is not yet in Firebase Authorized Domains for project ${FIREBASE_PROJECT_ID}.`,
      };
    }
    if (
      context === 'phone' &&
      (raw.includes('auth/operation-not-allowed') ||
        raw.includes('auth/billing-not-enabled') ||
        raw.includes('BILLING_NOT_ENABLED'))
    ) {
      return {
        kind: 'phone-disabled',
        message:
          'Phone SMS Auth requires upgrading the Firebase project to the Blaze billing plan (even to save the toggle in Firebase Console). Use Google or Email & Password below on the free tier.',
      };
    }
    if (context === 'email' && raw.includes('auth/operation-not-allowed')) {
      return {
        kind: 'email-disabled',
        message:
          'Email/Password sign-in is not enabled yet in Firebase Console (free on Spark tier, no credit card needed).',
      };
    }
    return {
      kind: 'generic',
      message: raw,
    };
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(classifyAuthError(err, 'google'));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      if (emailMode === 'register') {
        await signUpWithEmail(email, password, fullName || email.split('@')[0]);
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      setAuthError(classifyAuthError(err, 'email'));
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      if (typeof window !== 'undefined' && fullName.trim()) {
        window.sessionStorage.setItem('mf_pending_auth_name', fullName.trim().slice(0, 100));
      }
      const res = await sendPhoneOtp(phone.trim(), 'recaptcha-container');
      setConfirmation(res);
    } catch (err) {
      setAuthError(classifyAuthError(err, 'phone'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setAuthError(null);
    setLoading(true);
    try {
      await confirmPhoneOtpWithName(confirmation, otp.trim(), fullName);
    } catch (err) {
      setAuthError(classifyAuthError(err, 'phone'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          Manoj Fitness
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
          <span className="whitespace-nowrap shrink-0">Admissions & Plans</span>
          <span className="whitespace-nowrap shrink-0">Supplements & Gear</span>
          <span className="whitespace-nowrap shrink-0">Personal Training</span>
          <span className="whitespace-nowrap shrink-0">Payroll & Reports</span>
        </nav>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-6 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[300px] lg:min-h-[580px]">
            <img
              src="/src/assets/images/manoj_fitness_hero_1797526317732.jpg"
              alt="Manoj Fitness training floor"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent flex flex-col justify-end p-8">
              <div className="text-xs font-medium text-cyan-300 mb-2">
                Manoj Fitness · Kathmandu
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                Dedicated login portals for members, trainers, front desk, and owner.
              </h1>
              <p className="mt-3 text-sm text-slate-200 max-w-lg leading-relaxed">
                Track student and regular memberships in AD or Bikram Sambat, manage supplement stock,
                audit trainer commissions separately from staff payroll, and guide athletes across all core & muscle groups.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-7 sm:p-9 flex flex-col justify-center shadow-sm">
            {/* Separate Role Portal Switcher */}
            <div className="mb-5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Select Login Portal
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ROLE_PORTALS.map((portal) => {
                  const active = selectedPortal === portal.role;
                  return (
                    <button
                      key={portal.role}
                      type="button"
                      onClick={() => handlePortalChange(portal.role)}
                      className={`p-2.5 rounded-xl border text-left transition-colors flex flex-col gap-1.5 ${
                        active
                          ? 'bg-cyan-600 border-cyan-600 text-white shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500'
                      }`}
                    >
                      <span className={active ? 'text-white' : 'text-cyan-600 dark:text-cyan-400'}>
                        {getPortalIcon(portal.role)}
                      </span>
                      <span className="text-xs font-semibold leading-tight">
                        {portal.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {portalMismatch ? (
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Portal Role Mismatch
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      Signed in as <strong>{portalMismatch.actualProfile.displayName}</strong> (
                      {ROLE_PORTALS.find((p) => p.role === portalMismatch.actualProfile.role)?.shortLabel}),
                      which does not match the{' '}
                      <strong>
                        {ROLE_PORTALS.find((p) => p.role === portalMismatch.expectedRole)?.label}
                      </strong>
                      . If you just registered as a Trainer or Reception Staff, ask the Admin to switch your role in{' '}
                      <strong>Team &amp; Pay → Registered Users &amp; Team Roles</strong>.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={portalMismatch.onOpenAuthorized}
                    className="flex-1 min-w-[160px] h-11 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors"
                  >
                    Open My{' '}
                    {ROLE_PORTALS.find((p) => p.role === portalMismatch.actualProfile.role)?.shortLabel}{' '}
                    Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={portalMismatch.onSignOut}
                    className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Switch Account</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3 mb-5">
                  <div>
                    <h2 className="font-display text-xl font-bold">{activePortal.label}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {activePortal.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyPortalLink(activePortal.slug)}
                    title="Copy direct login URL for this role"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-cyan-600 transition-colors shrink-0 whitespace-nowrap"
                  >
                    {copiedSlug === activePortal.slug ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy URL</span>
                      </>
                    )}
                  </button>
                </div>

                {activePortal.allowAltAuth && (
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-5">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('google');
                        setAuthError(null);
                      }}
                      className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        authTab === 'google'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Google
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('email');
                        setAuthError(null);
                      }}
                      className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        authTab === 'email'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Email / Pass
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('phone');
                        setAuthError(null);
                      }}
                      className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        authTab === 'phone'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Phone OTP
                    </button>
                  </div>
                )}

                {authError && (
                  <div className="mb-5 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 space-y-2.5 leading-relaxed">
                    <div className="font-semibold">{authError.message}</div>

                    {authError.kind === 'unauthorized-domain' && (
                      <div className="space-y-2 pt-1 text-[11px] text-rose-700 dark:text-rose-300">
                        <div>
                          1. Open Firebase Console → Authentication → Settings → <strong>Authorized domains</strong> and add:
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="px-2 py-1 rounded bg-white/80 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-800 font-mono-num">
                            {currentHostname}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopyDomain}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 font-medium hover:bg-rose-100 dark:hover:bg-rose-900/40"
                          >
                            {copiedDomain ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedDomain ? 'Copied' : 'Copy Domain'}</span>
                          </button>
                          <a
                            href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-700 text-white font-medium hover:bg-rose-800"
                          >
                            <span>Open Authorized Domains</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )}

                    {authError.kind === 'email-disabled' && (
                      <div className="space-y-2 pt-1 text-[11px] text-rose-700 dark:text-rose-300">
                        <div>
                          Open Firebase Console → Sign-in method → <strong>Email/Password</strong> → Enable → Save (free on Spark tier).
                        </div>
                        <a
                          href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-700 text-white font-medium hover:bg-rose-800"
                        >
                          <span>Enable Email/Password</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}

                    {authError.kind === 'phone-disabled' && (
                      <div className="space-y-2 pt-1 text-[11px] text-rose-700 dark:text-rose-300">
                        <div>
                          Firebase returns &ldquo;Error updating Phone&rdquo; unless the project has a billing account (Blaze plan). You can use <strong>Email / Pass</strong> (free Spark tier) or <strong>Google</strong> right now for your demo.
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAuthTab('email');
                              setAuthError(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-600 text-white font-medium hover:bg-cyan-700"
                          >
                            <span>Switch to Email / Pass</span>
                          </button>
                          <a
                            href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-700 text-white font-medium hover:bg-rose-800"
                          >
                            <span>Firebase Providers</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {authTab === 'google' || !activePortal.allowAltAuth ? (
                  <div className="space-y-4">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleGoogleLogin}
                      className="w-full h-12 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-3 transition-colors shadow-sm"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        {loading ? 'Connecting...' : `Continue to ${activePortal.shortLabel} with Google`}
                      </span>
                    </button>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 p-3.5 space-y-1.5">
                      {activePortal.highlights.map((h) => (
                        <div key={h} className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-cyan-600 shrink-0" />
                          <span>{h}</span>
                        </div>
                      ))}
                    </div>
                    {activePortal.role !== 'client' && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {activePortal.role === 'admin'
                          ? 'Owner signs in with Google (dollareyprofessor6@gmail.com) after adding your live Vercel domain to Firebase Authorized Domains.'
                          : 'Staff and Trainers sign in with their assigned Google account, or create an Email/Password account and get assigned a role by Admin in Team & Pay.'}
                      </p>
                    )}
                  </div>
                ) : authTab === 'email' ? (
                  <form onSubmit={handleEmailAuth} className="space-y-3.5">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {emailMode === 'register' ? 'Create Account' : 'Sign In with Email'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEmailMode((m) => (m === 'register' ? 'signin' : 'register'));
                          setAuthError(null);
                        }}
                        className="text-cyan-600 dark:text-cyan-400 font-semibold hover:underline"
                      >
                        {emailMode === 'register' ? 'Already have an account? Sign In' : 'New user? Register'}
                      </button>
                    </div>

                    {emailMode === 'register' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Aarav Shrestha"
                          required
                          className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="member@manojfitness.com"
                          required
                          className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Password (min 6 characters)
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••"
                          required
                          className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                    >
                      {loading
                        ? 'Please wait...'
                        : emailMode === 'register'
                        ? 'Register & Enter'
                        : 'Sign In'}
                    </button>
                  </form>
                ) : !confirmation ? (
                  <form onSubmit={handleSendOtp} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Full Name (for new registration)
                      </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Sita Gurung"
                        className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Mobile Number (with country code)
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+9779841234567"
                          required
                          className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        />
                      </div>
                    </div>
                    <div id="recaptcha-container" />
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                    >
                      {loading ? 'Sending OTP...' : 'Send Verification Code'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Enter 6-Digit Code sent to {phone}
                      </label>
                      <input
                        type="text"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="123456"
                        required
                        className="w-full h-11 px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-cyan-500"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmation(null);
                          setOtp('');
                          setAuthError(null);
                        }}
                        className="h-12 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 h-12 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                      >
                        {loading ? 'Verifying...' : 'Verify & Sign In'}
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}

            <div className="mt-7 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">AD / BS</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Dual Calendar</div>
              </div>
              <div>
                <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">NPR</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Live Billing</div>
              </div>
              <div>
                <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">4 Portals</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Role Isolated</div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
