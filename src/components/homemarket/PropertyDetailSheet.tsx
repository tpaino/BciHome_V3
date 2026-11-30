import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bath,
  BedDouble,
  CheckCircle2,
  Heart,
  Landmark,
  Lock,
  MapPin,
  Maximize2,
  Plus,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useViewport } from '../../context/ViewportContext';
import { getDeveloper } from '../../data/developers';
import {
  ActiveTargetProperty,
  FinancialMetrics,
  HousingArchetype,
  ScoredProperty,
} from '../../types/app';
import {
  calculateArchetypeEstimatedUF,
  canRequestBciEvaluationForProperty,
  formatCLP,
  formatDurationYearsMonths,
  formatUF,
} from '../../utils/financialEngine';
import { OverlayScrollArea } from '../common/OverlayScrollArea';
import { PropertyImageGallery } from './PropertyImageGallery';

interface PropertyDetailSheetProps {
  item: ScoredProperty;
  archetype: HousingArchetype;
  activeTargetProperty: ActiveTargetProperty | null;
  metrics: FinancialMetrics;
  isLiked: boolean;
  photoIdx: number;
  onSelectPhoto: (idx: number) => void;
  onToggleLike: () => void;
  onOpenBreakdown: () => void;
  onSetAsGoal: () => void;
  onOpenDeposit: () => void;
  onGoToSavings: () => void;
  onRequestEvaluation: () => void;
  onClose: () => void;
}

