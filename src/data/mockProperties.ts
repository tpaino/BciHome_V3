import { PropertyListing, PropertyType } from '../types/app';
import { stockPropertyAssetUrl } from './catalog/catalogHelpers';
import { CURATED_VERTICAL_PROPERTIES } from './catalog/verticalCatalog';

/**
 * Devuelve una fotografía real de stock verificada (vertical, formato WebP)
 * coherente con el tipo de propiedad, para usar como respaldo seguro en `onError`.
 * Usa exclusivamente archivos fotográficos locales (sin gráficos vectoriales).
 */
export function getFallbackImage(
  property:
    | PropertyListing
    | {
        propertyType: PropertyType;
        title?: string;
        commune?: string;
        region?: string;
      }
): string {
  return getArchetypeHeroImage(property.propertyType);
}

/**
 * Fotografía real vertical de portada por tipo de propiedad desde `public/stock-properties/`.
 */
export function getArchetypeHeroImage(propertyType: PropertyType | null): string {
  switch (propertyType) {
    case 'casa':
      return stockPropertyAssetUrl('casa-lascondes-2-01.webp');
    case 'parcela':
      return stockPropertyAssetUrl('parcela-rm-1-01.webp');
    case 'terreno':
      return stockPropertyAssetUrl('terreno-rm-1-01.webp');
    case 'departamento':
    default:
      return stockPropertyAssetUrl('depto-nunoa-1-01.webp');
  }
}

export const MOCK_PROPERTIES: PropertyListing[] = CURATED_VERTICAL_PROPERTIES;
