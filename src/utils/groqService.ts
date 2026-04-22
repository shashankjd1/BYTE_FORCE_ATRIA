import Groq from 'groq-sdk';
import { BiasReport, DatasetSummary, MLPrediction, LLMAnalysis } from '../types';

const SYSTEM_PROMPT = `You are FairAI, an expert AI ethics and fairness auditing system. 
You analyze ML model predictions, bias metrics, and fairness indicators to provide:
1. Clear explanations of bias detected
2. Root cause analysis
3. Actionable recommendations
4. Fairness scoring (0-100)
5. Whether human review is required

Always respond in valid JSON format matching the exact schema provided.
Be precise, technical, and helpful. Use data-driven insights.`;

export async function callGroqLLM(
  apiKey: string,
  prediction: MLPrediction,
  biasReport: BiasReport,
  datasetSummary: DatasetSummary
): Promise<LLMAnalysis> {
  const groq = new Groq({
    apiKey,
    dangerouslyAllowBrowser: true,
  });

  const metricsText = `
Dataset: ${datasetSummary.totalRows} rows, ${datasetSummary.totalFeatures} features
Target: ${datasetSummary.targetColumn}
Sensitive Attribute: ${biasReport.sensitiveAttribute}

ML Model Results:
- Prediction: ${prediction.prediction}
- Confidence: ${prediction.confidence}%
- Model Accuracy: ${prediction.modelAccuracy}%
- Precision: ${(prediction.precisionRecall.precision * 100).toFixed(1)}%
- Recall: ${(prediction.precisionRecall.recall * 100).toFixed(1)}%
- F1 Score: ${(prediction.precisionRecall.f1 * 100).toFixed(1)}%

Fairness Metrics (AIF360-inspired):
- Disparate Impact: ${biasReport.metrics.disparateImpact.toFixed(4)} (ideal: ≥0.8)
- Statistical Parity Difference: ${biasReport.metrics.statisticalParityDifference.toFixed(4)} (ideal: ~0)
- Equal Opportunity Difference: ${biasReport.metrics.equalOpportunityDifference.toFixed(4)} (ideal: ~0)
- Average Odds Difference: ${biasReport.metrics.averageOddsDifference.toFixed(4)} (ideal: ~0)
- Demographic Parity: ${biasReport.metrics.demographicParity.toFixed(4)}

Group Positive Rates: ${JSON.stringify(biasReport.metrics.groupPositiveRates, null, 2)}
Group Accuracies: ${JSON.stringify(biasReport.metrics.groupAccuracies, null, 2)}

Bias Severity: ${biasReport.severity.toUpperCase()}
Computed Fairness Score: ${biasReport.fairnessScore}/100

Top Features by Importance:
${prediction.featureImportance.slice(0, 5).map(f => `- ${f.feature}: ${(f.importance * 100).toFixed(2)}%`).join('\n')}

Sensitive Group Distribution:
${datasetSummary.sensitiveDistribution.map(g => `- ${g.group}: ${g.count} samples, ${(g.positiveRate * 100).toFixed(1)}% positive rate`).join('\n')}
`;

  const userPrompt = `Analyze this ML fairness audit report and provide a comprehensive assessment:

${metricsText}

Respond with ONLY valid JSON in this exact format:
{
  "explanation": "2-3 sentence explanation of what the model is doing and what bias was found",
  "rootCause": "Technical root cause of the bias (2-3 sentences, data-driven)",
  "recommendations": [
    "Specific actionable recommendation 1",
    "Specific actionable recommendation 2", 
    "Specific actionable recommendation 3",
    "Specific actionable recommendation 4",
    "Specific actionable recommendation 5"
  ],
  "fairnessScore": <integer 0-100 based on all metrics>,
  "biasDetected": <true or false>,
  "humanReviewRequired": <true if severity is high or critical>,
  "decision": "APPROVED | FLAGGED | REJECTED - brief reason",
  "confidence": "HIGH | MEDIUM | LOW"
}`;

  try {
    const response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 1024,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(content) as LLMAnalysis;

    return {
      explanation: parsed.explanation ?? 'Analysis completed.',
      rootCause: parsed.rootCause ?? 'Root cause analysis unavailable.',
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      fairnessScore: typeof parsed.fairnessScore === 'number' ? parsed.fairnessScore : biasReport.fairnessScore,
      biasDetected: parsed.biasDetected ?? biasReport.biasDetected,
      humanReviewRequired: parsed.humanReviewRequired ?? (biasReport.severity === 'high' || biasReport.severity === 'critical'),
      decision: parsed.decision ?? 'FLAGGED - Manual review recommended',
      confidence: parsed.confidence ?? 'MEDIUM',
    };
  } catch (error) {
    // Fallback analysis if API fails
    return generateFallbackAnalysis(biasReport, prediction);
  }
}

