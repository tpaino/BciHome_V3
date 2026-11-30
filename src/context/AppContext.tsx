import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActiveTargetProperty,
  ChatMessage,
  DepositRecord,
  FinancialEvent,
  FinancialMetrics,
  getDeveloper,
  HousingArchetype,
  MainTab,
  MortgageApplication,
  PreferenceCategory,
  PreferenceImportance,
  PreferencePriority,
  PreferenceTag,
  PropertyListing,
  PropertyType,
  ScoredProperty,
  SimulatedMovement,
} from '../types/app';
import {
  getArchetypeHeroImage,
  MOCK_PROPERTIES,
} from '../data/mockProperties';
import {
  computeFinancialMetrics,
  cyclePreferenceImportance,
  cyclePropertyTypeInTags,
  DEFAULT_DOWN_PAYMENT_PERCENT,
  DEFAULT_UF_CLP,
  DEFAULT_UNLOCK_THRESHOLD_PERCENT,
  enforceSingleIdealPropertyType,
  filterAndScoreProperties,
  formatCLP,
  normalizePreferenceImportance,
  parsePropertyTypeLabel,
  PROPERTY_TYPE_LABELS,
  shouldTriggerUnlockCelebrationOnDeposit,
  syncArchetypeFromTags,
} from '../utils/financialEngine';

const LEGACY_STORAGE_KEYS = [
  'bci_roadhome_homemarket_v1_state',
  'bci_home_v2_state',
] as const;
const STORAGE_KEY = 'bci_home_v3_state';

export const INITIAL_SIMULATED_MOVEMENTS: SimulatedMovement[] = [
  {
    id: 'mov-1',
    date: '05 nov 2026',
    description: 'Abono automático Cuenta Ahorro Vivienda Bci',
    amountCLP: 600000,
    type: 'credit',
    category: 'Ahorro programado',
  },
  {
    id: 'mov-2',
    date: '30 oct 2026',
    description: 'Remuneración mensual líquida',
    amountCLP: 2500000,
    type: 'credit',
    category: 'Ingresos',
  },
  {
    id: 'mov-3',
    date: '28 oct 2026',
    description: 'Pago arriendo y gastos fijos mensuales',
    amountCLP: 1600000,
    type: 'debit',
    category: 'Gastos fijos',
  },
];

export const INITIAL_ARCHETYPE_TAGS: PreferenceTag[] = [];

export const INITIAL_ARCHETYPE: HousingArchetype = {
  propertyType: null,
  region: '',
  communes: [],
  bedrooms: null,
  bathrooms: null,
  tags: [],
  targetPropertyId: null,
  targetPropertyTitle: null,
  customEstimatedPriceUF: null,
  isSaved: false,
};

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'chat-welcome-1',
    sender: 'agent',
    text: '¡Comencemos! Soy tu asesor virtual de BciHome. ¿En qué tipo de lugar y comuna te imaginas viviendo?',
    timestamp: 'Ahora',
    suggestions: [
      'Me gustaría vivir en Ñuñoa, cerca del metro',
      'Quiero una casa de 3 dormitorios en La Florida con patio opcional',
      'Busco un departamento de 2 dormitorios y 2 baños ideal',
    ],
  },
];

interface PersistedState {
  isBciConnected: boolean;
  hasConfiguredMonthlySavings: boolean;
  hasCompletedOnboarding: boolean;
  hasCompletedInitialArchetype: boolean;
  activeTab: MainTab;
  builderMode: 'choice' | 'chat' | 'tags';
  baseMonthlyIncome: number;
  baseMonthlyExpenses: number;
  baseMonthlySavingCapacity: number;
  monthlySavingsGoalCLP: number;
  initialSavings: number;
  ufValueCLP: number;
  downPaymentPercentage: number;
  unlockThresholdPercent: number;
  archetype: HousingArchetype;
  activeTargetProperty: ActiveTargetProperty | null;
  deposits: DepositRecord[];
  events: FinancialEvent[];
  chatMessages: ChatMessage[];
  mortgageApplications: MortgageApplication[];
  favoritePropertyIds: string[];
  likedPropertyIds: string[];
  hasSeenUnlockCelebration: boolean;
  hasVisitedExplore: boolean;
  recentLocationSearches: string[];
  customPreferences: string[];
}

export const DEFAULT_PERSISTED_STATE: PersistedState = {
  isBciConnected: false,
  hasConfiguredMonthlySavings: false,
  hasCompletedOnboarding: false,
  hasCompletedInitialArchetype: false,
  activeTab: 'inicio',
  builderMode: 'choice',
  baseMonthlyIncome: 2500000,
  baseMonthlyExpenses: 1600000,
  baseMonthlySavingCapacity: 600000,
  monthlySavingsGoalCLP: 600000,
  initialSavings: 0,
  ufValueCLP: DEFAULT_UF_CLP,
  downPaymentPercentage: DEFAULT_DOWN_PAYMENT_PERCENT,
  unlockThresholdPercent: DEFAULT_UNLOCK_THRESHOLD_PERCENT,
  archetype: INITIAL_ARCHETYPE,
  activeTargetProperty: null,
  deposits: [],
  events: [],
  chatMessages: INITIAL_CHAT_MESSAGES,
  mortgageApplications: [],
  favoritePropertyIds: [],
  likedPropertyIds: [],
  hasSeenUnlockCelebration: false,
  hasVisitedExplore: false,
  recentLocationSearches: [],
  customPreferences: [],
};

