import { DataRow, MLPrediction, FairnessMetrics, BiasReport, MitigationResult, DatasetSummary } from '../types';

// ─── Logistic Regression (pure JS implementation) ─────────────────────────────
function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-Math.max(-500, Math.min(500, x))));
}

function normalizeFeatures(data: number[][]): { normalized: number[][]; means: number[]; stds: number[] } {
  const cols = data[0].length;
  const means = Array(cols).fill(0);
  const stds = Array(cols).fill(1);

  for (let j = 0; j < cols; j++) {
    const col = data.map(r => r[j]);
    means[j] = col.reduce((a, b) => a + b, 0) / col.length;
    const variance = col.reduce((a, b) => a + (b - means[j]) ** 2, 0) / col.length;
    stds[j] = Math.sqrt(variance) || 1;
  }

  const normalized = data.map(row => row.map((v, j) => (v - means[j]) / stds[j]));
  return { normalized, means, stds };
}

function trainLogisticRegression(X: number[][], y: number[], epochs = 200, lr = 0.05): number[] {
  const n = X[0].length;
  let weights = Array(n + 1).fill(0).map(() => (Math.random() - 0.5) * 0.01);

  for (let epoch = 0; epoch < epochs; epoch++) {
    const currentLr = lr * (1 / (1 + 0.01 * epoch));
    for (let i = 0; i < X.length; i++) {
      const xi = [1, ...X[i]];
      const pred = sigmoid(xi.reduce((sum, v, j) => sum + v * weights[j], 0));
      const error = y[i] - pred;
      for (let j = 0; j < weights.length; j++) {
        weights[j] += currentLr * error * xi[j];
      }
    }
  }
  return weights;
}

function predict(X: number[][], weights: number[]): number[] {
  return X.map(xi => {
    const xWithBias = [1, ...xi];
    const score = xWithBias.reduce((sum, v, j) => sum + v * weights[j], 0);
    return sigmoid(score) >= 0.5 ? 1 : 0;
  });
}

function predictProba(xi: number[], weights: number[]): number {
  const xWithBias = [1, ...xi];
  return sigmoid(xWithBias.reduce((sum, v, j) => sum + v * weights[j], 0));
}

// ─── Data Preprocessing ───────────────────────────────────────────────────────
function encodeData(data: DataRow[], columns: string[], targetCol: string): {
  X: number[][];
  y: number[];
  encodings: Map<string, Map<string, number>>;
} {
  const encodings = new Map<string, Map<string, number>>();
  const featureCols = columns.filter(c => c !== targetCol);

  // Build encodings for categorical columns
  for (const col of columns) {
    const values = data.map(r => String(r[col]));
    const unique = [...new Set(values)];
    if (unique.some(v => isNaN(Number(v)))) {
      encodings.set(col, new Map(unique.map((v, i) => [v, i])));
    }
  }

  const X = data.map(row =>
    featureCols.map(col => {
      const val = String(row[col]);
      if (encodings.has(col)) return encodings.get(col)!.get(val) ?? 0;
      return Number(val) || 0;
    })
  );

  const targetEncoding = encodings.get(targetCol);
  const y = data.map(row => {
    const val = String(row[targetCol]);
    if (targetEncoding) {
      const encoded = targetEncoding.get(val) ?? 0;
      return encoded > 0 ? 1 : 0;
    }
    return Number(val) > 0.5 ? 1 : 0;
  });

  return { X, y, encodings };
}

