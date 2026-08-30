import React, { useState, useEffect } from 'react';
import {
  Users,
  Calendar,
  ClipboardCheck,
  CreditCard,
  AlertCircle,
  Plus,
  ArrowRight,
  TrendingUp,
  Clock,
  MapPin,
  Award,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { useFeatures } from '../../context/FeatureContext';
import { StatCard } from '../common/StatCard';
import { Badge } from '../common/Badge';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatCurrency, formatDate, getPositionBadgeColor } from '../../lib/utils';
import { DashboardMetrics, TrainingSession } from '../../types';

interface DashboardViewProps {
  onNavigate: (tab: string, extraData?: any) => void;
  onOpenAddPlayer: () => void;
  onOpenScheduleSession: () => void;
  onOpenRecordAttendance: (session: TrainingSession) => void;
  onSelectPlayer: (playerId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenAddPlayer,
  onOpenScheduleSession,
  onOpenRecordAttendance,
  onSelectPlayer,
}) => {
  const { t, currency } = useSettings();
  const { isFeatureEnabled } = useFeatures();

  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [todaySessions, setTodaySessions] = useState<TrainingSession[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<TrainingSession[]>([]);
  const [alerts, setAlerts] = useState<any>({});
  const [recentLogs, setRecentLogs] = useState<any[]>([]);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const data = await api.get<any>('/dashboard/stats');
      setMetrics(data.metrics);
      setTodaySessions(data.todaySessions || []);
      setUpcomingSessions(data.upcomingSessions || []);
      setAlerts(data.alerts || {});
      setRecentLogs(data.recentLogs || []);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading && !metrics) {
    return <LoadingSpinner message="Loading live club metrics..." />;
  }

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Welcome Banner & Quick Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-zinc-900 via-zinc-850 to-zinc-900 text-white p-6 sm:p-7 rounded-3xl shadow-lg border border-zinc-800 relative overflow-hidden">
        <div className="absolute top-0 end-0 -mt-8 -me-8 w-48 h-48 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2.5 py-1 rounded-lg">
            Sary's Club Training HQ
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-2">
            {t.welcomeCoach}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-lg">
            {t.appSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 relative z-10">
          <button
            onClick={onOpenAddPlayer}
            className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addPlayer}</span>
          </button>
          <button
            onClick={onOpenScheduleSession}
            className="flex items-center gap-2 px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-600 text-zinc-100 text-xs font-bold rounded-xl border border-zinc-700 transition-colors cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-emerald-400" />
            <span>{t.createSession}</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        <StatCard
          title={t.activePlayers}
          value={metrics?.active_players || 0}
          subtitle={`Total Registered: ${metrics?.total_players || 0}`}
          icon={Users}
          iconBgColor="bg-emerald-50"
          iconTextColor="text-emerald-600"
          onClick={() => onNavigate('players')}
        />
        <StatCard
          title={t.todaySessions}
          value={metrics?.today_sessions_count || 0}
          subtitle="Scheduled today"
          icon={Calendar}
          iconBgColor="bg-blue-50"
          iconTextColor="text-blue-600"
          onClick={() => onNavigate('sessions')}
        />
        <StatCard
          title={t.attendanceRate}
          value={`${metrics?.attendance_rate || 100}%`}
          subtitle="Overall player commitment"
          icon={ClipboardCheck}
          iconBgColor="bg-teal-50"
          iconTextColor="text-teal-600"
          onClick={() => onNavigate('attendance')}
        />
        <StatCard
          title={t.monthlyRevenue}
          value={formatCurrency(metrics?.current_month_revenue, currency)}
          subtitle={`Outstanding: ${formatCurrency(metrics?.outstanding_balance, currency)}`}
          icon={CreditCard}
          iconBgColor="bg-amber-50"
          iconTextColor="text-amber-600"
          onClick={() => onNavigate('payments')}
        />
      </div>

      {/* Main Grid: Today's Sessions & Action Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Today & Upcoming Sessions */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Schedule */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-zinc-200/80 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                <h2 className="text-base font-bold text-zinc-900 tracking-tight">
                  {t.todaySessions}
                </h2>
              </div>
              <button
                onClick={() => onNavigate('sessions')}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
              </button>
            </div>

            {todaySessions.length === 0 ? (
              <div className="p-6 bg-zinc-50 rounded-2xl border border-zinc-100 text-center">
                <Calendar className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-zinc-700">{t.noSessionsToday}</p>
                <p className="text-xs text-zinc-500 mt-0.5">Ready to train players today?</p>
                <button
                  onClick={onOpenScheduleSession}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-100 text-zinc-800 text-xs font-semibold rounded-xl border border-zinc-200 shadow-2xs cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t.scheduleFirstSession}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {todaySessions.map((session) => (
                  <div
                    key={session.id}
                    className="p-4 rounded-2xl border border-zinc-200/70 bg-zinc-50/50 hover:bg-zinc-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-zinc-900 bg-white px-2 py-0.5 rounded-md border border-zinc-200 shadow-2xs">
                          {session.start_time} - {session.end_time}
                        </span>
                        <Badge variant="blue">{session.session_type}</Badge>
                        {session.status === 'completed' && (
                          <Badge variant="emerald">Completed</Badge>
                        )}
                      </div>
                      <p className="text-xs font-medium text-zinc-600 flex items-center gap-1.5 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{session.location}</span>
                        {session.training_focus && (
                          <span className="text-zinc-400">&bull; {session.training_focus}</span>
                        )}
                      </p>
                    </div>

                    <button
                      onClick={() => onOpenRecordAttendance(session)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      <span>{t.takeAttendance}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Schedule (7 Days) */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-zinc-200/80 shadow-2xs">
            <h2 className="text-base font-bold text-zinc-900 tracking-tight mb-4">
              {t.upcomingTraining}
            </h2>
            {upcomingSessions.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">No upcoming training sessions scheduled.</p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {upcomingSessions.map((session) => (
                  <div key={session.id} className="py-3 flex items-center justify-between gap-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-zinc-100 flex flex-col items-center justify-center text-zinc-800 shrink-0 font-bold text-xs">
                        <span>{session.date.split('-')[2]}</span>
                        <span className="text-[9px] text-zinc-400 uppercase">
                          {new Date(session.date).toLocaleDateString('en-US', { month: 'short' })}
                        </span>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-zinc-900">{session.session_type}</p>
                        <p className="text-[11px] text-zinc-500 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-400" />
                          <span>{session.start_time} - {session.end_time}</span>
                          <span className="text-zinc-300">&bull;</span>
                          <span>{session.location}</span>
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => onOpenRecordAttendance(session)}
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                    >
                      {t.takeAttendance}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Attention Alerts & Activity Feed */}
        <div className="space-y-6">
          {/* Action Alerts Box */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-zinc-200/80 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <span>Coaching Attention Alerts</span>
            </h2>

            {/* Low Sessions Alert */}
            {alerts.low_sessions_players?.length > 0 && (
              <div className="p-3.5 bg-amber-50/70 border border-amber-200/70 rounded-2xl">
                <p className="text-xs font-bold text-amber-900 mb-1.5 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
                  {t.lowSessionsAlert}
                </p>
                <div className="space-y-1.5">
                  {alerts.low_sessions_players.map((p: any) => (
                    <div
                      key={p.id}
                      onClick={() => onSelectPlayer(p.id)}
                      className="flex items-center justify-between text-xs p-1.5 bg-white rounded-lg border border-amber-100 hover:border-amber-300 cursor-pointer transition-colors"
                    >
                      <span className="font-semibold text-zinc-800">{p.full_name}</span>
                      <span className="font-bold text-amber-700">{p.remaining_sessions} left</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pending Payments Alert */}
            {alerts.pending_payments_players?.length > 0 && (
              <div className="p-3.5 bg-rose-50/70 border border-rose-200/70 rounded-2xl">
                <p className="text-xs font-bold text-rose-900 mb-1.5 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                  {t.pendingPaymentsAlert}
                </p>
                <div className="space-y-1.5">
                  {alerts.pending_payments_players.map((p: any) => (
                    <div
                      key={p.id}
                      onClick={() => onSelectPlayer(p.id)}
                      className="flex items-center justify-between text-xs p-1.5 bg-white rounded-lg border border-rose-100 hover:border-rose-300 cursor-pointer transition-colors"
                    >
                      <span className="font-semibold text-zinc-800">{p.full_name}</span>
                      <span className="font-bold text-rose-700">{formatCurrency(p.outstanding_balance, currency)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(!alerts.low_sessions_players || alerts.low_sessions_players.length === 0) &&
              (!alerts.pending_payments_players || alerts.pending_payments_players.length === 0) && (
                <div className="p-4 bg-emerald-50/60 border border-emerald-200/60 rounded-2xl text-center">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-1.5" />
                  <p className="text-xs font-semibold text-emerald-800">{t.allGood}</p>
                </div>
              )}
          </div>

          {/* Recent Audit Activity */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-zinc-200/80 shadow-2xs">
            <h2 className="text-sm font-bold text-zinc-900 uppercase tracking-wider mb-3">
              {t.recentActivity}
            </h2>
            {recentLogs.length === 0 ? (
              <p className="text-xs text-zinc-400 py-3 text-center">No recent activity logged.</p>
            ) : (
              <div className="space-y-2.5">
                {recentLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="text-xs p-2 rounded-xl bg-zinc-50 border border-zinc-100">
                    <p className="font-semibold text-zinc-800 truncate">
                      {log.action.replace(/_/g, ' ')}
                    </p>
                    <p className="text-[10px] text-zinc-400 mt-0.5 flex items-center justify-between">
                      <span>By {log.user_name || 'Coach Sary'}</span>
                      <span>{new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
