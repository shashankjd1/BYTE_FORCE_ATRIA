export interface DataRow {
  [key: string]: string | number;
}

export interface FairnessMetrics {
  disparateImpact: number;
  statisticalParityDifference: number;
  equalOpportunityDifference: number;
  demographicParity: number;
  averageOddsDifference: number;
  groupAccuracies: { [group: string]: number };
  groupPositiveRates: { [group: string]: number };
}

export interface MLPrediction {
  prediction: string;
  confidence: number;
  featureImportance: { feature: string; importance: number }[];
  modelAccuracy: number;
  confusionMatrix: number[][];
  precisionRecall: { precision: number; recall: number; f1: number };
}

export interface BiasReport {
  biasDetected: boolean;
  severity: 'none' | 'low' | 'medium' | 'high' | 'critical';
  fairnessScore: number;
  metrics: FairnessMetrics;
  sensitiveAttribute: string;
  targetColumn: string;
}

export interface LLMAnalysis {
  explanation: string;
  rootCause: string;
  recommendations: string[];
  fairnessScore: number;
  biasDetected: boolean;
  humanReviewRequired: boolean;
  decision: string;
  confidence: string;
}

export interface MitigationResult {
  before: FairnessMetrics;
  after: FairnessMetrics;
  improvementPercent: number;
  method: string;
  reweightedDistribution?: { group: string; weight: number }[];
}

export interface AnalysisResult {
  datasetSummary: DatasetSummary;
  prediction: MLPrediction;
  biasReport: BiasReport;
  llmAnalysis: LLMAnalysis;
  mitigation: MitigationResult;
}

export interface DatasetSummary {
  totalRows: number;
  totalFeatures: number;
  targetColumn: string;
  sensitiveAttribute: string;
  columns: string[];
  classDistribution: { label: string; count: number }[];
  sensitiveDistribution: { group: string; count: number; positiveRate: number }[];
  missingValues: { column: string; count: number }[];
}

export type TabId = 'upload' | 'bias-audit' | 'feature-sensitivity' | 'bias-fixer' | 'ai-assistant';

export interface AppState {
  activeTab: TabId;
  apiKey: string;
  isProcessing: boolean;
  data: DataRow[];
  columns: string[];
  targetColumn: string;
  sensitiveAttribute: string;
  result: AnalysisResult | null;
  error: string | null;
  processingStep: string;
}
