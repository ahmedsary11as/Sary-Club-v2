import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../lib/api';
import { translations, Language } from '../lib/i18n';
import { useAuth } from './AuthContext';

interface SettingsContextType {
  settings: Record<string, any>;
  loading: boolean;
  language: Language;
  t: typeof translations['en'];
  setLanguage: (lang: Language) => void;
  updateSettings: (newSettings: Record<string, any>) => Promise<void>;
  currency: string;
  refreshSettings: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [settings, setSettings] = useState<Record<string, any>>({
    club_name: "Sary's Club",
    currency: 'EGP',
    language: 'en',
  });
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('sarys_club_lang') as Language) || 'en';
  });
  const [loading, setLoading] = useState<boolean>(true);

  const refreshSettings = async () => {
    try {
      const data = await api.get<{ settings: Record<string, any> }>('/settings');
      if (data?.settings) {
        setSettings(data.settings);
        if (data.settings.language && !localStorage.getItem('sarys_club_lang')) {
          setLanguageState(data.settings.language as Language);
        }
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshSettings();
  }, [user]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('sarys_club_lang', lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  };

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  const updateSettings = async (newSettings: Record<string, any>) => {
    await api.put('/settings', { settings: newSettings });
    setSettings((prev) => ({ ...prev, ...newSettings }));
    if (newSettings.language) {
      setLanguage(newSettings.language);
    }
  };

  const t = translations[language] || translations.en;
  const currency = settings.currency || 'EGP';

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loading,
        language,
        t,
        setLanguage,
        updateSettings,
        currency,
        refreshSettings,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