// ─── Feature Importance (permutation-based) ─────────────────────────────────
function computeFeatureImportance(
  X: number[][],
  y: number[],
  weights: number[],
  featureNames: string[]
): { feature: string; importance: number }[] {
  const basePreds = predict(X, weights);
  const baseAcc = basePreds.reduce((sum, p, i) => sum + (p === y[i] ? 1 : 0), 0) / y.length;

  return featureNames.map((feat, j) => {
    const colVals = X.map(r => r[j]);
    // Fisher-Yates shuffle
    for (let i = colVals.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [colVals[i], colVals[k]] = [colVals[k], colVals[i]];
    }
    const permX = X.map((row, i) => row.map((v, jj) => (jj === j ? colVals[i] : v)));
    const permPreds = predict(permX, weights);
    const permAcc = permPreds.reduce((sum, p, i) => sum + (p === y[i] ? 1 : 0), 0) / y.length;
    return { feature: feat, importance: Math.max(0, baseAcc - permAcc) };
  }).sort((a, b) => b.importance - a.importance);
}

// ─── Confusion Matrix ─────────────────────────────────────────────────────────
function computeConfusionMatrix(y: number[], preds: number[]): number[][] {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (let i = 0; i < y.length; i++) {
    if (y[i] === 1 && preds[i] === 1) tp++;
    else if (y[i] === 0 && preds[i] === 1) fp++;
    else if (y[i] === 1 && preds[i] === 0) fn++;
    else tn++;
  }
  return [[tp, fp], [fn, tn]];
}

// ─── Fairness Metrics (AIF360-inspired) ─────────────────────────────────────
export function computeFairnessMetrics(
  data: DataRow[],
  preds: number[],
  y: number[],
  sensitiveAttr: string
): FairnessMetrics {
  const groups = [...new Set(data.map(r => String(r[sensitiveAttr])))];
  const groupAccuracies: { [g: string]: number } = {};
  const groupPositiveRates: { [g: string]: number } = {};
  const groupTPR: { [g: string]: number } = {};

  for (const group of groups) {
    const indices = data.map((r, i) => String(r[sensitiveAttr]) === group ? i : -1).filter(i => i >= 0);
    if (indices.length === 0) continue;

    const gPreds = indices.map(i => preds[i]);
    const gLabels = indices.map(i => y[i]);

    const acc = gPreds.reduce((s, p, ii) => s + (p === gLabels[ii] ? 1 : 0), 0) / gPreds.length;
    const pr = gPreds.reduce((s, p) => s + p, 0) / gPreds.length;
    const tp = indices.filter(i => preds[i] === 1 && y[i] === 1).length;
    const actualPos = gLabels.filter(l => l === 1).length;
    const tpr = actualPos > 0 ? tp / actualPos : 0;

    groupAccuracies[group] = acc;
    groupPositiveRates[group] = pr;
    groupTPR[group] = tpr;
  }

  // Statistical Parity Difference
  const rates = Object.values(groupPositiveRates);
  const maxRate = Math.max(...rates);
  const minRate = Math.min(...rates);
  const statisticalParityDifference = maxRate - minRate;

  // Disparate Impact
  const disparateImpact = minRate > 0 ? minRate / maxRate : 0;

  // Equal Opportunity Difference
  const tprValues = Object.values(groupTPR);
  const equalOpportunityDifference = Math.max(...tprValues) - Math.min(...tprValues);

  // Demographic Parity
  const demographicParity = 1 - statisticalParityDifference;

  // Average Odds Difference
  const averageOddsDifference = (statisticalParityDifference + equalOpportunityDifference) / 2;

  return {
    disparateImpact,
    statisticalParityDifference,
    equalOpportunityDifference,
    demographicParity,
    averageOddsDifference,
    groupAccuracies,
    groupPositiveRates,
  };
}

// ─── Bias Severity ────────────────────────────────────────────────────────────
function getBiasSeverity(metrics: FairnessMetrics): BiasReport['severity'] {
  const di = metrics.disparateImpact;
  const spd = Math.abs(metrics.statisticalParityDifference);

  if (di >= 0.9 && spd < 0.05) return 'none';
  if (di >= 0.8 && spd < 0.1) return 'low';
  if (di >= 0.7 && spd < 0.15) return 'medium';
  if (di >= 0.5) return 'high';
  return 'critical';
}

