import React from 'react';
import {
  LayoutDashboard,
  Users,
  Calendar,
  ClipboardCheck,
  CreditCard,
  Award,
  Settings,
  ToggleLeft,
  History,
  ShieldCheck,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useFeatures } from '../../context/FeatureContext';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { t, settings } = useSettings();
  const { isFeatureEnabled } = useFeatures();
  const { user, logout } = useAuth();

  const navItems = [
    { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard, enabled: true },
    { id: 'players', label: t.navPlayers, icon: Users, enabled: isFeatureEnabled('players') },
    { id: 'sessions', label: t.navSessions, icon: Calendar, enabled: isFeatureEnabled('sessions') },
    { id: 'attendance', label: t.navAttendance, icon: ClipboardCheck, enabled: isFeatureEnabled('attendance') },
    { id: 'payments', label: t.navPayments, icon: CreditCard, enabled: isFeatureEnabled('payments') },
    { id: 'evaluations', label: t.navEvaluations, icon: Award, enabled: isFeatureEnabled('evaluations') },
    { id: 'settings', label: t.navSettings, icon: Settings, enabled: isFeatureEnabled('settings') },
    { id: 'features', label: t.navFeatures, icon: ToggleLeft, enabled: true },
    { id: 'audit', label: t.navAuditLogs, icon: History, enabled: isFeatureEnabled('audit_logs') },
  ].filter((item) => item.enabled);

  const handleSelect = (id: string) => {
    onSelectTab(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 start-0 z-40 w-68 bg-zinc-900 text-white flex flex-col border-e border-zinc-800 transition-transform duration-300 ease-in-out lg:translate-x-0',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full lg:rtl:translate-x-0'
        )}
      >
        {/* Brand Header */}
        <div className="p-5 border-b border-zinc-800/80 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-black text-xl shadow-md ring-2 ring-emerald-500/20">
            ⚽
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-base font-extrabold text-white tracking-tight truncate">
              {settings.club_name || "Sary's Club"}
            </h1>
            <p className="text-[11px] font-medium text-emerald-400 truncate flex items-center gap-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
              {t.appSubtitle}
            </p>
          </div>
        </div>

        {/* Navigation List */}
        <div className="flex-1 px-3.5 py-4 overflow-y-auto space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-3 py-1.5">
            Main Menu
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all text-start cursor-pointer group',
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                    : 'text-zinc-300 hover:bg-zinc-800/80 hover:text-white'
                )}
              >
                <Icon
                  className={cn(
                    'w-5 h-5 transition-colors',
                    isActive ? 'text-white' : 'text-zinc-400 group-hover:text-emerald-400'
                  )}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {item.id === 'evaluations' && (
                  <span className="text-[10px] bg-zinc-800 text-emerald-400 px-1.5 py-0.5 rounded-md font-semibold">
                    57+
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* User Card & Logout */}
        <div className="p-3.5 border-t border-zinc-800/80 bg-zinc-950/40">
          <div className="flex items-center gap-3 p-2 rounded-xl bg-zinc-800/50 mb-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
              CS
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-zinc-200 truncate">
                {user?.name || 'Coach Sary'}
              </p>
              <p className="text-[10px] text-zinc-400 truncate capitalize flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-400 inline" />
                {user?.role || 'Admin'}
              </p>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-zinc-400 hover:text-rose-400 hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.navLogout}</span>
          </button>
        </div>
      </aside>
    </>
  );
};