export const PropertyDetailSheet: React.FC<PropertyDetailSheetProps> = ({
  item,
  archetype,
  activeTargetProperty,
  metrics,
  isLiked,
  photoIdx,
  onSelectPhoto,
  onToggleLike,
  onOpenBreakdown,
  onSetAsGoal,
  onOpenDeposit,
  onGoToSavings,
  onRequestEvaluation,
  onClose,
}) => {
  const { isDesktopWeb } = useViewport();
  const { property } = item;
  const developer = getDeveloper(property.developerId);

  const isAlreadyGoal =
    activeTargetProperty?.id === property.id ||
    archetype.targetPropertyId === property.id;
  const [justSetGoal, setJustSetGoal] = useState(false);

  const hasFullPieForThisProperty = canRequestBciEvaluationForProperty(
    metrics.currentSavings,
    item.downPaymentCLP,
    metrics.ufValueCLP
  );

  const hasDiscardedCriteria = item.matchBreakdown.some(
    (b) => b.importance === 'descartar' && b.matched
  );

  const comparison = useMemo(() => {
    const baselineUF =
      archetype.targetPropertyId === property.id
        ? calculateArchetypeEstimatedUF({
            ...archetype,
            customEstimatedPriceUF: null,
          }) || metrics.propertyEstimatedPriceUF
        : metrics.propertyEstimatedPriceUF;

    const baselineCLP = baselineUF * metrics.ufValueCLP;
    const baselinePiePct = metrics.downPaymentPercentage;
    const baselinePieUF = Math.round((baselineUF * baselinePiePct) / 100);
    const baselinePieCLP = baselinePieUF * metrics.ufValueCLP;

    const baselineRemainingCLP = Math.max(
      0,
      baselinePieCLP - metrics.currentSavings
    );
    const baselineMonths =
      baselinePieCLP <= 0
        ? null
        : baselineRemainingCLP <= 0
        ? 0
        : metrics.monthlySavingCapacity > 0
        ? Math.ceil(baselineRemainingCLP / metrics.monthlySavingCapacity)
        : null;

    const isFogaesEligible =
      (property.propertyType === 'departamento' ||
        property.propertyType === 'casa') &&
      property.priceUF <= 4500;

    const nowPieUF = property.downPaymentUF;
    const nowPieCLP = item.downPaymentCLP;
    const fogaesPieUF = Math.round(property.priceUF * 0.1);
    const fogaesPieCLP = fogaesPieUF * metrics.ufValueCLP;

    const diffPieUF = nowPieUF - baselinePieUF;
    const diffPieCLP = nowPieCLP - baselinePieCLP;

    const nowRemainingCLP = Math.max(0, nowPieCLP - metrics.currentSavings);
    const surplusCLP = Math.max(0, metrics.currentSavings - nowPieCLP);
    const surplusUF = Math.round(surplusCLP / metrics.ufValueCLP);

    const nowMonths =
      nowRemainingCLP <= 0
        ? 0
        : metrics.monthlySavingCapacity > 0
        ? Math.ceil(nowRemainingCLP / metrics.monthlySavingCapacity)
        : null;

    const monthsDelta =
      baselineMonths !== null && nowMonths !== null
        ? nowMonths - baselineMonths
        : null;

    return {
      baselineUF,
      baselineCLP,
      baselinePiePct,
      baselinePieUF,
      baselinePieCLP,
      baselineMonths,
      isFogaesEligible,
      nowPieUF,
      nowPieCLP,
      fogaesPieUF,
      fogaesPieCLP,
      diffPieUF,
      diffPieCLP,
      nowRemainingCLP,
      surplusCLP,
      surplusUF,
      nowMonths,
      monthsDelta,
    };
  }, [archetype, metrics, property, item.downPaymentCLP]);

  const operationalCostsUF = Math.max(35, Math.round(property.priceUF * 0.02));
  const operationalCostsCLP = operationalCostsUF * metrics.ufValueCLP;

  const matchBadgeClass = hasDiscardedCriteria
    ? 'bg-[var(--red-normal)] text-white border-[var(--red-dark)]'
    : item.matchScore >= 75
    ? 'bg-[var(--green-normal)] text-white border-[var(--green-dark)]'
    : 'bg-[var(--orange-normal)] text-white border-[var(--orange-dark)]';

  const handleSetGoalClick = () => {
    onSetAsGoal();
    setJustSetGoal(true);
  };

  const sheetContent = (
    <div
      role="region"
      aria-label={`Ficha detallada de ${property.title}`}
      onClick={isDesktopWeb ? (e) => e.stopPropagation() : undefined}
      className={
        isDesktopWeb
          ? 'w-full max-w-4xl max-h-[88dvh] bg-[var(--surface-page)] text-[var(--gray-dark)] rounded-2xl border border-[var(--border-card)] shadow-2xl flex flex-col overflow-hidden bci-sheet-enter'
          : 'inset-0 z-30 bg-[var(--surface-page)] text-[var(--gray-dark)] flex flex-col overflow-hidden bci-sheet-enter'
      }
      style={isDesktopWeb ? undefined : { position: 'absolute' }}
    >
      {/* CABECERA FIJA SUPERIOR */}
      <div
        className={`${
          isDesktopWeb ? 'px-6 py-3.5' : 'px-3.5 py-2.5'
        } border-b border-[var(--border-header)] flex items-center justify-between gap-2 shrink-0 bg-white`}
      >
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] px-3.5 rounded-full bg-[var(--surface-page)] border border-[var(--border-card)] hover:bg-white bci-footnote font-bold text-[var(--gray-dark)] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          {isDesktopWeb ? (
            <>
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Cerrar</span>
            </>
          ) : (
            <>
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Volver</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={onOpenBreakdown}
            aria-label={`${item.matchScore}% compatible. Toca para ver el desglose`}
            className={`min-h-[38px] px-3 py-1 rounded-full border bci-micro font-bold inline-flex items-center gap-1 transition-transform active:scale-95 cursor-pointer truncate ${matchBadgeClass}`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.matchScore}% compatible</span>
          </button>

          <button
            type="button"
            onClick={onToggleLike}
            aria-pressed={isLiked}
            aria-label={isLiked ? 'Quitar Me Gusta' : 'Dar Me Gusta'}
            className={`min-h-[38px] px-3 rounded-full border inline-flex items-center gap-1.5 shrink-0 bci-micro font-bold transition-colors cursor-pointer ${
              isLiked
                ? 'bg-[#ED0C19] border-[#B50914] text-white'
                : 'bg-[var(--surface-page)] border-[var(--border-card)] text-[var(--gray-dark)] hover:bg-white'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span>Me Gusta</span>
          </button>
        </div>
      </div>

      {/* CONTENIDO SCROLLEABLE CON SCROLLBAR SUPERPUESTO (2 COLUMNAS EN WEB DESKTOP / 1 COLUMNA EN IPHONE) */}
      <OverlayScrollArea
        className="flex-1 min-h-0"
        contentClassName={
          isDesktopWeb
            ? 'p-6 grid grid-cols-12 gap-6 items-start'
            : 'px-4 pt-3.5 pb-6 space-y-4'
        }
      >
        <div className={isDesktopWeb ? 'col-span-6 space-y-4' : 'space-y-4'}>
        {/* Galería interactiva 9:16 sobre fondo negro sin recortes + miniaturas por ambiente */}
        <PropertyImageGallery
          property={property}
          activeIndex={photoIdx}
          onChangeIndex={onSelectPhoto}
          variant="detail"
          containerClassName={
            isDesktopWeb
              ? 'max-h-[75vh] aspect-[9/16] mx-auto rounded-2xl border border-[var(--border-card)]'
              : 'w-full aspect-[9/16] max-h-[62dvh] mx-auto rounded-2xl border border-[var(--border-card)]'
          }
          showThumbnails
          prioritizeImage
        />

        {/* Aviso rojo si incluye criterio descartado */}
        {hasDiscardedCriteria && (
          <div className="rounded-2xl bg-[var(--red-20)] border border-[var(--red-normal)] p-3 flex items-start gap-2.5">
            <AlertTriangle
              className="w-5 h-5 text-[var(--red-dark)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="bci-footnote">
              <p className="font-bold text-[var(--red-dark)]">
                Incluye criterio descartado
              </p>
              <p className="text-[var(--gray-dark)]">
                Toca el puntaje arriba para revisar el detalle.
              </p>
            </div>
          </div>
        )}

        {/* Encabezado + Inmobiliaria */}
        <div className="bci-card rounded-3xl p-4 space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bci-micro font-bold bg-[var(--blue-normal)] text-white capitalize">
              {property.propertyType}
            </span>
            <span className="bci-footnote font-bold text-[var(--gray-semidark)] inline-flex items-center gap-1">
              <MapPin
                className="w-4 h-4 text-[var(--blue-normal)] shrink-0"
                aria-hidden="true"
              />
              {property.commune} · {property.neighborhood}
            </span>
          </div>

          <h1 className="bci-subtitle font-extrabold text-[var(--gray-dark)]">
            {property.title}
          </h1>

          <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)]">
            <div
              className="w-9 h-9 rounded-full bg-[var(--blue-normal)] text-white flex items-center justify-center bci-micro font-bold shrink-0"
              aria-hidden="true"
            >
              {developer.initials}
            </div>
            <div className="min-w-0 flex-1">
              <span className="bci-micro text-[var(--gray-semidark)] font-semibold block">
                Inmobiliaria
              </span>
              <span className="bci-footnote font-bold text-[var(--gray-dark)] truncate block">
                {developer.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 bci-footnote text-[var(--gray-dark)] font-bold bg-[var(--surface-page)] border border-[var(--border-card)] rounded-xl px-3 py-2 flex-wrap">
            {property.propertyType !== 'terreno' &&
              (property.bedrooms > 0 || property.bathrooms > 0) && (
                <>
                  <span className="inline-flex items-center gap-1">
                    <BedDouble
                      className="w-4 h-4 text-[var(--blue-normal)]"
                      aria-hidden="true"
                    />
                    {property.bedrooms}D
                  </span>
                  <span className="text-[var(--gray-neutral)]">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Bath
                      className="w-4 h-4 text-[var(--blue-normal)]"
                      aria-hidden="true"
                    />
                    {property.bathrooms}B
                  </span>
                  <span className="text-[var(--gray-neutral)]">·</span>
                </>
              )}
            <span className="inline-flex items-center gap-1">
              <Maximize2
                className="w-4 h-4 text-[var(--blue-normal)]"
                aria-hidden="true"
              />
              {property.surface.toLocaleString('es-CL')} m²
            </span>
          </div>

          <p className="bci-footnote text-[var(--gray-semidark)] line-clamp-3">
            {property.description}
          </p>
        </div>

        {/* Equipamiento (en columna izquierda en Desktop Web) */}
        {isDesktopWeb && (
          <section
            aria-label="Equipamiento y conectividad"
            className="space-y-2"
          >
            <h2 className="bci-secondary font-bold text-[var(--gray-dark)]">
              Equipamiento y conectividad
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {[...property.features, ...property.connectivity].map(
                (feat, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 rounded-full bg-white border border-[var(--border-card)] bci-micro font-bold text-[var(--gray-dark)]"
                  >
                    {feat}
                  </span>
                )
              )}
            </div>
          </section>
        )}
        </div>

        {/* Columna derecha en Desktop Web: Antes vs. Ahora + Métricas financieras */}
        <div className={isDesktopWeb ? 'col-span-6 space-y-4' : 'space-y-4'}>
        {/* 1. TARJETA COMPARATIVA: ANTES VS. AHORA */}
        <section
          aria-label="Comparativa Antes versus Ahora en tu plan"
          className="bci-card rounded-3xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="bci-body font-bold text-[var(--gray-dark)]">
              Antes vs. Ahora
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-full bci-micro font-bold shrink-0 ${
                comparison.isFogaesEligible
                  ? 'bg-[var(--green-normal)] text-white'
                  : 'bg-[var(--surface-page)] border border-[var(--border-card)] text-[var(--gray-dark)]'
              }`}
            >
              {comparison.isFogaesEligible ? '10% FOGAES' : 'Pie 20%'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3 space-y-2">
              <span className="inline-block bci-micro font-bold text-[var(--gray-dark)]">
                Antes
              </span>
              <div>
                <span className="bci-micro text-[var(--gray-semidark)] block">
                  Valor est.
                </span>
                <span className="bci-secondary font-extrabold text-[var(--gray-dark)] block">
                  {comparison.baselineUF > 0
                    ? formatUF(comparison.baselineUF)
                    : '—'}
                </span>
              </div>
              <div className="pt-1.5 border-t border-[var(--border-card)]">
                <span className="bci-micro text-[var(--gray-semidark)] block">
                  Pie ({comparison.baselinePiePct}%)
                </span>
                <span className="bci-footnote font-bold text-[var(--gray-dark)] block">
                  {comparison.baselineUF > 0
                    ? formatUF(comparison.baselinePieUF)
                    : '—'}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-white border-2 border-[var(--green-normal)] p-3 space-y-2">
              <span className="inline-block bci-micro font-bold text-[var(--green-dark)]">
                Ahora
              </span>
              <div>
                <span className="bci-micro text-[var(--gray-semidark)] block">
                  Valor real
                </span>
                <span className="bci-secondary font-extrabold text-[var(--gray-dark)] block">
                  {formatUF(property.priceUF)}
                </span>
              </div>
              <div className="pt-1.5 border-t border-[var(--border-card)]">
                <span className="bci-micro text-[var(--green-dark)] font-bold block">
                  Pie ({property.downPaymentPercent}%)
                </span>
                <span className="bci-footnote font-extrabold text-[var(--green-dark)] block">
                  {formatUF(comparison.nowPieUF)}
                </span>
              </div>
            </div>
          </div>

          {comparison.isFogaesEligible && (
            <div className="rounded-xl bg-[var(--green-20)] border border-[var(--green-normal)] px-3 py-2 bci-micro text-[var(--green-dark)] font-semibold">
              <strong>10% FOGAES:</strong> tu pie bajaría a{' '}
              <strong>{formatUF(comparison.fogaesPieUF)}</strong> (
              {formatCLP(comparison.fogaesPieCLP)}).
            </div>
          )}

          <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3 space-y-1 bci-footnote">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[var(--gray-dark)]">
                Impacto en tu plan
              </span>
              <span className="bci-micro font-bold text-[var(--blue-dark)]">
                {item.coveragePercent}% cubierto
              </span>
            </div>

            {comparison.surplusCLP > 0 ? (
              <p className="font-bold text-[var(--green-dark)]">
                Te sobran {formatUF(comparison.surplusUF)} (
                {formatCLP(comparison.surplusCLP)}) de pie.
              </p>
            ) : comparison.nowRemainingCLP === 0 ? (
              <p className="font-bold text-[var(--green-dark)]">
                Pie 100% cubierto hoy.
              </p>
            ) : (
              <p className="text-[var(--gray-dark)]">
                Faltan <strong>{formatCLP(comparison.nowRemainingCLP)}</strong> ·{' '}
                <strong>
                  {comparison.nowMonths !== null
                    ? formatDurationYearsMonths(comparison.nowMonths)
                    : 'Ajusta tu ahorro'}
                </strong>
              </p>
            )}

            {comparison.baselineUF > 0 && comparison.monthsDelta !== null && (
              <p className="bci-micro text-[var(--gray-semidark)] font-semibold">
                {comparison.monthsDelta === 0
                  ? 'Mismo plazo que tu plan inicial'
                  : comparison.monthsDelta > 0
                  ? `+${comparison.monthsDelta} meses frente a tu plan inicial`
                  : `${comparison.monthsDelta} meses frente a tu plan inicial`}
              </p>
            )}
          </div>

          {isAlreadyGoal || justSetGoal ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-[var(--green-20)] border border-[var(--green-normal)] px-3.5 py-2.5 flex items-center justify-between gap-2 bci-footnote"
            >
              <span className="font-bold text-[var(--green-dark)] flex items-center gap-1.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Meta activa en Detalle y Mi ahorro</span>
              </span>
              <button
                type="button"
                onClick={onGoToSavings}
                className="shrink-0 bci-micro font-bold text-[var(--green-dark)] underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>Ver</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSetGoalClick}
              className="w-full min-h-[46px] rounded-full bg-white border-2 border-[var(--blue-normal)] text-[var(--blue-dark)] hover:bg-[var(--blue-20)] bci-footnote font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Fijar esta propiedad como mi meta</span>
            </button>
          )}
        </section>

        {/* 2. MÉTRICAS FINANCIERAS (SIN ARRIENDO) */}
        <section aria-label="Métricas financieras" className="space-y-2.5">
          <h2 className="bci-body font-bold text-[var(--gray-dark)]">
            Métricas financieras
          </h2>

          <div className="bci-card rounded-2xl p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="bci-footnote font-bold text-[var(--gray-dark)] block">
                Dividendo estimado
              </span>
              <span className="bci-micro text-[var(--gray-semidark)] font-semibold">
                Referencial a 30 años ({100 - property.downPaymentPercent}% financiado)
              </span>
            </div>
            <div className="text-right shrink-0">
              <span className="bci-body font-extrabold text-[var(--gray-dark)] block">
                {formatCLP(item.estimatedDividendCLP)}
              </span>
              <span className="bci-micro text-[var(--gray-semidark)] font-semibold">
                {formatUF(property.estimatedDividendUF, 1)} / mes
              </span>
            </div>
          </div>

          <div className="bci-card rounded-2xl p-3.5 flex items-center justify-between gap-2 bci-footnote">
            <div className="min-w-0">
              <span className="font-bold text-[var(--gray-dark)] block">
                Gastos operacionales (~2%)
              </span>
              <span className="bci-micro text-[var(--gray-semidark)]">
                Tasación, notaría y CBR
              </span>
            </div>
            <div className="text-right shrink-0">
              <span className="font-extrabold text-[var(--gray-dark)] block">
                {formatUF(operationalCostsUF)}
              </span>
              <span className="bci-micro text-[var(--gray-semidark)] font-semibold">
                {formatCLP(operationalCostsCLP)}
              </span>
            </div>
          </div>
        </section>

        {/* Equipamiento (solo en vista móvil; en Web va en columna izquierda) */}
        {!isDesktopWeb && (
          <section aria-label="Equipamiento y conectividad" className="space-y-2">
            <h2 className="bci-secondary font-bold text-[var(--gray-dark)]">
              Equipamiento
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {[...property.features, ...property.connectivity].map((feat, i) => (
                <span
                  key={i}
                  className="px-3 py-1 rounded-full bg-white border border-[var(--border-card)] bci-micro font-bold text-[var(--gray-dark)]"
                >
                  {feat}
                </span>
              ))}
            </div>
          </section>
        )}
        </div>
      </OverlayScrollArea>

      {/* 3. STICKY BOTTOM BAR CON REGLA ESTRICTA DEL 100% DEL PIE Y MARGEN INFERIOR GENEROSO */}
      <div
        className={`shrink-0 bg-white border-t border-[var(--border-header)] ${
          isDesktopWeb
            ? 'px-6 pt-4 pb-6'
            : 'px-4 pt-3.5 pb-6 space-y-2'
        }`}
      >
        {hasFullPieForThisProperty ? (
          <button
            type="button"
            onClick={onRequestEvaluation}
            className="bci-btn-primary w-full"
          >
            <Landmark className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Solicitar evaluación Bci</span>
          </button>
        ) : isDesktopWeb ? (
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="bci-footnote font-bold text-[var(--gray-dark)]">
                Faltan{' '}
                <strong className="text-[var(--blue-dark)]">
                  {formatUF(
                    Math.ceil(comparison.nowRemainingCLP / metrics.ufValueCLP)
                  )}{' '}
                  ({formatCLP(comparison.nowRemainingCLP)})
                </strong>
                {comparison.nowMonths !== null && (
                  <> · ~{formatDurationYearsMonths(comparison.nowMonths)}</>
                )}
              </p>
              <p className="bci-micro text-[var(--gray-semidark)] flex items-center gap-1 font-semibold">
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Evaluación Bci disponible al 100% del pie.</span>
              </p>
            </div>

            {isAlreadyGoal || justSetGoal ? (
              <div className="flex items-center gap-2 shrink-0">
                <div className="min-h-[48px] px-4 rounded-full bg-[var(--green-20)] border border-[var(--green-normal)] text-[var(--green-dark)] bci-footnote font-bold inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Tu meta actual</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenDeposit}
                  className="min-h-[48px] px-5 rounded-full bg-[var(--green-normal)] hover:bg-[var(--green-dark)] text-white bci-body font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Depositar</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSetGoalClick}
                className="bci-btn-login px-6 shrink-0"
              >
                <Target className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Establecer esta propiedad como mi meta</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="bci-micro font-bold text-[var(--gray-dark)] text-center">
              Faltan{' '}
              <strong className="text-[var(--blue-dark)]">
                {formatUF(
                  Math.ceil(comparison.nowRemainingCLP / metrics.ufValueCLP)
                )}{' '}
                ({formatCLP(comparison.nowRemainingCLP)})
              </strong>
              {comparison.nowMonths !== null && (
                <> · ~{formatDurationYearsMonths(comparison.nowMonths)}</>
              )}
            </p>

            {isAlreadyGoal || justSetGoal ? (
              <div className="flex items-center gap-2">
                <div className="flex-1 min-h-[48px] px-3 rounded-full bg-[var(--green-20)] border border-[var(--green-normal)] text-[var(--green-dark)] bci-footnote font-bold inline-flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">Tu meta actual</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenDeposit}
                  className="shrink-0 min-h-[48px] px-5 rounded-full bg-[var(--green-normal)] hover:bg-[var(--green-dark)] text-white bci-body font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Depositar</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSetGoalClick}
                className="bci-btn-login w-full"
              >
                <Target className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Establecer como mi meta</span>
              </button>
            )}

            <p className="bci-micro text-[var(--gray-semidark)] text-center flex items-center justify-center gap-1 font-semibold">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Evaluación Bci disponible al 100% del pie.</span>
            </p>
          </>
        )}
      </div>
    </div>
  );

  if (isDesktopWeb) {
    return (
      <div
        role="presentation"
        onClick={onClose}
        className="fixed inset-0 w-screen min-h-lvh h-dvh z-40 bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-6"
      >
        {sheetContent}
      </div>
    );
  }

  return sheetContent;
};
