import React, { useState } from 'react';
import { ConfirmationResult } from 'firebase/auth';
import { Dumbbell, Moon, Phone, ShieldCheck, Sun } from 'lucide-react';
import { sendPhoneOtp, signInWithGoogle } from '../firebase';
import { ThemeMode } from '../types/gym';

interface AuthScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ theme, onToggleTheme }) => {
  const [authTab, setAuthTab] = useState<'google' | 'phone'>('google');
  const [phone, setPhone] = useState('+977');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
          <span className="whitespace-nowrap shrink-0">Admissions & Dues</span>
          <span className="whitespace-nowrap shrink-0">Supplements & Gear</span>
          <span className="whitespace-nowrap shrink-0">Personal Training</span>
          <span className="whitespace-nowrap shrink-0">Client Ranks</span>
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

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[300px] lg:min-h-[520px]">
            <img
              src="/src/assets/images/manoj_fitness_hero_1797526317732.jpg"
              alt="Manoj Fitness training floor"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent flex flex-col justify-end p-8">
              <div className="text-xs font-medium text-cyan-300 mb-2">
                Kathmandu · Strength & Conditioning
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                One operating system for members, trainers, and front-desk flow.
              </h1>
              <p className="mt-3 text-sm text-slate-200 max-w-lg leading-relaxed">
                Track admissions and due balances in AD or Bikram Sambat, manage supplement stock,
                credit trainer commissions accurately, and keep members engaged with subtle rank milestones.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 sm:p-10 flex flex-col justify-center shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-2xl bg-cyan-600 text-white flex items-center justify-center shrink-0">
                <Dumbbell className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold">Sign in to Manoj Fitness</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Admin, Trainers, Reception Staff, and Gym Clients
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-6">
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

            {errorMsg && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                {errorMsg}
              </div>
            )}

            {authTab === 'google' ? (
              <div className="space-y-4">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleLogin}
                  className="w-full h-12 px-5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-3 transition-colors shadow-sm"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
                </button>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Admin, Trainers, and Reception Staff sign in with their assigned Google accounts so every admission, sale, and PT log is attributed cleanly.
                </p>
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

            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">AD / BS</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Dual Calendar</div>
              </div>
              <div>
                <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">NPR</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Live Billing</div>
              </div>
              <div>
                <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">4 Roles</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Full Audit</div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
