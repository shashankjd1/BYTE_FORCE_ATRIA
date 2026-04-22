import { useState, useRef, useEffect } from 'react';
import { Bot, Send, AlertTriangle, CheckCircle, User, Sparkles, RefreshCw, Shield } from 'lucide-react';
import { AnalysisResult } from '../types';
import { chatWithAssistant } from '../utils/groqService';

interface AIAssistantProps {
  result: AnalysisResult;
  apiKey: string;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

const QUICK_QUESTIONS = [
  'Why is bias detected in this dataset?',
  'Which feature contributes most to unfairness?',
  'How can I improve the fairness score?',
  'Should this model be deployed in production?',
  'Explain disparate impact in simple terms',
];

export default function AIAssistant({ result, apiKey }: AIAssistantProps) {
  const { llmAnalysis, biasReport, datasetSummary, prediction } = result;
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const contextSummary = `Dataset: ${datasetSummary.totalRows} rows, Target: ${datasetSummary.targetColumn}, Sensitive: ${biasReport.sensitiveAttribute}, Bias Severity: ${biasReport.severity}, Fairness Score: ${llmAnalysis.fairnessScore}/100, Model Accuracy: ${prediction.modelAccuracy}%`;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isTyping) return;

    const userMsg: Message = { role: 'user', content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const response = await chatWithAssistant(apiKey, text, contextSummary, history);
      const assistantMsg: Message = { role: 'assistant', content: response, timestamp: new Date() };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (error) {
      const errMsg: Message = {
        role: 'assistant',
        content: `⚠️ ${error instanceof Error ? error.message : 'Failed to get response. Please check your API key.'}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const severityColors = {
    none: 'text-green-400 bg-green-500/10 border-green-500/30',
    low: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
    medium: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
    high: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
    critical: 'text-red-400 bg-red-500/10 border-red-500/30',
  };

  const decisionColor = llmAnalysis.decision.startsWith('APPROVED') ? 'text-green-400 border-green-500/30 bg-green-500/10'
    : llmAnalysis.decision.startsWith('FLAGGED') ? 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10'
    : 'text-red-400 border-red-500/30 bg-red-500/10';

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* LLM Analysis Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Decision Card */}
        <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
              <Bot className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">AI Decision</h3>
              <p className="text-xs text-slate-400">LLaMA 3.3 70B Analysis</p>
            </div>
          </div>

          {/* Decision */}
          <div className={`p-3 rounded-xl border mb-3 ${decisionColor}`}>
            <p className="text-sm font-bold">{llmAnalysis.decision}</p>
          </div>

          {/* Confidence */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-slate-400">Confidence</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full border
              ${llmAnalysis.confidence === 'HIGH' ? 'text-green-400 bg-green-500/10 border-green-500/30'
                : llmAnalysis.confidence === 'MEDIUM' ? 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30'
                : 'text-red-400 bg-red-500/10 border-red-500/30'}`}
            >
              {llmAnalysis.confidence}
            </span>
          </div>

          {/* Fairness Score */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-slate-400">LLM Fairness Score</span>
            <span className={`text-lg font-bold ${llmAnalysis.fairnessScore >= 75 ? 'text-green-400' : llmAnalysis.fairnessScore >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
              {llmAnalysis.fairnessScore}/100
            </span>
          </div>

          {/* Human Review */}
          {llmAnalysis.humanReviewRequired && (
            <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-orange-400">Human Review Required</p>
                <p className="text-xs text-slate-400 mt-0.5">Bias severity warrants manual inspection before deployment</p>
              </div>
            </div>
          )}
          {!llmAnalysis.humanReviewRequired && (
            <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/30 flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-green-400">Auto-Approval Eligible</p>
                <p className="text-xs text-slate-400 mt-0.5">Fairness metrics within acceptable thresholds</p>
              </div>
            </div>
          )}
        </div>

        {/* Analysis Details */}
        <div className="lg:col-span-2 space-y-4">
          {/* Explanation */}
          <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-semibold text-white">AI Explanation</h3>
              <span className={`ml-auto text-xs px-2 py-0.5 rounded-full border ${severityColors[biasReport.severity]}`}>
                {biasReport.severity.toUpperCase()} BIAS
              </span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{llmAnalysis.explanation}</p>
          </div>

          {/* Root Cause */}
          <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Shield className="w-4 h-4 text-blue-400" />
              <h3 className="text-sm font-semibold text-white">Root Cause Analysis</h3>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{llmAnalysis.rootCause}</p>
          </div>
        </div>
      </div>

      {/* Recommendations */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-400" />
          AI Recommendations
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {llmAnalysis.recommendations.map((rec, i) => (
            <div key={i} className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-900/60 border border-slate-700/30">
              <div className="w-6 h-6 rounded-full bg-purple-500/20 border border-purple-500/30 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-xs font-bold text-purple-400">{i + 1}</span>
              </div>
              <p className="text-sm text-slate-300">{rec}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Chat Interface */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-700/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <h3 className="text-sm font-semibold text-white">FairAI Chat Assistant</h3>
            <span className="text-xs text-slate-400">– Ask anything about this analysis</span>
          </div>
          {!apiKey && (
            <span className="text-xs text-amber-400 border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 rounded-full">
              API key needed for live chat
            </span>
          )}
        </div>

        {/* Quick Questions */}
        <div className="p-4 border-b border-slate-700/30">
          <p className="text-xs text-slate-500 mb-2">Quick questions:</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_QUESTIONS.map(q => (
              <button
                key={q}
                onClick={() => sendMessage(q)}
                disabled={isTyping || !apiKey}
                className="text-xs px-3 py-1.5 rounded-full bg-slate-700/50 border border-slate-600/50 text-slate-300 hover:border-purple-500/50 hover:text-purple-300 hover:bg-purple-500/10 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div className="h-80 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                <Bot className="w-6 h-6 text-purple-400" />
              </div>
              <div>
                <p className="text-sm text-slate-400">Start a conversation with FairAI</p>
                <p className="text-xs text-slate-500 mt-1">Ask about bias, fairness metrics, or recommendations</p>
              </div>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                msg.role === 'user' ? 'bg-blue-500/20 border border-blue-500/30' : 'bg-purple-500/20 border border-purple-500/30'
              }`}>
                {msg.role === 'user' ? <User className="w-3.5 h-3.5 text-blue-400" /> : <Bot className="w-3.5 h-3.5 text-purple-400" />}
              </div>
              <div className={`max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-blue-600/20 border border-blue-500/30 text-blue-100 rounded-tr-sm'
                    : 'bg-slate-700/50 border border-slate-600/30 text-slate-200 rounded-tl-sm'
                }`}>
                  {msg.content}
                </div>
                <span className="text-[10px] text-slate-600 mt-1 px-1">
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex gap-3">
              <div className="w-7 h-7 rounded-full bg-purple-500/20 border border-purple-500/30 flex items-center justify-center">
                <Bot className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <div className="px-4 py-3 rounded-2xl bg-slate-700/50 border border-slate-600/30 rounded-tl-sm">
                <div className="flex gap-1">
                  {[0, 1, 2].map(i => (
                    <div
                      key={i}
                      className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce"
                      style={{ animationDelay: `${i * 0.15}s` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-4 border-t border-slate-700/30">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
              placeholder={apiKey ? 'Ask about this fairness analysis...' : 'Enter Groq API key to enable chat...'}
              disabled={!apiKey || isTyping}
              className="flex-1 bg-slate-900/60 border border-slate-600/50 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 disabled:opacity-50"
            />
            <button
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || !apiKey || isTyping}
              className="w-10 h-10 rounded-xl bg-purple-600 hover:bg-purple-500 flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isTyping ? (
                <RefreshCw className="w-4 h-4 text-white animate-spin" />
              ) : (
                <Send className="w-4 h-4 text-white" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
