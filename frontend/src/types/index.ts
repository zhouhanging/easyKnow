// Material types
export interface Material {
  material_id: string;
  filename: string;
  file_type: string;
  upload_time: string;
  file_size: number;
  text_length?: number;
  topics: string[];
  domain: string;
  status: 'parsed' | 'processed';
  knowledge_points_count?: number;
}

// Knowledge point types
export interface KnowledgePoint {
  id: string;
  material_id: string;
  title: string;
  content: string;
  related_points: string[];
  difficulty: '简单' | '中等' | '困难';
}

// Explanation types
export type ExplanationMode = 'ultra_simple' | 'simple' | 'concise' | 'detailed';
export type ExplanationFormat = 'paragraph' | 'bullet';

export interface ExplanationRequest {
  material_id: string;
  knowledge_point?: string;
  format: ExplanationFormat;
}

export interface ExplanationResponse {
  success: boolean;
  explanation: string;
  format: ExplanationFormat;
  mode: ExplanationMode;
  target_point?: string;
}

// Route types
export interface TestQuestion {
  question_id: string;
  question: string;
  options: string[];
  answer: string;
}

export interface TestResult {
  success: boolean;
  score: number;
  level: 'zero' | 'basic' | 'experienced';
  explanation_mode: ExplanationMode;
  message: string;
}

export interface RouteStage {
  name: string;
  duration: string;
  content: string;
  key_points: string[];
  tests: {
    question: string;
    options: string[];
    answer: string;
  }[];
}

export interface LearningRoute {
  stages: RouteStage[];
  total_duration: string;
  difficulty_adjusted?: string;
}

// User profile types
export interface UserProfile {
  user_id: string;
  age?: number;
  level?: 'zero' | 'basic' | 'experienced';
  test_score?: number;
}

// Feedback types
export type FeedbackType = 'understandable' | 'practical' | 'clear';

export interface FeedbackRequest {
  material_id: string;
  feedback_type: FeedbackType;
  explanation_mode: ExplanationMode;
  route_id?: string;
}

// API response types
export interface UploadResponse {
  success: boolean;
  material_id: string;
  filename: string;
  preview: string;
  topics: string[];
  domain: string;
  text_length: number;
}

export interface BatchUploadResponse {
  success_count: number;
  error_count: number;
  results: UploadResponse[];
  errors: { filename: string; error: string }[];
}

export interface ProcessResponse {
  success: boolean;
  material_id: string;
  knowledge_points_count: number;
  knowledge_points: KnowledgePoint[];
}
