import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { TrainingPackage } from '../../types';
import { formatCurrency } from '../../lib/utils';

interface PackageEnrollModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId: string;
  playerName: string;
  onSuccess: () => void;
}

export const PackageEnrollModal: React.FC<PackageEnrollModalProps> = ({
  isOpen,
  onClose,
  playerId,
  playerName,
  onSuccess,
}) => {
  const { t, currency } = useSettings();
  const [packages, setPackages] = useState<TrainingPackage[]>([]);
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [agreedPrice, setAgreedPrice] = useState<number>(0);
  const [initialPayment, setInitialPayment] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState('InstaPay');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setStartDate(new Date().toISOString().split('T')[0]);
      api.get<{ packages: TrainingPackage[] }>('/packages')
        .then((res) => {
          const pkgs = (res.packages || []).filter((p) => p.active === 1);
          setPackages(pkgs);
          if (pkgs.length > 0) {
            setSelectedPkgId(pkgs[0].id);
            setAgreedPrice(pkgs[0].price);
            setInitialPayment(pkgs[0].price);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  const handleSelectPackage = (pkgId: string) => {
    setSelectedPkgId(pkgId);
    const found = packages.find((p) => p.id === pkgId);
    if (found) {
      setAgreedPrice(found.price);
      setInitialPayment(found.price);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkgId) {
      setError('Please select a package');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await api.post(`/packages/enroll/${playerId}`, {
        package_id: selectedPkgId,
        agreed_price: Number(agreedPrice),
        initial_payment: Number(initialPayment),
        payment_method: paymentMethod,
        start_date: startDate,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to enroll player');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${t.enrollPackage} — ${playerName}`}
      subtitle="Assign training quota and set agreed pricing and payment terms"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-2">
            Select Training Package
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {packages.map((pkg) => {
              const isSelected = selectedPkgId === pkg.id;
              return (
                <div
                  key={pkg.id}
                  onClick={() => handleSelectPackage(pkg.id)}
                  className={`p-3 rounded-xl border text-start cursor-pointer transition-all ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                      : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100/70'
                  }`}
                >
                  <p className="text-xs font-bold text-zinc-900">{pkg.name}</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {pkg.session_count} Sessions &bull; {pkg.validity_days} Days
                  </p>
                  <p className="text-sm font-extrabold text-emerald-700 mt-1">
                    {formatCurrency(pkg.price, currency)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Agreed Package Price ({currency})
            </label>
            <input
              type="number"
              min="0"
              value={agreedPrice}
              onChange={(e) => setAgreedPrice(parseFloat(e.target.value) || 0)}
              required
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-bold text-zinc-900 outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Initial Paid Upfront ({currency})
            </label>
            <input
              type="number"
              min="0"
              max={agreedPrice}
              value={initialPayment}
              onChange={(e) => setInitialPayment(parseFloat(e.target.value) || 0)}
              required
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-bold text-emerald-700 outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>
        </div>

        {agreedPrice - initialPayment > 0 && (
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs">
            <span className="font-semibold text-amber-900">Remaining Balance:</span>
            <span className="font-extrabold text-amber-800">
              {formatCurrency(agreedPrice - initialPayment, currency)}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
            >
              <option value="InstaPay">InstaPay</option>
              <option value="Cash">Cash</option>
              <option value="Vodafone Cash">Vodafone Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>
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
            {loading ? 'Enrolling...' : 'Confirm Enrollment'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
