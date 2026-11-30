import {
  ActiveTargetProperty,
  DepositRecord,
  FinancialEvent,
  FinancialMetrics,
  HousingArchetype,
  MatchBreakdownItem,
  MonthlySavingsAssessment,
  PreferenceImportance,
  PreferencePriority,
  PreferenceTag,
  PropertyListing,
  PropertyType,
  ScoredProperty,
} from '../types/app';
import { MOCK_PROPERTIES } from '../data/mockProperties';
import {
  calculateDistanceKm,
  COMMUNE_COORDS,
  CommuneCoordEntry,
  findChileLocationByName,
  getCommuneCoord,
  normalizeSearchText,
} from '../data/chileLocations';

export { calculateDistanceKm, COMMUNE_COORDS };

export const DEFAULT_UF_CLP = 40000;
export const DEFAULT_DOWN_PAYMENT_PERCENT = 20;
export const DEFAULT_UNLOCK_THRESHOLD_PERCENT = 85;

/**
 * Pesos oficiales de compatibilidad BciHome (escala 0–100):
 * - descartar: 1 / 100
 * - none (no seleccionado): 35 / 100
 * - opcional: 70 / 100
 * - ideal: 100 / 100
 */
export const IMPORTANCE_SCORE_MAP: Record<PreferenceImportance, number> = {
  descartar: 1,
  none: 35,
  opcional: 70,
  ideal: 100,
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  departamento: 'Departamento',
  casa: 'Casa',
  parcela: 'Parcela',
  terreno: 'Terreno vacío',
};

/**
 * Mapea cualquier valor de prioridad (actual o heredado de localStorage)
 * al nuevo tipo canónico `PreferenceImportance`.
 */
export function normalizePreferenceImportance(
  raw: unknown
): PreferenceImportance {
  if (typeof raw !== 'string') return 'none';
  const v = raw.trim().toLowerCase();
  if (v === 'ideal' || v === 'indispensable' || v === 'imprescindible') {
    return 'ideal';
  }
  if (
    v === 'opcional' ||
    v === 'preferible' ||
    v === 'me_gustaria' ||
    v === 'extra'
  ) {
    return 'opcional';
  }
  if (v === 'descartar') {
    return 'descartar';
  }
  return 'none';
}

/**
 * Ciclo estándar de toques de BciHome (progresión ascendente):
 * 0 (none) -> 1 (descartar) -> 2 (opcional) -> 3 (ideal) -> 4 (none).
 */
export function cyclePreferenceImportance(
  current: PreferenceImportance
): PreferenceImportance {
  switch (current) {
    case 'none':
      return 'descartar';
    case 'descartar':
      return 'opcional';
    case 'opcional':
      return 'ideal';
    case 'ideal':
    default:
      return 'none';
  }
}

/**
 * Devuelve el `PropertyType` correspondiente a una etiqueta de categoría 'tipo'.
 */
export function parsePropertyTypeLabel(label: string): PropertyType | null {
  const lower = label.trim().toLowerCase();
  if (lower.includes('departamento') || lower.includes('depto')) {
    return 'departamento';
  }
  if (lower.includes('casa')) return 'casa';
  if (lower.includes('parcela')) return 'parcela';
  if (lower.includes('terreno')) return 'terreno';
  return null;
}

/**
 * Garantiza la regla de unicidad de vivienda Ideal:
 * solo puede existir un tipo de propiedad en estado `ideal`.
 * Si `preferredIdealType` pasa a `ideal`, cualquier otro tipo `ideal` baja a `opcional`.
 */
export function enforceSingleIdealPropertyType(
  tags: PreferenceTag[],
  preferredIdealType?: PropertyType
): PreferenceTag[] {
  let seenIdeal = false;
  return tags.map((tag) => {
    if (tag.category !== 'tipo') return tag;
    const importance = normalizePreferenceImportance(tag.priority);
    if (importance !== 'ideal') {
      return { ...tag, priority: importance };
    }
    const tagType = parsePropertyTypeLabel(tag.label);
    if (preferredIdealType) {
      if (tagType === preferredIdealType) {
        seenIdeal = true;
        return { ...tag, priority: 'ideal' };
      }
      return { ...tag, priority: 'opcional' };
    }
    if (!seenIdeal) {
      seenIdeal = true;
      return { ...tag, priority: 'ideal' };
    }
    return { ...tag, priority: 'opcional' };
  });
}

/**
 * Aplica un toque a una tarjeta de tipo de vivienda respetando el ciclo
 * `none -> opcional -> ideal -> descartar -> none` y la regla de unicidad de vivienda `ideal`.
 */
export function cyclePropertyTypeInTags(
  tags: PreferenceTag[],
  type: PropertyType
): PreferenceTag[] {
  const existing = tags.find(
    (t) => t.category === 'tipo' && parsePropertyTypeLabel(t.label) === type
  );
  const currentImportance: PreferenceImportance = existing
    ? normalizePreferenceImportance(existing.priority)
    : 'none';
  const nextImportance = cyclePreferenceImportance(currentImportance);

  const withoutThis = tags.filter(
    (t) => !(t.category === 'tipo' && parsePropertyTypeLabel(t.label) === type)
  );

  if (nextImportance === 'none') {
    return withoutThis;
  }

  const nextTag: PreferenceTag = {
    id: `tipo-${type}`,
    label: PROPERTY_TYPE_LABELS[type],
    category: 'tipo',
    priority: nextImportance,
  };

  const combined = [...withoutThis, nextTag];
  return nextImportance === 'ideal'
    ? enforceSingleIdealPropertyType(combined, type)
    : combined;
}

/**
 * Extrae el mapa de importancia por cada tipo de vivienda desde `archetype.tags`.
 */
export function getPropertyTypeImportances(
  archetype: HousingArchetype
): Record<PropertyType, PreferenceImportance> {
  const map: Record<PropertyType, PreferenceImportance> = {
    departamento: 'none',
    casa: 'none',
    parcela: 'none',
    terreno: 'none',
  };

  let hasAnyTypeTag = false;
  for (const tag of archetype.tags) {
    if (tag.category !== 'tipo') continue;
    const pt = parsePropertyTypeLabel(tag.label);
    if (!pt) continue;
    hasAnyTypeTag = true;
    map[pt] = normalizePreferenceImportance(tag.priority);
  }

  if (!hasAnyTypeTag && archetype.propertyType) {
    map[archetype.propertyType] = 'ideal';
  }

  return map;
}

/**
 * Indica si el arquetipo tiene al menos un tipo de vivienda definido como `ideal`.
 * Un tipo marcado únicamente como `opcional` o `descartar` NO cuenta como vivienda Ideal.
 */
export function hasIdealPropertyType(archetype: HousingArchetype): boolean {
  const typeImportances = getPropertyTypeImportances(archetype);
  return (Object.values(typeImportances) as PreferenceImportance[]).includes(
    'ideal'
  );
}

/**
 * Decaimiento progresivo por distancia para dormitorios y baños:
 * - diff === 0 -> 100
 * - diff === 1 -> 75
 * - diff === 2 -> 45
 * - diff >= 3 -> 15
 */
export function getRoomDistanceScore(actual: number, target: number): number {
  const diff = Math.abs(actual - target);
  if (diff === 0) return 100;
  if (diff === 1) return 75;
  if (diff === 2) return 45;
  return 15;
}

/**
 * Formatea montos en Pesos Chilenos (CLP) con separador de miles '.' y sin decimales.
 * Ejemplo: 18000000 -> "$18.000.000"
 */
export function formatCLP(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return safe < 0 ? `-$${absFormatted}` : `$${absFormatted}`;
}

/**
 * Formatea montos en Unidades de Fomento (UF) diferenciados claramente.
 * Ejemplo: 4500 -> "4.500 UF"
 */
export function formatUF(ufAmount: number, decimals = 0): string {
  if (!Number.isFinite(ufAmount)) return '0 UF';
  const rounded =
    decimals > 0 ? Number(ufAmount.toFixed(decimals)) : Math.round(ufAmount);
  const [intPart, decPart] = rounded.toString().split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decPart ? `${formattedInt},${decPart} UF` : `${formattedInt} UF`;
}

