import { useState, useEffect } from 'react';
import { User, Calendar, CheckCircle } from 'lucide-react';
import { useStore } from '@/store';
import api from '@/utils/api';
import type { TestQuestion, TestResult } from '@/types';

export default function Settings() {
  const { user, setUser, getExplanationMode } = useStore();
  
  const [activeSection, setActiveSection] = useState<'profile' | 'test'>('profile');
  const [age, setAge] = useState<number | undefined>(user.age);
  const [level, setLevel] = useState<string>(user.level || '');
  
  const [testQuestions, setTestQuestions] = useState<TestQuestion[]>([]);
  const [testAnswers, setTestAnswers] = useState<Record<string, string>>({});
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [testLoading, setTestLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const data = await api.get<{ questions: TestQuestion[] }>('/test/questions');
        setTestQuestions(data.questions);
      } catch (error) {
        console.error('Error fetching questions:', error);
      }
    };
    
    fetchQuestions();
  }, []);
  
  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      setUser({ age, level: level as 'zero' | 'basic' | 'experienced' });
      
      await api.post('/user/set-level', {
        user_id: user.user_id,
        level: level || 'basic',
        age,
      });
      
      alert('设置已保存');
    } catch (error) {
      console.error('Error saving profile:', error);
    } finally {
      setSaving(false);
    }
  };
  
  const handleSubmitTest = async () => {
    if (Object.keys(testAnswers).length < testQuestions.length) {
      alert('请回答所有问题');
      return;
    }
    
    setTestLoading(true);
    try {
      const answers = testQuestions.map((q) => testAnswers[q.question_id] || '0');
      const result = await api.post<TestResult>('/test/submit', {
        user_id: user.user_id,
        answers,
      });
      
      setTestResult(result);
      setUser({ level: result.level, test_score: result.score });
      setLevel(result.level);
    } catch (error) {
      console.error('Error submitting test:', error);
    } finally {
      setTestLoading(false);
    }
  };
  
  const modeLabels: Record<string, string> = {
    ultra_simple: '超简洁讲解（短句、关键词，适合3-10岁）',
    simple: '通俗讲解（逻辑清晰、简单举例，适合11-17岁/45-60岁/60+岁）',
    concise: '精炼讲解（核心概括，适合18-44岁）',
  };
  
  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 mb-2">设置</h1>
        <p className="text-slate-600">
          设置你的年龄或进行能力测试，获得更合适的讲解方式
        </p>
      </div>
      
      {/* Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex border-b border-slate-200">
          <button
            onClick={() => setActiveSection('profile')}
            className={`flex-1 py-4 px-6 flex items-center justify-center gap-2 font-medium transition-colors ${
              activeSection === 'profile'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <User className="w-5 h-5" />
            基本设置
          </button>
          <button
            onClick={() => setActiveSection('test')}
            className={`flex-1 py-4 px-6 flex items-center justify-center gap-2 font-medium transition-colors ${
              activeSection === 'test'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Calendar className="w-5 h-5" />
            能力测试
          </button>
        </div>
        
        <div className="p-6">
          {/* Profile Section */}
          {activeSection === 'profile' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  年龄
                </label>
                <input
                  type="number"
                  value={age || ''}
                  onChange={(e) => setAge(e.target.value ? Number(e.target.value) : undefined)}
                  placeholder="输入你的年龄"
                  min={3}
                  max={120}
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <p className="text-sm text-slate-500 mt-2">
                  根据年龄，系统会自动调整讲解方式
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  学习基础（可选）
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { value: 'zero', label: '零基础' },
                    { value: 'basic', label: '一般' },
                    { value: 'experienced', label: '有基础' },
                  ].map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setLevel(option.value)}
                      className={`py-3 px-4 rounded-xl font-medium transition-colors ${
                        level === option.value
                          ? 'bg-blue-100 text-blue-700 border-2 border-blue-500'
                          : 'bg-slate-100 text-slate-600 border-2 border-transparent hover:bg-slate-200'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              
              {age && (
                <div className="bg-blue-50 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="w-5 h-5 text-blue-600" />
                    <span className="font-medium text-blue-800">讲解模式</span>
                  </div>
                  <p className="text-blue-700">
                    {modeLabels[getExplanationMode()]}
                  </p>
                </div>
              )}
              
              <button
                onClick={handleSaveProfile}
                disabled={saving}
                className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {saving ? '保存中...' : '保存设置'}
              </button>
            </div>
          )}
          
          {/* Test Section */}
          {activeSection === 'test' && (
            <div className="space-y-6">
              {!testResult ? (
                <>
                  <p className="text-slate-600 mb-4">
                    完成以下轻量化测试（约3分钟），系统将为你匹配最适合的讲解方式。
                  </p>
                  
                  {testQuestions.map((question, qIndex) => (
                    <div key={question.question_id} className="space-y-3">
                      <p className="font-medium text-slate-800">
                        {qIndex + 1}. {question.question}
                      </p>
                      <div className="grid gap-2">
                        {question.options.map((option, oIndex) => (
                          <button
                            key={oIndex}
                            onClick={() => setTestAnswers((prev) => ({
                              ...prev,
                              [question.question_id]: String(oIndex),
                            }))}
                            className={`text-left py-3 px-4 rounded-lg transition-colors ${
                              testAnswers[question.question_id] === String(oIndex)
                                ? 'bg-blue-100 text-blue-700 border-2 border-blue-500'
                                : 'bg-slate-100 text-slate-600 border-2 border-transparent hover:bg-slate-200'
                            }`}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  
                  <button
                    onClick={handleSubmitTest}
                    disabled={testLoading || Object.keys(testAnswers).length < testQuestions.length}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    {testLoading ? '提交中...' : '提交测试'}
                  </button>
                </>
              ) : (
                <div className="text-center space-y-4">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle className="w-8 h-8 text-green-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-800">
                    测试完成！
                  </h3>
                  <p className="text-slate-600">
                    你的水平等级：<span className="font-semibold text-blue-600">
                      {testResult.level === 'zero' ? '零基础' : 
                       testResult.level === 'basic' ? '一般' : '有基础'}
                    </span>
                  </p>
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-sm text-blue-700">
                      推荐讲解方式：{modeLabels[testResult.explanation_mode]}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setTestResult(null);
                      setTestAnswers({});
                    }}
                    className="text-blue-600 hover:text-blue-700 font-medium"
                  >
                    重新测试
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Age-Explanation Mode Reference */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="font-semibold text-slate-800 mb-4">年龄与讲解模式对应表</h3>
        <div className="space-y-3">
          {[
            { ageRange: '3-10岁', level: '超简洁讲解', desc: '短句、关键词，无复杂逻辑' },
            { ageRange: '11-17岁', level: '通俗讲解', desc: '逻辑清晰、要点明确，简单举例' },
            { ageRange: '18-44岁', level: '精炼讲解', desc: '核心概括，无多余解释' },
            { ageRange: '45-60岁', level: '通俗讲解', desc: '逻辑清楚、节奏平缓' },
            { ageRange: '60岁以上', level: '通俗讲解', desc: '短句、重点突出、少专业词' },
          ].map((item, index) => (
            <div key={index} className="flex items-center gap-4 text-sm">
              <span className="w-24 font-medium text-slate-700">{item.ageRange}</span>
              <span className="w-28 px-2 py-1 bg-blue-100 text-blue-700 rounded text-center">
                {item.level}
              </span>
              <span className="text-slate-500">{item.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
