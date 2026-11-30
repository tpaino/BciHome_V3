import {
  DeveloperId,
  PropertyImage,
  PropertyListing,
  PropertyType,
} from '../../types/app';
import { getZoneProfileKey } from '../zoneProfiles';

/**
 * Resuelve la ruta pública local de una fotografía de stock real verificada en
 * `public/stock-properties/`, respetando `import.meta.env.BASE_URL`
 * (tanto en desarrollo local como en GitHub Pages).
 */
export function stockPropertyAssetUrl(fileName: string): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  return `${base}stock-properties/${fileName}`;
}

/**
 * Banco de fotografías reales de stock verificadas y almacenadas localmente en
 * `public/stock-properties/` para carga instantánea sin 404 ni fallbacks SVG.
 */
export const MOCK_IMAGE_BANK = {
  deptoFacades: [
    stockPropertyAssetUrl('depto-nunoa-1-01.webp'),
    stockPropertyAssetUrl('depto-nunoa-2-01.webp'),
    stockPropertyAssetUrl('depto-nunoa-3-01.webp'),
    stockPropertyAssetUrl('depto-providencia-1-01.webp'),
    stockPropertyAssetUrl('depto-lascondes-1-01.webp'),
    stockPropertyAssetUrl('depto-vitacura-1-01.webp'),
    stockPropertyAssetUrl('depto-stgo-1-01.webp'),
    stockPropertyAssetUrl('depto-macul-1-01.webp'),
    stockPropertyAssetUrl('depto-laflorida-3-01.webp'),
    stockPropertyAssetUrl('depto-valpo-1-01.webp'),
    stockPropertyAssetUrl('depto-biobio-1-01.webp'),
  ],
  casaFacades: [
    stockPropertyAssetUrl('casa-lascondes-2-01.webp'),
    stockPropertyAssetUrl('casa-nunoa-1-01.webp'),
    stockPropertyAssetUrl('casa-laflorida-1-01.webp'),
    stockPropertyAssetUrl('casa-laflorida-2-01.webp'),
    stockPropertyAssetUrl('casa-puentealto-1-01.webp'),
    stockPropertyAssetUrl('casa-vina-1-01.webp'),
    stockPropertyAssetUrl('casa-biobio-1-01.webp'),
  ],
  parcelaViews: [
    stockPropertyAssetUrl('parcela-rm-1-01.webp'),
    stockPropertyAssetUrl('parcela-valpo-1-01.webp'),
    stockPropertyAssetUrl('parcela-temuco-1-01.webp'),
  ],
  terrenoViews: [
    stockPropertyAssetUrl('terreno-rm-1-01.webp'),
    stockPropertyAssetUrl('terreno-rm-1-02.webp'),
    stockPropertyAssetUrl('terreno-rm-1-03.webp'),
    stockPropertyAssetUrl('terreno-valpo-1-01.webp'),
    stockPropertyAssetUrl('terreno-valpo-1-02.webp'),
    stockPropertyAssetUrl('terreno-valpo-1-03.webp'),
    stockPropertyAssetUrl('terreno-biobio-1-01.webp'),
    stockPropertyAssetUrl('terreno-biobio-1-02.webp'),
    stockPropertyAssetUrl('terreno-biobio-1-03.webp'),
  ],
  living: [
    stockPropertyAssetUrl('depto-nunoa-1-02.webp'),
    stockPropertyAssetUrl('depto-nunoa-2-02.webp'),
    stockPropertyAssetUrl('depto-nunoa-3-02.webp'),
    stockPropertyAssetUrl('depto-providencia-1-02.webp'),
    stockPropertyAssetUrl('depto-lascondes-1-02.webp'),
    stockPropertyAssetUrl('depto-vitacura-1-02.webp'),
    stockPropertyAssetUrl('depto-stgo-1-02.webp'),
    stockPropertyAssetUrl('depto-macul-1-02.webp'),
    stockPropertyAssetUrl('depto-laflorida-3-02.webp'),
    stockPropertyAssetUrl('depto-valpo-1-02.webp'),
  ],
  kitchen: [
    stockPropertyAssetUrl('depto-nunoa-1-03.webp'),
    stockPropertyAssetUrl('depto-nunoa-2-03.webp'),
    stockPropertyAssetUrl('depto-providencia-1-03.webp'),
    stockPropertyAssetUrl('depto-vitacura-1-03.webp'),
    stockPropertyAssetUrl('depto-macul-1-03.webp'),
    stockPropertyAssetUrl('depto-laflorida-3-03.webp'),
    stockPropertyAssetUrl('casa-lascondes-2-03.webp'),
    stockPropertyAssetUrl('casa-nunoa-1-03.webp'),
  ],
  bedroom: [
    stockPropertyAssetUrl('depto-nunoa-2-04.webp'),
    stockPropertyAssetUrl('depto-nunoa-3-03.webp'),
    stockPropertyAssetUrl('depto-lascondes-1-03.webp'),
    stockPropertyAssetUrl('depto-vitacura-1-04.webp'),
    stockPropertyAssetUrl('depto-stgo-1-03.webp'),
    stockPropertyAssetUrl('depto-valpo-1-03.webp'),
    stockPropertyAssetUrl('depto-biobio-1-03.webp'),
    stockPropertyAssetUrl('casa-lascondes-2-04.webp'),
  ],
  bathroom: [
    stockPropertyAssetUrl('depto-nunoa-1-04.webp'),
    stockPropertyAssetUrl('depto-nunoa-3-04.webp'),
    stockPropertyAssetUrl('depto-providencia-1-04.webp'),
    stockPropertyAssetUrl('depto-lascondes-1-04.webp'),
    stockPropertyAssetUrl('depto-stgo-1-04.webp'),
    stockPropertyAssetUrl('depto-macul-1-04.webp'),
    stockPropertyAssetUrl('depto-laflorida-3-04.webp'),
  ],
  terraceBalcony: [
    stockPropertyAssetUrl('depto-nunoa-1-02.webp'),
    stockPropertyAssetUrl('depto-providencia-1-02.webp'),
    stockPropertyAssetUrl('depto-vitacura-1-02.webp'),
    stockPropertyAssetUrl('depto-stgo-1-02.webp'),
  ],
  patioGarden: [
    stockPropertyAssetUrl('casa-lascondes-2-01.webp'),
    stockPropertyAssetUrl('casa-laflorida-1-01.webp'),
    stockPropertyAssetUrl('casa-puentealto-1-01.webp'),
    stockPropertyAssetUrl('casa-vina-1-01.webp'),
  ],
  poolQuincho: [
    stockPropertyAssetUrl('casa-lascondes-2-01.webp'),
    stockPropertyAssetUrl('casa-puentealto-1-01.webp'),
    stockPropertyAssetUrl('casa-laflorida-2-01.webp'),
    stockPropertyAssetUrl('casa-nunoa-1-01.webp'),
    stockPropertyAssetUrl('casa-vina-1-01.webp'),
    stockPropertyAssetUrl('casa-biobio-1-01.webp'),
  ],
} as const;