/**
 * Formatea una duración en meses a lenguaje natural en años y meses.
 * Ejemplos:
 * - 63 -> "5 años y 3 meses"
 * - 12 -> "1 año"
 * - 13 -> "1 año y 1 mes"
 * - 7 -> "7 meses"
 * - 0 -> "¡Pie alcanzado!"
 */
export function formatDurationYearsMonths(totalMonths: number | null): string {
  if (totalMonths === null || !Number.isFinite(totalMonths) || totalMonths < 0) {
    return 'Sin proyección';
  }
  const rounded = Math.ceil(totalMonths);
  if (rounded === 0) {
    return '¡Pie alcanzado!';
  }
  if (rounded < 12) {
    return rounded === 1 ? '1 mes' : `${rounded} meses`;
  }
  const years = Math.floor(rounded / 12);
  const remMonths = rounded % 12;
  const yearsLabel = years === 1 ? '1 año' : `${years} años`;
  if (remMonths === 0) {
    return yearsLabel;
  }
  const monthsLabel = remMonths === 1 ? '1 mes' : `${remMonths} meses`;
  return `${yearsLabel} y ${monthsLabel}`;
}

/**
 * Calcula el monto mensual recomendado de ahorro según ingresos y gastos detectados.
 * Para el perfil base ($2.500.000 ingresos / $1.600.000 gastos -> $900.000 margen), retorna $600.000.
 */
export function getRecommendedMonthlySavingsCLP(
  monthlyIncomeCLP: number,
  monthlyExpensesCLP: number
): number {
  const margin = Math.max(0, monthlyIncomeCLP - monthlyExpensesCLP);
  if (margin <= 0) return 0;
  const rawRecommended = Math.min(margin * (2 / 3), monthlyIncomeCLP * 0.24);
  const rounded = Math.round(rawRecommended / 50000) * 50000;
  return Math.max(50000, Math.min(margin, rounded));
}

/**
 * Evalúa la salud financiera de la meta de ahorro mensual elegida por el usuario
 * respecto a sus ingresos y margen disponible real (bajo / equilibrado / alto / supera ingresos).
 */
export function assessMonthlySavingsGoal(
  monthlyGoalCLP: number,
  monthlyIncomeCLP: number,
  monthlyExpensesCLP: number
): MonthlySavingsAssessment {
  const safeGoal = Number.isFinite(monthlyGoalCLP)
    ? Math.max(0, Math.round(monthlyGoalCLP))
    : 0;
  const safeIncome = Math.max(0, monthlyIncomeCLP);
  const safeExpenses = Math.max(0, monthlyExpensesCLP);
  const availableMarginCLP = Math.max(0, safeIncome - safeExpenses);
  const remainingAfterSavingsCLP = availableMarginCLP - safeGoal;
  const incomeRatioPercent =
    safeIncome > 0 ? Math.round((safeGoal / safeIncome) * 100) : 0;
  const recommendedCLP = getRecommendedMonthlySavingsCLP(
    safeIncome,
    safeExpenses
  );

  if (safeGoal <= 0) {
    return {
      tier: 'too_low',
      monthlyGoalCLP: safeGoal,
      monthlyIncomeCLP: safeIncome,
      monthlyExpensesCLP: safeExpenses,
      availableMarginCLP,
      remainingAfterSavingsCLP,
      incomeRatioPercent,
      recommendedCLP,
      canConfirm: false,
      headline: 'Ingresa un monto mensual para comenzar',
      message:
        'Define cuánto quieres destinar cada mes a tu pie para proyectar tu plazo en años y meses.',
    };
  }

  if (safeIncome > 0 && safeGoal > safeIncome) {
    return {
      tier: 'exceeds_income',
      monthlyGoalCLP: safeGoal,
      monthlyIncomeCLP: safeIncome,
      monthlyExpensesCLP: safeExpenses,
      availableMarginCLP,
      remainingAfterSavingsCLP,
      incomeRatioPercent,
      recommendedCLP,
      canConfirm: true,
      headline: 'Supera tus ingresos registrados en Bci',
      message: `Este monto supera tus ingresos detectados (${formatCLP(
        safeIncome
      )}). Puedes continuar si cuentas con ingresos externos o apoyo familiar.`,
    };
  }

  const highThreshold =
    availableMarginCLP > 0
      ? Math.min(availableMarginCLP, Math.round(availableMarginCLP * (5 / 6)))
      : 0;

  if (safeGoal > highThreshold || safeGoal > availableMarginCLP) {
    const exceedsMargin = safeGoal > availableMarginCLP;
    return {
      tier: 'too_high',
      monthlyGoalCLP: safeGoal,
      monthlyIncomeCLP: safeIncome,
      monthlyExpensesCLP: safeExpenses,
      availableMarginCLP,
      remainingAfterSavingsCLP,
      incomeRatioPercent,
      recommendedCLP,
      canConfirm: true,
      headline: exceedsMargin
        ? 'Compromete tus gastos básicos mensuales'
        : 'Meta exigente con poco colchón mensual',
      message: exceedsMargin
        ? `Este monto supera tu margen disponible (${formatCLP(
            availableMarginCLP
          )}) y podría comprometer tus gastos base, aumentando el riesgo de abandonar la meta a mitad de camino.`
        : `Destinar ${formatCLP(
            safeGoal
          )} al mes deja un margen muy acotado (${formatCLP(
            Math.max(0, remainingAfterSavingsCLP)
          )}) para emergencias o imprevistos, lo que eleva el riesgo de desistir.`,
    };
  }

  const lowThreshold = Math.max(250000, Math.round(safeIncome * 0.1));
  if (safeGoal < lowThreshold) {
    return {
      tier: 'too_low',
      monthlyGoalCLP: safeGoal,
      monthlyIncomeCLP: safeIncome,
      monthlyExpensesCLP: safeExpenses,
      availableMarginCLP,
      remainingAfterSavingsCLP,
      incomeRatioPercent,
      recommendedCLP,
      canConfirm: true,
      headline: 'Todo aporte suma, pero el plazo será muy extenso',
      message: `Este monto representa menos del 10% de tus ingresos (${incomeRatioPercent}%). Reunir el pie tomará bastante tiempo y quedarás más expuesto a alzas de mercado; si tu realidad lo permite, acércate a ${formatCLP(
        recommendedCLP
      )}/mes.`,
    };
  }

  return {
    tier: 'balanced',
    monthlyGoalCLP: safeGoal,
    monthlyIncomeCLP: safeIncome,
    monthlyExpensesCLP: safeExpenses,
    availableMarginCLP,
    remainingAfterSavingsCLP,
    incomeRatioPercent,
    recommendedCLP,
    canConfirm: true,
    headline: 'Balance saludable entre velocidad y calidad de vida',
    message: `Con ${formatCLP(
      safeGoal
    )} al mes avanzas a buen ritmo hacia tu pie manteniendo ${formatCLP(
      Math.max(0, remainingAfterSavingsCLP)
    )} libres sobre tus gastos base para disfrutar tu mes con tranquilidad.`,
  };
}

/**
 * Condición estricta del 100% del pie para habilitar "Solicitar evaluación Bci" en una vivienda específica.
 */
export function canRequestBciEvaluationForProperty(
  currentSavingsCLP: number,
  propertyDownPaymentCLP: number,
  ufValueCLP = DEFAULT_UF_CLP
): boolean {
  if (
    !Number.isFinite(currentSavingsCLP) ||
    !Number.isFinite(propertyDownPaymentCLP) ||
    propertyDownPaymentCLP <= 0 ||
    ufValueCLP <= 0
  ) {
    return false;
  }
  const currentSavingsUF = currentSavingsCLP / ufValueCLP;
  const requiredDownPaymentUF = propertyDownPaymentCLP / ufValueCLP;
  return currentSavingsUF + 1e-6 >= requiredDownPaymentUF;
}

/**
 * Sincroniza los campos estructurados del arquetipo (`propertyType`, `communes`, `bedrooms`, `bathrooms`)
 * a partir de su lista de etiquetas (`tags`) normalizadas al sistema `PreferenceImportance`.
 */
