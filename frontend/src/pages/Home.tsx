import { Link } from 'react-router-dom';
import { Upload, BookOpen, Zap, Target } from 'lucide-react';
import { useStore } from '@/store';
import MaterialCard from '@/components/MaterialCard';

export default function Home() {
  const { materials, user } = useStore();
  
  const features = [
    {
      icon: Upload,
      title: '多格式导入',
      description: '支持PDF、Word、EPUB、TXT、PPT等格式，一键上传解析',
    },
    {
      icon: Zap,
      title: 'AI智能讲解',
      description: '用简单直白的语言讲解复杂知识，自动匹配讲解方式',
    },
    {
      icon: Target,
      title: '个性化路线',
      description: '根据你的水平和时间，生成专属学习路线',
    },
  ];
  
  return (
    <div className="space-y-12 animate-fade-in">
      {/* Hero Section */}
      <section className="text-center py-12">
        <h1 className="text-4xl font-bold text-slate-800 mb-4">
          欢迎使用 <span className="text-blue-600">easyKnow</span>
        </h1>
        <p className="text-lg text-slate-600 max-w-2xl mx-auto mb-8">
          把复杂知识简单化，让学习变得更高效
        </p>
        <Link
          to="/upload"
          className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
        >
          <Upload className="w-5 h-5" />
          立即上传资料
        </Link>
      </section>
      
      {/* Features */}
      <section className="grid md:grid-cols-3 gap-6">
        {features.map((feature, index) => {
          const Icon = feature.icon;
          return (
            <div
              key={index}
              className="bg-white rounded-2xl p-6 border border-slate-200 card-hover"
            >
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mb-4">
                <Icon className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800 mb-2">
                {feature.title}
              </h3>
              <p className="text-slate-600">
                {feature.description}
              </p>
            </div>
          );
        })}
      </section>
      
      {/* User Level Indicator */}
      {!user.level && (
        <section className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-slate-800 mb-1">
                开启个性化学习体验
              </h3>
              <p className="text-slate-600">
                设置你的年龄或进行能力测试，获得更合适的讲解方式
              </p>
            </div>
            <Link
              to="/settings"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              前往设置
            </Link>
          </div>
        </section>
      )}
      
      {/* Materials List */}
      {materials.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" />
            我的资料库
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {materials.map((material) => (
              <MaterialCard key={material.material_id} material={material} />
            ))}
          </div>
        </section>
      )}
      
      {/* Empty State */}
      {materials.length === 0 && (
        <section className="text-center py-12 bg-white rounded-2xl border border-slate-200">
          <BookOpen className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-600 mb-2">
            还没有上传任何资料
          </h3>
          <p className="text-slate-500 mb-6">
            上传你的第一份学习资料，开启智能学习之旅
          </p>
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
          >
            <Upload className="w-4 h-4" />
            上传资料
          </Link>
        </section>
      )}
    </div>
  );
}
