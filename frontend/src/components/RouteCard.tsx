import { Clock, Target, CheckCircle } from 'lucide-react';
import type { LearningRoute } from '@/types';

interface RouteCardProps {
  route: LearningRoute;
}

export default function RouteCard({ route }: RouteCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-blue-600" />
          <span className="font-medium text-slate-700">学习路线</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Clock className="w-4 h-4" />
          <span>总时长：{route.total_duration}</span>
        </div>
      </div>
      
      {/* Stages */}
      <div className="divide-y divide-slate-100">
        {route.stages.map((stage, stageIndex) => (
          <div key={stageIndex} className="p-6">
            {/* Stage Header */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-semibold text-sm">
                {stageIndex + 1}
              </div>
              <div>
                <h4 className="font-semibold text-slate-800">{stage.name}</h4>
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{stage.duration}</span>
                </div>
              </div>
            </div>
            
            {/* Stage Content */}
            <div className="ml-11 space-y-4">
              <p className="text-slate-600">{stage.content}</p>
              
              {/* Key Points */}
              {stage.key_points && stage.key_points.length > 0 && (
                <div>
                  <h5 className="text-sm font-medium text-slate-700 mb-2">重点内容：</h5>
                  <div className="flex flex-wrap gap-2">
                    {stage.key_points.map((point, pIndex) => (
                      <span
                        key={pIndex}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        {point}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Tests */}
              {stage.tests && stage.tests.length > 0 && (
                <div className="bg-slate-50 rounded-lg p-4">
                  <h5 className="text-sm font-medium text-slate-700 mb-3">阶段测试：</h5>
                  <div className="space-y-3">
                    {stage.tests.map((test, tIndex) => (
                      <div key={tIndex} className="bg-white rounded-lg p-3">
                        <p className="text-sm text-slate-800 mb-2">
                          <span className="font-medium">Q{tIndex + 1}:</span> {test.question}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {test.options.map((option, oIndex) => (
                            <div
                              key={oIndex}
                              className={`text-sm px-3 py-2 rounded-lg ${
                                option === test.answer
                                  ? 'bg-green-100 text-green-700 border border-green-300'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {option}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      
      {/* Footer */}
      {route.difficulty_adjusted && (
        <div className="px-6 py-4 bg-blue-50 border-t border-blue-100">
          <p className="text-sm text-blue-700">
            <span className="font-medium">难度说明：</span>
            {route.difficulty_adjusted}
          </p>
        </div>
      )}
    </div>
  );
}
