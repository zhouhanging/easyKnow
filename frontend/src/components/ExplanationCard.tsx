import { ThumbsUp, MessageCircle, Check } from 'lucide-react';
import type { ExplanationResponse } from '@/types';

interface ExplanationCardProps {
  explanation: ExplanationResponse;
  onFeedback: (type: string) => void;
  feedbackGiven: boolean;
}

export default function ExplanationCard({ explanation, onFeedback, feedbackGiven }: ExplanationCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-blue-600" />
          <span className="font-medium text-slate-700">AI讲解</span>
        </div>
        <span className={`px-2 py-1 text-xs rounded ${
          explanation.format === 'paragraph' 
            ? 'bg-blue-100 text-blue-700' 
            : 'bg-green-100 text-green-700'
        }`}>
          {explanation.format === 'paragraph' ? '段落式' : '要点式'}
        </span>
      </div>
      
      {/* Content */}
      <div className="p-6">
        <div className="prose prose-slate max-w-none">
          {explanation.explanation.split('\n').map((line, index) => (
            <p key={index} className={index > 0 ? 'mt-3' : ''}>
              {line.startsWith('•') || line.startsWith('-') ? (
                <span className="ml-2">{line}</span>
              ) : (
                line
              )}
            </p>
          ))}
        </div>
      </div>
      
      {/* Feedback Section */}
      <div className="px-6 py-4 bg-slate-50 border-t border-slate-200">
        {feedbackGiven ? (
          <div className="flex items-center gap-2 text-green-600">
            <Check className="w-5 h-5" />
            <span>感谢你的反馈，我们会优化后续学习体验</span>
          </div>
        ) : (
          <div>
            <p className="text-sm text-slate-600 mb-3">这个讲解对你有帮助吗？</p>
            <div className="flex gap-2">
              <button
                onClick={() => onFeedback('understandable')}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm hover:bg-slate-100 transition-colors"
              >
                <ThumbsUp className="w-4 h-4" />
                讲解易懂
              </button>
              <button
                onClick={() => onFeedback('practical')}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm hover:bg-slate-100 transition-colors"
              >
                <ThumbsUp className="w-4 h-4" />
                路线实用
              </button>
              <button
                onClick={() => onFeedback('clear')}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm hover:bg-slate-100 transition-colors"
              >
                <ThumbsUp className="w-4 h-4" />
                内容清晰
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