export function syncArchetypeFromTags(
  current: HousingArchetype,
  rawTags: Array<
    Omit<PreferenceTag, 'priority'> & { priority: PreferencePriority }
  >
): HousingArchetype {
  const normalizedTags: PreferenceTag[] = enforceSingleIdealPropertyType(
    rawTags
      .map((t) => ({
        ...t,
        priority: normalizePreferenceImportance(t.priority),
      }))
      .filter((t) => t.priority !== 'none')
  );

  let idealPropertyType: PropertyType | null = null;
  let opcionalPropertyType: PropertyType | null = null;
  const idealCommunes: string[] = [];
  const opcionalCommunes: string[] = [];
  let region = '';
  let bedrooms: number | null = null;
  let bathrooms: number | null = null;

  const knownRegions = [
    'Región Metropolitana',
    'Valparaíso',
    'Biobío',
    'Otra región',
  ];

  for (const tag of normalizedTags) {
    const lower = tag.label.toLowerCase();
    if (tag.category === 'tipo') {
      const pt = parsePropertyTypeLabel(tag.label);
      if (!pt) continue;
      if (tag.priority === 'ideal') {
        idealPropertyType = pt;
      } else if (tag.priority === 'opcional' && !opcionalPropertyType) {
        opcionalPropertyType = pt;
      }
    } else if (tag.category === 'ubicacion') {
      if (tag.priority === 'descartar') continue;
      const matchedRegion = knownRegions.find(
        (r) => r.toLowerCase() === lower
      );
      if (matchedRegion) {
        region = matchedRegion;
      } else {
        const locMeta = findChileLocationByName(tag.label);
        if (!region && locMeta?.region) {
          region = locMeta.region;
        }
        if (tag.priority === 'ideal') {
          if (!idealCommunes.includes(tag.label)) idealCommunes.push(tag.label);
        } else if (tag.priority === 'opcional') {
          if (
            !idealCommunes.includes(tag.label) &&
            !opcionalCommunes.includes(tag.label)
          ) {
            opcionalCommunes.push(tag.label);
          }
        }
      }
    } else if (tag.category === 'interior') {
      if (tag.priority === 'descartar') continue;
      if (lower.includes('1 dormitorio')) bedrooms = 1;
      else if (lower.includes('2 dormitorios')) bedrooms = 2;
      else if (lower.includes('3 dormitorios')) bedrooms = 3;
      else if (lower.includes('4 o más dormitorios') || lower.includes('4 dormitorios'))
        bedrooms = 4;
      else if (lower.includes('5 dormitorios')) bedrooms = 5;

      if (lower.includes('1 baño')) bathrooms = 1;
      else if (lower.includes('2 baños')) bathrooms = 2;
      else if (lower.includes('3 o más baños') || lower.includes('3 baños'))
        bathrooms = 3;
      else if (lower.includes('4 baños')) bathrooms = 4;
    }
  }

  const propertyType = idealPropertyType ?? opcionalPropertyType;
  const communes = [...idealCommunes, ...opcionalCommunes];

  return {
    ...current,
    propertyType,
    region,
    communes,
    bedrooms,
    bathrooms,
    tags: normalizedTags,
  };
}

/**
 * Calcula el precio estimado en UF según el arquetipo actual.
 * Respeta exactamente 4.500 UF para el arquetipo demostrativo base (Departamento 2D/2B en Ñuñoa)
 * y recalcula dinámicamente ante cualquier cambio de comuna, tipo de propiedad o características.
 */
export function calculateArchetypeEstimatedUF(
  archetype: HousingArchetype
): number {
  if (
    archetype.customEstimatedPriceUF &&
    archetype.customEstimatedPriceUF > 0
  ) {
    return archetype.customEstimatedPriceUF;
  }

  // Sin tipo de vivienda Ideal definido aún (ej. vacío, 1 toque "Descartar" o 2 toques "Opcional") -> 0 UF
  if (!archetype.propertyType || !hasIdealPropertyType(archetype)) {
    return 0;
  }

  const propType = archetype.propertyType;
  const rawPrimaryLocation = archetype.communes[0] || archetype.region || '';
  const resolvedLoc = rawPrimaryLocation
    ? findChileLocationByName(rawPrimaryLocation)
    : undefined;
  const primaryCommune =
    resolvedLoc?.kind === 'Barrio' && resolvedLoc.parentComuna
      ? resolvedLoc.parentComuna
      : resolvedLoc?.kind === 'Región'
      ? resolvedLoc.region.replace(/^Región\s+(de\s+la\s+|del\s+|de\s+)/i, '')
      : rawPrimaryLocation;
  const beds = archetype.bedrooms ?? (propType === 'terreno' ? 0 : 2);
  const baths = archetype.bathrooms ?? (propType === 'terreno' ? 0 : 2);

  // Caso canónico inicial (Escenario base 4.500 UF)
  const isCanonicalNunoaDepto =
    propType === 'departamento' &&
    primaryCommune.toLowerCase() === 'ñuñoa' &&
    beds === 2 &&
    baths === 2 &&
    archetype.communes.length <= 1;

  if (isCanonicalNunoaDepto) {
    return 4500;
  }

  // Precios base en UF según comuna / región
  const communeBaseUF: Record<string, number> = {
    vitacura: 7200,
    'lo barnechea': 7400,
    'las condes': 6200,
    'la reina': 5400,
    providencia: 5200,
    ñuñoa: 4300,
    'la florida': 3900,
    macul: 3500,
    'santiago centro': 3100,
    'puente alto': 3450,
    'viña del mar': 4100,
    concón: 4600,
    valparaíso: 3300,
    concepción: 3750,
    'san pedro de la paz': 3950,
    biobío: 3600,
    'la serena': 3600,
    antofagasta: 4100,
    temuco: 3500,
    'puerto montt': 3550,
    valdivia: 3800,
    'otras comunas': 3800,
  };

  const communeKey = primaryCommune.toLowerCase();
  let baseUF = communeBaseUF[communeKey] ?? 4000;

  const regionNorm = normalizeSearchText(resolvedLoc?.region || archetype.region || '');
  if (regionNorm.includes('valparaiso') && !communeBaseUF[communeKey]) {
    baseUF = 3350;
  } else if (regionNorm.includes('biobio') && !communeBaseUF[communeKey]) {
    baseUF = 3650;
  }

  // Factor por tipo de propiedad (terreno vacío con referencia realista del mercado chileno)
  const typeMultiplier: Record<PropertyType, number> = {
    departamento: 1.0,
    casa: 1.12,
    parcela: 1.18,
    terreno: 0.72,
  };

  let estimated = baseUF * typeMultiplier[propType];

  if (propType !== 'terreno') {
    // Ajuste por dormitorios (referencia 2D)
    estimated += (beds - 2) * 420;
    // Ajuste por baños (referencia 2B)
    estimated += (baths - 2) * 180;
  }

  // Ajuste moderado por características exteriores ideales
  const exteriorCount = archetype.tags.filter(
    (t) =>
      t.category === 'exterior' &&
      normalizePreferenceImportance(t.priority) === 'ideal'
  ).length;
  estimated += exteriorCount * 90;

  // Redondear a múltiplos de 50 UF con límites razonables
  const rounded = Math.round(estimated / 50) * 50;
  return Math.max(1800, Math.min(12000, rounded));
}

/**
 * Genera una descripción en lenguaje natural del arquetipo actual.
 */
export function buildArchetypeSummaryText(archetype: HousingArchetype): string {
  if (archetype.targetPropertyTitle) {
    return `Tu meta actual es "${archetype.targetPropertyTitle}" (${
      archetype.communes[0] || archetype.region
    }).`;
  }

  const typeLabel =
    archetype.propertyType === 'casa'
      ? 'una casa'
      : archetype.propertyType === 'parcela'
      ? 'una parcela'
      : archetype.propertyType === 'terreno'
      ? 'un terreno vacío'
      : archetype.propertyType === 'departamento'
      ? 'un departamento'
      : 'tu próximo hogar';

  const roomsParts: string[] = [];
  if (
    archetype.propertyType === 'departamento' ||
    archetype.propertyType === 'casa'
  ) {
    if (archetype.bedrooms) {
      roomsParts.push(
        `${archetype.bedrooms} ${
          archetype.bedrooms === 1 ? 'dormitorio' : 'dormitorios'
        }`
      );
    }
    if (archetype.bathrooms) {
      roomsParts.push(
        `${archetype.bathrooms} ${archetype.bathrooms === 1 ? 'baño' : 'baños'}`
      );
    }
  }

  const roomsText =
    roomsParts.length > 0 ? ` de ${roomsParts.join(' y ')}` : '';

  const locationText =
    archetype.communes.length > 0
      ? ` en ${archetype.communes.slice(0, 3).join(', ')}`
      : archetype.region
      ? ` en ${archetype.region}`
      : '';

  const extraTags = archetype.tags
    .filter((t) => {
      const imp = normalizePreferenceImportance(t.priority);
      return (
        (t.category === 'conectividad' || t.category === 'exterior') &&
        (imp === 'ideal' || imp === 'opcional')
      );
    })
    .slice(0, 2)
    .map((t) => t.label.toLowerCase());

  const extraText = extraTags.length > 0 ? `, ${extraTags.join(' y ')}` : '';

  return `Tu objetivo podría ser ${typeLabel}${roomsText}${locationText}${extraText}.`;
}

