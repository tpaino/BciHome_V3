import React, { useMemo } from 'react';
import { HousingArchetype, PreferenceImportance, PropertyType } from '../../types/app';
import {
  getPropertyTypeImportances,
  normalizePreferenceImportance,
} from '../../utils/financialEngine';

export interface IdealHomeSceneProps {
  archetype: HousingArchetype;
  className?: string;
  compact?: boolean;
}

/**
 * Lienzo panorámico amplio para ocupar 100% del ancho disponible tanto en iPhone (393px)
 * como en la columna sticky de Web Desktop, sin recortar ni apiñar elementos laterales.
 */
export const SCENE_VIEWBOX = {
  width: 460,
  height: 186,
  groundY: 160,
  dwellingCenterX: 230,
  leftZone: { xMin: 8, xMax: 168 },
  rightZoneDefault: { xMin: 292, xMax: 452 },
  rightZoneWithTerraza: { xMin: 304, xMax: 452 },
} as const;

/**
 * Los 22 extras graficables en el SVG minimalista de Hogar Ideal.
 * Los extras internos (Cocina integrada, Home office / escritorio, Bodega,
 * Logia independiente, Walk-in closet, Calefacción / aire acondicionado)
 * NO alteran el dibujo exterior y se listan solo en "Seleccionadas:" y "Ver más".
 */
export type GraphableExtraKey =
  // Zona 1: Cielo y horizonte trasero (fondo lejano)
  | 'sol'
  | 'cordillera'
  // Zona 2: Adosados directamente a la vivienda central
  | 'paneles'
  | 'terraza'
  // Zona 3: Franja izquierda (transporte + entorno izquierdo)
  | 'parques'
  | 'universidad'
  | 'colegio'
  | 'salud'
  | 'transporte'
  | 'ciclovia'
  | 'metro'
  | 'estacionamiento'
  // Zona 4: Franja derecha (comercio + recreación + exterior + seguridad)
  | 'seguridad'
  | 'jardin'
  | 'piscina'
  | 'quincho'
  | 'juegos'
  | 'gimnasio'
  | 'cafe'
  | 'comercio'
  // Zona 5: Primer plano bajo (vereda despejada delante de la línea de suelo)
  | 'tranquilo'
  | 'mascotas';

const EXTRA_LABEL_TO_KEY: Record<string, GraphableExtraKey> = {
  // 1. Conectividad y Transporte
  'cerca del metro': 'metro',
  'locomoción / micro cerca': 'transporte',
  'locomocion / micro cerca': 'transporte',
  'cerca de transporte público': 'transporte',
  'cerca de transporte publico': 'transporte',
  'ciclovía cercana': 'ciclovia',
  'ciclovia cercana': 'ciclovia',
  'estacionamiento propio': 'estacionamiento',
  estacionamiento: 'estacionamiento',

  // 2. Entorno y Servicios
  'parques y áreas verdes': 'parques',
  'parques y areas verdes': 'parques',
  'cerca de parques': 'parques',
  'áreas verdes': 'parques',
  'areas verdes': 'parques',
  'cerca de colegios': 'colegio',
  'cerca de universidades': 'universidad',
  'supermercados y comercio': 'comercio',
  'cerca de áreas comerciales': 'comercio',
  'cerca de areas comerciales': 'comercio',
  'cerca de supermercados': 'comercio',
  'cafés y vida de barrio': 'cafe',
  'cafes y vida de barrio': 'cafe',
  'clínica o centro de salud cerca': 'salud',
  'clinica o centro de salud cerca': 'salud',
  'cerca de centros de salud': 'salud',
  'gimnasio / deporte cerca': 'gimnasio',

  // 3. Exterior y Espacios Comunes
  'jardín o patio propio': 'jardin',
  'jardin o patio propio': 'jardin',
  jardín: 'jardin',
  jardin: 'jardin',
  patio: 'jardin',
  'terraza o balcón': 'terraza',
  'terraza o balcon': 'terraza',
  terraza: 'terraza',
  'quincho / zona de asados': 'quincho',
  quincho: 'quincho',
  piscina: 'piscina',
  'juegos infantiles': 'juegos',
  'vista a la cordillera': 'cordillera',
  'buena luz natural / orientación norte': 'sol',
  'buena luz natural / orientacion norte': 'sol',

  // 4. Estilo de vida y Seguridad
  'pet-friendly / mascotas': 'mascotas',
  'pet-friendly': 'mascotas',
  'seguridad / conserjería 24/7': 'seguridad',
  'seguridad / conserjeria 24/7': 'seguridad',
  'seguridad 24/7': 'seguridad',
  'eficiencia energética / paneles solares': 'paneles',
  'eficiencia energetica / paneles solares': 'paneles',
  'barrio tranquilo y silencioso': 'tranquilo',
  'barrio tranquilo': 'tranquilo',
};

export function isGraphablePreference(label: string): boolean {
  return Boolean(EXTRA_LABEL_TO_KEY[label.trim().toLowerCase()]);
}

export type SceneZone = 'far-bg' | 'attached' | 'left' | 'right' | 'foreground';

interface ExtraSlotMeta {
  zone: SceneZone;
  /** Ancho intrínseco en unidades SVG a escala 1.0 (para cálculo anti-colisión exacto) */
  baseWidth: number;
  /** Orden determinista de izquierda a derecha dentro de su franja */
  order: number;
}

