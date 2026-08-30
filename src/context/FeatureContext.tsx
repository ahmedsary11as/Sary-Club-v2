import React, { createContext, useContext, useState, useEffect } from 'react';
import { FeatureFlag } from '../types';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

interface FeatureContextType {
  features: FeatureFlag[];
  flags: Record<string, boolean>;
  loading: boolean;
  isFeatureEnabled: (key: string) => boolean;
  toggleFeature: (key: string, enabled: boolean) => Promise<void>;
  refreshFeatures: () => Promise<void>;
}

const FeatureContext = createContext<FeatureContextType | undefined>(undefined);

export const FeatureProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [features, setFeatures] = useState<FeatureFlag[]>([]);
  const [flags, setFlags] = useState<Record<string, boolean>>({
    players: true,
    sessions: true,
    attendance: true,
    payments: true,
    evaluations: true,
    settings: true,
    audit_logs: true,
    ai_analysis: false,
    advanced_reports: false,
  });
  const [loading, setLoading] = useState<boolean>(true);

  const refreshFeatures = async () => {
    try {
      const data = await api.get<{ features: FeatureFlag[]; flags: Record<string, boolean> }>('/features');
      if (data?.features) {
        setFeatures(data.features);
        setFlags(data.flags || {});
      }
    } catch (err) {
      console.error('Failed to load feature flags:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshFeatures();
  }, [user]);

  const isFeatureEnabled = (key: string): boolean => {
    // Only return true if explicitly configured and enabled in flags
    return flags[key] === true;
  };

  const toggleFeature = async (key: string, enabled: boolean) => {
    await api.put(`/features/${key}`, { enabled });
    setFlags((prev) => ({ ...prev, [key]: enabled }));
    setFeatures((prev) =>
      prev.map((f) => (f.key === key ? { ...f, enabled: enabled ? 1 : 0 } : f))
    );
  };

  return (
    <FeatureContext.Provider
      value={{
        features,
        flags,
        loading,
        isFeatureEnabled,
        toggleFeature,
        refreshFeatures,
      }}
    >
      {children}
    </FeatureContext.Provider>
  );
};

export function useFeatures() {
  const context = useContext(FeatureContext);
  if (!context) {
    throw new Error('useFeatures must be used within a FeatureProvider');
  }
  return context;
}