export const NAMED_RM_COMMUNES: readonly string[] = [
  'ñuñoa',
  'providencia',
  'la florida',
  'santiago centro',
  'las condes',
  'macul',
  'puente alto',
  'vitacura',
];

export const MAIN_REGIONS: readonly string[] = [
  'región metropolitana',
  'valparaíso',
  'biobío',
];

export interface RelaxationSuggestion {
  tag: PreferenceTag;
  resultCount: number;
}

export interface AlmostMatchingProperty {
  property: PropertyListing;
  missingTag: PreferenceTag;
}

export function calculateEstimatedDateLabel(
  monthsRemaining: number | null
): string | null {
  if (monthsRemaining === null || !Number.isFinite(monthsRemaining)) {
    return null;
  }
  if (monthsRemaining <= 0) {
    return 'Meta alcanzada hoy';
  }
  const baseDate = new Date(2026, 10, 1); // Noviembre 2026 como referencia consistente
  baseDate.setMonth(baseDate.getMonth() + monthsRemaining);
  const monthNames = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ];
  return `${monthNames[baseDate.getMonth()]} de ${baseDate.getFullYear()}`;
}

function stripRegionPrefix(region: string): string {
  return normalizeSearchText(region).replace(
    /^region\s+(de\s+la\s+|del\s+|de\s+)?/,
    ''
  );
}

function isRegionOnlyTag(t: PreferenceTag): boolean {
  const loc = findChileLocationByName(t.label);
  if (loc) {
    return loc.kind === 'Región';
  }
  const l = normalizeSearchText(t.label);
  return (
    l.startsWith('region ') ||
    l === 'otra region' ||
    l === 'biobio'
  );
}

interface LocationEvaluationResult {
  importance: PreferenceImportance;
  matchedLabel: string | null;
  score: number;
  globalMultiplier: number;
  globalCap: number;
  distanceKm?: number;
  isDifferentRegion: boolean;
  referenceLocation?: string;
  propertyRegion: string;
  impact: 'positive' | 'neutral' | 'negative';
  matched: boolean;
  reason: string;
}

function resolvePropertyLocationImportance(
  prop: PropertyListing,
  locationTags: PreferenceTag[]
): { importance: PreferenceImportance; matchedLabel: string | null } {
  const propCommuneNorm = normalizeSearchText(prop.commune);
  const propNeighborhoodNorm = normalizeSearchText(prop.neighborhood || '');
  const propRegionNorm = stripRegionPrefix(prop.region);

  // 1. Coincidencia directa por barrio o comuna
  const directMatch = locationTags.find((t) => {
    const tagNorm = normalizeSearchText(t.label);
    return (
      tagNorm === propCommuneNorm ||
      (propNeighborhoodNorm &&
        (propNeighborhoodNorm.includes(tagNorm) ||
          tagNorm.includes(propNeighborhoodNorm)))
    );
  });
  if (directMatch) {
    return {
      importance: normalizePreferenceImportance(directMatch.priority),
      matchedLabel: directMatch.label,
    };
  }

  // 1b. Coincidencia por barrio cuya comuna padre coincide con la comuna de la propiedad
  const barrioParentMatch = locationTags.find((t) => {
    const loc = findChileLocationByName(t.label);
    return (
      loc?.kind === 'Barrio' &&
      loc.parentComuna &&
      normalizeSearchText(loc.parentComuna) === propCommuneNorm
    );
  });
  if (barrioParentMatch) {
    return {
      importance: normalizePreferenceImportance(barrioParentMatch.priority),
      matchedLabel: barrioParentMatch.label,
    };
  }

  // 2. Comodín "Otras comunas"
  const wildcardOtherCommunes = locationTags.find(
    (t) => normalizeSearchText(t.label) === 'otras comunas'
  );
  if (
    wildcardOtherCommunes &&
    !NAMED_RM_COMMUNES.some((c) => normalizeSearchText(c) === propCommuneNorm)
  ) {
    return {
      importance: normalizePreferenceImportance(wildcardOtherCommunes.priority),
      matchedLabel: wildcardOtherCommunes.label,
    };
  }

  // 3. Coincidencia por región (acepta "Región de Valparaíso", "Biobío", etc.)
  const hasSpecificCommunesOrBarrios = locationTags.some(
    (t) => !isRegionOnlyTag(t) && normalizeSearchText(t.label) !== 'otras comunas'
  );

  const directRegion = locationTags.find((t) => {
    if (!isRegionOnlyTag(t)) return false;
    const tagRegionNorm = stripRegionPrefix(t.label);
    return (
      tagRegionNorm === propRegionNorm ||
      propRegionNorm.includes(tagRegionNorm) ||
      tagRegionNorm.includes(propRegionNorm)
    );
  });

  if (directRegion) {
    // Si es una región explícita (ej. el usuario buscó y eligió "Región de Valparaíso"),
    // aplicarla siempre salvo el tag genérico por defecto "Región Metropolitana" cuando ya hay comunas RM específicas.
    const isDefaultRmWithSpecifics =
      normalizeSearchText(directRegion.label) === 'region metropolitana' &&
      hasSpecificCommunesOrBarrios;
    if (!isDefaultRmWithSpecifics) {
      return {
        importance: normalizePreferenceImportance(directRegion.priority),
        matchedLabel: directRegion.label,
      };
    }
  }

  const wildcardOtherRegion = locationTags.find(
    (t) => normalizeSearchText(t.label) === 'otra region'
  );
  if (
    wildcardOtherRegion &&
    !MAIN_REGIONS.some((mr) => stripRegionPrefix(mr) === propRegionNorm)
  ) {
    return {
      importance: normalizePreferenceImportance(wildcardOtherRegion.priority),
      matchedLabel: wildcardOtherRegion.label,
    };
  }

  return { importance: 'none', matchedLabel: null };
}

/**
 * Evalúa puntaje de ubicación y penalización por distancia geográfica / cambio de región.
 * Solo aplica penalización geográfica cuando el usuario marcó al menos una ubicación como `ideal` u `opcional`.
 */
