import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Plus,
  Filter,
  ArrowRight,
  Phone,
  Calendar,
  Award,
  CreditCard,
  LayoutGrid,
  List,
  MoreVertical,
  Archive,
  Edit2,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { Badge } from '../common/Badge';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { EmptyState } from '../common/EmptyState';
import { Player } from '../../types';
import {
  calculateAge,
  formatCurrency,
  getPositionBadgeColor,
  getStatusBadgeColor,
} from '../../lib/utils';

interface PlayersListViewProps {
  onSelectPlayer: (playerId: string) => void;
  onOpenAddPlayer: () => void;
  onOpenEditPlayer: (player: Player) => void;
  refreshKey?: number;
}

export const PlayersListView: React.FC<PlayersListViewProps> = ({
  onSelectPlayer,
  onOpenAddPlayer,
  onOpenEditPlayer,
  refreshKey,
}) => {
  const { t, settings, currency } = useSettings();
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [levelFilter, setLevelFilter] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const positions: string[] = settings.positions || ['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST'];
  const levels: string[] = settings.levels || ['Beginner', 'Developing', 'Intermediate', 'Advanced', 'Elite / Pro Prospect'];

  const fetchPlayers = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (search) params.search = search;
      if (positionFilter) params.position = positionFilter;
      if (statusFilter && statusFilter !== 'all') params.status = statusFilter;
      if (levelFilter) params.level = levelFilter;

      const res = await api.get<{ players: Player[] }>('/players', params);
      setPlayers(res.players || []);
    } catch (err) {
      console.error('Failed to fetch players:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlayers();
  }, [search, positionFilter, statusFilter, levelFilter, refreshKey]);

  const handleArchive = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to archive this player?')) return;
    try {
      await api.delete(`/players/${id}`);
      fetchPlayers();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
            {t.navPlayers}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Manage biometric profiles, positional roles, training quotas, and parent communications
          </p>
        </div>

        <button
          onClick={onOpenAddPlayer}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.addPlayer}</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.search}
              className="w-full ps-10 pe-4 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
            />
          </div>

          {/* Position Selector */}
          <select
            value={positionFilter}
            onChange={(e) => setPositionFilter(e.target.value)}
            className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-emerald-500"
          >
            <option value="">All Positions</option>
            {positions.map((pos) => (
              <option key={pos} value={pos}>{pos}</option>
            ))}
          </select>

          {/* Level Selector */}
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-emerald-500"
          >
            <option value="">All Tiers</option>
            {levels.map((lvl) => (
              <option key={lvl} value={lvl}>{lvl}</option>
            ))}
          </select>

          {/* Status Selector */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-emerald-500"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="trial">Trial</option>
            <option value="injured">Injured</option>
            <option value="on_hold">On Hold</option>
            <option value="archived">Archived</option>
          </select>

          {/* Grid / Table Toggle */}
          <div className="hidden sm:flex items-center gap-1 border border-zinc-200 p-1 rounded-xl bg-zinc-50">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                viewMode === 'grid' ? 'bg-white shadow-2xs text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                viewMode === 'table' ? 'bg-white shadow-2xs text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Players List Grid / Table */}
      {loading ? (
        <LoadingSpinner message="Filtering player database..." />
      ) : players.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t.noPlayersFound}
          description="Try modifying search keywords or status filters, or add a new player to the club roster."
          actionText={t.addPlayer}
          onAction={onOpenAddPlayer}
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {players.map((player) => {
            const age = calculateAge(player.date_of_birth);
            return (
              <div
                key={player.id}
                onClick={() => onSelectPlayer(player.id)}
                className="bg-white p-5 rounded-3xl border border-zinc-200/80 shadow-2xs hover:border-zinc-300 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-white flex flex-col items-center justify-center font-black text-base shadow-xs group-hover:bg-emerald-600 transition-colors">
                        <span>{player.first_name[0]}{player.last_name[0]}</span>
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-zinc-900 group-hover:text-emerald-600 transition-colors">
                          {player.full_name}
                        </h3>
                        <p className="text-[11px] text-zinc-400 font-mono">
                          {player.player_code} &bull; {age ? `${age} y/o` : 'Age N/A'}
                        </p>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 text-xs font-bold rounded-md border ${getPositionBadgeColor(player.primary_position)}`}>
                      {player.primary_position}
                    </span>
                  </div>

                  {/* Player Key Metrics */}
                  <div className="grid grid-cols-2 gap-2 mt-4 p-3 bg-zinc-50 rounded-2xl border border-zinc-100 text-xs">
                    <div>
                      <span className="text-[10px] text-zinc-400 uppercase font-semibold block">Tier</span>
                      <span className="font-bold text-zinc-800 truncate block">{player.current_level}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 uppercase font-semibold block">Foot</span>
                      <span className="font-bold text-zinc-800">{player.preferred_foot}</span>
                    </div>
                  </div>

                  {/* Sessions & Balance Status */}
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-zinc-500 font-medium">Remaining:</span>
                    <span className={`font-extrabold ${Number(player.remaining_sessions || 0) <= 1 ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {player.remaining_sessions || 0} Sessions
                    </span>
                  </div>

                  {player.outstanding_balance > 0 && (
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="text-zinc-500 font-medium">Due Balance:</span>
                      <span className="font-extrabold text-rose-600">
                        {formatCurrency(player.outstanding_balance, currency)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between">
                  <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${getStatusBadgeColor(player.status)}`}>
                    {player.status}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditPlayer(player);
                      }}
                      className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => handleArchive(player.id, e)}
                      className="p-1.5 text-zinc-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="Archive Player"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="bg-white rounded-3xl border border-zinc-200/80 shadow-2xs overflow-hidden">
          <table className="w-full text-start text-xs">
            <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-bold uppercase text-[10px]">
              <tr>
                <th className="p-3.5 text-start">Player</th>
                <th className="p-3.5 text-start">Position</th>
                <th className="p-3.5 text-start">Skill Tier</th>
                <th className="p-3.5 text-start">Parent / WhatsApp</th>
                <th className="p-3.5 text-start">Remaining</th>
                <th className="p-3.5 text-start">Balance</th>
                <th className="p-3.5 text-start">Status</th>
                <th className="p-3.5 text-end">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {players.map((player) => (
                <tr
                  key={player.id}
                  onClick={() => onSelectPlayer(player.id)}
                  className="hover:bg-zinc-50/70 transition-colors cursor-pointer"
                >
                  <td className="p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-zinc-900 text-white flex items-center justify-center font-black text-xs">
                        {player.first_name[0]}{player.last_name[0]}
                      </div>
                      <div>
                        <p className="font-bold text-zinc-900">{player.full_name}</p>
                        <p className="text-[10px] text-zinc-400 font-mono">{player.player_code}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 text-xs font-bold rounded-md border ${getPositionBadgeColor(player.primary_position)}`}>
                      {player.primary_position}
                    </span>
                  </td>
                  <td className="p-3.5 font-semibold text-zinc-700">{player.current_level}</td>
                  <td className="p-3.5 text-zinc-600">
                    {player.parent_phone ? (
                      <span className="font-mono text-[11px]">{player.parent_phone}</span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="p-3.5 font-bold text-zinc-900">{player.remaining_sessions || 0} left</td>
                  <td className="p-3.5 font-bold text-rose-600">
                    {player.outstanding_balance > 0 ? formatCurrency(player.outstanding_balance, currency) : '—'}
                  </td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${getStatusBadgeColor(player.status)}`}>
                      {player.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-end">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditPlayer(player);
                      }}
                      className="p-1.5 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 rounded-lg cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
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
