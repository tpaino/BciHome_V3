import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getFallbackImage } from '../../data/mockProperties';
import { PropertyImage, PropertyListing } from '../../types/app';

interface PropertyImageGalleryProps {
  property: PropertyListing;
  activeIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  variant: 'card' | 'detail';
  containerClassName?: string;
  topOverlay?: React.ReactNode;
  showThumbnails?: boolean;
  prioritizeImage?: boolean;
}

function getNormalizedImages(property: PropertyListing): PropertyImage[] {
  if (property.images && property.images.length > 0) {
    return property.images;
  }
  if (property.gallery && property.gallery.length > 0) {
    return property.gallery.map((url, idx) => ({
      url,
      label: idx === 0 ? 'Exterior' : `Vista ${idx + 1}`,
    }));
  }
  return [{ url: property.imageUrl || property.image, label: 'Exterior' }];
}

function getShortThumbnailLabel(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes('living')) return 'Living';
  if (lower.includes('comedor')) return 'Comedor';
  if (lower.includes('cocina')) return 'Cocina';
  if (lower.includes('dormitorio')) return 'Dormitorio';
  if (lower.includes('baño')) return 'Baño';
  if (lower.includes('panorámica')) return 'Vista';
  if (lower.includes('entorno')) return 'Entorno';
  if (lower.includes('pradera')) return 'Pradera';
  if (lower.includes('despejado')) return 'Terreno';
  if (lower.includes('exterior') || lower.includes('fachada')) return 'Exterior';
  if (lower.includes('piscina')) return 'Piscina';
  if (lower.includes('quincho')) return 'Quincho';
  if (lower.includes('terraza')) return 'Terraza';
  if (lower.includes('patio')) return 'Patio';
  if (lower.includes('acceso')) return 'Acceso';
  if (lower.includes('vegetación')) return 'Paisaje';
  if (lower.includes('casa')) return 'Casa';
  return label.split(' ')[0];
}

export const PropertyImageGallery: React.FC<PropertyImageGalleryProps> = ({
  property,
  activeIndex,
  onChangeIndex,
  variant,
  containerClassName,
  topOverlay,
  showThumbnails = variant === 'detail',
  prioritizeImage = false,
}) => {
  const images = getNormalizedImages(property);
  const total = images.length;
  const safeIndex = total > 0 ? ((activeIndex % total) + total) % total : 0;
  const current = images[safeIndex];

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const goPrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (total <= 1) return;
    onChangeIndex((safeIndex - 1 + total) % total);
  };

  const goNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (total <= 1) return;
    onChangeIndex((safeIndex + 1) % total);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || total <= 1) return;
    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(deltaX) > 36 && Math.abs(deltaX) > Math.abs(deltaY)) {
      e.stopPropagation();
      if (deltaX < 0) {
        onChangeIndex((safeIndex + 1) % total);
      } else {
        onChangeIndex((safeIndex - 1 + total) % total);
      }
    }
  };

  const defaultFrameClass =
    variant === 'detail'
      ? 'w-full aspect-[9/16] max-h-[68dvh] mx-auto rounded-2xl border border-[var(--border-card)]'
      : 'w-full aspect-[9/16]';

  return (
    <div className={variant === 'detail' ? 'space-y-2.5' : ''}>
      {/* Marco 9:16 con fondo negro puro (#000000), imagen alineada al top sin recorte (w-full h-auto max-h-full object-contain object-top) */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`relative bg-black flex items-start justify-center overflow-hidden select-none ${
          containerClassName ?? defaultFrameClass
        }`}
      >
        <img
          key={`${property.id}-img-${safeIndex}`}
          src={current.url}
          alt={`${property.title} — ${current.label}`}
          loading={prioritizeImage ? undefined : 'lazy'}
          {...(prioritizeImage ? { fetchPriority: 'high' as const } : {})}
          onError={(e) => {
            if (e.currentTarget.dataset.fallbackApplied === '1') return;
            e.currentTarget.dataset.fallbackApplied = '1';
            e.currentTarget.src = getFallbackImage(property);
          }}
          className="w-full h-auto max-h-full object-contain object-top block bci-img-fade-bottom"
        />

        {/* Degradado inferior sutil solo detrás de la barra de controles */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/90 via-black/45 to-transparent"
        />

        {/* Overlay superior opcional (badges de compatibilidad / Me Gusta en cards) */}
        {topOverlay && (
          <div className="absolute top-3 left-3 right-3 z-20">{topOverlay}</div>
        )}

        {/* Controles laterales discretos de alto contraste (‹ / ›) */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label={`Foto anterior de ${property.title}`}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/75 hover:bg-black text-white border border-white/40 flex items-center justify-center shadow-sm transition-transform active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={`Siguiente foto de ${property.title}`}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/75 hover:bg-black text-white border border-white/40 flex items-center justify-center shadow-sm transition-transform active:scale-95 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        )}

        {/* Barra inferior: etiqueta del ambiente + puntos indicadores + contador */}
        <div className="absolute inset-x-3 bottom-2.5 z-20 flex items-center justify-between gap-2">
          <span className="px-2.5 py-1 rounded-full bg-black/85 border border-white/30 text-white bci-micro font-bold truncate max-w-[54%]">
            {current.label}
          </span>

          {total > 1 && (
            <div
              className="flex items-center gap-1"
              role="tablist"
              aria-label={`Seleccionar foto de ${property.title}`}
            >
              {images.map((img, idx) => (
                <button
                  key={`${property.id}-dot-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`Ver ${img.label} (${idx + 1} de ${total})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeIndex(idx);
                  }}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === safeIndex
                      ? 'w-4 bg-[#FF8133]'
                      : 'w-1.5 bg-white/60 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          )}

          <span className="px-2.5 py-1 rounded-full bg-black/85 border border-white/30 text-white bci-micro font-bold shrink-0 whitespace-nowrap">
            {safeIndex + 1} / {total}
          </span>
        </div>
      </div>

      {/* Tira horizontal de miniaturas clicables verticales sin recorte sobre negro */}
      {showThumbnails && total > 1 && (
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
          aria-label="Miniaturas de ambientes"
        >
          {images.map((img, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={`${property.id}-thumb-${idx}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeIndex(idx);
                }}
                aria-label={`Ver ${img.label}`}
                aria-current={isActive ? 'true' : undefined}
                className={`relative h-20 w-16 rounded-xl overflow-hidden border-2 bg-black flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                  isActive
                    ? 'border-[#FF8133] ring-2 ring-[#FF8133]/35 opacity-100'
                    : 'border-[var(--border-card)] opacity-80 hover:opacity-100'
                }`}
              >
                <img
                  src={img.url}
                  alt={img.label}
                  loading="lazy"
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackApplied === '1') return;
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = getFallbackImage(property);
                  }}
                  className="w-full h-full object-contain block bci-img-fade-bottom"
                />
                <span className="absolute inset-x-0 bottom-0 px-1 py-0.5 bg-black/85 text-white bci-micro font-bold truncate text-center leading-tight">
                  {getShortThumbnailLabel(img.label)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
