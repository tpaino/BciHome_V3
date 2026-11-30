import React from 'react';
import {
  AlertTriangle,
  Bath,
  BedDouble,
  Check,
  Info,
  List,
  MapPin,
  Minus,
  Star,
  X,
} from 'lucide-react';
import { HousingArchetype, ScoredProperty } from '../../types/app';
import { getRoomDistanceScore } from '../../utils/financialEngine';
import { ModalDialog } from '../common/ModalDialog';

interface MatchBreakdownModalProps {
  item: ScoredProperty | null;
  archetype: HousingArchetype;
  onClose: () => void;
}

export const MatchBreakdownModal: React.FC<MatchBreakdownModalProps> = ({
  item,
  archetype,
  onClose,
}) => {
  if (!item) return null;

  const { property, matchScore, matchBreakdown } = item;

  // Separar criterios por categoría de prioridad
  const discardedHits = matchBreakdown.filter(
    (b) => b.importance === 'descartar' && b.matched
  );
  const discardedAvoided = matchBreakdown.filter(
    (b) => b.importance === 'descartar' && !b.matched
  );
  const idealCriteria = matchBreakdown.filter(
    (b) =>
      b.importance === 'ideal' &&
      b.category !== 'dormitorios' &&
      b.category !== 'banos'
  );
  const optionalCriteria = matchBreakdown.filter(
    (b) => b.importance === 'opcional'
  );

  const locationEntry = matchBreakdown.find((b) => b.category === 'ubicacion');
  const hasGeoLocationFeedback = Boolean(
    locationEntry &&
      locationEntry.importance === 'none' &&
      (locationEntry.isDifferentRegion ||
        typeof locationEntry.distanceKm === 'number')
  );

  const hasDiscardPenalty = discardedHits.length > 0;

  const scoreSummary = hasDiscardPenalty
    ? 'Penalizada por criterios descartados'
    : locationEntry?.isDifferentRegion
    ? 'Penalizada por encontrarse en otra región'
    : typeof locationEntry?.distanceKm === 'number' &&
      locationEntry.distanceKm > 14
    ? 'Penalizada por distancia a tu sector preferente'
    : matchScore >= 80
    ? 'Alta afinidad con tu hogar ideal'
    : matchScore >= 60
    ? 'Buena compatibilidad con tus preferencias'
    : 'Compatibilidad parcial con tu perfil actual';

  const scoreBadgeClass = hasDiscardPenalty
    ? 'bg-[var(--red-20)] text-[var(--red-normal)] border-[var(--red-normal)]/40'
    : matchScore >= 75
    ? 'bg-[var(--green-20)] text-[var(--green-dark)] border-[var(--green-60)]'
    : matchScore >= 45
    ? 'bg-[var(--orange-20)] text-[var(--gray-dark)] border-[var(--orange-normal)]'
    : 'bg-[var(--red-20)] text-[var(--red-normal)] border-[var(--red-normal)]/40';

  const isResidential =
    property.propertyType === 'departamento' ||
    property.propertyType === 'casa';
  const hasBedTarget = isResidential && archetype.bedrooms !== null;
  const hasBathTarget = isResidential && archetype.bathrooms !== null;

  const bedDiff = hasBedTarget
    ? Math.abs(property.bedrooms - (archetype.bedrooms ?? 0))
    : null;
  const bathDiff = hasBathTarget
    ? Math.abs(property.bathrooms - (archetype.bathrooms ?? 0))
    : null;

  const bedScore =
    hasBedTarget && archetype.bedrooms !== null
      ? getRoomDistanceScore(property.bedrooms, archetype.bedrooms)
      : null;
  const bathScore =
    hasBathTarget && archetype.bathrooms !== null
      ? getRoomDistanceScore(property.bathrooms, archetype.bathrooms)
      : null;

  return (
    <ModalDialog
      isOpen={Boolean(item)}
      onClose={onClose}
      title="Desglose de compatibilidad"
      subtitle={`${property.title} · ${property.commune}`}
    >
      <div className="space-y-4">
        {/* Encabezado con puntaje total y resumen */}
        <div
          className={`rounded-2xl border p-3.5 flex items-center gap-3.5 ${scoreBadgeClass}`}
        >
          <div className="w-16 h-16 rounded-2xl bg-white border border-[var(--border-card)] flex flex-col items-center justify-center shrink-0">
            <span className="bci-subtitle font-extrabold leading-none text-[var(--gray-dark)]">
              {matchScore}%
            </span>
            <span className="bci-micro font-bold text-[var(--gray-semidark)] mt-0.5">
              afinidad
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="bci-body font-bold leading-snug">{scoreSummary}</p>
            <p className="bci-footnote text-[var(--gray-dark)] mt-0.5">
              Escala de prioridades: 1 / 35 / 70 / 100.
            </p>
          </div>
        </div>

        {/* 1. ALERTA SUPERIOR: Criterios Descartados (1/100) */}
        {hasDiscardPenalty && (
          <section
            aria-label="Criterios descartados"
            className="rounded-2xl bg-[var(--red-20)] border border-[var(--red-normal)] p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="bci-secondary font-bold text-[var(--red-dark)] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Criterios descartados</span>
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--red-normal)] text-white bci-micro font-bold shrink-0">
                1/100
              </span>
            </div>
            <p className="bci-footnote text-[var(--gray-dark)]">
              Esta vivienda incluye elementos marcados en rojo:
            </p>
            <ul className="space-y-1.5 m-0 p-0 list-none">
              {discardedHits.map((entry) => (
                <li
                  key={`discard-${entry.id}`}
                  className="rounded-xl bg-white border border-[var(--red-normal)] px-3 py-2 flex items-center justify-between gap-2 bci-footnote"
                >
                  <span className="font-bold text-[var(--red-dark)] flex items-center gap-1.5 min-w-0">
                    <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{entry.label}</span>
                  </span>
                  <span className="bci-micro font-bold text-[var(--red-dark)] shrink-0">
                    Penaliza
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 1b. UBICACIÓN Y DISTANCIA GEOGRÁFICA (cuando aplica distancia o cambio de región) */}
        {hasGeoLocationFeedback && locationEntry && (
          <section
            aria-label="Ubicación y distancia"
            className={`rounded-2xl border p-3.5 space-y-2 ${
              locationEntry.isDifferentRegion
                ? 'bg-[var(--red-20)]/60 border-[var(--red-normal)]/60'
                : (locationEntry.distanceKm ?? 0) > 14
                ? 'bg-[var(--orange-20)]/70 border-[var(--orange-normal)]'
                : 'bg-[var(--surface-page)] border-[var(--border-card)]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <MapPin
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    locationEntry.isDifferentRegion
                      ? 'text-[var(--red-normal)]'
                      : (locationEntry.distanceKm ?? 0) > 6
                      ? 'text-[var(--orange-normal)]'
                      : 'text-[var(--blue-normal)]'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <h3 className="bci-secondary font-bold text-[var(--gray-dark)] leading-snug">
                    {locationEntry.reason}
                  </h3>
                  {locationEntry.referenceLocation && (
                    <p className="bci-micro text-[var(--gray-semidark)] mt-0.5">
                      Referencia más cercana: {locationEntry.referenceLocation}
                      {typeof locationEntry.distanceKm === 'number'
                        ? ` (~${locationEntry.distanceKm} km)`
                        : ''}
                    </p>
                  )}
                </div>
              </div>
              {typeof locationEntry.score === 'number' && (
                <span
                  className={`px-2.5 py-0.5 rounded-full bci-micro font-bold shrink-0 ${
                    locationEntry.isDifferentRegion || locationEntry.score <= 25
                      ? 'bg-[var(--red-normal)] text-white'
                      : locationEntry.score < 60
                      ? 'bg-[var(--orange-normal)] text-white'
                      : 'bg-[var(--blue-normal)] text-white'
                  }`}
                >
                  {locationEntry.score}/100
                </span>
              )}
            </div>
          </section>
        )}

        {/* 2. Criterios Ideal (100/100 — #FF8133) */}
        <section aria-label="Criterios Ideal" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="bci-secondary font-bold text-[var(--gray-dark)] flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full bg-[var(--orange-normal)] text-white inline-flex items-center justify-center shrink-0"
              >
                <Star className="w-3 h-3 fill-white stroke-white" />
              </span>
              <span>Criterios Ideal</span>
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--orange-normal)] text-white bci-micro font-bold">
              100/100
            </span>
          </div>

          {idealCriteria.length === 0 ? (
            <p className="bci-footnote text-[var(--gray-semidark)] bg-[var(--surface-page)] rounded-xl px-3 py-2">
              Sin criterios Ideal adicionales.
            </p>
          ) : (
            <ul className="space-y-1.5 m-0 p-0 list-none">
              {idealCriteria.map((entry) => (
                <li
                  key={`ideal-${entry.id}`}
                  className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 py-2 flex items-center justify-between gap-2 bci-footnote"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        entry.matched
                          ? 'bg-[var(--green-normal)] text-white'
                          : 'bg-white text-[var(--gray-semidark)] border border-[var(--border-card)]'
                      }`}
                      aria-hidden="true"
                    >
                      {entry.matched ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                      ) : (
                        <Minus className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <span className="font-bold text-[var(--gray-dark)] truncate">
                      {entry.label}
                    </span>
                  </div>
                  <span
                    className={`bci-micro font-bold shrink-0 ${
                      entry.matched
                        ? 'text-[var(--green-dark)]'
                        : 'text-[var(--gray-semidark)]'
                    }`}
                  >
                    {entry.matched ? 'Cumple' : 'No tiene'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 3. Criterios Opcional (70/100 — #2772CC) */}
        <section aria-label="Criterios Opcional" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="bci-secondary font-bold text-[var(--gray-dark)] flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full bg-[var(--blue-normal)] text-white inline-flex items-center justify-center shrink-0"
              >
                <List className="w-3 h-3 stroke-[2.4]" />
              </span>
              <span>Criterios Opcional</span>
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--blue-normal)] text-white bci-micro font-bold">
              70/100
            </span>
          </div>

          {optionalCriteria.length === 0 ? (
            <p className="bci-footnote text-[var(--gray-semidark)] bg-[var(--surface-page)] rounded-xl px-3 py-2">
              Sin criterios opcionales.
            </p>
          ) : (
            <ul className="space-y-1.5 m-0 p-0 list-none">
              {optionalCriteria.map((entry) => (
                <li
                  key={`opt-${entry.id}`}
                  className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 py-2 flex items-center justify-between gap-2 bci-footnote"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        entry.matched
                          ? 'bg-[var(--blue-normal)] text-white'
                          : 'bg-white text-[var(--gray-semidark)] border border-[var(--border-card)]'
                      }`}
                      aria-hidden="true"
                    >
                      {entry.matched ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                      ) : (
                        <Minus className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <span className="font-bold text-[var(--gray-dark)] truncate">
                      {entry.label}
                    </span>
                  </div>
                  <span
                    className={`bci-micro font-bold shrink-0 ${
                      entry.matched
                        ? 'text-[var(--blue-dark)]'
                        : 'text-[var(--gray-semidark)]'
                    }`}
                  >
                    {entry.matched ? 'Aporta' : 'No incluido'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 4. Dormitorios y Baños */}
        {(hasBedTarget || hasBathTarget) && (
          <section aria-label="Dormitorios y baños" className="space-y-2">
            <h3 className="bci-secondary font-bold text-[var(--gray-dark)]">
              Dormitorios y baños
            </h3>

            <div className="space-y-1.5">
              {hasBedTarget && bedDiff !== null && bedScore !== null && (
                <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 py-2.5 flex items-start justify-between gap-2 bci-footnote">
                  <div className="flex items-start gap-2 min-w-0">
                    <BedDouble
                      className="w-4 h-4 text-[var(--blue-normal)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-[var(--gray-dark)] leading-snug">
                        {property.bedrooms}{' '}
                        {property.bedrooms === 1 ? 'Dormitorio' : 'Dormitorios'}
                        {bedDiff > 0 && ` vs. ${archetype.bedrooms} ideal`}
                      </p>
                      <p className="bci-micro text-[var(--gray-semidark)] mt-0.5">
                        {bedDiff === 0
                          ? 'Coincide con tu ideal'
                          : 'Reduce afinidad por diferencia'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full bci-micro font-bold shrink-0 ${
                      bedDiff === 0
                        ? 'bg-[var(--green-normal)] text-white'
                        : bedDiff === 1
                        ? 'bg-[var(--orange-normal)] text-white'
                        : 'bg-[var(--red-normal)] text-white'
                    }`}
                  >
                    {bedScore}/100
                  </span>
                </div>
              )}

              {hasBathTarget && bathDiff !== null && bathScore !== null && (
                <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 py-2.5 flex items-start justify-between gap-2 bci-footnote">
                  <div className="flex items-start gap-2 min-w-0">
                    <Bath
                      className="w-4 h-4 text-[var(--blue-normal)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-[var(--gray-dark)] leading-snug">
                        {property.bathrooms}{' '}
                        {property.bathrooms === 1 ? 'Baño' : 'Baños'}
                        {bathDiff > 0 && ` vs. ${archetype.bathrooms} ideal`}
                      </p>
                      <p className="bci-micro text-[var(--gray-semidark)] mt-0.5">
                        {bathDiff === 0
                          ? 'Coincide con tu ideal'
                          : 'Reduce afinidad por diferencia'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full bci-micro font-bold shrink-0 ${
                      bathDiff === 0
                        ? 'bg-[var(--green-normal)] text-white'
                        : bathDiff === 1
                        ? 'bg-[var(--orange-normal)] text-white'
                        : 'bg-[var(--red-normal)] text-white'
                    }`}
                  >
                    {bathScore}/100
                  </span>
                </div>
              )}
            </div>
          </section>
        )}

        {!hasDiscardPenalty && discardedAvoided.length > 0 && (
          <div className="rounded-xl bg-[var(--green-20)] border border-[var(--green-normal)] px-3 py-2 bci-footnote text-[var(--green-dark)] font-bold">
            Evita tus descartes: {discardedAvoided.map((d) => d.label).join(', ')}.
          </div>
        )}

        <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3 flex items-start gap-2 bci-footnote text-[var(--gray-semidark)]">
          <Info
            className="w-4 h-4 text-[var(--blue-normal)] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="m-0">
            Los criterios no seleccionados mantienen peso neutro (
            <strong>35/100</strong>).
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="bci-btn-primary w-full"
        >
          Entendido
        </button>
      </div>
    </ModalDialog>
  );
};
