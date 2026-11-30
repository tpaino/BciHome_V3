import React, { useId } from 'react';

export interface PiggyBankProgressProps {
  /** Porcentaje de avance hacia el pie (0 a 100) */
  progress: number;
  /** Hito de desbloqueo de HomeMarket (opcional, mantenido por compatibilidad de props) */
  unlockThresholdPercent?: number;
  className?: string;
}

/**
 * Trazado SVG exacto del chanchito (`Union` / `Group 55`) extraído del frame `Paso3-0` de Figma.
 * Coordenadas originales en viewBox 244 × 203.093 (contorno exterior 3px).
 */
const PIGGY_SILHOUETTE_PATH =
  'M175.785 10.7283C178.699 4.1666 186.38 1.20863 192.941 4.12185L197.315 6.06423C203.877 8.97769 206.835 16.6595 203.922 23.2215L193.762 46.1043C203.645 56.8002 209.684 71.1009 209.685 86.8123V90.4881H228C235.18 90.4881 241 96.3084 241 103.488V123.418C241 130.597 235.18 136.418 228 136.418H206.516C201.645 150.771 191.491 162.684 178.368 169.84V187.094C178.368 194.273 172.548 200.094 165.368 200.094H145.438C138.259 200.093 132.439 194.273 132.438 187.094V177.129H79.2021V187.094C79.202 194.273 73.3816 200.093 66.2021 200.094H46.2715C39.0921 200.093 33.2716 194.273 33.2715 187.094V162.258C14.8982 148.556 3 126.653 3 101.97C3.00001 60.4619 36.6496 26.8123 78.1582 26.8123H149.685C155.871 26.8123 161.84 27.7492 167.455 29.4881L175.785 10.7283Z';

/**
 * Brillo curvo sutil sobre el lomo superior izquierdo (`Group 56` en Figma `Paso3-0`).
 * Posición relativa exacta respecto a `Union`: translate(12, 36.1826).
 */
const PIGGY_HIGHLIGHT_PATH =
  'M48 0C19.7275 7.11776 4.21978 40.2991 0 56H18.4615C18.4615 31.7159 38.1538 8.54829 48 0Z';

/**
 * Calcula la coordenada Y del borde superior del relleno verde dentro de las coordenadas
 * locales de `Union` (y: 0..203.093):
 * - 0% -> 200.094 (base de las patas, completamente vacío)
 * - 25% -> 156.8 (alineado con marca 25% en y=158)
 * - 37% -> 136.0 (idéntico al `Intersect` de Figma en Paso3-0)
 * - 50% -> 113.45 (alineado con marca 50% en y=113)
 * - 75% -> 70.1 (alineado con marca 75% en y=69)
 * - 100% -> 0 (cubre el cuerpo completo y la oreja superior)
 */
export function computePiggyFillTopY(progress: number): number {
  const clamped = Number.isFinite(progress)
    ? Math.max(0, Math.min(100, progress))
    : 0;

  const feetBottomY = 200.094;
  const backTopY = 26.8123;
  const bodySpan = feetBottomY - backTopY; // 173.2817

  if (clamped <= 0) return feetBottomY + 2;
  if (clamped >= 100) return 0;
  if (clamped <= 95) {
    return feetBottomY - (clamped / 100) * bodySpan;
  }

  // De 95% a 100% sube suavemente desde el tope del lomo hasta cubrir también la oreja
  const yAt95 = feetBottomY - 0.95 * bodySpan; // ~35.48
  return yAt95 * ((100 - clamped) / 5);
}

/**
 * Alcancía de cerdo vectorial SVG fiel al frame `Paso3-0` de Figma (nítida a @3x).
 * Incluye llenado verde dinámico (#28A745) con `<clipPath>`, brillo curvo en el lomo,
 * contorno exterior pizarra (#546E7A) y marcas horizontales de 25%, 50% (#FF8133) y 75%.
 */
