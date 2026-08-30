import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Plus,
  ClipboardCheck,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Filter,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { Badge } from '../common/Badge';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { EmptyState } from '../common/EmptyState';
import { formatDate } from '../../lib/utils';
import { TrainingSession } from '../../types';

interface SessionsListViewProps {
  onOpenSchedule: () => void;
  onOpenEditSession: (session: TrainingSession) => void;
  onOpenTakeAttendance: (session: TrainingSession) => void;
  refreshKey?: number;
}

export const SessionsListView: React.FC<SessionsListViewProps> = ({
  onOpenSchedule,
  onOpenEditSession,
  onOpenTakeAttendance,
  refreshKey,
}) => {
  const { t } = useSettings();
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (statusFilter !== 'all') params.status = statusFilter;
      const res = await api.get<{ sessions: TrainingSession[] }>('/sessions', params);
      setSessions(res.sessions || []);
    } catch (err) {
      console.error('Failed to load training sessions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [statusFilter, refreshKey]);

  const handleCancelSession = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this training session?')) return;
    try {
      await api.delete(`/sessions/${id}`);
      fetchSessions();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header & New Session Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
            {t.navSessions}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Manage upcoming training timetables, pitch allocations, and roster assignments
          </p>
        </div>

        <button
          onClick={onOpenSchedule}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.createSession}</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto bg-white p-2 rounded-2xl border border-zinc-200/80 shadow-2xs">
        {['all', 'scheduled', 'completed', 'cancelled'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
              statusFilter === st
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-600 hover:bg-zinc-100'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Sessions Grid */}
      {loading ? (
        <LoadingSpinner message="Loading sessions schedule..." />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No training sessions found"
          description="Schedule a new training session with assigned players and drill focuses."
          actionText={t.createSession}
          onAction={onOpenSchedule}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="bg-white p-5 rounded-3xl border border-zinc-200/80 shadow-2xs hover:border-zinc-300 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-zinc-100 flex flex-col items-center justify-center font-black text-xs text-zinc-900 shrink-0">
                      <span>{session.date.split('-')[2]}</span>
                      <span className="text-[9px] uppercase text-zinc-400 font-bold">
                        {new Date(session.date).toLocaleDateString('en-US', { month: 'short' })}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-zinc-900">{session.session_type}</h3>
                      <p className="text-[11px] text-zinc-500 font-medium">{formatDate(session.date)}</p>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded-md uppercase border ${
                      session.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : session.status === 'cancelled'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}
                  >
                    {session.status}
                  </span>
                </div>

                <div className="space-y-2 mt-4 text-xs text-zinc-600 bg-zinc-50 p-3 rounded-2xl border border-zinc-100">
                  <p className="flex items-center gap-1.5 font-semibold text-zinc-800">
                    <Clock className="w-3.5 h-3.5 text-zinc-400" />
                    <span>{session.start_time} — {session.end_time}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="truncate">{session.location}</span>
                  </p>
                  {session.training_focus && (
                    <p className="text-[11px] text-emerald-800 font-medium mt-1">
                      🎯 {session.training_focus}
                    </p>
                  )}
                </div>

                {/* Assigned Players List */}
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 font-bold uppercase mb-1.5">
                    <span>Roster ({session.players?.length || 0})</span>
                    <span>Max {session.max_capacity}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(session.players || []).slice(0, 5).map((p) => (
                      <span
                        key={p.id}
                        className="px-2 py-0.5 bg-zinc-100 text-zinc-700 text-[10px] font-bold rounded-md"
                      >
                        {p.full_name.split(' ')[0]} ({p.primary_position})
                      </span>
                    ))}
                    {(session.players || []).length > 5 && (
                      <span className="px-1.5 py-0.5 bg-zinc-200 text-zinc-600 text-[10px] font-bold rounded-md">
                        +{(session.players || []).length - 5}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => onOpenTakeAttendance(session)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>{t.takeAttendance}</span>
                </button>

                <button
                  onClick={() => onOpenEditSession(session)}
                  className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
                >
                  <Edit2 className="w-4 h-4" />
                </button>

                <button
                  onClick={() => handleCancelSession(session.id)}
                  className="p-2 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
