import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, File, X, CheckCircle, AlertCircle } from 'lucide-react';
import api from '@/utils/api';
import { useStore } from '@/store';
import type { UploadResponse, BatchUploadResponse } from '@/types';

export default function UploadPage() {
  const navigate = useNavigate();
  const { addMaterial, setLoading, setError } = useStore();
  
  const [isDragging, setIsDragging] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [uploadResults, setUploadResults] = useState<UploadResponse[]>([]);
  const [uploadErrors, setUploadErrors] = useState<{ filename: string; error: string }[]>([]);
  
  const allowedTypes = ['.pdf', '.docx', '.doc', '.epub', '.txt', '.pptx', '.ppt'];
  const maxFileSize = 50 * 1024 * 1024; // 50MB
  
  const validateFile = (file: File): string | null => {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    
    if (!allowedTypes.includes(ext)) {
      return `不支持的文件格式 ${ext}。支持的格式：${allowedTypes.join('、')}`;
    }
    
    if (file.size > maxFileSize) {
      return `文件过大：${file.name}。最大支持50MB`;
    }
    
    return null;
  };
  
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);
  
  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);
  
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const droppedFiles = Array.from(e.dataTransfer.files);
    addFiles(droppedFiles);
  }, []);
  
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      addFiles(selectedFiles);
    }
  }, []);
  
  const addFiles = (newFiles: File[]) => {
    const errors: { filename: string; error: string }[] = [];
    
    newFiles.forEach((file) => {
      const error = validateFile(file);
      if (error) {
        errors.push({ filename: file.name, error });
      } else if (!files.some((f) => f.name === file.name && f.size === file.size)) {
        setFiles((prev) => [...prev, file]);
      }
    });
    
    if (errors.length > 0) {
      setError(errors[0].error);
      setTimeout(() => setError(null), 5000);
    }
  };
  
  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };
  
  const uploadFiles = async () => {
    if (files.length === 0) return;
    
    setUploading(true);
    setUploadResults([]);
    setUploadErrors([]);
    setUploadProgress({});
    
    try {
      if (files.length === 1) {
        // Single file upload
        const formData = new FormData();
        formData.append('file', files[0]);
        
        // Simulate progress
        const progressInterval = setInterval(() => {
          setUploadProgress((prev) => ({
            ...prev,
            [files[0].name]: Math.min((prev[files[0].name] || 0) + 10, 90),
          }));
        }, 200);
        
        try {
          const result = await api.post<UploadResponse>('/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
          
          clearInterval(progressInterval);
          setUploadProgress((prev) => ({ ...prev, [files[0].name]: 100 }));
          
          setUploadResults([result]);
          addMaterial(result as unknown as Parameters<typeof addMaterial>[0]);
          
          // Navigate to study page after short delay
          setTimeout(() => {
            navigate(`/study/${result.material_id}`);
          }, 1500);
        } catch (error) {
          clearInterval(progressInterval);
          setUploadErrors([{ filename: files[0].name, error: String(error) }]);
        }
      } else {
        // Batch upload
        const formData = new FormData();
        files.forEach((file) => {
          formData.append('files', file);
        });
        
        try {
          const result = await api.post<BatchUploadResponse>('/upload/batch', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
          
          setUploadResults(result.results || []);
          setUploadErrors(result.errors || []);
          
          result.results?.forEach((r) => {
            addMaterial(r as unknown as Parameters<typeof addMaterial>[0]);
          });
        } catch (error) {
          setUploadErrors(files.map((f) => ({ filename: f.name, error: String(error) })));
        }
      }
    } finally {
      setUploading(false);
    }
  };
  
  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 mb-2">上传学习资料</h1>
        <p className="text-slate-600">
          支持PDF、Word、EPUB、TXT、PPT等多种格式，单文件或批量上传均可
        </p>
      </div>
      
      {/* Drop Zone */}
      <div
        className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-colors ${
          isDragging
            ? 'border-blue-500 bg-blue-50'
            : 'border-slate-300 hover:border-slate-400'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          type="file"
          multiple
          accept={allowedTypes.join(',')}
          onChange={handleFileSelect}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          disabled={uploading}
        />
        
        <Upload className={`w-12 h-12 mx-auto mb-4 ${isDragging ? 'text-blue-500' : 'text-slate-400'}`} />
        
        <p className="text-lg font-medium text-slate-700 mb-2">
          {isDragging ? '松开以上传文件' : '拖拽文件到此处，或点击选择文件'}
        </p>
        <p className="text-sm text-slate-500">
          支持格式：{allowedTypes.join('、')} | 最大50MB
        </p>
      </div>
      
      {/* File List */}
      {files.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          <div className="p-4 flex items-center justify-between">
            <span className="font-medium text-slate-700">
              已选择 {files.length} 个文件
            </span>
            <button
              onClick={() => setFiles([])}
              className="text-sm text-red-600 hover:text-red-700"
              disabled={uploading}
            >
              清空列表
            </button>
          </div>
          
          {files.map((file, index) => (
            <div key={index} className="p-4 flex items-center gap-4">
              <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center">
                <File className="w-5 h-5 text-slate-500" />
              </div>
              
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-800 truncate">{file.name}</p>
                <p className="text-sm text-slate-500">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
                
                {/* Progress bar */}
                {uploading && uploadProgress[file.name] !== undefined && (
                  <div className="mt-2 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 transition-all duration-200"
                      style={{ width: `${uploadProgress[file.name]}%` }}
                    />
                  </div>
                )}
              </div>
              
              <button
                onClick={() => removeFile(index)}
                className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                disabled={uploading}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          ))}
          
          <div className="p-4">
            <button
              onClick={uploadFiles}
              disabled={uploading || files.length === 0}
              className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {uploading ? '上传中...' : `上传 ${files.length} 个文件`}
            </button>
          </div>
        </div>
      )}
      
      {/* Upload Results */}
      {uploadResults.length > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <span className="font-medium text-green-800">
              上传成功 {uploadResults.length} 个文件
            </span>
          </div>
          {uploadResults.map((result, index) => (
            <div key={index} className="text-sm text-green-700 mb-1">
              {result.filename} - {result.topics.join('、')}
            </div>
          ))}
        </div>
      )}
      
      {uploadErrors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <span className="font-medium text-red-800">
              上传失败 {uploadErrors.length} 个文件
            </span>
          </div>
          {uploadErrors.map((error, index) => (
            <div key={index} className="text-sm text-red-700 mb-1">
              {error.filename}: {error.error}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
