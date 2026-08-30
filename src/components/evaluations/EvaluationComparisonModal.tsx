import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../lib/api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatDate } from '../../lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface EvaluationComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  evaluationIdA: string;
  evaluationIdB: string;
}

export const EvaluationComparisonModal: React.FC<EvaluationComparisonModalProps> = ({
  isOpen,
  onClose,
  evaluationIdA,
  evaluationIdB,
}) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (isOpen && evaluationIdA && evaluationIdB) {
      setLoading(true);
      api.get(`/evaluations/compare/${evaluationIdA}/${evaluationIdB}`)
        .then((res) => setData(res))
        .catch((err) => console.error(err))
        .finally(() => setLoading(false));
    }
  }, [isOpen, evaluationIdA, evaluationIdB]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Player Evaluation Progression Comparison"
      subtitle="Side-by-side criteria analysis comparing historical performance points"
      maxWidth="3xl"
    >
      {loading ? (
        <LoadingSpinner message="Calculating comparative metrics..." />
      ) : !data ? (
        <p className="text-xs text-zinc-500 text-center py-6">Could not load comparison records.</p>
      ) : (
        <div className="space-y-6">
          {/* Header Summary */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-zinc-50 rounded-2xl border border-zinc-200">
            <div className="text-center">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Evaluation 1</span>
              <p className="text-sm font-bold text-zinc-800">{formatDate(data.evalA?.evaluation_date)}</p>
              <p className="text-xl font-black text-zinc-900 mt-1">{data.evalA?.overall_score} <span className="text-xs text-zinc-400 font-normal">/ 100</span></p>
            </div>
            <div className="text-center border-s border-zinc-200">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Evaluation 2</span>
              <p className="text-sm font-bold text-zinc-800">{formatDate(data.evalB?.evaluation_date)}</p>
              <p className="text-xl font-black text-emerald-600 mt-1">{data.evalB?.overall_score} <span className="text-xs text-zinc-400 font-normal">/ 100</span></p>
            </div>
          </div>

          {/* Comparison Table */}
          <div className="border border-zinc-200 rounded-2xl overflow-hidden max-h-[60vh] overflow-y-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-zinc-100/70 border-b border-zinc-200 text-zinc-600 font-bold uppercase tracking-wider text-[10px] sticky top-0 bg-zinc-100">
                <tr>
                  <th className="p-3 text-start">Category & Criterion</th>
                  <th className="p-3 text-center">Score 1</th>
                  <th className="p-3 text-center">Score 2</th>
                  <th className="p-3 text-center">Progress (Delta)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {(data.comparison || []).map((item: any) => {
                  const isPositive = item.diff > 0;
                  const isNeutral = item.diff === 0;

                  return (
                    <tr key={item.criterion_id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="p-3">
                        <span className="text-[10px] font-semibold text-zinc-400 uppercase block">
                          {item.category_name} {item.category_name_ar ? `(${item.category_name_ar})` : ''}
                        </span>
                        <span className="font-bold text-zinc-800">
                          {item.criterion_name}
                          {item.criterion_name_ar && item.criterion_name_ar !== item.criterion_name && (
                            <span className="text-[11px] font-normal text-zinc-500 ms-1.5">
                              ({item.criterion_name_ar})
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="p-3 text-center font-semibold text-zinc-600">{item.score_a}</td>
                      <td className="p-3 text-center font-bold text-zinc-900">{item.score_b}</td>
                      <td className="p-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[11px] ${
                            isNeutral
                              ? 'bg-zinc-100 text-zinc-600'
                              : isPositive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {isPositive ? <TrendingUp className="w-3 h-3" /> : isNeutral ? <Minus className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          <span>{item.diff > 0 ? `+${item.diff}` : item.diff}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
};
