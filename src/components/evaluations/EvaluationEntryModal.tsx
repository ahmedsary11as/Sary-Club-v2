import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { useSettings } from '../../context/SettingsContext';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { EvaluationCategory, EvaluationRatingScale } from '../../types';
import { Award, Star, CheckCircle2, Target, Calendar, Sparkles } from 'lucide-react';

interface EvaluationEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId: string;
  playerName: string;
  onSuccess: () => void;
}

export const EvaluationEntryModal: React.FC<EvaluationEntryModalProps> = ({
  isOpen,
  onClose,
  playerId,
  playerName,
  onSuccess,
}) => {
  const { t } = useSettings();
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [categories, setCategories] = useState<EvaluationCategory[]>([]);
  const [ratingScales, setRatingScales] = useState<EvaluationRatingScale[]>([]);
  const [activeTabCatId, setActiveTabCatId] = useState<string>('');
  const [evaluationDate, setEvaluationDate] = useState(new Date().toISOString().split('T')[0]);
  const [scores, setScores] = useState<Record<string, { score: number; comment: string }>>({});
  
  // Qualitative assessment fields matching official evaluation report
  const [generalNotes, setGeneralNotes] = useState('');
  const [strengthsSummary, setStrengthsSummary] = useState('');
  const [weaknessesSummary, setWeaknessesSummary] = useState('');
  const [advantages, setAdvantages] = useState('');
  const [disadvantages, setDisadvantages] = useState('');
  const [improvements, setImprovements] = useState('');
  const [startingScore, setStartingScore] = useState<number | ''>('');
  const [targetScore, setTargetScore] = useState<number | ''>('');
  const [targetDate, setTargetDate] = useState('');

  useEffect(() => {
    if (isOpen) {
      setLoadingConfig(true);
      setError(null);
      setEvaluationDate(new Date().toISOString().split('T')[0]);
      setGeneralNotes('');
      setStrengthsSummary('');
      setWeaknessesSummary('');
      setAdvantages('');
      setDisadvantages('');
      setImprovements('');
      setStartingScore('');
      setTargetScore('');
      setTargetDate('');

      api.get<{ categories: EvaluationCategory[]; ratingScales?: EvaluationRatingScale[] }>('/evaluation-settings')
        .then((res) => {
          const activeCats = (res.categories || []).filter((c) => c.active === 1);
          setCategories(activeCats);
          if (res.ratingScales) {
            setRatingScales(res.ratingScales);
          }
          if (activeCats.length > 0) {
            setActiveTabCatId(activeCats[0].id);
          }

          // Initialize default scores for all active criteria (default 75 on 0-100 scale)
          const initialScores: Record<string, { score: number; comment: string }> = {};
          activeCats.forEach((cat) => {
            (cat.criteria || []).forEach((crit) => {
              if (crit.active === 1) {
                initialScores[crit.id] = { score: 75, comment: '' };
              }
            });
          });
          setScores(initialScores);
        })
        .catch((err) => {
          console.error(err);
          setError('Failed to load evaluation configuration.');
        })
        .finally(() => setLoadingConfig(false));
    }
  }, [isOpen]);

  const handleScoreChange = (criterionId: string, score: number) => {
    const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
    setScores((prev) => ({
      ...prev,
      [criterionId]: { ...prev[criterionId], score: clampedScore },
    }));
  };

  const handleCommentChange = (criterionId: string, comment: string) => {
    setScores((prev) => ({
      ...prev,
      [criterionId]: { ...prev[criterionId], comment },
    }));
  };

  // Live calculated overall and category metrics
  const calculatedMetrics = useMemo(() => {
    let totalWeightedScore = 0;
    let totalWeight = 0;
    let totalCount = 0;

    const catStats: Record<string, { totalWeighted: number; totalWeight: number; count: number }> = {};

    categories.forEach((cat) => {
      catStats[cat.id] = { totalWeighted: 0, totalWeight: 0, count: 0 };
      (cat.criteria || []).forEach((crit) => {
        if (crit.active === 1 && scores[crit.id] !== undefined) {
          const scoreVal = scores[crit.id].score;
          const weight = crit.weight || 1.0;
          totalWeightedScore += scoreVal * weight;
          totalWeight += weight;
          totalCount += 1;

          catStats[cat.id].totalWeighted += scoreVal * weight;
          catStats[cat.id].totalWeight += weight;
          catStats[cat.id].count += 1;
        }
      });
    });

    const overallScore = totalWeight > 0 ? Math.round(totalWeightedScore / totalWeight) : 75;

    // Determine rating scale
    let currentScale = ratingScales.find((rs) => overallScore >= rs.min_score && overallScore <= rs.max_score);
    if (!currentScale && ratingScales.length > 0) {
      currentScale = ratingScales[0];
    }

    return {
      overallScore,
      totalCount,
      currentScale,
      catStats,
    };
  }, [categories, scores, ratingScales]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerId || !evaluationDate) {
      setError('Player and evaluation date are required.');
      return;
    }

    setSubmitting(true);
    setError(null);

    const scoresArray = (Object.entries(scores) as [string, { score: number; comment: string }][]).map(([criterion_id, val]) => ({
      criterion_id,
      score: val.score,
      comment: val.comment,
    }));

    try {
      await api.post('/evaluations', {
        player_id: playerId,
        evaluation_date: evaluationDate,
        scores: scoresArray,
        strengths_summary: strengthsSummary,
        weaknesses_summary: weaknessesSummary,
        general_notes: generalNotes,
        advantages,
        disadvantages,
        improvements,
        starting_score: startingScore !== '' ? Number(startingScore) : undefined,
        target_score: targetScore !== '' ? Number(targetScore) : undefined,
        target_date: targetDate || undefined,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit evaluation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${t.newEvaluation} — ${playerName}`}
      subtitle="Official 57-Element Evaluation Framework (0-100 Scoring Scale)"
      maxWidth="4xl"
    >
      {loadingConfig ? (
        <LoadingSpinner message="Loading dynamic 57-criteria framework..." />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Top Bar: Evaluation Date, Calculated Score & Official Rating */}
          <div className="p-4 bg-zinc-900 text-white rounded-2xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Assessment Date
                </label>
                <input
                  type="date"
                  value={evaluationDate}
                  onChange={(e) => setEvaluationDate(e.target.value)}
                  required
                  className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-xl text-xs font-bold text-white outline-none"
                />
              </div>

              <div className="flex items-center gap-4">
                <div className="text-end">
                  <div className="flex items-center justify-end gap-1.5 mb-0.5">
                    {calculatedMetrics.currentScale && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border"
                        style={{
                          backgroundColor: `${calculatedMetrics.currentScale.color}20`,
                          color: calculatedMetrics.currentScale.color,
                          borderColor: `${calculatedMetrics.currentScale.color}40`,
                        }}
                      >
                        {calculatedMetrics.currentScale.name} ({calculatedMetrics.currentScale.name_ar})
                      </span>
                    )}
                  </div>
                  <span className="text-2xl font-black text-emerald-400">
                    {calculatedMetrics.overallScore}{' '}
                    <span className="text-xs text-zinc-400 font-normal">/ 100</span>
                  </span>
                  <div className="flex items-center justify-end gap-0.5 mt-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3 h-3 ${
                          i < (calculatedMetrics.currentScale?.stars || 0)
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Award className="w-6 h-6" />
                </div>
              </div>
            </div>

            {/* Category Quick Averages Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-zinc-800 text-[11px]">
              {categories.map((cat) => {
                const stats = calculatedMetrics.catStats[cat.id];
                const catAvg = stats && stats.totalWeight > 0 ? Math.round(stats.totalWeighted / stats.totalWeight) : 0;
                return (
                  <div key={cat.id} className="bg-zinc-800/80 px-2.5 py-1.5 rounded-xl border border-zinc-700/50 flex justify-between items-center">
                    <span className="text-zinc-400 font-medium truncate me-1">{cat.name}</span>
                    <span className="font-bold text-emerald-400 shrink-0">{catAvg}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-zinc-200">
            {categories.map((cat) => {
              const isActive = activeTabCatId === cat.id;
              const critCount = (cat.criteria || []).length;
              const stats = calculatedMetrics.catStats[cat.id];
              const catAvg = stats && stats.totalWeight > 0 ? Math.round(stats.totalWeighted / stats.totalWeight) : 0;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveTabCatId(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  }`}
                >
                  <span>{cat.name}</span>
                  {cat.name_ar && <span className="text-[10px] opacity-80">({cat.name_ar})</span>}
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-md ${isActive ? 'bg-emerald-700 text-white' : 'bg-zinc-200 text-zinc-700'}`}>
                    {catAvg}% ({critCount})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Criteria List for Active Category */}
          <div className="space-y-3.5 max-h-[42vh] overflow-y-auto pr-1">
            {categories
              .filter((cat) => cat.id === activeTabCatId)
              .map((cat) => (
                <div key={cat.id} className="space-y-3">
                  {(cat.criteria || []).map((crit, idx) => {
                    const currentScore = scores[crit.id]?.score ?? 75;
                    const currentComment = scores[crit.id]?.comment || '';

                    return (
                      <div
                        key={crit.id}
                        className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-2xl space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <span className="text-[10px] font-bold text-zinc-400 w-5 text-end pt-0.5">{idx + 1}.</span>
                            <div>
                              <h4 className="text-xs font-extrabold text-zinc-900">
                                {crit.name}
                                {crit.name_ar && crit.name_ar !== crit.name && (
                                  <span className="text-[11px] font-normal text-zinc-500 ms-2">
                                    ({crit.name_ar})
                                  </span>
                                )}
                              </h4>
                              {crit.description && (
                                <p className="text-[11px] text-zinc-500 mt-0.5">{crit.description}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-center">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={currentScore}
                              onChange={(e) => handleScoreChange(crit.id, parseFloat(e.target.value) || 0)}
                              className="w-14 px-2 py-1 text-center font-black text-xs text-emerald-700 bg-white border border-zinc-300 rounded-lg outline-none focus:border-emerald-600"
                            />
                            <span className="text-xs text-zinc-400 font-semibold">/ 100</span>
                          </div>
                        </div>

                        {/* Interactive Range Slider + Quick Presets */}
                        <div className="flex items-center gap-3">
                          <input
                            type="range"
                            min="0"
                            max="100"
                            step="1"
                            value={currentScore}
                            onChange={(e) => handleScoreChange(crit.id, parseFloat(e.target.value))}
                            className="flex-1 accent-emerald-600 h-2 bg-zinc-200 rounded-lg cursor-pointer"
                          />
                          <div className="flex gap-1 shrink-0 flex-wrap">
                            {[50, 65, 75, 85, 95, 100].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => handleScoreChange(crit.id, preset)}
                                className={`px-1.5 py-0.5 text-[10px] font-bold rounded border transition-colors cursor-pointer ${
                                  currentScore === preset
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Optional Coach Comment */}
                        <input
                          type="text"
                          value={currentComment}
                          onChange={(e) => handleCommentChange(crit.id, e.target.value)}
                          placeholder="Specific observation note on this skill drill..."
                          className="w-full px-3 py-1 bg-white border border-zinc-200 rounded-xl text-xs outline-none focus:border-emerald-500"
                        />
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>

          {/* Official Evaluation Report Qualitative Fields */}
          <div className="space-y-4 pt-2 border-t border-zinc-100">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Advantages (نقاط القوة والمميزات)
                </label>
                <textarea
                  rows={2}
                  value={advantages}
                  onChange={(e) => setAdvantages(e.target.value)}
                  placeholder="Key technical and physical advantages observed..."
                  className="w-full px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Disadvantages (نقاط القوة والقصور)
                </label>
                <textarea
                  rows={2}
                  value={disadvantages}
                  onChange={(e) => setDisadvantages(e.target.value)}
                  placeholder="Key technical faults and weaknesses..."
                  className="w-full px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Improvements (مجالات التحسين والتطوير)
                </label>
                <textarea
                  rows={2}
                  value={improvements}
                  onChange={(e) => setImprovements(e.target.value)}
                  placeholder="Target drills and action items for improvement..."
                  className="w-full px-3 py-1.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none focus:bg-white focus:border-emerald-500 resize-none"
                />
              </div>
            </div>

            {/* Target Score & Date Planning */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-zinc-50/80 border border-zinc-200/80 rounded-2xl">
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Starting Score (الدرجة المبدئية)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={startingScore}
                  onChange={(e) => setStartingScore(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="e.g. 70"
                  className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Target Score (الدرجة المستهدفة)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={targetScore}
                  onChange={(e) => setTargetScore(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="e.g. 85"
                  className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Target Target Date (تاريخ تحقيق الهدف)
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-zinc-100">
            <div className="text-xs text-zinc-500">
              Scoring <strong className="text-zinc-800">{calculatedMetrics.totalCount}</strong> Criteria in Framework
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'Recording Assessment...' : 'Record Official Evaluation'}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
};
