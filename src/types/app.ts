import { DeveloperId, Developer, getDeveloper } from '../data/developers';

export type { DeveloperId, Developer };
export { getDeveloper };

export type PropertyType = 'departamento' | 'casa' | 'parcela' | 'terreno';

/**
 * Sistema unificado de importancia por toques de BciHome (progresión ascendente):
 * - none: 0 o 4 toques / neutro (peso 35/100)
 * - descartar: 1 toque / rojo #ED0C19 (peso 1/100)
 * - opcional: 2 toques / azul #2772CC (peso 70/100)
 * - ideal: 3 toques / naranjo #FF8133 (peso 100/100)
 */
export type PreferenceImportance = 'none' | 'opcional' | 'ideal' | 'descartar';

/** Valores heredados de versiones anteriores para migración segura */
export type LegacyPreferencePriority =
  | 'indispensable'
  | 'preferible'
  | 'imprescindible'
  | 'me_gustaria'
  | 'extra';

/**
 * Alias de compatibilidad que acepta tanto el nuevo modelo `PreferenceImportance`
 * como valores heredados durante la migración progresiva de etapas.
 */
export type PreferencePriority = PreferenceImportance | LegacyPreferencePriority;

export type PreferenceCategory =
  | 'ubicacion'
  | 'tipo'
  | 'conectividad'
  | 'interior'
  | 'exterior';

export interface PreferenceTag {
  id: string;
  label: string;
  category: PreferenceCategory;
  priority: PreferenceImportance;
  isCustom?: boolean;
}

export interface HousingArchetype {
  propertyType: PropertyType | null;
  region: string;
  communes: string[];
  bedrooms: number | null;
  bathrooms: number | null;
  tags: PreferenceTag[];
  /** Si el usuario seleccionó una propiedad específica de HomeMarket como meta */
  targetPropertyId?: string | null;
  /** Título personalizado si se eligió una propiedad específica */
  targetPropertyTitle?: string | null;
  /** Precio en UF de la propiedad específica seleccionada */
  customEstimatedPriceUF?: number | null;
  /** Indica si el usuario ya guardó formalmente su arquetipo al menos una vez */
  isSaved: boolean;
}

export interface ActiveTargetProperty {
  id: string;
  title: string;
  developerId: DeveloperId;
  developerName: string;
  commune: string;
  neighborhood: string;
  image: string;
  propertyType: PropertyType;
  priceUF: number;
  downPaymentPercent: number;
  downPaymentUF: number;
  isFogaesEligible: boolean;
}

export type MonthlySavingsTier =
  | 'too_low'
  | 'balanced'
  | 'too_high'
  | 'exceeds_income';

export interface MonthlySavingsAssessment {
  tier: MonthlySavingsTier;
  monthlyGoalCLP: number;
  monthlyIncomeCLP: number;
  monthlyExpensesCLP: number;
  availableMarginCLP: number;
  remainingAfterSavingsCLP: number;
  incomeRatioPercent: number;
  recommendedCLP: number;
  canConfirm: boolean;
  headline: string;
  message: string;
}

export interface SimulatedMovement {
  id: string;
  date: string;
  description: string;
  amountCLP: number;
  type: 'credit' | 'debit';
  category: string;
}

export interface DepositRecord {
  id: string;
  amountCLP: number;
  dateLabel: string;
  note: string;
}

export type EventCategory = 'positive' | 'negative';
export type EventType = 'income' | 'expense';
export type EventFrequency = 'once' | 'recurring';

export interface FinancialEvent {
  id: string;
  title: string;
  category: EventCategory;
  type: EventType;
  frequency: EventFrequency;
  amountCLP: number;
  /** 0 = ocurre inmediatamente (mes actual), >0 = ocurre en N meses hacia adelante */
  effectiveMonthOffset: number;
  dateLabel: string;
  description?: string;
  createdAt: string;
}

export interface PropertyImage {
  url: string;
  label: string;
}

export interface PropertyListing {
  id: string;
  developerId: DeveloperId;
  title: string;
  propertyType: PropertyType;
  region: string;
  commune: string;
  neighborhood: string;
  bedrooms: number;
  bathrooms: number;
  surface: number;
  priceUF: number;
  downPaymentPercent: number;
  downPaymentUF: number;
  estimatedDividendUF: number;
  rentEstimateUF: number;
  /** URL de portada principal (igual a images[0].url) */
  image: string;
  /** Alias canónico de portada principal (igual a images[0].url) */
  imageUrl: string;
  /** Múltiples fotografías etiquetadas por ambiente */
  images: PropertyImage[];
  /** Arreglo plano de URLs derivado de images[] para retrocompatibilidad */
  gallery: string[];
  features: string[];
  connectivity: string[];
  description: string;
}

export type PropertyFinancialStatus = 'available' | 'close' | 'needs_more';

export interface MatchBreakdownItem {
  id: string;
  label: string;
  category: PreferenceCategory | 'dormitorios' | 'banos';
  importance: PreferenceImportance;
  matched: boolean;
  impact: 'positive' | 'neutral' | 'negative';
  reason: string;
  /** Puntaje numérico asignado a este criterio (0–100) cuando aplica */
  score?: number;
  /** Distancia geográfica mínima en km respecto al sector preferente (solo categoría 'ubicacion') */
  distanceKm?: number;
  /** Indica si la propiedad pertenece a otra región distinta a todas las ubicaciones preferentes */
  isDifferentRegion?: boolean;
  /** Nombre del sector preferente más cercano tomado como referencia */
  referenceLocation?: string;
  /** Región normalizada de la propiedad para mostrar en alertas regionales */
  propertyRegion?: string;
}

export interface ScoredProperty {
  property: PropertyListing;
  matchScore: number;
  matchBreakdown: MatchBreakdownItem[];
  matchedReasons: string[];
  missingPreferable: string[];
  downPaymentCLP: number;
  priceCLP: number;
  estimatedDividendCLP: number;
  rentEstimateCLP: number;
  coveragePercent: number;
  remainingForPieCLP: number;
  financialStatus: PropertyFinancialStatus;
}

export interface MortgageApplication {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyType: PropertyType;
  commune: string;
  priceUF: number;
  priceCLP: number;
  downPaymentRequiredUF: number;
  downPaymentRequiredCLP: number;
  downPaymentAvailableCLP: number;
  financedAmountUF: number;
  financedAmountCLP: number;
  estimatedDividendUF: number;
  estimatedDividendCLP: number;
  submittedAt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'agent' | 'user';
  text: string;
  timestamp: string;
  detectedUpdates?: string[];
  suggestions?: string[];
}

export type MainTab = 'inicio' | 'mi-casa' | 'ahorro' | 'homemarket';

export interface FinancialMetrics {
  ufValueCLP: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  baseMonthlySavingCapacity: number;
  monthlySavingCapacity: number;
  currentSavings: number;
  propertyEstimatedPriceUF: number;
  propertyEstimatedPriceCLP: number;
  downPaymentPercentage: number;
  downPaymentTargetUF: number;
  downPaymentTargetCLP: number;
  savingsProgress: number;
  remainingAmount: number;
  estimatedMonthsRemaining: number | null;
  estimatedCompletionDate: string | null;
  futureOneTimeNetAdjustmentCLP: number;
  isGoalReached: boolean;
  isHomeMarketUnlocked: boolean;
  unlockReason: 'progress_85' | 'compatible_property_covered' | 'locked';
}
