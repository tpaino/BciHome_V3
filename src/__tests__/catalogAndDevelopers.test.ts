import { describe, expect, it } from 'vitest';
import { getDeveloper } from '../data/developers';
import { MOCK_PROPERTIES, getFallbackImage } from '../data/mockProperties';
import {
  ALL_ALLOWED_CONNECTIVITY,
  ALL_ALLOWED_FEATURES,
  COMMUNES_RM,
} from '../data/preferenceVocabulary';
import { INITIAL_ARCHETYPE } from '../context/AppContext';
import { PropertyType } from '../types/app';
import {
  filterAndScoreProperties,
  findSmartRelaxationSuggestions,
  findAlmostMatchingProperties,
  syncArchetypeFromTags,
} from '../utils/financialEngine';

describe('HomeMarket — Validación de Catálogo Curado, Unicidad Absoluta de Fotos Verticales y Cobertura', () => {
  // ===========================================================================
  // PARTE 1: CATÁLOGO CURADO, IDS ÚNICOS Y PRESERVACIÓN DE LOS 17 IDS BASE
  // ===========================================================================
  it('Verifica catálogo curado de 48 propiedades diversas con IDs únicos y conservación de los 17 IDs originales', () => {
    expect(MOCK_PROPERTIES.length).toBeGreaterThanOrEqual(48);
    expect(MOCK_PROPERTIES.length).toBeLessThanOrEqual(60);
    expect(MOCK_PROPERTIES.length).toBe(48);

    const ids = MOCK_PROPERTIES.map((p) => p.id);
    expect(new Set(ids).size).toBe(MOCK_PROPERTIES.length);

    const existing17Ids = [
      'depto-nunoa-1',
      'depto-nunoa-2',
      'depto-nunoa-3',
      'depto-providencia-1',
      'depto-stgo-1',
      'depto-macul-1',
      'depto-lascondes-1',
      'depto-valpo-1',
      'casa-laflorida-1',
      'casa-laflorida-2',
      'casa-puentealto-1',
      'casa-nunoa-1',
      'casa-biobio-1',
      'parcela-rm-1',
      'parcela-valpo-1',
      'terreno-rm-1',
      'terreno-valpo-1',
    ];

    for (const expectedId of existing17Ids) {
      const found = MOCK_PROPERTIES.find((p) => p.id === expectedId);
      expect(found, `ID existente ${expectedId} debe estar presente`).toBeDefined();
    }

    for (const prop of MOCK_PROPERTIES) {
      expect(prop.developerId).toBeDefined();
      expect(getDeveloper(prop.developerId).id).toBe(prop.developerId);
    }
  });

  // ===========================================================================
  // PARTE 2: FOTOGRAFÍAS REALES VERTICALES, 3–4 POR PROPIEDAD, 0 SVGS, 100% ÚNICAS
  // ===========================================================================
  it('Garantiza que el 100% de las imágenes son fotografías reales únicas (3 a 4 por propiedad, portada exterior, cero SVG)', () => {
    const globalImageUrls = new Set<string>();
    let totalImageCount = 0;

    for (const prop of MOCK_PROPERTIES) {
      expect(Array.isArray(prop.images)).toBe(true);
      expect(
        prop.images.length,
        `${prop.id} (${prop.propertyType}) debe tener entre 3 y 4 imágenes`
      ).toBeGreaterThanOrEqual(3);
      expect(
        prop.images.length,
        `${prop.id} (${prop.propertyType}) debe tener entre 3 y 4 imágenes`
      ).toBeLessThanOrEqual(4);

      // Portadas sincronizadas con images[0].url y etiquetada como exterior
      expect(prop.image).toBe(prop.images[0].url);
      expect(prop.imageUrl).toBe(prop.images[0].url);
      expect(prop.gallery).toEqual(prop.images.map((img) => img.url));
      expect(
        /exterior|fachada/i.test(prop.images[0].label),
        `${prop.id} debe tener portada etiquetada como exterior (actual: "${prop.images[0].label}")`
      ).toBe(true);

      for (const [idx, img] of prop.images.entries()) {
        totalImageCount += 1;
        expect(img.url).toContain('/stock-properties/');
        expect(/\.(webp|jpe?g)$/i.test(img.url)).toBe(true);
        expect(img.url.toLowerCase().includes('.svg')).toBe(false);
        expect(img.url.toLowerCase().includes('data:image/svg+xml')).toBe(false);
        expect(img.label.trim().length).toBeGreaterThan(2);

        // Unicidad absoluta en todo el catálogo: ninguna URL puede repetirse entre propiedades
        expect(
          globalImageUrls.has(img.url),
          `Imagen duplicada detectada en el catálogo: ${img.url} (propiedad ${prop.id})`
        ).toBe(false);
        globalImageUrls.add(img.url);

        const lower = img.label.toLowerCase();
        if (prop.propertyType === 'terreno') {
          // Terrenos vacíos solo muestran vistas exteriores (nunca interiores)
          expect(lower.includes('living')).toBe(false);
          expect(lower.includes('cocina')).toBe(false);
          expect(lower.includes('dormitorio')).toBe(false);
          expect(lower.includes('baño')).toBe(false);
        } else if (idx > 0) {
          // Propiedades construidas muestran interiores reales en fotos 2..4
          expect(
            /living|comedor|cocina|dormitorio|baño/i.test(img.label),
            `${prop.id} foto ${idx + 1} debe ser un interior real (actual: "${img.label}")`
          ).toBe(true);
        }
      }

      // El respaldo en onError debe devolver una fotografía real (NUNCA SVG)
      const fallback = getFallbackImage(prop);
      expect(fallback).toContain('/stock-properties/');
      expect(/\.(webp|jpe?g)$/i.test(fallback)).toBe(true);
      expect(fallback.toLowerCase().includes('.svg')).toBe(false);
      expect(fallback.toLowerCase().includes('data:image/svg+xml')).toBe(false);
    }

    // 100% de las imágenes del catálogo son globalmente únicas (162 / 162)
    expect(totalImageCount).toBe(162);
    expect(globalImageUrls.size).toBe(totalImageCount);
  });

  // ===========================================================================
  // PARTE 3: PRECIOS Y COHERENCIA FINANCIERA
  // ===========================================================================
  it('Verifica coherencia financiera: downPaymentPercent = 20, pie redondeado, dividendo dentro de ±5% y rangos realistas', () => {
    for (const prop of MOCK_PROPERTIES) {
      expect(prop.downPaymentPercent).toBe(20);
      expect(prop.downPaymentUF).toBe(Math.round((prop.priceUF * 20) / 100));

      const theoreticalDividend = prop.priceUF * 0.8 * 0.005067;
      const diffRatio =
        Math.abs(prop.estimatedDividendUF - theoreticalDividend) /
        theoreticalDividend;
      expect(diffRatio).toBeLessThanOrEqual(0.05);

      expect(prop.surface).toBeGreaterThan(0);
      expect(prop.priceUF).toBeGreaterThan(1000);
      expect(prop.priceUF).toBeLessThanOrEqual(13000);
    }
  });

  it('Verifica que todos los títulos, barrios y descripciones sean únicos', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const prop of MOCK_PROPERTIES) {
      expect(titles.has(prop.title), `Título duplicado: ${prop.title}`).toBe(false);
      titles.add(prop.title);

      expect(
        descriptions.has(prop.description),
        `Descripción duplicada en ${prop.id}`
      ).toBe(false);
      descriptions.add(prop.description);

      expect(prop.neighborhood.length).toBeGreaterThan(2);
      expect(prop.description.length).toBeGreaterThan(30);
    }
  });

  // ===========================================================================
  // PARTE 4: VOCABULARIO CONTROLADO Y CONECTIVIDAD REALISTA
  // ===========================================================================
  it('Verifica vocabulario controlado y que "Cerca del metro" solo se use en Región Metropolitana', () => {
    for (const prop of MOCK_PROPERTIES) {
      for (const feat of prop.features) {
        expect(
          ALL_ALLOWED_FEATURES.includes(feat),
          `Característica '${feat}' no permitida en ${prop.id}`
        ).toBe(true);
      }

      for (const conn of prop.connectivity) {
        expect(
          ALL_ALLOWED_CONNECTIVITY.includes(conn),
          `Conectividad '${conn}' no permitida en ${prop.id}`
        ).toBe(true);

        if (conn.toLowerCase().includes('metro')) {
          expect(
            prop.region,
            `Propiedad ${prop.id} (${prop.commune}, ${prop.region}) no debe tener 'Cerca del metro' fuera de RM`
          ).toBe('Región Metropolitana');
        }
      }
    }
  });

  // ===========================================================================
  // PARTE 5: COBERTURA DIVERSA DE TIPOS, COMUNAS Y REGIONES
  // ===========================================================================
  it('Valida cobertura diversa en los 4 tipos de vivienda, comunas clave de RM y regiones', () => {
    const byType: Record<PropertyType, number> = {
      departamento: 0,
      casa: 0,
      parcela: 0,
      terreno: 0,
    };
    const communes = new Set<string>();
    const regions = new Set<string>();

    for (const prop of MOCK_PROPERTIES) {
      byType[prop.propertyType] += 1;
      communes.add(prop.commune);
      regions.add(prop.region);
    }

    expect(byType.departamento).toBeGreaterThanOrEqual(20);
    expect(byType.casa).toBeGreaterThanOrEqual(14);
    expect(byType.parcela).toBeGreaterThanOrEqual(7);
    expect(byType.terreno).toBeGreaterThanOrEqual(6);

    for (const c of COMMUNES_RM) {
      expect(communes.has(c), `Debe existir al menos una propiedad en ${c}`).toBe(true);
    }
    for (const r of [
      'Región Metropolitana',
      'Valparaíso',
      'Biobío',
      'Coquimbo',
      'Araucanía',
      'Los Lagos',
    ]) {
      expect(regions.has(r), `Debe existir al menos una propiedad en ${r}`).toBe(true);
    }
  });

  // ===========================================================================
  // PARTE 6: COMPATIBILIDAD, COMODINES Y RELAJACIÓN INTELIGENTE
  // ===========================================================================
  it('Verifica ranking de compatibilidad, comodines y sugerencias de flexibilización', () => {
    const baseNunoa = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
      { id: 't1', label: 'Departamento', category: 'tipo', priority: 'ideal' },
      { id: 't2', label: 'Ñuñoa', category: 'ubicacion', priority: 'ideal' },
      { id: 't3', label: '2 dormitorios', category: 'interior', priority: 'ideal' },
      { id: 't4', label: '2 baños', category: 'interior', priority: 'ideal' },
    ]);
    const resDefault = filterAndScoreProperties(baseNunoa, 18000000);
    expect(resDefault.length).toBe(MOCK_PROPERTIES.length);
    expect(resDefault[0].property.commune).toBe('Ñuñoa');

    const archOtrasComunas = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
      { id: 't1', label: 'Parcela', category: 'tipo', priority: 'ideal' },
      { id: 't2', label: 'Otras comunas', category: 'ubicacion', priority: 'ideal' },
    ]);
    const resOtrasComunas = filterAndScoreProperties(archOtrasComunas, 20000000);
    const highOtras = resOtrasComunas.filter((p) => p.matchScore >= 90);
    expect(highOtras.length).toBeGreaterThanOrEqual(3);
    expect(
      highOtras.every((p) => !COMMUNES_RM.includes(p.property.commune as any))
    ).toBe(true);

    const strictArchetype = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
      { id: 't1', label: 'Departamento', category: 'tipo', priority: 'ideal' },
      { id: 't2', label: 'Vitacura', category: 'ubicacion', priority: 'ideal' },
      { id: 't3', label: '2 dormitorios', category: 'interior', priority: 'ideal' },
      { id: 't4', label: 'Cerca del metro', category: 'conectividad', priority: 'ideal' },
    ]);
    const initialResults = filterAndScoreProperties(strictArchetype, 30000000);
    expect(initialResults.length).toBe(MOCK_PROPERTIES.length);
    expect(initialResults[0].matchScore).toBeLessThan(100);
    expect(initialResults[0].matchScore).toBeGreaterThanOrEqual(75);

    const suggestions = findSmartRelaxationSuggestions(strictArchetype, 30000000);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(3);

    const almost = findAlmostMatchingProperties(strictArchetype, 30000000);
    expect(Array.isArray(almost)).toBe(true);
  });
});
