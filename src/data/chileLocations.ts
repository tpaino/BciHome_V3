import { PropertyType } from '../types/app';
import { MOCK_PROPERTIES } from './mockProperties';
import { getZoneProfileKey, ZoneProfileKey } from './zoneProfiles';

/**
 * Catálogo geográfico real de Chile:
 * - 16 Regiones oficiales
 * - Las 346 comunas reales de Chile
 * - Principales barrios y sectores (RM y principales ciudades)
 * Incluye coordenadas reales (lat, lng) y precios promedio referenciales en UF
 * cruzados con `zoneProfiles.ts` y el catálogo de propiedades `MOCK_PROPERTIES`.
 */

export type ChileLocationKind = 'Barrio' | 'Comuna' | 'Región';

export interface ChileLocation {
  id: string;
  name: string;
  kind: ChileLocationKind;
  parentComuna?: string;
  region: string;
  lat: number;
  lng: number;
  /** Precio promedio referencial base en UF (referencia Departamento) */
  baseAvgPriceUF: number;
}

/** Coordenadas exactas de UDD San Carlos de Apoquindo (ubicación inicial del mapa) */
export const UDD_SAN_CARLOS_COORDS = {
  lat: -33.3948,
  lng: -70.5067,
} as const;

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function slugify(text: string): string {
  return normalizeSearchText(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Coordenadas reales de las 16 regiones de Chile (capitales regionales).
 */
const REGION_COORDS: Record<string, { lat: number; lng: number }> = {
  'Región de Arica y Parinacota': { lat: -18.4783, lng: -70.3126 },
  'Región de Tarapacá': { lat: -20.2208, lng: -70.1431 },
  'Región de Antofagasta': { lat: -23.6509, lng: -70.3975 },
  'Región de Atacama': { lat: -27.3668, lng: -70.3323 },
  'Región de Coquimbo': { lat: -29.9027, lng: -71.2519 },
  'Región de Valparaíso': { lat: -33.0472, lng: -71.6127 },
  'Región Metropolitana': { lat: -33.4489, lng: -70.6693 },
  "Región del Libertador General Bernardo O'Higgins": {
    lat: -34.1708,
    lng: -70.7444,
  },
  'Región del Maule': { lat: -35.4264, lng: -71.6554 },
  'Región de Ñuble': { lat: -36.6066, lng: -72.1034 },
  'Región del Biobío': { lat: -36.8201, lng: -73.0444 },
  'Región de La Araucanía': { lat: -38.7359, lng: -72.5904 },
  'Región de Los Ríos': { lat: -39.8142, lng: -73.2459 },
  'Región de Los Lagos': { lat: -41.4693, lng: -72.9424 },
  'Región de Aysén': { lat: -45.5752, lng: -72.0662 },
  'Región de Magallanes y de la Antártica Chilena': {
    lat: -53.1638,
    lng: -70.9171,
  },
};

export interface GeoCoordinate {
  lat: number;
  lng: number;
}

export interface CommuneCoordEntry extends GeoCoordinate {
  region: string;
}

/**
 * Calcula la distancia geodésica en kilómetros entre dos coordenadas usando la fórmula de Haversine.
 */
export function calculateDistanceKm(
  coordA: GeoCoordinate,
  coordB: GeoCoordinate
): number {
  const EARTH_RADIUS_KM = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(coordB.lat - coordA.lat);
  const dLng = toRad(coordB.lng - coordA.lng);
  const lat1 = toRad(coordA.lat);
  const lat2 = toRad(coordB.lat);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);

  const a =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return EARTH_RADIUS_KM * c;
}

/**
 * Coordenadas reales para todas las comunas de RM y las principales ciudades/comunas de Chile.
 */
const RAW_COMMUNE_LAT_LNG: Record<string, GeoCoordinate> = {
  // Región Metropolitana (52 comunas)
  'santiago centro': { lat: -33.4489, lng: -70.6693 },
  cerrillos: { lat: -33.4959, lng: -70.7131 },
  'cerro navia': { lat: -33.4219, lng: -70.735 },
  conchali: { lat: -33.3831, lng: -70.6752 },
  'el bosque': { lat: -33.5622, lng: -70.6754 },
  'estacion central': { lat: -33.4578, lng: -70.6996 },
  huechuraba: { lat: -33.3728, lng: -70.6352 },
  independencia: { lat: -33.4139, lng: -70.6656 },
  'la cisterna': { lat: -33.5333, lng: -70.6625 },
  'la florida': { lat: -33.5228, lng: -70.5983 },
  'la granja': { lat: -33.5378, lng: -70.6258 },
  'la pintana': { lat: -33.5833, lng: -70.6344 },
  'la reina': { lat: -33.4436, lng: -70.5435 },
  'las condes': { lat: -33.4085, lng: -70.5672 },
  'lo barnechea': { lat: -33.3502, lng: -70.5178 },
  'lo espejo': { lat: -33.5225, lng: -70.6881 },
  'lo prado': { lat: -33.4442, lng: -70.7253 },
  macul: { lat: -33.4892, lng: -70.6003 },
  maipu: { lat: -33.5106, lng: -70.7573 },
  nunoa: { lat: -33.4569, lng: -70.5978 },
  'pedro aguirre cerda': { lat: -33.4889, lng: -70.6761 },
  penalolen: { lat: -33.4864, lng: -70.5419 },
  providencia: { lat: -33.4268, lng: -70.611 },
  pudahuel: { lat: -33.4408, lng: -70.7594 },
  quilicura: { lat: -33.3614, lng: -70.7294 },
  'quinta normal': { lat: -33.4314, lng: -70.6989 },
  recoleta: { lat: -33.4056, lng: -70.6428 },
  renca: { lat: -33.4022, lng: -70.7314 },
  'san joaquin': { lat: -33.4958, lng: -70.6286 },
  'san miguel': { lat: -33.4969, lng: -70.6517 },
  'san ramon': { lat: -33.5414, lng: -70.6431 },
  vitacura: { lat: -33.3847, lng: -70.5762 },
  'puente alto': { lat: -33.6117, lng: -70.5758 },
  pirque: { lat: -33.6333, lng: -70.55 },
  'san jose de maipo': { lat: -33.6406, lng: -70.3522 },
  colina: { lat: -33.2031, lng: -70.675 },
  lampa: { lat: -33.2858, lng: -70.8764 },
  tiltil: { lat: -33.0844, lng: -70.9278 },
  'san bernardo': { lat: -33.5922, lng: -70.6996 },
  buin: { lat: -33.7322, lng: -70.7425 },
  'calera de tango': { lat: -33.6353, lng: -70.7856 },
  paine: { lat: -33.8086, lng: -70.7411 },
  melipilla: { lat: -33.6891, lng: -71.2158 },
  alhue: { lat: -34.0319, lng: -71.0983 },
  curacavi: { lat: -33.4044, lng: -71.1322 },
  'maria pinto': { lat: -33.5167, lng: -71.1233 },
  'san pedro': { lat: -33.895, lng: -71.4567 },
  talagante: { lat: -33.6639, lng: -70.9272 },
  'el monte': { lat: -33.6817, lng: -70.9853 },
  'isla de maipo': { lat: -33.7517, lng: -70.8964 },
  'padre hurtado': { lat: -33.5756, lng: -70.8225 },
  penaflor: { lat: -33.6061, lng: -70.8764 },

  // Valparaíso
  valparaiso: { lat: -33.0472, lng: -71.6127 },
  'vina del mar': { lat: -33.0245, lng: -71.5518 },
  concon: { lat: -32.9272, lng: -71.5192 },
  quilpue: { lat: -33.0475, lng: -71.4425 },
  'villa alemana': { lat: -33.0422, lng: -71.3733 },
  limache: { lat: -32.9858, lng: -71.2667 },
  olmue: { lat: -32.9964, lng: -71.1864 },
  casablanca: { lat: -33.3189, lng: -71.4075 },
  'san antonio': { lat: -33.5933, lng: -71.6144 },
  algarrobo: { lat: -33.3686, lng: -71.6683 },
  'el quisco': { lat: -33.3958, lng: -71.6939 },
  'el tabo': { lat: -33.4556, lng: -71.6667 },
  'santo domingo': { lat: -33.6356, lng: -71.6308 },
  zapallar: { lat: -32.5533, lng: -71.4586 },
  papudo: { lat: -32.5078, lng: -71.4453 },
  puchuncavi: { lat: -32.7258, lng: -71.4142 },
  quintero: { lat: -32.7833, lng: -71.5333 },
  quillota: { lat: -32.8833, lng: -71.2489 },
  'los andes': { lat: -32.8336, lng: -70.5983 },
  'san felipe': { lat: -32.7497, lng: -70.7258 },

  // Norte
  arica: { lat: -18.4783, lng: -70.3126 },
  iquique: { lat: -20.2208, lng: -70.1431 },
  'alto hospicio': { lat: -20.2667, lng: -70.1 },
  antofagasta: { lat: -23.6509, lng: -70.3975 },
  calama: { lat: -22.4567, lng: -68.9237 },
  'san pedro de atacama': { lat: -22.9087, lng: -68.1997 },
  mejillones: { lat: -23.1, lng: -70.45 },
  copiapo: { lat: -27.3668, lng: -70.3323 },
  caldera: { lat: -27.0667, lng: -70.8167 },
  vallenar: { lat: -28.5764, lng: -70.7594 },
  'la serena': { lat: -29.9027, lng: -71.2519 },
  coquimbo: { lat: -29.9533, lng: -71.3395 },
  ovalle: { lat: -30.6011, lng: -71.1994 },
  vicuna: { lat: -30.0319, lng: -70.7081 },

  // Centro-Sur y Sur
  rancagua: { lat: -34.1708, lng: -70.7444 },
  machali: { lat: -34.1806, lng: -70.6494 },
  pichilemu: { lat: -34.3853, lng: -72.0044 },
  'san fernando': { lat: -34.5839, lng: -70.9897 },
  'santa cruz': { lat: -34.6389, lng: -71.3658 },
  talca: { lat: -35.4264, lng: -71.6554 },
  curico: { lat: -34.9828, lng: -71.2394 },
  linares: { lat: -35.8454, lng: -71.5979 },
  constitucion: { lat: -35.3333, lng: -72.4167 },
  chillan: { lat: -36.6066, lng: -72.1034 },
  'chillan viejo': { lat: -36.6228, lng: -72.1319 },
  concepcion: { lat: -36.8201, lng: -73.0444 },
  'san pedro de la paz': { lat: -36.8469, lng: -73.1033 },
  'santa juana': { lat: -37.1753, lng: -72.9392 },
  talcahuano: { lat: -36.7249, lng: -73.1168 },
  hualpen: { lat: -36.7917, lng: -73.1125 },
  chiguayante: { lat: -36.9256, lng: -73.0281 },
  coronel: { lat: -37.0297, lng: -73.1429 },
  penco: { lat: -36.7406, lng: -72.9953 },
  tome: { lat: -36.6175, lng: -72.9558 },
  'los angeles': { lat: -37.4697, lng: -72.3537 },
  temuco: { lat: -38.7359, lng: -72.5904 },
  'padre las casas': { lat: -38.7667, lng: -72.595 },
  pucon: { lat: -39.2822, lng: -71.9542 },
  villarrica: { lat: -39.2857, lng: -72.2279 },
  angol: { lat: -37.7989, lng: -72.7086 },
  valdivia: { lat: -39.8142, lng: -73.2459 },
  panguipulli: { lat: -39.6436, lng: -72.3328 },
  futrono: { lat: -40.1333, lng: -72.3833 },
  'puerto montt': { lat: -41.4693, lng: -72.9424 },
  'puerto varas': { lat: -41.3195, lng: -72.9854 },
  frutillar: { lat: -41.1264, lng: -73.0597 },
  osorno: { lat: -40.5739, lng: -73.1335 },
  castro: { lat: -42.4824, lng: -73.7643 },
  ancud: { lat: -41.8697, lng: -73.8203 },
  coyhaique: { lat: -45.5752, lng: -72.0662 },
  'punta arenas': { lat: -53.1638, lng: -70.9171 },
  natales: { lat: -51.7263, lng: -72.5062 },
};

/**
 * Mapa completo de las 16 regiones de Chile y sus 346 comunas oficiales.
 */
const REGIONS_AND_COMMUNES: ReadonlyArray<{
  region: string;
  shortRegion: string;
  communes: readonly string[];
}> = [
  {
    region: 'Región de Arica y Parinacota',
    shortRegion: 'Arica y Parinacota',
    communes: ['Arica', 'Camarones', 'Putre', 'General Lagos'],
  },
  {
    region: 'Región de Tarapacá',
    shortRegion: 'Tarapacá',
    communes: [
      'Iquique',
      'Alto Hospicio',
      'Pozo Almonte',
      'Camiña',
      'Colchane',
      'Huara',
      'Pica',
    ],
  },
  {
    region: 'Región de Antofagasta',
    shortRegion: 'Antofagasta',
    communes: [
      'Antofagasta',
      'Mejillones',
      'Sierra Gorda',
      'Taltal',
      'Calama',
      'Ollagüe',
      'San Pedro de Atacama',
      'Tocopilla',
      'María Elena',
    ],
  },
  {
    region: 'Región de Atacama',
    shortRegion: 'Atacama',
    communes: [
      'Copiapó',
      'Caldera',
      'Tierra Amarilla',
      'Chañaral',
      'Diego de Almagro',
      'Vallenar',
      'Alto del Carmen',
      'Freirina',
      'Huasco',
    ],
  },
  {
    region: 'Región de Coquimbo',
    shortRegion: 'Coquimbo',
    communes: [
      'La Serena',
      'Coquimbo',
      'Andacollo',
      'La Higuera',
      'Paiguano',
      'Vicuña',
      'Illapel',
      'Canela',
      'Los Vilos',
      'Salamanca',
      'Ovalle',
      'Combarbalá',
      'Monte Patria',
      'Punitaqui',
      'Río Hurtado',
    ],
  },
  {
    region: 'Región de Valparaíso',
    shortRegion: 'Valparaíso',
    communes: [
      'Valparaíso',
      'Casablanca',
      'Concón',
      'Juan Fernández',
      'Puchuncaví',
      'Quintero',
      'Viña del Mar',
      'Isla de Pascua',
      'Los Andes',
      'Calle Larga',
      'Rinconada',
      'San Esteban',
      'La Ligua',
      'Cabildo',
      'Papudo',
      'Petorca',
      'Zapallar',
      'Quillota',
      'Calera',
      'Hijuelas',
      'La Cruz',
      'Nogales',
      'San Antonio',
      'Algarrobo',
      'Cartagena',
      'El Quisco',
      'El Tabo',
      'Santo Domingo',
      'San Felipe',
      'Catemu',
      'Llaillay',
      'Panquehue',
      'Putaendo',
      'Santa María',
      'Quilpué',
      'Limache',
      'Olmué',
      'Villa Alemana',
    ],
  },
  {
    region: 'Región Metropolitana',
    shortRegion: 'Región Metropolitana',
    communes: [
      'Santiago Centro',
      'Cerrillos',
      'Cerro Navia',
      'Conchalí',
      'El Bosque',
      'Estación Central',
      'Huechuraba',
      'Independencia',
      'La Cisterna',
      'La Florida',
      'La Granja',
      'La Pintana',
      'La Reina',
      'Las Condes',
      'Lo Barnechea',
      'Lo Espejo',
      'Lo Prado',
      'Macul',
      'Maipú',
      'Ñuñoa',
      'Pedro Aguirre Cerda',
      'Peñalolén',
      'Providencia',
      'Pudahuel',
      'Quilicura',
      'Quinta Normal',
      'Recoleta',
      'Renca',
      'San Joaquín',
      'San Miguel',
      'San Ramón',
      'Vitacura',
      'Puente Alto',
      'Pirque',
      'San José de Maipo',
      'Colina',
      'Lampa',
      'Tiltil',
      'San Bernardo',
      'Buin',
      'Calera de Tango',
      'Paine',
      'Melipilla',
      'Alhué',
      'Curacaví',
      'María Pinto',
      'San Pedro',
      'Talagante',
      'El Monte',
      'Isla de Maipo',
      'Padre Hurtado',
      'Peñaflor',
    ],
  },
  {
    region: "Región del Libertador General Bernardo O'Higgins",
    shortRegion: "O'Higgins",
    communes: [
      'Rancagua',
      'Codegua',
      'Coinco',
      'Coltauco',
      'Doñihue',
      'Graneros',
      'Las Cabras',
      'Machalí',
      'Malloa',
      'Mostazal',
      'Olivar',
      'Peumo',
      'Pichidegua',
      'Quinta de Tilcoco',
      'Rengo',
      'Requínoa',
      'San Vicente',
      'Pichilemu',
      'La Estrella',
      'Litueche',
      'Marchihue',
      'Navidad',
      'Paredones',
      'San Fernando',
      'Chépica',
      'Chimbarongo',
      'Lolol',
      'Nancagua',
      'Palmilla',
      'Peralillo',
      'Placilla',
      'Pumanque',
      'Santa Cruz',
    ],
  },
  {
    region: 'Región del Maule',
    shortRegion: 'Maule',
    communes: [
      'Talca',
      'Constitución',
      'Curepto',
      'Empedrado',
      'Maule',
      'Pelarco',
      'Pencahue',
      'Río Claro',
      'San Clemente',
      'San Rafael',
      'Cauquenes',
      'Chanco',
      'Pelluhue',
      'Curicó',
      'Hualañé',
      'Licantén',
      'Molina',
      'Rauco',
      'Romeral',
      'Sagrada Familia',
      'Teno',
      'Vichuquén',
      'Linares',
      'Colbún',
      'Longaví',
      'Parral',
      'Retiro',
      'San Javier',
      'Villa Alegre',
      'Yerbas Buenas',
    ],
  },
  {
    region: 'Región de Ñuble',
    shortRegion: 'Ñuble',
    communes: [
      'Chillán',
      'Bulnes',
      'Chillán Viejo',
      'El Carmen',
      'Pemuco',
      'Pinto',
      'Quillón',
      'San Ignacio',
      'Yungay',
      'Quirihue',
      'Cobquecura',
      'Coelemu',
      'Ninhue',
      'Portezuelo',
      'Ránquil',
      'Treguaco',
      'San Carlos',
      'Coihueco',
      'Ñiquén',
      'San Fabián',
      'San Nicolás',
    ],
  },
  {
    region: 'Región del Biobío',
    shortRegion: 'Biobío',
    communes: [
      'Concepción',
      'Coronel',
      'Chiguayante',
      'Florida',
      'Hualqui',
      'Lota',
      'Penco',
      'San Pedro de la Paz',
      'Santa Juana',
      'Talcahuano',
      'Tomé',
      'Hualpén',
      'Lebu',
      'Arauco',
      'Cañete',
      'Contulmo',
      'Curanilahue',
      'Los Álamos',
      'Tirúa',
      'Los Ángeles',
      'Antuco',
      'Cabrero',
      'Laja',
      'Mulchén',
      'Nacimiento',
      'Negrete',
      'Quilaco',
      'Quilleco',
      'San Rosendo',
      'Santa Bárbara',
      'Tucapel',
      'Yumbel',
      'Alto Biobío',
    ],
  },
  {
    region: 'Región de La Araucanía',
    shortRegion: 'La Araucanía',
    communes: [
      'Temuco',
      'Carahue',
      'Cunco',
      'Curarrehue',
      'Freire',
      'Galvarino',
      'Gorbea',
      'Lautaro',
      'Loncoche',
      'Melipeuco',
      'Nueva Imperial',
      'Padre Las Casas',
      'Perquenco',
      'Pitrufquén',
      'Pucón',
      'Saavedra',
      'Teodoro Schmidt',
      'Toltén',
      'Vilcún',
      'Villarrica',
      'Cholchol',
      'Angol',
      'Collipulli',
      'Curacautín',
      'Ercilla',
      'Lonquimay',
      'Los Sauces',
      'Lumaco',
      'Purén',
      'Renaico',
      'Traiguén',
      'Victoria',
    ],
  },
  {
    region: 'Región de Los Ríos',
    shortRegion: 'Los Ríos',
    communes: [
      'Valdivia',
      'Corral',
      'Lanco',
      'Los Lagos',
      'Máfil',
      'Mariquina',
      'Paillaco',
      'Panguipulli',
      'La Unión',
      'Futrono',
      'Lago Ranco',
      'Río Bueno',
    ],
  },
  {
    region: 'Región de Los Lagos',
    shortRegion: 'Los Lagos',
    communes: [
      'Puerto Montt',
      'Calbuco',
      'Cochamó',
      'Fresia',
      'Frutillar',
      'Los Muermos',
      'Llanquihue',
      'Maullín',
      'Puerto Varas',
      'Castro',
      'Ancud',
      'Chonchi',
      'Curaco de Vélez',
      'Dalcahue',
      'Puqueldón',
      'Queilén',
      'Quellón',
      'Quemchi',
      'Quinchao',
      'Osorno',
      'Puerto Octay',
      'Purranque',
      'Puyehue',
      'Río Negro',
      'San Juan de la Costa',
      'San Pablo',
      'Chaitén',
      'Futaleufú',
      'Hualaihué',
      'Palena',
    ],
  },
  {
    region: 'Región de Aysén',
    shortRegion: 'Aysén',
    communes: [
      'Coyhaique',
      'Lago Verde',
      'Aysén',
      'Cisnes',
      'Guaitecas',
      'Cochrane',
      "O'Higgins",
      'Tortel',
      'Chile Chico',
      'Río Ibáñez',
    ],
  },
  {
    region: 'Región de Magallanes y de la Antártica Chilena',
    shortRegion: 'Magallanes',
    communes: [
      'Punta Arenas',
      'Laguna Blanca',
      'Río Verde',
      'San Gregorio',
      'Cabo de Hornos',
      'Antártica',
      'Porvenir',
      'Primavera',
      'Timaukel',
      'Natales',
      'Torres del Paine',
    ],
  },
];

/** Principales barrios y sectores de Chile con coordenadas reales y factor de plusvalía */
const MAJOR_BARRIOS: ReadonlyArray<{
  name: string;
  parentComuna: string;
  region: string;
  lat: number;
  lng: number;
  priceFactor?: number;
}> = [
  // Las Condes
  {
    name: 'San Carlos de Apoquindo',
    parentComuna: 'Las Condes',
    region: 'Región Metropolitana',
    lat: -33.3906,
    lng: -70.5112,
    priceFactor: 1.08,
  },
  {
    name: 'Los Dominicos',
    parentComuna: 'Las Condes',
    region: 'Región Metropolitana',
    lat: -33.4092,
    lng: -70.5435,
    priceFactor: 1.04,
  },
  {
    name: 'El Golf',
    parentComuna: 'Las Condes',
    region: 'Región Metropolitana',
    lat: -33.4163,
    lng: -70.5988,
    priceFactor: 1.15,
  },
  {
    name: 'Escuela Militar',
    parentComuna: 'Las Condes',
    region: 'Región Metropolitana',
    lat: -33.4143,
    lng: -70.5831,
    priceFactor: 1.03,
  },
  {
    name: 'Apoquindo',
    parentComuna: 'Las Condes',
    region: 'Región Metropolitana',
    lat: -33.4105,
    lng: -70.5675,
    priceFactor: 1.0,
  },
  {
    name: 'Colón Oriente',
    parentComuna: 'Las Condes',
    region: 'Región Metropolitana',
    lat: -33.4175,
    lng: -70.542,
    priceFactor: 0.96,
  },
  {
    name: 'Estoril',
    parentComuna: 'Las Condes',
    region: 'Región Metropolitana',
    lat: -33.3852,
    lng: -70.5465,
    priceFactor: 1.05,
  },
  // Lo Barnechea
  {
    name: 'La Dehesa',
    parentComuna: 'Lo Barnechea',
    region: 'Región Metropolitana',
    lat: -33.3568,
    lng: -70.517,
    priceFactor: 1.08,
  },
  {
    name: 'El Arrayán',
    parentComuna: 'Lo Barnechea',
    region: 'Región Metropolitana',
    lat: -33.3585,
    lng: -70.483,
    priceFactor: 1.04,
  },
  {
    name: 'Los Trapenses',
    parentComuna: 'Lo Barnechea',
    region: 'Región Metropolitana',
    lat: -33.3408,
    lng: -70.5562,
    priceFactor: 1.12,
  },
  // Vitacura
  {
    name: 'Alonso de Córdova',
    parentComuna: 'Vitacura',
    region: 'Región Metropolitana',
    lat: -33.3995,
    lng: -70.5975,
    priceFactor: 1.12,
  },
  {
    name: 'Santa María de Manquehue',
    parentComuna: 'Vitacura',
    region: 'Región Metropolitana',
    lat: -33.3832,
    lng: -70.5875,
    priceFactor: 1.15,
  },
  {
    name: 'Lo Curro',
    parentComuna: 'Vitacura',
    region: 'Región Metropolitana',
    lat: -33.3775,
    lng: -70.5735,
    priceFactor: 1.14,
  },
  {
    name: 'Jardín del Este',
    parentComuna: 'Vitacura',
    region: 'Región Metropolitana',
    lat: -33.3878,
    lng: -70.5715,
    priceFactor: 1.08,
  },
  // Providencia
  {
    name: 'Barrio Italia',
    parentComuna: 'Providencia',
    region: 'Región Metropolitana',
    lat: -33.4455,
    lng: -70.6255,
    priceFactor: 1.02,
  },
  {
    name: 'Pedro de Valdivia',
    parentComuna: 'Providencia',
    region: 'Región Metropolitana',
    lat: -33.4252,
    lng: -70.6145,
    priceFactor: 1.05,
  },
  {
    name: 'Los Leones',
    parentComuna: 'Providencia',
    region: 'Región Metropolitana',
    lat: -33.4216,
    lng: -70.6097,
    priceFactor: 1.06,
  },
  {
    name: 'Manuel Montt',
    parentComuna: 'Providencia',
    region: 'Región Metropolitana',
    lat: -33.4284,
    lng: -70.6195,
    priceFactor: 0.98,
  },
  {
    name: 'Bellavista',
    parentComuna: 'Providencia',
    region: 'Región Metropolitana',
    lat: -33.4331,
    lng: -70.6352,
    priceFactor: 0.96,
  },
  {
    name: 'Inés de Suárez',
    parentComuna: 'Providencia',
    region: 'Región Metropolitana',
    lat: -33.4414,
    lng: -70.6064,
    priceFactor: 1.03,
  },
  // Ñuñoa
  {
    name: 'Plaza Ñuñoa',
    parentComuna: 'Ñuñoa',
    region: 'Región Metropolitana',
    lat: -33.4539,
    lng: -70.5931,
    priceFactor: 1.06,
  },
  {
    name: 'Irarrázaval',
    parentComuna: 'Ñuñoa',
    region: 'Región Metropolitana',
    lat: -33.4535,
    lng: -70.6085,
    priceFactor: 1.0,
  },
  {
    name: 'Chile España',
    parentComuna: 'Ñuñoa',
    region: 'Región Metropolitana',
    lat: -33.4552,
    lng: -70.6036,
    priceFactor: 1.04,
  },
  {
    name: 'Parque Bustamante',
    parentComuna: 'Ñuñoa',
    region: 'Región Metropolitana',
    lat: -33.4468,
    lng: -70.6312,
    priceFactor: 0.97,
  },
  {
    name: 'Suárez Mujica',
    parentComuna: 'Ñuñoa',
    region: 'Región Metropolitana',
    lat: -33.4622,
    lng: -70.6152,
    priceFactor: 0.99,
  },
  // La Reina
  {
    name: 'La Reina Alta',
    parentComuna: 'La Reina',
    region: 'Región Metropolitana',
    lat: -33.4465,
    lng: -70.5262,
    priceFactor: 1.07,
  },
  {
    name: 'Príncipe de Gales',
    parentComuna: 'La Reina',
    region: 'Región Metropolitana',
    lat: -33.4386,
    lng: -70.5625,
    priceFactor: 1.05,
  },
  {
    name: 'Plaza Egaña',
    parentComuna: 'La Reina',
    region: 'Región Metropolitana',
    lat: -33.4525,
    lng: -70.5714,
    priceFactor: 0.98,
  },
  // Santiago Centro
  {
    name: 'Barrio Lastarria',
    parentComuna: 'Santiago Centro',
    region: 'Región Metropolitana',
    lat: -33.4375,
    lng: -70.6406,
    priceFactor: 1.1,
  },
  {
    name: 'Barrio Brasil',
    parentComuna: 'Santiago Centro',
    region: 'Región Metropolitana',
    lat: -33.4414,
    lng: -70.6665,
    priceFactor: 0.95,
  },
  {
    name: 'Barrio Yungay',
    parentComuna: 'Santiago Centro',
    region: 'Región Metropolitana',
    lat: -33.4418,
    lng: -70.6742,
    priceFactor: 0.94,
  },
  {
    name: 'Parque Almagro',
    parentComuna: 'Santiago Centro',
    region: 'Región Metropolitana',
    lat: -33.4528,
    lng: -70.6517,
    priceFactor: 0.96,
  },
  {
    name: 'Santa Lucía',
    parentComuna: 'Santiago Centro',
    region: 'Región Metropolitana',
    lat: -33.4402,
    lng: -70.6436,
    priceFactor: 1.04,
  },
  // Otras comunas RM
  {
    name: 'Vicente Valdés',
    parentComuna: 'La Florida',
    region: 'Región Metropolitana',
    lat: -33.5264,
    lng: -70.5969,
    priceFactor: 1.02,
  },
  {
    name: 'Rojas Magallanes',
    parentComuna: 'La Florida',
    region: 'Región Metropolitana',
    lat: -33.5356,
    lng: -70.5889,
    priceFactor: 1.04,
  },
  {
    name: 'Walker Martínez',
    parentComuna: 'La Florida',
    region: 'Región Metropolitana',
    lat: -33.5162,
    lng: -70.5912,
    priceFactor: 1.03,
  },
  {
    name: 'El Llano',
    parentComuna: 'San Miguel',
    region: 'Región Metropolitana',
    lat: -33.4892,
    lng: -70.6502,
    priceFactor: 1.08,
  },
  {
    name: 'Ciudad Satélite',
    parentComuna: 'Maipú',
    region: 'Región Metropolitana',
    lat: -33.5536,
    lng: -70.7936,
    priceFactor: 1.04,
  },
  {
    name: 'Chicureo',
    parentComuna: 'Colina',
    region: 'Región Metropolitana',
    lat: -33.2756,
    lng: -70.6319,
    priceFactor: 1.18,
  },
  {
    name: 'Piedra Roja',
    parentComuna: 'Colina',
    region: 'Región Metropolitana',
    lat: -33.2858,
    lng: -70.6132,
    priceFactor: 1.22,
  },
  {
    name: 'Las Vizcachas',
    parentComuna: 'Puente Alto',
    region: 'Región Metropolitana',
    lat: -33.6056,
    lng: -70.5256,
    priceFactor: 1.08,
  },
  {
    name: 'Valle Lo Campino',
    parentComuna: 'Quilicura',
    region: 'Región Metropolitana',
    lat: -33.3636,
    lng: -70.7525,
    priceFactor: 1.06,
  },
  {
    name: 'Peñalolén Alto',
    parentComuna: 'Peñalolén',
    region: 'Región Metropolitana',
    lat: -33.4836,
    lng: -70.5244,
    priceFactor: 1.12,
  },
  // Región de Valparaíso
  {
    name: 'Reñaca',
    parentComuna: 'Viña del Mar',
    region: 'Región de Valparaíso',
    lat: -32.9718,
    lng: -71.5415,
    priceFactor: 1.14,
  },
  {
    name: 'Jardín del Mar',
    parentComuna: 'Viña del Mar',
    region: 'Región de Valparaíso',
    lat: -32.9822,
    lng: -71.5412,
    priceFactor: 1.08,
  },
  {
    name: 'Bosque de Montemar',
    parentComuna: 'Concón',
    region: 'Región de Valparaíso',
    lat: -32.9482,
    lng: -71.5425,
    priceFactor: 1.08,
  },
  {
    name: 'Costa de Montemar',
    parentComuna: 'Concón',
    region: 'Región de Valparaíso',
    lat: -32.9522,
    lng: -71.5472,
    priceFactor: 1.1,
  },
  {
    name: 'Cerro Alegre',
    parentComuna: 'Valparaíso',
    region: 'Región de Valparaíso',
    lat: -33.0439,
    lng: -71.6283,
    priceFactor: 1.1,
  },
  {
    name: 'Cerro Concepción',
    parentComuna: 'Valparaíso',
    region: 'Región de Valparaíso',
    lat: -33.0422,
    lng: -71.6261,
    priceFactor: 1.1,
  },
  {
    name: 'Curauma',
    parentComuna: 'Valparaíso',
    region: 'Región de Valparaíso',
    lat: -33.1444,
    lng: -71.5644,
    priceFactor: 1.05,
  },
  // Región del Biobío
  {
    name: 'Lomas de San Andrés',
    parentComuna: 'Concepción',
    region: 'Región del Biobío',
    lat: -36.7918,
    lng: -73.063,
    priceFactor: 1.1,
  },
  {
    name: 'Andalué',
    parentComuna: 'San Pedro de la Paz',
    region: 'Región del Biobío',
    lat: -36.8548,
    lng: -73.1128,
    priceFactor: 1.14,
  },
  {
    name: 'Huertos Familiares',
    parentComuna: 'San Pedro de la Paz',
    region: 'Región del Biobío',
    lat: -36.8425,
    lng: -73.1142,
    priceFactor: 1.04,
  },
  // Norte y Sur
  {
    name: 'Avenida del Mar',
    parentComuna: 'La Serena',
    region: 'Región de Coquimbo',
    lat: -29.9147,
    lng: -71.2756,
    priceFactor: 1.12,
  },
  {
    name: 'San Joaquín La Serena',
    parentComuna: 'La Serena',
    region: 'Región de Coquimbo',
    lat: -29.9278,
    lng: -71.2397,
    priceFactor: 1.06,
  },
  {
    name: 'Jardines del Sur',
    parentComuna: 'Antofagasta',
    region: 'Región de Antofagasta',
    lat: -23.7025,
    lng: -70.4222,
    priceFactor: 1.12,
  },
  {
    name: 'Avenida Alemania',
    parentComuna: 'Temuco',
    region: 'Región de La Araucanía',
    lat: -38.7364,
    lng: -72.6164,
    priceFactor: 1.1,
  },
  {
    name: 'Isla Teja',
    parentComuna: 'Valdivia',
    region: 'Región de Los Ríos',
    lat: -39.809,
    lng: -73.2555,
    priceFactor: 1.12,
  },
  {
    name: 'Valle Volcanes',
    parentComuna: 'Puerto Montt',
    region: 'Región de Los Lagos',
    lat: -41.4547,
    lng: -72.9094,
    priceFactor: 1.08,
  },
];

/** Precios base referenciales en UF por comuna (Departamento) calibrados con mercado chileno */
const COMMUNE_BASE_UF: Record<string, number> = {
  vitacura: 7600,
  'lo barnechea': 7400,
  'las condes': 6400,
  'la reina': 5500,
  providencia: 5300,
  nunoa: 4500,
  penalolen: 4300,
  'la florida': 3900,
  'san miguel': 3650,
  macul: 3600,
  huechuraba: 4100,
  colina: 5200,
  'santiago centro': 3200,
  'puente alto': 3450,
  maipu: 3350,
  quilicura: 3250,
  pirque: 4700,
  'vina del mar': 4300,
  concon: 4800,
  zapallar: 6800,
  papudo: 4900,
  algarrobo: 4100,
  valparaiso: 3350,
  quilpue: 3400,
  'villa alemana': 3200,
  concepcion: 3800,
  'san pedro de la paz': 4100,
  chiguayante: 3450,
  talcahuano: 3250,
  'la serena': 3700,
  coquimbo: 3450,
  antofagasta: 4200,
  iquique: 4000,
  arica: 3350,
  copiapo: 3400,
  rancagua: 3500,
  machali: 4200,
  pichilemu: 4100,
  talca: 3350,
  curico: 3300,
  chillan: 3400,
  temuco: 3600,
  pucon: 4900,
  villarrica: 4200,
  valdivia: 3950,
  'puerto varas': 4900,
  frutillar: 4400,
  'puerto montt': 3600,
  osorno: 3450,
  coyhaique: 3750,
  'punta arenas': 4100,
};

const ZONE_PROFILE_BASE_UF: Record<ZoneProfileKey, number> = {
  'oriente-premium': 6200,
  'centro-urbano': 3900,
  'sur-oriente-familiar': 3650,
  'costa-valparaiso': 3800,
  biobio: 3650,
  'campo-precordillera': 3900,
  norte: 3750,
  sur: 3650,
};

const PROPERTY_TYPE_MULTIPLIER: Record<PropertyType, number> = {
  departamento: 1.0,
  casa: 1.15,
  parcela: 1.22,
  terreno: 0.62,
};

/** Pre-cálculo de promedios reales del catálogo `MOCK_PROPERTIES` por (comuna|región, tipo) */
const CATALOG_COMMUNE_TYPE_AVG = new Map<string, number>();
const CATALOG_REGION_TYPE_AVG = new Map<string, number>();

(() => {
  const communeBuckets = new Map<string, { sum: number; count: number }>();
  const regionBuckets = new Map<string, { sum: number; count: number }>();

  for (const prop of MOCK_PROPERTIES) {
    const cKey = `${normalizeSearchText(prop.commune)}::${prop.propertyType}`;
    const cEntry = communeBuckets.get(cKey) ?? { sum: 0, count: 0 };
    cEntry.sum += prop.priceUF;
    cEntry.count += 1;
    communeBuckets.set(cKey, cEntry);

    const rKey = `${normalizeSearchText(prop.region)}::${prop.propertyType}`;
    const rEntry = regionBuckets.get(rKey) ?? { sum: 0, count: 0 };
    rEntry.sum += prop.priceUF;
    rEntry.count += 1;
    regionBuckets.set(rKey, rEntry);
  }

  for (const [key, { sum, count }] of communeBuckets) {
    CATALOG_COMMUNE_TYPE_AVG.set(key, Math.round(sum / count / 50) * 50);
  }
  for (const [key, { sum, count }] of regionBuckets) {
    CATALOG_REGION_TYPE_AVG.set(key, Math.round(sum / count / 50) * 50);
  }
})();

function deterministicOffset(seed: string): { dLat: number; dLng: number } {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const normA = ((hash & 0xff) / 255 - 0.5) * 0.45;
  const normB = (((hash >> 8) & 0xff) / 255 - 0.5) * 0.35;
  return { dLat: Number(normA.toFixed(4)), dLng: Number(normB.toFixed(4)) };
}

function resolveCoords(
  name: string,
  region: string
): { lat: number; lng: number } {
  const norm = normalizeSearchText(name);
  if (RAW_COMMUNE_LAT_LNG[norm]) {
    return RAW_COMMUNE_LAT_LNG[norm];
  }
  const regionCenter = REGION_COORDS[region] ?? { lat: -33.4489, lng: -70.6693 };
  const { dLat, dLng } = deterministicOffset(`${region}-${name}`);
  return {
    lat: Number((regionCenter.lat + dLat).toFixed(4)),
    lng: Number((regionCenter.lng + dLng).toFixed(4)),
  };
}

function computeBaseAvgPriceUF(
  name: string,
  region: string,
  kind: ChileLocationKind,
  parentComuna?: string,
  priceFactor = 1
): number {
  const effectiveCommune =
    kind === 'Barrio' && parentComuna ? parentComuna : name;
  const normCommune = normalizeSearchText(effectiveCommune);

  // 1. Revisar promedio del catálogo de propiedades para Departamento
  const catalogDepto = CATALOG_COMMUNE_TYPE_AVG.get(
    `${normCommune}::departamento`
  );
  if (catalogDepto) {
    return Math.round((catalogDepto * priceFactor) / 50) * 50;
  }

  // 2. Revisar tabla base por comuna
  if (COMMUNE_BASE_UF[normCommune]) {
    return Math.round((COMMUNE_BASE_UF[normCommune] * priceFactor) / 50) * 50;
  }

  // 3. Cruce con zoneProfiles.ts
  const zoneKey = getZoneProfileKey(
    kind === 'Región' ? '' : effectiveCommune,
    region
  );
  return Math.round((ZONE_PROFILE_BASE_UF[zoneKey] * priceFactor) / 50) * 50;
}

const BARRIO_FACTOR_MAP = new Map<string, number>();
for (const b of MAJOR_BARRIOS) {
  BARRIO_FACTOR_MAP.set(normalizeSearchText(b.name), b.priceFactor ?? 1);
}

export const CHILE_LOCATIONS: readonly ChileLocation[] = (() => {
  const list: ChileLocation[] = [];

  // 1. Regiones
  for (const r of REGIONS_AND_COMMUNES) {
    const coords = REGION_COORDS[r.region] ?? { lat: -33.4489, lng: -70.6693 };
    list.push({
      id: `region-${slugify(r.region)}`,
      name: r.region,
      kind: 'Región',
      region: r.region,
      lat: coords.lat,
      lng: coords.lng,
      baseAvgPriceUF: computeBaseAvgPriceUF(r.shortRegion, r.region, 'Región'),
    });
  }

  // 2. Comunas
  for (const r of REGIONS_AND_COMMUNES) {
    for (const comuna of r.communes) {
      const coords = resolveCoords(comuna, r.region);
      list.push({
        id: `comuna-${slugify(comuna)}-${slugify(r.shortRegion)}`,
        name: comuna,
        kind: 'Comuna',
        region: r.region,
        lat: coords.lat,
        lng: coords.lng,
        baseAvgPriceUF: computeBaseAvgPriceUF(comuna, r.region, 'Comuna'),
      });
    }
  }

  // 3. Barrios
  for (const b of MAJOR_BARRIOS) {
    list.push({
      id: `barrio-${slugify(b.name)}-${slugify(b.parentComuna)}`,
      name: b.name,
      kind: 'Barrio',
      parentComuna: b.parentComuna,
      region: b.region,
      lat: b.lat,
      lng: b.lng,
      baseAvgPriceUF: computeBaseAvgPriceUF(
        b.name,
        b.region,
        'Barrio',
        b.parentComuna,
        b.priceFactor ?? 1
      ),
    });
  }

  return list;
})();

const LOCATION_BY_NORMALIZED_NAME = new Map<string, ChileLocation>();
for (const loc of CHILE_LOCATIONS) {
  const key = normalizeSearchText(loc.name);
  // Priorizar Comuna o Barrio sobre homónimos si existieran (ej. Antofagasta comuna vs región)
  if (
    !LOCATION_BY_NORMALIZED_NAME.has(key) ||
    LOCATION_BY_NORMALIZED_NAME.get(key)?.kind === 'Región'
  ) {
    LOCATION_BY_NORMALIZED_NAME.set(key, loc);
  }
}
// Alias cortos de regiones heredados del prototipo anterior
for (const r of REGIONS_AND_COMMUNES) {
  const shortKey = normalizeSearchText(r.shortRegion);
  if (!LOCATION_BY_NORMALIZED_NAME.has(shortKey)) {
    const coords = REGION_COORDS[r.region] ?? { lat: -33.4489, lng: -70.6693 };
    LOCATION_BY_NORMALIZED_NAME.set(shortKey, {
      id: `region-${slugify(r.region)}`,
      name: r.region,
      kind: 'Región',
      region: r.region,
      lat: coords.lat,
      lng: coords.lng,
      baseAvgPriceUF: computeBaseAvgPriceUF(r.shortRegion, r.region, 'Región'),
    });
  }
}

export function findChileLocationByName(
  name: string
): ChileLocation | undefined {
  const key = normalizeSearchText(name);
  if (!key) return undefined;
  return LOCATION_BY_NORMALIZED_NAME.get(key);
}

/**
 * Diccionario tipado `{ lat, lng, region }` indexado por nombre normalizado (y nombre canónico)
 * para todas las comunas, barrios/sectores y regiones disponibles en Paso 2 y HomeMarket.
 */
export const COMMUNE_COORDS: Record<string, CommuneCoordEntry> = (() => {
  const dict: Record<string, CommuneCoordEntry> = {};

  // 1. Regiones primero (para que comunas/barrios homónimos como Valparaíso o Antofagasta prevalezcan)
  for (const loc of CHILE_LOCATIONS) {
    if (loc.kind !== 'Región') continue;
    const entry: CommuneCoordEntry = {
      lat: loc.lat,
      lng: loc.lng,
      region: loc.region,
    };
    dict[normalizeSearchText(loc.name)] = entry;
  }

  for (const r of REGIONS_AND_COMMUNES) {
    const shortKey = normalizeSearchText(r.shortRegion);
    if (!dict[shortKey]) {
      const c = REGION_COORDS[r.region] ?? { lat: -33.4489, lng: -70.6693 };
      dict[shortKey] = { lat: c.lat, lng: c.lng, region: r.region };
    }
  }

  // 2. Todas las 346 comunas de Chile
  for (const loc of CHILE_LOCATIONS) {
    if (loc.kind !== 'Comuna') continue;
    const entry: CommuneCoordEntry = {
      lat: loc.lat,
      lng: loc.lng,
      region: loc.region,
    };
    dict[normalizeSearchText(loc.name)] = entry;
  }

  // 3. Barrios y sectores destacados (ej. Chicureo, La Dehesa, San Carlos de Apoquindo, Reñaca)
  for (const loc of CHILE_LOCATIONS) {
    if (loc.kind !== 'Barrio') continue;
    const key = normalizeSearchText(loc.name);
    if (!dict[key]) {
      dict[key] = { lat: loc.lat, lng: loc.lng, region: loc.region };
    }
  }

  // Alias frecuentes
  if (dict['santiago centro'] && !dict['santiago']) {
    dict['santiago'] = dict['santiago centro'];
  }

  return dict;
})();

/**
 * Resuelve `{ lat, lng, region }` para cualquier comuna, barrio o región (con fallback seguro por región).
 */
export function getCommuneCoord(
  locationName: string,
  fallbackRegion?: string
): CommuneCoordEntry | null {
  const norm = normalizeSearchText(locationName);
  if (norm && COMMUNE_COORDS[norm]) {
    return COMMUNE_COORDS[norm];
  }
  const byLoc = findChileLocationByName(locationName);
  if (byLoc) {
    return { lat: byLoc.lat, lng: byLoc.lng, region: byLoc.region };
  }
  if (fallbackRegion) {
    const normRegion = normalizeSearchText(fallbackRegion);
    if (COMMUNE_COORDS[normRegion]) {
      return COMMUNE_COORDS[normRegion];
    }
    const matchedRegion = REGIONS_AND_COMMUNES.find(
      (r) =>
        normalizeSearchText(r.region) === normRegion ||
        normalizeSearchText(r.shortRegion) === normRegion ||
        normalizeSearchText(r.region).includes(normRegion)
    );
    if (matchedRegion) {
      const c = REGION_COORDS[matchedRegion.region];
      if (c) {
        return { lat: c.lat, lng: c.lng, region: matchedRegion.region };
      }
    }
  }
  return null;
}

/**
 * Etiqueta breve del tipo de vivienda para mostrar junto al precio promedio del sector.
 */
export function getShortPropertyTypeLabel(
  propertyType?: PropertyType | null
): string {
  switch (propertyType) {
    case 'casa':
      return 'Casa';
    case 'parcela':
      return 'Parcela';
    case 'terreno':
      return 'Terreno';
    case 'departamento':
    default:
      return 'Depto';
  }
}

/**
 * Calcula el precio promedio referencial en UF para cualquier barrio, comuna o región de Chile,
 * adaptado al tipo de vivienda Ideal elegido en el Paso 1 (cruzando `MOCK_PROPERTIES` y `zoneProfiles.ts`).
 */
export function getLocationAveragePriceUF(
  locationOrName: string | ChileLocation,
  propertyType?: PropertyType | null
): number {
  const loc =
    typeof locationOrName === 'string'
      ? findChileLocationByName(locationOrName)
      : locationOrName;

  const effectiveType: PropertyType = propertyType ?? 'departamento';
  const multiplier = PROPERTY_TYPE_MULTIPLIER[effectiveType];

  if (!loc) {
    const norm =
      typeof locationOrName === 'string'
        ? normalizeSearchText(locationOrName)
        : '';
    const directCatalog = CATALOG_COMMUNE_TYPE_AVG.get(
      `${norm}::${effectiveType}`
    );
    if (directCatalog) return directCatalog;
    const base = COMMUNE_BASE_UF[norm] ?? 4000;
    return Math.round((base * multiplier) / 50) * 50;
  }

  // 1. Si es Barrio, usar promedio de su comuna padre en el catálogo para ese tipo + factor de barrio
  if (loc.kind === 'Barrio' && loc.parentComuna) {
    const parentKey = normalizeSearchText(loc.parentComuna);
    const factor = BARRIO_FACTOR_MAP.get(normalizeSearchText(loc.name)) ?? 1;
    const catalogAvg = CATALOG_COMMUNE_TYPE_AVG.get(
      `${parentKey}::${effectiveType}`
    );
    if (catalogAvg) {
      return Math.round((catalogAvg * factor) / 50) * 50;
    }
    return Math.round((loc.baseAvgPriceUF * multiplier) / 50) * 50;
  }

  // 2. Si es Comuna, consultar primero el promedio exacto en `MOCK_PROPERTIES` para (comuna, tipo)
  if (loc.kind === 'Comuna') {
    const norm = normalizeSearchText(loc.name);
    const catalogAvg = CATALOG_COMMUNE_TYPE_AVG.get(
      `${norm}::${effectiveType}`
    );
    if (catalogAvg) return catalogAvg;
    return Math.round((loc.baseAvgPriceUF * multiplier) / 50) * 50;
  }

  // 3. Si es Región, consultar promedio regional del catálogo para ese tipo
  const normRegion = normalizeSearchText(loc.region);
  const regionCatalogAvg = CATALOG_REGION_TYPE_AVG.get(
    `${normRegion}::${effectiveType}`
  );
  if (regionCatalogAvg) return regionCatalogAvg;

  return Math.round((loc.baseAvgPriceUF * multiplier) / 50) * 50;
}

/**
 * Busca ubicaciones de Chile (barrios, comunas y regiones) sin distinción de tildes ni mayúsculas.
 * Prioriza coincidencias que comienzan con el término buscado.
 */
export function searchChileLocations(
  query: string,
  limit = 16
): ChileLocation[] {
  const q = normalizeSearchText(query);
  if (!q) return [];

  const startsWith: ChileLocation[] = [];
  const contains: ChileLocation[] = [];

  for (const loc of CHILE_LOCATIONS) {
    const normName = normalizeSearchText(loc.name);
    const normParent = loc.parentComuna
      ? normalizeSearchText(loc.parentComuna)
      : '';
    const normRegion = normalizeSearchText(loc.region);

    if (normName.startsWith(q)) {
      startsWith.push(loc);
    } else if (
      normName.includes(q) ||
      normParent.includes(q) ||
      normRegion.includes(q)
    ) {
      contains.push(loc);
    }
  }

  return [...startsWith, ...contains].slice(0, limit);
}

/**
 * Ubicación GPS simulada del usuario para el prototipo:
 * UDD San Carlos de Apoquindo, Las Condes.
 */
export const SIMULATED_USER_GPS_LABEL = 'San Carlos de Apoquindo, Las Condes';

export const NEARBY_LOCATIONS_SIMULATED: readonly ChileLocation[] = [
  findChileLocationByName('San Carlos de Apoquindo')!,
  findChileLocationByName('Las Condes')!,
  findChileLocationByName('Los Dominicos')!,
  findChileLocationByName('Lo Barnechea')!,
  findChileLocationByName('Vitacura')!,
  findChileLocationByName('La Reina')!,
  findChileLocationByName('Providencia')!,
  findChileLocationByName('Ñuñoa')!,
];

/**
 * Comunas y sectores iniciales visibles en el mapa alrededor de UDD San Carlos de Apoquindo
 * (se complementan dinámicamente con cualquier comuna/región que el usuario busque o seleccione).
 */
export const MAP_EXPLORE_LOCATIONS: readonly ChileLocation[] = [
  ...NEARBY_LOCATIONS_SIMULATED,
  findChileLocationByName('La Dehesa')!,
  findChileLocationByName('Peñalolén')!,
  findChileLocationByName('Macul')!,
  findChileLocationByName('La Florida')!,
  findChileLocationByName('Santiago Centro')!,
];
