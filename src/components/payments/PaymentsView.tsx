import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  TrendingUp,
  AlertCircle,
  Plus,
  Package,
  Search,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { StatCard } from '../common/StatCard';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { PaymentFormModal } from './PaymentFormModal';
import { PackagesManagementModal } from './PackagesManagementModal';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Payment, PlayerPackage } from '../../types';

interface PaymentsViewProps {
  onSelectPlayer: (playerId: string) => void;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({ onSelectPlayer }) => {
  const { t, currency } = useSettings();
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [activePackages, setActivePackages] = useState<PlayerPackage[]>([]);
  const [pendingBalances, setPendingBalances] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total_revenue: 0, current_month: 0, pending: 0 });

  // Modals
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showPackagesModal, setShowPackagesModal] = useState(false);

  const fetchPaymentsData = async () => {
    try {
      setLoading(true);
      const res = await api.get<any>('/payments');
      setPayments(res.payments || []);
      setActivePackages(res.activePackages || []);
      setPendingBalances(res.pendingBalances || []);
      setStats(res.stats || {});
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentsData();
  }, []);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header & Quick Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
            {t.navPayments}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Manage training package enrollments, fee receipts, payment methods, and outstanding dues
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPackagesModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold rounded-xl border border-zinc-200 transition-colors cursor-pointer"
          >
            <Package className="w-4 h-4 text-emerald-600" />
            <span>Manage Packages</span>
          </button>
          <button
            onClick={() => setShowPaymentModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addPayment}</span>
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Lifetime Revenue"
          value={formatCurrency(stats.total_revenue, currency)}
          subtitle="All recorded payments"
          icon={TrendingUp}
          iconBgColor="bg-emerald-50"
          iconTextColor="text-emerald-600"
        />
        <StatCard
          title={t.monthlyRevenue}
          value={formatCurrency(stats.current_month, currency)}
          subtitle="Collected this calendar month"
          icon={CreditCard}
          iconBgColor="bg-blue-50"
          iconTextColor="text-blue-600"
        />
        <StatCard
          title={t.outstandingBalance}
          value={formatCurrency(stats.pending, currency)}
          subtitle="Total unpaid balance across players"
          icon={AlertCircle}
          iconBgColor="bg-amber-50"
          iconTextColor="text-amber-600"
        />
      </div>

      {/* Grid: Pending Balances + Active Package Quotas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Outstanding Dues Attention */}
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-zinc-200/80 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>Outstanding Balances ({pendingBalances.length})</span>
          </h3>

          {pendingBalances.length === 0 ? (
            <div className="p-6 bg-emerald-50/60 rounded-2xl border border-emerald-200 text-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-1" />
              <p className="text-xs font-bold text-emerald-800">All player accounts are fully settled!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {pendingBalances.map((pb) => (
                <div
                  key={pb.id}
                  onClick={() => onSelectPlayer(pb.id)}
                  className="p-3 bg-zinc-50 rounded-2xl border border-zinc-200/80 hover:border-amber-300 transition-colors cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-bold text-zinc-900">{pb.full_name}</p>
                    <p className="text-[10px] text-zinc-400 font-mono">
                      Paid: {formatCurrency(pb.total_paid_amount, currency)} / Agreed: {formatCurrency(pb.total_agreed_amount, currency)}
                    </p>
                  </div>
                  <span className="text-xs font-black text-rose-600 bg-rose-50 px-2.5 py-1 rounded-xl border border-rose-200">
                    {formatCurrency(pb.outstanding_balance, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Package Subscriptions */}
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-zinc-200/80 shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-2">
            <Package className="w-4 h-4 text-emerald-600" />
            <span>Active Package Quotas ({activePackages.length})</span>
          </h3>

          {activePackages.length === 0 ? (
            <p className="text-xs text-zinc-400 py-6 text-center">No active packages enrolled.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {activePackages.map((pkg) => (
                <div
                  key={pkg.id}
                  onClick={() => onSelectPlayer(pkg.player_id)}
                  className="p-3 bg-zinc-50 rounded-2xl border border-zinc-200/80 hover:bg-zinc-100/80 transition-colors cursor-pointer"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-bold text-zinc-900">{pkg.player_name}</p>
                      <p className="text-[10px] text-zinc-500 font-medium">{pkg.package_name}</p>
                    </div>
                    <span className={`text-xs font-black px-2 py-0.5 rounded-md ${
                      pkg.remaining_sessions <= 1
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {pkg.remaining_sessions} Left
                    </span>
                  </div>

                  <div className="w-full bg-zinc-200 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className="bg-emerald-600 h-full rounded-full"
                      style={{
                        width: `${(pkg.attended_sessions / pkg.total_sessions) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Payment Transactions Ledger */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-zinc-200/80 shadow-2xs space-y-4">
        <h3 className="text-sm font-bold text-zinc-900">
          Official Payment Transactions History ({payments.length})
        </h3>

        {loading ? (
          <LoadingSpinner message="Loading payments..." />
        ) : payments.length === 0 ? (
          <p className="text-xs text-zinc-400 text-center py-6">{t.noPaymentsYet}</p>
        ) : (
          <div className="border border-zinc-200 rounded-2xl overflow-hidden">
            <table className="w-full text-start text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-3.5 text-start">Player</th>
                  <th className="p-3.5 text-start">{t.paymentDate}</th>
                  <th className="p-3.5 text-start">{t.amountPaid}</th>
                  <th className="p-3.5 text-start">{t.paymentMethod}</th>
                  <th className="p-3.5 text-start">{t.paymentType}</th>
                  <th className="p-3.5 text-start">{t.reference}</th>
                  <th className="p-3.5 text-start">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {payments.map((pmt) => (
                  <tr
                    key={pmt.id}
                    onClick={() => onSelectPlayer(pmt.player_id)}
                    className="hover:bg-zinc-50/70 transition-colors cursor-pointer"
                  >
                    <td className="p-3.5 font-bold text-zinc-900">{pmt.player_name}</td>
                    <td className="p-3.5 font-semibold text-zinc-700">{formatDate(pmt.payment_date)}</td>
                    <td className="p-3.5 font-black text-emerald-700">{formatCurrency(pmt.amount, currency)}</td>
                    <td className="p-3.5 text-zinc-600">{pmt.payment_method}</td>
                    <td className="p-3.5 text-zinc-600">{pmt.payment_type}</td>
                    <td className="p-3.5 font-mono text-[11px] text-zinc-400">{pmt.reference || '—'}</td>
                    <td className="p-3.5 text-zinc-500">{pmt.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {showPaymentModal && (
        <PaymentFormModal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          onSuccess={fetchPaymentsData}
        />
      )}

      {showPackagesModal && (
        <PackagesManagementModal
          isOpen={showPackagesModal}
          onClose={() => setShowPackagesModal(false)}
        />
      )}
    </div>
  );
};
