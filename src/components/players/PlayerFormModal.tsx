import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { Player, Parent, CustomField } from '../../types';

interface PlayerFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerToEdit?: Player | null;
  onSuccess: () => void;
}

export const PlayerFormModal: React.FC<PlayerFormModalProps> = ({
  isOpen,
  onClose,
  playerToEdit,
  onSuccess,
}) => {
  const { t, settings } = useSettings();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState('2010-05-15');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [preferredFoot, setPreferredFoot] = useState<'Right' | 'Left' | 'Both'>('Right');
  const [primaryPosition, setPrimaryPosition] = useState('CM');
  const [secondaryPosition, setSecondaryPosition] = useState('');
  const [currentLevel, setCurrentLevel] = useState('Intermediate');
  const [status, setStatus] = useState<'active' | 'trial' | 'injured' | 'on_hold' | 'archived'>('active');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().split('T')[0]);
  const [generalNotes, setGeneralNotes] = useState('');

  // Parent State
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentWhatsapp, setParentWhatsapp] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentRelationship, setParentRelationship] = useState('Father');

  // Custom Fields State
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});

  const positions: string[] = settings.positions || ['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST'];
  const levels: string[] = settings.levels || ['Beginner', 'Developing', 'Intermediate', 'Advanced', 'Elite / Pro Prospect'];

  useEffect(() => {
    if (isOpen) {
      // Load custom fields
      api.get<{ custom_fields: CustomField[] }>('/settings/custom-fields')
        .then((res) => setCustomFields(res.custom_fields || []))
        .catch(() => {});

      if (playerToEdit) {
        setFirstName(playerToEdit.first_name || '');
        setLastName(playerToEdit.last_name || '');
        setDob(playerToEdit.date_of_birth || '');
        setGender(playerToEdit.gender || 'male');
        setPreferredFoot(playerToEdit.preferred_foot || 'Right');
        setPrimaryPosition(playerToEdit.primary_position || 'CM');
        setSecondaryPosition(playerToEdit.secondary_position || '');
        setCurrentLevel(playerToEdit.current_level || 'Intermediate');
        setStatus(playerToEdit.status || 'active');
        setJoiningDate(playerToEdit.joining_date || '');
        setGeneralNotes(playerToEdit.general_notes || '');
        setParentName(playerToEdit.parent_name || '');
        setParentPhone(playerToEdit.parent_phone || '');
        setParentWhatsapp(playerToEdit.parent_whatsapp || '');
        setParentEmail(playerToEdit.parent_email || '');
        setParentRelationship(playerToEdit.parent_relationship || 'Father');
        setCustomFieldValues(playerToEdit.custom_fields_data || {});
      } else {
        setFirstName('');
        setLastName('');
        setDob('2012-04-10');
        setGender('male');
        setPreferredFoot('Right');
        setPrimaryPosition(positions[0] || 'CM');
        setSecondaryPosition('');
        setCurrentLevel(levels[0] || 'Intermediate');
        setStatus('active');
        setJoiningDate(new Date().toISOString().split('T')[0]);
        setGeneralNotes('');
        setParentName('');
        setParentPhone('');
        setParentWhatsapp('');
        setParentEmail('');
        setParentRelationship('Father');
        setCustomFieldValues({});
      }
      setError(null);
    }
  }, [isOpen, playerToEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName || !lastName || !dob || !primaryPosition) {
      setError('Please fill in all required fields.');
      return;
    }

    setLoading(true);
    setError(null);

    const payload = {
      first_name: firstName,
      last_name: lastName,
      date_of_birth: dob,
      gender,
      preferred_foot: preferredFoot,
      primary_position: primaryPosition,
      secondary_position: secondaryPosition || null,
      current_level: currentLevel,
      status,
      joining_date: joiningDate,
      general_notes: generalNotes,
      parent_name: parentName,
      parent_phone: parentPhone,
      parent_whatsapp: parentWhatsapp || parentPhone,
      parent_email: parentEmail,
      parent_relationship: parentRelationship,
      custom_fields_data: customFieldValues,
    };

    try {
      if (playerToEdit) {
        await api.put(`/players/${playerToEdit.id}`, payload);
      } else {
        await api.post('/players', payload);
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save player.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={playerToEdit ? t.editPlayer : t.addPlayer}
      subtitle="Complete player biometric profile, positional role, and guardian details"
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* Section 1: Basic Biometrics & Identity */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
            1. Player Identity & Biometrics
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.firstName} *
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                placeholder="e.g. Youssef"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.lastName} *
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                placeholder="e.g. Hassan"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.dob} *
              </label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                required
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.gender}
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as any)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
              >
                <option value="male">Male (ذكر)</option>
                <option value="female">Female (أنثى)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Football Profile & Positional Attributes */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
            2. Football Role & Skill Level
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.primaryPosition} *
              </label>
              <select
                value={primaryPosition}
                onChange={(e) => setPrimaryPosition(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
              >
                {positions.map((pos) => (
                  <option key={pos} value={pos}>{pos}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.secondaryPosition}
              </label>
              <select
                value={secondaryPosition}
                onChange={(e) => setSecondaryPosition(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
              >
                <option value="">None / Specific Role</option>
                {positions.map((pos) => (
                  <option key={pos} value={pos}>{pos}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.preferredFoot}
              </label>
              <select
                value={preferredFoot}
                onChange={(e) => setPreferredFoot(e.target.value as any)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
              >
                <option value="Right">Right Foot (القدم اليمنى)</option>
                <option value="Left">Left Foot (القدم اليسرى)</option>
                <option value="Both">Both Feet (كلا القدمين - Ambidextrous)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.level}
              </label>
              <select
                value={currentLevel}
                onChange={(e) => setCurrentLevel(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
              >
                {levels.map((lvl) => (
                  <option key={lvl} value={lvl}>{lvl}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.status}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
              >
                <option value="active">Active (نشط)</option>
                <option value="trial">Trial (فترة تقييم)</option>
                <option value="injured">Injured (مصاب)</option>
                <option value="on_hold">On Hold (معلق)</option>
                <option value="archived">Archived (مؤرشف)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.joiningDate}
              </label>
              <input
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Parent / Guardian Details */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
            3. {t.parentInfo}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.parentName}
              </label>
              <input
                type="text"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                placeholder="e.g. Captain Hassan"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.parentPhone}
              </label>
              <input
                type="tel"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                placeholder="+20 100 000 0000"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                Parent Email
              </label>
              <input
                type="email"
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                placeholder="parent@example.com"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                WhatsApp Phone
              </label>
              <input
                type="tel"
                value={parentWhatsapp}
                onChange={(e) => setParentWhatsapp(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                placeholder="Same as phone if empty"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                {t.relationship}
              </label>
              <select
                value={parentRelationship}
                onChange={(e) => setParentRelationship(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
              >
                <option value="Father">Father (الأب)</option>
                <option value="Mother">Mother (الأم)</option>
                <option value="Guardian">Guardian (الوصي / ولي الأمر)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 4: Dynamic Custom Fields (if configured in Settings) */}
        {customFields.length > 0 && (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
              4. {t.customFields}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {customFields.map((cf) => (
                <div key={cf.id}>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    {cf.field_label} {cf.required ? '*' : ''}
                  </label>
                  {cf.field_type === 'dropdown' ? (
                    <select
                      value={customFieldValues[cf.field_name] || ''}
                      onChange={(e) =>
                        setCustomFieldValues({
                          ...customFieldValues,
                          [cf.field_name]: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                    >
                      <option value="">Select option</option>
                      {(cf.options || []).map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={cf.field_type === 'number' ? 'number' : 'text'}
                      value={customFieldValues[cf.field_name] || ''}
                      onChange={(e) =>
                        setCustomFieldValues({
                          ...customFieldValues,
                          [cf.field_name]: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Section 5: Notes */}
        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-1">
            {t.generalNotes}
          </label>
          <textarea
            rows={3}
            value={generalNotes}
            onChange={(e) => setGeneralNotes(e.target.value)}
            className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none resize-none"
            placeholder="Special technical strengths, medical considerations, training preferences..."
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {loading ? 'Saving...' : t.save}
          </button>
        </div>
      </form>
    </Modal>
  );
};