function evaluatePropertyLocation(
  prop: PropertyListing,
  locationTags: PreferenceTag[]
): LocationEvaluationResult {
  const direct = resolvePropertyLocationImportance(prop, locationTags);
  const propCoord = getCommuneCoord(prop.commune, prop.region);
  const canonicalPropRegion = propCoord?.region || prop.region;
  const propRegionNorm = stripRegionPrefix(canonicalPropRegion);

  if (direct.importance === 'descartar') {
    return {
      importance: 'descartar',
      matchedLabel: direct.matchedLabel,
      score: IMPORTANCE_SCORE_MAP.descartar,
      globalMultiplier: 1,
      globalCap: 100,
      isDifferentRegion: false,
      propertyRegion: canonicalPropRegion,
      impact: 'negative',
      matched: true,
      reason: `Sector descartado: ${prop.commune} (1/100)`,
    };
  }

  if (direct.importance === 'ideal') {
    return {
      importance: 'ideal',
      matchedLabel: direct.matchedLabel,
      score: 100,
      globalMultiplier: 1,
      globalCap: 100,
      isDifferentRegion: false,
      propertyRegion: canonicalPropRegion,
      impact: 'positive',
      matched: true,
      reason: `Ubicada en tu sector ideal: ${prop.commune} (100/100)`,
    };
  }

  if (direct.importance === 'opcional') {
    return {
      importance: 'opcional',
      matchedLabel: direct.matchedLabel,
      score: 75,
      globalMultiplier: 1,
      globalCap: 100,
      isDifferentRegion: false,
      propertyRegion: canonicalPropRegion,
      impact: 'positive',
      matched: true,
      reason: `Ubicada en sector opcional: ${prop.commune} (75/100)`,
    };
  }

  // Extraer ubicaciones preferentes (ideal u opcional) con coordenadas válidas
  const preferredRefs: Array<{
    label: string;
    importance: 'ideal' | 'opcional';
    coord: CommuneCoordEntry;
    regionNorm: string;
    isRegionOnly: boolean;
  }> = [];

  for (const tag of locationTags) {
    const imp = normalizePreferenceImportance(tag.priority);
    if (imp !== 'ideal' && imp !== 'opcional') continue;
    const norm = normalizeSearchText(tag.label);
    if (norm === 'otras comunas' || norm === 'otra region') continue;
    const coord = getCommuneCoord(tag.label);
    if (!coord) continue;
    preferredRefs.push({
      label: tag.label,
      importance: imp,
      coord,
      regionNorm: stripRegionPrefix(coord.region),
      isRegionOnly: isRegionOnlyTag(tag),
    });
  }

  // Si no hay ubicaciones preferentes ni coordenadas de propiedad, mantener neutro (35/100)
  if (preferredRefs.length === 0 || !propCoord) {
    return {
      importance: 'none',
      matchedLabel: null,
      score: IMPORTANCE_SCORE_MAP.none,
      globalMultiplier: 1,
      globalCap: 100,
      isDifferentRegion: false,
      propertyRegion: canonicalPropRegion,
      impact: 'neutral',
      matched: false,
      reason: `Sector no seleccionado: ${prop.commune} (35/100)`,
    };
  }

  // Filtrar tags genéricos de región si el usuario ya eligió comunas/barrios específicos en esa misma región
  const regionsWithSpecifics = new Set(
    preferredRefs.filter((r) => !r.isRegionOnly).map((r) => r.regionNorm)
  );
  const effectiveRefs = preferredRefs.filter(
    (r) => !(r.isRegionOnly && regionsWithSpecifics.has(r.regionNorm))
  );

  // Priorizar referencias marcadas como `ideal`; si solo tiene `opcional`, usar las opcionales
  const sameRegionRefs = effectiveRefs.filter(
    (r) => r.regionNorm === propRegionNorm
  );

  if (sameRegionRefs.length > 0) {
    const sameRegionIdeals = sameRegionRefs.filter(
      (r) => r.importance === 'ideal'
    );
    const activePool =
      sameRegionIdeals.length > 0 ? sameRegionIdeals : sameRegionRefs;
    const refTier: 'ideal' | 'opcional' =
      sameRegionIdeals.length > 0 ? 'ideal' : 'opcional';

    let minDistKm = Infinity;
    let nearestLabel = activePool[0].label;
    for (const ref of activePool) {
      const dist = calculateDistanceKm(propCoord, ref.coord);
      if (dist < minDistKm) {
        minDistKm = dist;
        nearestLabel = ref.label;
      }
    }

    const roundedKm = Math.max(1, Math.round(minDistKm));
    const tierWord = refTier === 'ideal' ? 'ideal' : 'opcional';

    // Muy cercana / vecina (<= 6 km redondeados): penalización leve (~65-72 si ref es ideal)
    if (roundedKm <= 6) {
      const t = Math.min(1, Math.max(0, minDistKm / 6.5));
      const locScore =
        refTier === 'ideal'
          ? Math.round(72 - t * 7)
          : Math.round(62 - t * 6);
      return {
        importance: 'none',
        matchedLabel: null,
        score: locScore,
        globalMultiplier: 1,
        globalCap: 100,
        distanceKm: roundedKm,
        isDifferentRegion: false,
        referenceLocation: nearestLabel,
        propertyRegion: canonicalPropRegion,
        impact: 'neutral',
        matched: false,
        reason: `Ubicación: ${prop.commune} (a ~${roundedKm} km de tu sector ${tierWord}) · Comuna cercana`,
      };
    }

    // Distancia media (7 km a 14 km redondeados): penalización moderada (~40-55)
    if (roundedKm <= 14) {
      const t = Math.min(1, Math.max(0, (minDistKm - 6.5) / 8));
      const locScore =
        refTier === 'ideal'
          ? Math.round(55 - t * 15)
          : Math.round(48 - t * 13);
      const globalMultiplier = 0.97 - t * 0.11;
      return {
        importance: 'none',
        matchedLabel: null,
        score: locScore,
        globalMultiplier,
        globalCap: 85,
        distanceKm: roundedKm,
        isDifferentRegion: false,
        referenceLocation: nearestLabel,
        propertyRegion: canonicalPropRegion,
        impact: 'negative',
        matched: false,
        reason: `Ubicación: ${prop.commune} (a ~${roundedKm} km de tu sector ${tierWord}) · Penalización por distancia`,
      };
    }

    // Lejana dentro de la misma región (> 14 km): penalización fuerte (10-25 + castigo global)
    const t = Math.min(1, (minDistKm - 14) / 22);
    const locScore = Math.round(25 - t * 15);
    const globalMultiplier = 0.78 - t * 0.08;
    return {
      importance: 'none',
      matchedLabel: null,
      score: locScore,
      globalMultiplier,
      globalCap: 64,
      distanceKm: roundedKm,
      isDifferentRegion: false,
      referenceLocation: nearestLabel,
      propertyRegion: canonicalPropRegion,
      impact: 'negative',
      matched: false,
      reason: `Ubicación: ${prop.commune} (a ~${roundedKm} km de tu sector ${tierWord}) · Penalización por distancia`,
    };
  }

  // Otra región distinta a todas las ubicaciones preferentes: penalización muy alta (0-5 + castigo global)
  const idealRefs = effectiveRefs.filter((r) => r.importance === 'ideal');
  const globalPool = idealRefs.length > 0 ? idealRefs : effectiveRefs;
  let minDistKm = Infinity;
  let nearestLabel = globalPool[0].label;
  for (const ref of globalPool) {
    const dist = calculateDistanceKm(propCoord, ref.coord);
    if (dist < minDistKm) {
      minDistKm = dist;
      nearestLabel = ref.label;
    }
  }
  const roundedKm = Math.max(1, Math.round(minDistKm));
  const locScore = minDistKm <= 150 ? 4 : minDistKm <= 450 ? 2 : 0;

  return {
    importance: 'none',
    matchedLabel: null,
    score: locScore,
    globalMultiplier: 0.58,
    globalCap: 46,
    distanceKm: roundedKm,
    isDifferentRegion: true,
    referenceLocation: nearestLabel,
    propertyRegion: canonicalPropRegion,
    impact: 'negative',
    matched: false,
    reason: `Otra región (${canonicalPropRegion}) · Penalización regional`,
  };
}

const EXTRA_TAG_SYNONYMS: Record<string, readonly string[]> = {
  'locomoción / micro cerca': ['locomoción / micro cerca', 'cerca de transporte público'],
  'cerca de transporte público': ['cerca de transporte público', 'locomoción / micro cerca'],
  'estacionamiento propio': ['estacionamiento propio', 'estacionamiento'],
  estacionamiento: ['estacionamiento', 'estacionamiento propio'],
  'parques y áreas verdes': ['parques y áreas verdes', 'cerca de parques', 'áreas verdes'],
  'cerca de parques': ['cerca de parques', 'parques y áreas verdes', 'áreas verdes'],
  'supermercados y comercio': [
    'supermercados y comercio',
    'cerca de supermercados',
    'cerca de áreas comerciales',
  ],
  'clínica o centro de salud cerca': [
    'clínica o centro de salud cerca',
    'cerca de centros de salud',
  ],
  'jardín o patio propio': ['jardín o patio propio', 'jardín', 'patio'],
  'terraza o balcón': ['terraza o balcón', 'terraza'],
  'quincho / zona de asados': ['quincho / zona de asados', 'quincho'],
  'home office / escritorio': ['home office / escritorio', 'espacio de escritorio'],
  'pet-friendly / mascotas': ['pet-friendly / mascotas', 'pet-friendly'],
  'seguridad / conserjería 24/7': ['seguridad / conserjería 24/7', 'seguridad 24/7'],
  'barrio tranquilo y silencioso': ['barrio tranquilo y silencioso', 'barrio tranquilo'],
};

