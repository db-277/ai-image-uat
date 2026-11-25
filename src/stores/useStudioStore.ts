import { create } from 'zustand';
import { ClothingType, DemographicsCategory, Framing } from '../lib/api/types';

interface StudioState {
  demographic: DemographicsCategory;
  clothingType: ClothingType;
  selectedModelId: string;
  selectedPoseId: string | null;
  selectedFraming: Framing;
  selectedStyleId: string | null;
  selectedBackgroundId: string | null;
  selectedAiModelId: string;
  resolution: '1K' | '2K' | '4K';
  aspectRatio: '9:16' | '1:1' | '4:5' | '3:4';
  numberOfImages: number;
  artDirectionPrompt: string;
  garments: Record<string, string>; // slotName -> dataUrl/fileUrl
  isGenerating: boolean;
  activeGenerationId: string | null;
  zoomLevel: number;
  isCompareActive: boolean;
  leftRailCollapsed: boolean;
  rightRailCollapsed: boolean;

  // Actions
  setDemographic: (demo: DemographicsCategory) => void;
  setClothingType: (type: ClothingType) => void;
  setSelectedModelId: (id: string) => void;
  setSelectedPoseId: (id: string | null) => void;
  setSelectedFraming: (framing: Framing) => void;
  setSelectedStyleId: (id: string | null) => void;
  setSelectedBackgroundId: (id: string | null) => void;
  setSelectedAiModelId: (id: string) => void;
  setResolution: (res: '1K' | '2K' | '4K') => void;
  setAspectRatio: (ratio: '9:16' | '1:1' | '4:5' | '3:4') => void;
  setNumberOfImages: (count: number) => void;
  setArtDirectionPrompt: (prompt: string) => void;
  setGarmentSlot: (slotName: string, url: string) => void;
  removeGarmentSlot: (slotName: string) => void;
  clearGarments: () => void;
  setIsGenerating: (generating: boolean, generationId?: string | null) => void;
  setZoomLevel: (zoom: number) => void;
  setIsCompareActive: (active: boolean) => void;
  toggleLeftRail: () => void;
  toggleRightRail: () => void;
  resetStudio: () => void;
}

const initialState = {
  demographic: 'WOMEN' as DemographicsCategory,
  clothingType: 'SAREE' as ClothingType,
  selectedModelId: 'demo-model-1',
  selectedPoseId: null,
  selectedFraming: 'FULL_BODY' as Framing,
  selectedStyleId: null,
  selectedBackgroundId: null,
  selectedAiModelId: 'gemini-2-1',
  resolution: '2K' as const,
  aspectRatio: '4:5' as const,
  numberOfImages: 1,
  artDirectionPrompt: 'Editorial morning sunlight, soft natural drape, high-fashion silk texture.',
  garments: {},
  isGenerating: false,
  activeGenerationId: null,
  zoomLevel: 100,
  isCompareActive: false,
  leftRailCollapsed: false,
  rightRailCollapsed: false,
};

export const useStudioStore = create<StudioState>((set) => ({
  ...initialState,

  setDemographic: (demographic) => set({ demographic }),
  setClothingType: (clothingType) => set({ clothingType, garments: {} }),
  setSelectedModelId: (selectedModelId) => set({ selectedModelId }),
  setSelectedPoseId: (selectedPoseId) => set({ selectedPoseId }),
  setSelectedFraming: (selectedFraming) => set({ selectedFraming }),
  setSelectedStyleId: (selectedStyleId) => set({ selectedStyleId }),
  setSelectedBackgroundId: (selectedBackgroundId) => set({ selectedBackgroundId }),
  setSelectedAiModelId: (selectedAiModelId) => set({ selectedAiModelId }),
  setResolution: (resolution) => set({ resolution }),
  setAspectRatio: (aspectRatio) => set({ aspectRatio }),
  setNumberOfImages: (numberOfImages) => set({ numberOfImages }),
  setArtDirectionPrompt: (artDirectionPrompt) => set({ artDirectionPrompt }),
  setGarmentSlot: (slotName, url) =>
    set((state) => ({
      garments: { ...state.garments, [slotName]: url },
    })),
  removeGarmentSlot: (slotName) =>
    set((state) => {
      const next = { ...state.garments };
      delete next[slotName];
      return { garments: next };
    }),
  clearGarments: () => set({ garments: {} }),
  setIsGenerating: (isGenerating, activeGenerationId = null) =>
    set({ isGenerating, activeGenerationId }),
  setZoomLevel: (zoomLevel) => set({ zoomLevel }),
  setIsCompareActive: (isCompareActive) => set({ isCompareActive }),
  toggleLeftRail: () => set((s) => ({ leftRailCollapsed: !s.leftRailCollapsed })),
  toggleRightRail: () => set((s) => ({ rightRailCollapsed: !s.rightRailCollapsed })),
  resetStudio: () => set({ ...initialState }),
}));
