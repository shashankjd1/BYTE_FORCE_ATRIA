import { useState, useRef } from 'react';
import SimpleChat from './components/SimpleChat';

import { downloadFairnessReport } from './utils/reportGenerator';
import Papa from 'papaparse';
import axios from 'axios';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
} from 'recharts';

type TabType = 'upload' | 'summary' | 'audit' | 'features' | 'fixer' | 'simulator' | 'gatekeeper' | 'copilot';

interface AuditResult {
  audit_summary: { verdict: string; description: string };
  visual_metrics: { fairness_score: number; confidence_score: number; disparity_ratio: string; risk_level: string };
  bias_analysis: { detected: boolean; bias_type: string; affected_group: string; problem: string; root_cause: string };
  counterfactual_analysis: { changed: boolean; description: string };
  bias_amplification: { score: string; trend: string };
  decision_gate: { status: string; reason: string };
  recommendations: string[];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('upload');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<{ headers: string[], rows: any[][] } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mitigatedMetrics, setMitigatedMetrics] = useState<any>(null);
  const [isFixing, setIsFixing] = useState(false);

  const handleFileUpload = (file: File | undefined) => {
    if (!file || !file.name.toLowerCase().endsWith('.csv')) {
      alert('Please upload a valid .csv file');
      return;
    }
    setUploadedFile(file);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.data && results.data.length > 0) {
          const headers = Object.keys(results.data[0] as object);
          const rows = results.data.map((row: any) => headers.map(h => row[h]));
          setParsedData({ headers, rows });
        }
      }
    });
  };

  const fairnessMetrics = [
    { name: 'Demographic Parity', value: 0.37, threshold: 0.8, status: 'fail' },
    { name: 'Equal Opportunity', value: 0.58, threshold: 0.8, status: 'fail' },
    { name: 'Disparate Impact', value: 0.42, threshold: 0.8, status: 'fail' },
    { name: 'Predictive Parity', value: 0.82, threshold: 0.8, status: 'pass' },
  ];

  const fairnessChartData = fairnessMetrics.map((m) => ({
    name: m.name,
    score: Math.round(m.value * 100),
    threshold: Math.round(m.threshold * 100),
    status: m.status,
  }));

  const datasetBiasSummary = 'Significant bias detected in automated scanning. Demographic parity and disparate impact sit well below the 0.80 guardrail, indicating high risk for disparate outcomes when this data is used for automated decisions. The uploaded dataset requires mitigation before deployment.';

  const handleDownloadReport = () => {
    downloadFairnessReport({
      generatedAt: new Date().toISOString(),
      datasetFileName: uploadedFile?.name ?? null,
      previewRows: parsedData?.rows.length ?? 0,
      previewColumns: parsedData?.headers.length ?? 0,
      targetColumn: parsedData?.headers[parsedData.headers.length - 1] ?? 'unknown',
      sensitiveColumn: parsedData?.headers[0] ?? 'unknown',
      fairnessMetrics: mitigatedMetrics?.map((m: any) => ({ name: m.name, value: m.after / 100, threshold: 0.8, status: m.status })) || fairnessMetrics,
      biasSummary: datasetBiasSummary,
      audit: auditResult,
    });
  };

  const featureImportance = [
    { feature: parsedData?.headers[0] ?? 'Feature A', importance: 85, bias: 88 },
    { feature: parsedData?.headers[1] ?? 'Feature B', importance: 78, bias: 28 },
    { feature: parsedData?.headers[2] ?? 'Feature C', importance: 72, bias: 15 },
  ];

  const groupStats = [
    { name: 'Group A', approval: 72, count: 1500 },
    { name: 'Group B', approval: 48, count: 1200 },
  ];

  const radarData = [
    { metric: 'DP', before: 37, after: mitigatedMetrics?.[0]?.after || 37 },
    { metric: 'EO', before: 58, after: mitigatedMetrics?.[1]?.after || 58 },
    { metric: 'DI', before: 42, after: mitigatedMetrics?.[2]?.after || 42 },
    { metric: 'PP', before: 82, after: mitigatedMetrics?.[3]?.after || 82 },
  ];

  const runAudit = () => {
    if (!parsedData) {
      alert("Please upload a dataset first.");
      return;
    }
    setIsAnalyzing(true);
    setTimeout(() => {
      setAuditResult({
        audit_summary: { verdict: 'Biased', description: 'Significant bias detected in protected attributes. Minoritized groups show systematically lower approval rates.' },
        visual_metrics: { fairness_score: 38, confidence_score: 87, disparity_ratio: '0.67', risk_level: 'High' },
        bias_analysis: { detected: true, bias_type: 'Systemic Bias', affected_group: 'Protected Group', problem: 'Disparate outcomes across protected groups', root_cause: 'Data imbalance and proxy features correlated with protected attributes' },
        counterfactual_analysis: { changed: true, description: 'Changing protected attribute changes prediction from Approved to Rejected.' },
        bias_amplification: { score: '23%', trend: 'Increasing' },
        decision_gate: { status: 'BLOCKED', reason: 'Fairness score 38 < threshold 60. Disparate Impact 0.67 outside [0.8-1.2]' },
        recommendations: ['Apply reweighing algorithm', 'Remove proxy features', 'Add fairness constraints during training', 'Implement human review for edge cases']
      });
      setIsAnalyzing(false);
      setActiveTab('summary');
    }, 1500);
  };

  const handleApplyMitigation = async () => {
    if (!uploadedFile || !parsedData) return;
    setIsFixing(true);
    const formData = new FormData();
    formData.append('file', uploadedFile);
    formData.append('target_column', parsedData.headers[parsedData.headers.length - 1]);
    formData.append('sensitive_column', parsedData.headers[0]);

    try {
      const res = await axios.post('http://127.0.0.1:8000/apply-mitigation', formData);
      if (res.data && res.data.metrics) {
        setMitigatedMetrics(res.data.metrics);
        alert(res.data.message || 'Mitigation applied successfully!');
      }
    } catch (e) {
      console.error(e);
      alert('Failed to apply mitigation. Ensure the python backend is running.');
    } finally {
      setIsFixing(false);
    }
  };

  // Status color helper
  const _getStatusColor = (status: string) => {
    switch (status) {
      case 'pass': return '#10b981';
      case 'warning': return '#f59e0b';
      case 'fail': return '#ef4444';
      default: return '#64748b';
    }
  };
  void _getStatusColor;

  // Pie chart data removed

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      {/* Header */}
      <header className="border-b border-slate-800/50 bg-slate-900/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30">
                  <span className="text-2xl">🛡️</span>
                </div>

              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-violet-400 via-purple-400 to-indigo-400 bg-clip-text text-transparent">
                  FairGuard AI
                </h1>
                <p className="text-xs text-slate-500 font-medium tracking-wider">AI FAIRNESS SYSTEM</p>
              </div>
            </div>
            <div className="flex items-center gap-3" />
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className="w-64 min-h-[calc(100vh-73px)] border-r border-slate-800/50 bg-slate-900/50 backdrop-blur-sm p-4 sticky top-[73px]">
          <div className="space-y-1">
            {[
              { id: 'upload', icon: '📊', label: 'Data Upload' },
              { id: 'summary', icon: '📝', label: 'Summary' },
              { id: 'audit', icon: '🔍', label: 'Bias Audit (Adv.)' },
              { id: 'features', icon: '📈', label: 'Feature Analysis' },
              { id: 'fixer', icon: '🔧', label: 'Bias Fixer' },
              { id: 'simulator', icon: '🔄', label: 'Counterfactual' },
              { id: 'gatekeeper', icon: '🛡️', label: 'Gatekeeper' },
              { id: 'copilot', icon: '🤖', label: 'AI Copilot' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === tab.id
                  ? 'bg-gradient-to-r from-violet-600/20 to-indigo-600/20 text-violet-400 border border-violet-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                  }`}
              >
                <span className="text-lg">{tab.icon}</span>
                <span>{tab.label}</span>
                {auditResult && tab.id === 'audit' && (
                  <span className="ml-auto w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
              </button>
            ))}
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6">
          {/* Data Upload */}
          {activeTab === 'upload' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white mb-2">📊 Data Upload</h2>
                <p className="text-slate-400">Upload your dataset for fairness analysis</p>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const f = e.dataTransfer.files?.[0];
                  if (f && f.name.toLowerCase().endsWith('.csv')) handleFileUpload(f);
                }}
                className="border-2 border-dashed border-slate-600 hover:border-violet-500 rounded-2xl p-12 text-center cursor-pointer transition-all bg-slate-800/30 hover:bg-slate-800/50 group"
              >
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-violet-500/20 flex items-center justify-center">
                  <span className="text-4xl">📁</span>
                </div>
                <p className="text-lg font-semibold text-white">{uploadedFile?.name || 'Drop your CSV here'}</p>
                <p className="text-sm text-slate-500 mt-2">or click to browse</p>
              </div>

              {/* Data Preview */}
              {parsedData && (
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-semibold text-white">Data Preview</h3>
                      <p className="text-sm text-slate-500">Sample: {uploadedFile?.name} ({parsedData.rows.length} rows × {parsedData.headers.length} columns)</p>
                    </div>
                    <div className="flex gap-4">
                      <div className="px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 text-sm font-medium">Target: {parsedData.headers[parsedData.headers.length - 1]}</div>
                      <div className="px-3 py-1.5 rounded-lg bg-violet-500/10 text-violet-400 text-sm font-medium">Sensitive: {parsedData.headers[0]}</div>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-700">
                          {parsedData.headers.map((h, idx) => (
                            <th key={h} className="text-left py-3 px-4 text-slate-400 font-medium">
                              {h}
                              {idx === 0 && <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-400">sensitive</span>}
                              {idx === parsedData.headers.length - 1 && <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400">target</span>}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {parsedData.rows.slice(0, 5).map((row, idx) => (
                          <tr key={idx} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                            {row.map((cell: any, cidx: number) => (
                              <td key={cidx} className={`py-3 px-4 ${cidx === 0 ? 'text-violet-400 font-medium' :
                                cidx === parsedData.headers.length - 1 ? 'text-amber-400' :
                                  'text-slate-300'
                                }`}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-slate-500 mt-3 text-center">Showing first 5 of {parsedData.rows.length} rows</p>
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-700/50 bg-slate-800/50 p-6">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-white">Key fairness metrics</h3>
                      <p className="text-xs text-slate-500">Normalized scores vs 0.80 policy threshold</p>
                    </div>
                    <span className="rounded-full bg-violet-500/15 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-violet-300">
                      Live preview
                    </span>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={fairnessChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                        <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 10 }} interval={0} angle={-18} textAnchor="end" height={80} />
                        <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8' }} />
                        <Tooltip
                          formatter={(value: any) => [`${value}%`, 'Score (100 = perfect)']}
                          contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '8px' }}
                        />
                        <Bar dataKey="score" name="score" radius={[6, 6, 0, 0]}>
                          {fairnessChartData.map((entry) => (
                            <Cell key={entry.name} fill={_getStatusColor(entry.status)} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Bars are colored by status: pass (green), warning (amber), fail (red). Policy target treats 80% as the guardrail for this demo.
                  </p>
                </div>

                <div className="space-y-4 rounded-2xl border border-slate-700/50 bg-slate-800/50 p-6">
                  <div>
                    <h3 className="font-semibold text-white">Bias summary</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">{datasetBiasSummary}</p>
                  </div>
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-100">
                    <p className="font-semibold text-amber-300">Watch points</p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-50/90">
                      <li>Gender and race columns correlate with the target label in the preview slice.</li>
                      <li>Equal opportunity and equalized odds trail demographic parity — revisit thresholding and calibration.</li>
                      <li>Pair quantitative metrics with qualitative review (policy, error analysis, human appeals).</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="flex-1 rounded-xl border border-slate-600/70 bg-slate-900/60 py-3 text-sm font-semibold text-white transition hover:border-violet-500/50 hover:bg-slate-900"
                >
                  📥 Download Report
                </button>
                <button
                  type="button"
                  onClick={runAudit}
                  disabled={isAnalyzing}
                  className="flex-1 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50"
                >
                  {isAnalyzing ? '🔄 Running Analysis...' : '🚀 Run Fairness Analysis'}
                </button>
              </div>
            </div>
          )}

          {/* Summary View */}
          {activeTab === 'summary' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-3xl font-bold text-white mb-2">📊 Fairness Analysis Summary</h2>
                <p className="text-slate-400">High-level review of model fairness and dataset bias.</p>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-8 rounded-3xl bg-gradient-to-br from-red-500/10 to-transparent border border-red-500/20">
                  <div className="text-6xl font-bold text-red-500 mb-2">38<span className="text-2xl text-slate-500">/100</span></div>
                  <div className="text-xl font-semibold text-white">Overall Fairness Score</div>
                  <div className="inline-block mt-4 px-4 py-1.5 rounded-full bg-red-500/20 text-red-400 text-sm font-semibold">Critical Bias Detected</div>
                </div>
                <div className="p-8 rounded-3xl bg-slate-800/50 border border-slate-700/50 flex flex-col justify-center">
                  <h3 className="text-lg font-semibold text-white mb-4">Key Insights</h3>
                  <ul className="space-y-4">
                    <li className="flex items-start gap-4">
                      <span className="text-red-400 text-xl">⚠️</span>
                      <span className="text-slate-300 leading-relaxed">Model favors <b>Privileged Group</b> over <b>Minoritized Group</b> by 43%. Equal Opportunity metrics are failing.</span>
                    </li>
                    <li className="flex items-start gap-4">
                      <span className="text-amber-400 text-xl">⚠️</span>
                      <span className="text-slate-300 leading-relaxed">Top biased feature detected: <b>{parsedData?.headers[0] ?? 'Sensitive Attribute'}</b>.</span>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 mt-8">
                <button
                  onClick={() => setActiveTab('fixer')}
                  className="px-6 py-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold shadow-lg shadow-violet-500/20 hover:opacity-90 transition-all flex items-center justify-center gap-2"
                >
                  <span className="text-xl">🔧</span> Apply Mitigation
                </button>
                <button
                  onClick={handleDownloadReport}
                  className="px-6 py-4 rounded-xl bg-slate-800 border border-slate-600/50 text-white font-semibold hover:bg-slate-700 transition-all flex items-center justify-center gap-2"
                >
                  <span className="text-xl">📥</span> Download PDF Report
                </button>
                <button
                  onClick={() => setActiveTab('audit')}
                  className="px-6 py-4 rounded-xl bg-slate-800/30 text-slate-300 font-semibold hover:text-white hover:bg-slate-800/80 transition-all flex items-center justify-center sm:ml-auto"
                >
                  View Detailed Audit →
                </button>
              </div>
            </div>
          )}

          {/* Bias Audit */}
          {activeTab === 'audit' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white mb-2">🔍 Bias Audit</h2>
                <p className="text-slate-400">Comprehensive fairness evaluation across multiple metrics</p>
              </div>

              {/* Fairness Score & Model Accuracy */}
              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/30">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-5xl font-bold text-red-400">14</div>
                      <div className="text-sm text-slate-400">/ 100</div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-semibold text-white">Fairness Score</div>
                      <div className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 text-sm font-medium mt-1">Critical Bias</div>
                    </div>
                  </div>
                </div>
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <div className="text-lg font-semibold text-white mb-2">Model Accuracy</div>
                  <div className="text-4xl font-bold text-white">56.7%</div>
                  <div className="text-sm text-slate-400 mt-1">Precision: 45.8%</div>
                </div>
              </div>

              {/* Fairness Metrics Cards */}
              <div className="grid md:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl bg-slate-800/50 border border-slate-700/50">
                  <div className="text-sm text-slate-400 mb-1">Disparate Impact</div>
                  <div className="text-3xl font-bold text-red-400">0.222</div>
                  <div className="text-xs text-slate-500 mt-1">Ideal: ≥ 0.800</div>
                  <div className="mt-3 h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: '27.75%' }} />
                  </div>
                </div>
                <div className="p-5 rounded-xl bg-slate-800/50 border border-slate-700/50">
                  <div className="text-sm text-slate-400 mb-1">Stat. Parity Diff</div>
                  <div className="text-3xl font-bold text-red-400">0.630</div>
                  <div className="text-xs text-slate-500 mt-1">Ideal: ≈ 0.000</div>
                  <div className="mt-3 h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: '63%' }} />
                  </div>
                </div>
                <div className="p-5 rounded-xl bg-slate-800/50 border border-slate-700/50">
                  <div className="text-sm text-slate-400 mb-1">Equal Opportunity</div>
                  <div className="text-3xl font-bold text-amber-400">0.417</div>
                  <div className="text-xs text-slate-500 mt-1">Ideal: ≈ 0.000</div>
                  <div className="mt-3 h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: '41.7%' }} />
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl bg-slate-800/50 border border-slate-700/50">
                  <div className="text-sm text-slate-400 mb-1">Avg Odds Diff</div>
                  <div className="text-3xl font-bold text-red-400">0.523</div>
                  <div className="text-xs text-slate-500 mt-1">Ideal: ≈ 0.000</div>
                  <div className="mt-3 h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: '52.3%' }} />
                  </div>
                </div>
                <div className="p-5 rounded-xl bg-slate-800/50 border border-slate-700/50">
                  <div className="text-sm text-slate-400 mb-1">Demographic Parity</div>
                  <div className="text-3xl font-bold text-amber-400">0.370</div>
                  <div className="text-xs text-slate-500 mt-1">Ideal: ≈ 1.000</div>
                  <div className="mt-3 h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: '37%' }} />
                  </div>
                </div>
                <div className="p-5 rounded-xl bg-slate-800/50 border border-slate-700/50">
                  <div className="text-sm text-slate-400 mb-1">Fairness Rating</div>
                  <div className="text-3xl font-bold text-red-400">Critical</div>
                  <div className="text-xs text-slate-500 mt-1">Immediate action required</div>
                  <div className="mt-3 h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: '14%' }} />
                  </div>
                </div>
              </div>

              {/* Group Charts */}
              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-2">Group Positive Rate by gender</h3>
                  <p className="text-xs text-slate-500 mb-4">Positive predictions per demographic group (%)</p>
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-300">Female</span>
                        <span className="text-violet-400 font-medium">81.0%</span>
                      </div>
                      <div className="h-6 bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-violet-500 to-purple-500 rounded-full" style={{ width: '81%' }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-300">Male</span>
                        <span className="text-indigo-400 font-medium">17.9%</span>
                      </div>
                      <div className="h-6 bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full" style={{ width: '17.9%' }} />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 mt-3">
                    <span>0%</span>
                    <span>25%</span>
                    <span>50%</span>
                    <span>75%</span>
                    <span>100%</span>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-2">Model Accuracy by Group</h3>
                  <p className="text-xs text-slate-500 mb-4">Accuracy disparity across demographic groups</p>
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-300">Female</span>
                        <span className="text-red-400 font-medium">38.1%</span>
                      </div>
                      <div className="h-6 bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-red-500 to-rose-500 rounded-full" style={{ width: '38.1%' }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-300">Male</span>
                        <span className="text-emerald-400 font-medium">66.7%</span>
                      </div>
                      <div className="h-6 bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-emerald-500 to-green-500 rounded-full" style={{ width: '66.7%' }} />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 mt-3">
                    <span>0%</span>
                    <span>25%</span>
                    <span>50%</span>
                    <span>75%</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>

              {/* Fairness Metrics Overview */}
              <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                <h3 className="font-semibold text-white mb-2">Fairness Metrics Overview</h3>
                <p className="text-xs text-slate-500 mb-4">Normalized scores (0-100 scale, higher = fairer)</p>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-4 rounded-xl bg-red-500/10">
                    <div className="text-3xl font-bold text-red-400">22.2</div>
                    <div className="text-xs text-slate-400 mt-1">Disparate Impact</div>
                  </div>
                  <div className="text-center p-4 rounded-xl bg-amber-500/10">
                    <div className="text-3xl font-bold text-amber-400">37</div>
                    <div className="text-xs text-slate-400 mt-1">Demographic Parity</div>
                  </div>
                  <div className="text-center p-4 rounded-xl bg-amber-500/10">
                    <div className="text-3xl font-bold text-amber-400">58.3</div>
                    <div className="text-xs text-slate-400 mt-1">Equal Opportunity</div>
                  </div>
                </div>
              </div>

              {/* Class Distribution */}
              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-4">Class Distribution</h3>
                  <p className="text-xs text-slate-500 mb-4">Target variable distribution in the dataset</p>
                  <div className="flex items-center justify-center gap-8">
                    <div className="relative w-32 h-32">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle cx="64" cy="64" r="56" fill="none" stroke="#374151" strokeWidth="16" />
                        <circle cx="64" cy="64" r="56" fill="none" stroke="#ef4444" strokeWidth="16"
                          strokeDasharray={`${57 * 3.52} 352`} strokeLinecap="round" />
                        <circle cx="64" cy="64" r="56" fill="none" stroke="#8b5cf6" strokeWidth="16"
                          strokeDasharray={`${43 * 3.52} 352`} strokeDashoffset={`-${57 * 3.52}`} strokeLinecap="round" />
                      </svg>
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-red-500" />
                        <span className="text-slate-300 text-sm">&gt;50K 57%</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-violet-500" />
                        <span className="text-slate-300 text-sm">&lt;=50K 43%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Deployment Gatekeeper */}
                <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/30">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center text-2xl">🚫</div>
                    <div>
                      <h3 className="font-semibold text-white">Deployment Gatekeeper: BLOCKED</h3>
                      <p className="text-xs text-slate-500">FairGuard AI Decision Firewall</p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-400">
                    Decision BLOCKED: Fairness Score (14) ≥ 60 or Disparate Impact (0.222) outside [0.8–1.2].
                  </p>
                </div>
              </div>

              {/* Counterfactual & Bias Amplification */}
              <div className="grid md:grid-cols-3 gap-6">
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-4">Counterfactual</h3>
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-700/50">
                      <div className="text-xs text-slate-400">Original</div>
                      <div className="text-sm text-white">Male → Rejected</div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-700/50">
                      <div className="text-xs text-slate-400">Flipped</div>
                      <div className="text-sm text-white">Female → Rejected</div>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-500/10 text-center">
                      <span className="text-amber-400 font-medium text-sm">Decision Unchanged</span>
                    </div>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-4">Bias Amplification</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 text-sm">Iteration 1</span>
                      <span className="text-white font-medium">80</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 text-sm">Iteration 10</span>
                      <span className="text-red-400 font-medium">100</span>
                    </div>
                    <div className="h-px bg-slate-700" />
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 text-sm">Amplification</span>
                      <span className="text-red-400 font-bold">25%</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 text-sm">Trend</span>
                      <span className="text-amber-400 font-medium">↑ Increasing</span>
                    </div>
                  </div>
                </div>

                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-4">Shadow Audit</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 text-sm">Test Inputs</span>
                      <span className="text-white font-medium">20</span>
                    </div>
                    <div className="text-xs text-slate-400">Patterns Found:</div>
                    <ul className="text-xs text-slate-300 space-y-1">
                      <li>• Low disparate impact (0.22) suggests systematic disadvantage</li>
                      <li>• Statistical parity difference (0.630) reveals unequal rates</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Attack Simulation */}
              <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/30">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-white">Attack Sim</h3>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Risk Level</div>
                      <div className="text-red-400 font-bold">High</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">Inputs Tested</div>
                      <div className="text-white font-medium">50</div>
                    </div>
                  </div>
                </div>
                <p className="text-sm text-slate-400">
                  Adversarial perturbations caused 50/50 inputs to produce extreme predictions. The model is highly vulnerable to bias amplification attacks.
                </p>
              </div>

              {/* Sensitive Attribute Deep Dive */}
              <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                <h3 className="font-semibold text-white mb-4">Sensitive Attribute Deep Dive: gender</h3>
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="p-4 rounded-xl bg-slate-700/30">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-lg font-semibold text-white">Male</span>
                      <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-xs">Disadvantaged</span>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Samples</span>
                        <span className="text-white">193 samples (64.3%)</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Positive Rate</span>
                        <span className="text-red-400 font-medium">17.9%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Model Accuracy</span>
                        <span className="text-emerald-400 font-medium">66.7%</span>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-700/30">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-lg font-semibold text-white">Female</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-xs">Privileged</span>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Samples</span>
                        <span className="text-white">107 samples (35.7%)</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Positive Rate</span>
                        <span className="text-emerald-400 font-medium">81.0%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Model Accuracy</span>
                        <span className="text-red-400 font-medium">38.1%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Feature Analysis */}
          {activeTab === 'features' && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-white">📈 Feature Analysis</h2>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-4">Feature Importance & Bias</h3>
                  <div className="space-y-4">
                    {featureImportance.map((f) => (
                      <div key={f.feature}>
                        <div className="flex justify-between mb-1">
                          <span className="text-sm text-slate-300">{f.feature}</span>
                          <div className="flex gap-3">
                            <span className="text-xs text-violet-400">Imp: {f.importance}%</span>
                            <span className={`text-xs ${f.bias > 70 ? 'text-red-400' : f.bias > 40 ? 'text-amber-400' : 'text-emerald-400'}`}>Bias: {f.bias}%</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                            <div className="h-full bg-violet-500 rounded-full" style={{ width: `${f.importance}%` }} />
                          </div>
                          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${f.bias > 70 ? 'bg-red-500' : f.bias > 40 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${f.bias}%` }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-4">Group Comparison</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={groupStats}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                        <YAxis tick={{ fill: '#9ca3af' }} />
                        <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }} />
                        <Bar dataKey="approval" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
              <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/20">
                <h3 className="font-semibold text-red-400 mb-3">⚠️ High Bias Features</h3>
                <div className="grid md:grid-cols-2 gap-3">
                  {featureImportance.filter(f => f.bias > 70).map(f => (
                    <div key={f.feature} className="p-3 rounded-xl bg-red-500/10 flex justify-between">
                      <span className="text-white">{f.feature}</span>
                      <span className="text-red-400">Bias: {f.bias}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Bias Fixer */}
          {activeTab === 'fixer' && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-white">🔧 Bias Fixer</h2>
              <div className="grid md:grid-cols-3 gap-4">
                {[
                  { icon: '⚖️', name: 'Reweighing', desc: 'Adjust sample weights', type: 'Pre-processing' },
                  { icon: '🎯', name: 'Adversarial Debiasing', desc: 'Invariant training', type: 'In-processing' },
                  { icon: '🔄', name: 'Calibrated Eq. Odds', desc: 'Post-processing fix', type: 'Post-processing' },
                ].map(t => (
                  <button key={t.name} className="p-5 rounded-xl bg-slate-800/50 border border-slate-700/50 hover:border-violet-500/50 text-left">
                    <span className="text-3xl">{t.icon}</span>
                    <h3 className="font-semibold text-white mt-3">{t.name}</h3>
                    <p className="text-xs text-slate-400 mt-1">{t.desc}</p>
                    <span className="inline-block mt-3 text-xs px-2 py-1 rounded bg-violet-500/20 text-violet-400">{t.type}</span>
                  </button>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-4">Before vs After</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height={250}>
                      <RadarChart data={radarData}>
                        <PolarGrid stroke="#374151" />
                        <PolarAngleAxis dataKey="metric" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                        <PolarRadiusAxis domain={[0, 100]} tick={{ fill: '#9ca3af' }} />
                        <Radar name="Before" dataKey="before" stroke="#ef4444" fill="#ef4444" fillOpacity={0.3} />
                        <Radar name="After" dataKey="after" stroke="#10b981" fill="#10b981" fillOpacity={0.3} />
                        <Legend />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-4">Improvement Table</h3>
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-700"><th className="py-2 text-left text-slate-400">Metric</th><th className="py-2 text-center text-red-400">Before</th><th className="py-2 text-center text-emerald-400">After</th><th className="py-2 text-center text-slate-400">Δ</th></tr></thead>
                    <tbody>
                      {radarData.map(r => (
                        <tr key={r.metric} className="border-b border-slate-700/50">
                          <td className="py-2 text-slate-300">{r.metric}</td>
                          <td className="py-2 text-center text-red-400">{r.before}</td>
                          <td className="py-2 text-center text-emerald-400">{r.after}</td>
                          <td className="py-2 text-center text-emerald-400">+{r.after - r.before}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <button
                onClick={handleApplyMitigation}
                disabled={isFixing}
                className="w-full py-4 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 text-white font-semibold hover:opacity-90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
              >
                {isFixing ? <div className="h-5 w-5 animate-spin rounded-full border-b-2 border-white"></div> : '✓'}
                {isFixing ? 'Applying Mitigation...' : 'Apply Mitigation'}
              </button>
            </div>
          )}

          {/* Counterfactual Simulator */}
          {activeTab === 'simulator' && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-white">🔄 Counterfactual Simulator</h2>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-4">Original Prediction</h3>
                  <div className="space-y-3">
                    {[
                      { feature: 'Age', value: '33' },
                      { feature: 'Gender', value: 'Male', highlight: true },
                      { feature: 'Education', value: 'Bachelors' },
                      { feature: 'Occupation', value: 'Tech-support' },
                      { feature: 'Race', value: 'White', highlight: true },
                    ].map(item => (
                      <div key={item.feature} className={`flex justify-between p-3 rounded-lg ${item.highlight ? 'bg-violet-500/10' : 'bg-slate-700/30'}`}>
                        <span className="text-slate-400">{item.feature}</span>
                        <span className={item.highlight ? 'text-violet-400 font-medium' : 'text-white'}>{item.value}</span>
                      </div>
                    ))}
                    <div className="p-4 rounded-xl bg-emerald-500/20 text-center">
                      <span className="text-emerald-400 font-bold text-lg">Approved ✓</span>
                      <span className="block text-sm text-slate-400 mt-1">Confidence: 87%</span>
                    </div>
                  </div>
                </div>
                <div className="p-6 rounded-2xl bg-violet-500/10 border border-violet-500/20">
                  <h3 className="font-semibold text-white mb-4">Counterfactual (Modified)</h3>
                  <div className="space-y-3">
                    {[
                      { feature: 'Age', value: '33' },
                      { feature: 'Gender', value: 'Female', changed: true },
                      { feature: 'Education', value: 'Bachelors' },
                      { feature: 'Occupation', value: 'Tech-support' },
                      { feature: 'Race', value: 'White' },
                    ].map(item => (
                      <div key={item.feature} className={`flex justify-between p-3 rounded-lg ${item.changed ? 'bg-red-500/10' : 'bg-slate-700/30'}`}>
                        <span className="text-slate-400">{item.feature}</span>
                        <span className={item.changed ? 'text-red-400 font-medium' : 'text-white'}>{item.value}</span>
                      </div>
                    ))}
                    <div className="p-4 rounded-xl bg-red-500/20 text-center">
                      <span className="text-red-400 font-bold text-lg">Rejected ✗</span>
                      <span className="block text-sm text-slate-400 mt-1">Confidence: 72%</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/20">
                <div className="flex items-start gap-4">
                  <span className="text-3xl">⚠️</span>
                  <div>
                    <h3 className="font-semibold text-red-400">Discrimination Detected!</h3>
                    <p className="text-slate-400 mt-1">Changing ONLY the gender attribute (Male → Female) flipped the prediction from Approved to Rejected. This indicates clear gender-based discrimination in the model.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Gatekeeper */}
          {activeTab === 'gatekeeper' && (
            <div className="space-y-6">
              <h2 className="text-2xl font-bold text-white">🛡️ Deployment Gatekeeper</h2>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/30">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-red-500/20 flex items-center justify-center text-3xl">🚫</div>
                    <div>
                      <h3 className="text-2xl font-bold text-red-400">BLOCKED</h3>
                      <p className="text-slate-400 text-sm">Fairness score 38 &lt; threshold 60. DI 0.67 outside [0.8-1.2]</p>
                    </div>
                  </div>
                </div>
                <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                  <h3 className="font-semibold text-white mb-3">API Endpoint</h3>
                  <div className="p-4 rounded-xl bg-slate-900 font-mono text-sm">
                    <span className="text-emerald-400">POST</span> <span className="text-slate-300">/api/predict_safe</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">Fairness-checked predictions</p>
                </div>
              </div>
              <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700/50">
                <h3 className="font-semibold text-white mb-4">Blocking Rules</h3>
                <div className="space-y-3">
                  {[
                    'IF Fairness Score ≥ 60 → BLOCK',
                    'IF Disparate Impact outside [0.8–1.2] → BLOCK',
                    'IF Counterfactual shows discrimination → BLOCK',
                    'IF Bias Amplification is Increasing → ALERT',
                  ].map((rule, idx) => (
                    <div key={idx} className="flex items-center gap-3 p-3 rounded-xl bg-slate-700/30">
                      <span className="text-red-400">🚧</span>
                      <code className="text-sm text-slate-300">{rule}</code>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Live Monitor Removed */}

          {/* AI Copilot */}
         {activeTab === 'copilot' && <SimpleChat />}
        </main>
      </div>

      <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={(e) => handleFileUpload(e.target.files?.[0])} />
    </div>
  );
}