function computeFairnessScore(metrics: FairnessMetrics): number {
  const diScore = Math.min(100, metrics.disparateImpact * 100);
  const spdScore = Math.max(0, 100 - Math.abs(metrics.statisticalParityDifference) * 200);
  const eodScore = Math.max(0, 100 - Math.abs(metrics.equalOpportunityDifference) * 200);
  return Math.round((diScore * 0.4 + spdScore * 0.3 + eodScore * 0.3));
}

// ─── Bias Mitigation (Reweighing) ────────────────────────────────────────────
function reweighData(
  data: DataRow[],
  X: number[][],
  y: number[],
  sensitiveAttr: string
): { reweighedX: number[][]; reweighedY: number[]; weights: { group: string; weight: number }[] } {
  const n = data.length;
  const groups = [...new Set(data.map(r => String(r[sensitiveAttr])))];
  const sampleWeights: number[] = new Array(n).fill(1);
  const weightInfo: { group: string; weight: number }[] = [];

  for (const group of groups) {
    for (const label of [0, 1]) {
      const indices = data.map((r, i) =>
        String(r[sensitiveAttr]) === group && y[i] === label ? i : -1
      ).filter(i => i >= 0);

      const pGroup = data.filter(r => String(r[sensitiveAttr]) === group).length / n;
      const pLabel = y.filter(v => v === label).length / n;
      const pGroupLabel = indices.length / n;
      const expectedWeight = pGroup > 0 && pGroupLabel > 0 ? (pGroup * pLabel) / pGroupLabel : 1;

      indices.forEach(i => { sampleWeights[i] = expectedWeight; });
    }
    const groupWeight = sampleWeights[data.findIndex(r => String(r[sensitiveAttr]) === group)];
    weightInfo.push({ group, weight: parseFloat(groupWeight.toFixed(3)) });
  }

  // Duplicate samples based on weights for retraining
  const reweighedX: number[][] = [];
  const reweighedY: number[] = [];

  for (let i = 0; i < n; i++) {
    const copies = Math.max(1, Math.round(sampleWeights[i] * 2));
    for (let c = 0; c < copies; c++) {
      reweighedX.push(X[i]);
      reweighedY.push(y[i]);
    }
  }

  return { reweighedX, reweighedY, weights: weightInfo };
}

