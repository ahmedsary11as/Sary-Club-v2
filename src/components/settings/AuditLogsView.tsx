import React, { useState, useEffect } from 'react';
import { History, ShieldCheck, Search, Filter } from 'lucide-react';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatDate } from '../../lib/utils';
import { AuditLog } from '../../types';

export const AuditLogsView: React.FC = () => {
  const { t } = useSettings();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ logs: AuditLog[] }>('/audit-logs');
      setLogs(res.logs || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const filteredLogs = logs.filter(
    (l) =>
      l.action.toLowerCase().includes(search.toLowerCase()) ||
      l.entity_type.toLowerCase().includes(search.toLowerCase()) ||
      l.user_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
          {t.navAuditLogs}
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Immutable administrative audit trail tracking critical system modifications, payment creations, and attendance actions
        </p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-2xs">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by action, module, or user..."
            className="w-full ps-10 pe-4 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSpinner message="Loading audit trail..." />
      ) : filteredLogs.length === 0 ? (
        <p className="text-xs text-zinc-400 text-center py-8">No audit logs found.</p>
      ) : (
        <div className="bg-white rounded-3xl border border-zinc-200 shadow-2xs overflow-hidden">
          <table className="w-full text-start text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-bold uppercase text-[10px]">
              <tr>
                <th className="p-3.5 text-start">Timestamp</th>
                <th className="p-3.5 text-start">Operator</th>
                <th className="p-3.5 text-start">Action</th>
                <th className="p-3.5 text-start">Entity</th>
                <th className="p-3.5 text-start">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-zinc-50/70">
                  <td className="p-3.5 font-mono text-[11px] text-zinc-500">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="p-3.5 font-bold text-zinc-900">{log.user_name || 'Coach Sary'}</td>
                  <td className="p-3.5">
                    <span className="px-2 py-0.5 bg-zinc-100 text-zinc-800 text-[10px] font-bold rounded-md font-mono">
                      {log.action}
                    </span>
                  </td>
                  <td className="p-3.5 font-semibold text-zinc-700 capitalize">{log.entity_type}</td>
                  <td className="p-3.5 text-zinc-500 font-mono text-[11px]">
                    {log.details ? JSON.stringify(log.details) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