/**
 * Migra de forma segura cualquier arquetipo persistido en localStorage
 * (incluyendo prioridades heredadas: imprescindible/indispensable -> ideal,
 * me_gustaria/preferible/extra -> opcional).
 */
export function migratePersistedArchetype(raw: unknown): HousingArchetype {
  if (!raw || typeof raw !== 'object') {
    return INITIAL_ARCHETYPE;
  }
  const obj = raw as Omit<Partial<HousingArchetype>, 'tags'> & {
    tags?: unknown[];
  };
  const baseArch: HousingArchetype = {
    ...INITIAL_ARCHETYPE,
    ...obj,
    isSaved: Boolean(obj.isSaved),
    tags: [],
  };

  if (Array.isArray(obj.tags) && obj.tags.length > 0) {
    const migratedTags: PreferenceTag[] = obj.tags
      .filter(
        (t): t is Record<string, unknown> =>
          t !== null &&
          typeof t === 'object' &&
          typeof (t as Record<string, unknown>).label === 'string'
      )
      .map((t, idx) => ({
        id:
          typeof t.id === 'string' && t.id
            ? t.id
            : `migrated-${idx}-${String(t.label).toLowerCase().replace(/\s+/g, '-')}`,
        label: String(t.label),
        category: (t.category as PreferenceCategory) || 'exterior',
        priority: normalizePreferenceImportance(t.priority),
        isCustom: Boolean(t.isCustom),
      }))
      .filter((t) => t.priority !== 'none');

    return syncArchetypeFromTags(baseArch, migratedTags);
  }

  return INITIAL_ARCHETYPE;
}

/**
 * Calcula una huella determinista de las preferencias de Hogar ideal del usuario.
 * Solo cambia cuando cambian tipos de vivienda, dormitorios/baños, ubicaciones o extras del Paso 3
 * (NO cambia al depositar dinero, registrar imprevistos, dar Me Gusta o cambiar de pestaña).
 */
export function computePreferencesSignature(
  archetype: HousingArchetype
): string {
  const normalizedTags = archetype.tags
    .map((t) => ({
      category: t.category,
      label: t.label.trim().toLowerCase(),
      priority: normalizePreferenceImportance(t.priority),
    }))
    .filter((t) => t.priority !== 'none')
    .map((t) => `${t.category}:${t.label}:${t.priority}`)
    .sort();

  const communes = [...archetype.communes]
    .map((c) => c.trim().toLowerCase())
    .sort();

  return JSON.stringify({
    propertyType: archetype.propertyType ?? '',
    region: archetype.region.trim().toLowerCase(),
    communes,
    bedrooms: archetype.bedrooms ?? null,
    bathrooms: archetype.bathrooms ?? null,
    tags: normalizedTags,
  });
}

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