function generateFallbackAnalysis(biasReport: BiasReport, prediction: MLPrediction): LLMAnalysis {
  const { severity, fairnessScore } = biasReport;
  
  const explanationMap: Record<string, string> = {
    none: 'The model demonstrates fair predictions across all demographic groups with no significant bias detected. Disparate impact ratio meets the 80% rule threshold.',
    low: 'Minor fairness discrepancies detected between demographic groups. The model shows slight statistical parity differences that may require monitoring.',
    medium: 'Moderate bias detected in model predictions. Significant differences in positive rates across sensitive attribute groups indicate potential discriminatory patterns.',
    high: 'Significant bias detected with substantial disparate impact. The model shows considerably different outcomes across demographic groups, requiring immediate attention.',
    critical: 'Critical bias levels detected. The model exhibits severe discriminatory patterns that violate fundamental fairness principles and require immediate remediation.',
  };

  const rootCauseMap: Record<string, string> = {
    none: 'The dataset appears to have balanced representation across groups, and the model has learned unbiased decision boundaries.',
    low: 'Minor class imbalances or historical biases in the training data may be contributing to slight disparities in model predictions.',
    medium: 'The sensitive attribute or correlated features in the training data are influencing model decisions, leading to differential treatment across groups.',
    high: 'Strong correlations between the sensitive attribute and training labels have caused the model to learn discriminatory patterns from historical biases in the data.',
    critical: 'The training data contains severe representation bias or historical discrimination that the model has amplified, creating systematic unfair outcomes.',
  };

  const recommendations = [
    'Apply Reweighing or Disparate Impact Remover preprocessing techniques',
    'Collect more representative training data for underrepresented groups',
    `Monitor ${biasReport.sensitiveAttribute} feature impact and consider removing or transforming it`,
    'Implement post-processing calibration to equalize positive prediction rates',
    'Conduct regular fairness audits every model iteration cycle',
  ];

  const decision = severity === 'none' ? 'APPROVED - Model meets fairness standards'
    : severity === 'low' ? 'APPROVED - Minor issues, monitor closely'
    : severity === 'medium' ? 'FLAGGED - Requires fairness review before deployment'
    : 'REJECTED - Significant bias violations detected';

  return {
    explanation: explanationMap[severity] ?? explanationMap.medium,
    rootCause: rootCauseMap[severity] ?? rootCauseMap.medium,
    recommendations,
    fairnessScore,
    biasDetected: severity !== 'none',
    humanReviewRequired: severity === 'high' || severity === 'critical',
    decision,
    confidence: prediction.modelAccuracy > 80 ? 'HIGH' : prediction.modelAccuracy > 65 ? 'MEDIUM' : 'LOW',
  };
}

export async function chatWithAssistant(
  apiKey: string,
  message: string,
  context: string,
  history: { role: 'user' | 'assistant'; content: string }[]
): Promise<string> {
  const groq = new Groq({
    apiKey,
    dangerouslyAllowBrowser: true,
  });

  try {
    const response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: `You are FairAI Assistant, an expert in AI fairness, bias detection, and ML ethics.
Context about the current analysis: ${context}
Answer questions clearly and concisely. Use bullet points when listing items.`,
        },
        ...history,
        { role: 'user', content: message },
      ],
      temperature: 0.5,
      max_tokens: 512,
    });

    return response.choices[0]?.message?.content ?? 'I could not generate a response. Please try again.';
  } catch (error) {
    throw new Error(`Groq API Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