/**
 * Mantiene compatibilidad con los módulos del catálogo (`rm.ts`, `valparaiso.ts`, `biobio.ts`, `otrasRegiones.ts`).
 */
export const VERIFIED_IMAGES = {
  deptoModern: MOCK_IMAGE_BANK.deptoFacades.slice(0, 6),
  casaModern: MOCK_IMAGE_BANK.casaFacades.slice(0, 6),
  parcelaNature: MOCK_IMAGE_BANK.parcelaViews.slice(0, 3),
  terrenoOpen: MOCK_IMAGE_BANK.terrenoViews.slice(0, 3),
  interiors: MOCK_IMAGE_BANK.living.slice(0, 7),
};

/**
 * Construye el arreglo `images: PropertyImage[]` coherente con el tipo de vivienda,
 * sus atributos (piscina, quincho, dormitorios) y con rotación anti-repetición por comuna e ID.
 */
function buildCoherentPropertyImages(input: {
  id: string;
  propertyType: PropertyType;
  commune: string;
  bedrooms: number;
  requestedCover: string;
  features: string[];
}): PropertyImage[] {
  const idHash = Math.abs(hashString(input.id));
  const communeShift = Math.abs(
    hashString(`${input.commune}::${input.propertyType}`)
  );

  // Detectar el índice de rotación original (0..5) asignado dentro de la comuna
  const detectSlot = (pool: readonly string[]): number => {
    const idx = pool.indexOf(input.requestedCover);
    return idx >= 0 ? idx : idHash % pool.length;
  };

  const hasFeature = (keyword: string) =>
    input.features.some((f) => f.toLowerCase().includes(keyword));

  const pickUnique = (
    items: PropertyImage[],
    candidateUrl: string,
    label: string,
    fallbackPool?: readonly string[]
  ) => {
    if (!items.some((i) => i.url === candidateUrl)) {
      items.push({ url: candidateUrl, label });
      return;
    }
    if (fallbackPool) {
      for (const alt of fallbackPool) {
        if (!items.some((i) => i.url === alt)) {
          items.push({ url: alt, label });
          return;
        }
      }
    }
  };

  const images: PropertyImage[] = [];

  if (input.propertyType === 'departamento') {
    const slot = detectSlot(VERIFIED_IMAGES.deptoModern);
    const coverIdx =
      (communeShift + slot) % MOCK_IMAGE_BANK.deptoFacades.length;
    pickUnique(
      images,
      MOCK_IMAGE_BANK.deptoFacades[coverIdx],
      'Fachada del edificio',
      MOCK_IMAGE_BANK.deptoFacades
    );
    pickUnique(
      images,
      MOCK_IMAGE_BANK.living[(idHash * 3 + 1) % MOCK_IMAGE_BANK.living.length],
      'Living y comedor',
      MOCK_IMAGE_BANK.living
    );
    pickUnique(
      images,
      MOCK_IMAGE_BANK.kitchen[(idHash * 5 + 2) % MOCK_IMAGE_BANK.kitchen.length],
      'Cocina',
      MOCK_IMAGE_BANK.kitchen
    );
    pickUnique(
      images,
      MOCK_IMAGE_BANK.bedroom[(idHash * 7 + 3) % MOCK_IMAGE_BANK.bedroom.length],
      'Dormitorio principal',
      MOCK_IMAGE_BANK.bedroom
    );
    pickUnique(
      images,
      MOCK_IMAGE_BANK.bathroom[
        (idHash * 11 + 1) % MOCK_IMAGE_BANK.bathroom.length
      ],
      'Baño',
      MOCK_IMAGE_BANK.bathroom
    );

    if (hasFeature('piscina')) {
      const poolChoices = [
        MOCK_IMAGE_BANK.poolQuincho[0],
        MOCK_IMAGE_BANK.poolQuincho[4],
        MOCK_IMAGE_BANK.poolQuincho[2],
      ];
      pickUnique(
        images,
        poolChoices[(idHash * 13) % poolChoices.length],
        'Piscina y áreas comunes',
        MOCK_IMAGE_BANK.poolQuincho
      );
    } else if (hasFeature('quincho')) {
      const quinchoChoices = [
        MOCK_IMAGE_BANK.poolQuincho[1],
        MOCK_IMAGE_BANK.poolQuincho[3],
        MOCK_IMAGE_BANK.terraceBalcony[0],
      ];
      pickUnique(
        images,
        quinchoChoices[(idHash * 13) % quinchoChoices.length],
        'Quincho y terraza',
        MOCK_IMAGE_BANK.terraceBalcony
      );
    } else {
      pickUnique(
        images,
        MOCK_IMAGE_BANK.terraceBalcony[
          (idHash * 13 + 2) % MOCK_IMAGE_BANK.terraceBalcony.length
        ],
        'Terraza y vista',
        MOCK_IMAGE_BANK.terraceBalcony
      );
    }
    return images;
  }

  if (input.propertyType === 'casa') {
    const slot = detectSlot(VERIFIED_IMAGES.casaModern);
    const coverIdx =
      (communeShift + slot) % MOCK_IMAGE_BANK.casaFacades.length;
    pickUnique(
      images,
      MOCK_IMAGE_BANK.casaFacades[coverIdx],
      'Fachada de la casa',
      MOCK_IMAGE_BANK.casaFacades
    );
    pickUnique(
      images,
      MOCK_IMAGE_BANK.living[(idHash * 3 + 4) % MOCK_IMAGE_BANK.living.length],
      'Living y comedor',
      MOCK_IMAGE_BANK.living
    );
    pickUnique(
      images,
      MOCK_IMAGE_BANK.kitchen[(idHash * 5 + 3) % MOCK_IMAGE_BANK.kitchen.length],
      'Cocina',
      MOCK_IMAGE_BANK.kitchen
    );
    pickUnique(
      images,
      MOCK_IMAGE_BANK.bedroom[(idHash * 7 + 2) % MOCK_IMAGE_BANK.bedroom.length],
      'Dormitorio principal',
      MOCK_IMAGE_BANK.bedroom
    );
    pickUnique(
      images,
      MOCK_IMAGE_BANK.bathroom[
        (idHash * 11 + 4) % MOCK_IMAGE_BANK.bathroom.length
      ],
      'Baño',
      MOCK_IMAGE_BANK.bathroom
    );

    if (hasFeature('piscina')) {
      const housePoolChoices = [
        MOCK_IMAGE_BANK.poolQuincho[2],
        MOCK_IMAGE_BANK.poolQuincho[5],
        MOCK_IMAGE_BANK.poolQuincho[4],
      ];
      pickUnique(
        images,
        housePoolChoices[(idHash * 13) % housePoolChoices.length],
        'Patio y piscina',
        MOCK_IMAGE_BANK.poolQuincho
      );
    } else if (hasFeature('quincho')) {
      const houseQuinchoChoices = [
        MOCK_IMAGE_BANK.poolQuincho[1],
        MOCK_IMAGE_BANK.poolQuincho[3],
        MOCK_IMAGE_BANK.patioGarden[0],
      ];
      pickUnique(
        images,
        houseQuinchoChoices[(idHash * 13) % houseQuinchoChoices.length],
        'Quincho y patio',
        MOCK_IMAGE_BANK.patioGarden
      );
    } else {
      pickUnique(
        images,
        MOCK_IMAGE_BANK.patioGarden[
          (idHash * 13 + 1) % MOCK_IMAGE_BANK.patioGarden.length
        ],
        'Patio y jardín',
        MOCK_IMAGE_BANK.patioGarden
      );
    }
    return images;
  }

  if (input.propertyType === 'parcela') {
    const slot = detectSlot(VERIFIED_IMAGES.parcelaNature);
    const pool = MOCK_IMAGE_BANK.parcelaViews;
    const baseIdx = (communeShift + slot) % pool.length;

    pickUnique(images, pool[baseIdx], 'Entorno natural', pool);
    pickUnique(
      images,
      pool[(baseIdx + 2) % pool.length],
      'Vista panorámica',
      pool
    );
    pickUnique(
      images,
      pool[(baseIdx + 4) % pool.length],
      'Vegetación y paisaje',
      pool
    );
    pickUnique(
      images,
      pool[(baseIdx + 6) % pool.length],
      'Acceso y área verde',
      pool
    );

    if (input.bedrooms > 0) {
      pickUnique(
        images,
        MOCK_IMAGE_BANK.patioGarden[idHash % MOCK_IMAGE_BANK.patioGarden.length],
        'Casa y área de descanso',
        MOCK_IMAGE_BANK.patioGarden
      );
    }
    return images;
  }

  // Terreno vacío (4 perspectivas del terreno, entorno, acceso y vista — cero interiores)
  const slot = detectSlot(VERIFIED_IMAGES.terrenoOpen);
  const pool = MOCK_IMAGE_BANK.terrenoViews;
  const baseIdx = (communeShift + slot) % pool.length;

  pickUnique(images, pool[baseIdx], 'Vista del terreno', pool);
  pickUnique(
    images,
    pool[(baseIdx + 1) % pool.length],
    'Entorno del sector',
    pool
  );
  pickUnique(
    images,
    pool[(baseIdx + 3) % pool.length],
    'Camino de acceso',
    pool
  );
  pickUnique(
    images,
    pool[(baseIdx + 4) % pool.length],
    'Vista panorámica',
    pool
  );
  return images;
}