function propertyMatchesExtraTag(
  prop: PropertyListing,
  allPropTagsLower: string[],
  tagLabelLower: string
): boolean {
  const candidates = EXTRA_TAG_SYNONYMS[tagLabelLower] ?? [tagLabelLower];
  const descLower = prop.description.toLowerCase();
  return candidates.some(
    (candidate) =>
      allPropTagsLower.some(
        (a) => a.includes(candidate) || candidate.includes(a)
      ) || descLower.includes(candidate)
  );
}

/**
 * Puntúa y ordena TODO el catálogo de propiedades según el nuevo motor BciHome:
 * - Escala de importancia: descartar (1), none (35), opcional (70), ideal (100).
 * - Dormitorios y baños: decaimiento progresivo por distancia |actual - target|.
 * - Descartar penaliza fuertemente y envía la propiedad al final del ranking,
 *   NUNCA devolviendo 0 resultados cuando el catálogo tiene propiedades.
 * - Incluye `matchBreakdown` explicable criterio por criterio.
 */
export function filterAndScoreProperties(
  archetype: HousingArchetype,
  currentSavingsCLP: number,
  ufValueCLP = DEFAULT_UF_CLP,
  properties: PropertyListing[] = MOCK_PROPERTIES
): ScoredProperty[] {
  const typeImportances = getPropertyTypeImportances(archetype);

  const locationTags = archetype.tags.filter((t) => t.category === 'ubicacion');

  const extraTags = archetype.tags.filter(
    (t) =>
      t.category !== 'tipo' &&
      t.category !== 'ubicacion' &&
      !t.label.toLowerCase().includes('dormitorio') &&
      !t.label.toLowerCase().includes('baño') &&
      normalizePreferenceImportance(t.priority) !== 'none'
  );

  const shouldScoreRooms =
    (archetype.bedrooms !== null || archetype.bathrooms !== null) &&
    (typeImportances.departamento === 'ideal' ||
      typeImportances.departamento === 'opcional' ||
      typeImportances.casa === 'ideal' ||
      typeImportances.casa === 'opcional' ||
      archetype.propertyType === 'departamento' ||
      archetype.propertyType === 'casa');

  const results: ScoredProperty[] = [];

  for (const prop of properties) {
    const breakdown: MatchBreakdownItem[] = [];
    const matchedReasons: string[] = [];
    const missingPreferable: string[] = [];
    let discardHits = 0;

    let weightedSum = 0;
    let totalWeight = 0;

    // 1. Tipo de vivienda (peso 30)
    const propTypeImp = typeImportances[prop.propertyType] ?? 'none';
    const typeScore = IMPORTANCE_SCORE_MAP[propTypeImp];
    const typeLabel = PROPERTY_TYPE_LABELS[prop.propertyType];
    weightedSum += typeScore * 30;
    totalWeight += 30;

    if (propTypeImp === 'descartar') {
      discardHits += 1;
      breakdown.push({
        id: `tipo-${prop.propertyType}`,
        label: typeLabel,
        category: 'tipo',
        importance: 'descartar',
        matched: true,
        impact: 'negative',
        reason: `Tipo descartado: ${typeLabel} (1/100)`,
      });
    } else if (propTypeImp === 'ideal') {
      matchedReasons.push(typeLabel);
      breakdown.push({
        id: `tipo-${prop.propertyType}`,
        label: typeLabel,
        category: 'tipo',
        importance: 'ideal',
        matched: true,
        impact: 'positive',
        reason: `Coincide con tu tipo ideal: ${typeLabel} (100/100)`,
      });
    } else if (propTypeImp === 'opcional') {
      matchedReasons.push(typeLabel);
      breakdown.push({
        id: `tipo-${prop.propertyType}`,
        label: typeLabel,
        category: 'tipo',
        importance: 'opcional',
        matched: true,
        impact: 'positive',
        reason: `Coincide con un tipo opcional: ${typeLabel} (70/100)`,
      });
    } else {
      breakdown.push({
        id: `tipo-${prop.propertyType}`,
        label: typeLabel,
        category: 'tipo',
        importance: 'none',
        matched: false,
        impact: 'neutral',
        reason: `Tipo no priorizado: ${typeLabel} (35/100)`,
      });
    }

    // 2. Ubicación / Comuna con penalización progresiva por distancia geográfica y región (peso 30)
    const locEval = evaluatePropertyLocation(prop, locationTags);
    weightedSum += locEval.score * 30;
    totalWeight += 30;

    if (locEval.importance === 'descartar') {
      discardHits += 1;
    } else if (
      locEval.importance === 'ideal' ||
      locEval.importance === 'opcional'
    ) {
      matchedReasons.push(`En ${prop.commune}`);
    }

    breakdown.push({
      id: `ubicacion-${prop.commune.toLowerCase().replace(/\s+/g, '-')}`,
      label: prop.commune,
      category: 'ubicacion',
      importance: locEval.importance,
      matched: locEval.matched,
      impact: locEval.impact,
      reason: locEval.reason,
      score: locEval.score,
      distanceKm: locEval.distanceKm,
      isDifferentRegion: locEval.isDifferentRegion,
      referenceLocation: locEval.referenceLocation,
      propertyRegion: locEval.propertyRegion,
    });

    // 3. Dormitorios y Baños (decaimiento por distancia)
    if (shouldScoreRooms && archetype.bedrooms !== null) {
      const bedScore = getRoomDistanceScore(prop.bedrooms, archetype.bedrooms);
      const diff = Math.abs(prop.bedrooms - archetype.bedrooms);
      weightedSum += bedScore * 12;
      totalWeight += 12;

      if (diff === 0) {
        matchedReasons.push(
          `${prop.bedrooms} ${prop.bedrooms === 1 ? 'dormitorio' : 'dormitorios'}`
        );
      }
      breakdown.push({
        id: 'dormitorios',
        label: `${archetype.bedrooms} dormitorios`,
        category: 'dormitorios',
        importance: 'ideal',
        matched: diff === 0,
        impact: diff === 0 ? 'positive' : diff === 1 ? 'neutral' : 'negative',
        reason:
          diff === 0
            ? `Coincide exacto con ${prop.bedrooms} dormitorios (100/100)`
            : `Tiene ${prop.bedrooms} dorm. vs ${archetype.bedrooms} buscados (${bedScore}/100)`,
      });
    }

    if (shouldScoreRooms && archetype.bathrooms !== null) {
      const bathScore = getRoomDistanceScore(
        prop.bathrooms,
        archetype.bathrooms
      );
      const diff = Math.abs(prop.bathrooms - archetype.bathrooms);
      weightedSum += bathScore * 8;
      totalWeight += 8;

      if (diff === 0) {
        matchedReasons.push(
          `${prop.bathrooms} ${prop.bathrooms === 1 ? 'baño' : 'baños'}`
        );
      }
      breakdown.push({
        id: 'banos',
        label: `${archetype.bathrooms} baños`,
        category: 'banos',
        importance: 'ideal',
        matched: diff === 0,
        impact: diff === 0 ? 'positive' : diff === 1 ? 'neutral' : 'negative',
        reason:
          diff === 0
            ? `Coincide exacto con ${prop.bathrooms} baños (100/100)`
            : `Tiene ${prop.bathrooms} baños vs ${archetype.bathrooms} buscados (${bathScore}/100)`,
      });
    }

    // 4. Extras y entorno (peso total 20 repartido entre los extras seleccionados)
    const allPropTagsLower = [...prop.features, ...prop.connectivity].map((a) =>
      a.toLowerCase()
    );

    if (extraTags.length > 0) {
      let extraScoreSum = 0;
      for (const tag of extraTags) {
        const imp = normalizePreferenceImportance(tag.priority);
        const hasAttr = propertyMatchesExtraTag(
          prop,
          allPropTagsLower,
          tag.label.toLowerCase()
        );

        if (imp === 'descartar') {
          if (hasAttr) {
            discardHits += 1;
            extraScoreSum += IMPORTANCE_SCORE_MAP.descartar;
            breakdown.push({
              id: tag.id,
              label: tag.label,
              category: tag.category,
              importance: 'descartar',
              matched: true,
              impact: 'negative',
              reason: `Incluye atributo descartado: ${tag.label} (1/100)`,
            });
          } else {
            extraScoreSum += IMPORTANCE_SCORE_MAP.ideal;
            breakdown.push({
              id: tag.id,
              label: tag.label,
              category: tag.category,
              importance: 'descartar',
              matched: false,
              impact: 'positive',
              reason: `Evita atributo descartado: ${tag.label}`,
            });
          }
        } else if (imp === 'ideal') {
          if (hasAttr) {
            extraScoreSum += IMPORTANCE_SCORE_MAP.ideal;
            matchedReasons.push(tag.label);
            breakdown.push({
              id: tag.id,
              label: tag.label,
              category: tag.category,
              importance: 'ideal',
              matched: true,
              impact: 'positive',
              reason: `Incluye tu preferencia ideal: ${tag.label} (100/100)`,
            });
          } else {
            extraScoreSum += IMPORTANCE_SCORE_MAP.none;
            missingPreferable.push(tag.label);
            breakdown.push({
              id: tag.id,
              label: tag.label,
              category: tag.category,
              importance: 'ideal',
              matched: false,
              impact: 'negative',
              reason: `No incluye tu preferencia ideal: ${tag.label}`,
            });
          }
        } else if (imp === 'opcional') {
          if (hasAttr) {
            extraScoreSum += IMPORTANCE_SCORE_MAP.opcional;
            matchedReasons.push(tag.label);
            breakdown.push({
              id: tag.id,
              label: tag.label,
              category: tag.category,
              importance: 'opcional',
              matched: true,
              impact: 'positive',
              reason: `Incluye extra opcional: ${tag.label} (70/100)`,
            });
          } else {
            extraScoreSum += IMPORTANCE_SCORE_MAP.none;
            missingPreferable.push(tag.label);
            breakdown.push({
              id: tag.id,
              label: tag.label,
              category: tag.category,
              importance: 'opcional',
              matched: false,
              impact: 'neutral',
              reason: `No incluye extra opcional: ${tag.label}`,
            });
          }
        }
      }

      const avgExtraScore = extraScoreSum / extraTags.length;
      weightedSum += avgExtraScore * 20;
      totalWeight += 20;
    }

    const baseScore = totalWeight > 0 ? weightedSum / totalWeight : 35;

    // Penalización fuerte garantizada si coincide con cualquier atributo en Descartar
    // o penalización geográfica / regional si la propiedad está lejos de los sectores preferentes
    let finalScore: number;
    if (discardHits > 0) {
      const penalized = Math.round(baseScore * Math.pow(0.2, discardHits));
      finalScore = Math.max(1, Math.min(16, penalized));
    } else if (locEval.globalMultiplier < 1 || locEval.globalCap < 100) {
      const geoPenalized = Math.round(baseScore * locEval.globalMultiplier);
      finalScore = Math.max(
        19,
        Math.min(locEval.globalCap, geoPenalized)
      );
    } else {
      finalScore = Math.max(1, Math.min(100, Math.round(baseScore)));
    }

    const priceCLP = prop.priceUF * ufValueCLP;
    const downPaymentCLP = prop.downPaymentUF * ufValueCLP;
    const estimatedDividendCLP = Math.round(
      prop.estimatedDividendUF * ufValueCLP
    );
    const rentEstimateCLP = Math.round(prop.rentEstimateUF * ufValueCLP);
    const coveragePercent =
      downPaymentCLP > 0
        ? Math.min(100, Math.round((currentSavingsCLP / downPaymentCLP) * 100))
        : 100;
    const remainingForPieCLP = Math.max(0, downPaymentCLP - currentSavingsCLP);

    let financialStatus: ScoredProperty['financialStatus'] = 'needs_more';
    if (currentSavingsCLP >= downPaymentCLP) {
      financialStatus = 'available';
    } else if (currentSavingsCLP >= downPaymentCLP * 0.8) {
      financialStatus = 'close';
    }

    results.push({
      property: prop,
      matchScore: finalScore,
      matchBreakdown: breakdown,
      matchedReasons: Array.from(new Set(matchedReasons)).slice(0, 4),
      missingPreferable,
      downPaymentCLP,
      priceCLP,
      estimatedDividendCLP,
      rentEstimateCLP,
      coveragePercent,
      remainingForPieCLP,
      financialStatus,
    });
  }

  // Ordenar por mayor puntaje de compatibilidad y desempate por estado financiero favorable
  const statusWeight: Record<ScoredProperty['financialStatus'], number> = {
    available: 3,
    close: 2,
    needs_more: 1,
  };

  return results.sort((a, b) => {
    if (b.matchScore !== a.matchScore) {
      return b.matchScore - a.matchScore;
    }
    return statusWeight[b.financialStatus] - statusWeight[a.financialStatus];
  });
}

