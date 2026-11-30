import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Edit3,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewport } from '../../context/ViewportContext';
import { findChileLocationByName } from '../../data/chileLocations';
import { getFallbackImage } from '../../data/mockProperties';
import { PreferenceImportance } from '../../types/app';
import {
  buildArchetypeSummaryText,
  formatCLP,
  formatDurationYearsMonths,
  formatUF,
  normalizePreferenceImportance,
} from '../../utils/financialEngine';
import { ActivePropertyHero } from '../common/ActivePropertyHero';
import { OverlayScrollArea } from '../common/OverlayScrollArea';
import { ArchetypeWizard } from './ArchetypeWizard';
import { IdealHomeScene, isGraphablePreference } from './IdealHomeScene';

function getBadgeForImportance(imp: PreferenceImportance): {
  label: string;
  className: string;
} {
  switch (imp) {
    case 'ideal':
      return {
        label: 'Ideal',
        className:
          'bg-[var(--orange-normal)] text-white border-[var(--orange-dark)]',
      };
    case 'opcional':
      return {
        label: 'Opcional',
        className:
          'bg-[var(--blue-normal)] text-white border-[var(--blue-dark)]',
      };
    case 'descartar':
      return {
        label: 'Descartar',
        className: 'bg-[var(--red-normal)] text-white border-[var(--red-dark)]',
      };
    default:
      return {
        label: 'Neutro',
        className:
          'bg-[var(--surface-page)] text-[var(--gray-dark)] border-[var(--border-card)]',
      };
  }
}