export const PiggyBankProgress: React.FC<PiggyBankProgressProps> = ({
  progress,
  className = '',
}) => {
  const uniqueId = useId().replace(/:/g, '');
  const clipId = `bci-piggy-clip-${uniqueId}`;
  const outerStrokeMaskId = `bci-piggy-stroke-mask-${uniqueId}`;

  const clamped = Number.isFinite(progress)
    ? Math.max(0, Math.min(100, progress))
    : 0;

  // Desplazamiento X del grupo del chanchito para alojar cómodamente las etiquetas 75% / 50% / 25% (>=12px renderizado)
  const piggyOffsetX = 54;
  const fillTopY = computePiggyFillTopY(clamped);

  // Coordenadas Y exactas de las 3 líneas punteadas en Figma (relativas a Union)
  const line75Y = 69;
  const line50Y = 113;
  const line25Y = 158;

  return (
    <div
      className={`relative w-full flex items-center justify-center select-none ${className}`}
    >
      <svg
        viewBox="0 0 302 205"
        role="img"
        aria-label={`Alcancía digital de ahorro al ${clamped}% del pie`}
        className="w-[288px] h-[195px] max-w-full block overflow-visible"
      >
        <defs>
          {/* Clip interior exacto con la silueta del chanchito de Figma */}
          <clipPath id={clipId}>
            <path d={PIGGY_SILHOUETTE_PATH} />
          </clipPath>

          {/* Máscara para replicar exactamente el contorno exterior de 3px (`strokeWidth=6` fuera de la silueta) */}
          <mask
            id={outerStrokeMaskId}
            maskUnits="userSpaceOnUse"
            x="-4"
            y="-4"
            width="252"
            height="212"
          >
            <rect x="-4" y="-4" width="252" height="212" fill="white" />
            <path d={PIGGY_SILHOUETTE_PATH} fill="black" />
          </mask>
        </defs>

        {/* Etiquetas horizontales a la izquierda del chanchito (15px–18px efectivos, siguiendo la curva de Figma) */}
        <g aria-hidden="true" fontFamily="var(--font-bci)">
          <text
            x="51"
            y={line75Y + 5}
            textAnchor="end"
            fill="#D96B27"
            fontSize="15.5"
            fontWeight="700"
            letterSpacing="-0.5"
          >
            75%
          </text>
          <text
            x="45"
            y={line50Y + 6}
            textAnchor="end"
            fill="#FF8133"
            fontSize="18.5"
            fontWeight="800"
            letterSpacing="-0.6"
          >
            50%
          </text>
          <text
            x="66"
            y={line25Y + 5}
            textAnchor="end"
            fill="#D96B27"
            fontSize="15.5"
            fontWeight="700"
            letterSpacing="-0.5"
          >
            25%
          </text>
        </g>

        {/* Grupo principal del chanchito (`Union` + relleno dinámico + `Group 56` + líneas + `Group 55`) */}
        <g transform={`translate(${piggyOffsetX}, 1)`}>
          {/* 1. Fondo interior blanco-hueso exacto de Figma (#F6F7F8) */}
          <path d={PIGGY_SILHOUETTE_PATH} fill="#F6F7F8" />

          {/* 2. Relleno verde sólido (#28A745) recortado exactamente a la silueta interior */}
          <g clipPath={`url(#${clipId})`}>
            <rect
              x="0"
              y="0"
              width="244"
              height="204"
              fill="#28A745"
              style={{
                transform: `translateY(${fillTopY}px)`,
                transition: 'transform 500ms ease-out',
              }}
            />

            {/* 3. Brillo curvo sutil en el lomo superior izquierdo (`Group 56`) */}
            <path
              d={PIGGY_HIGHLIGHT_PATH}
              transform="translate(12, 36.1826)"
              fill="#FFFFFF"
              fillOpacity={clamped >= 78 ? 0.35 : 0.95}
              style={{ transition: 'fill-opacity 400ms ease-out' }}
            />

            {/* 4. Líneas punteadas horizontales ENCIMA del relleno verde para que siempre sean visibles */}
            {/* 75% (Line 8 en Figma) */}
            <line
              x1="10"
              y1={line75Y}
              x2="207"
              y2={line75Y}
              stroke={clamped >= 75 ? '#FFE0C7' : '#F29356'}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="12 12"
            />

            {/* 50% destacada en naranjo #FF8133 (Line 7 en Figma, trazo más grueso) */}
            <line
              x1="4"
              y1={line50Y}
              x2="240"
              y2={line50Y}
              stroke="#FF8133"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="12 12"
            />

            {/* 25% (Line 9 en Figma) */}
            <line
              x1="28"
              y1={line25Y}
              x2="195"
              y2={line25Y}
              stroke={clamped >= 25 ? '#FFE0C7' : '#F29356'}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="12 12"
            />
          </g>

          {/* 5. Contorno exterior grueso gris-pizarra exacto de Figma (`Group 55`: #546E7A) */}
          <path
            d={PIGGY_SILHOUETTE_PATH}
            fill="none"
            stroke="#546E7A"
            strokeWidth="6"
            strokeLinejoin="round"
            mask={`url(#${outerStrokeMaskId})`}
          />
        </g>
      </svg>
    </div>
  );
};