/**
 * Calcula campos financieros consistentes según reglas de negocio:
 * - downPaymentPercent = 20
 * - downPaymentUF = round(priceUF * 0.2)
 * - estimatedDividendUF = round(priceUF * 0.8 * 0.005067 * 10) / 10
 * - rentEstimateUF = ~0.35% a 0.45% del precio (para deptos/casas), más bajo en parcelas/terrenos.
 */
export function createPropertyListing(
  params: {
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
    image: string;
    gallery?: string[];
    images?: PropertyImage[];
    features: string[];
    connectivity: string[];
    description: string;
    rentEstimateUF?: number;
    downPaymentUF?: number;
    estimatedDividendUF?: number;
  }
): PropertyListing {
  const downPaymentPercent = 20;
  const downPaymentUF =
    params.downPaymentUF ?? Math.round((params.priceUF * downPaymentPercent) / 100);

  // Fórmula canónica: 80% financiado, 4.5% anual, 30 años -> factor ~0.005067
  const estimatedDividendUF =
    params.estimatedDividendUF ??
    Math.round(params.priceUF * 0.8 * 0.005067 * 10) / 10;

  // Renta estimada mensual referencial (uso interno del modelo)
  let rentRate = 0.0038;
  if (params.propertyType === 'parcela' || params.propertyType === 'terreno') {
    rentRate = 0.0016;
  } else if (params.priceUF < 3000) {
    rentRate = 0.0044;
  } else if (params.priceUF > 8000) {
    rentRate = 0.0033;
  }

  const rentEstimateUF =
    params.rentEstimateUF ??
    Math.round(params.priceUF * rentRate * 10) / 10;

  // Enriquecimiento determinista y coherente con las 5 categorías del Paso 3
  const { enrichedFeatures, enrichedConnectivity } = enrichPropertyPreferences({
    id: params.id,
    propertyType: params.propertyType,
    region: params.region,
    commune: params.commune,
    bedrooms: params.bedrooms,
    priceUF: params.priceUF,
    features: params.features,
    connectivity: params.connectivity,
  });

  // Galería coherente con múltiples ambientes etiquetados
  const images =
    params.images && params.images.length >= 3
      ? params.images
      : buildCoherentPropertyImages({
          id: params.id,
          propertyType: params.propertyType,
          commune: params.commune,
          bedrooms: params.bedrooms,
          requestedCover: params.image,
          features: enrichedFeatures,
        });

  const primaryImageUrl = images[0].url;
  const uniqueGallery = images.map((img) => img.url);

  return {
    id: params.id,
    developerId: params.developerId,
    title: params.title,
    propertyType: params.propertyType,
    region: params.region,
    commune: params.commune,
    neighborhood: params.neighborhood,
    bedrooms: params.bedrooms,
    bathrooms: params.bathrooms,
    surface: params.surface,
    priceUF: params.priceUF,
    downPaymentPercent,
    downPaymentUF,
    estimatedDividendUF,
    rentEstimateUF,
    image: primaryImageUrl,
    imageUrl: primaryImageUrl,
    images,
    gallery: uniqueGallery,
    features: enrichedFeatures,
    connectivity: enrichedConnectivity,
    description: params.description,
  };
}