/**
 * Ejecuta el motor financiero central integrando ahorros, depósitos e imprevistos.
 */
export function computeFinancialMetrics(params: {
  baseMonthlyIncome: number;
  baseMonthlyExpenses: number;
  baseMonthlySavingCapacity: number;
  initialSavings: number;
  deposits: DepositRecord[];
  events: FinancialEvent[];
  archetype: HousingArchetype;
  /** Propiedad real seleccionada desde HomeMarket como meta activa (reemplaza el cálculo del arquetipo) */
  activeTargetProperty?: ActiveTargetProperty | null;
  ufValueCLP?: number;
  downPaymentPercentage?: number;
  unlockThresholdPercent?: number;
  /** Cuando es `false` (usuario aún no completa el recorrido inicial), HomeMarket permanece bloqueado */
  hasCompletedInitialArchetype?: boolean;
}): FinancialMetrics {
  const ufValueCLP = params.ufValueCLP ?? DEFAULT_UF_CLP;
  const activeTarget = params.activeTargetProperty ?? null;
  const requestedDownPaymentPct =
    activeTarget?.downPaymentPercent ??
    params.downPaymentPercentage ??
    DEFAULT_DOWN_PAYMENT_PERCENT;
  // FOGAES (10%) aplica solo a viviendas; Terreno vacío exige al menos 20% de pie
  const effectivePropertyType =
    activeTarget?.propertyType ?? params.archetype.propertyType;
  const downPaymentPercentage =
    effectivePropertyType === 'terreno'
      ? Math.max(20, requestedDownPaymentPct)
      : requestedDownPaymentPct;
  const unlockThresholdPercent =
    params.unlockThresholdPercent ?? DEFAULT_UNLOCK_THRESHOLD_PERCENT;
  const isInitialArchetypeComplete =
    params.hasCompletedInitialArchetype ?? true;

  const totalDepositsCLP = params.deposits.reduce(
    (sum, d) => sum + Math.max(0, d.amountCLP),
    0
  );

  let immediateOneTimeDelta = 0;
  let futureOneTimeNetAdjustmentCLP = 0;
  let recurringIncomeDelta = 0;
  let recurringExpenseDelta = 0;

  for (const ev of params.events) {
    const amount = Math.max(0, ev.amountCLP);
    if (ev.frequency === 'once') {
      if (ev.effectiveMonthOffset === 0) {
        immediateOneTimeDelta += ev.type === 'income' ? amount : -amount;
      } else {
        futureOneTimeNetAdjustmentCLP +=
          ev.type === 'income' ? -amount : amount;
      }
    } else {
      if (ev.type === 'income') {
        recurringIncomeDelta += amount;
      } else {
        recurringExpenseDelta += amount;
      }
    }
  }

  const monthlyIncome = Math.max(
    0,
    params.baseMonthlyIncome + recurringIncomeDelta
  );
  const monthlyExpenses = Math.max(
    0,
    params.baseMonthlyExpenses + recurringExpenseDelta
  );

  const monthlySavingCapacity = Math.max(
    0,
    params.baseMonthlySavingCapacity +
      recurringIncomeDelta -
      recurringExpenseDelta
  );

  const currentSavings = Math.max(
    0,
    params.initialSavings + totalDepositsCLP + immediateOneTimeDelta
  );

  const propertyEstimatedPriceUF = activeTarget
    ? activeTarget.priceUF
    : calculateArchetypeEstimatedUF(params.archetype);
  const propertyEstimatedPriceCLP = propertyEstimatedPriceUF * ufValueCLP;
  const downPaymentTargetUF = activeTarget
    ? activeTarget.downPaymentUF
    : Math.round((propertyEstimatedPriceUF * downPaymentPercentage) / 100);
  const downPaymentTargetCLP = downPaymentTargetUF * ufValueCLP;

  const hasValidTarget =
    (Boolean(activeTarget) ||
      Boolean(
        params.archetype.customEstimatedPriceUF &&
          params.archetype.customEstimatedPriceUF > 0
      ) ||
      hasIdealPropertyType(params.archetype)) &&
    downPaymentTargetUF > 0 &&
    downPaymentTargetCLP > 0;
  const rawProgress = hasValidTarget
    ? (currentSavings / downPaymentTargetCLP) * 100
    : 0;
  const savingsProgress =
    hasValidTarget && Number.isFinite(rawProgress)
      ? Math.min(100, Math.round(rawProgress * 10) / 10)
      : 0;

  const remainingAmount = hasValidTarget
    ? Math.max(0, downPaymentTargetCLP - currentSavings)
    : 0;

  const projectedRemainingWithFutureEvents = Math.max(
    0,
    remainingAmount + futureOneTimeNetAdjustmentCLP
  );

  let estimatedMonthsRemaining: number | null = null;
  if (!hasValidTarget) {
    estimatedMonthsRemaining = null;
  } else if (projectedRemainingWithFutureEvents <= 0) {
    estimatedMonthsRemaining = 0;
  } else if (monthlySavingCapacity > 0) {
    estimatedMonthsRemaining = Math.ceil(
      projectedRemainingWithFutureEvents / monthlySavingCapacity
    );
  } else {
    estimatedMonthsRemaining = null;
  }

  const estimatedCompletionDate = calculateEstimatedDateLabel(
    estimatedMonthsRemaining
  );

  const isGoalReached =
    hasValidTarget && currentSavings >= downPaymentTargetCLP;

  // Evaluar condiciones de desbloqueo de HomeMarket:
  // Nunca desbloquear antes de completar el arquetipo inicial (`isInitialArchetypeComplete === false`)
  // ni cuando no hay meta válida (`!hasValidTarget`).
  const compatibleProps = filterAndScoreProperties(
    params.archetype,
    currentSavings,
    ufValueCLP
  );

  const anyCompatibleCovered =
    isInitialArchetypeComplete &&
    hasValidTarget &&
    params.archetype.isSaved &&
    compatibleProps.some(
      (item) =>
        item.matchScore >= 70 &&
        !item.matchBreakdown.some(
          (b) => b.importance === 'descartar' && b.matched
        ) &&
        currentSavings >= item.downPaymentCLP
    );

  let isHomeMarketUnlocked = false;
  let unlockReason: FinancialMetrics['unlockReason'] = 'locked';

  if (
    isInitialArchetypeComplete &&
    hasValidTarget &&
    savingsProgress >= unlockThresholdPercent
  ) {
    isHomeMarketUnlocked = true;
    unlockReason = 'progress_85';
  } else if (anyCompatibleCovered) {
    isHomeMarketUnlocked = true;
    unlockReason = 'compatible_property_covered';
  }

  return {
    ufValueCLP,
    monthlyIncome,
    monthlyExpenses,
    baseMonthlySavingCapacity: params.baseMonthlySavingCapacity,
    monthlySavingCapacity,
    currentSavings,
    propertyEstimatedPriceUF,
    propertyEstimatedPriceCLP,
    downPaymentPercentage,
    downPaymentTargetUF,
    downPaymentTargetCLP,
    savingsProgress,
    remainingAmount,
    estimatedMonthsRemaining,
    estimatedCompletionDate,
    futureOneTimeNetAdjustmentCLP,
    isGoalReached,
    isHomeMarketUnlocked,
    unlockReason,
  };
}

