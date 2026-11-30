import React from 'react';

/**
 * Franja decorativa superior con las 5 ondas multicolores oficiales de BciHome
 * extraídas del componente maestro Component 1 (Figma Kit 4:6).
 */
export const BciWavesHeaderBand: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 402 68"
    preserveAspectRatio="none"
    aria-hidden="true"
    focusable="false"
    className={`block w-full select-none ${className}`}
  >
    {/* Verde (#28A745) - izquierda */}
    <path
      transform="translate(0 31)"
      d="M93.5 25.3846C56.2767 25.3846 42.7379 33 0 33V0H71L93.5 25.3846Z"
      fill="var(--green-normal, #28A745)"
    />
    {/* Rojo (#ED0C19) - centro derecha */}
    <path
      transform="translate(174 34)"
      d="M152 22C88.3024 22 73.1343 34 0 34V0H121.497L152 22Z"
      fill="var(--red-normal, #ED0C19)"
    />
    {/* Amarillo (#FFE300) - centro izquierda */}
    <path
      transform="translate(27 30)"
      d="M147 38C38 38 32.5 16.5 0 16.5L29 0H147V38Z"
      fill="var(--yellow-normal, #FFE300)"
    />
    {/* Azul (#2772CC) - derecha */}
    <path
      transform="translate(260 30)"
      d="M142.5 35C56.5 35 69 16.5 0 16.5L24.5 0H142.5V35Z"
      fill="var(--blue-normal, #2772CC)"
    />
    {/* Naranjo (#FF8133) - onda superior principal */}
    <path
      d="M63.5 50C35.1 50 5.83333 57 0 64V0H402V54C354 54 347.5 47 308 47C268.5 47 207.5 68 174 68C173.667 68 173.334 67.9982 173 67.9947C139.677 67.6444 98.6476 50 63.5 50Z"
      fill="var(--orange-normal, #FF8133)"
    />
  </svg>
);

interface NavIconProps {
  className?: string;
  strokeWidth?: number;
}

/** Ícono hamburguesa minimalista del Header (Component 1, Figma Kit 4:6) */
export const BciMenuIcon: React.FC<{ className?: string }> = ({
  className = 'w-[21px] h-[18px]',
}) => (
  <svg
    viewBox="0 0 21 18"
    fill="none"
    aria-hidden="true"
    focusable="false"
    className={className}
  >
    <path
      d="M1 1H20M1 6.33333H20M1 11.6667H20M1 17H20"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

/** Ícono Hogar ideal (casa minimalista con puerta) - Figma Kit 4:6 e Inicio 7:1640 */
export const HogarIdealIcon: React.FC<NavIconProps> = ({
  className = 'w-6 h-6',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    focusable="false"
    className={className}
  >
    <path
      d="M12 2.2C12.48 2.2 12.96 2.33 13.38 2.57L20.42 6.5C21.35 7.02 21.92 8 21.92 9.06V19.2C21.92 20.75 20.66 22 19.1 22H14.65V16.1C14.65 14.88 13.86 13.9 12.88 13.9H11.12C10.14 13.9 9.35 14.88 9.35 16.1V22H4.9C3.34 22 2.08 20.75 2.08 19.2V9.06C2.08 8 2.65 7.02 3.58 6.5L10.62 2.57C11.04 2.33 11.52 2.2 12 2.2Z"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  </svg>
);

/** Ícono Mi ahorro (alcancía minimalista) - Figma Kit 4:6 e Inicio 7:1640 */
export const MiAhorroIcon: React.FC<NavIconProps> = ({
  className = 'w-[26px] h-[25px]',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 27 25"
    fill="none"
    aria-hidden="true"
    focusable="false"
    className={className}
  >
    <path
      d="M23.75 16.2H24.3C25.25 16.2 26 15.44 26 14.5V11.82C26 11 25.42 10.3 24.62 10.14L23.75 9.97C23.3 8.18 22.4 7.28 20.6 5.93V2.76C20.6 2.29 20.22 1.9 19.75 1.96C17.88 2.22 16.9 3.31 16.39 4.13C16.22 4.41 15.93 4.6 15.6 4.6H10.75C7.17 4.6 3.15 6.84 3.15 12.65C3.15 15.63 4.7 17.99 6 18.7C6.38 18.91 6.76 19.25 6.81 19.69L7.02 21.84C7.11 22.72 7.85 23.39 8.73 23.39H10.29C10.86 23.39 11.4 23.1 11.72 22.62L13 20.7H13.9L15.18 22.62C15.5 23.1 16.04 23.39 16.61 23.39H17.89C18.7 23.39 19.4 22.83 19.57 22.04L20.17 19.35C21.51 18.91 23.3 17.56 23.75 16.2Z"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <circle cx="19.5" cy="10.4" r="1.05" fill="currentColor" />
    <path
      d="M9.8 8.6H13.4"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </svg>
);

/** Ícono HomeMarket (lupa minimalista) - Figma Kit 4:6 e Inicio 7:1640 */
export const HomeMarketIcon: React.FC<NavIconProps> = ({
  className = 'w-6 h-6',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    focusable="false"
    className={className}
  >
    <circle
      cx="10.5"
      cy="10.5"
      r="7.2"
      stroke="currentColor"
      strokeWidth={strokeWidth}
    />
    <path
      d="M15.8 15.8L21.2 21.2"
      stroke="currentColor"
      strokeWidth={strokeWidth + 0.2}
      strokeLinecap="round"
    />
  </svg>
);

/** Ícono Resumen (gráfico de barras con signo $) - Figma Kit 4:6 */
export const ResumenIcon: React.FC<NavIconProps> = ({
  className = 'w-7 h-6',
  strokeWidth = 1.45,
}) => (
  <svg
    viewBox="0 0 28 24"
    fill="none"
    aria-hidden="true"
    focusable="false"
    className={className}
  >
    <text
      x="14"
      y="8.5"
      textAnchor="middle"
      fill="currentColor"
      fontSize="9.5"
      fontWeight="700"
      fontFamily="var(--font-bci)"
    >
      $
    </text>
    <path
      d="M3.5 22V10.5C3.5 9.95 3.95 9.5 4.5 9.5H8.5C9.05 9.5 9.5 9.95 9.5 10.5V22"
      stroke="currentColor"
      strokeWidth={strokeWidth}
    />
    <path
      d="M11 22V13.8C11 13.25 11.45 12.8 12 12.8H16C16.55 12.8 17 13.25 17 13.8V22"
      stroke="currentColor"
      strokeWidth={strokeWidth}
    />
    <path
      d="M18.5 22V6C18.5 5.45 18.95 5 19.5 5H23.5C24.05 5 24.5 5.45 24.5 6V22"
      stroke="currentColor"
      strokeWidth={strokeWidth}
    />
    <path
      d="M1.5 22H26.5"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </svg>
);
