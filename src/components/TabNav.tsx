import { Upload, BarChart3, Activity, Wand2, Bot } from 'lucide-react';
import { TabId } from '../types';

interface Tab {
  id: TabId;
  label: string;
  icon: React.FC<{ className?: string }>;
  color: string;
  description: string;
}

const TABS: Tab[] = [
  { id: 'upload', label: 'Data Upload', icon: Upload, color: 'text-slate-300', description: 'Upload & Configure' },
  { id: 'bias-audit', label: 'Bias Audit', icon: BarChart3, color: 'text-green-400', description: 'Fairness Metrics' },
  { id: 'feature-sensitivity', label: 'Feature Analysis', icon: Activity, color: 'text-yellow-400', description: 'Heatmaps & Importance' },
  { id: 'bias-fixer', label: 'Bias Fixer', icon: Wand2, color: 'text-blue-400', description: 'Before vs After' },
  { id: 'ai-assistant', label: 'AI Assistant', icon: Bot, color: 'text-purple-400', description: 'LLM Insights' },
];

interface TabNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  hasResults: boolean;
}

import React from 'react';

export default function TabNav({ activeTab, onTabChange, hasResults }: TabNavProps) {
  return (
    <div className="bg-slate-900/80 border-b border-slate-700/50 backdrop-blur-sm sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex overflow-x-auto scrollbar-hide">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const isLocked = tab.id !== 'upload' && !hasResults;

            return (
              <button
                key={tab.id}
                onClick={() => !isLocked && onTabChange(tab.id)}
                disabled={isLocked}
                className={`
                  relative flex items-center gap-2 px-4 py-3.5 text-sm font-medium whitespace-nowrap
                  transition-all duration-200 border-b-2 min-w-fit
                  ${isActive
                    ? 'border-purple-500 text-white bg-purple-500/5'
                    : isLocked
                    ? 'border-transparent text-slate-600 cursor-not-allowed'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }
                `}
              >
                <Icon className={`w-4 h-4 ${isActive ? tab.color : isLocked ? 'text-slate-700' : tab.color} transition-colors`} />
                <div className="flex flex-col items-start">
                  <span>{tab.label}</span>
                  <span className={`text-[10px] font-normal ${isActive ? 'text-slate-400' : 'text-slate-600'}`}>
                    {tab.description}
                  </span>
                </div>
                {isActive && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-purple-500 to-blue-500 rounded-t-full" />
                )}
                {isLocked && (
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-700 ml-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
