import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { FileText, BookOpen, MessageSquare, Route, CheckCircle, ThumbsUp } from 'lucide-react';
import { useStore } from '@/store';
import api from '@/utils/api';
import type { Material, ExplanationResponse, LearningRoute, ExplanationFormat } from '@/types';
import ExplanationCard from '@/components/ExplanationCard';
import RouteCard from '@/components/RouteCard';

export default function Study() {
  const { materialId } = useParams<{ materialId: string }>();
  const { currentMaterial, setCurrentMaterial, getExplanationMode } = useStore();
  
  const [material, setMaterial] = useState<Material | null>(currentMaterial);
  const [loading, setLoading] = useState(true);
  const [explanation, setExplanation] = useState<ExplanationResponse | null>(null);
  const [explanationLoading, setExplanationLoading] = useState(false);
  const [route, setRoute] = useState<LearningRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [format, setFormat] = useState<ExplanationFormat>('paragraph');
  const [selectedPoint, setSelectedPoint] = useState<string>('');
  const [processing, setProcessing] = useState(false);
  const [feedbackGiven, setFeedbackGiven] = useState(false);
  const [currentRouteId, setCurrentRouteId] = useState<string>('');
  
  const [activeTab, setActiveTab] = useState<'explain' | 'route'>('explain');
  const [availableTime, setAvailableTime] = useState(60);
  const [difficulty, setDifficulty] = useState('medium');
  
  useEffect(() => {
    const fetchMaterial = async () => {
      if (!materialId) return;
      
      try {
        const data = await api.get(`/materials/${materialId}`);
        setMaterial(data);
        setCurrentMaterial(data);
        
        if (data.status === 'parsed') {
          setProcessing(true);
          await api.post(`/materials/${materialId}/process`);
          const updated = await api.get(`/materials/${materialId}`);
          setMaterial(updated);
          setCurrentMaterial(updated);
          setProcessing(false);
        }
      } catch (error) {
        console.error('Error fetching material:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchMaterial();
  }, [materialId]);
  
  const generateExplanation = async (point?: string) => {
    if (!materialId) return;
    
    setExplanationLoading(true);
    try {
      const mode = getExplanationMode();
      const data = await api.post<ExplanationResponse>('/explain', {
        material_id: materialId,
        knowledge_point: point || selectedPoint,
        format,
      });
      setExplanation(data);
      setFeedbackGiven(false);
    } catch (error) {
      console.error('Error generating explanation:', error);
    } finally {
      setExplanationLoading(false);
    }
  };
  
  const generateRoute = async () => {
    if (!materialId) return;
    
    setRouteLoading(true);
    try {
      const data = await api.post<{ success: boolean; route: LearningRoute; route_id: string }>('/route/generate', {
        material_id: materialId,
        available_time: availableTime,
        difficulty,
      });
      setRoute(data.route);
      setCurrentRouteId(data.route_id);
    } catch (error) {
      console.error('Error generating route:', error);
    } finally {
      setRouteLoading(false);
    }
  };
  
  const submitFeedback = async (type: string) => {
    if (!materialId || !explanation) return;
    
    try {
      await api.post('/feedback', {
        material_id: materialId,
        feedback_type: type,
        explanation_mode: explanation.mode,
        route_id: currentRouteId || undefined,
      });
      setFeedbackGiven(true);
    } catch (error) {
      console.error('Error submitting feedback:', error);
    }
  };
  
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }
  
  if (!material) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-600">资料不存在</p>
      </div>
    );
  }
  
  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      {/* Material Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
            <FileText className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-800">{material.filename}</h1>
            <p className="text-sm text-slate-500">
              {material.topics.join('、')} · {material.domain}
            </p>
          </div>
        </div>
      </div>
      
      {/* Processing Indicator */}
      {processing && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3">
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-amber-600" />
          <span className="text-amber-800">正在解析资料，构建知识库...</span>
        </div>
      )}
      
      {/* Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex border-b border-slate-200">
          <button
            onClick={() => setActiveTab('explain')}
            className={`flex-1 py-4 px-6 flex items-center justify-center gap-2 font-medium transition-colors ${
              activeTab === 'explain'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            AI讲解
          </button>
          <button
            onClick={() => setActiveTab('route')}
            className={`flex-1 py-4 px-6 flex items-center justify-center gap-2 font-medium transition-colors ${
              activeTab === 'route'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Route className="w-5 h-5" />
            学习路线
          </button>
        </div>
        
        <div className="p-6">
          {/* Explanation Tab */}
          {activeTab === 'explain' && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    讲解格式
                  </label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setFormat('paragraph')}
                      className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-colors ${
                        format === 'paragraph'
                          ? 'bg-blue-100 text-blue-700 border border-blue-300'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      段落式
                    </button>
                    <button
                      onClick={() => setFormat('bullet')}
                      className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-colors ${
                        format === 'bullet'
                          ? 'bg-blue-100 text-blue-700 border border-blue-300'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      要点式
                    </button>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    知识点（可选）
                  </label>
                  <input
                    type="text"
                    value={selectedPoint}
                    onChange={(e) => setSelectedPoint(e.target.value)}
                    placeholder="输入想要深入了解的知识点"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>
              
              <button
                onClick={() => generateExplanation()}
                disabled={explanationLoading || processing}
                className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {explanationLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                    生成中...
                  </>
                ) : (
                  <>
                    <BookOpen className="w-5 h-5" />
                    生成讲解
                  </>
                )}
              </button>
              
              {/* Explanation Result */}
              {explanation && (
                <ExplanationCard
                  explanation={explanation}
                  onFeedback={submitFeedback}
                  feedbackGiven={feedbackGiven}
                />
              )}
            </div>
          )}
          
          {/* Route Tab */}
          {activeTab === 'route' && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    可用时间（分钟）
                  </label>
                  <input
                    type="number"
                    value={availableTime}
                    onChange={(e) => setAvailableTime(Number(e.target.value))}
                    min={10}
                    max={300}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    难度偏好
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  >
                    <option value="easy">简单</option>
                    <option value="medium">中等</option>
                    <option value="hard">困难</option>
                  </select>
                </div>
              </div>
              
              <button
                onClick={generateRoute}
                disabled={routeLoading || processing}
                className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {routeLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                    生成中...
                  </>
                ) : (
                  <>
                    <Route className="w-5 h-5" />
                    生成学习路线
                  </>
                )}
              </button>
              
              {/* Route Result */}
              {route && <RouteCard route={route} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
