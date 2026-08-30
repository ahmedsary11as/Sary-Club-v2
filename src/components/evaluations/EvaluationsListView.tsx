import React, { useState, useEffect } from 'react';
import {
  Award,
  Plus,
  Scale,
  Search,
  ChevronRight,
  TrendingUp,
  User,
  Star,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { EvaluationEntryModal } from './EvaluationEntryModal';
import { EvaluationComparisonModal } from './EvaluationComparisonModal';
import { formatDate } from '../../lib/utils';
import { Evaluation, Player } from '../../types';

interface EvaluationsListViewProps {
  onSelectPlayer: (playerId: string) => void;
}

export const EvaluationsListView: React.FC<EvaluationsListViewProps> = ({
  onSelectPlayer,
}) => {
  const { t } = useSettings();
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modals
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [selectedPlayerForEval, setSelectedPlayerForEval] = useState<Player | null>(null);
  const [compareIds, setCompareIds] = useState<{ a: string; b: string } | null>(null);

  const fetchEvaluations = async () => {
    try {
      setLoading(true);
      const [evalRes, playerRes] = await Promise.all([
        api.get<{ evaluations: Evaluation[] }>('/evaluations'),
        api.get<{ players: Player[] }>('/players?status=active'),
      ]);
      setEvaluations(evalRes.evaluations || []);
      setPlayers(playerRes.players || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvaluations();
  }, []);

  const handleLaunchNewEval = (player: Player) => {
    setSelectedPlayerForEval(player);
    setShowEntryModal(true);
  };

  const filteredEvals = evaluations.filter(
    (ev) =>
      ev.player_name?.toLowerCase().includes(search.toLowerCase()) ||
      ev.strengths_summary?.toLowerCase().includes(search.toLowerCase()) ||
      ev.advantages?.toLowerCase().includes(search.toLowerCase()) ||
      ev.overall_rating?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-zinc-900 tracking-tight">
            {t.navEvaluations}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            57-criteria official framework across Technical (23), Physical (11), Tactical (14), and Psychological (9)
          </p>
        </div>

        {players.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              onChange={(e) => {
                const p = players.find((item) => item.id === e.target.value);
                if (p) handleLaunchNewEval(p);
                e.target.value = '';
              }}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer outline-none"
            >
              <option value="" className="text-zinc-900">+ {t.newEvaluation} for Player...</option>
              {players.map((p) => (
                <option key={p.id} value={p.id} className="text-zinc-900">
                  {p.full_name} ({p.player_code})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Search & Info Banner */}
      <div className="bg-white p-4 rounded-2xl border border-zinc-200/80 shadow-2xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search evaluation records by player name, rating or advantages..."
            className="w-full ps-10 pe-4 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Evaluations Grid */}
      {loading ? (
        <LoadingSpinner message="Loading official evaluations..." />
      ) : filteredEvals.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-dashed border-zinc-200 text-center space-y-3">
          <Award className="w-10 h-10 text-zinc-300 mx-auto" />
          <h3 className="text-base font-bold text-zinc-900">No evaluations recorded yet</h3>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto">
            Choose any active player to launch an in-depth 57-criteria technical evaluation on a 0-100 scale.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEvals.map((ev) => (
            <div
              key={ev.id}
              onClick={() => onSelectPlayer(ev.player_id)}
              className="bg-white p-5 rounded-3xl border border-zinc-200/80 shadow-2xs hover:border-zinc-300 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center font-black text-xs shrink-0">
                      {ev.player_name?.[0]}
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-zinc-900">{ev.player_name}</h3>
                      <p className="text-[10px] text-zinc-400 font-mono">
                        {formatDate(ev.evaluation_date)}
                      </p>
                    </div>
                  </div>

                  <div className="text-end">
                    <span className="text-base font-black text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-xl border border-emerald-200 block">
                      {ev.overall_score} <span className="text-[10px] text-zinc-500 font-normal">/ 100</span>
                    </span>
                    {ev.overall_rating && (
                      <span className="text-[9px] font-black text-zinc-600 uppercase tracking-wider block mt-0.5">
                        {ev.overall_rating}
                      </span>
                    )}
                    {ev.overall_stars !== undefined && (
                      <div className="flex items-center justify-end gap-0.5 mt-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-2.5 h-2.5 ${
                              i < (ev.overall_stars || 0)
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-zinc-200'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 4 Category Breakdown Bars */}
                <div className="grid grid-cols-4 gap-1.5 mt-3 pt-3 border-t border-zinc-100 text-[10px] text-center">
                  <div className="bg-zinc-50 p-1.5 rounded-lg border border-zinc-100">
                    <span className="text-zinc-400 block text-[9px] font-semibold">Tech</span>
                    <strong className="text-zinc-800">{ev.technical_score || 0}%</strong>
                  </div>
                  <div className="bg-zinc-50 p-1.5 rounded-lg border border-zinc-100">
                    <span className="text-zinc-400 block text-[9px] font-semibold">Phys</span>
                    <strong className="text-zinc-800">{ev.physical_score || 0}%</strong>
                  </div>
                  <div className="bg-zinc-50 p-1.5 rounded-lg border border-zinc-100">
                    <span className="text-zinc-400 block text-[9px] font-semibold">Tact</span>
                    <strong className="text-zinc-800">{ev.tactical_score || 0}%</strong>
                  </div>
                  <div className="bg-zinc-50 p-1.5 rounded-lg border border-zinc-100">
                    <span className="text-zinc-400 block text-[9px] font-semibold">Psyc</span>
                    <strong className="text-zinc-800">{ev.psychological_score || 0}%</strong>
                  </div>
                </div>

                {ev.advantages && (
                  <div className="mt-3 p-2.5 bg-emerald-50/60 rounded-xl border border-emerald-100 text-xs">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase block mb-0.5">
                      Advantages (نقاط القوة)
                    </span>
                    <p className="text-zinc-700 line-clamp-2 text-[11px]">{ev.advantages}</p>
                  </div>
                )}

                {ev.improvements && (
                  <div className="mt-2 p-2.5 bg-amber-50/50 rounded-xl border border-amber-100 text-xs">
                    <span className="text-[10px] font-bold text-amber-800 uppercase block mb-0.5">
                      Target Improvements (التحسين والتطوير)
                    </span>
                    <p className="text-zinc-700 line-clamp-2 text-[11px]">{ev.improvements}</p>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between text-xs text-emerald-600 font-bold">
                <span>View Complete Profile & Radar</span>
                <ChevronRight className="w-4 h-4 rtl:rotate-180" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Entry Modal */}
      {showEntryModal && selectedPlayerForEval && (
        <EvaluationEntryModal
          isOpen={showEntryModal}
          onClose={() => setShowEntryModal(false)}
          playerId={selectedPlayerForEval.id}
          playerName={selectedPlayerForEval.full_name}
          onSuccess={fetchEvaluations}
        />
      )}

      {/* Comparison Modal */}
      {compareIds && (
        <EvaluationComparisonModal
          isOpen={Boolean(compareIds)}
          onClose={() => setCompareIds(null)}
          evaluationIdA={compareIds.a}
          evaluationIdB={compareIds.b}
        />
      )}
    </div>
  );
};
