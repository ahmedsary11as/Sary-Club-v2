import React, { useState, useEffect } from 'react';
import {
  Settings,
  Award,
  Sliders,
  Database,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  Globe,
  Layers,
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { EvaluationCriteriaManager } from './EvaluationCriteriaManager';
import { api } from '../../lib/api';
import { CustomField } from '../../types';

export const SettingsView: React.FC = () => {
  const { settings, updateSettings, t, currency, language, setLanguage } = useSettings();
  const [activeTab, setActiveTab] = useState<'general' | 'criteria' | 'lists' | 'custom_fields'>('general');
  const [savedSuccess, setSavedSuccess] = useState(false);

  // General Settings State
  const [clubName, setClubName] = useState(settings.club_name || "Sary's Club");
  const [clubCurrency, setClubCurrency] = useState(settings.currency || 'EGP');
  const [contactPhone, setContactPhone] = useState(settings.contact_phone || '+20 100 000 0000');
  const [contactEmail, setContactEmail] = useState(settings.contact_email || 'coachsary11@gmail.com');
  const [address, setAddress] = useState(settings.address || 'Cairo, Egypt');

  // Lists State
  const [positions, setPositions] = useState<string[]>(
    settings.positions || ['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST']
  );
  const [newPosition, setNewPosition] = useState('');

  const [levels, setLevels] = useState<string[]>(
    settings.levels || ['Beginner', 'Developing', 'Intermediate', 'Advanced', 'Elite / Pro Prospect']
  );
  const [newLevel, setNewLevel] = useState('');

  // Custom Fields State
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<'text' | 'number' | 'date' | 'dropdown'>('text');
  const [newFieldOptions, setNewFieldOptions] = useState('');

  useEffect(() => {
    if (settings) {
      setClubName(settings.club_name || "Sary's Club");
      setClubCurrency(settings.currency || 'EGP');
      setContactPhone(settings.contact_phone || '+20 100 000 0000');
      setContactEmail(settings.contact_email || 'coachsary11@gmail.com');
      setAddress(settings.address || 'Cairo, Egypt');
      if (settings.positions) setPositions(settings.positions);
      if (settings.levels) setLevels(settings.levels);
    }
  }, [settings]);

  useEffect(() => {
    if (activeTab === 'custom_fields') {
      api.get<{ custom_fields: CustomField[] }>('/settings/custom-fields')
        .then((res) => setCustomFields(res.custom_fields || []))
        .catch(() => {});
    }
  }, [activeTab]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      club_name: clubName,
      currency: clubCurrency,
      contact_phone: contactPhone,
      contact_email: contactEmail,
      address,
      positions,
      levels,
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleAddPosition = () => {
    if (newPosition && !positions.includes(newPosition)) {
      setPositions([...positions, newPosition.trim()]);
      setNewPosition('');
    }
  };

  const handleRemovePosition = (pos: string) => {
    setPositions(positions.filter((p) => p !== pos));
  };

  const handleAddLevel = () => {
    if (newLevel && !levels.includes(newLevel)) {
      setLevels([...levels, newLevel.trim()]);
      setNewLevel('');
    }
  };

  const handleRemoveLevel = (lvl: string) => {
    setLevels(levels.filter((l) => l !== lvl));
  };

  const handleAddCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldLabel) return;
    const name = newFieldLabel.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const optionsArray = newFieldType === 'dropdown' ? newFieldOptions.split(',').map((s) => s.trim()) : undefined;

    await api.post('/settings/custom-fields', {
      field_name: name,
      field_label: newFieldLabel,
      field_type: newFieldType,
      options: optionsArray,
      required: false,
    });

    setNewFieldLabel('');
    setNewFieldOptions('');
    const res = await api.get<{ custom_fields: CustomField[] }>('/settings/custom-fields');
    setCustomFields(res.custom_fields || []);
  };

  const handleDeleteCustomField = async (id: string) => {
    await api.delete(`/settings/custom-fields/${id}`);
    const res = await api.get<{ custom_fields: CustomField[] }>('/settings/custom-fields');
    setCustomFields(res.custom_fields || []);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
          {t.navSettings}
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Configure branding, currency, custom player fields, and the 57-criteria evaluation framework
        </p>
      </div>

      {savedSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Settings saved successfully!</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto bg-white p-2 rounded-2xl border border-zinc-200/80 shadow-2xs">
        <button
          onClick={() => setActiveTab('general')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'general'
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>{t.generalSettings}</span>
        </button>

        <button
          onClick={() => setActiveTab('criteria')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'criteria'
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>{t.evaluationConfig}</span>
          <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.2 rounded-full">
            57+
          </span>
        </button>

        <button
          onClick={() => setActiveTab('lists')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'lists'
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Football Positions & Tiers</span>
        </button>

        <button
          onClick={() => setActiveTab('custom_fields')}
          className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'custom_fields'
              ? 'bg-zinc-900 text-white shadow-xs'
              : 'text-zinc-600 hover:bg-zinc-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Custom Profile Fields</span>
        </button>
      </div>

      {/* Tab 1: General Settings */}
      {activeTab === 'general' && (
        <form onSubmit={handleSaveGeneral} className="bg-white p-6 sm:p-7 rounded-3xl border border-zinc-200/80 shadow-2xs space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Club / Brand Name</label>
              <input
                type="text"
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Default Currency</label>
              <select
                value={clubCurrency}
                onChange={(e) => setClubCurrency(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-emerald-500"
              >
                <option value="EGP">Egyptian Pound (EGP)</option>
                <option value="USD">US Dollar ($ - USD)</option>
                <option value="SAR">Saudi Riyal (SAR)</option>
                <option value="AED">UAE Dirham (AED)</option>
                <option value="EUR">Euro (€ - EUR)</option>
                <option value="GBP">British Pound (£ - GBP)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Coach / Club Phone</label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Contact Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-zinc-700 mb-1">HQ Training Pitch Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-zinc-100">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{t.save}</span>
            </button>
          </div>
        </form>
      )}

      {/* Tab 2: Evaluation Criteria Matrix */}
      {activeTab === 'criteria' && <EvaluationCriteriaManager />}

      {/* Tab 3: Positions & Tiers */}
      {activeTab === 'lists' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Football Positions */}
          <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-zinc-900">Configured Positional Roles</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newPosition}
                onChange={(e) => setNewPosition(e.target.value)}
                placeholder="e.g. RWB, LWB, False 9"
                className="flex-1 px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleAddPosition}
                className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Add
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              {positions.map((pos) => (
                <span
                  key={pos}
                  className="px-2.5 py-1 bg-zinc-100 text-zinc-800 text-xs font-bold rounded-xl border border-zinc-200 flex items-center gap-1.5"
                >
                  <span>{pos}</span>
                  <button
                    type="button"
                    onClick={() => handleRemovePosition(pos)}
                    className="text-zinc-400 hover:text-rose-600"
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>

            <button
              onClick={handleSaveGeneral}
              className="mt-4 px-4 py-2 bg-zinc-900 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              Save Positions
            </button>
          </div>

          {/* Skill Levels / Tiers */}
          <div className="bg-white p-6 rounded-3xl border border-zinc-200/80 shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-zinc-900">Player Development Tiers</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newLevel}
                onChange={(e) => setNewLevel(e.target.value)}
                placeholder="e.g. Elite Academy, Trialist"
                className="flex-1 px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleAddLevel}
                className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Add
              </button>
            </div>

            <div className="space-y-1.5 pt-2">
              {levels.map((lvl) => (
                <div
                  key={lvl}
                  className="p-2.5 bg-zinc-50 rounded-xl border border-zinc-200 flex items-center justify-between text-xs"
                >
                  <span className="font-bold text-zinc-800">{lvl}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveLevel(lvl)}
                    className="text-zinc-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={handleSaveGeneral}
              className="mt-4 px-4 py-2 bg-zinc-900 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              Save Tiers
            </button>
          </div>
        </div>
      )}

      {/* Tab 4: Custom Profile Fields */}
      {activeTab === 'custom_fields' && (
        <div className="bg-white p-6 sm:p-7 rounded-3xl border border-zinc-200/80 shadow-2xs space-y-6">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">Custom Player Profile Attributes</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Add dynamic custom fields (school, shirt size, medical condition, club history) to the player registration form
            </p>
          </div>

          {/* New Custom Field Form */}
          <form onSubmit={handleAddCustomField} className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600">Add New Attribute Field</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-zinc-700 mb-1">Field Label *</label>
                <input
                  type="text"
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  placeholder="e.g. Jersey Size, Blood Type"
                  required
                  className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-700 mb-1">Type</label>
                <select
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value as any)}
                  className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:border-emerald-500"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                  <option value="dropdown">Dropdown Select</option>
                </select>
              </div>

              {newFieldType === 'dropdown' && (
                <div>
                  <label className="block text-[11px] font-bold text-zinc-700 mb-1">Options (comma-separated)</label>
                  <input
                    type="text"
                    value={newFieldOptions}
                    onChange={(e) => setNewFieldOptions(e.target.value)}
                    placeholder="e.g. S, M, L, XL"
                    className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Create Field
              </button>
            </div>
          </form>

          {/* Existing Fields List */}
          <div className="space-y-2">
            {customFields.map((cf) => (
              <div
                key={cf.id}
                className="p-3 bg-zinc-50 rounded-xl border border-zinc-200 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-zinc-900">{cf.field_label}</p>
                  <p className="text-[11px] text-zinc-400 font-mono">
                    Type: {cf.field_type} &bull; Key: {cf.field_name}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteCustomField(cf.id)}
                  className="p-1.5 text-zinc-400 hover:text-rose-600 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
