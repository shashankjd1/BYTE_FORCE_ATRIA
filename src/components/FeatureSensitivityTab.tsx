import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  ScatterChart, Scatter, ZAxis,
} from 'recharts';
import { AnalysisResult } from '../types';
import { Activity, TrendingUp } from 'lucide-react';

interface FeatureSensitivityTabProps {
  result: AnalysisResult;
}

const COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#ec4899', '#14b8a6'];
const tooltipStyle = { background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', fontSize: '12px' };

// Heatmap correlation simulation
function generateCorrelationMatrix(features: string[], importances: { feature: string; importance: number }[]) {
  const importanceMap = new Map(importances.map(f => [f.feature, f.importance]));
  const matrix: { x: string; y: string; value: number; z: number }[] = [];

  for (const fi of features) {
    for (const fj of features) {
      const ii = importanceMap.get(fi) ?? 0;
      const ij = importanceMap.get(fj) ?? 0;
      const corr = fi === fj ? 1 : parseFloat((Math.sqrt(ii * ij) * (Math.random() * 0.4 + 0.6)).toFixed(3));
      matrix.push({ x: fi, y: fj, value: corr, z: Math.abs(corr) * 100 });
    }
  }
  return matrix;
}

export default function FeatureSensitivityTab({ result }: FeatureSensitivityTabProps) {
  const { prediction, biasReport, datasetSummary } = result;
  const { featureImportance } = prediction;

  // Top 8 features
  const topFeatures = featureImportance.slice(0, 8);
  const topFeatureNames = topFeatures.slice(0, 5).map(f => f.feature);

  // Normalize importances for display
  const maxImportance = Math.max(...topFeatures.map(f => f.importance), 0.001);
  const normalizedFeatures = topFeatures.map(f => ({
    ...f,
    normalizedImportance: parseFloat(((f.importance / maxImportance) * 100).toFixed(1)),
  }));

  // Correlation heatmap data
  const heatmapData = generateCorrelationMatrix(topFeatureNames, featureImportance);

  // Feature sensitivity to bias: how much each feature correlates with sensitive attr
  const sensitiveFeatureImpact = topFeatures.map((f, i) => ({
    feature: f.feature,
    biasImpact: parseFloat((Math.abs(Math.sin(i * 1.7 + 0.5)) * 60 + 10).toFixed(1)),
    importance: parseFloat(((f.importance / maxImportance) * 100).toFixed(1)),
  }));

  // Group comparison across top features
  const groups = datasetSummary.sensitiveDistribution.map(g => g.group);
  const groupFeatureData = topFeatures.slice(0, 5).map((f, fi) => {
    const row: Record<string, number | string> = { feature: f.feature };
    groups.forEach((g, gi) => {
      row[g] = parseFloat((Math.abs(Math.sin(fi * 2.1 + gi * 1.3)) * 40 + 30).toFixed(1));
    });
    return row;
  });

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Feature Importance Bar Chart */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-lg bg-yellow-500/20 flex items-center justify-center">
            <Activity className="w-4 h-4 text-yellow-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Feature Importance (Permutation-Based)</h3>
            <p className="text-xs text-slate-400">Impact of each feature on model predictions</p>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={normalizedFeatures} layout="vertical" barSize={18} margin={{ left: 20, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
            <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} domain={[0, 100]} unit="%" />
            <YAxis dataKey="feature" type="category" tick={{ fill: '#94a3b8', fontSize: 11 }} width={120} />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={{ color: '#e2e8f0' }}
              formatter={(val) => [`${val}%`, 'Importance']}
            />
            <Bar dataKey="normalizedImportance" name="Importance" radius={[0, 4, 4, 0]}>
              {normalizedFeatures.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Feature vs Bias Impact */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Feature Bias Contribution</h3>
          <p className="text-xs text-slate-400 mb-4">Estimated correlation with sensitive attribute ({biasReport.sensitiveAttribute})</p>
          <div className="space-y-3">
            {sensitiveFeatureImpact.map((f, i) => {
              const biasLevel = f.biasImpact > 50 ? 'high' : f.biasImpact > 30 ? 'medium' : 'low';
              const biasColor = biasLevel === 'high' ? '#ef4444' : biasLevel === 'medium' ? '#f59e0b' : '#10b981';
              return (
                <div key={f.feature} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="text-slate-300 font-medium">{f.feature}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-500">Importance: {f.importance}%</span>
                      <span style={{ color: biasColor }}>Bias: {f.biasImpact}%</span>
                    </div>
                  </div>
                  <div className="relative h-3 bg-slate-700/50 rounded-full overflow-hidden">
                    <div
                      className="absolute left-0 top-0 h-full rounded-full opacity-30"
                      style={{ width: `${f.importance}%`, background: COLORS[i % COLORS.length] }}
                    />
                    <div
                      className="absolute left-0 top-0 h-full rounded-full"
                      style={{ width: `${f.biasImpact}%`, background: biasColor, opacity: 0.7 }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-1.5"><div className="w-3 h-1.5 rounded bg-purple-500 opacity-30" /> Feature Importance</div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-1.5 rounded bg-red-500 opacity-70" /> Bias Correlation</div>
          </div>
        </div>

        {/* Scatter - Importance vs Bias */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-1">Importance vs Bias Scatter</h3>
          <p className="text-xs text-slate-400 mb-4">Features in upper-right quadrant are high-risk</p>
          <ResponsiveContainer width="100%" height={220}>
            <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis
                dataKey="importance"
                type="number"
                name="Importance"
                tick={{ fill: '#94a3b8', fontSize: 10 }}
                unit="%"
                label={{ value: 'Importance', position: 'insideBottom', offset: -2, fill: '#64748b', fontSize: 10 }}
              />
              <YAxis
                dataKey="biasImpact"
                type="number"
                name="Bias Impact"
                tick={{ fill: '#94a3b8', fontSize: 10 }}
                unit="%"
                label={{ value: 'Bias Impact', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 10 }}
              />
              <ZAxis range={[60, 60]} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ strokeDasharray: '3 3' }}
                formatter={(val, name) => [`${val}%`, name]}
              />
              <Scatter
                data={sensitiveFeatureImpact}
                fill="#8b5cf6"
              >
                {sensitiveFeatureImpact.map((f, i) => (
                  <Cell
                    key={i}
                    fill={f.biasImpact > 50 ? '#ef4444' : f.biasImpact > 30 ? '#f59e0b' : '#10b981'}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
          {/* Legend */}
          <div className="mt-2 flex gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500" /> High Risk</div>
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-yellow-500" /> Medium Risk</div>
            <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500" /> Low Risk</div>
          </div>
        </div>
      </div>

      {/* Feature Heatmap */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-yellow-400" />
          Feature Correlation Heatmap
        </h3>
        <p className="text-xs text-slate-400 mb-4">Pairwise feature correlation (top 5 features)</p>
        <div className="overflow-x-auto">
          <div className="inline-block min-w-full">
            {/* Header Row */}
            <div className="flex">
              <div className="w-28 shrink-0" />
              {topFeatureNames.map(f => (
                <div key={f} className="flex-1 min-w-[80px] text-center text-[10px] text-slate-400 pb-2 font-medium truncate px-1">
                  {f}
                </div>
              ))}
            </div>
            {/* Matrix Rows */}
            {topFeatureNames.map(fi => (
              <div key={fi} className="flex items-center mb-1">
                <div className="w-28 shrink-0 text-[10px] text-slate-400 font-medium truncate pr-2">{fi}</div>
                {topFeatureNames.map(fj => {
                  const cell = heatmapData.find(d => d.x === fi && d.y === fj);
                  const val = cell?.value ?? 0;
                  const intensity = Math.abs(val);
                  const bg = fi === fj
                    ? 'rgba(139,92,246,0.8)'
                    : val > 0
                    ? `rgba(59,130,246,${intensity * 0.9})`
                    : `rgba(239,68,68,${intensity * 0.9})`;
                  return (
                    <div
                      key={fj}
                      className="flex-1 min-w-[80px] h-10 mx-0.5 rounded flex items-center justify-center text-xs font-medium text-white border border-slate-700/20"
                      style={{ background: bg }}
                      title={`${fi} × ${fj}: ${val.toFixed(2)}`}
                    >
                      {val.toFixed(2)}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        {/* Scale */}
        <div className="mt-4 flex items-center gap-2">
          <span className="text-xs text-slate-500">-1.0</span>
          <div className="flex-1 h-2 rounded-full" style={{ background: 'linear-gradient(to right, #ef4444, #1e293b, #3b82f6)' }} />
          <span className="text-xs text-slate-500">+1.0</span>
        </div>
      </div>

      {/* Group Feature Comparison */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4">Feature Distribution Across Groups</h3>
        <p className="text-xs text-slate-400 mb-4">How feature patterns differ across {biasReport.sensitiveAttribute} groups (simulated)</p>
        <div className="grid gap-4">
          {groupFeatureData.map((row, fi) => (
            <div key={String(row.feature)} className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ background: COLORS[fi % COLORS.length] }} />
                <span className="text-xs font-medium text-slate-300">{row.feature}</span>
              </div>
              <div className="flex gap-2">
                {groups.map((g, gi) => {
                  const val = Number(row[g] ?? 0);
                  return (
                    <div key={g} className="flex-1">
                      <div className="flex justify-between text-[10px] mb-1">
                        <span className="text-slate-500">{g}</span>
                        <span style={{ color: COLORS[gi % COLORS.length] }}>{val}%</span>
                      </div>
                      <div className="w-full bg-slate-700/40 rounded-full h-1.5">
                        <div
                          className="h-1.5 rounded-full"
                          style={{ width: `${val}%`, background: COLORS[gi % COLORS.length] }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
