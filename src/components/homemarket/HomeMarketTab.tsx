import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Heart,
  Landmark,
  Lock,
  MapPin,
  PhoneCall,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewport } from '../../context/ViewportContext';
import { OverlayScrollArea } from '../common/OverlayScrollArea';
import { getDeveloper } from '../../data/developers';
import { getFallbackImage } from '../../data/mockProperties';
import {
  MortgageApplication,
  PropertyImage,
  ScoredProperty,
} from '../../types/app';
import {
  canRequestBciEvaluationForProperty,
  formatCLP,
  formatUF,
} from '../../utils/financialEngine';
import { ModalDialog } from '../common/ModalDialog';
import { DepositFlowModal } from '../savings/DepositFlowModal';
import { MatchBreakdownModal } from './MatchBreakdownModal';
import { PropertyDetailSheet } from './PropertyDetailSheet';
import { PropertyImageGallery } from './PropertyImageGallery';

function hasDiscardedMatch(item: ScoredProperty): boolean {
  return item.matchBreakdown.some(
    (b) => b.importance === 'descartar' && b.matched
  );
}

function getFinancialStatusBadge(status: ScoredProperty['financialStatus']): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'available':
      return {
        label: 'Pie cubierto',
        className: 'bg-[#28A745] text-white border-[#1E6B30]',
      };
    case 'close':
      return {
        label: 'Cerca de tu meta',
        className: 'bg-[#FF8133] text-white border-[#C8500A]',
      };
    case 'needs_more':
    default:
      return {
        label: 'Requiere más ahorro',
        className: 'bg-black/65 text-white border-white/40 backdrop-blur-md',
      };
  }
}

