import React, { useState } from 'react';
import { Menu, Languages, Plus, Sparkles, Bell } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';

interface AppLayoutProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  children: React.ReactNode;
  onOpenQuickAddPlayer?: () => void;
  onOpenQuickScheduleSession?: () => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  currentTab,
  onSelectTab,
  children,
  onOpenQuickAddPlayer,
  onOpenQuickScheduleSession,
}) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { language, setLanguage, t, settings } = useSettings();
  const { user } = useAuth();

  const toggleLanguage = () => {
    const nextLang = language === 'en' ? 'ar' : 'en';
    setLanguage(nextLang);
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 flex font-sans antialiased">
      {/* Sidebar Navigation */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={onSelectTab}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 lg:ps-68">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-zinc-200/80 px-4 sm:px-6 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileOpen(true)}
              className="p-2 -ms-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100 hidden sm:inline-block">
                Coach Operations
              </span>
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 truncate">
                {settings.club_name || "Sary's Club"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Quick Actions */}
            {onOpenQuickAddPlayer && (
              <button
                onClick={onOpenQuickAddPlayer}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addPlayer}</span>
              </button>
            )}

            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl border border-zinc-200 transition-colors cursor-pointer"
              title="Toggle English / العربية"
            >
              <Languages className="w-3.5 h-3.5 text-zinc-500" />
              <span>{language === 'en' ? 'العربية' : 'English'}</span>
            </button>

            {/* Coach Profile pill */}
            <div className="hidden md:flex items-center gap-2 ps-2 border-s border-zinc-200">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                S
              </div>
              <div className="text-start">
                <p className="text-xs font-bold text-zinc-800 leading-tight">
                  {user?.name || 'Coach Sary'}
                </p>
                <p className="text-[10px] text-zinc-400 font-medium">Head Coach & Owner</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page View Body */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
