import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, CheckCircle2, Award, Star, ChevronDown, ChevronUp } from 'lucide-react';
import { api } from '../../lib/api';
import { EvaluationCategory, EvaluationCriterion, EvaluationRatingScale } from '../../types';
import { LoadingSpinner } from '../common/LoadingSpinner';

export const EvaluationCriteriaManager: React.FC = () => {
  const [categories, setCategories] = useState<EvaluationCategory[]>([]);
  const [ratingScales, setRatingScales] = useState<EvaluationRatingScale[]>([]);
  const [loading, setLoading] = useState(true);

  // New Category Form
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatNameAr, setNewCatNameAr] = useState('');

  // New Criterion Form
  const [selectedCatIdForCrit, setSelectedCatIdForCrit] = useState<string | null>(null);
  const [newCritName, setNewCritName] = useState('');
  const [newCritNameAr, setNewCritNameAr] = useState('');
  const [newCritDesc, setNewCritDesc] = useState('');

  const fetchCriteriaConfig = async () => {
    try {
      setLoading(true);
      const res = await api.get<{ categories: EvaluationCategory[]; ratingScales?: EvaluationRatingScale[] }>('/evaluation-settings');
      setCategories(res.categories || []);
      if (res.ratingScales) {
        setRatingScales(res.ratingScales);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCriteriaConfig();
  }, []);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName) return;
    try {
      await api.post('/evaluation-settings/categories', {
        name: newCatName,
        name_ar: newCatNameAr,
      });
      setNewCatName('');
      setNewCatNameAr('');
      setShowAddCat(false);
      fetchCriteriaConfig();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateCriterion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCatIdForCrit || !newCritName) return;
    try {
      await api.post('/evaluation-settings/criteria', {
        category_id: selectedCatIdForCrit,
        name: newCritName,
        name_ar: newCritNameAr,
        description: newCritDesc,
      });
      setNewCritName('');
      setNewCritNameAr('');
      setNewCritDesc('');
      setSelectedCatIdForCrit(null);
      fetchCriteriaConfig();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleCriterion = async (id: string, currentActive: number) => {
    try {
      await api.put(`/evaluation-settings/criteria/${id}`, {
        active: currentActive === 1 ? 0 : 1,
      });
      fetchCriteriaConfig();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteCriterion = async (id: string) => {
    if (!confirm('Are you sure you want to deactivate this evaluation criterion?')) return;
    try {
      await api.delete(`/evaluation-settings/criteria/${id}`);
      fetchCriteriaConfig();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return <LoadingSpinner message="Loading dynamic evaluation framework..." />;
  }

  const totalCriteria = categories.reduce((sum, c) => sum + (c.criteria?.length || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-zinc-900 text-white rounded-3xl border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-extrabold text-white">
              57+ Evaluation Criteria Matrix Engine
            </h3>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Dynamic grading matrix supporting custom categories, bilingual naming, and configurable weighting
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-black bg-emerald-950/80 text-emerald-400 px-3 py-1.5 rounded-xl border border-emerald-800/80">
            {totalCriteria} Total Criteria Configured
          </span>
          <button
            onClick={() => setShowAddCat(!showAddCat)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Category</span>
          </button>
        </div>
      </div>

      {/* Official 5-Tier Rating Scale Card */}
      {ratingScales.length > 0 && (
        <div className="p-4 bg-white rounded-3xl border border-zinc-200/80 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-emerald-600" />
              Official 5-Tier Rating Scale (0–100 Scale)
            </h4>
            <span className="text-[10px] text-zinc-400 font-mono">Standard Club Benchmarks</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
            {ratingScales.map((scale) => (
              <div
                key={scale.id}
                className="p-2.5 rounded-2xl border text-center space-y-1"
                style={{
                  backgroundColor: `${scale.color}10`,
                  borderColor: `${scale.color}30`,
                }}
              >
                <div className="flex items-center justify-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-2.5 h-2.5 ${
                        i < scale.stars
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-zinc-300'
                      }`}
                    />
                  ))}
                </div>
                <strong
                  className="block text-xs font-black tracking-tight"
                  style={{ color: scale.color }}
                >
                  {scale.name}
                </strong>
                <span className="block text-[11px] font-bold text-zinc-600">
                  {scale.name_ar}
                </span>
                <span className="block text-[10px] font-mono text-zinc-400 font-bold">
                  {scale.min_score} – {scale.max_score}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Category Form */}
      {showAddCat && (
        <form onSubmit={handleCreateCategory} className="p-4 bg-white rounded-2xl border border-zinc-200 shadow-2xs space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600">Create New Category</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category Name (e.g. Set-Piece Execution)"
              required
              className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none"
            />
            <input
              type="text"
              value={newCatNameAr}
              onChange={(e) => setNewCatNameAr(e.target.value)}
              placeholder="Arabic Name (e.g. تنفيذ الكرات الثابتة)"
              className="px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddCat(false)}
              className="px-3 py-1 text-xs text-zinc-500 hover:text-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
            >
              Save Category
            </button>
          </div>
        </form>
      )}

      {/* Categories & Criteria Accordion */}
      <div className="space-y-4">
        {categories.map((cat) => (
          <div key={cat.id} className="bg-white rounded-3xl border border-zinc-200/80 shadow-2xs overflow-hidden">
            {/* Category Header */}
            <div className="p-4 sm:p-5 bg-zinc-50/80 border-b border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-extrabold text-zinc-900">
                  {cat.name} {cat.name_ar && <span className="text-xs font-normal text-zinc-500 ms-1">({cat.name_ar})</span>}
                </h4>
                <p className="text-[11px] text-zinc-400 font-medium mt-0.5">
                  {(cat.criteria || []).length} Criteria in this category
                </p>
              </div>

              <button
                onClick={() => setSelectedCatIdForCrit(selectedCatIdForCrit === cat.id ? null : cat.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-100 text-zinc-800 text-xs font-bold rounded-xl border border-zinc-200 shadow-2xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" />
                <span>Add Criterion</span>
              </button>
            </div>

            {/* Add Criterion Sub-Form */}
            {selectedCatIdForCrit === cat.id && (
              <form onSubmit={handleCreateCriterion} className="p-4 bg-emerald-50/40 border-b border-emerald-100 space-y-3">
                <h5 className="text-[11px] font-bold text-emerald-900 uppercase">Add Criterion to {cat.name}</h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={newCritName}
                    onChange={(e) => setNewCritName(e.target.value)}
                    placeholder="Criterion Name (e.g. Weak Foot Shooting)"
                    required
                    className="px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none"
                  />
                  <input
                    type="text"
                    value={newCritNameAr}
                    onChange={(e) => setNewCritNameAr(e.target.value)}
                    placeholder="Arabic Name (e.g. التسديد بالقدم الضعيفة)"
                    className="px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none"
                  />
                  <input
                    type="text"
                    value={newCritDesc}
                    onChange={(e) => setNewCritDesc(e.target.value)}
                    placeholder="Short description or drill instructions..."
                    className="sm:col-span-2 px-3 py-1.5 bg-white border border-zinc-200 rounded-xl text-xs outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCatIdForCrit(null)}
                    className="px-3 py-1 text-xs text-zinc-500 hover:text-zinc-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
                  >
                    Save Criterion
                  </button>
                </div>
              </form>
            )}

            {/* Criteria Grid */}
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              {(cat.criteria || []).map((crit) => (
                <div
                  key={crit.id}
                  className={`p-3 rounded-2xl border transition-colors flex items-center justify-between gap-2 ${
                    crit.active === 1
                      ? 'bg-zinc-50/70 border-zinc-200'
                      : 'bg-zinc-100/40 border-zinc-200/50 opacity-60'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-zinc-900">
                      {crit.name}
                      {crit.name_ar && (
                        <span className="text-[11px] font-normal text-zinc-500 ms-1.5">
                          ({crit.name_ar})
                        </span>
                      )}
                    </p>
                    {crit.description && (
                      <p className="text-[10px] text-zinc-500 mt-0.5 line-clamp-1">
                        {crit.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleToggleCriterion(crit.id, crit.active)}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-md cursor-pointer transition-colors ${
                        crit.active === 1
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-zinc-200 text-zinc-600'
                      }`}
                    >
                      {crit.active === 1 ? 'Active' : 'Disabled'}
                    </button>
                    <button
                      onClick={() => handleDeleteCriterion(crit.id)}
                      className="p-1 text-zinc-400 hover:text-rose-600 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
