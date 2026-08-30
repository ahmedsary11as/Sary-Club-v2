import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { TrainingPackage } from '../../types';
import { formatCurrency } from '../../lib/utils';
import { Plus, Edit2, Trash2 } from 'lucide-react';

interface PackagesManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PackagesManagementModal: React.FC<PackagesManagementModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { t, currency } = useSettings();
  const [packages, setPackages] = useState<TrainingPackage[]>([]);
  const [loading, setLoading] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [sessionCount, setSessionCount] = useState<number | ''>('');
  const [price, setPrice] = useState<number | ''>('');
  const [validityDays, setValidityDays] = useState<number | ''>(30);
  const [description, setDescription] = useState('');

  const loadPackages = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ packages: TrainingPackage[] }>('/packages');
      setPackages(res.packages || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadPackages();
      resetForm();
    }
  }, [isOpen]);

  const resetForm = () => {
    setIsEditing(false);
    setEditId(null);
    setName('');
    setNameAr('');
    setSessionCount('');
    setPrice('');
    setValidityDays(30);
    setDescription('');
  };

  const handleEditClick = (pkg: TrainingPackage) => {
    setIsEditing(true);
    setEditId(pkg.id);
    setName(pkg.name);
    setNameAr(pkg.name_ar || '');
    setSessionCount(pkg.session_count || pkg.sessions_count || '');
    setPrice(pkg.price);
    setValidityDays(pkg.validity_days || 30);
    setDescription(pkg.description || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !sessionCount || Number(sessionCount) <= 0 || price === '' || Number(price) < 0) return;

    try {
      if (editId) {
        await api.put(`/packages/${editId}`, {
          name,
          name_ar: nameAr,
          session_count: Number(sessionCount),
          price: Number(price),
          validity_days: Number(validityDays || 30),
          description,
        });
      } else {
        await api.post('/packages', {
          name,
          name_ar: nameAr,
          session_count: Number(sessionCount),
          price: Number(price),
          validity_days: Number(validityDays || 30),
          description,
        });
      }
      resetForm();
      loadPackages();
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to deactivate this package?')) return;
    await api.delete(`/packages/${id}`);
    loadPackages();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Training Packages Configuration"
      subtitle="Define standard pricing tiers, session quotas, and validity periods"
      maxWidth="2xl"
    >
      <div className="space-y-6">
        {/* Package Creation / Edit Form */}
        <form onSubmit={handleSave} className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600">
            {editId ? 'Edit Package Tier' : 'Create New Package Tier'}
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-zinc-700 mb-1">Package Name (EN) *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. 8-Session Standard"
                className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-700 mb-1">Package Name (AR)</label>
              <input
                type="text"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="باقة 8 حصص أساسية"
                className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-700 mb-1">Sessions Count *</label>
              <input
                type="number"
                min="1"
                value={sessionCount}
                onChange={(e) => setSessionCount(parseInt(e.target.value) || 1)}
                required
                className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-700 mb-1">Price ({currency}) *</label>
              <input
                type="number"
                min="0"
                value={price}
                onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                required
                className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-700 mb-1">Validity (Days)</label>
              <input
                type="number"
                min="1"
                value={validityDays}
                onChange={(e) => setValidityDays(parseInt(e.target.value) || 30)}
                className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-700 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional notes..."
                className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            {editId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 text-xs text-zinc-600 hover:text-zinc-900 rounded-xl"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
            >
              {editId ? 'Update Package' : 'Add Package'}
            </button>
          </div>
        </form>

        {/* Existing Packages List */}
        <div className="space-y-2">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className="p-3 bg-white border border-zinc-200 rounded-xl flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-bold text-zinc-900">{pkg.name}</p>
                <p className="text-[11px] text-zinc-500">
                  {pkg.session_count} Sessions &bull; {pkg.validity_days} Days &bull;{' '}
                  <span className="font-bold text-emerald-700">{formatCurrency(pkg.price, currency)}</span>
                </p>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleEditClick(pkg)}
                  className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(pkg.id)}
                  className="p-1.5 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
};
