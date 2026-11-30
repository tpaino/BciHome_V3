import React from 'react';

export interface BciLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  variant?: 'light' | 'dark';
}

/**
 * Logotipo oficial de BciHome almacenado en `public/brand/bci-home-logo.png`,
 * respetando `import.meta.env.BASE_URL` (local y GitHub Pages).
 */
export const BciLogo: React.FC<BciLogoProps> = ({
  size = 'md',
  className = '',
  variant = 'light',
}) => {
  const heightClass = {
    sm: 'h-[22px]',
    md: 'h-[28px]',
    lg: 'h-[34px]',
    xl: 'h-[42px]',
  }[size];

  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  const logoSrc = `${base}brand/bci-home-logo.png`;

  return (
    <div
      className={`inline-flex items-center select-none ${className}`}
      aria-label="BciHome"
    >
      <img
        src={logoSrc}
        alt="BciHome"
        width={944}
        height={181}
        decoding="async"
        className={`${heightClass} w-auto object-contain block ${
          variant === 'dark' ? 'brightness-0 invert' : ''
        }`}
      />
    </div>
  );
};
