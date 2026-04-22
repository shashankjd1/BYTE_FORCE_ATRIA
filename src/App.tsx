import { useState, useCallback } from 'react';
import { DataRow, AnalysisResult, TabId, AppState } from './types';
import { runMLEngine } from './utils/mlEngine';
import { callGroqLLM } from './utils/groqService';
import Header from './components/Header';
import TabNav from './components/TabNav';
import UploadTab from './components/UploadTab';
import BiasAuditTab from './components/BiasAuditTab';
import FeatureSensitivityTab from './components/FeatureSensitivityTab';
import BiasFixer from './components/BiasFixer';
import AIAssistant from './components/AIAssistant';

const initialState: AppState = {
  activeTab: 'upload',
  apiKey: '',
  isProcessing: false,
  data: [],
  columns: [],
  targetColumn: '',
  sensitiveAttribute: '',
  result: null,
  error: null,
  processingStep: '',
};

export default function App() {
  const [state, setState] = useState<AppState>(initialState);

  const updateState = useCallback((updates: Partial<AppState>) => {
    setState(prev => ({ ...prev, ...updates }));
  }, []);

  const handleDataLoad = useCallback((data: DataRow[], columns: string[]) => {
    updateState({ data, columns, result: null, error: null });
  }, [updateState]);

  const handleRunAnalysis = useCallback(async () => {
    if (!state.data.length || !state.targetColumn || !state.sensitiveAttribute) return;

    updateState({ isProcessing: true, error: null, processingStep: 'Initializing ML pipeline...' });

    try {
      const setStep = (step: string) => updateState({ processingStep: step });

      // Step 1: Run ML Engine
      const mlResult = await runMLEngine(
        state.data,
        state.columns,
        state.targetColumn,
        state.sensitiveAttribute,
        setStep
      );

      setStep('Calling Groq LLaMA 3.3 for AI analysis...');

      // Step 2: LLM Analysis
      let llmAnalysis;
      try {
        llmAnalysis = await callGroqLLM(
          state.apiKey,
          mlResult.prediction,
          mlResult.biasReport,
          mlResult.datasetSummary
        );
      } catch {
        // Fallback if LLM fails
        const severity = mlResult.biasReport.severity;
        llmAnalysis = {
          explanation: 'LLM analysis unavailable. Using computed metrics from the ML engine.',
          rootCause: 'Please check your Groq API key for full AI-powered root cause analysis.',
          recommendations: [
            'Review disparate impact ratio across all demographic groups',
            'Apply reweighing technique to correct sample imbalance',
            'Collect more representative training data',
            'Conduct regular fairness audits after each model update',
            'Consider post-processing calibration techniques',
          ],
          fairnessScore: mlResult.biasReport.fairnessScore,
          biasDetected: mlResult.biasReport.biasDetected,
          humanReviewRequired: severity === 'high' || severity === 'critical',
          decision: severity === 'none' ? 'APPROVED – Model meets fairness standards'
            : severity === 'low' ? 'APPROVED – Minor issues, monitor closely'
            : severity === 'medium' ? 'FLAGGED – Requires fairness review'
            : 'REJECTED – Significant bias violations detected',
          confidence: mlResult.prediction.modelAccuracy > 80 ? 'HIGH' : 'MEDIUM',
        };
      }

      setStep('Formatting results...');

      const result: AnalysisResult = {
        datasetSummary: mlResult.datasetSummary,
        prediction: mlResult.prediction,
        biasReport: mlResult.biasReport,
        llmAnalysis,
        mitigation: mlResult.mitigation,
      };

      updateState({
        result,
        isProcessing: false,
        processingStep: '',
        activeTab: 'bias-audit',
      });
    } catch (error) {
      updateState({
        isProcessing: false,
        processingStep: '',
        error: error instanceof Error ? error.message : 'An unexpected error occurred',
      });
    }
  }, [state.data, state.columns, state.targetColumn, state.sensitiveAttribute, state.apiKey, updateState]);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Header />
      <TabNav
        activeTab={state.activeTab}
        onTabChange={(tab: TabId) => updateState({ activeTab: tab })}
        hasResults={state.result !== null}
      />

      <main className="pb-16">
        {state.activeTab === 'upload' && (
          <UploadTab
            apiKey={state.apiKey}
            onApiKeyChange={(key) => updateState({ apiKey: key })}
            data={state.data}
            columns={state.columns}
            targetColumn={state.targetColumn}
            sensitiveAttribute={state.sensitiveAttribute}
            onDataLoad={handleDataLoad}
            onTargetChange={(col) => updateState({ targetColumn: col })}
            onSensitiveChange={(col) => updateState({ sensitiveAttribute: col })}
            onRunAnalysis={handleRunAnalysis}
            isProcessing={state.isProcessing}
            processingStep={state.processingStep}
            error={state.error}
          />
        )}

        {state.activeTab === 'bias-audit' && state.result && (
          <BiasAuditTab result={state.result} />
        )}

        {state.activeTab === 'feature-sensitivity' && state.result && (
          <FeatureSensitivityTab result={state.result} />
        )}

        {state.activeTab === 'bias-fixer' && state.result && (
          <BiasFixer result={state.result} />
        )}

        {state.activeTab === 'ai-assistant' && state.result && (
          <AIAssistant result={state.result} apiKey={state.apiKey} />
        )}
      </main>

      {/* Processing Overlay */}
      {state.isProcessing && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-slate-800/90 border border-slate-700/50 rounded-2xl p-8 max-w-sm w-full mx-4 text-center space-y-5">
            {/* Animated Logo */}
            <div className="relative w-20 h-20 mx-auto">
              <div className="absolute inset-0 rounded-full border-4 border-purple-500/20 animate-ping" />
              <div className="absolute inset-0 rounded-full border-4 border-t-purple-500 border-r-blue-500 border-b-purple-500 border-l-blue-500 animate-spin" />
              <div className="absolute inset-3 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
                <span className="text-xl">🧠</span>
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-white">Running Fairness Analysis</h3>
              <p className="text-sm text-slate-400 mt-1">{state.processingStep}</p>
            </div>

            {/* Progress Steps */}
            <div className="space-y-2 text-left">
              {[
                'Data preprocessing',
                'ML model training',
                'Fairness audit (AIF360)',
                'Bias mitigation (Reweighing)',
                'LLM analysis (Groq LLaMA)',
              ].map((step, i) => (
                <div key={step} className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${
                    state.processingStep.toLowerCase().includes(step.split(' ')[0].toLowerCase())
                      ? 'bg-purple-400 animate-pulse'
                      : i < 2 ? 'bg-green-400' : 'bg-slate-600'
                  }`} />
                  <span className="text-xs text-slate-400">{step}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
