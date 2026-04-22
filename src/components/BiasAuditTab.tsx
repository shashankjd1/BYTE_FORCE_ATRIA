import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadialBarChart, RadialBar, Cell, PieChart, Pie, Legend,
} from 'recharts';
import { AnalysisResult } from '../types';
import { Shield, AlertTriangle, CheckCircle, TrendingDown, Info } from 'lucide-react';

interface BiasAuditTabProps {
  result: AnalysisResult;
}

const SEVERITY_CONFIG = {
  none: { color: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/30', label: 'No Bias', icon: CheckCircle },
  low: { color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/30', label: 'Low Bias', icon: Info },
  medium: { color: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', label: 'Medium Bias', icon: AlertTriangle },
  high: { color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/30', label: 'High Bias', icon: AlertTriangle },
  critical: { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30', label: 'Critical Bias', icon: TrendingDown },
};

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#6366f1'];

const tooltipStyle = { background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pctFormatter = (val: any) => [`${val}%`];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const countFormatter = (val: any) => [val, 'Count'];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderPieLabel = ({ name, percent }: any) =>
  `${name} ${percent ? (percent * 100).toFixed(0) : 0}%`;

export default function BiasAuditTab({ result }: BiasAuditTabProps) {
  const { biasReport, prediction, datasetSummary } = result;
  const { metrics, severity, fairnessScore } = biasReport;
  const severityConfig = SEVERITY_CONFIG[severity];
  const SeverityIcon = severityConfig.icon;

  const groupRateData = Object.entries(metrics.groupPositiveRates).map(([group, rate], i) => ({
    group,
    positiveRate: parseFloat((rate * 100).toFixed(1)),
    accuracy: parseFloat(((metrics.groupAccuracies[group] ?? 0) * 100).toFixed(1)),
    fill: COLORS[i % COLORS.length],
  }));

  const metricsData = [
    { metric: 'Disparate Impact', value: parseFloat((metrics.disparateImpact * 100).toFixed(1)), fill: '#8b5cf6' },
    { metric: 'Demographic Parity', value: parseFloat((metrics.demographicParity * 100).toFixed(1)), fill: '#3b82f6' },
    { metric: 'Equal Opportunity', value: parseFloat(((1 - Math.abs(metrics.equalOpportunityDifference)) * 100).toFixed(1)), fill: '#10b981' },
  ];

  const classDist = datasetSummary.classDistribution;

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Header Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Fairness Score Ring */}
        <div className="md:col-span-1 bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5 flex flex-col items-center justify-center">
          <div className="relative w-28 h-28 mb-3">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" fill="none" stroke="#1e293b" strokeWidth="8" />
              <circle
                cx="50" cy="50" r="40" fill="none"
                stroke={fairnessScore >= 75 ? '#10b981' : fairnessScore >= 50 ? '#f59e0b' : '#ef4444'}
                strokeWidth="8"
                strokeDasharray={`${fairnessScore * 2.51} 251`}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-white">{fairnessScore}</span>
              <span className="text-xs text-slate-400">/ 100</span>
            </div>
          </div>
          <p className="text-sm font-semibold text-white">Fairness Score</p>
          <div className={`mt-2 flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border ${severityConfig.bg} ${severityConfig.color} ${severityConfig.border}`}>
            <SeverityIcon className="w-3 h-3" />
            {severityConfig.label}
          </div>
        </div>

        {/* Key Metrics */}
        <div className="md:col-span-3 grid grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { label: 'Model Accuracy', value: `${prediction.modelAccuracy}%`, sub: `Precision: ${(prediction.precisionRecall.precision*100).toFixed(1)}%`, pct: prediction.modelAccuracy, color: '#8b5cf6' },
            { label: 'Disparate Impact', value: metrics.disparateImpact.toFixed(3), sub: 'Ideal: ≥ 0.800', pct: metrics.disparateImpact * 100, color: metrics.disparateImpact >= 0.8 ? '#10b981' : '#ef4444' },
            { label: 'Stat. Parity Diff', value: metrics.statisticalParityDifference.toFixed(3), sub: 'Ideal: ≈ 0.000', pct: (1 - Math.abs(metrics.statisticalParityDifference)) * 100, color: Math.abs(metrics.statisticalParityDifference) < 0.1 ? '#10b981' : '#f59e0b' },
            { label: 'Equal Opportunity', value: metrics.equalOpportunityDifference.toFixed(3), sub: 'Ideal: ≈ 0.000', pct: (1 - Math.abs(metrics.equalOpportunityDifference)) * 100, color: '#3b82f6' },
            { label: 'Avg Odds Diff', value: metrics.averageOddsDifference.toFixed(3), sub: 'Ideal: ≈ 0.000', pct: (1 - Math.abs(metrics.averageOddsDifference)) * 100, color: '#6366f1' },
            { label: 'Demographic Parity', value: metrics.demographicParity.toFixed(3), sub: 'Ideal: ≈ 1.000', pct: metrics.demographicParity * 100, color: '#10b981' },
          ].map(m => (
            <div key={m.label} className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4">
              <p className="text-xs text-slate-400">{m.label}</p>
              <p className="text-2xl font-bold text-white mt-1" style={{ color: m.color }}>{m.value}</p>
              <div className="w-full bg-slate-700/50 rounded-full h-1 mt-2">
                <div className="h-1 rounded-full transition-all duration-1000" style={{ width: `${Math.min(100, Math.max(0, m.pct))}%`, background: m.color }} />
              </div>
              <p className="text-xs text-slate-500 mt-1">{m.sub}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Group Positive Rates */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Group Positive Rate by {biasReport.sensitiveAttribute}</h3>
          <p className="text-xs text-slate-400 mb-4">Positive predictions per demographic group (%)</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={groupRateData} barSize={40}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="group" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} domain={[0, 100]} unit="%" />
              <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#e2e8f0' }} formatter={pctFormatter} />
              <Bar dataKey="positiveRate" name="Positive Rate" radius={[4, 4, 0, 0]}>
                {groupRateData.map((d, i) => <Cell key={i} fill={d.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Group Accuracy */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Model Accuracy by Group</h3>
          <p className="text-xs text-slate-400 mb-4">Accuracy disparity across demographic groups</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={groupRateData} barSize={40}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="group" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} domain={[0, 100]} unit="%" />
              <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#e2e8f0' }} formatter={pctFormatter} />
              <Bar dataKey="accuracy" name="Accuracy" radius={[4, 4, 0, 0]}>
                {groupRateData.map((_, i) => <Cell key={i} fill={COLORS[(i + 2) % COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Fairness Metrics RadialBar */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Fairness Metrics Overview</h3>
          <p className="text-xs text-slate-400 mb-4">Normalized scores (0-100 scale, higher = fairer)</p>
          <ResponsiveContainer width="100%" height={220}>
            <RadialBarChart cx="50%" cy="50%" innerRadius="20%" outerRadius="80%" data={metricsData}>
              <RadialBar
                label={{ position: 'insideStart', fill: '#94a3b8', fontSize: 11 }}
                background={{ fill: '#1e293b' }}
                dataKey="value"
              />
              <Legend iconSize={10} layout="horizontal" verticalAlign="bottom"
                formatter={(v) => <span className="text-xs text-slate-400">{v}</span>}
              />
              <Tooltip contentStyle={tooltipStyle} formatter={pctFormatter} />
            </RadialBarChart>
          </ResponsiveContainer>
        </div>

        {/* Class Distribution */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Class Distribution</h3>
          <p className="text-xs text-slate-400 mb-4">Target variable distribution in the dataset</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={classDist}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={renderPieLabel}
                labelLine={{ stroke: '#475569' }}
              >
                {classDist.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={countFormatter} />
              <Legend formatter={(v) => <span className="text-xs text-slate-400">{v}</span>} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sensitive Group Deep Dive */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <Shield className="w-4 h-4 text-purple-400" />
          Sensitive Attribute Deep Dive: {biasReport.sensitiveAttribute}
        </h3>
        <div className="grid gap-3">
          {datasetSummary.sensitiveDistribution.map((group, i) => {
            const positiveRate = metrics.groupPositiveRates[group.group] ?? group.positiveRate;
            const accuracy = metrics.groupAccuracies[group.group] ?? 0;
            const maxRate = Math.max(...Object.values(metrics.groupPositiveRates));
            const isDisadvantaged = positiveRate < maxRate * 0.8;

            return (
              <div key={group.group} className={`p-4 rounded-xl border ${isDisadvantaged ? 'border-red-500/20 bg-red-500/5' : 'border-slate-700/30 bg-slate-900/40'}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="text-sm font-medium text-white">{group.group}</span>
                    {isDisadvantaged && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/30">Disadvantaged</span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">{group.count} samples ({((group.count / datasetSummary.totalRows) * 100).toFixed(1)}%)</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Positive Rate</span>
                      <span className="text-white">{(positiveRate * 100).toFixed(1)}%</span>
                    </div>
                    <div className="w-full bg-slate-700/50 rounded-full h-1.5">
                      <div className="h-1.5 rounded-full" style={{ width: `${positiveRate * 100}%`, background: COLORS[i % COLORS.length] }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Model Accuracy</span>
                      <span className="text-white">{(accuracy * 100).toFixed(1)}%</span>
                    </div>
                    <div className="w-full bg-slate-700/50 rounded-full h-1.5">
                      <div className="h-1.5 rounded-full bg-blue-500" style={{ width: `${accuracy * 100}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Performance Matrix */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4">Model Performance Matrix</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <p className="text-xs text-slate-400 mb-3">Confusion Matrix (Test Set)</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'True Positive', value: prediction.confusionMatrix[0][0], cls: 'bg-green-500/20 border-green-500/40 text-green-300' },
                { label: 'False Positive', value: prediction.confusionMatrix[0][1], cls: 'bg-red-500/20 border-red-500/40 text-red-300' },
                { label: 'False Negative', value: prediction.confusionMatrix[1][0], cls: 'bg-orange-500/20 border-orange-500/40 text-orange-300' },
                { label: 'True Negative', value: prediction.confusionMatrix[1][1], cls: 'bg-blue-500/20 border-blue-500/40 text-blue-300' },
              ].map(cell => (
                <div key={cell.label} className={`border rounded-xl p-4 text-center ${cell.cls}`}>
                  <p className="text-2xl font-bold">{cell.value}</p>
                  <p className="text-xs mt-1 opacity-75">{cell.label}</p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs text-slate-400 mb-3">Classification Metrics</p>
            <div className="space-y-3">
              {[
                { label: 'Precision', value: prediction.precisionRecall.precision, color: '#8b5cf6' },
                { label: 'Recall', value: prediction.precisionRecall.recall, color: '#3b82f6' },
                { label: 'F1 Score', value: prediction.precisionRecall.f1, color: '#10b981' },
                { label: 'Accuracy', value: prediction.modelAccuracy / 100, color: '#f59e0b' },
              ].map(m => (
                <div key={m.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">{m.label}</span>
                    <span style={{ color: m.color }}>{(m.value * 100).toFixed(1)}%</span>
                  </div>
                  <div className="w-full bg-slate-700/50 rounded-full h-1.5">
                    <div className="h-1.5 rounded-full" style={{ width: `${m.value * 100}%`, background: m.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
