import React from 'react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

interface EvaluationRadarChartProps {
  categoryAverages: {
    category_name: string;
    category_name_ar?: string;
    average_score: number;
  }[];
  historyTrend?: {
    date: string;
    score: number;
  }[];
}

export const EvaluationRadarChart: React.FC<EvaluationRadarChartProps> = ({
  categoryAverages,
  historyTrend,
}) => {
  const radarData = categoryAverages.map((cat) => ({
    subject: cat.category_name,
    score: cat.average_score,
    fullMark: 100,
  }));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Radar Chart */}
      <div className="bg-zinc-50/70 p-4 rounded-2xl border border-zinc-200/80 flex flex-col items-center">
        <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600 mb-2">
          Category Competency Radar (0-100)
        </h4>
        <div className="w-full h-64">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
              <PolarGrid stroke="#e4e4e7" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#3f3f46', fontSize: 11, fontWeight: 600 }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#a1a1aa" />
              <Radar
                name="Score"
                dataKey="score"
                stroke="#059669"
                fill="#10b981"
                fillOpacity={0.45}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Progress Line Chart */}
      {historyTrend && historyTrend.length > 0 && (
        <div className="bg-zinc-50/70 p-4 rounded-2xl border border-zinc-200/80 flex flex-col items-center">
          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600 mb-2">
            Historical Progression Trajectory (0-100)
          </h4>
          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historyTrend} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis dataKey="date" tick={{ fill: '#71717a', fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#71717a', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181b', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#059669"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#059669', stroke: '#fff', strokeWidth: 2 }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
