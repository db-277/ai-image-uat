// Standard backend API envelope
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
  errorCode?: string;
}

// Machine-readable backend error codes
export type ApiErrorCode =
  | 'INSUFFICIENT_CREDITS'
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'RESOURCE_NOT_FOUND'
  | 'DUPLICATE_RESOURCE'
  | 'FILE_TOO_LARGE'
  | 'AI_SERVICE_ERROR'
  | 'IDEMPOTENCY_CONFLICT'
  | 'RATE_LIMIT_EXCEEDED'
  | 'INTERNAL_ERROR';

export interface ApiError {
  status: number;
  message: string;
  errorCode?: ApiErrorCode;
  fieldErrors?: Record<string, string>;
  timestamp?: string;
}

// User & Auth Types
export interface User {
  id: string;
  email: string;
  fullName: string;
  brandName?: string;
  phone?: string;
  avatarUrl?: string;
  role: 'USER' | 'ADMIN';
  subscriptionPlan?: string;
  creditBalance: number;
  emailVerified: boolean;
  createdAt: string;
  loginSessionId?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
  requiresOtp?: boolean;
}

export interface LoginRequest {
  email: string;
  password?: string;
}

export interface RegisterRequest {
  email: string;
  password?: string;
  fullName: string;
  brandName?: string;
  phone?: string;
}

export interface VerifyOtpRequest {
  email: string;
  otp: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

// Catalog & Taxonomy Types
export type DemographicsCategory = 'WOMEN' | 'MEN' | 'KIDS' | 'UNIVERSAL';

export type ClothingType =
  // Universal / Multi-piece Sets
  | 'PAIR'
  | 'FULL_BODY_SET'
  | 'TOPWEAR'
  | 'BOTTOMWEAR'
  // Women's Ethnic
  | 'SAREE'
  | 'BLOUSE'
  | 'LEHNGA_CHOLI'
  | 'KURTI'
  | 'ANARKALI'
  | 'SALWAR_KAMEEZ'
  | 'SHARARA'
  | 'PALAZZO'
  | 'KAFTAN'
  | 'GOWN'
  // Women's Western
  | 'DRESS'
  | 'TOP'
  | 'T_SHIRT_WOMEN'
  | 'SHIRT_WOMEN'
  | 'JUMPSUIT'
  | 'SKIRT'
  | 'JEANS_WOMEN'
  | 'TROUSERS_WOMEN'
  | 'CO_ORD_SET'
  // Men's Western & Casual
  | 'SHIRT'
  | 'T_SHIRT'
  | 'POLO'
  | 'HOODIE_SWEATSHIRT'
  | 'JACKET_COAT'
  | 'BLAZER_SUIT'
  | 'JEANS'
  | 'TROUSERS'
  | 'SHORTS'
  | 'TRACKSUIT'
  // Men's Ethnic
  | 'KURTA_MEN'
  | 'SHERWANI'
  | 'NEHRU_JACKET'
  // Kids' Apparel
  | 'KIDS_TSHIRT'
  | 'KIDS_SHIRT'
  | 'KIDS_DRESS'
  | 'KIDS_KURTA'
  | 'KIDS_LEHENGA'
  | 'KIDS_SHORTS'
  | 'ROMPER'
  | 'DUNGAREES';

export interface ApparelCategory {
  id: string;
  name: string;
  code: ClothingType;
  demographic: DemographicsCategory;
  requiredSlots: string[];
  optionalSlots: string[];
}

export type Framing = 'FULL_BODY' | 'UPPER_BODY' | 'CLOSE_UP';

export interface PoseResponse {
  id: string;
  name: string;
  thumbnailUrl: string;
  framing: Framing;
  active: boolean;
}

export interface StyleResponse {
  id: string;
  name: string;
  thumbnailUrl: string;
  lightingType?: string;
  active: boolean;
}

export interface BackgroundResponse {
  id: string;
  name: string;
  thumbnailUrl: string;
  category?: string;
  isCustom?: boolean;
  active: boolean;
}

// Model & Casting Types
export interface ModelResponse {
  id: string;
  name: string;
  thumbnailUrl: string;
  gender: 'FEMALE' | 'MALE';
  ethnicity: string;
  descriptor?: string;
  isDemo: boolean;
  isCustom: boolean;
  createdAt?: string;
}

export interface GenerateModelRequest {
  name: string;
  gender: 'FEMALE' | 'MALE';
  ethnicity: string;
  ageGroup?: string;
  prompt: string;
}

// Pricing & AI Model Config Types
export type AiModelTier = 'BEST_QUALITY' | 'BALANCED' | 'FAST';

export interface ResolutionRate {
  resolution: '1K' | '2K' | '4K';
  pixelDimensions: string;
  creditsRequired: number;
}

export interface AiModelConfig {
  id: string;
  name: string;
  code: string;
  tier: AiModelTier;
  speedRating: string;
  latencyEstimate: string;
  rates: ResolutionRate[];
}

export interface PricingConfigResponse {
  currency: string;
  minimumResolution: string;
  aiModels: AiModelConfig[];
}

// Generation Types
export type GenerationStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface GarmentSlotInput {
  slotName: string;
  imageUrl: string;
}

export interface GenerateRequest {
  clothingType: ClothingType;
  modelId: string;
  poseId?: string;
  styleId?: string;
  backgroundId?: string;
  aiModelId?: string;
  resolution: '1K' | '2K' | '4K';
  aspectRatio: '9:16' | '1:1' | '4:5' | '3:4';
  numberOfImages: number;
  artDirectionPrompt?: string;
  garments: Record<string, string>; // slotName -> imageUrl
}

export interface GenerationResponse {
  id: string;
  status: GenerationStatus;
  clothingType: ClothingType;
  modelId: string;
  generatedImageUrl?: string;
  generatedImageUrls: string[];
  creditsUsed: number;
  errorMessage?: string;
  favorite: boolean;
  totalGenerationTimeMs?: number;
  createdAt: string;
  completedAt?: string;
}

// History & Pagination Types
export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

// Credits & Plans Types
export interface CreditResponse {
  balance: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
}

export type TransactionType =
  | 'CREDIT_PURCHASE'
  | 'SIGNUP_BONUS'
  | 'GENERATION_DEDUCTION'
  | 'ADMIN_ADJUSTMENT'
  | 'SUBSCRIPTION_GRANT'
  | 'REFUND';

export interface CreditTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

export interface PlanResponse {
  id: string;
  name: string;
  code: string;
  subtitle: string;
  badge?: string;
  price: number;
  gstPercentage: number;
  currency: string;
  credits: number;
  features: string[];
}

export interface OrderResponse {
  purchaseId: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
  razorpayKeyId: string;
}

export interface VerifyPaymentRequest {
  purchaseId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}
