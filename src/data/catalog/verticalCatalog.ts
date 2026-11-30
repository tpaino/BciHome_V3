import { PropertyImage, PropertyListing } from '../../types/app';
import { stockPropertyAssetUrl } from './catalogHelpers';
import { BIOBIO_PROPERTIES } from './biobio';
import { OTRAS_REGIONES_PROPERTIES } from './otrasRegiones';
import { RM_PROPERTIES } from './rm';
import { VALPARAISO_PROPERTIES } from './valparaiso';

/**
 * Mapa 1-a-1 de fotografías reales de stock verticales (portrait, height > width)
 * 100% únicas por propiedad almacenadas en `public/stock-properties/`.
 * - Cada propiedad tiene entre 3 y 4 imágenes reales (cero SVGs).
 * - Imagen 1 (portada): siempre exterior real coherente con el tipo de propiedad.
 * - Imágenes 2 a 4: interiores reales (living/comedor, cocina, dormitorio, baño),
 *   excepto en terrenos vacíos donde se muestran 3 vistas exteriores distintas.
 * - Ninguna fotografía se comparte entre dos propiedades distintas (162 archivos exclusivos).
 */
export const UNIQUE_VERTICAL_IMAGES_BY_PROPERTY: Record<
  string,
  PropertyImage[]