const EXTRA_SLOT_META: Record<GraphableExtraKey, ExtraSlotMeta> = {
  // Zona 1: Cielo y horizonte trasero
  cordillera: { zone: 'far-bg', baseWidth: 460, order: 1 },
  sol: { zone: 'far-bg', baseWidth: 34, order: 2 },

  // Zona 2: Adosados a la vivienda
  paneles: { zone: 'attached', baseWidth: 40, order: 1 },
  terraza: { zone: 'attached', baseWidth: 26, order: 2 },

  // Zona 3: Franja izquierda (orden equilibrado de borde exterior hacia la vivienda)
  parques: { zone: 'left', baseWidth: 34, order: 1 },
  universidad: { zone: 'left', baseWidth: 38, order: 2 },
  transporte: { zone: 'left', baseWidth: 24, order: 3 },
  ciclovia: { zone: 'left', baseWidth: 24, order: 4 },
  colegio: { zone: 'left', baseWidth: 24, order: 5 },
  salud: { zone: 'left', baseWidth: 24, order: 6 },
  metro: { zone: 'left', baseWidth: 28, order: 7 },
  estacionamiento: { zone: 'left', baseWidth: 42, order: 8 },

  // Zona 4: Franja derecha (orden equilibrado desde la vivienda hacia el borde derecho)
  seguridad: { zone: 'right', baseWidth: 26, order: 1 },
  jardin: { zone: 'right', baseWidth: 40, order: 2 },
  piscina: { zone: 'right', baseWidth: 44, order: 3 },
  quincho: { zone: 'right', baseWidth: 38, order: 4 },
  juegos: { zone: 'right', baseWidth: 32, order: 5 },
  gimnasio: { zone: 'right', baseWidth: 32, order: 6 },
  cafe: { zone: 'right', baseWidth: 28, order: 7 },
  comercio: { zone: 'right', baseWidth: 40, order: 8 },

  // Zona 5: Primer plano bajo (vereda inferior despejada)
  tranquilo: { zone: 'foreground', baseWidth: 30, order: 1 },
  mascotas: { zone: 'foreground', baseWidth: 24, order: 2 },
};

export interface ActiveExtra {
  key: GraphableExtraKey;
  importance: 'ideal' | 'opcional';
}

export interface PlacedSlotItem extends ActiveExtra {
  zone: SceneZone;
  cx: number;
  y: number;
  scale: number;
  halfWidth: number;
  xLeft: number;
  xRight: number;
}

/**
 * Distribuye uniformemente todos los elementos activos de una franja horizontal `[xMin, xMax]`
 * garantizando separación mínima entre bordes y escalando sutilmente si hay muchos activos simultáneos.
 * Matemáticamente libre de colisiones incluso con los 8 elementos de una franja activos a la vez.
 */
export function computeWingSlotPlacements(
  items: ActiveExtra[],
  zone: 'left' | 'right',
  xMin: number,
  xMax: number
): PlacedSlotItem[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort(
    (a, b) => EXTRA_SLOT_META[a.key].order - EXTRA_SLOT_META[b.key].order
  );

  const availWidth = xMax - xMin;
  const totalBaseWidth = sorted.reduce(
    (sum, item) => sum + EXTRA_SLOT_META[item.key].baseWidth,
    0
  );

  const preferredGap = 6;
  const minSafeGap = 3;
  const gapCount = Math.max(0, sorted.length - 1);

  let scale = 1;
  if (totalBaseWidth + preferredGap * gapCount > availWidth) {
    const targetForWidths = Math.max(20, availWidth - minSafeGap * gapCount);
    scale = Math.min(1, Math.max(0.42, targetForWidths / totalBaseWidth));
  }

  const scaledWidths = sorted.map(
    (item) => EXTRA_SLOT_META[item.key].baseWidth * scale
  );
  const usedWidth = scaledWidths.reduce((sum, w) => sum + w, 0);
  const remaining = Math.max(0, availWidth - usedWidth);

  if (sorted.length === 1) {
    const item = sorted[0];
    const halfW = scaledWidths[0] / 2;
    const cx = xMin + availWidth / 2;
    return [
      {
        ...item,
        zone,
        cx,
        y:
          item.importance === 'opcional'
            ? SCENE_VIEWBOX.groundY - 2
            : SCENE_VIEWBOX.groundY,
        scale,
        halfWidth: halfW,
        xLeft: cx - halfW,
        xRight: cx + halfW,
      },
    ];
  }

  // Margen lateral equilibrado para aprovechar todo el ancho sin pegar 2 íconos a los extremos
  const outerPad =
    sorted.length === 2
      ? Math.min(16, remaining * 0.22)
      : Math.min(6, remaining * 0.08);
  const innerSpace = Math.max(0, remaining - outerPad * 2);
  const gap = innerSpace / gapCount;

  let cursor = xMin + outerPad;
  return sorted.map((item, idx) => {
    const w = scaledWidths[idx];
    const halfW = w / 2;
    const cx = cursor + halfW;
    cursor += w + gap;
    return {
      ...item,
      zone,
      cx: Number(cx.toFixed(2)),
      y:
        item.importance === 'opcional'
          ? SCENE_VIEWBOX.groundY - 2
          : SCENE_VIEWBOX.groundY,
      scale: Number(scale.toFixed(3)),
      halfWidth: Number(halfW.toFixed(2)),
      xLeft: Number((cx - halfW).toFixed(2)),
      xRight: Number((cx + halfW).toFixed(2)),
    };
  });
}

/**
 * Calcula las ranuras y coordenadas sin colisiones para todas las zonas activas del arquetipo.
 * Exportado para pruebas automatizadas de no-solapamiento.
 */
