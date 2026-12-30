export type MaterialCategory =
  | 'Plastic'
  | 'Cardboard'
  | 'Fabric'
  | 'Glass'
  | 'Metal'
  | 'Paper'
  | 'Wood'
  | 'E-Waste'
  | 'Rubber'
  | 'Ceramic'
  | 'Organic'
  | 'Tetra Pak';

export type MaterialCondition = 'Clean' | 'Needs Wash' | 'Cut/Scrap';

export type MaterialUnit = 'items' | 'g' | 'kg' | 'sheets' | 'm';

export type WasteAction = 'Reuse' | 'Repair' | 'Recycle' | 'Compost' | 'Special Disposal';

export type RecyclabilityLevel =
  | 'Widely Recyclable'
  | 'Check Local Drop-Off'
  | 'Compostable'
  | 'Non-Recyclable'
  | 'Hazardous / Special';

export type IdeaActionType = 'Reuse' | 'Repair' | 'Utility' | 'Upcycle';

export type FocusMode = 'all' | 'reuse_repair' | 'upcycle' | 'recycle_prep';

export type ImageKey =
  | 'planter_stand'
  | 'desk_organizer'
  | 'wall_hanging'
  | 'bottle_lamp'
  | 'cable_organizer'
  | 'bird_feeder';

export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Engineering';

export type IdeaStatus = 'saved' | 'in_progress' | 'completed';

export type AppRoute = 'overview' | 'designer' | 'sorter' | 'ideas' | 'saved' | 'donate' | 'community' | 'impact';

export interface MaterialItem {
  id: string;
  name: string;
  category: MaterialCategory;
  quantity: number;
  unit: MaterialUnit;
  condition: MaterialCondition;
  estimatedWeightGrams?: number;
  detectedByAI?: boolean;
}

export interface MaterialDetectionResult {
  itemName: string;
  category: MaterialCategory;
  subType: string;
  resinOrCode: string;
  estimatedWeightGrams: number;
  suggestedQuantity: number;
  condition: MaterialCondition;
  confidence: number;
  bestAction: WasteAction;
  binStream: string;
  recyclability: RecyclabilityLevel;
  prepTip: string;
  prepSteps: string[];
  contaminationWarning: string;
  decompositionYears: string;
  directReuseIdea: string;
  reusabilityNote: string;
  alternatives: Array<{
    itemName: string;
    category: MaterialCategory;
    confidence: number;
  }>;
}

export interface ItemDisposition {
  itemName: string;
  category: MaterialCategory;
  recommendedAction: WasteAction;
  binStream: string;
  resinOrCode: string;
  prepChecklist: string[];
  contaminationNote: string;
  decompositionYears: string;
}

export interface WasteLookupResult {
  itemName: string;
  category: MaterialCategory;
  resinOrCode: string;
  bestAction: WasteAction;
  binStream: string;
  recyclability: RecyclabilityLevel;
  summary: string;
  prepSteps: string[];
  contaminationWarning: string;
  reuseAlternative: string;
  localDropOffTip: string;
  decompositionYears: string;
  estimatedWeightGrams: number;
}

export interface ProjectIdea {
  id: string;
  title: string;
  summary: string;
  purpose: string;
  actionType?: IdeaActionType;
  imageKey: ImageKey;
  difficulty: DifficultyLevel;
  timeMinutes: number;
  matchScore: number;
  utilizationPercent: number;
  estimatedMassGrams: number;
  estimatedCo2Grams: number;
  waterSavedLiters: number;
  whyItRanksHigh: string;
  materialsUsed: string[];
  leftoverNotes: string;
  tools: string[];
  safetyTips: string[];
  steps: string[];
  engineeringNote: string;
  isStarter?: boolean;
}

export interface AddOneMoreHint {
  itemName: string;
  category: MaterialCategory;
  quantity: number;
  unit: string;
  unlocksProject: string;
  benefit: string;
  utilizationBoost: number;
}

export interface SavedIdeaRecord {
  id: string;
  ownerId: string;
  title: string;
  summary: string;
  purpose: string;
  imageKey: ImageKey;
  difficulty: DifficultyLevel;
  timeMinutes: number;
  utilizationPercent: number;
  estimatedMassGrams: number;
  estimatedCo2Grams: number;
  status: IdeaStatus;
  materials: string[];
  tools: string[];
  safetyTips: string[];
  steps: string[];
  engineeringNote: string;
  userNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectHistoryRecord {
  id: string;
  ownerId: string;
  ideaTitle: string;
  purpose: string;
  imageKey: ImageKey;
  difficulty: DifficultyLevel;
  timeMinutes: number;
  utilizationPercent: number;
  reusedItems: string[];
  materialCategories: string[];
  reusedCount: number;
  totalInputCount: number;
  massDivertedGrams: number;
  co2AvoidedGrams: number;
  waterSavedLiters: number;
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface ActiveReport {
  ideaTitle: string;
  purpose: string;
  imageKey: ImageKey;
  difficulty: DifficultyLevel;
  timeMinutes: number;
  utilizationPercent: number;
  reusedItems: Array<{ name: string; category: MaterialCategory; quantityLabel: string; massGrams: number }>;
  leftoverNote: string;
  totalInputCount: number;
  reusedCount: number;
  massDivertedGrams: number;
  co2AvoidedGrams: number;
  waterSavedLiters: number;
}

export type CommunityPostType = 'camp' | 'need' | 'offer';

export type CommunityPostStatus = 'active' | 'closed';

export interface CommunityPost {
  id: string;
  ownerId: string;
  visibility: 'public';
  postType: CommunityPostType;
  title: string;
  description: string;
  locationText: string;
  eventDate: string;
  itemsTags: string[];
  isAnonymous: boolean;
  contactName: string;
  contactPhone: string;
  status: CommunityPostStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
  createdAtMs?: number;
}

export interface UserCommunityProfile {
  ownerId: string;
  displayName: string;
  department?: string;
  contactPhone?: string;
}