export const MyHomeTab: React.FC = () => {
  const { isDesktopWeb } = useViewport();
  const {
    archetype,
    activeTargetProperty,
    clearActiveTargetProperty,
    metrics,
    compatibleProperties,
    setActiveTab,
  } = useApp();

  const [isEditingWizard, setIsEditingWizard] = useState(!archetype.isSaved);
  const [wizardStartStep, setWizardStartStep] = useState<number>(1);

  const earlyPreviewItems = useMemo(
    () => compatibleProperties.slice(0, 2),
    [compatibleProperties]
  );

  const allPreferences = useMemo(
    () =>
      archetype.tags
        .filter((t) => normalizePreferenceImportance(t.priority) !== 'none')
        .filter(
          (t) =>
            !(
              t.id === 'ubicacion-región-metropolitana' &&
              archetype.communes.length > 0
            )
        ),
    [archetype.tags, archetype.communes.length]
  );

  const handleOpenStep = (stepNumber: 1 | 2 | 3) => {
    setWizardStartStep(stepNumber);
    setIsEditingWizard(true);
  };

  const handleFinishWizard = () => {
    setIsEditingWizard(false);
    setActiveTab('ahorro');
  };

  if (isEditingWizard || !archetype.isSaved) {
    return (
      <ArchetypeWizard
        initialStep={wizardStartStep}
        onFinish={handleFinishWizard}
        onCancel={
          archetype.isSaved ? () => setIsEditingWizard(false) : undefined
        }
      />
    );
  }

  const preferencesDetailsAccordion = (
    <details className="bci-disclosure bci-card rounded-2xl">
      <summary className="min-h-[44px] px-3.5 py-2.5 flex items-center gap-2 bci-footnote font-bold text-[var(--gray-dark)] select-none">
        <ChevronDown
          className="bci-disclosure-chevron w-4 h-4 text-[var(--gray-dark)] shrink-0"
          aria-hidden="true"
        />
        <span>Ver más · Todas mis preferencias ({allPreferences.length})</span>
      </summary>

      <OverlayScrollArea
        className="border-t border-[var(--border-card)] max-h-[260px]"
        contentClassName="px-3 pb-3 pt-2 space-y-1.5"
      >
        {allPreferences.length === 0 ? (
          <p className="bci-footnote text-[var(--gray-semidark)]">
            Sin preferencias adicionales aún.
          </p>
        ) : (
          <ul role="list" className="space-y-1.5 m-0 p-0 list-none">
            {allPreferences.map((tag) => {
              const imp = normalizePreferenceImportance(tag.priority);
              const badge = getBadgeForImportance(imp);
              const locMeta =
                tag.category === 'ubicacion'
                  ? findChileLocationByName(tag.label)
                  : undefined;
              const isInteriorExtra =
                tag.category === 'interior' &&
                !tag.label.toLowerCase().includes('dormitorio') &&
                !tag.label.toLowerCase().includes('baño');
              const isExtraGraphic =
                tag.category !== 'tipo' &&
                tag.category !== 'ubicacion' &&
                isGraphablePreference(tag.label);
              return (
                <li
                  key={tag.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-page)] px-3 py-2 border border-[var(--border-card)]"
                >
                  <div className="min-w-0">
                    {locMeta && (
                      <span className="block bci-micro uppercase font-bold text-[var(--gray-semidark)]">
                        {locMeta.kind}
                      </span>
                    )}
                    {tag.isCustom && (
                      <span className="block bci-micro uppercase font-bold text-[var(--orange-dark)]">
                        Personalizada
                      </span>
                    )}
                    {!locMeta && !tag.isCustom && isInteriorExtra && (
                      <span className="block bci-micro uppercase font-bold text-[var(--gray-semidark)]">
                        Interior
                      </span>
                    )}
                    {!locMeta && !tag.isCustom && isExtraGraphic && (
                      <span className="block bci-micro uppercase font-bold text-[var(--blue-dark)]">
                        En ilustración
                      </span>
                    )}
                    <span className="bci-footnote font-bold text-[var(--gray-dark)] truncate block">
                      {tag.label}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-full border bci-micro font-bold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </OverlayScrollArea>
    </details>
  );

  if (isDesktopWeb) {
    return (
      <div className="w-full min-h-[calc(100dvh-95px)] bg-[var(--surface-page)] py-8 px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-12 gap-8 items-start">
          {/* Columna izquierda sticky (5 cols): Escena / Propiedad meta + Ver más */}
          <aside className="col-span-5 sticky top-[112px] space-y-4">
            <div className="bci-card rounded-3xl overflow-hidden">
              {activeTargetProperty ? (
                <ActivePropertyHero
                  property={activeTargetProperty}
                  onReturnToArchetype={clearActiveTargetProperty}
                />
              ) : (
                <IdealHomeScene archetype={archetype} className="!h-[220px]" />
              )}

              <div className="p-4 bg-white border-t border-[var(--border-card)] grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3">
                  <span className="bci-micro text-[var(--gray-semidark)] font-bold block">
                    {activeTargetProperty ? 'Meta activa' : 'Valor estimado'}
                  </span>
                  <span className="bci-subtitle font-extrabold text-[var(--gray-dark)] block mt-0.5">
                    {formatUF(metrics.propertyEstimatedPriceUF)}
                  </span>
                  <span className="bci-micro text-[var(--gray-semidark)] font-semibold">
                    {formatCLP(metrics.propertyEstimatedPriceCLP)}
                  </span>
                </div>

                <div className="rounded-2xl bg-[var(--green-20)]/55 border border-[var(--green-normal)] p-3">
                  <span className="bci-micro text-[var(--green-dark)] font-bold block">
                    Pie ({metrics.downPaymentPercentage}%)
                  </span>
                  <span className="bci-subtitle font-extrabold text-[var(--green-dark)] block mt-0.5">
                    {formatUF(metrics.downPaymentTargetUF)}
                  </span>
                  <span className="bci-micro font-bold text-[var(--gray-dark)] block">
                    {formatCLP(metrics.downPaymentTargetCLP)}
                    {metrics.estimatedMonthsRemaining !== null
                      ? metrics.estimatedMonthsRemaining === 0
                        ? ' · Listo'
                        : ` · ~${formatDurationYearsMonths(
                            metrics.estimatedMonthsRemaining
                          )}`
                      : ''}
                  </span>
                </div>
              </div>
            </div>

            {preferencesDetailsAccordion}
          </aside>

          {/* Columna derecha (7 cols): Resumen + 3 accesos de edición directa + afines */}
          <div className="col-span-7 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 bci-micro font-bold text-white bg-[var(--green-normal)] px-3 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hogar ideal listo</span>
                </span>
                <h1 className="bci-title-section text-[var(--gray-dark)] mt-1">
                  Tu hogar ideal
                </h1>
              </div>

              <button
                type="button"
                onClick={() => handleOpenStep(1)}
                className="bci-footnote font-bold text-[var(--blue-dark)] bg-white border border-[var(--blue-normal)] hover:bg-[var(--blue-20)] rounded-full flex items-center gap-1.5 min-h-[42px] px-4 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" aria-hidden="true" />
                <span>Editar arquetipo</span>
              </button>
            </div>

            <div className="bci-card rounded-3xl p-6 space-y-4">
              <p className="bci-body font-semibold text-[var(--gray-dark)]">
                {buildArchetypeSummaryText(archetype)}
              </p>

              {/* 3 botones directos para editar cada paso */}
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => handleOpenStep(1)}
                  className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] hover:border-[var(--blue-normal)] p-3.5 text-left transition-colors cursor-pointer space-y-1"
                >
                  <span className="bci-micro text-[var(--gray-semidark)] font-bold block">
                    Paso 1 · Vivienda
                  </span>
                  <span className="bci-secondary font-bold capitalize text-[var(--gray-dark)] block truncate">
                    {archetype.propertyType || 'Sin definir'}
                    {(archetype.propertyType === 'departamento' ||
                      archetype.propertyType === 'casa') &&
                      ` · ${archetype.bedrooms ?? 2}D/${archetype.bathrooms ?? 2}B`}
                  </span>
                  <span className="bci-micro font-bold text-[var(--blue-dark)] block pt-0.5">
                    Editar →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenStep(2)}
                  className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] hover:border-[var(--blue-normal)] p-3.5 text-left transition-colors cursor-pointer space-y-1"
                >
                  <span className="bci-micro text-[var(--gray-semidark)] font-bold block">
                    Paso 2 · Sectores
                  </span>
                  <span className="bci-secondary font-bold text-[var(--gray-dark)] block truncate">
                    {archetype.communes.join(', ') ||
                      archetype.region ||
                      'Sin sectores'}
                  </span>
                  <span className="bci-micro font-bold text-[var(--blue-dark)] block pt-0.5">
                    Editar →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenStep(3)}
                  className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] hover:border-[var(--blue-normal)] p-3.5 text-left transition-colors cursor-pointer space-y-1"
                >
                  <span className="bci-micro text-[var(--gray-semidark)] font-bold block">
                    Paso 3 · Extras
                  </span>
                  <span className="bci-secondary font-bold text-[var(--gray-dark)] block">
                    {
                      archetype.tags.filter(
                        (t) =>
                          t.category !== 'tipo' &&
                          t.category !== 'ubicacion' &&
                          !t.label.toLowerCase().includes('dormitorio') &&
                          !t.label.toLowerCase().includes('baño')
                      ).length
                    }{' '}
                    preferencias
                  </span>
                  <span className="bci-micro font-bold text-[var(--blue-dark)] block pt-0.5">
                    Editar →
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('ahorro')}
                className="bci-btn-primary w-full min-h-[52px]"
              >
                <span>Ir a Mi ahorro</span>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {earlyPreviewItems.length > 0 && (
              <div className="space-y-3">
                <h2 className="bci-body font-bold text-[var(--gray-dark)]">
                  Propiedades más afines
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  {earlyPreviewItems.map(({ property, matchScore }) => (
                    <div
                      key={property.id}
                      className="bci-card rounded-2xl p-3.5 flex items-center gap-3"
                    >
                      <div className="w-16 h-20 rounded-xl bg-black overflow-hidden shrink-0 border border-[var(--border-card)] flex items-start justify-center">
                        <img
                          src={property.image}
                          alt={property.title}
                          loading="lazy"
                          onError={(e) => {
                            if (e.currentTarget.dataset.fallbackApplied === '1') return;
                            e.currentTarget.dataset.fallbackApplied = '1';
                            e.currentTarget.src = getFallbackImage(property);
                          }}
                          className="w-full h-full object-contain object-top block bci-img-fade-bottom"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="bci-footnote font-bold text-[var(--gray-dark)] truncate">
                            {property.title}
                          </p>
                          <span className="bci-micro font-bold px-2 py-0.5 rounded-full bg-[var(--green-normal)] text-white shrink-0">
                            {matchScore}%
                          </span>
                        </div>
                        <p className="bci-footnote text-[var(--gray-semidark)] truncate mt-0.5">
                          {property.commune} · {formatUF(property.priceUF)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[var(--surface-page)]">
      {/* BLOQUE SUPERIOR FIJO */}
      <div className="shrink-0 bg-white z-20">
        {activeTargetProperty ? (
          <ActivePropertyHero
            property={activeTargetProperty}
            onReturnToArchetype={clearActiveTargetProperty}
          />
        ) : (
          <IdealHomeScene archetype={archetype} />
        )}

        <div className="py-2 px-3.5 bg-white border-y border-[var(--border-card)] flex items-center justify-between gap-2 bci-micro">
          <div className="min-w-0 truncate">
            <span className="text-[var(--gray-semidark)] font-semibold">
              {activeTargetProperty ? 'Meta: ' : 'Valor: '}
            </span>
            <span className="font-extrabold text-[var(--gray-dark)]">
              {formatUF(metrics.propertyEstimatedPriceUF)}
            </span>
          </div>
          <div className="shrink-0 whitespace-nowrap font-bold text-[var(--green-dark)]">
            Pie: {formatUF(metrics.downPaymentTargetUF)}
            {metrics.estimatedMonthsRemaining !== null && (
              <span className="text-[var(--gray-dark)]">
                {' · '}
                {metrics.estimatedMonthsRemaining === 0
                  ? 'Listo'
                  : `~${formatDurationYearsMonths(
                      metrics.estimatedMonthsRemaining
                    )}`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ÁREA SCROLLEABLE */}
      <OverlayScrollArea
        className="flex-1 min-h-0"
        contentClassName="px-4 pt-4 pb-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 bci-micro font-bold text-white bg-[var(--green-normal)] px-3 py-0.5 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hogar ideal listo</span>
            </span>
            <h1 className="bci-title-section text-[var(--gray-dark)] mt-1">
              Tu hogar ideal
            </h1>
          </div>

          <button
            type="button"
            onClick={() => handleOpenStep(1)}
            className="bci-footnote font-bold text-[var(--blue-dark)] bg-white border border-[var(--blue-normal)] hover:bg-[var(--blue-20)] rounded-full flex items-center gap-1 min-h-[40px] px-3 cursor-pointer"
          >
            <Edit3 className="w-4 h-4" aria-hidden="true" />
            <span>Editar</span>
          </button>
        </div>

        {/* Tarjeta resumen */}
        <div className="bci-card rounded-3xl p-4 space-y-3.5">
          <p className="bci-secondary font-semibold text-[var(--gray-dark)]">
            {buildArchetypeSummaryText(archetype)}
          </p>

          <div className="rounded-2xl bg-[var(--surface-page)] p-3 grid grid-cols-2 gap-3 border border-[var(--border-card)]">
            <div>
              <span className="bci-micro text-[var(--gray-semidark)] font-bold block">
                Valor estimado
              </span>
              <span className="bci-subtitle font-extrabold text-[var(--gray-dark)] block">
                {formatUF(metrics.propertyEstimatedPriceUF)}
              </span>
              <span className="bci-footnote text-[var(--gray-semidark)] font-semibold">
                {formatCLP(metrics.propertyEstimatedPriceCLP)}
              </span>
            </div>

            <div className="border-l border-[var(--border-card)] pl-3">
              <span className="bci-micro text-[var(--green-dark)] font-bold block">
                Pie ({metrics.downPaymentPercentage}%)
              </span>
              <span className="bci-subtitle font-extrabold text-[var(--green-dark)] block">
                {formatUF(metrics.downPaymentTargetUF)}
              </span>
              <span className="bci-footnote font-bold text-[var(--gray-dark)]">
                {formatCLP(metrics.downPaymentTargetCLP)}
              </span>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-card)] border-t border-[var(--border-card)]">
            <div className="flex items-center justify-between py-2.5 gap-2">
              <div className="min-w-0">
                <span className="bci-micro text-[var(--gray-semidark)] font-bold block">
                  Paso 1 · Vivienda
                </span>
                <span className="bci-secondary font-bold capitalize text-[var(--gray-dark)] block truncate">
                  {archetype.propertyType || 'Sin definir'}
                  {(archetype.propertyType === 'departamento' ||
                    archetype.propertyType === 'casa') &&
                    ` · ${archetype.bedrooms ?? 2}D / ${archetype.bathrooms ?? 2}B`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleOpenStep(1)}
                className="bci-footnote font-bold text-[var(--blue-dark)] hover:underline min-h-[44px] px-2 flex items-center cursor-pointer shrink-0"
              >
                Editar
              </button>
            </div>

            <div className="flex items-center justify-between py-2.5 gap-2">
              <div className="min-w-0">
                <span className="bci-micro text-[var(--gray-semidark)] font-bold block">
                  Paso 2 · Sectores
                </span>
                <span className="bci-secondary font-bold text-[var(--gray-dark)] block truncate">
                  {archetype.communes.join(', ') ||
                    archetype.region ||
                    'Sin sectores'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleOpenStep(2)}
                className="bci-footnote font-bold text-[var(--blue-dark)] hover:underline min-h-[44px] px-2 flex items-center shrink-0 cursor-pointer"
              >
                Editar
              </button>
            </div>

            <div className="flex items-center justify-between py-2.5 gap-2">
              <div className="min-w-0">
                <span className="bci-micro text-[var(--gray-semidark)] font-bold block">
                  Paso 3 · Extras
                </span>
                <span className="bci-secondary font-bold text-[var(--gray-dark)]">
                  {
                    archetype.tags.filter(
                      (t) =>
                        t.category !== 'tipo' &&
                        t.category !== 'ubicacion' &&
                        !t.label.toLowerCase().includes('dormitorio') &&
                        !t.label.toLowerCase().includes('baño')
                    ).length
                  }{' '}
                  preferencias
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleOpenStep(3)}
                className="bci-footnote font-bold text-[var(--blue-dark)] hover:underline min-h-[44px] px-2 flex items-center cursor-pointer shrink-0"
              >
                Editar
              </button>
            </div>
          </div>

          {preferencesDetailsAccordion}

          <button
            type="button"
            onClick={() => setActiveTab('ahorro')}
            className="bci-btn-primary w-full"
          >
            <span>Ir a Mi ahorro</span>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {earlyPreviewItems.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <h2 className="bci-secondary font-bold text-[var(--gray-dark)]">
              Propiedades más afines
            </h2>
            <div className="space-y-2.5">
              {earlyPreviewItems.map(({ property, matchScore }) => (
                <div
                  key={property.id}
                  className="bci-card rounded-2xl p-3 flex items-center gap-3"
                >
                  <div className="w-14 h-18 rounded-xl bg-black overflow-hidden shrink-0 border border-[var(--border-card)] flex items-start justify-center">
                    <img
                      src={property.image}
                      alt={property.title}
                      loading="lazy"
                      onError={(e) => {
                        if (e.currentTarget.dataset.fallbackApplied === '1') return;
                        e.currentTarget.dataset.fallbackApplied = '1';
                        e.currentTarget.src = getFallbackImage(property);
                      }}
                      className="w-full h-full object-contain object-top block bci-img-fade-bottom"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="bci-footnote font-bold text-[var(--gray-dark)] truncate">
                        {property.title}
                      </p>
                      <span className="bci-micro font-bold px-2 py-0.5 rounded-full bg-[var(--green-normal)] text-white shrink-0">
                        {matchScore}%
                      </span>
                    </div>
                    <p className="bci-footnote text-[var(--gray-semidark)] truncate mt-0.5">
                      {property.commune} · {formatUF(property.priceUF)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </OverlayScrollArea>
    </div>
  );
};