export function computeSceneSlotPlacements(archetype: HousingArchetype) {
  const bestByKey = new Map<GraphableExtraKey, 'ideal' | 'opcional'>();

  for (const tag of archetype.tags) {
    if (tag.category === 'tipo' || tag.category === 'ubicacion') continue;
    const imp: PreferenceImportance = normalizePreferenceImportance(tag.priority);
    if (imp !== 'ideal' && imp !== 'opcional') continue;

    const key = EXTRA_LABEL_TO_KEY[tag.label.trim().toLowerCase()];
    if (!key) continue;

    const prev = bestByKey.get(key);
    if (!prev || imp === 'ideal') {
      bestByKey.set(key, imp);
    }
  }

  const farBg: ActiveExtra[] = [];
  const attached: ActiveExtra[] = [];
  const leftRaw: ActiveExtra[] = [];
  const rightRaw: ActiveExtra[] = [];
  const foregroundRaw: ActiveExtra[] = [];

  for (const [key, importance] of bestByKey.entries()) {
    const zone = EXTRA_SLOT_META[key].zone;
    const item: ActiveExtra = { key, importance };
    if (zone === 'far-bg') farBg.push(item);
    else if (zone === 'attached') attached.push(item);
    else if (zone === 'left') leftRaw.push(item);
    else if (zone === 'right') rightRaw.push(item);
    else foregroundRaw.push(item);
  }

  farBg.sort((a, b) => EXTRA_SLOT_META[a.key].order - EXTRA_SLOT_META[b.key].order);
  attached.sort(
    (a, b) => EXTRA_SLOT_META[a.key].order - EXTRA_SLOT_META[b.key].order
  );

  const hasTerraza = attached.some((a) => a.key === 'terraza');
  const rightBounds = hasTerraza
    ? SCENE_VIEWBOX.rightZoneWithTerraza
    : SCENE_VIEWBOX.rightZoneDefault;

  const leftSlots = computeWingSlotPlacements(
    leftRaw,
    'left',
    SCENE_VIEWBOX.leftZone.xMin,
    SCENE_VIEWBOX.leftZone.xMax
  );
  const rightSlots = computeWingSlotPlacements(
    rightRaw,
    'right',
    rightBounds.xMin,
    rightBounds.xMax
  );

  // Zona 5 (primer plano en vereda, despejada de la puerta central x:217..243)
  const foregroundSlots: PlacedSlotItem[] = foregroundRaw
    .sort((a, b) => EXTRA_SLOT_META[a.key].order - EXTRA_SLOT_META[b.key].order)
    .map((item) => {
      const halfW = EXTRA_SLOT_META[item.key].baseWidth / 2;
      const cx = item.key === 'tranquilo' ? 142 : 318;
      const y = item.key === 'tranquilo' ? 176 : 178;
      return {
        ...item,
        zone: 'foreground',
        cx,
        y,
        scale: 1,
        halfWidth: halfW,
        xLeft: cx - halfW,
        xRight: cx + halfW,
      };
    });

  return {
    farBg,
    attached,
    leftSlots,
    rightSlots,
    foregroundSlots,
  };
}

// ==================== ZONA 1: CIELO Y HORIZONTE TRASERO ====================

const renderFarBgExtra = (item: ActiveExtra) => {
  const style: React.CSSProperties = {
    opacity: item.importance === 'ideal' ? 1 : 0.45,
    transition: 'opacity 280ms ease-out',
  };

  if (item.key === 'cordillera') {
    return (
      <g key="extra-cordillera" style={style}>
        {/* Cordillera panorámica completa de borde a borde */}
        <polygon points="-14,160 66,76 146,160" fill="#B2C9DF" />
        <polygon
          points="66,76 50,94 60,91 66,98 74,91 82,94"
          fill="#FFFFFF"
        />
        <polygon points="88,160 184,52 280,160" fill="#9BB9D7" />
        <polygon
          points="184,52 162,78 175,73 184,82 194,74 205,78"
          fill="#FFFFFF"
        />
        <polygon points="222,160 318,58 410,160" fill="#A6C1DC" />
        <polygon
          points="318,58 298,82 310,78 318,86 327,78 338,82"
          fill="#FFFFFF"
        />
        <polygon points="344,160 418,78 478,160" fill="#B2C9DF" />
        <polygon
          points="418,78 402,96 412,92 418,99 426,93 434,96"
          fill="#FFFFFF"
        />
      </g>
    );
  }

  // Sol despejado en esquina superior izquierda (opuesto al badge superior derecho)
  return (
    <g key="extra-sol" style={style}>
      <circle cx="42" cy="34" r="13" fill="#FFAC1E" />
      <circle cx="42" cy="34" r="8.8" fill="#FFE300" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <line
          key={deg}
          x1="42"
          y1="16"
          x2="42"
          y2="11"
          stroke="#FFAC1E"
          strokeWidth="2.3"
          strokeLinecap="round"
          transform={`rotate(${deg} 42 34)`}
        />
      ))}
    </g>
  );
};

// ==================== ZONA 2: VIVIENDA CENTRAL Y ADOSABLES ====================