> = {
  // ==================== 21 DEPARTAMENTOS (3 a 4 fotos verticales únicas c/u) ====================
  'depto-nunoa-1': [
    { url: stockPropertyAssetUrl('depto-nunoa-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-nunoa-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-nunoa-1-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('depto-nunoa-1-04.webp'), label: 'Baño principal' },
  ],
  'depto-nunoa-2': [
    { url: stockPropertyAssetUrl('depto-nunoa-2-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-nunoa-2-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-nunoa-2-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('depto-nunoa-2-04.webp'), label: 'Dormitorio principal' },
  ],
  'depto-nunoa-3': [
    { url: stockPropertyAssetUrl('depto-nunoa-3-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-nunoa-3-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-nunoa-3-03.webp'), label: 'Dormitorio principal' },
    { url: stockPropertyAssetUrl('depto-nunoa-3-04.webp'), label: 'Baño moderno' },
  ],
  'depto-providencia-1': [
    { url: stockPropertyAssetUrl('depto-providencia-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-providencia-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-providencia-1-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('depto-providencia-1-04.webp'), label: 'Baño en suite' },
  ],
  'depto-lascondes-1': [
    { url: stockPropertyAssetUrl('depto-lascondes-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-lascondes-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-lascondes-1-03.webp'), label: 'Dormitorio principal' },
    { url: stockPropertyAssetUrl('depto-lascondes-1-04.webp'), label: 'Baño principal' },
  ],
  'depto-vitacura-1': [
    { url: stockPropertyAssetUrl('depto-vitacura-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-vitacura-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-vitacura-1-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('depto-vitacura-1-04.webp'), label: 'Dormitorio principal' },
  ],
  'depto-stgo-1': [
    { url: stockPropertyAssetUrl('depto-stgo-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-stgo-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-stgo-1-03.webp'), label: 'Dormitorio principal' },
    { url: stockPropertyAssetUrl('depto-stgo-1-04.webp'), label: 'Baño completo' },
  ],
  'depto-macul-1': [
    { url: stockPropertyAssetUrl('depto-macul-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-macul-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-macul-1-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('depto-macul-1-04.webp'), label: 'Baño moderno' },
  ],
  'depto-laflorida-3': [
    { url: stockPropertyAssetUrl('depto-laflorida-3-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-laflorida-3-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-laflorida-3-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('depto-laflorida-3-04.webp'), label: 'Baño en suite' },
  ],
  'depto-valpo-1': [
    { url: stockPropertyAssetUrl('depto-valpo-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-valpo-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-valpo-1-03.webp'), label: 'Dormitorio principal' },
  ],
  'depto-biobio-1': [
    { url: stockPropertyAssetUrl('depto-biobio-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-biobio-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-biobio-1-03.webp'), label: 'Dormitorio principal' },
    { url: stockPropertyAssetUrl('depto-biobio-1-04.webp'), label: 'Baño completo' },
  ],
  'depto-providencia-3': [
    { url: stockPropertyAssetUrl('depto-providencia-3-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-providencia-3-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-providencia-3-03.webp'), label: 'Cocina' },
  ],
  'depto-lascondes-3': [
    { url: stockPropertyAssetUrl('depto-lascondes-3-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-lascondes-3-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-lascondes-3-03.webp'), label: 'Baño principal' },
  ],
  'depto-vitacura-2': [
    { url: stockPropertyAssetUrl('depto-vitacura-2-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-vitacura-2-02.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('depto-vitacura-2-03.webp'), label: 'Dormitorio principal' },
  ],
  'depto-stgo-3': [
    { url: stockPropertyAssetUrl('depto-stgo-3-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-stgo-3-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-stgo-3-03.webp'), label: 'Cocina' },
  ],
  'depto-puentealto-2': [
    { url: stockPropertyAssetUrl('depto-puentealto-2-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-puentealto-2-02.webp'), label: 'Dormitorio principal' },
    { url: stockPropertyAssetUrl('depto-puentealto-2-03.webp'), label: 'Baño completo' },
  ],
  'depto-vina-2': [
    { url: stockPropertyAssetUrl('depto-vina-2-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-vina-2-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-vina-2-03.webp'), label: 'Baño en suite' },
  ],
  'depto-concon-1': [
    { url: stockPropertyAssetUrl('depto-concon-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-concon-1-02.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('depto-concon-1-03.webp'), label: 'Baño moderno' },
  ],
  'depto-biobio-3': [
    { url: stockPropertyAssetUrl('depto-biobio-3-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-biobio-3-02.webp'), label: 'Dormitorio principal' },
    { url: stockPropertyAssetUrl('depto-biobio-3-03.webp'), label: 'Cocina' },
  ],
  'depto-laserena-1': [
    { url: stockPropertyAssetUrl('depto-laserena-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-laserena-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('depto-laserena-1-03.webp'), label: 'Baño principal' },
  ],
  'depto-puertomontt-1': [
    { url: stockPropertyAssetUrl('depto-puertomontt-1-01.webp'), label: 'Exterior · Fachada del edificio' },
    { url: stockPropertyAssetUrl('depto-puertomontt-1-02.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('depto-puertomontt-1-03.webp'), label: 'Baño completo' },
  ],

  // ==================== 14 CASAS (3 a 4 fotos verticales únicas c/u) ====================
  'casa-lascondes-2': [
    { url: stockPropertyAssetUrl('casa-lascondes-2-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-lascondes-2-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-lascondes-2-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('casa-lascondes-2-04.webp'), label: 'Dormitorio principal' },
  ],
  'casa-nunoa-1': [
    { url: stockPropertyAssetUrl('casa-nunoa-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-nunoa-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-nunoa-1-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('casa-nunoa-1-04.webp'), label: 'Dormitorio principal' },
  ],
  'casa-laflorida-1': [
    { url: stockPropertyAssetUrl('casa-laflorida-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-laflorida-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-laflorida-1-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('casa-laflorida-1-04.webp'), label: 'Dormitorio principal' },
  ],
  'casa-laflorida-2': [
    { url: stockPropertyAssetUrl('casa-laflorida-2-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-laflorida-2-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-laflorida-2-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('casa-laflorida-2-04.webp'), label: 'Dormitorio principal' },
  ],
  'casa-puentealto-1': [
    { url: stockPropertyAssetUrl('casa-puentealto-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-puentealto-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-puentealto-1-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('casa-puentealto-1-04.webp'), label: 'Dormitorio principal' },
  ],
  'casa-vina-1': [
    { url: stockPropertyAssetUrl('casa-vina-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-vina-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-vina-1-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('casa-vina-1-04.webp'), label: 'Dormitorio principal' },
  ],
  'casa-biobio-1': [
    { url: stockPropertyAssetUrl('casa-biobio-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-biobio-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-biobio-1-03.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('casa-biobio-1-04.webp'), label: 'Dormitorio principal' },
  ],
  'casa-nunoa-2': [
    { url: stockPropertyAssetUrl('casa-nunoa-2-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-nunoa-2-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-nunoa-2-03.webp'), label: 'Dormitorio principal' },
  ],
  'casa-providencia-1': [
    { url: stockPropertyAssetUrl('casa-providencia-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-providencia-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-providencia-1-03.webp'), label: 'Baño principal' },
  ],
  'casa-vitacura-1': [
    { url: stockPropertyAssetUrl('casa-vitacura-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-vitacura-1-02.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('casa-vitacura-1-03.webp'), label: 'Dormitorio principal' },
  ],
  'casa-concon-1': [
    { url: stockPropertyAssetUrl('casa-concon-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-concon-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-concon-1-03.webp'), label: 'Baño en suite' },
  ],
  'casa-biobio-2': [
    { url: stockPropertyAssetUrl('casa-biobio-2-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-biobio-2-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-biobio-2-03.webp'), label: 'Dormitorio principal' },
  ],
  'casa-laserena-1': [
    { url: stockPropertyAssetUrl('casa-laserena-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-laserena-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('casa-laserena-1-03.webp'), label: 'Dormitorio' },
  ],
  'casa-temuco-1': [
    { url: stockPropertyAssetUrl('casa-temuco-1-01.webp'), label: 'Exterior · Fachada de la casa' },
    { url: stockPropertyAssetUrl('casa-temuco-1-02.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('casa-temuco-1-03.webp'), label: 'Dormitorio principal' },
  ],

  // ==================== 7 PARCELAS (3 a 4 fotos verticales únicas c/u) ====================
  'parcela-rm-1': [
    { url: stockPropertyAssetUrl('parcela-rm-1-01.webp'), label: 'Exterior · Vista de la parcela' },
    { url: stockPropertyAssetUrl('parcela-rm-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('parcela-rm-1-03.webp'), label: 'Dormitorio principal' },
    { url: stockPropertyAssetUrl('parcela-rm-1-04.webp'), label: 'Baño principal' },
  ],
  'parcela-valpo-1': [
    { url: stockPropertyAssetUrl('parcela-valpo-1-01.webp'), label: 'Exterior · Casa en parcela' },
    { url: stockPropertyAssetUrl('parcela-valpo-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('parcela-valpo-1-03.webp'), label: 'Baño completo' },
  ],
  'parcela-temuco-1': [
    { url: stockPropertyAssetUrl('parcela-temuco-1-01.webp'), label: 'Exterior · Entorno de la parcela' },
    { url: stockPropertyAssetUrl('parcela-temuco-1-02.webp'), label: 'Comedor interior' },
    { url: stockPropertyAssetUrl('parcela-temuco-1-03.webp'), label: 'Baño en suite' },
  ],
  'parcela-colina-1': [
    { url: stockPropertyAssetUrl('parcela-colina-1-01.webp'), label: 'Exterior · Vista de la parcela' },
    { url: stockPropertyAssetUrl('parcela-colina-1-02.webp'), label: 'Living y comedor' },
    { url: stockPropertyAssetUrl('parcela-colina-1-03.webp'), label: 'Baño principal' },
  ],
  'parcela-olmue-1': [
    { url: stockPropertyAssetUrl('parcela-olmue-1-01.webp'), label: 'Exterior · Entorno de la parcela' },
    { url: stockPropertyAssetUrl('parcela-olmue-1-02.webp'), label: 'Comedor interior' },
    { url: stockPropertyAssetUrl('parcela-olmue-1-03.webp'), label: 'Baño completo' },
  ],
  'parcela-biobio-1': [
    { url: stockPropertyAssetUrl('parcela-biobio-1-01.webp'), label: 'Exterior · Casa en parcela' },
    { url: stockPropertyAssetUrl('parcela-biobio-1-02.webp'), label: 'Dormitorio principal' },
    { url: stockPropertyAssetUrl('parcela-biobio-1-03.webp'), label: 'Cocina' },
  ],
  'parcela-puertovaras-1': [
    { url: stockPropertyAssetUrl('parcela-puertovaras-1-01.webp'), label: 'Exterior · Cabaña en parcela' },
    { url: stockPropertyAssetUrl('parcela-puertovaras-1-02.webp'), label: 'Cocina' },
    { url: stockPropertyAssetUrl('parcela-puertovaras-1-03.webp'), label: 'Baño completo' },
  ],

  // ==================== 6 TERRENOS (3 vistas exteriores verticales únicas c/u) ====================
  'terreno-rm-1': [
    { url: stockPropertyAssetUrl('terreno-rm-1-01.webp'), label: 'Exterior · Vista del terreno' },
    { url: stockPropertyAssetUrl('terreno-rm-1-02.webp'), label: 'Exterior · Terreno despejado' },
    { url: stockPropertyAssetUrl('terreno-rm-1-03.webp'), label: 'Exterior · Vista panorámica' },
  ],
  'terreno-valpo-1': [
    { url: stockPropertyAssetUrl('terreno-valpo-1-01.webp'), label: 'Exterior · Vista del terreno' },
    { url: stockPropertyAssetUrl('terreno-valpo-1-02.webp'), label: 'Exterior · Entorno de valle' },
    { url: stockPropertyAssetUrl('terreno-valpo-1-03.webp'), label: 'Exterior · Pradera abierta' },
  ],
  'terreno-biobio-1': [
    { url: stockPropertyAssetUrl('terreno-biobio-1-01.webp'), label: 'Exterior · Vista del terreno' },
    { url: stockPropertyAssetUrl('terreno-biobio-1-02.webp'), label: 'Exterior · Entorno natural' },
    { url: stockPropertyAssetUrl('terreno-biobio-1-03.webp'), label: 'Exterior · Vista panorámica' },
  ],
  'terreno-puentealto-1': [
    { url: stockPropertyAssetUrl('terreno-puentealto-1-01.webp'), label: 'Exterior · Vista del terreno' },
    { url: stockPropertyAssetUrl('terreno-puentealto-1-02.webp'), label: 'Exterior · Acceso al sitio' },
    { url: stockPropertyAssetUrl('terreno-puentealto-1-03.webp'), label: 'Exterior · Entorno precordillerano' },
  ],
  'terreno-vina-1': [
    { url: stockPropertyAssetUrl('terreno-vina-1-01.webp'), label: 'Exterior · Vista del terreno' },
    { url: stockPropertyAssetUrl('terreno-vina-1-02.webp'), label: 'Exterior · Entorno verde' },
    { url: stockPropertyAssetUrl('terreno-vina-1-03.webp'), label: 'Exterior · Vista panorámica' },
  ],
  'terreno-laserena-1': [
    { url: stockPropertyAssetUrl('terreno-laserena-1-01.webp'), label: 'Exterior · Vista del terreno' },
    { url: stockPropertyAssetUrl('terreno-laserena-1-02.webp'), label: 'Exterior · Pradera abierta' },
    { url: stockPropertyAssetUrl('terreno-laserena-1-03.webp'), label: 'Exterior · Atardecer en el terreno' },
  ],
};

const ALL_SOURCE_PROPERTIES: PropertyListing[] = [
  ...RM_PROPERTIES,
  ...VALPARAISO_PROPERTIES,
  ...BIOBIO_PROPERTIES,
  ...OTRAS_REGIONES_PROPERTIES,
];

const PROPERTY_BY_ID = new Map<string, PropertyListing>(
  ALL_SOURCE_PROPERTIES.map((p) => [p.id, p])
);

/**
 * Catálogo curado de 48 propiedades diversas en Chile con 162 fotografías reales
 * de stock verticales (3 a 4 por propiedad, 100% únicas y sin SVGs).
 */
export const CURATED_VERTICAL_PROPERTIES: PropertyListing[] = Object.entries(
  UNIQUE_VERTICAL_IMAGES_BY_PROPERTY
).map(([id, images]) => {
  const base = PROPERTY_BY_ID.get(id);
  if (!base) {
    throw new Error(`Curated vertical catalog missing property id: ${id}`);
  }
  const coverUrl = images[0].url;
  return {
    ...base,
    image: coverUrl,
    imageUrl: coverUrl,
    images,
    gallery: images.map((img) => img.url),
  };
});
