import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  iconBgColor?: string;
  iconTextColor?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
  };
  onClick?: () => void;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconBgColor = 'bg-emerald-50',
  iconTextColor = 'text-emerald-600',
  trend,
  onClick,
  className,
}) => {
  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-white p-5 rounded-2xl border border-zinc-200/80 shadow-xs hover:border-zinc-300 hover:shadow-md transition-all relative overflow-hidden',
        onClick && 'cursor-pointer hover:-translate-y-0.5',
        className
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex-1 min-w-0 pr-3">
          <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider truncate">
            {title}
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-zinc-900 mt-1.5 tracking-tight truncate">
            {value}
          </p>
          {subtitle && (
            <p className="text-xs text-zinc-500 mt-1 truncate">{subtitle}</p>
          )}
          {trend && (
            <div className="flex items-center gap-1.5 mt-2">
              <span
                className={cn(
                  'text-xs font-medium px-2 py-0.5 rounded-full',
                  trend.isPositive
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                )}
              >
                {trend.value}
              </span>
            </div>
          )}
        </div>
        <div
          className={cn(
            'p-3.5 rounded-xl shrink-0 flex items-center justify-center',
            iconBgColor
          )}
        >
          <Icon className={cn('w-6 h-6', iconTextColor)} />
        </div>
      </div>
    </div>
  );
};