const renderDwelling = (type: PropertyType, opacity: number) => {
  const transitionStyle: React.CSSProperties = {
    opacity,
    transition: 'opacity 300ms ease-out',
  };

  switch (type) {
    case 'casa':
      return (
        <g key="dwelling-casa" style={transitionStyle}>
          <rect x="184" y="92" width="92" height="68" rx="2" fill="#FFDEA5" />
          <polygon points="174,95 230,42 286,95" fill="#7DAAE0" />
          <circle cx="202" cy="122" r="11" fill="#F6F7F8" />
          <rect x="217" y="118" width="26" height="42" rx="3" fill="#FFAC1E" />
          <circle cx="238" cy="139" r="2.6" fill="#FFC562" />
          {/* Planta decorativa lateral derecha de fachada */}
          <rect x="257" y="121" width="2.6" height="22" rx="1.3" fill="#7EB880" />
          <ellipse
            cx="253"
            cy="127"
            rx="3.8"
            ry="2"
            transform="rotate(-20 253 127)"
            fill="#28A745"
          />
          <ellipse
            cx="263"
            cy="127"
            rx="3.8"
            ry="2"
            transform="rotate(20 263 127)"
            fill="#28A745"
          />
          <ellipse
            cx="253"
            cy="134"
            rx="4"
            ry="2.1"
            transform="rotate(-20 253 134)"
            fill="#28A745"
          />
          <ellipse
            cx="263"
            cy="134"
            rx="4"
            ry="2.1"
            transform="rotate(20 263 134)"
            fill="#28A745"
          />
          <path
            d="M249 142H267C267 148 263 151.5 258 151.5C253 151.5 249 148 249 142Z"
            fill="#F46D75"
          />
        </g>
      );

    case 'departamento':
      return (
        <g key="dwelling-departamento" style={transitionStyle}>
          <rect x="186" y="34" width="88" height="126" rx="4" fill="#FFDEA5" />
          <rect x="182" y="29" width="96" height="9" rx="3.5" fill="#7DAAE0" />
          {[46, 72, 98].map((y) =>
            [196, 222, 248].map((x) => (
              <rect
                key={`${x}-${y}`}
                x={x}
                y={y}
                width="16"
                height="16"
                rx="2.5"
                fill="#FFFFFF"
                stroke="#7DAAE0"
                strokeWidth="1.8"
              />
            ))
          )}
          <rect x="217" y="128" width="26" height="32" rx="3" fill="#FFAC1E" />
          <rect x="222" y="134" width="16" height="12" rx="2" fill="#D4E3F5" />
          <circle cx="238" cy="149" r="2" fill="#FFC562" />
          <rect x="195" y="132" width="16" height="16" rx="2.5" fill="#D4E3F5" />
          <rect x="249" y="132" width="16" height="16" rx="2.5" fill="#D4E3F5" />
        </g>
      );

    case 'parcela':
      return (
        <g key="dwelling-parcela" style={transitionStyle}>
          <ellipse cx="230" cy="160" rx="58" ry="10" fill="#D4E7D5" />
          <rect x="180" y="124" width="3.8" height="30" rx="1.8" fill="#546E7A" />
          <polygon points="172,135 182,102 192,135" fill="#7EB880" />
          <rect x="275" y="120" width="3.8" height="34" rx="1.8" fill="#546E7A" />
          <polygon points="266,135 277,98 288,135" fill="#28A745" />
          <rect x="197" y="110" width="66" height="50" rx="2" fill="#FFDEA5" />
          <polygon points="187,113 230,76 273,113" fill="#7DAAE0" />
          <rect x="220" y="130" width="20" height="30" rx="2" fill="#FFAC1E" />
          <circle cx="235" cy="145" r="2" fill="#FFC562" />
          <rect x="204" y="124" width="12" height="12" rx="2" fill="#F6F7F8" />
          <rect x="244" y="124" width="12" height="12" rx="2" fill="#F6F7F8" />
        </g>
      );

    case 'terreno':
      return (
        <g key="dwelling-terreno" style={transitionStyle}>
          <polygon points="176,160 194,132 266,132 284,160" fill="#D4E7D5" />
          <polygon
            points="176,160 194,132 266,132 284,160"
            fill="none"
            stroke="#28A745"
            strokeWidth="1.8"
            strokeDasharray="5 3.5"
          />
          {[
            { x: 194, y: 118, h: 16 },
            { x: 266, y: 118, h: 16 },
            { x: 176, y: 138, h: 22 },
            { x: 284, y: 138, h: 22 },
          ].map((stake, i) => (
            <g key={i}>
              <rect
                x={stake.x - 2.5}
                y={stake.y}
                width="5"
                height={stake.h}
                rx="1.5"
                fill="#546E7A"
              />
              <rect
                x={stake.x - 3.5}
                y={stake.y}
                width="7"
                height="4.5"
                rx="1.5"
                fill="#FFAC1E"
              />
            </g>
          ))}
          <rect x="228.5" y="110" width="3" height="34" rx="1.5" fill="#37474F" />
          <polygon points="231.5,112 250,118 231.5,124" fill="#FFAC1E" />
        </g>
      );
  }
};

