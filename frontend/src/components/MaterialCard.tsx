import { Link } from 'react-router-dom';
import { FileText, Clock, Tag, ArrowRight } from 'lucide-react';
import type { Material } from '@/types';
import { useStore } from '@/store';

interface MaterialCardProps {
  material: Material;
}

export default function MaterialCard({ material }: MaterialCardProps) {
  const { setCurrentMaterial } = useStore();
  
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };
  
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN');
  };
  
  const handleClick = () => {
    setCurrentMaterial(material);
  };
  
  return (
    <Link
      to={`/study/${material.material_id}`}
      onClick={handleClick}
      className="bg-white rounded-xl p-5 border border-slate-200 card-hover block"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
            <FileText className="w-5 h-5 text-blue-600" />
          </div>
          <div className="min-w-0">
            <h3 className="font-medium text-slate-800 truncate" title={material.filename}>
              {material.filename}
            </h3>
            <p className="text-sm text-slate-500">
              {formatFileSize(material.file_size)}
            </p>
          </div>
        </div>
        <ArrowRight className="w-5 h-5 text-slate-400 flex-shrink-0" />
      </div>
      
      <div className="flex flex-wrap gap-2 mb-3">
        {material.topics.slice(0, 3).map((topic, index) => (
          <span
            key={index}
            className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded-md"
          >
            <Tag className="w-3 h-3" />
            {topic}
          </span>
        ))}
      </div>
      
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-1 text-slate-500">
          <Clock className="w-4 h-4" />
          {formatDate(material.upload_time)}
        </div>
        <span
          className={`px-2 py-1 rounded text-xs font-medium ${
            material.status === 'processed'
              ? 'bg-green-100 text-green-700'
              : 'bg-amber-100 text-amber-700'
          }`}
        >
          {material.status === 'processed' ? '已处理' : '待处理'}
        </span>
      </div>
    </Link>
  );
}
