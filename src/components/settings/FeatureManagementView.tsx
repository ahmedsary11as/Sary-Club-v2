import React from 'react';
import { ToggleLeft, ToggleRight, Sparkles, CheckCircle2, Shield } from 'lucide-react';
import { useFeatures } from '../../context/FeatureContext';
import { useSettings } from '../../context/SettingsContext';

export const FeatureManagementView: React.FC = () => {
  const { features, flags, toggleFeature } = useFeatures();
  const { t } = useSettings();

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
          {t.featureFlagsTitle}
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          {t.featureFlagsDesc}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {features.map((feature) => {
          const isEnabled = flags[feature.key] === true;
          const isLocked = feature.locked === 1;

          return (
            <div
              key={feature.key}
              className={`p-5 rounded-3xl border transition-all flex items-start justify-between gap-4 ${
                isEnabled
                  ? 'bg-white border-zinc-200 shadow-2xs'
                  : 'bg-zinc-50/70 border-zinc-200/60 opacity-75'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-zinc-900">{feature.name}</h3>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isEnabled
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                    }`}
                  >
                    {isEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                  {isLocked && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                      Core Locked
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 leading-relaxed">{feature.description}</p>
                <p className="text-[10px] font-mono text-zinc-400 mt-1">Module Key: {feature.key}</p>
              </div>

              <button
                onClick={() => !isLocked && toggleFeature(feature.key, !isEnabled)}
                disabled={isLocked}
                className={`p-1.5 rounded-2xl transition-colors shrink-0 ${
                  isLocked
                    ? 'text-zinc-300 bg-zinc-50 cursor-not-allowed'
                    : isEnabled
                    ? 'text-emerald-600 hover:text-emerald-700 bg-emerald-50 cursor-pointer'
                    : 'text-zinc-400 hover:text-zinc-600 bg-zinc-100 cursor-pointer'
                }`}
                title={isLocked ? 'Core module cannot be deactivated' : isEnabled ? 'Click to disable' : 'Click to enable'}
              >
                {isEnabled ? (
                  <ToggleRight className="w-8 h-8" />
                ) : (
                  <ToggleLeft className="w-8 h-8" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