const renderAttachedExtra = (
  item: ActiveExtra,
  dwellingType: PropertyType | null
) => {
  const style: React.CSSProperties = {
    opacity: item.importance === 'ideal' ? 1 : 0.45,
    transition: 'opacity 280ms ease-out',
  };

  if (item.key === 'terraza') {
    const baseY = dwellingType === 'departamento' ? 98 : 114;
    return (
      <g key="extra-terraza" style={style}>
        <rect x="274" y={baseY} width="26" height="3.2" rx="1.5" fill="#546E7A" />
        <rect
          x="274"
          y={baseY + 13}
          width="26"
          height="4"
          rx="1.5"
          fill="#37474F"
        />
        {[278, 285, 292, 297].map((x) => (
          <line
            key={x}
            x1={x}
            y1={baseY + 2}
            x2={x}
            y2={baseY + 14}
            stroke="#546E7A"
            strokeWidth="1.6"
          />
        ))}
        <rect
          x="280"
          y={baseY - 4.5}
          width="12"
          height="4.5"
          rx="1.5"
          fill="#F46D75"
        />
        <circle cx="283" cy={baseY - 6} r="2.8" fill="#28A745" />
        <circle cx="289" cy={baseY - 6} r="2.8" fill="#7EB880" />
      </g>
    );
  }

  // Paneles solares adaptados a cada tipo de vivienda
  if (dwellingType === 'departamento') {
    return (
      <g key="extra-paneles" style={style}>
        {[192, 212, 232, 252].map((x) => (
          <g key={x}>
            <polygon
              points={`${x},29 ${x + 4},21 ${x + 17},21 ${x + 13},29`}
              fill="#2772CC"
              stroke="#1E293B"
              strokeWidth="1.1"
            />
            <line
              x1={x + 8.5}
              y1="21"
              x2={x + 6.5}
              y2="29"
              stroke="#93C5FD"
              strokeWidth="0.8"
            />
          </g>
        ))}
      </g>
    );
  }

  if (dwellingType === 'parcela') {
    return (
      <g key="extra-paneles" style={style}>
        <g transform="translate(238 84) rotate(39)">
          <rect
            x="0"
            y="0"
            width="24"
            height="12"
            rx="1.5"
            fill="#2772CC"
            stroke="#1E293B"
            strokeWidth="1.1"
          />
          <line x1="8" y1="0" x2="8" y2="12" stroke="#93C5FD" strokeWidth="0.9" />
          <line x1="16" y1="0" x2="16" y2="12" stroke="#93C5FD" strokeWidth="0.9" />
          <line x1="0" y1="6" x2="24" y2="6" stroke="#93C5FD" strokeWidth="0.9" />
        </g>
      </g>
    );
  }

  if (dwellingType === 'terreno') {
    return (
      <g key="extra-paneles" style={style}>
        <rect x="255" y="136" width="2.6" height="14" fill="#546E7A" />
        <polygon
          points="244,138 249,128 269,128 264,138"
          fill="#2772CC"
          stroke="#1E293B"
          strokeWidth="1.1"
        />
        <line x1="256" y1="128" x2="254" y2="138" stroke="#93C5FD" strokeWidth="0.9" />
      </g>
    );
  }

  // Casa (o defecto)
  return (
    <g key="extra-paneles" style={style}>
      <g transform="translate(239 55) rotate(43)">
        <rect
          x="0"
          y="0"
          width="32"
          height="14"
          rx="1.8"
          fill="#2772CC"
          stroke="#1E293B"
          strokeWidth="1.2"
        />
        <line x1="11" y1="0" x2="11" y2="14" stroke="#93C5FD" strokeWidth="0.9" />
        <line x1="21" y1="0" x2="21" y2="14" stroke="#93C5FD" strokeWidth="0.9" />
        <line x1="0" y1="7" x2="32" y2="7" stroke="#93C5FD" strokeWidth="0.9" />
      </g>
    </g>
  );
};

// ==================== ZONAS 3, 4 y 5: ÍCONOS LOCALES ANCLADOS EN (0, 0) ====================

/**
 * Dibuja cada ícono en coordenadas locales con centro horizontal `x = 0` y base de suelo `y = 0`.
 * El contenedor `<g transform="translate(cx, y) scale(scale)">` posiciona sin superposición.
 */