export const HomeMarketTab: React.FC = () => {
  const { isDesktopWeb } = useViewport();
  const {
    archetype,
    activeTargetProperty,
    metrics,
    compatibleProperties,
    unlockThresholdPercent,
    likedPropertyIds,
    toggleLikeProperty,
    focusedPropertyId,
    setFocusedPropertyId,
    preferencesSignature,
    isHomeMarketPreviewOpen,
    setIsHomeMarketPreviewOpen,
    homeMarketResetSignal,
    getHomeMarketSnapshot,
    saveHomeMarketPosition,
    setActiveTab,
    selectPropertyAsNewGoal,
    submitMortgageSimulation,
  } = useApp();

  // Modal de depósito directo desde estado bloqueado
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);

  // Vista previa demostrativa opcional cuando aún está bloqueado (persistida en sesión de AppContext)
  const previewFeedOverride = isHomeMarketPreviewOpen;
  const setPreviewFeedOverride = setIsHomeMarketPreviewOpen;

  // Índice vertical del feed inmersivo tipo Reels (restaurado instantáneamente desde AppContext)
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    if (focusedPropertyId) {
      const idx = compatibleProperties.findIndex(
        (item) => item.property.id === focusedPropertyId
      );
      if (idx >= 0) return idx;
    }
    const snap = getHomeMarketSnapshot();
    if (snap.signature === preferencesSignature && snap.lastViewedPropertyId) {
      const idx = compatibleProperties.findIndex(
        (item) => item.property.id === snap.lastViewedPropertyId
      );
      if (idx >= 0) return idx;
    }
    return 0;
  });

  // Evita animación lenta de barrido al restaurar posición al volver a entrar a la pestaña
  const [suppressInitialTrackTransition, setSuppressInitialTrackTransition] =
    useState(true);
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setSuppressInitialTrackTransition(false);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const [photoIdxByProp, setPhotoIdxByProp] = useState<Record<string, number>>(
    {}
  );
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  // Cantidad visible progresiva en la grilla Desktop Web (persistida en sesión)
  const [desktopVisibleCount, setDesktopVisibleCount] = useState<number>(() => {
    const snap = getHomeMarketSnapshot();
    return snap.signature === preferencesSignature
      ? snap.desktopVisibleCount
      : 24;
  });

  const desktopGridRef = useRef<HTMLDivElement | null>(null);
  const isRestoringDesktopScrollRef = useRef(false);
  const hasRestoredDesktopSessionRef = useRef(false);
  const prevIsDesktopWebRef = useRef(isDesktopWeb);
  const lastHandledResetSignalRef = useRef(homeMarketResetSignal);
  const lastAppliedSignatureRef = useRef(preferencesSignature);

  // Ficha detallada de la propiedad ("Ver detalles y simular")
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Modal interactivo de desglose de compatibilidad ("XX% compatible")
  const [breakdownTarget, setBreakdownTarget] =
    useState<ScoredProperty | null>(null);

  // Modal de solicitud de evaluación hipotecaria Bci
  const [evaluationTarget, setEvaluationTarget] =
    useState<ScoredProperty | null>(null);
  const [submittedApplication, setSubmittedApplication] =
    useState<MortgageApplication | null>(null);

  // Estado de gestos táctiles verticales/horizontales
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    lockedAxis: 'vertical' | 'horizontal' | null;
  } | null>(null);
  const wheelCooldownRef = useRef<number>(0);

  const feedList = onlyFavorites
    ? compatibleProperties.filter((item) =>
        likedPropertyIds.includes(item.property.id)
      )
    : compatibleProperties;

  const isFeedVisible = metrics.isHomeMarketUnlocked || previewFeedOverride;

  // 1. Navegación directa desde Resumen / Detalle ("Ver vivienda →") tiene prioridad absoluta sobre la posición guardada
  useEffect(() => {
    if (!focusedPropertyId) return;
    const targetId = focusedPropertyId;
    const targetIdx = compatibleProperties.findIndex(
      (item) => item.property.id === targetId
    );
    if (targetIdx >= 0) {
      if (!metrics.isHomeMarketUnlocked) {
        setPreviewFeedOverride(true);
      }
      setOnlyFavorites(false);
      setCurrentIndex(targetIdx);
      const nextVisible = Math.max(desktopVisibleCount, targetIdx + 1);
      setDesktopVisibleCount(nextVisible);
      saveHomeMarketPosition({
        propertyId: targetId,
        desktopVisibleCount: nextVisible,
      });
      setIsDetailOpen(true);

      if (isDesktopWeb) {
        window.requestAnimationFrame(() => {
          const scroller = document.querySelector<HTMLElement>(
            '[data-bci-scroller="desktop-shell"]'
          );
          const cardEl = desktopGridRef.current?.querySelector<HTMLElement>(
            `[data-hm-card-id="${CSS.escape(targetId)}"]`
          );
          if (cardEl && scroller) {
            cardEl.scrollIntoView({ block: 'center', behavior: 'instant' });
            saveHomeMarketPosition({
              scrollTop: scroller.scrollTop,
              propertyId: targetId,
            });
          }
        });
      }
    }
    setFocusedPropertyId(null);
  }, [
    focusedPropertyId,
    compatibleProperties,
    desktopVisibleCount,
    isDesktopWeb,
    metrics.isHomeMarketUnlocked,
    saveHomeMarketPosition,
    setFocusedPropertyId,
    setPreviewFeedOverride,
  ]);

  // 2. Caso A de reinicio: si cambian las preferencias mientras HomeMarket está montado, volver a la casa #1
  useEffect(() => {
    if (lastAppliedSignatureRef.current === preferencesSignature) return;
    lastAppliedSignatureRef.current = preferencesSignature;
    setCurrentIndex(0);
    setDesktopVisibleCount(24);
    if (isDesktopWeb) {
      const scroller = document.querySelector<HTMLElement>(
        '[data-bci-scroller="desktop-shell"]'
      );
      if (scroller) {
        scroller.scrollTop = 0;
      }
    }
  }, [preferencesSignature, isDesktopWeb]);

  // 3. Caso B de reinicio: doble toque / re-presionar el botón HomeMarket estando ya dentro -> scroll suave a casa #1
  useEffect(() => {
    if (homeMarketResetSignal === lastHandledResetSignalRef.current) return;
    lastHandledResetSignalRef.current = homeMarketResetSignal;

    setOnlyFavorites(false);
    setIsDetailOpen(false);
    setCurrentIndex(0);
    saveHomeMarketPosition({ scrollTop: 0, propertyId: null });

    if (isDesktopWeb) {
      const scroller = document.querySelector<HTMLElement>(
        '[data-bci-scroller="desktop-shell"]'
      );
      if (scroller) {
        scroller.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [homeMarketResetSignal, isDesktopWeb, saveHomeMarketPosition]);

  // 4. Restaurar scroll exacto en Web Desktop antes de pintar (una sola vez al entrar o cambiar a modo Desktop)
  useLayoutEffect(() => {
    if (!isDesktopWeb || !isFeedVisible) {
      hasRestoredDesktopSessionRef.current = false;
      return;
    }
    if (focusedPropertyId || hasRestoredDesktopSessionRef.current) return;
    hasRestoredDesktopSessionRef.current = true;

    const snap = getHomeMarketSnapshot();
    if (snap.signature !== preferencesSignature) return;

    const scroller = document.querySelector<HTMLElement>(
      '[data-bci-scroller="desktop-shell"]'
    );
    if (!scroller) return;

    if (snap.scrollTop > 0) {
      isRestoringDesktopScrollRef.current = true;
      scroller.scrollTop = snap.scrollTop;
      const rafId = window.requestAnimationFrame(() => {
        scroller.scrollTop = snap.scrollTop;
        isRestoringDesktopScrollRef.current = false;
      });
      return () => {
        window.cancelAnimationFrame(rafId);
        isRestoringDesktopScrollRef.current = false;
      };
    }

    if (snap.lastViewedPropertyId) {
      const targetId = snap.lastViewedPropertyId;
      const targetIdx = compatibleProperties.findIndex(
        (item) => item.property.id === targetId
      );
      if (targetIdx > 0) {
        if (targetIdx >= desktopVisibleCount) {
          setDesktopVisibleCount(targetIdx + 1);
        }
        isRestoringDesktopScrollRef.current = true;
        const rafId = window.requestAnimationFrame(() => {
          const cardEl = desktopGridRef.current?.querySelector<HTMLElement>(
            `[data-hm-card-id="${CSS.escape(targetId)}"]`
          );
          if (cardEl) {
            cardEl.scrollIntoView({ block: 'center', behavior: 'instant' });
            saveHomeMarketPosition({
              scrollTop: scroller.scrollTop,
              propertyId: targetId,
            });
          }
          isRestoringDesktopScrollRef.current = false;
        });
        return () => {
          window.cancelAnimationFrame(rafId);
          isRestoringDesktopScrollRef.current = false;
        };
      }
    }
  }, [
    isDesktopWeb,
    isFeedVisible,
    focusedPropertyId,
    preferencesSignature,
    getHomeMarketSnapshot,
    saveHomeMarketPosition,
    compatibleProperties,
    desktopVisibleCount,
  ]);

  // 5. Registrar scrollTop y tarjeta visible en tiempo real en Web Desktop
  useEffect(() => {
    if (!isDesktopWeb || !isFeedVisible) return;
    const scroller = document.querySelector<HTMLElement>(
      '[data-bci-scroller="desktop-shell"]'
    );
    if (!scroller) return;

    const handleDesktopScroll = () => {
      if (isRestoringDesktopScrollRef.current) return;
      const scrollTop = scroller.scrollTop;
      let visiblePropertyId: string | undefined;

      const cards =
        desktopGridRef.current?.querySelectorAll<HTMLElement>('[data-hm-card-id]');
      if (cards && cards.length > 0) {
        const headerBottom = 110;
        for (const card of cards) {
          const rect = card.getBoundingClientRect();
          if (rect.bottom > headerBottom) {
            visiblePropertyId = card.dataset.hmCardId;
            break;
          }
        }
      }

      saveHomeMarketPosition({
        scrollTop,
        ...(visiblePropertyId ? { propertyId: visiblePropertyId } : {}),
      });
    };

    scroller.addEventListener('scroll', handleDesktopScroll, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', handleDesktopScroll);
    };
  }, [isDesktopWeb, isFeedVisible, saveHomeMarketPosition]);

  useEffect(() => {
    if (currentIndex >= feedList.length && feedList.length > 0) {
      setCurrentIndex(0);
    }
    setDragOffsetY(0);
    setIsDragging(false);
  }, [feedList.length, currentIndex]);

  const activeItem: ScoredProperty | undefined = feedList[currentIndex];

  // Sincronizar índice móvil al alternar de Web Desktop -> iPhone 393×852
  useEffect(() => {
    const wasDesktop = prevIsDesktopWebRef.current;
    prevIsDesktopWebRef.current = isDesktopWeb;
    if (wasDesktop && !isDesktopWeb) {
      const snap = getHomeMarketSnapshot();
      if (snap.signature === preferencesSignature && snap.lastViewedPropertyId) {
        const idx = compatibleProperties.findIndex(
          (item) => item.property.id === snap.lastViewedPropertyId
        );
        if (idx >= 0) {
          setCurrentIndex(idx);
        }
      }
    }
  }, [isDesktopWeb, compatibleProperties, preferencesSignature, getHomeMarketSnapshot]);

  // 6. Guardar la casa vista actualmente en el feed vertical móvil
  useEffect(() => {
    if (isDesktopWeb || !isFeedVisible || !activeItem) return;
    if (focusedPropertyId) return;
    saveHomeMarketPosition({ propertyId: activeItem.property.id });
  }, [
    isDesktopWeb,
    isFeedVisible,
    activeItem,
    focusedPropertyId,
    saveHomeMarketPosition,
  ]);

  const getImagesForItem = (item: ScoredProperty): PropertyImage[] => {
    if (item.property.images && item.property.images.length > 0) {
      return item.property.images;
    }
    if (item.property.gallery && item.property.gallery.length > 0) {
      return item.property.gallery.map((url, idx) => ({
        url,
        label: idx === 0 ? 'Fachada' : `Vista ${idx + 1}`,
      }));
    }
    return [
      {
        url: item.property.imageUrl || item.property.image,
        label: 'Fachada',
      },
    ];
  };

  const getPhotoIndex = (propertyId: string, totalPhotos: number): number => {
    const raw = photoIdxByProp[propertyId] ?? 0;
    return totalPhotos > 0 ? raw % totalPhotos : 0;
  };

  const setPhotoIndexForProperty = (propertyId: string, nextIdx: number) => {
    setPhotoIdxByProp((prev) => ({
      ...prev,
      [propertyId]: nextIdx,
    }));
  };

  const goToPreviousProperty = () => {
    setDragOffsetY(0);
    setIsDragging(false);
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    } else if (feedList.length > 1) {
      setCurrentIndex(feedList.length - 1);
    }
  };

  const goToNextProperty = () => {
    setDragOffsetY(0);
    setIsDragging(false);
    if (currentIndex < feedList.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else if (feedList.length > 1) {
      setCurrentIndex(0);
    }
  };

  const isOverlayOpen =
    isDetailOpen || Boolean(breakdownTarget) || Boolean(evaluationTarget);

  const handleWheel = (e: React.WheelEvent) => {
    if (isOverlayOpen) return;
    if (Math.abs(e.deltaY) < 28) return;

    const now = Date.now();
    if (now - wheelCooldownRef.current < 520) return;
    wheelCooldownRef.current = now;

    if (e.deltaY > 0 && currentIndex < feedList.length - 1) {
      goToNextProperty();
    } else if (e.deltaY < 0 && currentIndex > 0) {
      goToPreviousProperty();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isOverlayOpen) return;
    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      lockedAxis: null,
    };
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || isOverlayOpen) return;
    const touch = e.touches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;

    if (!touchStartRef.current.lockedAxis) {
      if (Math.abs(deltaY) > 8 || Math.abs(deltaX) > 8) {
        touchStartRef.current.lockedAxis =
          Math.abs(deltaY) >= Math.abs(deltaX) ? 'vertical' : 'horizontal';
      }
    }

    if (touchStartRef.current.lockedAxis === 'vertical') {
      const isPullingPastStart = currentIndex === 0 && deltaY > 0;
      const isPullingPastEnd =
        currentIndex === feedList.length - 1 && deltaY < 0;
      const dampedDeltaY =
        isPullingPastStart || isPullingPastEnd ? deltaY * 0.25 : deltaY;
      setDragOffsetY(dampedDeltaY);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || isOverlayOpen) {
      setIsDragging(false);
      setDragOffsetY(0);
      return;
    }

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    const lockedAxis = touchStartRef.current.lockedAxis;
    touchStartRef.current = null;

    setIsDragging(false);
    setDragOffsetY(0);

    if (
      (lockedAxis === 'vertical' || Math.abs(deltaY) > Math.abs(deltaX)) &&
      Math.abs(deltaY) > 45
    ) {
      if (deltaY < 0 && currentIndex < feedList.length - 1) {
        setCurrentIndex((prev) => prev + 1);
      } else if (deltaY > 0 && currentIndex > 0) {
        setCurrentIndex((prev) => prev - 1);
      }
      return;
    }

    if (
      activeItem &&
      (lockedAxis === 'horizontal' || Math.abs(deltaX) > Math.abs(deltaY)) &&
      Math.abs(deltaX) > 40
    ) {
      const photos = getImagesForItem(activeItem);
      if (photos.length > 1) {
        const curPhoto = getPhotoIndex(activeItem.property.id, photos.length);
        if (deltaX < 0) {
          setPhotoIndexForProperty(
            activeItem.property.id,
            (curPhoto + 1) % photos.length
          );
        } else {
          setPhotoIndexForProperty(
            activeItem.property.id,
            (curPhoto - 1 + photos.length) % photos.length
          );
        }
      }
    }
  };

  const handleImageError = (
    e: React.SyntheticEvent<HTMLImageElement>,
    item?: ScoredProperty
  ) => {
    if (e.currentTarget.dataset.fallbackApplied === '1') return;
    e.currentTarget.dataset.fallbackApplied = '1';
    e.currentTarget.src = getFallbackImage(
      item?.property ?? { propertyType: 'departamento' }
    );
  };

  const handleOpenEvaluation = (item: ScoredProperty) => {
    if (
      !canRequestBciEvaluationForProperty(
        metrics.currentSavings,
        item.downPaymentCLP,
        metrics.ufValueCLP
      )
    ) {
      return;
    }
    setSubmittedApplication(null);
    setEvaluationTarget(item);
  };

  const handleConfirmEvaluation = () => {
    if (!evaluationTarget) return;
    const app = submitMortgageSimulation(evaluationTarget.property);
    setSubmittedApplication(app);
  };

  // ==================== 1. ESTADO BLOQUEADO (< 85% Y SIN PROPIEDAD CUBIERTA) ====================
  if (!metrics.isHomeMarketUnlocked && !previewFeedOverride) {
    const hasDefinedGoal = metrics.downPaymentTargetCLP > 0;
    const missingFor85CLP = hasDefinedGoal
      ? Math.max(
          0,
          Math.ceil(
            (metrics.downPaymentTargetCLP * unlockThresholdPercent) / 100 -
              metrics.currentSavings
          )
        )
      : 0;
    const missingFor85UF =
      missingFor85CLP > 0 ? Math.ceil(missingFor85CLP / metrics.ufValueCLP) : 0;
    const progressToward85Pct = hasDefinedGoal
      ? Math.min(
          100,
          Math.round((metrics.savingsProgress / unlockThresholdPercent) * 100)
        )
      : 0;

    return (
      <OverlayScrollArea
        disabled={isDesktopWeb}
        className={
          isDesktopWeb
            ? 'w-full min-h-[calc(100dvh-95px)] bg-[var(--surface-page)] py-12 px-6 flex items-center justify-center'
            : 'h-full bg-[var(--surface-page)]'
        }
        contentClassName="px-4 pt-5 pb-6 flex flex-col justify-between gap-4"
      >
        <div
          className={
            isDesktopWeb
              ? 'w-full max-w-2xl mx-auto bci-card rounded-3xl p-8 space-y-6'
              : 'flex flex-col justify-between gap-4 flex-1'
          }
        >
        <div className="space-y-4">
          <div className="space-y-2 text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--orange-normal)] text-white bci-micro font-bold">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>HomeMarket · Activo al {unlockThresholdPercent}%</span>
            </span>

            <h1 className="bci-title-section text-[var(--gray-dark)]">
              Catálogo en tu recta final
            </h1>

            <p
              className={`bci-secondary text-[var(--gray-semidark)] mx-auto ${
                isDesktopWeb ? 'max-w-lg' : 'max-w-xs'
              }`}
            >
              Se desbloquea al {unlockThresholdPercent}% del pie para evitar
              enamorarse de viviendas que se vendan antes.
            </p>
          </div>

          <section
            aria-label="Avance para desbloquear HomeMarket"
            className={
              isDesktopWeb
                ? 'rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-5 space-y-3.5'
                : 'bci-card rounded-3xl p-4 space-y-3.5'
            }
          >
            <div className="flex items-end justify-between gap-2">
              <div>
                <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
                  Tu avance al {unlockThresholdPercent}%
                </span>
                <span className="bci-title-lg text-[var(--gray-dark)]">
                  {metrics.savingsProgress}%
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[var(--green-normal)] text-white bci-micro font-bold shrink-0">
                {compatibleProperties.length} viviendas
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={metrics.savingsProgress}
              aria-valuemin={0}
              aria-valuemax={unlockThresholdPercent}
              aria-label={`Avance hacia el ${unlockThresholdPercent}% del pie`}
              className="w-full h-3.5 rounded-full bg-[var(--surface-page)] overflow-hidden border border-[var(--border-card)]"
            >
              <div
                className="h-full rounded-full bg-[var(--green-normal)] transition-all duration-500"
                style={{ width: `${progressToward85Pct}%` }}
              />
            </div>

            {hasDefinedGoal ? (
              <p className="bci-footnote text-[var(--gray-dark)] bg-[var(--surface-page)] border border-[var(--border-card)] rounded-2xl p-3 font-semibold">
                Te faltan{' '}
                <strong className="text-[var(--green-dark)]">
                  {formatCLP(missingFor85CLP)}
                </strong>{' '}
                ({formatUF(missingFor85UF)}) para activar HomeMarket.
              </p>
            ) : (
              <div className="rounded-2xl bg-[var(--orange-20)] border border-[var(--orange-normal)] p-3 space-y-2 bci-footnote">
                <p className="text-[var(--gray-dark)] font-bold">
                  Define tu Hogar ideal para calcular tu meta de pie.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('mi-casa')}
                  className="bci-footnote font-bold text-[var(--blue-dark)] underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Ir a Hogar ideal</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setIsDepositModalOpen(true)}
            className="bci-btn-primary w-full"
          >
            <span>Depositar a mi ahorro</span>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inicio')}
            className="bci-btn-secondary w-full"
          >
            Ver avance en Detalle
          </button>

          <button
            type="button"
            onClick={() => setPreviewFeedOverride(true)}
            className="w-full py-2 bci-footnote font-bold text-[var(--gray-semidark)] hover:text-[var(--gray-dark)] underline inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            <span>Vista previa (demo)</span>
          </button>
        </div>
        </div>

        <DepositFlowModal
          isOpen={isDepositModalOpen}
          onClose={() => setIsDepositModalOpen(false)}
        />
      </OverlayScrollArea>
    );
  }

  // Estado vacío únicamente si el usuario activa filtro "Guardados" sin favoritos aún
  if (onlyFavorites && feedList.length === 0) {
    return (
      <div
        className={
          isDesktopWeb
            ? 'min-h-[calc(100dvh-95px)] bg-[var(--surface-page)] px-6 py-12 flex items-center justify-center'
            : 'h-full bg-[var(--white-normal)] px-5 py-8 flex flex-col items-center justify-center text-center space-y-4'
        }
      >
        <div
          className={
            isDesktopWeb
              ? 'bci-card rounded-3xl p-8 max-w-md w-full flex flex-col items-center text-center space-y-4'
              : 'flex flex-col items-center text-center space-y-4'
          }
        >
          <div className="w-14 h-14 rounded-2xl bg-[var(--red-20)] text-[var(--red-normal)] flex items-center justify-center">
            <Heart className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-xs">
            <h1 className="bci-subtitle font-bold text-[var(--gray-dark)]">
              Aún no tienes viviendas con Me Gusta
            </h1>
            <p className="bci-footnote text-[var(--gray-semidark)] leading-relaxed">
              Toca el corazón en cualquier propiedad para verla aquí y en tu
              pestaña Detalle.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnlyFavorites(false)}
            className="bci-btn-primary px-6"
          >
            Ver las {compatibleProperties.length} propiedades
          </button>
        </div>
      </div>
    );
  }

  // ==================== 2. MODO WEB DESKTOP (GRILLA 3 COLUMNAS) O FEED REELS MÓVIL ====================
  const desktopVisibleItems = feedList.slice(0, desktopVisibleCount);

  return (
    <div
      onTouchStart={isDesktopWeb ? undefined : handleTouchStart}
      onTouchMove={isDesktopWeb ? undefined : handleTouchMove}
      onTouchEnd={isDesktopWeb ? undefined : handleTouchEnd}
      onWheel={isDesktopWeb ? undefined : handleWheel}
      className={
        isDesktopWeb
          ? 'w-full min-h-[calc(100dvh-95px)] bg-[var(--surface-page)] text-[var(--gray-dark)] py-8 px-6'
          : 'w-full h-full bg-black text-white relative overflow-hidden select-none touch-pan-x'
      }
    >
      {isDesktopWeb ? (
        <div className="max-w-[1280px] mx-auto space-y-6">
          {/* Aviso de vista previa si entró antes del 85% */}
          {previewFeedOverride && !metrics.isHomeMarketUnlocked && (
            <aside
              aria-label="Aviso de vista previa"
              className="rounded-2xl bg-[var(--yellow-20)] border border-[var(--orange-normal)] px-4 py-3 flex items-center justify-between gap-3 bci-footnote font-bold text-[var(--gray-dark)]"
            >
              <span>
                Vista previa demostrativa · Tu avance actual del pie es{' '}
                <strong>{metrics.savingsProgress}%</strong> (se desbloquea al{' '}
                {unlockThresholdPercent}%).
              </span>
              <button
                type="button"
                onClick={() => setPreviewFeedOverride(false)}
                className="underline font-extrabold text-[var(--orange-dark)] cursor-pointer shrink-0"
              >
                Salir de vista previa
              </button>
            </aside>
          )}

          {/* Barra superior de resumen, conteo y filtro */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="bci-title-section text-[var(--gray-dark)]">
                HomeMarket
              </h1>
              <p className="bci-secondary text-[var(--gray-semidark)]">
                {feedList.length}{' '}
                {feedList.length === 1
                  ? 'propiedad ordenada'
                  : 'propiedades ordenadas'}{' '}
                por compatibilidad con tu Hogar ideal.
              </p>
            </div>

            <div className="inline-flex items-center rounded-full bg-white border border-[var(--border-card)] p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setOnlyFavorites(false);
                  setCurrentIndex(0);
                }}
                className={`min-h-[38px] px-4 rounded-full bci-footnote font-bold transition-colors cursor-pointer ${
                  !onlyFavorites
                    ? 'bg-[var(--green-normal)] text-white'
                    : 'text-[var(--gray-semidark)] hover:text-[var(--gray-dark)]'
                }`}
              >
                Para ti ({compatibleProperties.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setOnlyFavorites(true);
                  setCurrentIndex(0);
                }}
                className={`min-h-[38px] px-4 rounded-full bci-footnote font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  onlyFavorites
                    ? 'bg-[var(--red-normal)] text-white'
                    : 'text-[var(--gray-semidark)] hover:text-[var(--gray-dark)]'
                }`}
              >
                <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Me Gusta ({likedPropertyIds.length})</span>
              </button>
            </div>
          </div>

          {/* Grilla Web de 3 columnas (2 en md, 3 en lg) */}
          <div
            ref={desktopGridRef}
            className="grid grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {desktopVisibleItems.map((item, idx) => {
              const { property } = item;
              const developer = getDeveloper(property.developerId);
              const isLiked = likedPropertyIds.includes(property.id);
              const hasDiscarded = hasDiscardedMatch(item);
              const hasFullPie = canRequestBciEvaluationForProperty(
                metrics.currentSavings,
                item.downPaymentCLP,
                metrics.ufValueCLP
              );
              const isCurrentGoal =
                activeTargetProperty?.id === property.id ||
                archetype.targetPropertyId === property.id;
              const cardImages = getImagesForItem(item);
              const cardPhotoIdx = getPhotoIndex(property.id, cardImages.length);

              const matchPillClass = hasDiscarded
                ? 'bg-[var(--red-normal)] text-white border-[var(--red-dark)]'
                : item.matchScore >= 75
                ? 'bg-[var(--green-normal)] text-white border-[var(--green-dark)]'
                : 'bg-[var(--orange-normal)] text-white border-[var(--orange-dark)]';

              return (
                <article
                  key={property.id}
                  data-hm-card-id={property.id}
                  className="bci-card rounded-3xl overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md"
                >
                  <div>
                    {/* Galería interactiva 9:16 sobre fondo negro sin recortes */}
                    <PropertyImageGallery
                      property={property}
                      activeIndex={cardPhotoIdx}
                      onChangeIndex={(nextIdx) =>
                        setPhotoIndexForProperty(property.id, nextIdx)
                      }
                      variant="card"
                      containerClassName="w-full aspect-[9/16]"
                      showThumbnails={false}
                      prioritizeImage={idx === 0}
                      topOverlay={
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBreakdownTarget(item);
                            }}
                            aria-label={`${item.matchScore}% compatible. Ver desglose`}
                            className={`px-3 py-1 rounded-full border bci-micro font-extrabold inline-flex items-center gap-1 shadow-sm cursor-pointer transition-transform active:scale-95 ${matchPillClass}`}
                          >
                            <Sparkles
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{item.matchScore}% compatible</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLikeProperty(property.id);
                            }}
                            aria-pressed={isLiked}
                            aria-label={
                              isLiked ? 'Quitar Me Gusta' : 'Dar Me Gusta'
                            }
                            className={`min-h-[34px] px-2.5 rounded-full border inline-flex items-center gap-1 shadow-sm bci-micro font-bold transition-colors cursor-pointer shrink-0 ${
                              isLiked
                                ? 'bg-[#ED0C19] border-[#B50914] text-white'
                                : 'bg-white/95 border-[var(--border-card)] text-[var(--gray-dark)] hover:bg-white'
                            }`}
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${
                                isLiked ? 'fill-current' : ''
                              }`}
                              aria-hidden="true"
                            />
                            <span>Me Gusta</span>
                          </button>
                        </div>
                      }
                    />

                    {/* Advertencia roja si incluye criterio descartado */}
                    {hasDiscarded && (
                      <div className="bg-[var(--red-20)] border-b border-[var(--red-normal)] px-4 py-2 flex items-center gap-2 bci-micro font-bold text-[var(--red-dark)]">
                        <AlertTriangle
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Incluye un criterio que marcaste como Descartar</span>
                      </div>
                    )}

                    {/* Cuerpo de la tarjeta */}
                    <div className="p-4 space-y-2.5">
                      {/* Estado financiero del pie + Meta activa sin solaparse con los controles de fotos */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border bci-micro font-bold ${
                            hasFullPie
                              ? 'bg-[#28A745] text-white border-[#1E6B30]'
                              : item.financialStatus === 'close'
                              ? 'bg-[#FF8133] text-white border-[#C8500A]'
                              : 'bg-[var(--surface-page)] text-[var(--gray-dark)] border-[var(--border-card)]'
                          }`}
                        >
                          {hasFullPie
                            ? 'Pie 100% cubierto'
                            : `Falta ${formatUF(
                                Math.ceil(
                                  item.remainingForPieCLP / metrics.ufValueCLP
                                )
                              )} para el pie`}
                        </span>

                        {isCurrentGoal && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[var(--blue-normal)] text-white bci-micro font-bold">
                            Tu meta
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 bci-micro font-bold text-[var(--gray-semidark)]">
                        <span className="inline-flex items-center gap-1 truncate">
                          <Building2 className="w-3.5 h-3.5 text-[var(--blue-normal)] shrink-0" aria-hidden="true" />
                          <span className="truncate">{developer.name}</span>
                        </span>
                        <span className="capitalize shrink-0 text-[var(--gray-dark)]">
                          {property.propertyType}
                        </span>
                      </div>

                      <div>
                        <h2 className="bci-body font-extrabold text-[var(--gray-dark)] leading-snug line-clamp-1">
                          {property.title}
                        </h2>
                        <p className="bci-footnote font-semibold text-[var(--gray-semidark)] inline-flex items-center gap-1 mt-0.5 truncate max-w-full">
                          <MapPin
                            className="w-3.5 h-3.5 text-[var(--blue-normal)] shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {property.commune} · {property.neighborhood}
                          </span>
                        </p>
                      </div>

                      <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3 flex items-baseline justify-between gap-2">
                        <div>
                          <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
                            Precio
                          </span>
                          <span className="bci-body font-extrabold text-[var(--gray-dark)]">
                            {formatUF(property.priceUF)}
                          </span>
                          <span className="block bci-micro font-semibold text-[var(--gray-semidark)]">
                            {formatCLP(item.priceCLP)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
                            Pie ({property.downPaymentPercent}%)
                          </span>
                          <span className="bci-footnote font-extrabold text-[var(--green-dark)]">
                            {formatUF(property.downPaymentUF)}
                          </span>
                          <span className="block bci-micro font-semibold text-[var(--gray-semidark)]">
                            {formatCLP(item.downPaymentCLP)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx);
                        setIsDetailOpen(true);
                      }}
                      className="bci-btn-primary w-full min-h-[48px]"
                    >
                      <span>Ver detalles y simular</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Paginación limpia para explorar todo el catálogo real */}
          {desktopVisibleCount < feedList.length && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(feedList.length, desktopVisibleCount + 24);
                  setDesktopVisibleCount(next);
                  saveHomeMarketPosition({ desktopVisibleCount: next });
                }}
                className="bci-btn-secondary px-6"
              >
                Mostrar más ({Math.min(24, feedList.length - desktopVisibleCount)})
              </button>
              <button
                type="button"
                onClick={() => {
                  setDesktopVisibleCount(feedList.length);
                  saveHomeMarketPosition({ desktopVisibleCount: feedList.length });
                }}
                className="bci-footnote font-bold text-[var(--blue-dark)] hover:underline px-3 py-2 cursor-pointer bg-transparent border-0"
              >
                Ver las {feedList.length} propiedades
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Franja discreta si está en modo vista previa demo antes del 85% */}
          {previewFeedOverride && !metrics.isHomeMarketUnlocked && (
            <aside
              aria-label="Aviso de vista previa"
              className="inset-x-0 top-0 z-30 bg-[var(--yellow-normal)] text-[var(--gray-dark)] px-3.5 py-1.5 flex items-center justify-between bci-micro font-bold shadow-xs"
              style={{ position: 'absolute' }}
            >
              <span>Vista previa · Avance {metrics.savingsProgress}%</span>
              <button
                type="button"
                onClick={() => setPreviewFeedOverride(false)}
                className="underline font-bold cursor-pointer"
              >
                Salir
              </button>
            </aside>
          )}

      {/* BARRA SUPERIOR FLOTANTE */}
      <div
        className="inset-x-0 z-20 px-3.5 pt-2.5 flex items-center justify-between gap-2"
        style={{
          position: 'absolute',
          top:
            previewFeedOverride && !metrics.isHomeMarketUnlocked
              ? '32px'
              : '0px',
        }}
      >
        <div className="inline-flex items-center rounded-full bg-black/65 backdrop-blur-md border border-white/25 p-1">
          <button
            type="button"
            onClick={() => {
              setOnlyFavorites(false);
              setCurrentIndex(0);
            }}
            className={`px-3 py-1 rounded-full bci-micro font-bold transition-colors cursor-pointer ${
              !onlyFavorites
                ? 'bg-white text-[var(--gray-dark)]'
                : 'text-white hover:text-white'
            }`}
          >
            Para ti ({compatibleProperties.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setOnlyFavorites(true);
              setCurrentIndex(0);
            }}
            className={`px-3 py-1 rounded-full bci-micro font-bold transition-colors inline-flex items-center gap-1 cursor-pointer ${
              onlyFavorites
                ? 'bg-white text-[var(--gray-dark)]'
                : 'text-white hover:text-white'
            }`}
          >
            <Heart
              className="w-3.5 h-3.5 fill-current text-[#ED0C19]"
              aria-hidden="true"
            />
            <span>Me Gusta ({likedPropertyIds.length})</span>
          </button>
        </div>

        <span
          aria-label={`Propiedad ${currentIndex + 1} de ${feedList.length}`}
          className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/25 bci-micro font-bold text-white shrink-0"
        >
          {currentIndex + 1} / {feedList.length}
        </span>
      </div>

      {/* PISTA VERTICAL ANIMADA TIPO REELS */}
      <div
        aria-live="polite"
        className="w-full h-full flex flex-col will-change-transform"
        style={{
          transform: `translate3d(0, calc(-${
            currentIndex * 100
          }% + ${dragOffsetY}px), 0)`,
          transition:
            isDragging || suppressInitialTrackTransition
              ? 'none'
              : 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {feedList.map((item, slideIdx) => {
          const itemImages = getImagesForItem(item);
          const itemPhotoIdx = getPhotoIndex(
            item.property.id,
            itemImages.length
          );
          const activePhoto = itemImages[itemPhotoIdx] || itemImages[0];
          const isItemLiked = likedPropertyIds.includes(item.property.id);
          const isCurrentSlide = slideIdx === currentIndex;
          const developer = getDeveloper(item.property.developerId);
          const isDiscarded = hasDiscardedMatch(item);
          const pieBadge = getFinancialStatusBadge(item.financialStatus);

          const scoreButtonClass = isDiscarded
            ? 'bg-[#ED0C19] text-white border-[#FDE4E6]'
            : item.matchScore >= 75
            ? 'bg-[#28A745] text-white border-[#E3F4E6]'
            : 'bg-[#FF8133] text-white border-[#FFF0E5]';

          return (
            <article
              key={item.property.id}
              aria-hidden={!isCurrentSlide}
              className="w-full h-full shrink-0 relative overflow-hidden flex flex-col justify-between"
            >
              {/* Fondo 9:16 en negro puro (#000000) con foto alineada al top y ajustada al ancho sin recortes */}
              <div
                className="inset-0 w-full h-full bg-black flex items-start justify-center overflow-hidden"
                style={{ position: 'absolute' }}
              >
                <img
                  key={`${item.property.id}-photo-${itemPhotoIdx}`}
                  src={activePhoto.url}
                  alt={`${item.property.title} — ${activePhoto.label}`}
                  loading={isCurrentSlide ? undefined : 'lazy'}
                  fetchPriority={isCurrentSlide ? 'high' : 'low'}
                  onError={(e) => handleImageError(e, item)}
                  className="w-full h-auto max-h-full object-contain object-top block bci-img-fade-bottom"
                />
                <div
                  aria-hidden="true"
                  className="inset-x-0 top-0 h-28 bg-gradient-to-b from-black/85 via-black/45 to-transparent pointer-events-none"
                  style={{ position: 'absolute' }}
                />
                <div
                  aria-hidden="true"
                  className="inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-black/95 via-black/75 to-transparent pointer-events-none"
                  style={{ position: 'absolute' }}
                />
              </div>

              {/* ZONA SUPERIOR BAJO LA BARRA DE FILTROS: Badge clicable de compatibilidad + Estado pie + Alerta descarte */}
              <div
                className={`relative z-20 px-3.5 ${
                  previewFeedOverride && !metrics.isHomeMarketUnlocked
                    ? 'pt-[76px]'
                    : 'pt-[52px]'
                } flex flex-wrap items-center gap-1.5`}
              >
                <button
                  type="button"
                  tabIndex={isCurrentSlide ? 0 : -1}
                  onClick={() => setBreakdownTarget(item)}
                  aria-label={`${item.matchScore}% compatible. Toca para ver qué elementos afectan tu compatibilidad`}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold shadow-md transition-transform active:scale-95 cursor-pointer ${scoreButtonClass}`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.matchScore}% compatible</span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-90 -mr-0.5" aria-hidden="true" />
                </button>

                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full border bci-micro font-bold ${pieBadge.className}`}
                >
                  {pieBadge.label}
                </span>

                {isDiscarded && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ED0C19] text-white border border-white/40 bci-micro font-extrabold shadow-sm">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Incluye criterio descartado</span>
                  </span>
                )}
              </div>

              {/* ZONA CENTRAL: flechas discretas de alto contraste para galería horizontal de ambientes */}
              {itemImages.length > 1 ? (
                <div className="relative z-20 flex-1 flex items-center justify-between px-2.5 pointer-events-none">
                  <button
                    type="button"
                    tabIndex={isCurrentSlide ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPhotoIndexForProperty(
                        item.property.id,
                        (itemPhotoIdx - 1 + itemImages.length) %
                          itemImages.length
                      );
                    }}
                    aria-label="Foto anterior"
                    className="pointer-events-auto w-9 h-9 rounded-full bg-black/60 backdrop-blur-xs border border-white/35 text-white hover:bg-black/80 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    tabIndex={isCurrentSlide ? 0 : -1}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPhotoIndexForProperty(
                        item.property.id,
                        (itemPhotoIdx + 1) % itemImages.length
                      );
                    }}
                    aria-label="Siguiente foto"
                    className="pointer-events-auto w-9 h-9 rounded-full bg-black/60 backdrop-blur-xs border border-white/35 text-white hover:bg-black/80 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div className="flex-1" />
              )}

              {/* ZONA INFERIOR: Datos clave + Ambiente actual + CTA explícito + Navegación lateral */}
              <div className="relative z-20 px-3.5 pb-3.5 pt-2 space-y-2.5">
                <div className="flex items-end justify-between gap-2.5">
                  {/* Columna izquierda: información esencial */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    {/* Inmobiliaria */}
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/55 border border-white/25 bci-micro font-bold text-white max-w-full">
                      <Building2 className="w-3.5 h-3.5 shrink-0 text-[#28A745]" aria-hidden="true" />
                      <span className="truncate">{developer.name}</span>
                    </span>

                    {/* Título + Comuna/Barrio */}
                    <div>
                      <h2
                        className="bci-subtitle font-bold !text-white leading-snug line-clamp-2 drop-shadow-sm"
                        style={{ color: '#FFFFFF' }}
                      >
                        {item.property.title}
                      </h2>
                      <p className="bci-micro font-bold text-white flex items-center gap-1 flex-wrap mt-0.5">
                        <MapPin
                          className="w-3.5 h-3.5 text-[#28A745] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{item.property.commune}</span>
                        {item.property.propertyType !== 'terreno' &&
                          (item.property.bedrooms > 0 ||
                            item.property.bathrooms > 0) && (
                            <>
                              <span className="text-white/60">·</span>
                              <span>
                                {item.property.bedrooms}D/
                                {item.property.bathrooms}B
                              </span>
                            </>
                          )}
                        <span className="text-white/60">·</span>
                        <span>
                          {item.property.surface.toLocaleString('es-CL')} m²
                        </span>
                      </p>
                    </div>

                    {/* Precio UF y CLP */}
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="bci-title-section text-white leading-none">
                        {formatUF(item.property.priceUF)}
                      </span>
                      <span className="bci-footnote font-bold text-white/95">
                        {formatCLP(item.priceCLP)}
                      </span>
                    </div>

                    {/* Dividendo estimado (SIN Arriendo) */}
                    <div className="pt-0.5">
                      <div className="inline-flex items-center gap-2 rounded-xl bg-black/60 backdrop-blur-md border border-white/25 px-3 py-1.5">
                        <span className="bci-micro text-white/90 font-semibold">
                          Dividendo est.:
                        </span>
                        <span className="bci-footnote font-extrabold text-white">
                          {formatCLP(item.estimatedDividendCLP)}/mes
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Rail derecho: Navegación vertical explícita + Favorito (SIN ícono ambiguo 'i') */}
                  <div className="flex flex-col items-center gap-2.5 shrink-0 pb-0.5">
                    <div className="flex flex-col items-center gap-1 bg-black/55 backdrop-blur-md border border-white/20 rounded-full p-1">
                      <button
                        type="button"
                        tabIndex={isCurrentSlide ? 0 : -1}
                        onClick={goToPreviousProperty}
                        aria-label="Propiedad anterior"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/20 active:scale-95 transition-all cursor-pointer"
                      >
                        <ChevronUp className="w-5 h-5" aria-hidden="true" />
                      </button>
                      <div className="w-4 h-[1px] bg-white/20" />
                      <button
                        type="button"
                        tabIndex={isCurrentSlide ? 0 : -1}
                        onClick={goToNextProperty}
                        aria-label="Siguiente propiedad"
                        className="w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/20 active:scale-95 transition-all cursor-pointer"
                      >
                        <ChevronDown className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      tabIndex={isCurrentSlide ? 0 : -1}
                      onClick={() => toggleLikeProperty(item.property.id)}
                      aria-pressed={isItemLiked}
                      aria-label={
                        isItemLiked ? 'Quitar Me Gusta' : 'Dar Me Gusta'
                      }
                      className="flex flex-col items-center gap-0.5 cursor-pointer"
                    >
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center border transition-all active:scale-90 ${
                          isItemLiked
                            ? 'bg-[#ED0C19] border-[#B50914] text-white'
                            : 'bg-black/55 backdrop-blur-md border-white/25 text-white hover:bg-white/15'
                        }`}
                      >
                        <Heart
                          className={`w-5 h-5 ${
                            isItemLiked ? 'fill-white text-white' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="bci-micro font-bold text-white whitespace-nowrap">
                        Me Gusta
                      </span>
                    </button>
                  </div>
                </div>

                {/* Etiqueta de ambiente actual + paginador de fotos + contador (1 / 6) */}
                {itemImages.length > 1 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-black/70 border border-white/25 bci-micro font-bold text-white truncate max-w-[52%]">
                      {activePhoto.label}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {itemImages.map((img, idx) => (
                        <button
                          key={idx}
                          type="button"
                          tabIndex={isCurrentSlide ? 0 : -1}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPhotoIndexForProperty(item.property.id, idx);
                          }}
                          aria-label={`Ver ${img.label} (${idx + 1} de ${itemImages.length})`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            idx === itemPhotoIdx
                              ? 'w-5 bg-[#FF8133]'
                              : 'w-1.5 bg-white/50 hover:bg-white/80'
                          }`}
                        />
                      ))}
                    </div>

                    <span className="px-2 py-0.5 rounded-full bg-black/70 border border-white/25 bci-micro font-bold text-white shrink-0">
                      {itemPhotoIdx + 1} / {itemImages.length}
                    </span>
                  </div>
                )}

                {/* BOTÓN EXPLÍCITO Y DE ALTO CONTRASTE */}
                <button
                  type="button"
                  tabIndex={isCurrentSlide ? 0 : -1}
                  onClick={() => setIsDetailOpen(true)}
                  className="bci-btn-primary w-full shadow-lg"
                >
                  <span>Ver detalles y simular</span>
                  <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
        </>
      )}

      {/* ==================== 3. FICHA DE DETALLE + COMPARATIVA ANTES VS AHORA + STICKY CTA ==================== */}
      {isDetailOpen && activeItem && (
        <PropertyDetailSheet
          item={activeItem}
          archetype={archetype}
          activeTargetProperty={activeTargetProperty}
          metrics={metrics}
          isLiked={likedPropertyIds.includes(activeItem.property.id)}
          photoIdx={getPhotoIndex(
            activeItem.property.id,
            getImagesForItem(activeItem).length
          )}
          onSelectPhoto={(idx) =>
            setPhotoIndexForProperty(activeItem.property.id, idx)
          }
          onToggleLike={() => toggleLikeProperty(activeItem.property.id)}
          onOpenBreakdown={() => setBreakdownTarget(activeItem)}
          onSetAsGoal={() =>
            selectPropertyAsNewGoal(activeItem.property, {
              navigateToSavings: false,
            })
          }
          onOpenDeposit={() => setIsDepositModalOpen(true)}
          onGoToSavings={() => {
            setIsDetailOpen(false);
            setActiveTab('ahorro');
          }}
          onRequestEvaluation={() => handleOpenEvaluation(activeItem)}
          onClose={() => setIsDetailOpen(false)}
        />
      )}

      {/* Modal de depósito Bci Pass accesible directamente desde la ficha de detalle */}
      <DepositFlowModal
        isOpen={isDepositModalOpen}
        onClose={() => setIsDepositModalOpen(false)}
      />

      {/* ==================== 4. MODAL INTERACTIVO DE DESGLOSE DE COMPATIBILIDAD ==================== */}
      <MatchBreakdownModal
        item={breakdownTarget}
        archetype={archetype}
        onClose={() => setBreakdownTarget(null)}
      />

      {/* ==================== 5. MODAL DE SOLICITUD DE EVALUACIÓN HIPOTECARIA BCI ==================== */}
      <ModalDialog
        isOpen={Boolean(evaluationTarget)}
        onClose={() => {
          setEvaluationTarget(null);
          setSubmittedApplication(null);
        }}
        title="Evaluación hipotecaria Bci"
        subtitle="Simulación 100% digital · BciHome"
      >
        {evaluationTarget && !submittedApplication && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[var(--gray-light)] border border-[var(--border-header)] p-3 flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl bg-black overflow-hidden shrink-0 border border-white flex items-start justify-center">
                <img
                  src={evaluationTarget.property.image}
                  alt={evaluationTarget.property.title}
                  onError={(e) => handleImageError(e, evaluationTarget)}
                  className="w-full h-full object-contain object-top block bci-img-fade-bottom"
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="bci-micro font-bold text-[var(--blue-dark)] uppercase">
                  Propiedad seleccionada
                </span>
                <p className="bci-secondary font-bold text-[var(--gray-dark)] truncate">
                  {evaluationTarget.property.title}
                </p>
                <p className="bci-footnote text-[var(--gray-semidark)] truncate">
                  {evaluationTarget.property.commune} ·{' '}
                  {getDeveloper(evaluationTarget.property.developerId).name}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-header)] divide-y divide-[var(--gray-light)] text-xs">
              <div className="p-3 flex justify-between gap-2">
                <span className="text-[var(--gray-semidark)]">
                  Valor propiedad
                </span>
                <span className="font-bold text-[var(--gray-dark)] text-right">
                  {formatUF(evaluationTarget.property.priceUF)} (
                  {formatCLP(evaluationTarget.priceCLP)})
                </span>
              </div>
              <div className="p-3 flex justify-between gap-2 bg-[var(--green-20)]/45">
                <span className="text-[var(--green-dark)] font-semibold">
                  Pie validado en tu cuenta Bci
                </span>
                <span className="font-bold text-[var(--green-dark)] text-right">
                  {formatCLP(metrics.currentSavings)} (
                  {evaluationTarget.coveragePercent}%)
                </span>
              </div>
              <div className="p-3 flex justify-between gap-2">
                <span className="text-[var(--gray-semidark)]">
                  Pie requerido ({evaluationTarget.property.downPaymentPercent}%)
                </span>
                <span className="font-semibold text-[var(--gray-dark)] text-right">
                  {formatUF(evaluationTarget.property.downPaymentUF)} (
                  {formatCLP(evaluationTarget.downPaymentCLP)})
                </span>
              </div>
              <div className="p-3 flex justify-between gap-2">
                <span className="text-[var(--gray-semidark)]">
                  Monto estimado a financiar
                </span>
                <span className="font-bold text-[var(--blue-dark)] text-right">
                  {formatUF(
                    evaluationTarget.property.priceUF -
                      evaluationTarget.property.downPaymentUF
                  )}{' '}
                  (
                  {formatCLP(
                    (evaluationTarget.property.priceUF -
                      evaluationTarget.property.downPaymentUF) *
                      metrics.ufValueCLP
                  )}
                  )
                </span>
              </div>
              <div className="p-3 flex justify-between gap-2">
                <span className="text-[var(--gray-semidark)]">
                  Dividendo mensual estimado
                </span>
                <span className="font-bold text-[var(--gray-dark)] text-right">
                  {formatUF(evaluationTarget.property.estimatedDividendUF, 1)} (
                  {formatCLP(evaluationTarget.estimatedDividendCLP)}/mes)
                </span>
              </div>
            </div>

            <p className="bci-footnote text-[var(--gray-semidark)] bg-[var(--surface-page)] rounded-xl p-3 border border-[var(--border-card)]">
              Simulación demostrativa digital. No constituye preaprobación real.
            </p>

            <button
              type="button"
              onClick={handleConfirmEvaluation}
              className="bci-btn-primary w-full min-h-[48px] font-bold"
              autoFocus
            >
              <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Confirmar solicitud con Bci</span>
            </button>
          </div>
        )}

        {submittedApplication && (
          <div className="space-y-4 py-2 text-center">
            <div className="w-16 h-16 rounded-full bg-[var(--green-20)] text-[var(--green-dark)] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-[var(--gray-dark)]">
                Solicitud enviada a evaluación Bci
              </h3>
              <p className="text-xs text-[var(--gray-semidark)] leading-relaxed">
                Registramos tu solicitud demostrativa por{' '}
                <strong>{submittedApplication.propertyTitle}</strong> (
                {formatUF(submittedApplication.priceUF)}) con pie validado de{' '}
                <strong>
                  {formatCLP(submittedApplication.downPaymentAvailableCLP)}
                </strong>
                .
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--blue-20)]/45 border border-[var(--blue-40)] p-3.5 text-left text-xs space-y-1.5">
              <p className="font-bold text-[var(--blue-dark)] flex items-center gap-1.5">
                <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Siguiente paso con tu ejecutivo hipotecario Bci</span>
              </p>
              <p className="text-[var(--gray-dark)] leading-relaxed">
                Un ejecutivo hipotecario digital de Bci revisará tu historial de
                ahorro y te contactará para coordinar la pre-evaluación de tu
                crédito (sin trámites presenciales).
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setEvaluationTarget(null);
                setSubmittedApplication(null);
                setIsDetailOpen(false);
              }}
              className="bci-btn-primary w-full min-h-[48px] font-bold"
            >
              Volver al catálogo
            </button>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