/**
 * Regla estricta para disparar `UnlockCelebrationModal`:
 * SOLO puede activarse tras un depósito real cuando:
 * 1) El usuario ya completó su arquetipo inicial (`hasCompletedInitialArchetype === true`),
 * 2) Aún no se ha celebrado el desbloqueo (`hasSeenUnlockCelebration === false`),
 * 3) Existe una meta válida de pie (`downPaymentTargetUF > 0`), y
 * 4) El depósito cruzó el umbral del 85% (pasando de `< 85%` antes del depósito a `>= 85%` después).
 */
export function shouldTriggerUnlockCelebrationOnDeposit(params: {
  hasCompletedInitialArchetype: boolean;
  hasSeenUnlockCelebration: boolean;
  previousMetrics: FinancialMetrics;
  nextMetrics: FinancialMetrics;
  unlockThresholdPercent?: number;
}): boolean {
  if (!params.hasCompletedInitialArchetype) return false;
  if (params.hasSeenUnlockCelebration) return false;
  if (
    params.previousMetrics.downPaymentTargetUF <= 0 ||
    params.nextMetrics.downPaymentTargetUF <= 0
  ) {
    return false;
  }

  const threshold =
    params.unlockThresholdPercent ?? DEFAULT_UNLOCK_THRESHOLD_PERCENT;

  return (
    params.previousMetrics.savingsProgress < threshold &&
    params.nextMetrics.savingsProgress >= threshold
  );
}

/**
 * Sugerencias de flexibilización (mantiene compatibilidad con HomeMarketTab):
 * identifica etiquetas `ideal` o `descartar` que al flexibilizarse a `opcional`
 * aumentan la cantidad de propiedades con alta compatibilidad (>= 75%).
 */
export function findSmartRelaxationSuggestions(
  archetype: HousingArchetype,
  currentSavingsCLP: number,
  ufValueCLP = DEFAULT_UF_CLP,
  properties: PropertyListing[] = MOCK_PROPERTIES,
  maxSuggestions = 3
): RelaxationSuggestion[] {
  const strictTags = archetype.tags.filter((t) => {
    const imp = normalizePreferenceImportance(t.priority);
    return (imp === 'ideal' || imp === 'descartar') && t.category !== 'tipo';
  });
  if (strictTags.length === 0) return [];

  const baseHighCount = filterAndScoreProperties(
    archetype,
    currentSavingsCLP,
    ufValueCLP,
    properties
  ).filter((p) => p.matchScore >= 75).length;

  const suggestions: RelaxationSuggestion[] = [];

  for (const tag of strictTags) {
    const relaxedTags = archetype.tags.map((t) =>
      t.id === tag.id ? { ...t, priority: 'opcional' as const } : t
    );
    const testArchetype = syncArchetypeFromTags(archetype, relaxedTags);
    const highCount = filterAndScoreProperties(
      testArchetype,
      currentSavingsCLP,
      ufValueCLP,
      properties
    ).filter((p) => p.matchScore >= 75).length;

    if (highCount > baseHighCount || highCount > 0) {
      suggestions.push({
        tag,
        resultCount: highCount,
      });
    }
  }

  return suggestions
    .sort((a, b) => b.resultCount - a.resultCount)
    .slice(0, maxSuggestions);
}

/**
 * Encuentra propiedades que cumplen casi todo el arquetipo pero fallan en una preferencia `ideal`.
 */
export function findAlmostMatchingProperties(
  archetype: HousingArchetype,
  currentSavingsCLP: number,
  ufValueCLP = DEFAULT_UF_CLP,
  properties: PropertyListing[] = MOCK_PROPERTIES,
  limit = 3
): AlmostMatchingProperty[] {
  const scored = filterAndScoreProperties(
    archetype,
    currentSavingsCLP,
    ufValueCLP,
    properties
  );
  const idealTags = archetype.tags.filter(
    (t) => normalizePreferenceImportance(t.priority) === 'ideal'
  );
  if (idealTags.length === 0) return [];

  const almost: AlmostMatchingProperty[] = [];
  for (const item of scored) {
    const failedIdeal = item.matchBreakdown.filter(
      (b) => b.importance === 'ideal' && !b.matched
    );
    if (failedIdeal.length === 1) {
      const matchingTag =
        idealTags.find((t) => t.id === failedIdeal[0].id) ||
        idealTags.find(
          (t) => t.label.toLowerCase() === failedIdeal[0].label.toLowerCase()
        ) ||
        idealTags[0];
      almost.push({
        property: item.property,
        missingTag: matchingTag,
      });
      if (almost.length >= limit) break;
    }
  }
  return almost;
}
