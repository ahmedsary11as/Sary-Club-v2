import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck,
  Calendar,
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Search,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatDate, getAttendanceBadgeColor } from '../../lib/utils';
import { AttendanceRecord, Player } from '../../types';

interface AttendanceReportViewProps {
  onSelectPlayer: (playerId: string) => void;
}

export const AttendanceReportView: React.FC<AttendanceReportViewProps> = ({
  onSelectPlayer,
}) => {
  const { t } = useSettings();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [playerCommitment, setPlayerCommitment] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total: 0, present: 0, late: 0, excused: 0, absent: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchAttendance = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (statusFilter !== 'all') params.status = statusFilter;
      const res = await api.get<any>('/attendance', params);
      setRecords(res.records || []);
      setPlayerCommitment(res.playerCommitment || []);
      setStats(res.summary || {});
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, [statusFilter]);

  const filteredRecords = records.filter(
    (r) =>
      r.player_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.player_code?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
          {t.navAttendance}
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Real-time player attendance discipline, arrival punctuality, and quota consumption logs
        </p>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-zinc-200 text-center shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Total Check-ins</span>
          <p className="text-2xl font-black text-zinc-900 mt-1">{stats.total || 0}</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-zinc-200 text-center shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Present (حاضر)</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{stats.present || 0}</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-zinc-200 text-center shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Late (متأخر)</span>
          <p className="text-2xl font-black text-amber-600 mt-1">{stats.late || 0}</p>
        </div>
        <div className="bg-white p-5 rounded-3xl border border-zinc-200 text-center shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Absent (غائب)</span>
          <p className="text-2xl font-black text-rose-600 mt-1">{stats.absent || 0}</p>
        </div>
      </div>

      {/* Player Commitment Leaderboard */}
      {playerCommitment.length > 0 && (
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-zinc-200/80 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Player Commitment & Attendance Rates</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {playerCommitment.slice(0, 6).map((pc: any) => (
              <div
                key={pc.id}
                onClick={() => onSelectPlayer(pc.id)}
                className="p-3 bg-zinc-50 rounded-2xl border border-zinc-200/80 hover:bg-zinc-100/80 transition-colors cursor-pointer flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-zinc-900">{pc.full_name}</p>
                  <p className="text-[10px] text-zinc-500 font-mono">
                    {pc.present_count} / {pc.total_count} Sessions Attended
                  </p>
                </div>
                <span className="text-sm font-black text-emerald-600 bg-white px-2 py-0.5 rounded-lg border border-zinc-200">
                  {pc.attendance_rate}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-2xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search attendance by player name or code..."
            className="w-full ps-10 pe-4 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-emerald-500"
        >
          <option value="all">All Statuses</option>
          <option value="present">Present Only</option>
          <option value="late">Late Only</option>
          <option value="excused">Excused Only</option>
          <option value="absent">Absent Only</option>
        </select>
      </div>

      {/* Full Attendance Logs Table */}
      {loading ? (
        <LoadingSpinner message="Loading attendance logs..." />
      ) : filteredRecords.length === 0 ? (
        <p className="text-xs text-zinc-400 text-center py-8">No attendance records found.</p>
      ) : (
        <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-2xs overflow-hidden">
          <table className="w-full text-start text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-bold uppercase text-[10px]">
              <tr>
                <th className="p-3.5 text-start">Player</th>
                <th className="p-3.5 text-start">Date</th>
                <th className="p-3.5 text-start">Status</th>
                <th className="p-3.5 text-start">Arrival</th>
                <th className="p-3.5 text-start">Session Pitch</th>
                <th className="p-3.5 text-start">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredRecords.map((rec) => (
                <tr
                  key={rec.id}
                  onClick={() => onSelectPlayer(rec.player_id)}
                  className="hover:bg-zinc-50/70 transition-colors cursor-pointer"
                >
                  <td className="p-3.5">
                    <p className="font-bold text-zinc-900">{rec.player_name}</p>
                    <p className="text-[10px] text-zinc-400 font-mono">{rec.player_code}</p>
                  </td>
                  <td className="p-3.5 font-semibold text-zinc-700">{formatDate(rec.session_date)}</td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getAttendanceBadgeColor(rec.status)}`}>
                      {rec.status}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-[11px] text-zinc-500">{rec.arrival_time || '—'}</td>
                  <td className="p-3.5 text-zinc-600">{rec.session_location || 'Field 1'}</td>
                  <td className="p-3.5 text-zinc-500">{rec.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
