import { create } from 'zustand';
import type { Material, UserProfile, ExplanationMode } from '@/types';

interface AppState {
  // User state
  user: UserProfile;
  setUser: (user: Partial<UserProfile>) => void;
  
  // Materials state
  materials: Material[];
  setMaterials: (materials: Material[]) => void;
  addMaterial: (material: Material) => void;
  updateMaterial: (id: string, updates: Partial<Material>) => void;
  removeMaterial: (id: string) => void;
  
  // Current material
  currentMaterial: Material | null;
  setCurrentMaterial: (material: Material | null) => void;
  
  // UI state
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
  error: string | null;
  setError: (error: string | null) => void;
  
  // Explanation mode based on age
  getExplanationMode: () => ExplanationMode;
}

export const useStore = create<AppState>((set, get) => ({
  // User state
  user: {
    user_id: 'default',
    age: undefined,
    level: undefined,
    test_score: undefined,
  },
  
  setUser: (updates) => set((state) => ({
    user: { ...state.user, ...updates }
  })),
  
  // Materials state
  materials: [],
  
  setMaterials: (materials) => set({ materials }),
  
  addMaterial: (material) => set((state) => ({
    materials: [material, ...state.materials]
  })),
  
  updateMaterial: (id, updates) => set((state) => ({
    materials: state.materials.map((m) =>
      m.material_id === id ? { ...m, ...updates } : m
    )
  })),
  
  removeMaterial: (id) => set((state) => ({
    materials: state.materials.filter((m) => m.material_id !== id)
  })),
  
  // Current material
  currentMaterial: null,
  setCurrentMaterial: (material) => set({ currentMaterial: material }),
  
  // UI state
  isLoading: false,
  setLoading: (loading) => set({ isLoading: loading }),
  
  error: null,
  setError: (error) => set({ error }),
  
  // Get explanation mode based on age
  getExplanationMode: () => {
    const { user } = get();
    const age = user.age;
    
    if (!age) return 'concise'; // Default to 18-44 level
    
    if (age < 11) return 'ultra_simple';    // 3-10: 超简洁讲解
    if (age < 18) return 'simple';         // 11-17: 通俗讲解
    if (age < 45) return 'concise';        // 18-44: 精炼讲解
    if (age <= 60) return 'simple';        // 45-60: 通俗讲解
    return 'simple';                        // 60+: 通俗讲解
  },
}));
