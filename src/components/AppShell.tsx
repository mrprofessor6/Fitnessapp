import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Calendar,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Shield,
  Sun,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminNotification, CalendarMode, ThemeMode, UserProfile, UserRole } from '../types/gym';
import { formatGymDate, formatNPR, todayISO } from '../utils/nepaliDate';

export type NavTab =
  | 'overview'
  | 'admissions'
  | 'store'
  | 'pt'
  | 'payroll'
  | 'reports'
  | 'client';

interface AppShellProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  previewRole: UserRole | null;
  onChangePreviewRole: (r: UserRole | null) => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  calendarMode: CalendarMode;
  onToggleCalendar: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  notifications: AdminNotification[];
  onMarkRead: (id: string) => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Owner / Admin',
  trainer: 'Trainer (Commission)',
  reception_staff: 'Reception Staff',
  client: 'Gym Member',
};

export const AppShell: React.FC<AppShellProps> = ({
  profile,
  effectiveRole,
  previewRole,
  onChangePreviewRole,
  activeTab,
  onSelectTab,
  calendarMode,
  onToggleCalendar,
  theme,
  onToggleTheme,
  notifications,
  onMarkRead,
  onSignOut,
  children,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const todayFormatted = formatGymDate(todayISO(), calendarMode, calendarMode === 'BS');

  const payrollLabel =
    effectiveRole === 'reception_staff'
      ? 'My Payroll'
      : effectiveRole === 'trainer'
      ? 'Pay & Team'
      : 'Team & Pay';

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; roles: UserRole[] }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-5 h-5" />, roles: ['admin', 'trainer', 'reception_staff'] },
    { id: 'admissions', label: 'Members', icon: <Users className="w-5 h-5" />, roles: ['admin', 'trainer', 'reception_staff'] },
    { id: 'store', label: 'Store POS', icon: <Package className="w-5 h-5" />, roles: ['admin', 'trainer', 'reception_staff'] },
    { id: 'pt', label: 'Training', icon: <Dumbbell className="w-5 h-5" />, roles: ['admin', 'trainer', 'reception_staff'] },
    { id: 'payroll', label: payrollLabel, icon: <Wallet className="w-5 h-5" />, roles: ['admin', 'trainer', 'reception_staff'] },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="w-5 h-5" />, roles: ['admin'] },
    { id: 'client', label: 'My Portal', icon: <Shield className="w-5 h-5" />, roles: ['client', 'admin'] },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(effectiveRole));
  const mobileNav = visibleNav.slice(0, 5);
  const activeLabel = visibleNav.find((n) => n.id === activeTab)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30 print:hidden">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-cyan-600 text-white flex items-center justify-center shrink-0">
            <Dumbbell className="w-4 h-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight whitespace-nowrap">
            Manoj Fitness
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          {profile.role === 'admin' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Preview Role View
              </label>
              <select
                value={previewRole ?? 'admin'}
                onChange={(e) => {
                  const val = e.target.value as UserRole;
                  onChangePreviewRole(val === 'admin' ? null : val);
                }}
                className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                <option value="admin">Owner / Admin</option>
                <option value="trainer">Trainer (Commission)</option>
                <option value="reception_staff">Reception Staff</option>
                <option value="client">Gym Member</option>
              </select>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{profile.displayName}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {ROLE_LABELS[effectiveRole]}
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 print:pl-0 flex flex-col min-h-screen">
        {/* Top Bar: Clean floating aesthetic inspired by screenshot */}
        <header className="sticky top-0 z-30 h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden w-8 h-8 rounded-xl bg-cyan-600 text-white flex items-center justify-center shrink-0">
              <Dumbbell className="w-4 h-4" />
            </div>
            <span className="font-display text-sm sm:text-base font-bold truncate">
              {activeLabel}
            </span>
          </div>

          {/* Center signature BS/AD floating date pill */}
          <button
            type="button"
            onClick={onToggleCalendar}
            title="Switch between Nepali BS and English AD dates"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-cyan-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Calendar className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span className="font-mono-num">{todayFormatted}</span>
            <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-bold">
              {calendarMode}
            </span>
          </button>

          {/* Right actions */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="min-h-[40px] min-w-[40px] rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {effectiveRole === 'admin' && (
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Live admin notifications"
                className="relative min-h-[40px] min-w-[40px] rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-cyan-600 text-white text-[10px] font-bold flex items-center justify-center font-mono-num">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              className="lg:hidden min-h-[40px] min-w-[40px] rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
            >
              <LogOut className="w-4 h-4" />
            </button>

            {/* Live Notification Drawer */}
            {notifOpen && effectiveRole === 'admin' && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 max-h-[70vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-4 z-50">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-sm font-bold">Live Gym Alerts</h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    {unreadCount} unread
                  </span>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                    No live alerts yet. Admissions, payments, and sales appear here instantly.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => onMarkRead(n.id)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors ${
                          n.isRead
                            ? 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800 opacity-75'
                            : 'bg-cyan-50/60 dark:bg-cyan-950/30 border-cyan-200 dark:border-cyan-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">{n.title}</span>
                          {n.amount > 0 && (
                            <span className="text-xs font-mono-num font-bold text-cyan-700 dark:text-cyan-300 shrink-0">
                              {formatNPR(n.amount)}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                          {n.message}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Mobile Admin Preview Role Switcher Strip */}
        {profile.role === 'admin' && (
          <div className="lg:hidden px-4 py-2 bg-slate-100/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 print:hidden">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              View Mode
            </span>
            <select
              value={previewRole ?? 'admin'}
              onChange={(e) => {
                const val = e.target.value as UserRole;
                onChangePreviewRole(val === 'admin' ? null : val);
              }}
              className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
            >
              <option value="admin">Owner / Admin</option>
              <option value="trainer">Trainer (Commission)</option>
              <option value="reception_staff">Reception Staff</option>
              <option value="client">Gym Member</option>
            </select>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto print:p-0 print:max-w-none">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (Inspired by screenshot's clean teal active state) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe print:hidden">
        <div
          className="grid items-center h-16 px-2"
          style={{ gridTemplateColumns: `repeat(${mobileNav.length}, minmax(0, 1fr))` }}
        >
          {mobileNav.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors"
              >
                <div
                  className={`px-3 py-1 rounded-xl transition-colors ${
                    active
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.icon}
                </div>
                <span
                  className={`text-[10px] font-medium whitespace-nowrap ${
                    active ? 'text-cyan-700 dark:text-cyan-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