interface AppContextValue extends PersistedState {
  metrics: FinancialMetrics;
  compatibleProperties: ScoredProperty[];
  toast: ToastNotification | null;
  dismissToast: () => void;
  showToast: (
    title: string,
    message: string,
    tone?: ToastNotification['tone']
  ) => void;
  isCelebrationModalOpen: boolean;
  closeCelebrationModal: () => void;
  openCelebrationModal: () => void;
  goToExploreFromCelebration: () => void;
  markExploreVisited: () => void;
  connectBciAccount: () => void;
  confirmMonthlySavingsSetup: (amountCLP: number) => void;
  updateMonthlySavingsGoal: (amountCLP: number) => void;
  setActiveTab: (tab: MainTab) => void;
  setBuilderMode: (mode: 'choice' | 'chat' | 'tags') => void;
  updateArchetypeTags: (tags: PreferenceTag[]) => void;
  toggleTag: (
    label: string,
    category: PreferenceCategory,
    defaultPriority?: PreferencePriority,
    isCustom?: boolean
  ) => void;
  setTagPriority: (
    label: string,
    category: PreferenceCategory,
    priority: PreferencePriority
  ) => void;
  cycleTagState: (
    label: string,
    category: PreferenceCategory,
    isCustom?: boolean
  ) => void;
  cyclePropertyTypeState: (type: PropertyType) => void;
  addRecentLocationSearch: (locationName: string) => void;
  addCustomPreference: (label: string) => void;
  clearAllTags: () => void;
  changeTagPriority: (tagId: string, priority: PreferencePriority) => void;
  removeTag: (tagId: string) => void;
  setPropertyTypePreference: (type: PropertyType) => void;
  saveArchetypeAsGoal: (customArchetype?: HousingArchetype) => void;
  addChatMessage: (
    msg: ChatMessage,
    updatedArchetype?: HousingArchetype
  ) => void;
  addDeposit: (amountCLP: number, note?: string) => void;
  addFinancialEvent: (event: Omit<FinancialEvent, 'id' | 'createdAt'>) => void;
  removeFinancialEvent: (eventId: string) => void;
  selectPropertyAsNewGoal: (
    property: PropertyListing,
    options?: { navigateToSavings?: boolean }
  ) => void;
  clearActiveTargetProperty: () => void;
  toggleFavoriteProperty: (propertyId: string) => void;
  toggleLikeProperty: (propertyId: string) => void;
  focusedPropertyId: string | null;
  setFocusedPropertyId: (propertyId: string | null) => void;
  openPropertyInHomeMarket: (propertyId: string) => void;
  /** Estado de sesión persistido para retomar posición exacta en HomeMarket */
  preferencesSignature: string;
  homeMarketScrollTop: number;
  lastViewedPropertyId: string | null;
  homeMarketDesktopVisibleCount: number;
  isHomeMarketPreviewOpen: boolean;
  setIsHomeMarketPreviewOpen: (open: boolean) => void;
  homeMarketResetSignal: number;
  getHomeMarketSnapshot: () => {
    scrollTop: number;
    lastViewedPropertyId: string | null;
    desktopVisibleCount: number;
    signature: string;
  };
  saveHomeMarketPosition: (update: {
    scrollTop?: number;
    propertyId?: string | null;
    desktopVisibleCount?: number;
  }) => void;
  triggerHomeMarketReset: () => void;
  submitMortgageSimulation: (property: PropertyListing) => MortgageApplication;
  updateSimulationParameters: (params: {
    baseMonthlyIncome?: number;
    baseMonthlyExpenses?: number;
    baseMonthlySavingCapacity?: number;
    initialSavings?: number;
    ufValueCLP?: number;
    downPaymentPercentage?: number;
    unlockThresholdPercent?: number;
  }) => void;
  resetDemo: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, setState] = useState<PersistedState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_PERSISTED_STATE,
          ...parsed,
          hasConfiguredMonthlySavings:
            typeof parsed.hasConfiguredMonthlySavings === 'boolean'
              ? parsed.hasConfiguredMonthlySavings
              : Boolean(parsed.hasCompletedInitialArchetype || parsed.archetype?.isSaved),
          monthlySavingsGoalCLP:
            typeof parsed.monthlySavingsGoalCLP === 'number' &&
            parsed.monthlySavingsGoalCLP > 0
              ? parsed.monthlySavingsGoalCLP
              : typeof parsed.baseMonthlySavingCapacity === 'number' &&
                parsed.baseMonthlySavingCapacity > 0
              ? parsed.baseMonthlySavingCapacity
              : DEFAULT_PERSISTED_STATE.monthlySavingsGoalCLP,
          hasCompletedInitialArchetype:
            typeof parsed.hasCompletedInitialArchetype === 'boolean'
              ? parsed.hasCompletedInitialArchetype
              : Boolean(parsed.archetype?.isSaved),
          activeTargetProperty: (() => {
            if (
              !parsed.activeTargetProperty ||
              typeof parsed.activeTargetProperty !== 'object'
            ) {
              return null;
            }
            const rawTarget = parsed.activeTargetProperty as ActiveTargetProperty;
            const liveCatalogMatch = MOCK_PROPERTIES.find(
              (p) => p.id === rawTarget.id
            );
            const refreshedImage =
              liveCatalogMatch?.imageUrl ||
              liveCatalogMatch?.image ||
              getArchetypeHeroImage(rawTarget.propertyType);
            return {
              ...rawTarget,
              image: refreshedImage,
            };
          })(),
          hasSeenUnlockCelebration: Boolean(parsed.hasSeenUnlockCelebration),
          hasVisitedExplore: Boolean(parsed.hasVisitedExplore),
          recentLocationSearches: Array.isArray(parsed.recentLocationSearches)
            ? parsed.recentLocationSearches
                .filter((x: unknown): x is string => typeof x === 'string')
                .slice(0, 5)
            : [],
          customPreferences: Array.isArray(parsed.customPreferences)
            ? parsed.customPreferences.filter(
                (x: unknown): x is string => typeof x === 'string'
              )
            : [],
          likedPropertyIds: Array.isArray(parsed.likedPropertyIds)
            ? parsed.likedPropertyIds.filter(
                (x: unknown): x is string => typeof x === 'string'
              )
            : Array.isArray(parsed.favoritePropertyIds)
            ? parsed.favoritePropertyIds.filter(
                (x: unknown): x is string => typeof x === 'string'
              )
            : [],
          favoritePropertyIds: Array.isArray(parsed.likedPropertyIds)
            ? parsed.likedPropertyIds.filter(
                (x: unknown): x is string => typeof x === 'string'
              )
            : Array.isArray(parsed.favoritePropertyIds)
            ? parsed.favoritePropertyIds.filter(
                (x: unknown): x is string => typeof x === 'string'
              )
            : [],
          archetype: migratePersistedArchetype(parsed.archetype),
        };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_PERSISTED_STATE;
  });

  // Notificaciones flotantes superiores desactivadas por diseño (firma preservada para compatibilidad)
  const toast: ToastNotification | null = null;
  const [isCelebrationModalOpen, setIsCelebrationModalOpen] = useState(false);
  const [focusedPropertyId, setFocusedPropertyId] = useState<string | null>(
    null
  );

  // Persistencia de posición en HomeMarket en memoria de sesión (sobrevive al desmontaje al cambiar de pestaña)
  const preferencesSignature = useMemo(
    () => computePreferencesSignature(state.archetype),
    [state.archetype]
  );
  const [homeMarketScrollTop, setHomeMarketScrollTop] = useState(0);
  const [lastViewedPropertyId, setLastViewedPropertyId] = useState<
    string | null
  >(null);
  const [homeMarketDesktopVisibleCount, setHomeMarketDesktopVisibleCount] =
    useState(24);
  const [isHomeMarketPreviewOpen, setIsHomeMarketPreviewOpen] = useState(false);
  const [homeMarketResetSignal, setHomeMarketResetSignal] = useState(0);

  const homeMarketSnapshotRef = useRef<{
    scrollTop: number;
    lastViewedPropertyId: string | null;
    desktopVisibleCount: number;
    signature: string;
  }>({
    scrollTop: 0,
    lastViewedPropertyId: null,
    desktopVisibleCount: 24,
    signature: preferencesSignature,
  });

  // Caso A de reinicio: si cambian las preferencias del arquetipo, reiniciar posición de HomeMarket a la casa #1
  useEffect(() => {
    if (homeMarketSnapshotRef.current.signature !== preferencesSignature) {
      homeMarketSnapshotRef.current = {
        scrollTop: 0,
        lastViewedPropertyId: null,
        desktopVisibleCount: 24,
        signature: preferencesSignature,
      };
      setHomeMarketScrollTop(0);
      setLastViewedPropertyId(null);
      setHomeMarketDesktopVisibleCount(24);
    }
  }, [preferencesSignature]);

  const getHomeMarketSnapshot = useCallback(
    () => ({ ...homeMarketSnapshotRef.current }),
    []
  );

  const saveHomeMarketPosition = useCallback(
    (update: {
      scrollTop?: number;
      propertyId?: string | null;
      desktopVisibleCount?: number;
    }) => {
      if (typeof update.scrollTop === 'number' && Number.isFinite(update.scrollTop)) {
        const safeTop = Math.max(0, Math.round(update.scrollTop));
        homeMarketSnapshotRef.current.scrollTop = safeTop;
        setHomeMarketScrollTop((prev) => (prev === safeTop ? prev : safeTop));
      }
      if (update.propertyId !== undefined) {
        homeMarketSnapshotRef.current.lastViewedPropertyId = update.propertyId;
        setLastViewedPropertyId((prev) =>
          prev === update.propertyId ? prev : update.propertyId ?? null
        );
      }
      if (
        typeof update.desktopVisibleCount === 'number' &&
        update.desktopVisibleCount > 0
      ) {
        homeMarketSnapshotRef.current.desktopVisibleCount =
          update.desktopVisibleCount;
        setHomeMarketDesktopVisibleCount((prev) =>
          prev === update.desktopVisibleCount
            ? prev
            : update.desktopVisibleCount!
        );
      }
      homeMarketSnapshotRef.current.signature = preferencesSignature;
    },
    [preferencesSignature]
  );

  // Caso B de reinicio: re-presionar el botón HomeMarket estando ya en la pestaña
  const triggerHomeMarketReset = useCallback(() => {
    homeMarketSnapshotRef.current = {
      scrollTop: 0,
      lastViewedPropertyId: null,
      desktopVisibleCount: homeMarketSnapshotRef.current.desktopVisibleCount,
      signature: preferencesSignature,
    };
    setHomeMarketScrollTop(0);
    setLastViewedPropertyId(null);
    setHomeMarketResetSignal((prev) => prev + 1);
  }, [preferencesSignature]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const showToast = (
    _title: string,
    _message: string,
    _tone: ToastNotification['tone'] = 'success'
  ) => {
    // No-op: los popups/toasts superiores están desactivados
  };

  const dismissToast = () => {};

  const metrics = useMemo(
    () =>
      computeFinancialMetrics({
        baseMonthlyIncome: state.baseMonthlyIncome,
        baseMonthlyExpenses: state.baseMonthlyExpenses,
        baseMonthlySavingCapacity: state.monthlySavingsGoalCLP,
        initialSavings: state.initialSavings,
        deposits: state.deposits,
        events: state.events,
        archetype: state.archetype,
        activeTargetProperty: state.activeTargetProperty,
        ufValueCLP: state.ufValueCLP,
        downPaymentPercentage: state.downPaymentPercentage,
        unlockThresholdPercent: state.unlockThresholdPercent,
        hasCompletedInitialArchetype: state.hasCompletedInitialArchetype,
      }),
    [
      state.baseMonthlyIncome,
      state.baseMonthlyExpenses,
      state.monthlySavingsGoalCLP,
      state.initialSavings,
      state.deposits,
      state.events,
      state.archetype,
      state.activeTargetProperty,
      state.ufValueCLP,
      state.downPaymentPercentage,
      state.unlockThresholdPercent,
      state.hasCompletedInitialArchetype,
    ]
  );

  // Nota: `UnlockCelebrationModal` NO se dispara por useEffect al editar el arquetipo;
  // se activa exclusivamente en `addDeposit` tras un aporte real que cruza el umbral del 85%.

  const closeCelebrationModal = () => {
    setIsCelebrationModalOpen(false);
    setState((prev) => ({ ...prev, hasSeenUnlockCelebration: true }));
  };

  const openCelebrationModal = () => {
    setIsCelebrationModalOpen(true);
  };

  const goToExploreFromCelebration = () => {
    setIsCelebrationModalOpen(false);
    setState((prev) => ({
      ...prev,
      hasSeenUnlockCelebration: true,
      hasVisitedExplore: true,
      activeTab: 'homemarket',
    }));
  };

  const markExploreVisited = () => {
    setState((prev) =>
      prev.hasVisitedExplore ? prev : { ...prev, hasVisitedExplore: true }
    );
  };

  const compatibleProperties = useMemo(
    () =>
      filterAndScoreProperties(
        state.archetype,
        metrics.currentSavings,
        state.ufValueCLP
      ),
    [state.archetype, metrics.currentSavings, state.ufValueCLP]
  );

  const connectBciAccount = () => {
    setState((prev) => ({
      ...prev,
      isBciConnected: true,
      activeTab: 'mi-casa',
    }));
    showToast(
      'Conexión Bci completada',
      'Cargamos tu perfil financiero demostrativo. Ahora definamos tu hogar ideal.',
      'success'
    );
  };

  const confirmMonthlySavingsSetup = (amountCLP: number) => {
    if (!Number.isFinite(amountCLP) || amountCLP <= 0) return;
    const safeAmount = Math.max(1, Math.round(amountCLP));
    setState((prev) => ({
      ...prev,
      monthlySavingsGoalCLP: safeAmount,
      baseMonthlySavingCapacity: safeAmount,
      hasConfiguredMonthlySavings: true,
      activeTab: 'mi-casa',
    }));
  };

  const updateMonthlySavingsGoal = (amountCLP: number) => {
    if (!Number.isFinite(amountCLP) || amountCLP <= 0) return;
    const safeAmount = Math.max(1, Math.round(amountCLP));
    setState((prev) => ({
      ...prev,
      monthlySavingsGoalCLP: safeAmount,
      baseMonthlySavingCapacity: safeAmount,
      hasConfiguredMonthlySavings: true,
    }));
  };

  const setActiveTab = (tab: MainTab) => {
    setState((prev) => {
      if (tab === 'homemarket') {
        return { ...prev, activeTab: tab, hasVisitedExplore: true };
      }
      return { ...prev, activeTab: tab };
    });
  };

  const setBuilderMode = (mode: 'choice' | 'chat' | 'tags') => {
    setState((prev) => ({ ...prev, builderMode: mode }));
  };

  const updateArchetypeTags = (tags: PreferenceTag[]) => {
    setState((prev) => ({
      ...prev,
      archetype: syncArchetypeFromTags(
        {
          ...prev.archetype,
          targetPropertyId: null,
          targetPropertyTitle: null,
          customEstimatedPriceUF: null,
        },
        tags
      ),
    }));
  };

  const setPropertyTypePreference = (type: PropertyType) => {
    const withoutThis = state.archetype.tags.filter(
      (t) => !(t.category === 'tipo' && parsePropertyTypeLabel(t.label) === type)
    );
    const nextTags = enforceSingleIdealPropertyType(
      [
        {
          id: `tipo-${type}`,
          label: PROPERTY_TYPE_LABELS[type],
          category: 'tipo',
          priority: 'ideal',
        },
        ...withoutThis,
      ],
      type
    );
    updateArchetypeTags(nextTags);
  };

  const cyclePropertyTypeState = (type: PropertyType) => {
    const nextTags = cyclePropertyTypeInTags(state.archetype.tags, type);
    updateArchetypeTags(nextTags);
  };

  const addRecentLocationSearch = (locationName: string) => {
    const clean = locationName.trim();
    if (!clean) return;
    setState((prev) => {
      const deduped = prev.recentLocationSearches.filter(
        (item) => item.toLowerCase() !== clean.toLowerCase()
      );
      return {
        ...prev,
        recentLocationSearches: [clean, ...deduped].slice(0, 5),
      };
    });
  };

  const addCustomPreference = (label: string) => {
    const clean = label.trim();
    if (clean.length < 2) return;
    setState((prev) => {
      const existsInCustom = prev.customPreferences.some(
        (p) => p.toLowerCase() === clean.toLowerCase()
      );
      const nextCustom = existsInCustom
        ? prev.customPreferences
        : [clean, ...prev.customPreferences];

      const existsInTags = prev.archetype.tags.some(
        (t) => t.label.toLowerCase() === clean.toLowerCase()
      );
      const nextTags: PreferenceTag[] = existsInTags
        ? prev.archetype.tags
        : [
            ...prev.archetype.tags,
            {
              id: `custom-${clean.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
              label: clean,
              category: 'exterior',
              priority: 'opcional',
              isCustom: true,
            },
          ];

      return {
        ...prev,
        customPreferences: nextCustom,
        archetype: syncArchetypeFromTags(
          {
            ...prev.archetype,
            targetPropertyId: null,
            targetPropertyTitle: null,
            customEstimatedPriceUF: null,
          },
          nextTags
        ),
      };
    });
  };

  const toggleTag = (
    label: string,
    category: PreferenceCategory,
    defaultPriority: PreferencePriority = 'opcional',
    isCustom = false
  ) => {
    const normalized = normalizePreferenceImportance(defaultPriority);
    const existing = state.archetype.tags.find(
      (t) => t.label.toLowerCase() === label.toLowerCase()
    );

    if (existing) {
      const next = state.archetype.tags.filter((t) => t.id !== existing.id);
      updateArchetypeTags(next);
      return;
    }

    let baseTags = [...state.archetype.tags];

    if (label.toLowerCase().includes('dormitorio')) {
      baseTags = baseTags.filter(
        (t) => !t.label.toLowerCase().includes('dormitorio')
      );
    } else if (label.toLowerCase().includes('baño')) {
      baseTags = baseTags.filter((t) => !t.label.toLowerCase().includes('baño'));
    }

    const effectivePriority: PreferenceImportance =
      normalized === 'none' ? 'opcional' : normalized;

    const newTag: PreferenceTag = {
      id: `${category}-${label.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
      label,
      category,
      priority: effectivePriority,
      isCustom,
    };

    const next = [...baseTags, newTag];
    if (category === 'tipo' && effectivePriority === 'ideal') {
      const pt = parsePropertyTypeLabel(label);
      updateArchetypeTags(
        pt ? enforceSingleIdealPropertyType(next, pt) : next
      );
      return;
    }

    updateArchetypeTags(next);
  };

  const setTagPriority = (
    label: string,
    category: PreferenceCategory,
    priority: PreferencePriority
  ) => {
    const normalized = normalizePreferenceImportance(priority);
    const existing = state.archetype.tags.find(
      (t) => t.label.toLowerCase() === label.toLowerCase()
    );

    if (normalized === 'none') {
      if (existing) {
        updateArchetypeTags(
          state.archetype.tags.filter((t) => t.id !== existing.id)
        );
      }
      return;
    }

    let next: PreferenceTag[];
    if (existing) {
      next = state.archetype.tags.map((t) =>
        t.id === existing.id ? { ...t, priority: normalized } : t
      );
    } else {
      const newTag: PreferenceTag = {
        id: `${category}-${label.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
        label,
        category,
        priority: normalized,
      };
      next = [...state.archetype.tags, newTag];
    }

    if (category === 'tipo' && normalized === 'ideal') {
      const pt = parsePropertyTypeLabel(label);
      updateArchetypeTags(
        pt ? enforceSingleIdealPropertyType(next, pt) : next
      );
      return;
    }

    updateArchetypeTags(next);
  };

  /**
   * Ciclo de 4 toques unificado (progresión ascendente):
   * 0 (none) -> 1 (descartar, rojo) -> 2 (opcional, azul) -> 3 (ideal, naranjo) -> 0 (none).
   */
  const cycleTagState = (
    label: string,
    category: PreferenceCategory,
    isCustom = false
  ) => {
    if (category === 'tipo') {
      const pt = parsePropertyTypeLabel(label);
      if (pt) {
        cyclePropertyTypeState(pt);
        return;
      }
    }

    const existing = state.archetype.tags.find(
      (t) => t.label.toLowerCase() === label.toLowerCase()
    );
    const currentImp: PreferenceImportance = existing
      ? normalizePreferenceImportance(existing.priority)
      : 'none';
    const nextImp = cyclePreferenceImportance(currentImp);

    if (nextImp === 'none') {
      if (existing) {
        updateArchetypeTags(
          state.archetype.tags.filter((t) => t.id !== existing.id)
        );
      }
      return;
    }

    if (existing) {
      updateArchetypeTags(
        state.archetype.tags.map((t) =>
          t.id === existing.id ? { ...t, priority: nextImp } : t
        )
      );
      return;
    }

    let baseTags = [...state.archetype.tags];
    if (label.toLowerCase().includes('dormitorio')) {
      baseTags = baseTags.filter(
        (t) => !t.label.toLowerCase().includes('dormitorio')
      );
    } else if (label.toLowerCase().includes('baño')) {
      baseTags = baseTags.filter((t) => !t.label.toLowerCase().includes('baño'));
    }

    const newTag: PreferenceTag = {
      id: `${category}-${label.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
      label,
      category,
      priority: nextImp,
      isCustom,
    };

    updateArchetypeTags([...baseTags, newTag]);
  };

  const clearAllTags = () => {
    updateArchetypeTags([]);
  };

  const changeTagPriority = (tagId: string, priority: PreferencePriority) => {
    const normalized = normalizePreferenceImportance(priority);
    if (normalized === 'none') {
      updateArchetypeTags(state.archetype.tags.filter((t) => t.id !== tagId));
      return;
    }
    const targetTag = state.archetype.tags.find((t) => t.id === tagId);
    const nextTags = state.archetype.tags.map((t) =>
      t.id === tagId ? { ...t, priority: normalized } : t
    );
    if (targetTag?.category === 'tipo' && normalized === 'ideal') {
      const pt = parsePropertyTypeLabel(targetTag.label);
      updateArchetypeTags(
        pt ? enforceSingleIdealPropertyType(nextTags, pt) : nextTags
      );
      return;
    }
    updateArchetypeTags(nextTags);
  };

  const removeTag = (tagId: string) => {
    const nextTags = state.archetype.tags.filter((t) => t.id !== tagId);
    updateArchetypeTags(nextTags);
  };

  const saveArchetypeAsGoal = (customArchetype?: HousingArchetype) => {
    setState((prev) => {
      const targetArch = customArchetype ?? prev.archetype;
      return {
        ...prev,
        hasCompletedOnboarding: true,
        hasCompletedInitialArchetype: true,
        activeTab: 'ahorro',
        archetype: {
          ...targetArch,
          isSaved: true,
        },
      };
    });
    showToast(
      '¡Hogar ideal guardado!',
      'Calculamos tu pie estimado y tu ruta de ahorro manteniendo intacto tu ahorro acumulado.',
      'success'
    );
  };

  const addChatMessage = (
    msg: ChatMessage,
    updatedArchetype?: HousingArchetype
  ) => {
    setState((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, msg],
      archetype: updatedArchetype ?? prev.archetype,
    }));
  };

  const addDeposit = (
    amountCLP: number,
    note = 'Depósito simulado en Ahorro Vivienda'
  ) => {
    if (!Number.isFinite(amountCLP) || amountCLP <= 0) return;

    const previousMetrics = metrics;
    const newRecord: DepositRecord = {
      id: `dep-${Date.now()}`,
      amountCLP: Math.round(amountCLP),
      dateLabel: 'Hoy · Simulación',
      note,
    };

    const nextMetrics = computeFinancialMetrics({
      baseMonthlyIncome: state.baseMonthlyIncome,
      baseMonthlyExpenses: state.baseMonthlyExpenses,
      baseMonthlySavingCapacity: state.monthlySavingsGoalCLP,
      initialSavings: state.initialSavings,
      deposits: [newRecord, ...state.deposits],
      events: state.events,
      archetype: state.archetype,
      activeTargetProperty: state.activeTargetProperty,
      ufValueCLP: state.ufValueCLP,
      downPaymentPercentage: state.downPaymentPercentage,
      unlockThresholdPercent: state.unlockThresholdPercent,
      hasCompletedInitialArchetype: state.hasCompletedInitialArchetype,
    });

    setState((prev) => ({
      ...prev,
      deposits: [newRecord, ...prev.deposits],
    }));

    if (
      shouldTriggerUnlockCelebrationOnDeposit({
        hasCompletedInitialArchetype: state.hasCompletedInitialArchetype,
        hasSeenUnlockCelebration: state.hasSeenUnlockCelebration,
        previousMetrics,
        nextMetrics,
        unlockThresholdPercent: state.unlockThresholdPercent,
      })
    ) {
      setIsCelebrationModalOpen(true);
    } else {
      showToast(
        `¡Excelente! Sumaste ${formatCLP(amountCLP)} a tu ahorro`,
        `Tu ahorro acumulado subió a ${formatCLP(nextMetrics.currentSavings)} (${nextMetrics.savingsProgress}% del pie).`,
        'success'
      );
    }
  };

  const addFinancialEvent = (
    eventInput: Omit<FinancialEvent, 'id' | 'createdAt'>
  ) => {
    if (!Number.isFinite(eventInput.amountCLP) || eventInput.amountCLP <= 0) {
      return;
    }

    const newEvent: FinancialEvent = {
      ...eventInput,
      id: `evt-${Date.now()}`,
      createdAt: 'Registrado en simulación',
    };

    setState((prev) => ({
      ...prev,
      events: [newEvent, ...prev.events],
    }));

    if (eventInput.category === 'positive') {
      showToast(
        '¡Buenas noticias!',
        eventInput.frequency === 'recurring'
          ? 'Tu capacidad de ahorro estimada aumentó. Ahora podrías alcanzar tu pie antes de lo previsto.'
          : 'Este aporte positivo impulsa directamente tu avance hacia el pie.',
        'success'
      );
    } else {
      showToast(
        'Ruta adaptada con anticipación',
        eventInput.effectiveMonthOffset > 0
          ? 'Consideramos este compromiso futuro en los meses correspondientes sin descontar tu saldo de hoy.'
          : 'Este gasto modifica temporalmente tu ruta. Ajustamos la proyección para que puedas visualizar cómo recuperar tu objetivo.',
        'info'
      );
    }
  };

  const removeFinancialEvent = (eventId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== eventId),
    }));
    showToast(
      'Escenario revertido',
      'Eliminamos el evento simulado y recalculamos tu ruta original.',
      'info'
    );
  };

  const selectPropertyAsNewGoal = (
    property: PropertyListing,
    options?: { navigateToSavings?: boolean }
  ) => {
    const shouldNavigate = options?.navigateToSavings ?? true;
    setState((prev) => {
      const filteredTags = prev.archetype.tags.filter(
        (t) =>
          t.category !== 'tipo' &&
          t.category !== 'ubicacion' &&
          !t.label.toLowerCase().includes('dormitorio') &&
          !t.label.toLowerCase().includes('baño')
      );

      const updatedTags: PreferenceTag[] = [
        {
          id: `tipo-${property.propertyType}`,
          label: PROPERTY_TYPE_LABELS[property.propertyType],
          category: 'tipo',
          priority: 'ideal',
        },
        {
          id: `ubicacion-${property.region.toLowerCase().replace(/\s+/g, '-')}`,
          label: property.region,
          category: 'ubicacion',
          priority: 'ideal',
        },
        {
          id: `ubicacion-${property.commune.toLowerCase().replace(/\s+/g, '-')}`,
          label: property.commune,
          category: 'ubicacion',
          priority: 'ideal',
        },
        ...(property.bedrooms > 0
          ? [
              {
                id: `interior-${property.bedrooms}-dormitorios`,
                label:
                  property.bedrooms >= 4
                    ? '4 o más dormitorios'
                    : `${property.bedrooms} ${
                        property.bedrooms === 1 ? 'dormitorio' : 'dormitorios'
                      }`,
                category: 'interior' as const,
                priority: 'ideal' as const,
              },
            ]
          : []),
        ...(property.bathrooms > 0
          ? [
              {
                id: `interior-${property.bathrooms}-banos`,
                label:
                  property.bathrooms >= 3
                    ? '3 o más baños'
                    : `${property.bathrooms} ${
                        property.bathrooms === 1 ? 'baño' : 'baños'
                      }`,
                category: 'interior' as const,
                priority: 'ideal' as const,
              },
            ]
          : []),
        ...filteredTags,
      ];

      const synced = syncArchetypeFromTags(
        {
          ...prev.archetype,
          targetPropertyId: property.id,
          targetPropertyTitle: property.title,
          customEstimatedPriceUF: property.priceUF,
          isSaved: true,
        },
        updatedTags
      );

      const dev = getDeveloper(property.developerId);
      const isFogaesEligible =
        (property.propertyType === 'departamento' ||
          property.propertyType === 'casa') &&
        property.priceUF <= 4500;

      const nextActiveTarget: ActiveTargetProperty = {
        id: property.id,
        title: property.title,
        developerId: property.developerId,
        developerName: dev.name,
        commune: property.commune,
        neighborhood: property.neighborhood,
        image: property.imageUrl || property.image,
        propertyType: property.propertyType,
        priceUF: property.priceUF,
        downPaymentPercent: property.downPaymentPercent,
        downPaymentUF: property.downPaymentUF,
        isFogaesEligible,
      };

      return {
        ...prev,
        hasCompletedInitialArchetype: true,
        activeTab: shouldNavigate ? 'ahorro' : prev.activeTab,
        archetype: synced,
        activeTargetProperty: nextActiveTarget,
      };
    });

    showToast(
      'Nueva propiedad objetivo',
      `"${property.title}" (${property.priceUF.toLocaleString('es-CL')} UF) es ahora tu meta en Mi ahorro.`,
      'success'
    );
  };

  const clearActiveTargetProperty = () => {
    setState((prev) => ({
      ...prev,
      activeTargetProperty: null,
      archetype: {
        ...prev.archetype,
        targetPropertyId: null,
        targetPropertyTitle: null,
        customEstimatedPriceUF: null,
      },
    }));
  };

  const toggleLikeProperty = (propertyId: string) => {
    setState((prev) => {
      const current = prev.likedPropertyIds || prev.favoritePropertyIds || [];
      const exists = current.includes(propertyId);
      const next = exists
        ? current.filter((id) => id !== propertyId)
        : [propertyId, ...current];
      return {
        ...prev,
        likedPropertyIds: next,
        favoritePropertyIds: next,
      };
    });
  };

  const toggleFavoriteProperty = (propertyId: string) => {
    toggleLikeProperty(propertyId);
  };

  const openPropertyInHomeMarket = (propertyId: string) => {
    setFocusedPropertyId(propertyId);
    setState((prev) => ({
      ...prev,
      activeTab: 'homemarket',
      hasVisitedExplore: true,
    }));
  };

  const submitMortgageSimulation = (
    property: PropertyListing
  ): MortgageApplication => {
    const priceCLP = property.priceUF * state.ufValueCLP;
    const downPaymentRequiredCLP = property.downPaymentUF * state.ufValueCLP;
    const financedAmountUF = property.priceUF - property.downPaymentUF;
    const financedAmountCLP = financedAmountUF * state.ufValueCLP;
    const estimatedDividendCLP = Math.round(
      property.estimatedDividendUF * state.ufValueCLP
    );

    const app: MortgageApplication = {
      id: `mort-${Date.now()}`,
      propertyId: property.id,
      propertyTitle: property.title,
      propertyType: property.propertyType,
      commune: property.commune,
      priceUF: property.priceUF,
      priceCLP,
      downPaymentRequiredUF: property.downPaymentUF,
      downPaymentRequiredCLP,
      downPaymentAvailableCLP: metrics.currentSavings,
      financedAmountUF,
      financedAmountCLP,
      estimatedDividendUF: property.estimatedDividendUF,
      estimatedDividendCLP,
      submittedAt: 'Hoy · Solicitud demostrativa Bci',
    };

    setState((prev) => ({
      ...prev,
      mortgageApplications: [app, ...prev.mortgageApplications],
    }));

    return app;
  };

  const updateSimulationParameters = (params: {
    baseMonthlyIncome?: number;
    baseMonthlyExpenses?: number;
    baseMonthlySavingCapacity?: number;
    initialSavings?: number;
    ufValueCLP?: number;
    downPaymentPercentage?: number;
    unlockThresholdPercent?: number;
  }) => {
    setState((prev) => ({
      ...prev,
      ...params,
      ...(typeof params.baseMonthlySavingCapacity === 'number'
        ? { monthlySavingsGoalCLP: params.baseMonthlySavingCapacity }
        : {}),
    }));
    showToast(
      'Parámetros actualizados',
      'Se recalcularon las proyecciones con los nuevos supuestos de simulación.',
      'info'
    );
  };

  const resetDemo = () => {
    try {
      for (const legacyKey of LEGACY_STORAGE_KEYS) {
        localStorage.removeItem(legacyKey);
      }
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setIsCelebrationModalOpen(false);
    setFocusedPropertyId(null);
    setIsHomeMarketPreviewOpen(false);
    homeMarketSnapshotRef.current = {
      scrollTop: 0,
      lastViewedPropertyId: null,
      desktopVisibleCount: 24,
      signature: computePreferencesSignature(DEFAULT_PERSISTED_STATE.archetype),
    };
    setHomeMarketScrollTop(0);
    setLastViewedPropertyId(null);
    setHomeMarketDesktopVisibleCount(24);
    setState(DEFAULT_PERSISTED_STATE);
    showToast(
      'Demostración reiniciada',
      'Se restauraron los valores iniciales del prototipo ($0 de ahorro inicial).',
      'info'
    );
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        metrics,
        compatibleProperties,
        toast,
        dismissToast,
        showToast,
        isCelebrationModalOpen,
        closeCelebrationModal,
        openCelebrationModal,
        goToExploreFromCelebration,
        markExploreVisited,
        connectBciAccount,
        confirmMonthlySavingsSetup,
        updateMonthlySavingsGoal,
        setActiveTab,
        setBuilderMode,
        updateArchetypeTags,
        setTagPriority,
        toggleTag,
        cycleTagState,
        cyclePropertyTypeState,
        addRecentLocationSearch,
        addCustomPreference,
        clearAllTags,
        changeTagPriority,
        removeTag,
        setPropertyTypePreference,
        saveArchetypeAsGoal,
        addChatMessage,
        addDeposit,
        addFinancialEvent,
        removeFinancialEvent,
        selectPropertyAsNewGoal,
        clearActiveTargetProperty,
        toggleFavoriteProperty,
        toggleLikeProperty,
        focusedPropertyId,
        setFocusedPropertyId,
        openPropertyInHomeMarket,
        preferencesSignature,
        homeMarketScrollTop,
        lastViewedPropertyId,
        homeMarketDesktopVisibleCount,
        isHomeMarketPreviewOpen,
        setIsHomeMarketPreviewOpen,
        homeMarketResetSignal,
        getHomeMarketSnapshot,
        saveHomeMarketPosition,
        triggerHomeMarketReset,
        submitMortgageSimulation,
        updateSimulationParameters,
        resetDemo,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp debe utilizarse dentro de un AppProvider');
  }
  return ctx;
}
