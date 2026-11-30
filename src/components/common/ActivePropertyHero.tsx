import React from 'react';
import { Building2, MapPin, RotateCcw, Target } from 'lucide-react';
import { getFallbackImage } from '../../data/mockProperties';
import { ActiveTargetProperty } from '../../types/app';

interface ActivePropertyHeroProps {
  property: ActiveTargetProperty;
  onReturnToArchetype?: () => void;
}

export const ActivePropertyHero: React.FC<ActivePropertyHeroProps> = ({
  property,
  onReturnToArchetype,
}) => {
  return (
    <div
      className="relative w-full h-[220px] overflow-hidden bg-black flex items-center justify-center select-none"
      role="img"
      aria-label={`Tu meta actual: ${property.title} en ${property.commune}, ${property.developerName}`}
    >
      <img
        src={property.image}
        alt={property.title}
        fetchPriority="high"
        onError={(e) => {
          if (e.currentTarget.dataset.fallbackApplied === '1') return;
          e.currentTarget.dataset.fallbackApplied = '1';
          e.currentTarget.src = getFallbackImage({
            propertyType: property.propertyType,
            title: property.title,
            commune: property.commune,
          });
        }}
        className="w-full h-full object-contain block bci-img-fade-bottom"
      />

      <div
        aria-hidden="true"
        className="inset-x-0 top-0 h-16 bg-gradient-to-b from-black/80 to-transparent pointer-events-none"
        style={{ position: 'absolute' }}
      />
      <div
        aria-hidden="true"
        className="inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/55 to-transparent pointer-events-none"
        style={{ position: 'absolute' }}
      />

      <div
        className="inset-x-3 top-2.5 flex items-center justify-between gap-2 z-10"
        style={{ position: 'absolute' }}
      >
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#28A745] text-white bci-micro font-bold shadow-sm">
          <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Tu meta actual</span>
        </span>

        {onReturnToArchetype && (
          <button
            type="button"
            onClick={onReturnToArchetype}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 border border-white/40 bci-micro font-bold text-white hover:bg-black/90 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Volver al arquetipo</span>
          </button>
        )}
      </div>

      <div
        className="inset-x-3.5 bottom-2.5 z-10 space-y-0.5 text-white"
        style={{ position: 'absolute' }}
      >
        <p className="bci-secondary font-bold leading-snug truncate drop-shadow-sm">
          {property.title}
        </p>
        <div className="flex items-center gap-2 bci-micro text-white font-semibold flex-wrap">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#28A745] shrink-0" aria-hidden="true" />
            <span className="truncate">{property.commune}</span>
          </span>
          <span className="text-white/60">·</span>
          <span className="inline-flex items-center gap-1 truncate">
            <Building2 className="w-3.5 h-3.5 text-[#FF8133] shrink-0" aria-hidden="true" />
            <span className="truncate">{property.developerName}</span>
          </span>
        </div>
      </div>
    </div>
  );
};
