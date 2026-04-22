import React, { useState, useRef, useCallback } from 'react';
import Papa from 'papaparse';
import { Upload, Key, Database, ChevronDown, AlertTriangle, CheckCircle, Play, FileText, X } from 'lucide-react';
import { DataRow } from '../types';
import { SAMPLE_DATASETS } from '../utils/sampleDatasets';

interface UploadTabProps {
  apiKey: string;
  onApiKeyChange: (key: string) => void;
  data: DataRow[];
  columns: string[];
  targetColumn: string;
  sensitiveAttribute: string;
  onDataLoad: (data: DataRow[], columns: string[]) => void;
  onTargetChange: (col: string) => void;
  onSensitiveChange: (col: string) => void;
  onRunAnalysis: () => void;
  isProcessing: boolean;
  processingStep: string;
  error: string | null;
}

export default function UploadTab({
  apiKey, onApiKeyChange, data, columns, targetColumn, sensitiveAttribute,
  onDataLoad, onTargetChange, onSensitiveChange, onRunAnalysis,
  isProcessing, processingStep, error,
}: UploadTabProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [fileName, setFileName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith('.csv')) return;
    setFileName(file.name);
    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (result) => {
        const cols = result.meta.fields ?? [];
        onDataLoad(result.data as DataRow[], cols);
      },
    });
  }, [onDataLoad]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const loadSampleDataset = (id: string) => {
    const ds = SAMPLE_DATASETS.find(d => d.id === id);
    if (!ds) return;
    setFileName(`${ds.name} (Sample)`);
    onDataLoad(ds.data, Object.keys(ds.data[0]));
    onTargetChange(ds.targetColumn);
    onSensitiveChange(ds.sensitiveAttribute);
  };

  const canRun = data.length > 0 && targetColumn && sensitiveAttribute && targetColumn !== sensitiveAttribute;

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      {/* API Key Section */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
            <Key className="w-4 h-4 text-purple-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Groq API Key</h3>
            <p className="text-xs text-slate-400">Required for LLaMA 3.3 70B AI analysis</p>
          </div>
          <a
            href="https://console.groq.com"
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-xs text-purple-400 hover:text-purple-300 underline"
          >
            Get free API key →
          </a>
        </div>
        <div className="relative">
          <input
            type={showApiKey ? 'text' : 'password'}
            value={apiKey}
            onChange={e => onApiKeyChange(e.target.value)}
            placeholder="gsk_..."
            className="w-full bg-slate-900/80 border border-slate-600/50 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30 pr-24"
          />
          <button
            onClick={() => setShowApiKey(!showApiKey)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-200 bg-slate-700/50 px-2 py-1 rounded"
          >
            {showApiKey ? 'Hide' : 'Show'}
          </button>
        </div>
        {apiKey && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-green-400">
            <CheckCircle className="w-3 h-3" />
            <span>API key configured – LLM analysis enabled</span>
          </div>
        )}
        {!apiKey && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-400">
            <AlertTriangle className="w-3 h-3" />
            <span>Without API key, fallback analysis will be used (no LLaMA)</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sample Datasets */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Database className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Sample Datasets</h3>
              <p className="text-xs text-slate-400">Pre-loaded bias-prone datasets</p>
            </div>
          </div>
          <div className="space-y-2.5">
            {SAMPLE_DATASETS.map(ds => (
              <button
                key={ds.id}
                onClick={() => loadSampleDataset(ds.id)}
                className="w-full text-left p-3.5 rounded-xl border border-slate-700/50 hover:border-blue-500/40 hover:bg-blue-500/5 transition-all group"
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{ds.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-white group-hover:text-blue-300 transition-colors">{ds.name}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">{ds.description}</p>
                    <div className="flex items-center gap-3 mt-1.5">
                      <span className="text-[10px] text-slate-500">{ds.rows} rows</span>
                      <span className="text-[10px] text-slate-500">{ds.features} features</span>
                      <span className="text-[10px] text-slate-500">Target: {ds.targetColumn}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* CSV Upload */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-green-500/20 flex items-center justify-center">
              <Upload className="w-4 h-4 text-green-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Upload CSV Dataset</h3>
              <p className="text-xs text-slate-400">Upload your own dataset for analysis</p>
            </div>
          </div>

          <div
            onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={`
              relative border-2 border-dashed rounded-xl p-8 cursor-pointer text-center transition-all
              ${isDragging ? 'border-purple-500 bg-purple-500/10' : 'border-slate-600/50 hover:border-slate-500/70 hover:bg-slate-700/30'}
            `}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
            {fileName ? (
              <div className="space-y-2">
                <FileText className="w-8 h-8 text-green-400 mx-auto" />
                <p className="text-sm text-green-400 font-medium">{fileName}</p>
                <p className="text-xs text-slate-500">{data.length} rows loaded</p>
                <button
                  onClick={e => { e.stopPropagation(); setFileName(''); onDataLoad([], []); }}
                  className="text-xs text-slate-400 hover:text-red-400 flex items-center gap-1 mx-auto"
                >
                  <X className="w-3 h-3" /> Clear
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <Upload className={`w-10 h-10 mx-auto transition-colors ${isDragging ? 'text-purple-400' : 'text-slate-500'}`} />
                <div>
                  <p className="text-sm text-slate-300 font-medium">Drop CSV file here</p>
                  <p className="text-xs text-slate-500 mt-1">or click to browse</p>
                </div>
                <p className="text-xs text-slate-600">Supports CSV with header row</p>
              </div>
            )}
          </div>

          {/* Column Config */}
          {columns.length > 0 && (
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Target Column (Outcome)</label>
                <div className="relative">
                  <select
                    value={targetColumn}
                    onChange={e => onTargetChange(e.target.value)}
                    className="w-full appearance-none bg-slate-900/80 border border-slate-600/50 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500/50 pr-8"
                  >
                    <option value="">Select target column...</option>
                    {columns.map(col => <option key={col} value={col}>{col}</option>)}
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Sensitive Attribute (Gender, Race, Age...)</label>
                <div className="relative">
                  <select
                    value={sensitiveAttribute}
                    onChange={e => onSensitiveChange(e.target.value)}
                    className="w-full appearance-none bg-slate-900/80 border border-slate-600/50 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500/50 pr-8"
                  >
                    <option value="">Select sensitive attribute...</option>
                    {columns.filter(c => c !== targetColumn).map(col => <option key={col} value={col}>{col}</option>)}
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Data Preview */}
      {data.length > 0 && (
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-400" />
              Data Preview
              <span className="text-xs font-normal text-slate-400">({data.length} rows × {columns.length} columns)</span>
            </h3>
            <div className="flex gap-2">
              {targetColumn && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 border border-green-500/20">
                  Target: {targetColumn}
                </span>
              )}
              {sensitiveAttribute && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  Sensitive: {sensitiveAttribute}
                </span>
              )}
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-700/30">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-900/60">
                  {columns.map(col => (
                    <th key={col} className={`px-3 py-2 text-left font-medium whitespace-nowrap
                      ${col === targetColumn ? 'text-green-400' : col === sensitiveAttribute ? 'text-amber-400' : 'text-slate-400'}
                    `}>
                      {col}
                      {col === targetColumn && <span className="ml-1 text-[9px] text-green-500">(target)</span>}
                      {col === sensitiveAttribute && <span className="ml-1 text-[9px] text-amber-500">(sensitive)</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.slice(0, 5).map((row, i) => (
                  <tr key={i} className="border-t border-slate-700/30 hover:bg-slate-700/20">
                    {columns.map(col => (
                      <td key={col} className="px-3 py-2 text-slate-300 whitespace-nowrap">
                        {String(row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500 mt-2">Showing first 5 of {data.length} rows</p>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {/* Run Button */}
      <button
        onClick={onRunAnalysis}
        disabled={!canRun || isProcessing}
        className={`
          w-full py-4 rounded-2xl font-semibold text-sm flex items-center justify-center gap-3
          transition-all duration-300 relative overflow-hidden
          ${canRun && !isProcessing
            ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white shadow-lg shadow-purple-500/20 hover:shadow-purple-500/30 hover:scale-[1.01]'
            : 'bg-slate-700/50 text-slate-500 cursor-not-allowed'
          }
        `}
      >
        {isProcessing ? (
          <>
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            <span>{processingStep || 'Processing...'}</span>
          </>
        ) : (
          <>
            <Play className="w-4 h-4" />
            <span>Run Fairness Analysis</span>
            {canRun && (
              <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-shimmer" />
            )}
          </>
        )}
      </button>

      {!canRun && !isProcessing && (
        <p className="text-center text-xs text-slate-500">
          {data.length === 0
            ? 'Load a dataset to begin'
            : !targetColumn
            ? 'Select a target column'
            : !sensitiveAttribute
            ? 'Select a sensitive attribute'
            : 'Target and sensitive attribute must be different columns'}
        </p>
      )}
    </div>
  );
}
