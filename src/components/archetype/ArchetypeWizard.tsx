import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Home,
  Info,
  List,
  MapPin,
  Minus,
  Plus,
  Search,
  Sparkles,
  Star,
  Trees,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewport } from '../../context/ViewportContext';
import { OverlayScrollArea } from '../common/OverlayScrollArea';
import {
  ChileLocation,
  ChileLocationKind,
  findChileLocationByName,
  getLocationAveragePriceUF,
  getShortPropertyTypeLabel,
  NEARBY_LOCATIONS_SIMULATED,
  normalizeSearchText,
  searchChileLocations,
  SIMULATED_USER_GPS_LABEL,
} from '../../data/chileLocations';
import { STEP3_PREFERENCE_CATEGORIES } from '../../data/preferenceVocabulary';
import {
  PreferenceCategory,
  PreferenceImportance,
  PreferenceTag,
  PropertyType,
} from '../../types/app';
import {
  calculateArchetypeEstimatedUF,
  formatCLP,
  formatDurationYearsMonths,
  formatUF,
  getPropertyTypeImportances,
  normalizePreferenceImportance,
} from '../../utils/financialEngine';
import { ActivePropertyHero } from '../common/ActivePropertyHero';
import { ChileLocationsMap, MapFocusTarget } from './ChileLocationsMap';
import { IdealHomeScene } from './IdealHomeScene';

interface ArchetypeWizardProps {
  initialStep?: number;
  onFinish: () => void;
  onCancel?: () => void;
}

const PROPERTY_CARDS: {
  type: PropertyType;
  title: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    type: 'departamento',
    title: 'Departamento',
    description: 'En altura y bien conectado.',
    icon: <Building2 className="w-7 h-7 stroke-[1.75]" aria-hidden="true" />,
  },
  {
    type: 'casa',
    title: 'Casa',
    description: 'Tu espacio propio conectado a tierra.',
    icon: <Home className="w-7 h-7 stroke-[1.75]" aria-hidden="true" />,
  },
  {
    type: 'parcela',
    title: 'Parcela',
    description: 'Terreno amplio en la naturaleza.',
    icon: <Trees className="w-7 h-7 stroke-[1.75]" aria-hidden="true" />,
  },
  {
    type: 'terreno',
    title: 'Terreno vacío',
    description: 'Sitio listo para construir tus sueños.',
    icon: <Trees className="w-7 h-7 stroke-[1.75]" aria-hidden="true" />,
  },
];

const STEP_META: Record<
  1 | 2 | 3,
  { shortTitle: string; heading: string; subtitle: string; progressPct: number }
> = {
  1: {
    shortTitle: '¿Qué buscas?',
    heading: '¿Qué hogar buscas?',
    subtitle: 'Toca 3 veces para definir tu vivienda ideal.',
    progressPct: 33.3,
  },
  2: {
    shortTitle: '¿Dónde?',
    heading: '¿En qué sector?',
    subtitle: 'Elige comunas, barrios o explora en el mapa.',
    progressPct: 66.6,
  },
  3: {
    shortTitle: '¿Qué importa?',
    heading: '¿Qué es importante?',
    subtitle: 'Prioriza extras con 1, 2 o 3 toques.',
    progressPct: 100,
  },
};

/** Ciclo cerrado de 3 estados (progresión ascendente: Descartar -> Opcional -> Ideal -> Descartar) */
function cycleClosedThreeState(
  current: PreferenceImportance
): Exclude<PreferenceImportance, 'none'> {
  switch (current) {
    case 'descartar':
      return 'opcional';
    case 'opcional':
      return 'ideal';
    case 'ideal':
    case 'none':
    default:
      return 'descartar';
  }
}

/** Leyenda interactiva superior de alto contraste (12px mínimo) */
const TapImportanceLegend: React.FC = () => (
  <div
    aria-label="Leyenda de importancia por toques: 1 toque Descartar, 2 toques Opcional, 3 toques Ideal"
    className="w-full rounded-xl bg-white border border-[var(--border-card)] px-2.5 py-2 flex items-center justify-between gap-1.5 shadow-2xs"
  >
    <div className="flex items-center gap-1.5 min-w-0">
      <span
        aria-hidden="true"
        className="w-6 h-6 rounded-full bg-[var(--red-normal)] text-white flex items-center justify-center shrink-0"
      >
        <X className="w-3.5 h-3.5 stroke-[2.8]" />
      </span>
      <div className="bci-micro text-[var(--gray-dark)] leading-tight">
        <span className="block font-semibold text-[var(--gray-semidark)]">1 toque</span>
        <span className="block font-bold">Descartar</span>
      </div>
    </div>

    <div className="flex items-center gap-1.5 min-w-0">
      <span
        aria-hidden="true"
        className="w-6 h-6 rounded-full bg-[var(--blue-normal)] text-white flex items-center justify-center shrink-0"
      >
        <List className="w-3.5 h-3.5 stroke-[2.5]" />
      </span>
      <div className="bci-micro text-[var(--gray-dark)] leading-tight">
        <span className="block font-semibold text-[var(--gray-semidark)]">2 toques</span>
        <span className="block font-bold">Opcional</span>
      </div>
    </div>

    <div className="flex items-center gap-1.5 min-w-0">
      <span
        aria-hidden="true"
        className="w-6 h-6 rounded-full bg-[var(--orange-normal)] text-white flex items-center justify-center shrink-0"
      >
        <Star className="w-3.5 h-3.5 fill-white stroke-white" />
      </span>
      <div className="bci-micro text-[var(--gray-dark)] leading-tight">
        <span className="block font-semibold text-[var(--gray-semidark)]">3 toques</span>
        <span className="block font-bold">Ideal</span>
      </div>
    </div>
  </div>
);

function getImportanceLabel(imp: PreferenceImportance): string {
  switch (imp) {
    case 'opcional':
      return 'Opcional';
    case 'ideal':
      return 'Ideal';
    case 'descartar':
      return 'Descartar';
    default:
      return 'Sin seleccionar';
  }
}

function getChipStyleByImportance(imp: PreferenceImportance): string {
  switch (imp) {
    case 'opcional':
      return 'bg-[var(--blue-normal)] border-[var(--blue-normal)] text-white shadow-2xs';
    case 'ideal':
      return 'bg-[var(--orange-normal)] border-[var(--orange-normal)] text-white shadow-2xs';
    case 'descartar':
      return 'bg-[var(--red-normal)] border-[var(--red-normal)] text-white shadow-2xs';
    default:
      return 'bg-white border-[var(--gray-neutral)] text-[var(--gray-dark)] hover:bg-[var(--gray-light)]';
  }
}

function getSmallStatusPill(imp: PreferenceImportance): {
  label: string;
  className: string;
} | null {
  switch (imp) {
    case 'opcional':
      return {
        label: 'Opcional',
        className: 'bg-[var(--blue-normal)] text-white',
      };
    case 'ideal':
      return {
        label: 'Ideal',
        className: 'bg-[var(--orange-normal)] text-white',
      };
    case 'descartar':
      return {
        label: 'Descartar',
        className: 'bg-[var(--red-normal)] text-white',
      };
    default:
      return null;
  }
}

function inferLocationKind(name: string): ChileLocationKind {
  const found = findChileLocationByName(name);
  if (found) return found.kind;
  const norm = normalizeSearchText(name);
  if (norm.startsWith('region') || norm === 'otra region') return 'Región';
  return 'Comuna';
}