/**
 * Agrega de forma determinista y realista las preferencias de estilo de vida,
 * entorno, exterior e interior a las 128 propiedades según zona, comuna, tipo y precio.
 * Respeta estrictamente la regla de negocio: "Cerca del metro" solo en Región Metropolitana.
 */
function enrichPropertyPreferences(input: {
  id: string;
  propertyType: PropertyType;
  region: string;
  commune: string;
  bedrooms: number;
  priceUF: number;
  features: string[];
  connectivity: string[];
}): { enrichedFeatures: string[]; enrichedConnectivity: string[] } {
  const hash = Math.abs(hashString(input.id));
  const zoneKey = getZoneProfileKey(input.commune, input.region);
  const featSet = new Set<string>(input.features);
  const connSet = new Set<string>(input.connectivity);

  const isUrban =
    zoneKey === 'oriente-premium' ||
    zoneKey === 'centro-urbano' ||
    zoneKey === 'sur-oriente-familiar' ||
    zoneKey === 'costa-valparaiso' ||
    zoneKey === 'biobio';

  const isResidentialCommune =
    input.commune === 'Ñuñoa' ||
    input.commune === 'Vitacura' ||
    input.commune === 'Las Condes' ||
    input.commune === 'La Florida' ||
    input.commune === 'Peñalolén' ||
    input.commune === 'Macul' ||
    input.commune === 'Puente Alto' ||
    input.region !== 'Región Metropolitana';

  const isCordilleraZone =
    input.region === 'Región Metropolitana' &&
    (input.commune === 'Las Condes' ||
      input.commune === 'Vitacura' ||
      input.commune === 'La Florida' ||
      input.commune === 'Peñalolén' ||
      input.commune === 'Puente Alto' ||
      input.commune === 'Ñuñoa' ||
      input.commune === 'Providencia' ||
      input.commune === 'Macul' ||
      zoneKey === 'campo-precordillera');

  // --- Conectividad y Entorno (siempre dentro de ALL_ALLOWED_CONNECTIVITY) ---
  if (connSet.has('Cerca de transporte público') || (isUrban && hash % 3 !== 0)) {
    connSet.add('Locomoción / Micro cerca');
  }
  if (
    connSet.has('Cerca de parques') ||
    featSet.has('Áreas verdes') ||
    input.propertyType === 'parcela'
  ) {
    connSet.add('Parques y áreas verdes');
  }
  if (
    connSet.has('Cerca de supermercados') ||
    connSet.has('Cerca de áreas comerciales')
  ) {
    connSet.add('Supermercados y comercio');
  }
  if (connSet.has('Cerca de centros de salud') || (isUrban && hash % 4 === 0)) {
    connSet.add('Clínica o centro de salud cerca');
  }
  if (isUrban && hash % 9 < 5) {
    connSet.add('Ciclovía cercana');
  }
  if (
    (zoneKey === 'oriente-premium' ||
      zoneKey === 'centro-urbano' ||
      zoneKey === 'costa-valparaiso' ||
      zoneKey === 'biobio') &&
    hash % 3 !== 0
  ) {
    connSet.add('Cafés y vida de barrio');
  }
  if (isUrban && input.propertyType !== 'terreno' && hash % 2 === 0) {
    connSet.add('Gimnasio / deporte cerca');
  }

  // --- Exterior, Estilo de vida e Interior ---
  if (featSet.has('Terraza')) featSet.add('Terraza o balcón');
  if (featSet.has('Jardín') || featSet.has('Patio')) {
    featSet.add('Jardín o patio propio');
  }
  if (featSet.has('Quincho')) featSet.add('Quincho / zona de asados');
  if (featSet.has('Estacionamiento')) featSet.add('Estacionamiento propio');
  if (featSet.has('Espacio de escritorio')) featSet.add('Home office / escritorio');

  if (
    (input.propertyType === 'departamento' || input.propertyType === 'casa') &&
    input.bedrooms >= 2 &&
    hash % 5 < 2
  ) {
    featSet.add('Juegos infantiles');
  }

  if (isCordilleraZone && hash % 3 !== 0) {
    featSet.add('Vista a la cordillera');
  }

  if (
    (input.propertyType === 'departamento' || input.propertyType === 'casa') &&
    hash % 7 < 4
  ) {
    featSet.add('Buena luz natural / orientación norte');
  }

  if (
    input.propertyType === 'parcela' ||
    input.propertyType === 'terreno' ||
    (input.propertyType === 'casa' && hash % 10 < 7) ||
    (input.propertyType === 'departamento' && hash % 9 < 5)
  ) {
    featSet.add('Pet-friendly / mascotas');
  }

  if (
    (input.propertyType === 'departamento' && hash % 5 !== 0) ||
    (input.propertyType === 'casa' && (input.priceUF >= 5000 || hash % 2 === 0))
  ) {
    featSet.add('Seguridad / conserjería 24/7');
  }

  if (
    (input.priceUF >= 5500 && hash % 3 !== 0) ||
    (input.propertyType === 'parcela' && hash % 2 === 0) ||
    hash % 4 === 0
  ) {
    featSet.add('Eficiencia energética / paneles solares');
  }

  if (
    input.propertyType === 'parcela' ||
    (input.propertyType === 'casa' && hash % 4 !== 0) ||
    (isResidentialCommune && hash % 2 === 0)
  ) {
    featSet.add('Barrio tranquilo y silencioso');
  }

  // Extras interiores solo para viviendas construidas (no terreno vacío)
  if (input.propertyType === 'departamento' || input.propertyType === 'casa') {
    if (input.bedrooms >= 2 && hash % 5 < 2) {
      featSet.add('Home office / escritorio');
    }
    if (input.bedrooms >= 2 && hash % 7 < 4) {
      featSet.add('Logia independiente');
    }
    if (input.bedrooms >= 2 && input.priceUF >= 3800 && hash % 2 === 0) {
      featSet.add('Walk-in closet');
    }
    if (
      (input.priceUF >= 4000 && hash % 3 !== 0) ||
      (input.priceUF < 4000 && hash % 3 === 0)
    ) {
      featSet.add('Calefacción / aire acondicionado');
    }
    if (input.propertyType === 'departamento' && hash % 3 !== 0) {
      featSet.add('Bodega');
    }
  }

  return {
    enrichedFeatures: Array.from(featSet),
    enrichedConnectivity: Array.from(connSet),
  };
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
