import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { TrainingSession, Player } from '../../types';

interface SessionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionToEdit?: TrainingSession | null;
  onSuccess: () => void;
}

export const SessionFormModal: React.FC<SessionFormModalProps> = ({
  isOpen,
  onClose,
  sessionToEdit,
  onSuccess,
}) => {
  const { t, settings } = useSettings();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // All active players for attendee selection
  const [availablePlayers, setAvailablePlayers] = useState<Player[]>([]);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);

  // Form Fields
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('17:00');
  const [endTime, setEndTime] = useState('18:30');
  const [location, setLocation] = useState('Field 1 (HQ Pitch)');
  const [sessionType, setSessionType] = useState('Individual (1-on-1)');
  const [maxCapacity, setMaxCapacity] = useState(4);
  const [trainingFocus, setTrainingFocus] = useState('');
  const [notes, setNotes] = useState('');

  const sessionTypes: string[] = settings.session_types || ['Individual (1-on-1)', 'Small Group (2-4)', 'Position-Specific', 'Tactical & Match Simulation', 'Fitness & Speed'];
  const locations: string[] = settings.locations || ['Field 1 (HQ Pitch)', 'Field 2 (Turf)', 'Indoor Training Facility', 'Performance Gym'];

  useEffect(() => {
    if (isOpen) {
      setError(null);
      api.get<{ players: Player[] }>('/players?status=active')
        .then((res) => setAvailablePlayers(res.players || []))
        .catch(() => {});

      if (sessionToEdit) {
        setDate(sessionToEdit.date);
        setStartTime(sessionToEdit.start_time);
        setEndTime(sessionToEdit.end_time);
        setLocation(sessionToEdit.location);
        setSessionType(sessionToEdit.session_type);
        setMaxCapacity(sessionToEdit.max_capacity || 4);
        setTrainingFocus(sessionToEdit.training_focus || '');
        setNotes(sessionToEdit.notes || '');
        setSelectedPlayerIds((sessionToEdit.players || []).map((p) => p.id));
      } else {
        setDate(new Date().toISOString().split('T')[0]);
        setStartTime('17:00');
        setEndTime('18:30');
        setLocation(locations[0] || 'Field 1 (HQ Pitch)');
        setSessionType(sessionTypes[0] || 'Individual (1-on-1)');
        setMaxCapacity(4);
        setTrainingFocus('');
        setNotes('');
        setSelectedPlayerIds([]);
      }
    }
  }, [isOpen, sessionToEdit]);

  const togglePlayerSelection = (id: string) => {
    setSelectedPlayerIds((prev) =>
      prev.includes(id) ? prev.filter((pId) => pId !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !startTime || !endTime || !location) {
      setError('Please fill in date, time, and location.');
      return;
    }

    setLoading(true);
    setError(null);

    const payload = {
      date,
      start_time: startTime,
      end_time: endTime,
      location,
      session_type: sessionType,
      max_capacity: Number(maxCapacity),
      training_focus: trainingFocus,
      notes,
      player_ids: selectedPlayerIds,
    };

    try {
      if (sessionToEdit) {
        await api.put(`/sessions/${sessionToEdit.id}`, payload);
      } else {
        await api.post('/sessions', payload);
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={sessionToEdit ? t.editSession : t.createSession}
      subtitle="Schedule training pitch, time slots, tactical focus, and roster"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Session Date *</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Start Time *</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">End Time *</label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Training Session Type</label>
            <select
              value={sessionType}
              onChange={(e) => setSessionType(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-emerald-500"
            >
              {sessionTypes.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Pitch / Location</label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-emerald-500"
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-1">Training Focus & Drills</label>
          <input
            type="text"
            value={trainingFocus}
            onChange={(e) => setTrainingFocus(e.target.value)}
            placeholder="e.g. 1v1 Attacking Finishing, Passing under high press"
            className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
          />
        </div>

        {/* Assigned Players Multi-Selector */}
        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-2">
            Assigned Players Roster ({selectedPlayerIds.length} Selected)
          </label>
          <div className="max-h-36 overflow-y-auto border border-zinc-200 rounded-2xl p-2 bg-zinc-50/50 space-y-1">
            {availablePlayers.map((player) => {
              const isSelected = selectedPlayerIds.includes(player.id);
              return (
                <div
                  key={player.id}
                  onClick={() => togglePlayerSelection(player.id)}
                  className={`p-2 rounded-xl flex items-center justify-between text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-emerald-600 text-white font-bold'
                      : 'bg-white text-zinc-800 hover:bg-zinc-100'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span>{player.full_name}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-md ${isSelected ? 'bg-emerald-700 text-white' : 'bg-zinc-100 text-zinc-600'}`}>
                      {player.primary_position}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono">
                    {player.remaining_sessions || 0} sessions left
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-1">Coaching Notes & Equipment</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Cones, rebounders, target nets..."
            className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500 resize-none"
          />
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
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {loading ? 'Saving...' : sessionToEdit ? 'Update Session' : 'Schedule Session'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