const renderLocalSlotGraphic = (key: GraphableExtraKey) => {
  switch (key) {
    // --- ZONA 3: FRANJA IZQUIERDA ---
    case 'parques':
      return (
        <>
          <rect x="-8" y="-34" width="4.5" height="34" rx="2" fill="#546E7A" />
          <circle cx="-5.8" cy="-42" r="13.5" fill="#7EB880" />
          <circle cx="-12.5" cy="-31" r="8" fill="#28A745" />
          <rect x="6" y="-24" width="4" height="24" rx="2" fill="#546E7A" />
          <circle cx="8" cy="-30" r="10" fill="#28A745" />
        </>
      );

    case 'universidad':
      return (
        <>
          <rect
            x="-18"
            y="-34"
            width="36"
            height="34"
            rx="2"
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeWidth="1.4"
          />
          <polygon points="-20,-33 0,-48 20,-33" fill="#2772CC" />
          {[-13, -5, 3, 11].map((x) => (
            <rect key={x} x={x} y="-28" width="3" height="24" rx="1" fill="#CBD5E1" />
          ))}
          <rect x="-4" y="-14" width="8" height="14" rx="1.5" fill="#FF8133" />
          <rect x="-1" y="-58" width="2" height="12" fill="#37474F" />
          <polygon points="1,-57 12,-54 1,-51" fill="#FF8133" />
        </>
      );

    case 'transporte':
      return (
        <>
          <rect x="-1.8" y="-40" width="3.6" height="40" fill="#546E7A" />
          <rect x="-11" y="-48" width="22" height="20" rx="4" fill="#2772CC" />
          <rect x="-6.5" y="-43.5" width="13" height="8.5" rx="1.8" fill="#FFFFFF" />
          <circle cx="-3.5" cy="-32" r="1.5" fill="#FFFFFF" />
          <circle cx="3.5" cy="-32" r="1.5" fill="#FFFFFF" />
        </>
      );

    case 'ciclovia':
      return (
        <>
          <rect x="-1.5" y="-28" width="3" height="28" fill="#546E7A" />
          <circle
            cx="0"
            cy="-34"
            r="11"
            fill="#2772CC"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
          <circle cx="-4.2" cy="-31.8" r="2.7" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
          <circle cx="4.2" cy="-31.8" r="2.7" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
          <path
            d="M-4.2 -31.8 L-0.4 -35.8 L4.2 -31.8 M-0.4 -35.8 L2 -37.2 M-2.2 -35.8 H1"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'colegio':
      return (
        <>
          <rect x="-1.6" y="-32" width="3.2" height="32" rx="1.2" fill="#546E7A" />
          <g transform="translate(0 -40) rotate(45)">
            <rect
              x="-10"
              y="-10"
              width="20"
              height="20"
              rx="2.5"
              fill="#FFE300"
              stroke="#37474F"
              strokeWidth="1.8"
            />
          </g>
          <circle cx="-2" cy="-44.5" r="1.8" fill="#37474F" />
          <path
            d="M-2 -42V-37.5M-4.5 -40L0.5 -40M-2 -37.5L-4 -34.5M-2 -37.5L0 -34.5"
            stroke="#37474F"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="3" cy="-42.5" r="1.5" fill="#37474F" />
          <path
            d="M3 -40.5V-37M3 -37L1.5 -34.5M3 -37L4.5 -34.5"
            stroke="#37474F"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </>
      );

    case 'salud':
      return (
        <>
          <rect x="-1.6" y="-34" width="3.2" height="34" fill="#546E7A" />
          <rect
            x="-11"
            y="-48"
            width="22"
            height="22"
            rx="4.5"
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeWidth="1.4"
          />
          <rect x="-2" y="-43.5" width="4" height="13" rx="1" fill="#ED0C19" />
          <rect x="-6.5" y="-39" width="13" height="4" rx="1" fill="#ED0C19" />
        </>
      );

    case 'metro':
      return (
        <>
          <rect x="-2" y="-42" width="4" height="42" rx="1.5" fill="#37474F" />
          <rect x="-14" y="-56" width="28" height="19" rx="5" fill="#ED0C19" />
          <polygon points="-9,-46.5 -6,-51 -3,-46.5 -6,-42" fill="#FFFFFF" />
          <polygon points="-3,-46.5 0,-51 3,-46.5 0,-42" fill="#FFFFFF" />
          <polygon points="3,-46.5 6,-51 9,-46.5 6,-42" fill="#FFFFFF" />
        </>
      );

    case 'estacionamiento':
      return (
        <>
          <path
            d="M-16 -10L-10 -20C-9 -21.5 -7.5 -22.5 -5.5 -22.5H6.5C8.5 -22.5 10 -21.5 11 -20L17 -10H-16Z"
            fill="#7DAAE0"
          />
          <rect x="-21" y="-12" width="42" height="10" rx="4.5" fill="#2772CC" />
          <rect x="-10" y="-19.5" width="8.5" height="6" rx="1.5" fill="#D4E3F5" />
          <rect x="1.5" y="-19.5" width="8.5" height="6" rx="1.5" fill="#D4E3F5" />
          <circle cx="-12" cy="-2" r="4.5" fill="#37474F" />
          <circle cx="-12" cy="-2" r="1.8" fill="#F6F7F8" />
          <circle cx="12" cy="-2" r="4.5" fill="#37474F" />
          <circle cx="12" cy="-2" r="1.8" fill="#F6F7F8" />
        </>
      );

    // --- ZONA 4: FRANJA DERECHA ---
    case 'seguridad':
      return (
        <>
          <rect
            x="-11"
            y="-32"
            width="22"
            height="32"
            rx="3"
            fill="#FFFFFF"
            stroke="#37474F"
            strokeWidth="1.5"
          />
          <rect x="-13" y="-36" width="26" height="5.5" rx="2" fill="#2772CC" />
          <rect x="-7" y="-26.5" width="14" height="8.5" rx="1.8" fill="#D4E3F5" />
          <path
            d="M 0 -15 L 5.2 -12.8 V -8.5 C 5.2 -5.5 3 -3.3 0 -2 C -3 -3.3 -5.2 -5.5 -5.2 -8.5 V -12.8 Z"
            fill="#28A745"
          />
          <path
            d="M -2.2 -8.5 L -0.6 -7 L 2.4 -10.2"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'jardin':
      return (
        <>
          <rect x="-20" y="-8" width="40" height="8" rx="4" fill="#D4E7D5" />
          <circle cx="-11" cy="-10" r="7" fill="#7EB880" />
          <circle cx="0" cy="-12" r="8.5" fill="#28A745" />
          <circle cx="11" cy="-9.5" r="6.5" fill="#7EB880" />
          <circle cx="-10" cy="-12" r="1.8" fill="#FFE300" />
          <circle cx="1" cy="-15" r="1.8" fill="#F46D75" />
          <circle cx="10.5" cy="-11.5" r="1.8" fill="#FFE300" />
          <rect x="-18" y="-12" width="36" height="2.4" rx="1.2" fill="#FFFFFF" />
          <rect x="-18" y="-6" width="36" height="2.4" rx="1.2" fill="#FFFFFF" />
          {[-15, -7.5, 0, 7.5, 15].map((x) => (
            <rect
              key={x}
              x={x - 1.6}
              y="-15.5"
              width="3.2"
              height="15.5"
              rx="1.2"
              fill="#FFFFFF"
              stroke="#94A3B8"
              strokeWidth="0.7"
            />
          ))}
        </>
      );

    case 'piscina':
      return (
        <>
          <polygon
            points="-22,3 -14,-8 22,-8 14,3"
            fill="#38BDF8"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <line
            x1="-9"
            y1="-3.5"
            x2="5"
            y2="-3.5"
            stroke="#E0F2FE"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <line
            x1="-1"
            y1="0"
            x2="11"
            y2="0"
            stroke="#E0F2FE"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </>
      );

    case 'quincho':
      return (
        <>
          <rect x="-15" y="-36" width="3.5" height="36" rx="1.4" fill="#6D4C41" />
          <rect x="11.5" y="-36" width="3.5" height="36" rx="1.4" fill="#6D4C41" />
          <rect x="-19" y="-40" width="38" height="5.5" rx="2" fill="#8D6E63" />
          <rect x="-7" y="-16" width="14" height="9.5" rx="1.8" fill="#37474F" />
          <line x1="-4.5" y1="-6.5" x2="-6" y2="0" stroke="#37474F" strokeWidth="1.9" />
          <line x1="4.5" y1="-6.5" x2="6" y2="0" stroke="#37474F" strokeWidth="1.9" />
          <circle cx="-2.5" cy="-20.5" r="1.8" fill="#FF8133" />
          <circle cx="2.5" cy="-23" r="1.5" fill="#FFAC1E" />
        </>
      );

    case 'juegos':
      return (
        <>
          <line x1="-15" y1="0" x2="-7" y2="-33" stroke="#FF8133" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="15" y1="0" x2="7" y2="-33" stroke="#FF8133" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="-9" y1="-32" x2="9" y2="-32" stroke="#2772CC" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="-4.5" y1="-31" x2="-4.5" y2="-12" stroke="#546E7A" strokeWidth="1.4" />
          <line x1="4.5" y1="-31" x2="4.5" y2="-12" stroke="#546E7A" strokeWidth="1.4" />
          <rect x="-7" y="-12" width="14" height="3.2" rx="1.4" fill="#28A745" />
        </>
      );

    case 'gimnasio':
      return (
        <>
          <rect
            x="-15"
            y="-33"
            width="30"
            height="33"
            rx="3.5"
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeWidth="1.4"
          />
          <rect x="-15" y="-33" width="30" height="8.5" rx="2.5" fill="#37474F" />
          <rect x="-8.5" y="-17" width="17" height="2.8" rx="1.4" fill="#2772CC" />
          <rect x="-10.5" y="-20.5" width="3.5" height="9.5" rx="1.2" fill="#1E293B" />
          <rect x="7" y="-20.5" width="3.5" height="9.5" rx="1.2" fill="#1E293B" />
        </>
      );

    case 'cafe':
      return (
        <>
          <rect x="-1.3" y="-32" width="2.6" height="32" fill="#546E7A" />
          <path d="M -14 -29 C -14 -40 14 -40 14 -29 Z" fill="#FF8133" />
          <path d="M -6.5 -29 C -6.5 -37 6.5 -37 6.5 -29 Z" fill="#FFFFFF" />
          <rect x="-10" y="-14" width="20" height="3.2" rx="1.5" fill="#37474F" />
          <rect x="-5.5" y="-2.8" width="11" height="2.8" rx="1.2" fill="#37474F" />
        </>
      );

    case 'comercio':
      return (
        <>
          <rect
            x="-19"
            y="-38"
            width="38"
            height="38"
            rx="2.5"
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeWidth="1.4"
          />
          <rect x="-14" y="-24" width="14" height="13" rx="1.8" fill="#D4E3F5" />
          <rect x="3" y="-24" width="11" height="24" rx="1.8" fill="#7DAAE0" />
          <rect x="-21" y="-44" width="42" height="9.5" rx="2.5" fill="#FF8133" />
          <rect x="-14" y="-44" width="6.5" height="9.5" fill="#FFFFFF" />
          <rect x="-1" y="-44" width="6.5" height="9.5" fill="#FFFFFF" />
          <rect x="12" y="-44" width="6.5" height="9.5" fill="#FFFFFF" />
        </>
      );

    // --- ZONA 5: PRIMER PLANO BAJO (VEREDA) ---
    case 'tranquilo':
      return (
        <>
          <rect x="-14" y="-14" width="28" height="4.2" rx="1.8" fill="#8D6E63" />
          <rect x="-14" y="-8" width="28" height="3.4" rx="1.4" fill="#6D4C41" />
          <rect x="-10.5" y="-9.5" width="2.6" height="9.5" rx="1" fill="#37474F" />
          <rect x="7.9" y="-9.5" width="2.6" height="9.5" rx="1" fill="#37474F" />
        </>
      );

    case 'mascotas':
      return (
        <>
          <rect x="-9" y="-12" width="15" height="7.5" rx="3.7" fill="#FF8133" />
          <circle cx="7" cy="-13.5" r="4.8" fill="#FF8133" />
          <ellipse cx="4.5" cy="-14.2" rx="1.9" ry="3.4" fill="#C8500A" />
          <circle cx="8.6" cy="-14.2" r="1" fill="#1E293B" />
          <circle cx="11.5" cy="-13" r="1.1" fill="#1E293B" />
          <path
            d="M-9 -10 L-13 -15"
            stroke="#C8500A"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <rect x="-7.5" y="-6" width="2.6" height="6" rx="1.3" fill="#C8500A" />
          <rect x="2" y="-6" width="2.6" height="6" rx="1.3" fill="#C8500A" />
        </>
      );

    default:
      return null;
  }
};

const renderPlacedSlot = (slot: PlacedSlotItem) => (
  <g
    key={`slot-${slot.key}`}
    data-slot-key={slot.key}
    data-slot-zone={slot.zone}
    transform={`translate(${slot.cx} ${slot.y}) scale(${slot.scale})`}
    style={{
      opacity: slot.importance === 'ideal' ? 1 : 0.45,
      transition: 'opacity 280ms ease-out, transform 260ms ease-out',
    }}
  >
    {renderLocalSlotGraphic(slot.key)}
  </g>
);

export const IdealHomeScene: React.FC<IdealHomeSceneProps> = ({
  archetype,
  className = '',
  compact = false,
}) => {
  // 1. Vivienda principal: Ideal (opacity 1.0) o primera Opcional (opacity 0.45)
  const dwellingDisplay = useMemo<{
    type: PropertyType;
    opacity: number;
  } | null>(() => {
    const map = getPropertyTypeImportances(archetype);
    const orderedTypes: PropertyType[] = [
      'departamento',
      'casa',
      'parcela',
      'terreno',
    ];
    const idealType = orderedTypes.find((t) => map[t] === 'ideal');
    if (idealType) return { type: idealType, opacity: 1 };
    const opcionalType = orderedTypes.find((t) => map[t] === 'opcional');
    if (opcionalType) return { type: opcionalType, opacity: 0.45 };
    return null;
  }, [archetype]);

  // 2. Asignación dinámica anti-colisión en 5 zonas
  const placements = useMemo(
    () => computeSceneSlotPlacements(archetype),
    [archetype]
  );

  const activeDwellingType = dwellingDisplay?.type ?? null;

  const wingOpcional = [
    ...placements.leftSlots.filter((s) => s.importance === 'opcional'),
    ...placements.rightSlots.filter((s) => s.importance === 'opcional'),
  ];
  const wingIdeal = [
    ...placements.leftSlots.filter((s) => s.importance === 'ideal'),
    ...placements.rightSlots.filter((s) => s.importance === 'ideal'),
  ];

  const farBgOpcional = placements.farBg.filter(
    (e) => e.importance === 'opcional'
  );
  const farBgIdeal = placements.farBg.filter((e) => e.importance === 'ideal');

  const attachedOpcional = placements.attached.filter(
    (e) => e.importance === 'opcional'
  );
  const attachedIdeal = placements.attached.filter(
    (e) => e.importance === 'ideal'
  );

  const foregroundOpcional = placements.foregroundSlots.filter(
    (s) => s.importance === 'opcional'
  );
  const foregroundIdeal = placements.foregroundSlots.filter(
    (s) => s.importance === 'ideal'
  );

  return (
    <div
      className={`relative w-full shrink-0 overflow-hidden select-none ${
        compact ? 'h-[144px]' : 'h-[152px] sm:h-[162px]'
      } ${className}`}
      style={{
        background:
          'linear-gradient(180deg, #92DDFF 0%, rgba(212, 227, 245, 0.45) 68%, #FFFFFF 100%)',
      }}
    >
      {/* Franjas de suelo fijas de borde a borde sincronizadas con y=160..186 del viewBox */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[14%] flex flex-col"
      >
        <div className="w-full flex-[8] bg-[#B2BDC3]/62" />
        <div className="w-full flex-[5] bg-[#F6F7F8]" />
        <div className="w-full flex-[13] bg-[#546E7A]/52" />
      </div>

      <svg
        viewBox={`0 0 ${SCENE_VIEWBOX.width} ${SCENE_VIEWBOX.height}`}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMax meet"
        role="img"
        aria-label={
          dwellingDisplay
            ? `Ilustración geométrica de referencia: ${dwellingDisplay.type}`
            : 'Escenario geométrico de referencia vacío'
        }
        className="relative z-10 w-full h-full block"
      >
        {/* Zona 1: Cielo y horizonte trasero (Cordillera + Sol) */}
        <g data-layer="far-bg-opcional">
          {farBgOpcional.map(renderFarBgExtra)}
        </g>
        <g data-layer="far-bg-ideal">{farBgIdeal.map(renderFarBgExtra)}</g>

        {/* Franjas de suelo panorámicas extendidas */}
        <rect
          x="-240"
          y="160"
          width="940"
          height="8"
          fill="#B2BDC3"
          fillOpacity="0.62"
        />
        <rect x="-240" y="168" width="940" height="5" fill="#F6F7F8" />
        <rect
          x="-240"
          y="173"
          width="940"
          height="13"
          fill="#546E7A"
          fillOpacity="0.52"
        />

        {/* Zonas 3 y 4 (capa trasera): Opcionales (opacidad 0.45, slots exclusivos) */}
        <g data-layer="wings-opcional">
          {wingOpcional.map(renderPlacedSlot)}
        </g>

        {/* Zona 2: Vivienda central + adosados (Paneles solares y Terraza/balcón) */}
        <g data-layer="dwelling">
          {dwellingDisplay &&
            renderDwelling(dwellingDisplay.type, dwellingDisplay.opacity)}
        </g>
        <g data-layer="attached-opcional">
          {attachedOpcional.map((extra) =>
            renderAttachedExtra(extra, activeDwellingType)
          )}
        </g>
        <g data-layer="attached-ideal">
          {attachedIdeal.map((extra) =>
            renderAttachedExtra(extra, activeDwellingType)
          )}
        </g>

        {/* Zonas 3 y 4 (capa frontal): Ideales (opacidad 1.0, slots exclusivos) */}
        <g data-layer="wings-ideal">{wingIdeal.map(renderPlacedSlot)}</g>

        {/* Zona 5: Primer plano bajo (banca / mascotas en vereda despejada) */}
        <g data-layer="foreground-opcional">
          {foregroundOpcional.map(renderPlacedSlot)}
        </g>
        <g data-layer="foreground-ideal">
          {foregroundIdeal.map(renderPlacedSlot)}
        </g>
      </svg>

      {/* Badge discreto obligatorio (12px mínimo) */}
      <span className="pointer-events-none absolute top-2 right-2.5 z-20 inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/95 border border-[var(--border-card)] text-[12px] font-bold text-[var(--gray-dark)] shadow-xs">
        Simulador de Hogar
      </span>
    </div>
  );
};
