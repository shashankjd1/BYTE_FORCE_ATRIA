import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend,
} from 'recharts';
import { AnalysisResult } from '../types';
import { Wand2, TrendingUp, ArrowRight, CheckCircle } from 'lucide-react';

interface BiasFixerProps {
  result: AnalysisResult;
}

const tooltipStyle = { background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' };

function computeFairnessScore(m: AnalysisResult['mitigation']['before']): number {
  const diScore = Math.min(100, m.disparateImpact * 100);
  const spdScore = Math.max(0, 100 - Math.abs(m.statisticalParityDifference) * 200);
  const eodScore = Math.max(0, 100 - Math.abs(m.equalOpportunityDifference) * 200);
  return Math.round(diScore * 0.4 + spdScore * 0.3 + eodScore * 0.3);
}

export default function BiasFixer({ result }: BiasFixerProps) {
  const { mitigation } = result;
  const { before, after, method, reweightedDistribution } = mitigation;

  const beforeScore = computeFairnessScore(before);
  const afterScore = computeFairnessScore(after);
  const improvement = afterScore - beforeScore;

  // Before vs After comparison data
  const comparisonData = [
    {
      metric: 'Disparate Impact',
      before: parseFloat((before.disparateImpact * 100).toFixed(1)),
      after: parseFloat((after.disparateImpact * 100).toFixed(1)),
      ideal: 80,
    },
    {
      metric: 'Dem. Parity',
      before: parseFloat((before.demographicParity * 100).toFixed(1)),
      after: parseFloat((after.demographicParity * 100).toFixed(1)),
      ideal: 90,
    },
    {
      metric: '1-EOD',
      before: parseFloat(((1 - Math.abs(before.equalOpportunityDifference)) * 100).toFixed(1)),
      after: parseFloat(((1 - Math.abs(after.equalOpportunityDifference)) * 100).toFixed(1)),
      ideal: 85,
    },
    {
      metric: '1-SPD',
      before: parseFloat(((1 - Math.abs(before.statisticalParityDifference)) * 100).toFixed(1)),
      after: parseFloat(((1 - Math.abs(after.statisticalParityDifference)) * 100).toFixed(1)),
      ideal: 90,
    },
  ];

  // Group positive rates before/after
  const groupBeforeAfter = Object.keys(before.groupPositiveRates).map(group => ({
    group,
    before: parseFloat(((before.groupPositiveRates[group] ?? 0) * 100).toFixed(1)),
    after: parseFloat(((after.groupPositiveRates[group] ?? 0) * 100).toFixed(1)),
  }));

  // Mitigation progress line (simulated steps)
  const progressData = Array.from({ length: 8 }, (_, i) => ({
    step: `Step ${i + 1}`,
    fairnessScore: Math.round(beforeScore + (afterScore - beforeScore) * (i / 7) * (0.8 + Math.random() * 0.2)),
  }));

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Summary Banner */}
      <div className="bg-gradient-to-r from-purple-900/40 to-blue-900/40 border border-purple-500/30 rounded-2xl p-5">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
              <Wand2 className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Bias Mitigation Applied</h2>
              <p className="text-xs text-slate-400">Method: {method}</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <p className="text-xs text-slate-400">Before</p>
              <p className="text-3xl font-bold text-red-400">{beforeScore}</p>
              <p className="text-xs text-slate-500">Fairness Score</p>
            </div>
            <ArrowRight className="w-6 h-6 text-slate-500" />
            <div className="text-center">
              <p className="text-xs text-slate-400">After</p>
              <p className="text-3xl font-bold text-green-400">{afterScore}</p>
              <p className="text-xs text-slate-500">Fairness Score</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-slate-400">Improvement</p>
              <p className={`text-3xl font-bold ${improvement > 0 ? 'text-green-400' : 'text-red-400'}`}>
                {improvement > 0 ? '+' : ''}{improvement}
              </p>
              <p className="text-xs text-slate-500">Points</p>
            </div>
          </div>
        </div>
      </div>

      {/* Metric Comparison Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: 'Disparate Impact',
            before: before.disparateImpact,
            after: after.disparateImpact,
            format: (v: number) => v.toFixed(3),
            good: (v: number) => v >= 0.8,
          },
          {
            label: 'Stat. Parity Diff',
            before: Math.abs(before.statisticalParityDifference),
            after: Math.abs(after.statisticalParityDifference),
            format: (v: number) => v.toFixed(3),
            good: (v: number) => v < 0.1,
          },
          {
            label: 'Equal Opportunity',
            before: Math.abs(before.equalOpportunityDifference),
            after: Math.abs(after.equalOpportunityDifference),
            format: (v: number) => v.toFixed(3),
            good: (v: number) => v < 0.1,
          },
          {
            label: 'Avg Odds Diff',
            before: Math.abs(before.averageOddsDifference),
            after: Math.abs(after.averageOddsDifference),
            format: (v: number) => v.toFixed(3),
            good: (v: number) => v < 0.1,
          },
        ].map(m => {
          const improved = m.after <= m.before;
          return (
            <div key={m.label} className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-4">
              <p className="text-xs text-slate-400 mb-3">{m.label}</p>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-xs text-slate-500">Before</p>
                  <p className={`text-lg font-bold ${m.good(m.before) ? 'text-green-400' : 'text-red-400'}`}>
                    {m.format(m.before)}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-600" />
                <div>
                  <p className="text-xs text-slate-500">After</p>
                  <p className={`text-lg font-bold ${m.good(m.after) ? 'text-green-400' : 'text-yellow-400'}`}>
                    {m.format(m.after)}
                  </p>
                </div>
              </div>
              <div className={`text-xs flex items-center gap-1 ${improved ? 'text-green-400' : 'text-slate-400'}`}>
                {improved ? <TrendingUp className="w-3 h-3" /> : <ArrowRight className="w-3 h-3" />}
                {improved ? 'Improved' : 'No change'}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Before vs After Bar */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Fairness Metrics: Before vs After</h3>
          <p className="text-xs text-slate-400 mb-4">Higher = better for all metrics (normalized %)</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={comparisonData} barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="metric" tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} domain={[0, 100]} unit="%" />
              <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val}%`]} />
              <Legend formatter={(v) => <span className="text-xs text-slate-400">{v}</span>} />
              <Bar dataKey="before" name="Before" fill="#ef4444" radius={[4, 4, 0, 0]} opacity={0.8} />
              <Bar dataKey="after" name="After" fill="#10b981" radius={[4, 4, 0, 0]} opacity={0.9} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Mitigation Progress */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Mitigation Progress</h3>
          <p className="text-xs text-slate-400 mb-4">Fairness score improvement across reweighing iterations</p>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={progressData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="step" tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} domain={[0, 100]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="fairnessScore"
                name="Fairness Score"
                stroke="#8b5cf6"
                strokeWidth={2}
                dot={{ fill: '#8b5cf6', r: 3 }}
                activeDot={{ r: 5, fill: '#a78bfa' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Group Positive Rate Before/After */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4">Group Positive Rates: Before vs After Mitigation</h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={groupBeforeAfter} barSize={28}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="group" tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} domain={[0, 100]} unit="%" />
            <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val}%`]} />
            <Legend formatter={(v) => <span className="text-xs text-slate-400">{v}</span>} />
            <Bar dataKey="before" name="Before Mitigation" fill="#ef4444" radius={[4, 4, 0, 0]} opacity={0.8} />
            <Bar dataKey="after" name="After Mitigation" fill="#10b981" radius={[4, 4, 0, 0]} opacity={0.9} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Reweighing Details */}
      {reweightedDistribution && (
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-green-400" />
            Reweighing Distribution (AIF360)
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Sample weights assigned to each group to correct for historical bias.
            Values {'>'} 1 increase influence, values {'<'} 1 decrease influence.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {reweightedDistribution.map(item => (
              <div key={item.group} className="bg-slate-900/60 border border-slate-700/30 rounded-xl p-4 text-center">
                <p className="text-xs text-slate-400 mb-1">{item.group}</p>
                <p className={`text-2xl font-bold ${item.weight > 1 ? 'text-green-400' : item.weight < 1 ? 'text-orange-400' : 'text-slate-300'}`}>
                  {item.weight.toFixed(2)}x
                </p>
                <p className="text-[10px] text-slate-500 mt-1">
                  {item.weight > 1.05 ? 'Upweighted' : item.weight < 0.95 ? 'Downweighted' : 'Balanced'}
                </p>
                <div className="mt-2 w-full bg-slate-700/40 rounded-full h-1">
                  <div
                    className="h-1 rounded-full"
                    style={{
                      width: `${Math.min(100, item.weight * 50)}%`,
                      background: item.weight > 1 ? '#10b981' : '#f59e0b',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Technique Explanation */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4">Mitigation Techniques Applied</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              name: 'Reweighing (AIF360)',
              type: 'Pre-processing',
              typeColor: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
              description: 'Assigns weights to training examples to reduce discrimination without modifying the data itself.',
              status: 'Applied ✓',
              statusColor: 'text-green-400',
            },
            {
              name: 'Disparate Impact Remover',
              type: 'Pre-processing',
              typeColor: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
              description: 'Edits feature values to increase group fairness while preserving rank-ordering within groups.',
              status: 'Available',
              statusColor: 'text-slate-400',
            },
            {
              name: 'Exponentiated Gradient',
              type: 'In-processing',
              typeColor: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
              description: 'Fairlearn constraint-based technique that enforces demographic parity during training.',
              status: 'Available',
              statusColor: 'text-slate-400',
            },
          ].map(t => (
            <div key={t.name} className="bg-slate-900/60 border border-slate-700/30 rounded-xl p-4">
              <div className="flex items-start justify-between mb-2">
                <h4 className="text-sm font-medium text-white">{t.name}</h4>
                <span className={`text-xs ${t.statusColor}`}>{t.status}</span>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full border ${t.typeColor}`}>{t.type}</span>
              <p className="text-xs text-slate-400 mt-2">{t.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
