import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { TrainingSession, Player } from '../../types';
import { formatDate } from '../../lib/utils';
import { Check, Clock, X, AlertCircle } from 'lucide-react';

interface AttendanceRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: TrainingSession | null;
  onSuccess: () => void;
}

export const AttendanceRecordModal: React.FC<AttendanceRecordModalProps> = ({
  isOpen,
  onClose,
  session,
  onSuccess,
}) => {
  const { t } = useSettings();
  const [loading, setLoading] = useState(false);
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [sessionPlayers, setSessionPlayers] = useState<any[]>([]);
  const [records, setRecords] = useState<Record<string, { status: string; arrival_time: string; notes: string }>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && session) {
      setError(null);
      // Fetch session details with attendance records
      api.get<any>(`/sessions/${session.id}`).then((res) => {
        const sess = res.session;
        const assigned = sess.players || [];
        setSessionPlayers(assigned);

        // Map initial records
        const initialMap: Record<string, { status: string; arrival_time: string; notes: string }> = {};
        assigned.forEach((p: any) => {
          initialMap[p.id] = {
            status: p.attendance_status || 'present',
            arrival_time: p.arrival_time || session.start_time,
            notes: p.attendance_notes || '',
          };
        });
        setRecords(initialMap);
      });

      // Also fetch all players in case coach wants to add an unassigned player on the fly
      api.get<{ players: Player[] }>('/players?status=active').then((res) => {
        setAllPlayers(res.players || []);
      });
    }
  }, [isOpen, session]);

  const handleStatusChange = (playerId: string, status: string) => {
    setRecords((prev) => ({
      ...prev,
      [playerId]: { ...prev[playerId], status },
    }));
  };

  const handleFieldChange = (playerId: string, field: 'arrival_time' | 'notes', val: string) => {
    setRecords((prev) => ({
      ...prev,
      [playerId]: { ...prev[playerId], [field]: val },
    }));
  };

  const handleAddPlayerToSession = (player: Player) => {
    if (sessionPlayers.some((p) => p.id === player.id)) return;
    setSessionPlayers((prev) => [...prev, player]);
    setRecords((prev) => ({
      ...prev,
      [player.id]: {
        status: 'present',
        arrival_time: session?.start_time || '17:00',
        notes: '',
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;

    setLoading(true);
    setError(null);

    const attendanceList = sessionPlayers.map((p) => ({
      player_id: p.id,
      status: records[p.id]?.status || 'present',
      arrival_time: records[p.id]?.arrival_time || session.start_time,
      notes: records[p.id]?.notes || '',
    }));

    try {
      await api.post(`/attendance/session/${session.id}`, {
        records: attendanceList,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save attendance records.');
    } finally {
      setLoading(false);
    }
  };

  if (!session) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${t.takeAttendance} — ${formatDate(session.date)}`}
      subtitle={`${session.session_type} &bull; ${session.start_time} - ${session.end_time} &bull; ${session.location}`}
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* Players Attendance List */}
        <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
          {sessionPlayers.length === 0 ? (
            <div className="p-6 bg-zinc-50 border border-dashed border-zinc-200 rounded-2xl text-center">
              <p className="text-xs text-zinc-500 mb-2">No players assigned to this session yet.</p>
              <p className="text-xs text-zinc-400">Select active players below to record their attendance.</p>
            </div>
          ) : (
            sessionPlayers.map((player) => {
              const currentStatus = records[player.id]?.status || 'present';
              const arrivalTime = records[player.id]?.arrival_time || session.start_time;
              const notes = records[player.id]?.notes || '';

              return (
                <div
                  key={player.id}
                  className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center font-bold text-xs">
                        {player.first_name?.[0]}{player.last_name?.[0]}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-zinc-900">{player.full_name}</p>
                        <p className="text-[10px] text-zinc-400 font-mono">
                          {player.player_code} &bull; {player.primary_position}
                        </p>
                      </div>
                    </div>

                    {/* Quick 1-Tap Status Selector */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStatusChange(player.id, 'present')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          currentStatus === 'present'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white text-zinc-600 hover:bg-zinc-100 border border-zinc-200'
                        }`}
                      >
                        Present (حاضر)
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStatusChange(player.id, 'late')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          currentStatus === 'late'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-white text-zinc-600 hover:bg-zinc-100 border border-zinc-200'
                        }`}
                      >
                        Late (متأخر)
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStatusChange(player.id, 'excused')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          currentStatus === 'excused'
                            ? 'bg-blue-500 text-white shadow-xs'
                            : 'bg-white text-zinc-600 hover:bg-zinc-100 border border-zinc-200'
                        }`}
                      >
                        Excused (معذور)
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStatusChange(player.id, 'absent')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          currentStatus === 'absent'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-white text-zinc-600 hover:bg-zinc-100 border border-zinc-200'
                        }`}
                      >
                        Absent (غائب)
                      </button>
                    </div>
                  </div>

                  {/* Arrival Time and Specific Notes */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-zinc-200/60">
                    <div>
                      <input
                        type="time"
                        value={arrivalTime}
                        onChange={(e) => handleFieldChange(player.id, 'arrival_time', e.target.value)}
                        className="w-full px-2.5 py-1 bg-white border border-zinc-200 rounded-lg text-xs outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => handleFieldChange(player.id, 'notes', e.target.value)}
                        placeholder="Performance during session, drills completed..."
                        className="w-full px-2.5 py-1 bg-white border border-zinc-200 rounded-lg text-xs outline-none"
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Add Unassigned Player Dropdown */}
        <div className="p-3 bg-zinc-100/70 border border-zinc-200 rounded-2xl flex items-center justify-between gap-3">
          <span className="text-xs font-bold text-zinc-700">Add Walk-in / Extra Player:</span>
          <select
            onChange={(e) => {
              const p = allPlayers.find((item) => item.id === e.target.value);
              if (p) handleAddPlayerToSession(p);
              e.target.value = '';
            }}
            className="px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs font-semibold outline-none"
          >
            <option value="">Select active player...</option>
            {allPlayers
              .filter((p) => !sessionPlayers.some((sp) => sp.id === p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.player_code})</option>
              ))}
          </select>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:text-zinc-900 rounded-xl transition-colors cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {loading ? 'Saving...' : 'Save & Update Session Ledger'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
