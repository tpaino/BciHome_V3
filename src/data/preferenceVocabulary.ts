/**
 * Vocabulario canónico compartido entre el generador de preferencias (ArchetypeWizard),
 * la ilustración geométrica (IdealHomeScene) y el catálogo de propiedades (mockProperties / catalogHelpers).
 *
 * Garantiza que todas las preferencias del Paso 3 coincidan con las características del catálogo real de propiedades.
 */

export const COMMUNES_RM = [
  'Ñuñoa',
  'Providencia',
  'La Florida',
  'Santiago Centro',
  'Las Condes',
  'Macul',
  'Puente Alto',
  'Vitacura',
] as const;

export type CommuneRM = (typeof COMMUNES_RM)[number];

export const REGIONS = [
  'Región Metropolitana',
  'Valparaíso',
  'Biobío',
  'Otra región',
] as const;

export type RegionOption = (typeof REGIONS)[number];

export const ALL_LOCATION_TAGS = [
  ...COMMUNES_RM,
  'Región Metropolitana',
  'Valparaíso',
  'Biobío',
  'Otra región',
  'Otras comunas',
] as const;

export const BEDROOM_TAGS = [
  '1 dormitorio',
  '2 dormitorios',
  '3 dormitorios',
  '4 o más dormitorios',
] as const;

export const BATHROOM_TAGS = [
  '1 baño',
  '2 baños',
  '3 o más baños',
] as const;

// ==================== NUEVAS 5 CATEGORÍAS CANÓNICAS DEL PASO 3 ====================

export const TRANSPORT_CONNECTIVITY_TAGS = [
  'Cerca del metro',
  'Locomoción / Micro cerca',
  'Ciclovía cercana',
  'Estacionamiento propio',
] as const;

export const ENVIRONMENT_SERVICES_TAGS = [
  'Parques y áreas verdes',
  'Cerca de colegios',
  'Cerca de universidades',
  'Supermercados y comercio',
  'Cafés y vida de barrio',
  'Clínica o centro de salud cerca',
  'Gimnasio / deporte cerca',
] as const;

export const EXTERIOR_COMMON_TAGS = [
  'Jardín o patio propio',
  'Terraza o balcón',
  'Quincho / zona de asados',
  'Piscina',
  'Juegos infantiles',
  'Vista a la cordillera',
  'Buena luz natural / orientación norte',
] as const;

export const LIFESTYLE_SECURITY_TAGS = [
  'Pet-friendly / mascotas',
  'Seguridad / conserjería 24/7',
  'Eficiencia energética / paneles solares',
  'Barrio tranquilo y silencioso',
] as const;

export const INTERIOR_HOME_TAGS = [
  'Cocina integrada',
  'Home office / escritorio',
  'Bodega',
  'Logia independiente',
  'Walk-in closet',
  'Calefacción / aire acondicionado',
] as const;

/** Categorías ordenadas para los acordeones del Paso 3 ("¿Qué es importante?") */
export const STEP3_PREFERENCE_CATEGORIES = [
  {
    id: 'conectividad-transporte',
    title: 'Conectividad y Transporte',
    category: 'conectividad' as const,
    items: TRANSPORT_CONNECTIVITY_TAGS,
  },
  {
    id: 'entorno-servicios',
    title: 'Entorno y Servicios',
    category: 'conectividad' as const,
    items: ENVIRONMENT_SERVICES_TAGS,
  },
  {
    id: 'exterior-comunes',
    title: 'Exterior y Espacios Comunes',
    category: 'exterior' as const,
    items: EXTERIOR_COMMON_TAGS,
  },
  {
    id: 'estilo-seguridad',
    title: 'Estilo de vida y Seguridad',
    category: 'exterior' as const,
    items: LIFESTYLE_SECURITY_TAGS,
  },
  {
    id: 'interior-vivienda',
    title: 'Interior de la vivienda',
    category: 'interior' as const,
    items: INTERIOR_HOME_TAGS,
  },
] as const;

// ==================== EXPORTS CANÓNICOS + RETROCOMPATIBILIDAD ====================

export const INTERIOR_TAGS = [
  ...INTERIOR_HOME_TAGS,
  'Living amplio',
  'Cocina independiente',
  'Espacio de escritorio',
] as const;

export const CONNECTIVITY_TAGS = [
  ...TRANSPORT_CONNECTIVITY_TAGS,
  ...ENVIRONMENT_SERVICES_TAGS,
  'Cerca de transporte público',
  'Cerca de parques',
  'Cerca de supermercados',
  'Cerca de centros de salud',
  'Cerca de áreas comerciales',
] as const;

export const EXTERIOR_TAGS = [
  ...EXTERIOR_COMMON_TAGS,
  ...LIFESTYLE_SECURITY_TAGS,
  'Terraza',
  'Patio',
  'Jardín',
  'Estacionamiento',
  'Bodega',
  'Quincho',
  'Áreas verdes',
] as const;

export const ALL_ALLOWED_FEATURES: readonly string[] = Array.from(
  new Set([
    ...BEDROOM_TAGS,
    ...BATHROOM_TAGS,
    ...INTERIOR_TAGS,
    ...EXTERIOR_TAGS,
    'Estacionamiento propio',
  ])
);

export const ALL_ALLOWED_CONNECTIVITY: readonly string[] = Array.from(
  new Set([...CONNECTIVITY_TAGS])
);
