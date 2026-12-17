import React, { useState } from 'react';
import { ConfirmationResult } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Dumbbell,
  LogOut,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { sendPhoneOtp, signInWithGoogle } from '../firebase';
import { ThemeMode, UserProfile, UserRole } from '../types/gym';

export interface PortalDefinition {
  role: UserRole;
  slug: 'admin' | 'trainer' | 'staff' | 'client';
  label: string;
  shortLabel: string;
  subtitle: string;
  highlights: string[];
  allowPhoneOtp: boolean;
}

export const ROLE_PORTALS: PortalDefinition[] = [
  {
    role: 'client',
    slug: 'client',
    label: 'Gym Member Portal',
    shortLabel: 'Gym Member',
    subtitle: 'Check remaining days, XP rank, Personal Training logs, and the Core & 12-muscle guide.',
    highlights: ['Membership countdown & dues', 'Personal training records', 'Core & 12-muscle workout guide'],
    allowPhoneOtp: true,
  },
  {
    role: 'trainer',
    slug: 'trainer',
    label: 'Trainer Portal',
    shortLabel: 'Trainer',
    subtitle: 'Enroll members, record PT charges & payouts, sell supplements/gear, and track commissions.',
    highlights: ['Admissions & supplement sales', 'PT charges & payout tracking', 'Commission & team ledger'],
    allowPhoneOtp: false,
  },
  {
    role: 'reception_staff',
    slug: 'staff',
    label: 'Reception Staff Portal',
    shortLabel: 'Reception Staff',
    subtitle: 'Process daily admissions, due collections, store POS orders, and view your monthly payroll.',
    highlights: ['Front-desk admissions & dues', 'Supplements & gear billing', 'Monthly salary & bonus slips'],
    allowPhoneOtp: false,
  },
  {
    role: 'admin',
    slug: 'admin',
    label: 'Owner / Admin Portal',
    shortLabel: 'Owner / Admin',
    subtitle: 'Manage membership plans, payroll & bonuses, live alerts, team roles, and full reports.',
    highlights: ['Membership plans & pricing', 'Payroll, commissions & roles', 'Daily, monthly & annual reports'],
    allowPhoneOtp: false,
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
  const [authTab, setAuthTab] = useState<'google' | 'phone'>('google');
  const [phone, setPhone] = useState('+977');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const activePortal =
    ROLE_PORTALS.find((p) => p.role === selectedPortal) ?? ROLE_PORTALS[0];

  const handlePortalChange = (role: UserRole) => {
    onSelectPortal(role);
    syncPortalInUrl(role);
    setErrorMsg(null);
    if (role !== 'client') {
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

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await sendPhoneOtp(phone.trim(), 'recaptcha-container');
      setConfirmation(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send OTP.';
      if (msg.includes('operation-not-allowed') || msg.includes('auth/')) {
        setErrorMsg(
          'Phone OTP requires enabling the Phone provider in Firebase Console Authentication > Sign-in method. Please use Google Sign-In for immediate access.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      await confirmation.confirm(otp.trim());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid verification code.');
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
          <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[300px] lg:min-h-[560px]">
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
                      .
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

                {activePortal.allowPhoneOtp && (
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-5">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('google');
                        setErrorMsg(null);
                      }}
                      className={`flex-1 py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        authTab === 'google'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Google Sign-In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('phone');
                        setErrorMsg(null);
                      }}
                      className={`flex-1 py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        authTab === 'phone'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Phone Number (OTP)
                    </button>
                  </div>
                )}

                {errorMsg && (
                  <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                    {errorMsg}
                  </div>
                )}

                {authTab === 'google' || !activePortal.allowPhoneOtp ? (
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
                        Staff and Trainers must sign in with the Google account assigned by Admin in Team Roles so every admission, sale, and PT log stays attributed.
                      </p>
                    )}
                  </div>
                ) : !confirmation ? (
                  <form onSubmit={handleSendOtp} className="space-y-4">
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
                        Enter 6-Digit Code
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
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                    >
                      {loading ? 'Verifying...' : 'Verify & Sign In'}
                    </button>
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