interface LocationChipButtonProps {
  name: string;
  kind: ChileLocationKind;
  importance: PreferenceImportance;
  onTapBody: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onRemove?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

/**
 * Píldora de ubicación (para "Cerca tuyo" y "Búsquedas recientes"):
 * - Si no está seleccionada: tocarla la selecciona como Descartar (1 toque).
 * - Si ya está seleccionada: tocar el cuerpo rota en ciclo cerrado (Descartar -> Opcional -> Ideal -> Descartar)
 *   y muestra el botón "×" explícito para quitarla.
 */
const LocationChipButton: React.FC<LocationChipButtonProps> = ({
  name,
  kind,
  importance,
  onTapBody,
  onRemove,
}) => {
  const isActive = importance !== 'none';
  return (
    <div
      className={`inline-flex items-center rounded-2xl border transition-all overflow-hidden ${getChipStyleByImportance(
        importance
      )}`}
    >
      <button
        type="button"
        onClick={onTapBody}
        aria-pressed={isActive}
        aria-label={`${kind} ${name}: ${getImportanceLabel(importance)}. Toca para cambiar prioridad.`}
        className={`min-h-[44px] ${
          isActive && onRemove ? 'pl-3 pr-1.5' : 'px-3'
        } py-1.5 text-left cursor-pointer flex flex-col justify-center active:scale-[0.98]`}
      >
        <span
          className={`bci-micro uppercase font-bold leading-none ${
            isActive ? 'text-white' : 'text-[var(--gray-semidark)]'
          }`}
        >
          {kind}
        </span>
        <span className="bci-footnote font-bold leading-tight mt-0.5">
          {name}
        </span>
      </button>

      {isActive && onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(e);
          }}
          aria-label={`Quitar ${name}`}
          className="pr-2.5 pl-1 self-stretch hover:opacity-75 cursor-pointer flex items-center"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export const ArchetypeWizard: React.FC<ArchetypeWizardProps> = ({
  initialStep = 1,
  onFinish,
  onCancel,
}) => {
  const { isDesktopWeb } = useViewport();
  const {
    archetype,
    activeTargetProperty,
    clearActiveTargetProperty,
    hasCompletedInitialArchetype,
    updateArchetypeTags,
    cyclePropertyTypeState,
    cycleTagState,
    removeTag,
    saveArchetypeAsGoal,
    metrics,
    recentLocationSearches,
    addRecentLocationSearch,
    customPreferences,
    addCustomPreference,
  } = useApp();

  const clampedInitial = Math.min(3, Math.max(1, initialStep)) as 1 | 2 | 3;
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(clampedInitial);
  const [stepDirection, setStepDirection] = useState<'forward' | 'backward'>(
    'forward'
  );

  const navigateToStep = (nextStep: 1 | 2 | 3) => {
    setStepDirection(nextStep >= currentStep ? 'forward' : 'backward');
    setCurrentStep(nextStep);
  };

  useEffect(() => {
    setCurrentStep(clampedInitial);
  }, [clampedInitial]);

  // Estado de buscadores + menús desplegables (Pasos 2 y 3) + foco del mapa
  const [communeSearch, setCommuneSearch] = useState('');
  const [isSectorDropdownOpen, setIsSectorDropdownOpen] = useState(false);
  const sectorSearchBoxRef = useRef<HTMLDivElement | null>(null);
  const [mapFocusTarget, setMapFocusTarget] = useState<MapFocusTarget | null>(
    null
  );

  const focusMapOnLocation = (locationOrName: string | ChileLocation) => {
    const resolved =
      typeof locationOrName === 'string'
        ? findChileLocationByName(locationOrName)
        : locationOrName;
    if (!resolved) return;
    setMapFocusTarget({
      lat: resolved.lat,
      lng: resolved.lng,
      name: resolved.name,
      kind: resolved.kind,
      ts: Date.now(),
    });
  };

  const [extraSearch, setExtraSearch] = useState('');
  const [isExtraDropdownOpen, setIsExtraDropdownOpen] = useState(false);
  const extraSearchBoxRef = useRef<HTMLDivElement | null>(null);

  // Refs de contenedores horizontales fijos y salvaguarda de anclaje vertical (0px layout shift)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const selectedSectorsRailRef = useRef<HTMLDivElement | null>(null);
  const sectorAvgPricesRailRef = useRef<HTMLDivElement | null>(null);
  const selectedExtrasRailRef = useRef<HTMLDivElement | null>(null);
  const anchorTargetRef = useRef<{ el: HTMLElement; top: number } | null>(null);

  const captureTapAnchor = (el: HTMLElement | null) => {
    if (!el) return;
    anchorTargetRef.current = {
      el,
      top: el.getBoundingClientRect().top,
    };
  };

  // Salvaguarda adicional: compensa cualquier delta vertical residual en el contenedor scrolleable
  useLayoutEffect(() => {
    const anchor = anchorTargetRef.current;
    anchorTargetRef.current = null;
    if (!anchor || !anchor.el.isConnected) return;

    const nextTop = anchor.el.getBoundingClientRect().top;
    const deltaY = nextTop - anchor.top;
    if (Math.abs(deltaY) < 0.5) return;

    if (isDesktopWeb) {
      const desktopScroller = document.querySelector<HTMLDivElement>(
        '[data-bci-scroller="desktop-shell"]'
      );
      if (desktopScroller) {
        desktopScroller.scrollTop += deltaY;
      } else {
        window.scrollBy(0, deltaY);
      }
    } else if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop += deltaY;
    }
  }, [archetype.tags, isDesktopWeb]);

  // Cerrar dropdowns al hacer clic fuera o presionar Escape
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        sectorSearchBoxRef.current &&
        !sectorSearchBoxRef.current.contains(e.target as Node)
      ) {
        setIsSectorDropdownOpen(false);
      }
      if (
        extraSearchBoxRef.current &&
        !extraSearchBoxRef.current.contains(e.target as Node)
      ) {
        setIsExtraDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSectorDropdownOpen(false);
        setIsExtraDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const typeImportances = useMemo(
    () => getPropertyTypeImportances(archetype),
    [archetype]
  );

  // Validación obligatoria Paso 1: debe existir un tipo en estado 'ideal'
  const hasIdealPropertyType = useMemo(
    () =>
      (Object.values(typeImportances) as PreferenceImportance[]).includes(
        'ideal'
      ),
    [typeImportances]
  );

  // Mostrar dormitorios y baños solo si Departamento o Casa están en Ideal u Opcional
  const showRoomsSection =
    typeImportances.departamento === 'ideal' ||
    typeImportances.departamento === 'opcional' ||
    typeImportances.casa === 'ideal' ||
    typeImportances.casa === 'opcional';

  const bedrooms = archetype.bedrooms ?? 2;
  const bathrooms = archetype.bathrooms ?? 2;

  const updateRoomTag = (kind: 'bedrooms' | 'bathrooms', value: number) => {
    const filtered = archetype.tags.filter((t) =>
      kind === 'bedrooms'
        ? !t.label.toLowerCase().includes('dormitorio')
        : !t.label.toLowerCase().includes('baño')
    );

    const newTag: PreferenceTag =
      kind === 'bedrooms'
        ? {
            id: `interior-${value}-dormitorios`,
            label:
              value >= 4
                ? '4 o más dormitorios'
                : `${value} ${value === 1 ? 'dormitorio' : 'dormitorios'}`,
            category: 'interior',
            priority: 'ideal',
          }
        : {
            id: `interior-${value}-banos`,
            label:
              value >= 3
                ? '3 o más baños'
                : `${value} ${value === 1 ? 'baño' : 'baños'}`,
            category: 'interior',
            priority: 'ideal',
          };

    updateArchetypeTags([...filtered, newTag]);
  };

  // Sectores seleccionados
  const selectedSectorTags = useMemo(
    () =>
      archetype.tags.filter(
        (t) =>
          t.category === 'ubicacion' &&
          normalizePreferenceImportance(t.priority) !== 'none' &&
          !(
            t.id === 'ubicacion-región-metropolitana' &&
            archetype.tags.some(
              (other) =>
                other.category === 'ubicacion' &&
                other.id !== 'ubicacion-región-metropolitana'
            )
          )
      ),
    [archetype.tags]
  );

  const findSectorTag = (label: string): PreferenceTag | undefined => {
    const targetNorm = normalizeSearchText(label);
    return archetype.tags.find(
      (t) =>
        t.category === 'ubicacion' &&
        normalizeSearchText(t.label) === targetNorm
    );
  };

  const getTagImportance = (label: string): PreferenceImportance => {
    const targetNorm = normalizeSearchText(label);
    const found = archetype.tags.find(
      (t) => normalizeSearchText(t.label) === targetNorm
    );
    return found ? normalizePreferenceImportance(found.priority) : 'none';
  };

  // Búsqueda real de ubicaciones de Chile (16 regiones, 346 comunas, barrios)
  const trimmedSectorQuery = communeSearch.trim();
  const locationSearchResults = useMemo(
    () => searchChileLocations(trimmedSectorQuery, 12),
    [trimmedSectorQuery]
  );

  /**
   * Ciclo cerrado de 3 estados para sectores (Descartar -> Opcional -> Ideal -> Descartar).
   * NUNCA quita el sector; la eliminación es exclusiva del botón "×".
   * `initialPriority` permite que "Cerca tuyo" y el mapa entren como `descartar` (1 toque),
   * mientras que "Búsquedas recientes" dentro del buscador entra directamente como `opcional`.
   */
  const handleRotateSectorClosed = (
    sectorName: string,
    initialPriority: 'descartar' | 'opcional' = 'descartar'
  ) => {
    const existing = findSectorTag(sectorName);
    const currentImp = existing
      ? normalizePreferenceImportance(existing.priority)
      : 'none';
    const nextImp = cycleClosedThreeState(currentImp);

    if (existing) {
      updateArchetypeTags(
        archetype.tags.map((t) =>
          t.id === existing.id ? { ...t, priority: nextImp } : t
        )
      );
      return;
    }

    const targetNorm = normalizeSearchText(sectorName);
    updateArchetypeTags([
      ...archetype.tags,
      {
        id: `ubicacion-${targetNorm.replace(/[^a-z0-9]+/g, '-')}`,
        label: sectorName,
        category: 'ubicacion',
        priority: initialPriority,
      },
    ]);
  };

  const handleRemoveSectorByName = (sectorName: string) => {
    const existing = findSectorTag(sectorName);
    if (existing) removeTag(existing.id);
  };

  /**
   * Seleccionar una fila desde el dropdown de búsqueda del Paso 2:
   * - Agrega el ítem directamente como `opcional` (azul #2772CC) si no estaba seleccionado
   * - Lo registra en "Búsquedas recientes" (máx. 5)
   * - Limpia el buscador y cierra el dropdown
   */
  const handlePickSearchLocation = (loc: ChileLocation) => {
    addRecentLocationSearch(loc.name);
    const existing = findSectorTag(loc.name);
    if (!existing) {
      const targetNorm = normalizeSearchText(loc.name);
      updateArchetypeTags([
        ...archetype.tags,
        {
          id: `ubicacion-${targetNorm.replace(/[^a-z0-9]+/g, '-')}`,
          label: loc.name,
          category: 'ubicacion',
          priority: 'opcional',
        },
      ]);
    }
    focusMapOnLocation(loc);
    setCommuneSearch('');
    setIsSectorDropdownOpen(false);
  };

  /**
   * Búsquedas recientes (límite estricto de 5) dentro del dropdown del Paso 2.
   * Si el usuario está escribiendo, prioriza las recientes que coincidan con el texto.
   */
  const visibleRecentLocations = useMemo(() => {
    const topFive = recentLocationSearches.slice(0, 5).map((name) => {
      const metaLoc = findChileLocationByName(name);
      return {
        name,
        kind: metaLoc?.kind ?? inferLocationKind(name),
      };
    });
    if (!trimmedSectorQuery) return topFive;
    const normQ = normalizeSearchText(trimmedSectorQuery);
    const matching = topFive.filter((item) =>
      normalizeSearchText(item.name).includes(normQ)
    );
    return matching.length > 0 ? matching : topFive;
  }, [recentLocationSearches, trimmedSectorQuery]);

  const showSectorDropdown =
    isSectorDropdownOpen &&
    (trimmedSectorQuery.length > 0 || visibleRecentLocations.length > 0);

  // ==================== PASO 3: CATEGORÍAS (TODAS COLAPSADAS POR DEFECTO) ====================
  const customPreferenceNames = useMemo(() => {
    const fromTags = archetype.tags
      .filter((t) => t.isCustom)
      .map((t) => t.label);
    const combined = [...customPreferences];
    for (const label of fromTags) {
      if (
        !combined.some(
          (c) => normalizeSearchText(c) === normalizeSearchText(label)
        )
      ) {
        combined.push(label);
      }
    }
    return combined;
  }, [customPreferences, archetype.tags]);

  const step3Categories = useMemo(() => {
    const groups: {
      id: string;
      title: string;
      category: PreferenceCategory;
      items: readonly string[];
    }[] = STEP3_PREFERENCE_CATEGORIES.map((cat) => ({
      id: cat.id,
      title: cat.title,
      category: cat.category,
      items: cat.items,
    }));

    if (customPreferenceNames.length > 0) {
      groups.push({
        id: 'personalizadas',
        title: 'Mis preferencias personalizadas',
        category: 'exterior',
        items: customPreferenceNames,
      });
    }

    return groups;
  }, [customPreferenceNames]);

  const allExtraCatalog = useMemo(() => {
    const flat: {
      label: string;
      category: PreferenceCategory;
      groupTitle: string;
      isCustom: boolean;
    }[] = [];
    for (const group of step3Categories) {
      for (const item of group.items) {
        if (
          !flat.some(
            (f) => normalizeSearchText(f.label) === normalizeSearchText(item)
          )
        ) {
          flat.push({
            label: item,
            category: group.category,
            groupTitle: group.title,
            isCustom: group.id === 'personalizadas',
          });
        }
      }
    }
    return flat;
  }, [step3Categories]);

  const trimmedExtraQuery = extraSearch.trim();
  const normalizedExtraQuery = normalizeSearchText(trimmedExtraQuery);

  const filteredExtras = useMemo(() => {
    if (!normalizedExtraQuery) return [];
    return allExtraCatalog.filter(
      (item) =>
        normalizeSearchText(item.label).includes(normalizedExtraQuery) ||
        normalizeSearchText(item.groupTitle).includes(normalizedExtraQuery)
    );
  }, [allExtraCatalog, normalizedExtraQuery]);

  const exactExtraMatch = useMemo(() => {
    if (!normalizedExtraQuery) return undefined;
    return allExtraCatalog.find(
      (item) => normalizeSearchText(item.label) === normalizedExtraQuery
    );
  }, [allExtraCatalog, normalizedExtraQuery]);

  const hasExactExtraMatch = Boolean(exactExtraMatch);

  const selectedExtraTags = useMemo(
    () =>
      archetype.tags.filter(
        (t) =>
          t.category !== 'tipo' &&
          t.category !== 'ubicacion' &&
          !t.label.toLowerCase().includes('dormitorio') &&
          !t.label.toLowerCase().includes('baño') &&
          normalizePreferenceImportance(t.priority) !== 'none'
      ),
    [archetype.tags]
  );

  const handleRotateExtraClosed = (tagId: string) => {
    updateArchetypeTags(
      archetype.tags.map((t) =>
        t.id === tagId
          ? {
              ...t,
              priority: cycleClosedThreeState(
                normalizePreferenceImportance(t.priority)
              ),
            }
          : t
      )
    );
  };

  const handlePickExtraFromDropdown = (item: {
    label: string;
    category: PreferenceCategory;
    isCustom: boolean;
  }) => {
    const targetNorm = normalizeSearchText(item.label);
    const existing = archetype.tags.find(
      (t) => normalizeSearchText(t.label) === targetNorm
    );
    if (!existing) {
      updateArchetypeTags([
        ...archetype.tags,
        {
          id: `${item.category}-${targetNorm.replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
          label: item.label,
          category: item.category,
          priority: 'opcional',
          isCustom: item.isCustom,
        },
      ]);
    } else {
      handleRotateExtraClosed(existing.id);
    }
    setExtraSearch('');
    setIsExtraDropdownOpen(false);
  };

  const handleAddCustomPreference = () => {
    if (trimmedExtraQuery.length < 2) return;
    addCustomPreference(trimmedExtraQuery);
    setExtraSearch('');
    setIsExtraDropdownOpen(false);
  };

  // Auto-scroll horizontal suave hacia el final al sumar nuevos sectores o preferencias (nunca scroll vertical)
  const prevSectorCountRef = useRef(selectedSectorTags.length);
  useEffect(() => {
    if (selectedSectorTags.length > prevSectorCountRef.current) {
      if (selectedSectorsRailRef.current) {
        selectedSectorsRailRef.current.scrollTo({
          left: selectedSectorsRailRef.current.scrollWidth,
          behavior: 'smooth',
        });
      }
      if (sectorAvgPricesRailRef.current) {
        sectorAvgPricesRailRef.current.scrollTo({
          left: sectorAvgPricesRailRef.current.scrollWidth,
          behavior: 'smooth',
        });
      }
    }
    prevSectorCountRef.current = selectedSectorTags.length;
  }, [selectedSectorTags.length]);

  const prevExtraCountRef = useRef(selectedExtraTags.length);
  useEffect(() => {
    if (selectedExtraTags.length > prevExtraCountRef.current) {
      if (selectedExtrasRailRef.current) {
        selectedExtrasRailRef.current.scrollTo({
          left: selectedExtrasRailRef.current.scrollWidth,
          behavior: 'smooth',
        });
      }
    }
    prevExtraCountRef.current = selectedExtraTags.length;
  }, [selectedExtraTags.length]);

  const showExtraDropdown =
    isExtraDropdownOpen && trimmedExtraQuery.length > 0;

  // Valores estimados en vivo para la franja fija superior
  const liveEstimatedUF = calculateArchetypeEstimatedUF(archetype);
  const liveEstimatedCLP = liveEstimatedUF * metrics.ufValueCLP;
  const liveEffectivePiePct =
    archetype.propertyType === 'terreno'
      ? Math.max(20, metrics.downPaymentPercentage)
      : metrics.downPaymentPercentage;
  const liveDownPaymentUF = Math.round(
    (liveEstimatedUF * liveEffectivePiePct) / 100
  );
  const liveDownPaymentCLP = liveDownPaymentUF * metrics.ufValueCLP;
  const liveRemainingCLP = Math.max(
    0,
    liveDownPaymentCLP - metrics.currentSavings
  );
  const liveEstimatedMonths =
    liveDownPaymentCLP <= 0
      ? null
      : liveRemainingCLP <= 0
      ? 0
      : metrics.monthlySavingCapacity > 0
      ? Math.ceil(liveRemainingCLP / metrics.monthlySavingCapacity)
      : null;
  const liveDurationLabel =
    liveEstimatedMonths !== null
      ? formatDurationYearsMonths(liveEstimatedMonths)
      : null;

  const meta = STEP_META[currentStep];
  const canGoBack = currentStep > 1 || Boolean(onCancel);
  const canGoNext = currentStep === 1 ? hasIdealPropertyType : true;

  const handleBack = () => {
    if (currentStep > 1) {
      navigateToStep((currentStep - 1) as 1 | 2 | 3);
    } else if (onCancel) {
      onCancel();
    }
  };

  const handleNext = () => {
    if (!canGoNext) return;
    if (currentStep < 3) {
      navigateToStep((currentStep + 1) as 1 | 2 | 3);
    } else {
      saveArchetypeAsGoal();
      onFinish();
    }
  };

  const allSelectedSummaryTags = useMemo(
    () =>
      archetype.tags.filter(
        (t) => normalizePreferenceImportance(t.priority) !== 'none'
      ),
    [archetype.tags]
  );

  const stepNavigationBar = hasCompletedInitialArchetype ? (
    <nav
      aria-label="Acceso directo a pasos de Hogar ideal"
      className={`grid grid-cols-3 gap-1.5 ${
        isDesktopWeb
          ? 'p-3 bg-white rounded-2xl border border-[var(--border-card)]'
          : 'px-3 py-2 bg-white border-b border-[var(--border-card)]'
      }`}
    >
      {(
        [
          { step: 1 as const, label: '1 · Hogar' },
          { step: 2 as const, label: '2 · Sector' },
          { step: 3 as const, label: '3 · Extras' },
        ] as const
      ).map(({ step, label }) => {
        const isActive = currentStep === step;
        const isBlocked = step !== 1 && !hasIdealPropertyType;
        return (
          <button
            key={step}
            type="button"
            disabled={isBlocked}
            onClick={() => {
              if (!isBlocked) navigateToStep(step);
            }}
            aria-current={isActive ? 'step' : undefined}
            title={
              isBlocked
                ? 'Define una vivienda Ideal en el Paso 1 para cambiar de paso'
                : label
            }
            className={`min-h-[40px] px-2 py-1.5 rounded-xl border bci-footnote font-bold transition-all truncate ${
              isActive
                ? 'bg-[var(--green-normal)] border-[var(--green-normal)] text-white shadow-xs cursor-pointer'
                : isBlocked
                ? 'bg-[var(--surface-page)] border-[var(--border-card)] text-[var(--gray-neutral)] cursor-not-allowed'
                : 'bg-[var(--surface-page)] border-[var(--border-card)] text-[var(--gray-dark)] hover:bg-white cursor-pointer'
            }`}
          >
            {label}
          </button>
        );
      })}
    </nav>
  ) : (
    <div
      className={`flex items-center gap-3 ${
        isDesktopWeb
          ? 'px-4 py-3 bg-white rounded-2xl border border-[var(--border-card)]'
          : 'px-4 py-2 bg-white border-b border-[var(--border-card)]'
      }`}
    >
      <button
        type="button"
        onClick={handleBack}
        disabled={!canGoBack}
        aria-label={
          currentStep > 1
            ? 'Volver al paso anterior'
            : onCancel
            ? 'Volver al resumen de hogar ideal'
            : 'Sin paso anterior'
        }
        className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center border transition-colors ${
          canGoBack
            ? 'bg-white border-[var(--border-card)] text-[var(--gray-dark)] hover:bg-[var(--surface-page)] cursor-pointer'
            : 'bg-[var(--surface-page)] border-[var(--border-card)] text-[var(--gray-neutral)] cursor-not-allowed'
        }`}
      >
        <ArrowLeft className="w-5 h-5" aria-hidden="true" />
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        <p className="bci-micro font-bold text-[var(--gray-dark)] truncate text-center leading-none">
          Paso {currentStep} de 3 · {meta.shortTitle}
        </p>
        <div
          role="progressbar"
          aria-valuenow={currentStep}
          aria-valuemin={1}
          aria-valuemax={3}
          aria-label={`Paso ${currentStep} de 3: ${meta.shortTitle}`}
          className="w-full h-2.5 rounded-full bg-[var(--surface-page)] border border-[var(--border-card)] overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-[var(--green-normal)] transition-all duration-300"
            style={{ width: `${meta.progressPct}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleNext}
        disabled={!canGoNext}
        aria-label={
          currentStep < 3
            ? canGoNext
              ? 'Continuar al siguiente paso'
              : 'Selecciona una vivienda Ideal para continuar'
            : 'Confirmar y guardar hogar ideal'
        }
        className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center transition-colors ${
          canGoNext
            ? 'bg-[var(--green-normal)] text-white hover:bg-[var(--green-dark)] shadow-xs cursor-pointer'
            : 'bg-[var(--border-card)] text-[var(--gray-semidark)] cursor-not-allowed'
        }`}
      >
        {currentStep < 3 ? (
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        ) : (
          <Check className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
        )}
      </button>
    </div>
  );

  return (
    <div
      className={
        isDesktopWeb
          ? 'w-full min-h-[calc(100dvh-95px)] bg-[var(--surface-page)] py-8 px-6'
          : 'flex flex-col h-full overflow-hidden bg-[var(--surface-page)]'
      }
    >
      <div
        className={
          isDesktopWeb
            ? 'max-w-7xl mx-auto grid grid-cols-12 gap-8 items-start'
            : 'flex flex-col h-full overflow-hidden'
        }
      >
        {/* ==================== BLOQUE SUPERIOR (MÓVIL) / COLUMNA IZQUIERDA STICKY (WEB) ==================== */}
        {isDesktopWeb ? (
          <aside className="col-span-5 sticky top-[112px] space-y-4">
            <div className="bci-card rounded-3xl overflow-hidden">
              {activeTargetProperty ? (
                <ActivePropertyHero
                  property={activeTargetProperty}
                  onReturnToArchetype={clearActiveTargetProperty}
                />
              ) : (
                <IdealHomeScene
                  archetype={archetype}
                  className="!h-[220px]"
                />
              )}

              <div className="p-4 bg-white border-t border-[var(--border-card)] min-h-[108px] flex flex-col justify-center space-y-3">
                {liveEstimatedUF > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3">
                      <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
                        Valor estimado
                      </span>
                      <span className="bci-body font-extrabold text-[var(--gray-dark)] block mt-0.5">
                        {formatUF(liveEstimatedUF)}
                      </span>
                      <span className="bci-micro font-semibold text-[var(--gray-semidark)] block">
                        {formatCLP(liveEstimatedCLP)}
                      </span>
                    </div>
                    <div className="rounded-2xl bg-[var(--green-20)]/55 border border-[var(--green-normal)] p-3">
                      <span className="bci-micro font-bold text-[var(--green-dark)] block">
                        Pie ({liveEffectivePiePct}%)
                      </span>
                      <span className="bci-body font-extrabold text-[var(--green-dark)] block mt-0.5">
                        {formatUF(liveDownPaymentUF)}
                      </span>
                      <span className="bci-micro font-bold text-[var(--gray-dark)] block">
                        {formatCLP(liveDownPaymentCLP)}
                        {liveDurationLabel ? ` · ~${liveDurationLabel}` : ''}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="bci-footnote font-semibold text-[var(--gray-semidark)]">
                    Define tu vivienda <strong>Ideal</strong> (3 toques) en el
                    Paso 1 para calcular valor, pie y plazo estimado.
                  </p>
                )}
              </div>
            </div>

            {stepNavigationBar}

            {/* Acordeón "Ver más" con las preferencias seleccionadas */}
            <details className="bci-disclosure bci-card rounded-2xl">
              <summary className="min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 bci-footnote font-bold text-[var(--gray-dark)] select-none">
                <span>
                  Ver más · Mis preferencias ({allSelectedSummaryTags.length})
                </span>
                <ChevronDown
                  className="bci-disclosure-chevron w-4 h-4 text-[var(--gray-dark)] shrink-0"
                  aria-hidden="true"
                />
              </summary>
              <OverlayScrollArea
                className="border-t border-[var(--border-card)] max-h-[200px]"
                contentClassName="px-4 pb-3.5 pt-2 space-y-1.5"
              >
                {allSelectedSummaryTags.length === 0 ? (
                  <p className="bci-footnote text-[var(--gray-semidark)]">
                    Aún no seleccionas preferencias.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {allSelectedSummaryTags.map((tag) => {
                      const imp = normalizePreferenceImportance(tag.priority);
                      return (
                        <span
                          key={tag.id}
                          className={`px-2.5 py-1 rounded-full bci-micro font-bold border ${getChipStyleByImportance(
                            imp
                          )}`}
                        >
                          {tag.label}
                        </span>
                      );
                    })}
                  </div>
                )}
              </OverlayScrollArea>
            </details>
          </aside>
        ) : (
          <div className="shrink-0 bg-white z-20">
            {/* 1. Escenario SVG geométrico minimalista compacto */}
            <IdealHomeScene archetype={archetype} />

            {/* 2. Franja fija compacta de altura exacta constante (0px de salto) */}
            <div className="h-[34px] px-3.5 bg-white border-y border-[var(--border-card)] bci-micro leading-tight flex items-center">
              {liveEstimatedUF > 0 ? (
                <div className="w-full flex items-center justify-between gap-2">
                  <div className="min-w-0 truncate">
                    <span className="text-[var(--gray-semidark)] font-semibold">
                      Valor:{' '}
                    </span>
                    <span className="font-extrabold text-[var(--gray-dark)]">
                      {formatUF(liveEstimatedUF)}
                    </span>
                  </div>
                  <div className="shrink-0 whitespace-nowrap text-right font-bold text-[var(--green-dark)]">
                    Pie: {formatUF(liveDownPaymentUF)}
                    {liveDurationLabel && (
                      <span className="text-[var(--gray-dark)]">
                        {' '}
                        · ~{liveDurationLabel}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="w-full flex items-center justify-between gap-2">
                  <span className="text-[var(--gray-semidark)] font-semibold truncate">
                    Elige tu vivienda ideal para estimar
                  </span>
                  <span className="shrink-0 font-bold text-[var(--gray-dark)]">
                    —
                  </span>
                </div>
              )}
            </div>

            {/* 3. Barra fija: 3 botones directos al editar o barra de progreso en el primer recorrido */}
            {stepNavigationBar}
          </div>
        )}

      {/* ==================== ÁREA SCROLLEABLE (MÓVIL) / COLUMNA DERECHA INTERACTIVA (WEB) ==================== */}
      <OverlayScrollArea
        disabled={isDesktopWeb}
        contentRef={scrollContainerRef}
        contentStyle={{ overflowAnchor: 'auto' }}
        className={
          isDesktopWeb
            ? 'col-span-7 bci-card rounded-3xl p-6 space-y-5'
            : 'flex-1 min-h-0'
        }
        contentClassName="px-4 pt-3.5 pb-6 space-y-3.5"
      >
        <div
          key={`wizard-step-${currentStep}`}
          className={`space-y-3.5 ${
            stepDirection === 'forward'
              ? 'bci-step-forward'
              : 'bci-step-backward'
          }`}
        >
        <div className={isDesktopWeb ? 'space-y-1' : 'text-center space-y-1 px-1'}>
          <h1 className="bci-title-section text-[var(--gray-dark)]">
            {meta.heading}
          </h1>
          <p className="bci-secondary text-[var(--gray-semidark)]">
            {meta.subtitle}
          </p>
        </div>

        <TapImportanceLegend />

        {/* ==================== PASO 1 DE 3: TIPO DE HOGAR + AMBIENTES ==================== */}
        {currentStep === 1 && (
          <div className="space-y-3.5 pt-0.5">
            {/* Las 4 tarjetas de vivienda siempre ancladas arriba (0px de desplazamiento vertical) */}
            <div className="grid grid-cols-2 gap-3">
              {PROPERTY_CARDS.map((card) => {
                const imp = typeImportances[card.type];
                const stateClasses =
                  imp === 'opcional'
                    ? 'bci-card-opcional border'
                    : imp === 'ideal'
                    ? 'bci-card-ideal border'
                    : imp === 'descartar'
                    ? 'bci-card-descartar border'
                    : 'bci-card text-[var(--gray-dark)] hover:border-[var(--blue-normal)]';

                return (
                  <button
                    key={card.type}
                    type="button"
                    onClick={(e) => {
                      captureTapAnchor(e.currentTarget);
                      cyclePropertyTypeState(card.type);
                    }}
                    aria-pressed={imp !== 'none'}
                    aria-label={`${card.title}: ${getImportanceLabel(imp)}. Toca para cambiar estado.`}
                    className={`min-h-[82px] rounded-2xl px-3 py-2.5 flex items-center gap-2.5 text-left transition-all duration-150 active:scale-[0.98] cursor-pointer ${stateClasses}`}
                  >
                    <div className="shrink-0">{card.icon}</div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[16px] font-bold leading-tight">
                        {card.title}
                      </span>
                      <span
                        className={`block bci-micro mt-0.5 leading-snug ${
                          imp === 'none'
                            ? 'text-[var(--gray-semidark)]'
                            : 'text-white'
                        }`}
                      >
                        {card.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {showRoomsSection && (
              <div className="bci-card rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="bci-secondary font-bold text-[var(--gray-dark)]">
                    Distribución
                  </span>
                  <span className="bci-micro font-semibold text-[var(--gray-semidark)]">
                    Depto o casa
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] p-2.5 flex flex-col items-center gap-1.5">
                    <span className="bci-footnote font-bold text-[var(--gray-dark)]">
                      Dormitorios
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          updateRoomTag('bedrooms', Math.max(1, bedrooms - 1))
                        }
                        disabled={bedrooms <= 1}
                        aria-label="Disminuir dormitorios"
                        className="w-9 h-9 rounded-full bg-white border border-[var(--border-card)] flex items-center justify-center text-[var(--gray-dark)] hover:border-[var(--blue-normal)] disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <span
                        className="w-7 text-center bci-subtitle font-extrabold text-[var(--gray-dark)]"
                        aria-live="polite"
                      >
                        {bedrooms >= 4 ? '4+' : bedrooms}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateRoomTag('bedrooms', Math.min(4, bedrooms + 1))
                        }
                        disabled={bedrooms >= 4}
                        aria-label="Aumentar dormitorios"
                        className="w-9 h-9 rounded-full bg-white border border-[var(--border-card)] flex items-center justify-center text-[var(--gray-dark)] hover:border-[var(--blue-normal)] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] p-2.5 flex flex-col items-center gap-1.5">
                    <span className="bci-footnote font-bold text-[var(--gray-dark)]">
                      Baños
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          updateRoomTag('bathrooms', Math.max(1, bathrooms - 1))
                        }
                        disabled={bathrooms <= 1}
                        aria-label="Disminuir baños"
                        className="w-9 h-9 rounded-full bg-white border border-[var(--border-card)] flex items-center justify-center text-[var(--gray-dark)] hover:border-[var(--blue-normal)] disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <span
                        className="w-7 text-center bci-subtitle font-extrabold text-[var(--gray-dark)]"
                        aria-live="polite"
                      >
                        {bathrooms >= 3 ? '3+' : bathrooms}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateRoomTag('bathrooms', Math.min(3, bathrooms + 1))
                        }
                        disabled={bathrooms >= 3}
                        aria-label="Aumentar baños"
                        className="w-9 h-9 rounded-full bg-white border border-[var(--border-card)] flex items-center justify-center text-[var(--gray-dark)] hover:border-[var(--blue-normal)] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Aviso siempre debajo de las tarjetas y ambientes para evitar cualquier salto superior */}
            {!hasIdealPropertyType && (
              <div
                role="status"
                aria-live="polite"
                className="min-h-[48px] rounded-xl bg-[var(--orange-20)] border border-[var(--orange-normal)] px-3 py-2 flex items-center gap-2 bci-footnote text-[var(--gray-dark)] font-semibold"
              >
                <Info
                  className="w-4 h-4 text-[var(--orange-dark)] shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Toca 3 veces un tipo de vivienda para definir tu{' '}
                  <strong>Ideal</strong> y continuar.
                </span>
              </div>
            )}
          </div>
        )}

        {/* ==================== PASO 2 DE 3: ¿DÓNDE? (DROPDOWN + SELECCIONADAS + CERCA TUYO) ==================== */}
        {currentStep === 2 && (
          <div className="space-y-4 pt-0.5">
            {/* Buscador real de Chile con Dropdown tradicional (Recientes en píldoras + Lista vertical) */}
            <div ref={sectorSearchBoxRef} className="relative z-20">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--gray-neutral)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={communeSearch}
                  onFocus={() => setIsSectorDropdownOpen(true)}
                  onChange={(e) => {
                    setCommuneSearch(e.target.value);
                    setIsSectorDropdownOpen(true);
                  }}
                  placeholder="Buscar comuna, barrio o región de Chile..."
                  aria-label="Buscar comuna, barrio o región de Chile"
                  aria-expanded={showSectorDropdown}
                  className="w-full h-[44px] pl-10 pr-4 rounded-full bg-white border-[2.5px] border-[var(--blue-20)] text-sm text-[var(--gray-dark)] placeholder:text-[var(--gray-neutral)] focus:outline-none focus:border-[var(--blue-normal)]"
                />
              </div>

              {showSectorDropdown && (
                <div className="absolute left-0 right-0 top-[48px] z-30 rounded-2xl bg-white border border-[var(--border-header)] shadow-xl overflow-hidden max-h-[300px] overflow-y-auto">
                  {/* Bloque superior: Búsquedas recientes en formato píldoras (máx 5, oculto si está vacío) */}
                  {visibleRecentLocations.length > 0 && (
                    <div
                      className={`p-3 space-y-2 bg-[var(--gray-light)]/60 ${
                        trimmedSectorQuery.length > 0
                          ? 'border-b border-[var(--border-header)]'
                          : ''
                      }`}
                    >
                      <p className="bci-micro font-bold text-[var(--gray-dark)] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Búsquedas recientes</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {visibleRecentLocations.map((item) => {
                          const imp = getTagImportance(item.name);
                          return (
                            <LocationChipButton
                              key={`dd-recent-${item.name}`}
                              name={item.name}
                              kind={item.kind}
                              importance={imp}
                              onTapBody={() => {
                                handleRotateSectorClosed(item.name, 'opcional');
                                focusMapOnLocation(item.name);
                              }}
                              onRemove={() =>
                                handleRemoveSectorByName(item.name)
                              }
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Lista vertical tradicional de resultados de Chile */}
                  {trimmedSectorQuery.length > 0 && (
                    <div role="listbox" aria-label="Resultados de sectores de Chile">
                      {locationSearchResults.length === 0 ? (
                        <p className="px-3.5 py-3 text-xs text-[var(--gray-semidark)]">
                          No encontramos ubicaciones para “{trimmedSectorQuery}”.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[var(--border-header)] m-0 p-0 list-none">
                          {locationSearchResults.map((loc) => {
                            const imp = getTagImportance(loc.name);
                            const statusPill = getSmallStatusPill(imp);
                            const contextLabel =
                              loc.kind === 'Barrio' && loc.parentComuna
                                ? loc.parentComuna
                                : loc.kind === 'Comuna'
                                ? loc.region.replace(
                                    /^Región\s+(de\s+la\s+|del\s+|de\s+)/i,
                                    ''
                                  )
                                : '';

                            return (
                              <li key={loc.id}>
                                <button
                                  type="button"
                                  onClick={() => handlePickSearchLocation(loc)}
                                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--gray-light)] transition-colors cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <span className="block bci-micro uppercase font-bold text-[var(--gray-semidark)] leading-none">
                                      {loc.kind}
                                    </span>
                                    <span className="block bci-secondary font-bold text-[var(--gray-dark)] leading-snug truncate mt-0.5">
                                      {loc.name}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {contextLabel && (
                                      <span className="bci-micro text-[var(--gray-semidark)] font-semibold max-w-[115px] truncate">
                                        {contextLabel}
                                      </span>
                                    )}
                                    {statusPill && (
                                      <span
                                        className={`px-2 py-0.5 rounded-full bci-micro font-bold ${statusPill.className}`}
                                      >
                                        {statusPill.label}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sección "Seleccionadas" con altura vertical fija constante + scroll horizontal en 1 fila */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 h-[20px]">
                <p className="bci-footnote font-bold text-[var(--gray-dark)] leading-none">
                  Seleccionadas ({selectedSectorTags.length})
                </p>
                {selectedSectorTags.length > 0 && (
                  <span className="bci-micro text-[var(--gray-semidark)] font-semibold leading-none">
                    Desliza →
                  </span>
                )}
              </div>

              <div
                ref={selectedSectorsRailRef}
                className="h-[46px] rounded-2xl bg-white border border-[var(--border-card)] px-2.5 flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar"
              >
                {selectedSectorTags.length === 0 ? (
                  <p className="bci-footnote text-[var(--gray-semidark)] whitespace-nowrap truncate">
                    Tus selecciones aparecerán aquí
                  </p>
                ) : (
                  selectedSectorTags.map((tag) => {
                    const imp = normalizePreferenceImportance(tag.priority);
                    const kind = inferLocationKind(tag.label);
                    const pillColors =
                      imp === 'ideal'
                        ? 'bg-[var(--orange-normal)] border-[var(--orange-dark)] text-white'
                        : imp === 'descartar'
                        ? 'bg-[var(--red-normal)] border-[var(--red-dark)] text-white'
                        : 'bg-[var(--blue-normal)] border-[var(--blue-dark)] text-white';

                    return (
                      <div
                        key={tag.id}
                        className={`h-[34px] shrink-0 inline-flex items-center rounded-full border overflow-hidden shadow-2xs whitespace-nowrap ${pillColors}`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            captureTapAnchor(e.currentTarget);
                            handleRotateSectorClosed(tag.label);
                          }}
                          aria-label={`${kind} ${tag.label} (${getImportanceLabel(imp)}). Toca para rotar entre Descartar, Opcional e Ideal.`}
                          className="h-full pl-3 pr-1.5 inline-flex items-center gap-1 cursor-pointer active:scale-[0.98]"
                        >
                          <span className="bci-micro font-bold text-white whitespace-nowrap">
                            {tag.label}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            captureTapAnchor(e.currentTarget);
                            removeTag(tag.id);
                          }}
                          aria-label={`Quitar ${tag.label}`}
                          className="h-full pr-2.5 pl-1 hover:opacity-75 cursor-pointer inline-flex items-center"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Bloque "Precio promedio por sector" siempre reservado con altura fija y scroll horizontal (0px de salto) */}
            <div
              aria-label="Precio promedio por sector"
              className="bci-card rounded-2xl px-3.5 py-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 h-[22px]">
                <p className="bci-footnote font-bold text-[var(--gray-dark)] leading-none truncate">
                  Precio promedio por sector
                </p>
                <span className="bci-micro font-bold px-2.5 py-0.5 rounded-full bg-[var(--surface-page)] border border-[var(--border-card)] text-[var(--gray-dark)] shrink-0 leading-none">
                  Ref. {getShortPropertyTypeLabel(archetype.propertyType)}
                </span>
              </div>

              <div
                ref={sectorAvgPricesRailRef}
                role="list"
                className="h-[54px] flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar"
              >
                {selectedSectorTags.length === 0 ? (
                  <p className="bci-footnote text-[var(--gray-semidark)] whitespace-nowrap truncate">
                    Selecciona un sector para ver su precio promedio
                  </p>
                ) : (
                  selectedSectorTags.map((tag) => {
                    const imp = normalizePreferenceImportance(tag.priority);
                    const avgUF = getLocationAveragePriceUF(
                      tag.label,
                      archetype.propertyType
                    );
                    const avgCLP = avgUF * metrics.ufValueCLP;
                    const dotColor =
                      imp === 'ideal'
                        ? 'bg-[var(--orange-normal)]'
                        : imp === 'descartar'
                        ? 'bg-[var(--red-normal)]'
                        : 'bg-[var(--blue-normal)]';

                    return (
                      <div
                        key={`avg-price-${tag.id}`}
                        role="listitem"
                        className="h-[50px] shrink-0 rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 flex flex-col justify-center whitespace-nowrap"
                      >
                        <div className="flex items-center gap-1.5 leading-tight">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`}
                            aria-hidden="true"
                          />
                          <span className="bci-micro font-bold text-[var(--gray-dark)]">
                            {tag.label}
                          </span>
                        </div>
                        <div className="bci-micro leading-tight mt-0.5">
                          <span className="font-extrabold text-[var(--gray-dark)]">
                            {formatUF(avgUF)}
                          </span>{' '}
                          <span className="text-[var(--gray-semidark)]">
                            ({formatCLP(avgCLP)})
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Sección "Cerca tuyo" (GPS simulado: San Carlos de Apoquindo, Las Condes) */}
            <div className="space-y-2 pt-1">
              <div>
                <h2 className="bci-secondary font-bold text-[var(--gray-dark)]">
                  Cerca tuyo
                </h2>
                <p className="bci-footnote text-[var(--gray-semidark)] flex items-center gap-1 mt-0.5">
                  <MapPin
                    className="w-3.5 h-3.5 text-[var(--orange-normal)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{SIMULATED_USER_GPS_LABEL}</span>
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {NEARBY_LOCATIONS_SIMULATED.map((loc) => (
                  <LocationChipButton
                    key={loc.id}
                    name={loc.name}
                    kind={loc.kind}
                    importance={getTagImportance(loc.name)}
                    onTapBody={(e) => {
                      captureTapAnchor(e.currentTarget);
                      handleRotateSectorClosed(loc.name);
                      focusMapOnLocation(loc);
                    }}
                    onRemove={(e) => {
                      captureTapAnchor(e.currentTarget);
                      handleRemoveSectorByName(loc.name);
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Mapa interactivo de sectores (Google Maps + respaldo automático con Leaflet) */}
            <ChileLocationsMap
              getLocationImportance={getTagImportance}
              selectedLocationNames={selectedSectorTags.map((t) => t.label)}
              propertyType={archetype.propertyType}
              focusLocation={mapFocusTarget}
              onToggleLocation={handleRotateSectorClosed}
            />
          </div>
        )}

        {/* ==================== PASO 3 DE 3: BUSCADOR DROPDOWN + ACORDEONES COLAPSADOS ==================== */}
        {currentStep === 3 && (
          <div className="space-y-3.5 pt-0.5">
            {/* Buscador con dropdown de lista vertical tradicional + fila "+ Agregar" */}
            <div ref={extraSearchBoxRef} className="relative z-20">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--gray-neutral)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={extraSearch}
                  onFocus={() => setIsExtraDropdownOpen(true)}
                  onChange={(e) => {
                    setExtraSearch(e.target.value);
                    setIsExtraDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.nativeEvent.isComposing &&
                      trimmedExtraQuery.length >= 2
                    ) {
                      e.preventDefault();
                      if (exactExtraMatch) {
                        handlePickExtraFromDropdown(exactExtraMatch);
                      } else {
                        handleAddCustomPreference();
                      }
                    }
                  }}
                  placeholder="Buscar preferencia o agregar una propia..."
                  aria-label="Buscar preferencia o agregar una propia"
                  aria-expanded={showExtraDropdown}
                  className="w-full h-[44px] pl-10 pr-4 rounded-full bg-white border-[2.5px] border-[var(--blue-20)] text-sm text-[var(--gray-dark)] placeholder:text-[var(--gray-neutral)] focus:outline-none focus:border-[var(--blue-normal)]"
                />
              </div>

              {showExtraDropdown && (
                <div className="absolute left-0 right-0 top-[48px] z-30 rounded-2xl bg-white border border-[var(--border-header)] shadow-xl overflow-hidden max-h-[280px] overflow-y-auto">
                  <ul
                    role="listbox"
                    aria-label="Resultados de preferencias"
                    className="divide-y divide-[var(--border-header)] m-0 p-0 list-none"
                  >
                    {filteredExtras.map((item) => {
                      const imp = getTagImportance(item.label);
                      const statusPill = getSmallStatusPill(imp);
                      return (
                        <li key={`dd-extra-${item.label}`}>
                          <button
                            type="button"
                            onClick={() => handlePickExtraFromDropdown(item)}
                            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--gray-light)] transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <span className="block bci-secondary font-bold text-[var(--gray-dark)] leading-snug truncate">
                                {item.label}
                              </span>
                              <span className="block bci-micro text-[var(--gray-semidark)] font-semibold leading-tight truncate">
                                {item.groupTitle}
                              </span>
                            </div>

                            {statusPill ? (
                              <span
                                className={`shrink-0 px-2.5 py-0.5 rounded-full bci-micro font-bold ${statusPill.className}`}
                              >
                                {statusPill.label}
                              </span>
                            ) : (
                              <span className="shrink-0 bci-micro font-bold text-[var(--blue-dark)]">
                                + Elegir
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}

                    {trimmedExtraQuery.length >= 2 && !hasExactExtraMatch && (
                      <li>
                        <button
                          type="button"
                          onClick={handleAddCustomPreference}
                          className="w-full px-3.5 py-3 flex items-center gap-2 text-left bg-[var(--green-20)]/35 hover:bg-[var(--green-20)]/65 text-[var(--green-dark)] transition-colors cursor-pointer"
                        >
                          <Plus
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-xs font-bold truncate">
                            Agregar “{trimmedExtraQuery}”
                          </span>
                        </button>
                      </li>
                    )}

                    {filteredExtras.length === 0 &&
                      trimmedExtraQuery.length < 2 && (
                        <li className="px-3.5 py-3 text-xs text-[var(--gray-semidark)]">
                          Escribe al menos 2 caracteres para agregar una
                          preferencia propia.
                        </li>
                      )}
                  </ul>
                </div>
              )}
            </div>

            {/* Sección "Seleccionadas" siempre visible con altura fija constante + scroll horizontal en 1 fila */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 h-[20px]">
                <p className="bci-footnote font-bold text-[var(--gray-dark)] leading-none">
                  Seleccionadas ({selectedExtraTags.length})
                </p>
                {selectedExtraTags.length > 0 && (
                  <span className="bci-micro text-[var(--gray-semidark)] font-semibold leading-none">
                    Desliza →
                  </span>
                )}
              </div>

              <div
                ref={selectedExtrasRailRef}
                className="h-[46px] rounded-2xl bg-white border border-[var(--border-card)] px-2.5 flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar"
              >
                {selectedExtraTags.length === 0 ? (
                  <p className="bci-footnote text-[var(--gray-semidark)] whitespace-nowrap truncate">
                    Tus selecciones aparecerán aquí
                  </p>
                ) : (
                  selectedExtraTags.map((tag) => {
                    const imp = normalizePreferenceImportance(tag.priority);
                    const pillColors =
                      imp === 'ideal'
                        ? 'bg-[var(--orange-normal)] border-[var(--orange-dark)] text-white'
                        : imp === 'descartar'
                        ? 'bg-[var(--red-normal)] border-[var(--red-dark)] text-white'
                        : 'bg-[var(--blue-normal)] border-[var(--blue-dark)] text-white';

                    return (
                      <div
                        key={tag.id}
                        className={`h-[34px] shrink-0 inline-flex items-center rounded-full border overflow-hidden shadow-2xs whitespace-nowrap ${pillColors}`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            captureTapAnchor(e.currentTarget);
                            handleRotateExtraClosed(tag.id);
                          }}
                          aria-label={`${tag.label} (${getImportanceLabel(imp)}). Toca para rotar entre Descartar, Opcional e Ideal.`}
                          className="h-full pl-3 pr-1.5 inline-flex items-center cursor-pointer active:scale-[0.98]"
                        >
                          <span className="bci-micro font-bold text-white whitespace-nowrap">
                            {tag.label}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            captureTapAnchor(e.currentTarget);
                            removeTag(tag.id);
                          }}
                          aria-label={`Quitar ${tag.label}`}
                          className="h-full pr-2.5 pl-1 hover:opacity-75 cursor-pointer inline-flex items-center"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Todas las categorías desplegables colapsadas por defecto */}
            <div className="space-y-2">
              {step3Categories.map((group) => {
                const selectedInGroup = group.items.filter(
                  (label) => getTagImportance(label) !== 'none'
                ).length;

                return (
                  <details
                    key={group.id}
                    className="bci-disclosure bci-card rounded-2xl"
                  >
                    <summary className="min-h-[50px] px-3.5 py-2.5 flex items-center justify-between gap-2 bci-secondary font-bold text-[var(--gray-dark)] select-none">
                      <span className="flex items-center gap-2 min-w-0">
                        <ChevronDown
                          className="bci-disclosure-chevron w-4 h-4 text-[var(--gray-dark)] shrink-0"
                          aria-hidden="true"
                        />
                        {group.id === 'personalizadas' && (
                          <Sparkles
                            className="w-4 h-4 text-[var(--orange-normal)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{group.title}</span>
                      </span>

                      <span
                        className={`shrink-0 px-2.5 py-0.5 rounded-full bci-micro font-bold ${
                          selectedInGroup > 0
                            ? 'bg-[var(--green-normal)] text-white'
                            : 'bg-[var(--surface-page)] text-[var(--gray-dark)] border border-[var(--border-card)]'
                        }`}
                      >
                        {selectedInGroup}
                      </span>
                    </summary>

                    <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-card)] flex flex-wrap gap-2">
                      {group.items.map((label) => {
                        const imp = getTagImportance(label);
                        return (
                          <button
                            key={label}
                            type="button"
                            onClick={(e) => {
                              captureTapAnchor(e.currentTarget);
                              cycleTagState(
                                label,
                                group.category,
                                group.id === 'personalizadas'
                              );
                            }}
                            aria-pressed={imp !== 'none'}
                            aria-label={`${label}: ${getImportanceLabel(imp)}`}
                            className={`min-h-[40px] px-3.5 py-1.5 rounded-full border bci-footnote font-bold transition-all active:scale-[0.97] cursor-pointer ${getChipStyleByImportance(
                              imp
                            )}`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </details>
                );
              })}
            </div>
          </div>
        )}

        {/* Barra de acción clara en Desktop Web */}
        {isDesktopWeb && (
          <div className="pt-4 mt-2 border-t border-[var(--border-card)] flex items-center justify-between gap-3">
            {canGoBack ? (
              <button
                type="button"
                onClick={handleBack}
                className="bci-btn-secondary"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{currentStep > 1 ? 'Paso anterior' : 'Volver'}</span>
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={handleNext}
              disabled={!canGoNext}
              className="bci-btn-primary px-6"
            >
              <span>
                {currentStep < 3
                  ? 'Continuar al siguiente paso'
                  : 'Guardar mi hogar ideal'}
              </span>
              {currentStep < 3 ? (
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Check className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
              )}
            </button>
          </div>
        )}

        {/* Acción discreta para volver al resumen cuando se está en modo edición directa (móvil) */}
        {!isDesktopWeb && hasCompletedInitialArchetype && onCancel && (
          <div className="pt-2">
            <button
              type="button"
              disabled={!hasIdealPropertyType}
              onClick={onCancel}
              className="bci-btn-secondary w-full"
            >
              Volver al resumen
            </button>
          </div>
        )}
        </div>
      </OverlayScrollArea>
      </div>
    </div>
  );
};
