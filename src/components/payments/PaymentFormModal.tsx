import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';

interface PaymentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId?: string;
  playerName?: string;
  onSuccess: () => void;
}

export const PaymentFormModal: React.FC<PaymentFormModalProps> = ({
  isOpen,
  onClose,
  playerId,
  playerName,
  onSuccess,
}) => {
  const { t, settings, currency } = useSettings();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [players, setPlayers] = useState<any[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState(playerId || '');
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState('InstaPay');
  const [paymentType, setPaymentType] = useState('Package Enrollment');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');

  const paymentMethods: string[] = settings.payment_methods || ['Cash', 'InstaPay', 'Vodafone Cash', 'Bank Transfer', 'Credit Card'];
  const paymentTypes: string[] = settings.payment_types || ['Package Enrollment', 'Single Session Fee', 'Monthly Retainer', 'Training Kit', 'Other'];

  useEffect(() => {
    if (isOpen) {
      if (playerId) {
        setSelectedPlayerId(playerId);
      } else {
        api.get<any>('/players').then((res) => setPlayers(res.players || []));
      }
      setPaymentDate(new Date().toISOString().split('T')[0]);
      setError(null);
    }
  }, [isOpen, playerId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlayerId || !amount || Number(amount) <= 0) {
      setError('Please select a player and valid amount.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await api.post('/payments', {
        player_id: selectedPlayerId,
        amount: Number(amount),
        payment_date: paymentDate,
        payment_method: paymentMethod,
        payment_type: paymentType,
        status: 'paid',
        reference,
        notes,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record payment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t.addPayment}
      subtitle={playerName ? `Recording receipt for ${playerName}` : 'Record official payment ledger entry'}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {!playerId && (
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Select Player *
            </label>
            <select
              value={selectedPlayerId}
              onChange={(e) => setSelectedPlayerId(e.target.value)}
              required
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-semibold outline-none focus:bg-white focus:border-emerald-500"
            >
              <option value="">Choose a player...</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.player_code})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-1">
            Amount Paid ({currency}) *
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-base font-extrabold text-zinc-900 outline-none focus:bg-white focus:border-emerald-500"
            placeholder="0.00"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              {t.paymentMethod} *
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-emerald-500"
            >
              {paymentMethods.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              {t.paymentType}
            </label>
            <select
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-emerald-500"
            >
              {paymentTypes.map((pt) => (
                <option key={pt} value={pt}>{pt}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-1">
            {t.paymentDate} *
          </label>
          <input
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            required
            className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm outline-none focus:bg-white focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-1">
            {t.reference}
          </label>
          <input
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="e.g. InstaPay Txn ID #98234"
            className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-zinc-700 mb-1">
            Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Additional details..."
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
            {loading ? 'Saving...' : 'Record Payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