// ─── Main ML Engine ──────────────────────────────────────────────────────────
export async function runMLEngine(
  data: DataRow[],
  columns: string[],
  targetColumn: string,
  sensitiveAttribute: string,
  onStep?: (step: string) => void
): Promise<{
  prediction: MLPrediction;
  biasReport: BiasReport;
  mitigation: MitigationResult;
  datasetSummary: DatasetSummary;
}> {
  onStep?.('Encoding and preprocessing data...');
  await sleep(300);

  const { X, y, encodings } = encodeData(data, columns, targetColumn);
  const featureCols = columns.filter(c => c !== targetColumn);

  onStep?.('Normalizing features...');
  await sleep(200);
  const { normalized } = normalizeFeatures(X);

  // Train/test split (80/20)
  const splitIdx = Math.floor(data.length * 0.8);
  const XTrain = normalized.slice(0, splitIdx);
  const yTrain = y.slice(0, splitIdx);
  const XTest = normalized.slice(splitIdx);
  const yTest = y.slice(splitIdx);
  const dataTest = data.slice(splitIdx);

  onStep?.('Training Logistic Regression model...');
  await sleep(400);
  const weights = trainLogisticRegression(XTrain, yTrain, 300, 0.05);

  onStep?.('Generating predictions...');
  await sleep(200);
  const testPreds = predict(XTest, weights);
  // predictions computed for evaluation

  const testAcc = testPreds.reduce((s, p, i) => s + (p === yTest[i] ? 1 : 0), 0) / yTest.length;
  const confMatrix = computeConfusionMatrix(yTest, testPreds);
  const [[tp, fp], [fn]] = confMatrix;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  onStep?.('Computing feature importance...');
  await sleep(300);
  const featureImportance = computeFeatureImportance(XTest, yTest, weights, featureCols);

  onStep?.('Running fairness audit (AIF360-inspired)...');
  await sleep(400);
  const fairnessMetrics = computeFairnessMetrics(dataTest, testPreds, yTest, sensitiveAttribute);
  const severity = getBiasSeverity(fairnessMetrics);
  const fairnessScore = computeFairnessScore(fairnessMetrics);

  const biasReport: BiasReport = {
    biasDetected: severity !== 'none',
    severity,
    fairnessScore,
    metrics: fairnessMetrics,
    sensitiveAttribute,
    targetColumn,
  };

  onStep?.('Applying Reweighing bias mitigation...');
  await sleep(400);
  const { reweighedX, reweighedY, weights: reweightInfo } = reweighData(
    data.slice(0, splitIdx),
    XTrain,
    yTrain,
    sensitiveAttribute
  );
  const mitigatedWeights = trainLogisticRegression(reweighedX, reweighedY, 300, 0.05);
  const mitigatedPreds = predict(XTest, mitigatedWeights);
  const mitigatedMetrics = computeFairnessMetrics(dataTest, mitigatedPreds, yTest, sensitiveAttribute);
  const beforeScore = fairnessScore;
  const afterScore = computeFairnessScore(mitigatedMetrics);

  onStep?.('Building dataset summary...');
  await sleep(200);

  // Class distribution
  const labelCounts = new Map<string, number>();
  data.forEach(r => {
    const v = String(r[targetColumn]);
    labelCounts.set(v, (labelCounts.get(v) ?? 0) + 1);
  });

  // Sensitive attribute distribution
  const sensGroups = [...new Set(data.map(r => String(r[sensitiveAttribute])))];
  const sensitiveDistribution = sensGroups.map(group => {
    const groupData = data.filter(r => String(r[sensitiveAttribute]) === group);
    const targetEnc = encodings.get(targetColumn);
    const positiveCount = groupData.filter(r => {
      const val = String(r[targetColumn]);
      if (targetEnc) return (targetEnc.get(val) ?? 0) > 0;
      return Number(val) > 0.5;
    }).length;
    return {
      group,
      count: groupData.length,
      positiveRate: groupData.length > 0 ? positiveCount / groupData.length : 0,
    };
  });

  // Singe prediction on first test sample
  const sampleProba = predictProba(XTest[0] ?? normalized[0], weights);
  const samplePred = sampleProba >= 0.5 ? 'Positive' : 'Negative';

  // Missing values
  const missingValues = columns.map(col => ({
    column: col,
    count: data.filter(r => r[col] === null || r[col] === undefined || String(r[col]).trim() === '').length,
  })).filter(m => m.count > 0);

  const datasetSummary: DatasetSummary = {
    totalRows: data.length,
    totalFeatures: featureCols.length,
    targetColumn,
    sensitiveAttribute,
    columns,
    classDistribution: [...labelCounts.entries()].map(([label, count]) => ({ label, count })),
    sensitiveDistribution,
    missingValues,
  };

  return {
    prediction: {
      prediction: samplePred,
      confidence: parseFloat((sampleProba * 100).toFixed(1)),
      featureImportance,
      modelAccuracy: parseFloat((testAcc * 100).toFixed(1)),
      confusionMatrix: confMatrix,
      precisionRecall: { precision, recall, f1 },
    },
    biasReport,
    mitigation: {
      before: fairnessMetrics,
      after: mitigatedMetrics,
      improvementPercent: parseFloat(((afterScore - beforeScore)).toFixed(1)),
      method: 'Reweighing (AIF360)',
      reweightedDistribution: reweightInfo,
    },
    datasetSummary,
  };
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
