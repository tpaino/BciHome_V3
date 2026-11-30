import React, { useMemo } from 'react';
import {
  ArrowRight,
  Bath,
  BedDouble,
  Bike,
  Building2,
  Bus,
  Car,
  CheckCircle2,
  Coffee,
  Dog,
  Dumbbell,
  Edit3,
  Flame,
  GraduationCap,
  Heart,
  HeartPulse,
  Home,
  Lock,
  LucideIcon,
  MapPin,
  Maximize2,
  Mountain,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Sun,
  Target,
  TrainFront,
  Trees,
  TrendingUp,
  Waves,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewport } from '../../context/ViewportContext';
import {
  findChileLocationByName,
  getLocationAveragePriceUF,
} from '../../data/chileLocations';
import {
  PreferenceImportance,
  PreferenceTag,
  PropertyType,
  ScoredProperty,
} from '../../types/app';
import {
  canRequestBciEvaluationForProperty,
  formatCLP,
  formatDurationYearsMonths,
  formatUF,
  getPropertyTypeImportances,
  normalizePreferenceImportance,
} from '../../utils/financialEngine';
import { groupSavingsMovementsByMonth } from '../savings/DepositHistoryModal';

const PROPERTY_TYPE_META: {
  type: PropertyType;
  label: string;
  Icon: LucideIcon;
}[] = [
  { type: 'departamento', label: 'Departamento', Icon: Building2 },
  { type: 'casa', label: 'Casa', Icon: Home },
  { type: 'parcela', label: 'Parcela', Icon: Trees },
  { type: 'terreno', label: 'Terreno vacío', Icon: Maximize2 },
];

function getPriorityStyle(imp: PreferenceImportance): {
  label: string;
  pillClass: string;
  borderClass: string;
} {
  switch (imp) {
    case 'ideal':
      return {
        label: 'Ideal',
        pillClass: 'bg-[#FF8133] text-white border-[#C8500A]',
        borderClass: 'border-[#FF8133]',
      };
    case 'opcional':
      return {
        label: 'Opcional',
        pillClass: 'bg-[#2772CC] text-white border-[#1D569E]',
        borderClass: 'border-[#2772CC]',
      };
    case 'descartar':
      return {
        label: 'Descartar',
        pillClass: 'bg-[#ED0C19] text-white border-[#B50914]',
        borderClass: 'border-[#ED0C19]',
      };
    default:
      return {
        label: 'Neutro',
        pillClass:
          'bg-[var(--surface-page)] text-[var(--gray-dark)] border-[var(--border-card)]',
        borderClass: 'border-[var(--border-card)]',
      };
  }
}

function getPreferenceIcon(label: string): LucideIcon {
  const l = label.toLowerCase();
  if (l.includes('metro')) return TrainFront;
  if (l.includes('locomoción') || l.includes('micro') || l.includes('transporte'))
    return Bus;
  if (l.includes('ciclovía') || l.includes('ciclovia')) return Bike;
  if (l.includes('estacionamiento')) return Car;
  if (l.includes('parque') || l.includes('jardín') || l.includes('jardin') || l.includes('patio') || l.includes('verdes'))
    return Trees;
  if (l.includes('colegio') || l.includes('universidad')) return GraduationCap;
  if (l.includes('supermercado') || l.includes('comercio')) return ShoppingCart;
  if (l.includes('café') || l.includes('cafe')) return Coffee;
  if (l.includes('clínica') || l.includes('clinica') || l.includes('salud'))
    return HeartPulse;
  if (l.includes('gimnasio') || l.includes('deporte')) return Dumbbell;
  if (l.includes('quincho') || l.includes('asado')) return Flame;
  if (l.includes('piscina')) return Waves;
  if (l.includes('cordillera')) return Mountain;
  if (l.includes('luz') || l.includes('sol') || l.includes('norte')) return Sun;
  if (l.includes('pet') || l.includes('mascota')) return Dog;
  if (l.includes('seguridad') || l.includes('conserjer')) return ShieldCheck;
  if (l.includes('solar') || l.includes('eficiencia')) return Zap;
  return Sparkles;
}

/**
 * Gráfico SVG limpio de evolución y proyección del ahorro (sin chanchito, alto contraste, >= 12px).
 */
const SavingsProjectionDetailChart: React.FC<{
  currentSavingsCLP: number;
  targetCLP: number;
  monthlySavingCLP: number;
  unlockThresholdPercent: number;
  monthlyGroupsCount: number;
}> = ({
  currentSavingsCLP,
  targetCLP,
  monthlySavingCLP,
  unlockThresholdPercent,
  monthlyGroupsCount,
}) => {
  const hasTarget = targetCLP > 0;
  const safeTarget = hasTarget ? targetCLP : 1;
  const horizonMonths = [0, 6, 12, 18, 24];

  const points = horizonMonths.map((m) => {
    if (!hasTarget) {
      return { label: m === 0 ? 'Hoy' : `+${m}m`, pct: 0 };
    }
    const projected = Math.min(
      safeTarget,
      Math.max(0, currentSavingsCLP) + Math.max(0, monthlySavingCLP) * m
    );
    return {
      label: m === 0 ? 'Hoy' : `+${m}m`,
      pct: Math.min(100, Math.round((projected / safeTarget) * 100)),
    };
  });

  const width = 340;
  const height = 136;
  const padX = 28;
  const padTop = 18;
  const padBottom = 26;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const x = padX + (plotW * idx) / (points.length - 1);
    const y = padTop + plotH * (1 - pt.pct / 100);
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const unlockY = padTop + plotH * (1 - unlockThresholdPercent / 100);

  return (
    <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="bci-footnote font-bold text-[var(--gray-dark)]">
          Proyección hacia el pie (24 meses)
        </span>
        <span className="bci-micro font-bold text-[var(--gray-semidark)]">
          {monthlyGroupsCount > 0
            ? `${monthlyGroupsCount} ${monthlyGroupsCount === 1 ? 'mes activo' : 'meses activos'}`
            : 'Base mensual'}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Gráfico de evolución y proyección de ahorro hacia el pie"
        className="w-full h-auto block"
      >
        <defs>
          <linearGradient id="detalle-proj-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#28A745" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#28A745" stopOpacity="0.04" />
          </linearGradient>
        </defs>

        {/* Guías 100%, 50%, 0% */}
        <line x1={padX} y1={padTop} x2={width - padX} y2={padTop} stroke="#CBD5E1" strokeWidth="1" />
        <line
          x1={padX}
          y1={padTop + plotH * 0.5}
          x2={width - padX}
          y2={padTop + plotH * 0.5}
          stroke="#CBD5E1"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <line
          x1={padX}
          y1={padTop + plotH}
          x2={width - padX}
          y2={padTop + plotH}
          stroke="#546E7A"
          strokeWidth="1.2"
        />

        {/* Hito 85% HomeMarket */}
        <line
          x1={padX}
          y1={unlockY}
          x2={width - padX}
          y2={unlockY}
          stroke="#FF8133"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <text
          x={width - padX}
          y={unlockY - 4}
          textAnchor="end"
          fill="#C8500A"
          fontSize="12"
          fontWeight="700"
          fontFamily="var(--font-bci)"
        >
          {unlockThresholdPercent}% HomeMarket
        </text>

        <path d={areaPath} fill="url(#detalle-proj-area)" />
        <path
          d={linePath}
          fill="none"
          stroke="#28A745"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {coords.map((c, idx) => (
          <g key={c.label}>
            <circle
              cx={c.x}
              cy={c.y}
              r={idx === 0 ? 4.8 : 3.6}
              fill={idx === 0 ? '#2772CC' : '#28A745'}
              stroke="#FFFFFF"
              strokeWidth="1.6"
            />
            <text
              x={c.x}
              y={height - 5}
              textAnchor="middle"
              fill="#455A64"
              fontSize="12"
              fontWeight={idx === 0 ? '700' : '600'}
              fontFamily="var(--font-bci)"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

export const HomeOverviewTab: React.FC = () => {
  const { isDesktopWeb } = useViewport();
  const {
    archetype,
    activeTargetProperty,
    metrics,
    deposits,
    events,
    ufValueCLP,
    compatibleProperties,
    likedPropertyIds,
    unlockThresholdPercent,
    setActiveTab,
    openPropertyInHomeMarket,
  } = useApp();

  // ==================== SECCIÓN 1: DATOS DE HOGAR IDEAL ====================
  const typeImportances = useMemo(
    () => getPropertyTypeImportances(archetype),
    [archetype]
  );

  const definedPropertyTypes = useMemo(
    () =>
      PROPERTY_TYPE_META.filter(
        ({ type }) => typeImportances[type] !== 'none'
      ).map((meta) => ({
        ...meta,
        importance: typeImportances[meta.type],
      })),
    [typeImportances]
  );

  const showRooms =
    archetype.propertyType === 'departamento' ||
    archetype.propertyType === 'casa' ||
    typeImportances.departamento === 'ideal' ||
    typeImportances.departamento === 'opcional' ||
    typeImportances.casa === 'ideal' ||
    typeImportances.casa === 'opcional';

  const selectedSectors = useMemo(
    () =>
      archetype.tags
        .filter(
          (t) =>
            t.category === 'ubicacion' &&
            normalizePreferenceImportance(t.priority) !== 'none' &&
            !(
              t.id === 'ubicacion-región-metropolitana' &&
              archetype.communes.length > 0
            )
        )
        .map((tag) => {
          const loc = findChileLocationByName(tag.label);
          const avgUF = loc
            ? getLocationAveragePriceUF(loc, archetype.propertyType)
            : null;
          return {
            tag,
            importance: normalizePreferenceImportance(tag.priority),
            kind: loc?.kind ?? 'Sector',
            avgUF,
          };
        }),
    [archetype.tags, archetype.communes.length, archetype.propertyType]
  );

  const groupedStep3Preferences = useMemo(() => {
    const extras = archetype.tags.filter(
      (t) =>
        t.category !== 'tipo' &&
        t.category !== 'ubicacion' &&
        !t.label.toLowerCase().includes('dormitorio') &&
        !t.label.toLowerCase().includes('baño') &&
        normalizePreferenceImportance(t.priority) !== 'none'
    );

    const groups: {
      importance: Exclude<PreferenceImportance, 'none'>;
      title: string;
      items: PreferenceTag[];
    }[] = [
      {
        importance: 'ideal',
        title: 'Ideal',
        items: extras.filter(
          (t) => normalizePreferenceImportance(t.priority) === 'ideal'
        ),
      },
      {
        importance: 'opcional',
        title: 'Opcional',
        items: extras.filter(
          (t) => normalizePreferenceImportance(t.priority) === 'opcional'
        ),
      },
      {
        importance: 'descartar',
        title: 'Descartar',
        items: extras.filter(
          (t) => normalizePreferenceImportance(t.priority) === 'descartar'
        ),
      },
    ];

    return groups.filter((g) => g.items.length > 0);
  }, [archetype.tags]);

  // ==================== SECCIÓN 2: DATOS ANALÍTICOS DE MI AHORRO ====================
  const currentSavingsUF =
    metrics.ufValueCLP > 0 ? metrics.currentSavings / metrics.ufValueCLP : 0;
  const monthlyCapacityUF =
    metrics.ufValueCLP > 0
      ? metrics.monthlySavingCapacity / metrics.ufValueCLP
      : 0;
  const totalDepositsCLP = useMemo(
    () => deposits.reduce((acc, d) => acc + Math.max(0, d.amountCLP), 0),
    [deposits]
  );
  const netEventsCLP = useMemo(
    () =>
      events.reduce(
        (acc, ev) =>
          acc +
          (ev.category === 'positive' || ev.type === 'income'
            ? Math.max(0, ev.amountCLP)
            : -Math.max(0, ev.amountCLP)),
        0
      ),
    [events]
  );
  const monthlyGroups = useMemo(
    () => groupSavingsMovementsByMonth(deposits, events, ufValueCLP),
    [deposits, events, ufValueCLP]
  );

  // ==================== SECCIÓN 3: VIVIENDAS CON ME GUSTA EN HOMEMARKET ====================
  const likedProperties = useMemo<ScoredProperty[]>(() => {
    if (!likedPropertyIds || likedPropertyIds.length === 0) return [];
    const byId = new Map(
      compatibleProperties.map((item) => [item.property.id, item])
    );
    return likedPropertyIds
      .map((id) => byId.get(id))
      .filter((item): item is ScoredProperty => Boolean(item));
  }, [likedPropertyIds, compatibleProperties]);

  const hasEstimate = metrics.downPaymentTargetUF > 0;

  // ==================== BLOQUES RENDERIZABLES ====================
  const hogarIdealSection = (
    <section
      aria-labelledby="detalle-hogar-heading"
      className="bci-card rounded-3xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--orange-normal)] text-white flex items-center justify-center shrink-0">
            <Home className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2
            id="detalle-hogar-heading"
            className="bci-subtitle font-extrabold text-[var(--gray-dark)] truncate"
          >
            Hogar Ideal
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('mi-casa')}
          className="shrink-0 inline-flex items-center gap-1 px-3 min-h-[38px] rounded-full bg-white border border-[var(--blue-normal)] bci-footnote font-bold text-[var(--blue-dark)] hover:bg-[var(--blue-20)] transition-colors cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Editar</span>
        </button>
      </div>

      {/* Meta activa desde HomeMarket (solo texto + ícono, sin foto) */}
      {activeTargetProperty && (
        <div className="rounded-2xl bg-[var(--green-20)] border border-[var(--green-normal)] p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Target
              className="w-4 h-4 text-[var(--green-dark)] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="block bci-micro font-extrabold uppercase text-[var(--green-dark)]">
                Propiedad meta fijada
              </span>
              <p className="bci-footnote font-bold text-[var(--gray-dark)] truncate">
                {activeTargetProperty.title} · {activeTargetProperty.commune} (
                {formatUF(activeTargetProperty.priceUF)})
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 1. Tipos de vivienda */}
      <div className="space-y-2">
        <h3 className="bci-micro font-extrabold uppercase tracking-wide text-[var(--gray-semidark)]">
          Tipo de vivienda
        </h3>
        {definedPropertyTypes.length === 0 ? (
          <p className="bci-footnote text-[var(--gray-semidark)]">
            Aún no defines un tipo de vivienda.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {definedPropertyTypes.map(({ type, label, Icon, importance }) => {
              const style = getPriorityStyle(importance);
              return (
                <span
                  key={type}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border bci-footnote font-bold ${style.pillClass}`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden={true} />
                  <span>{label}</span>
                  <span className="opacity-90 bci-micro">· {style.label}</span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Dormitorios y baños */}
      {showRooms && (
        <div className="space-y-2">
          <h3 className="bci-micro font-extrabold uppercase tracking-wide text-[var(--gray-semidark)]">
            Ambientes
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 py-2.5 flex items-center gap-2.5">
              <BedDouble
                className="w-4 h-4 text-[var(--blue-normal)] shrink-0"
                aria-hidden="true"
              />
              <span className="bci-footnote font-bold text-[var(--gray-dark)]">
                {archetype.bedrooms ?? 2}{' '}
                {(archetype.bedrooms ?? 2) === 1 ? 'dormitorio' : 'dormitorios'}
              </span>
            </div>
            <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 py-2.5 flex items-center gap-2.5">
              <Bath
                className="w-4 h-4 text-[var(--blue-normal)] shrink-0"
                aria-hidden="true"
              />
              <span className="bci-footnote font-bold text-[var(--gray-dark)]">
                {archetype.bathrooms ?? 2}{' '}
                {(archetype.bathrooms ?? 2) === 1 ? 'baño' : 'baños'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3. Comunas / sectores seleccionados con precio promedio */}
      <div className="space-y-2">
        <h3 className="bci-micro font-extrabold uppercase tracking-wide text-[var(--gray-semidark)]">
          Sectores y comunas
        </h3>
        {selectedSectors.length === 0 ? (
          <p className="bci-footnote text-[var(--gray-semidark)]">
            Sin sectores seleccionados aún.
          </p>
        ) : (
          <ul role="list" className="space-y-1.5 m-0 p-0 list-none">
            {selectedSectors.map(({ tag, importance, kind, avgUF }) => {
              const style = getPriorityStyle(importance);
              return (
                <li
                  key={tag.id}
                  className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin
                      className="w-4 h-4 text-[var(--blue-normal)] shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="bci-footnote font-bold text-[var(--gray-dark)] truncate">
                        {tag.label}
                      </p>
                      <span className="bci-micro font-semibold text-[var(--gray-semidark)] block">
                        {kind}
                        {avgUF ? ` · Prom. ${formatUF(avgUF)}` : ''}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-full border bci-micro font-bold ${style.pillClass}`}
                  >
                    {style.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 4. Preferencias del Paso 3 agrupadas por prioridad */}
      <div className="space-y-2.5">
        <h3 className="bci-micro font-extrabold uppercase tracking-wide text-[var(--gray-semidark)]">
          Preferencias e importancia
        </h3>
        {groupedStep3Preferences.length === 0 ? (
          <p className="bci-footnote text-[var(--gray-semidark)]">
            Aún no priorizas extras del Paso 3.
          </p>
        ) : (
          <div className="space-y-2.5">
            {groupedStep3Preferences.map((group) => {
              const style = getPriorityStyle(group.importance);
              return (
                <div key={group.importance} className="space-y-1.5">
                  <span className="bci-micro font-bold text-[var(--gray-dark)] block">
                    {group.title} ({group.items.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {group.items.map((tag) => {
                      const PrefIcon = getPreferenceIcon(tag.label);
                      return (
                        <span
                          key={tag.id}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border bci-micro font-bold ${style.pillClass}`}
                        >
                          <PrefIcon
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden={true}
                          />
                          <span>{tag.label}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );

  const miAhorroSection = (
    <section
      aria-labelledby="detalle-ahorro-heading"
      className="bci-card rounded-3xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--green-normal)] text-white flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2
            id="detalle-ahorro-heading"
            className="bci-subtitle font-extrabold text-[var(--gray-dark)] truncate"
          >
            Mi Ahorro
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('ahorro')}
          className="shrink-0 inline-flex items-center gap-1 px-3 min-h-[38px] rounded-full bg-white border border-[var(--green-normal)] bci-footnote font-bold text-[var(--green-dark)] hover:bg-[var(--green-20)] transition-colors cursor-pointer"
        >
          <span>Gestionar</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* 1. Barra gráfica de progreso del pie (sin chanchito) */}
      <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3.5 space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
              Progreso del pie ({metrics.downPaymentPercentage}%)
            </span>
            <p className="bci-title-lg text-[var(--green-dark)] leading-none mt-1">
              {metrics.savingsProgress}%
            </p>
          </div>
          <div className="text-right">
            <p className="bci-body font-extrabold text-[var(--gray-dark)] leading-tight">
              {formatUF(currentSavingsUF, 0)} /{' '}
              {hasEstimate ? formatUF(metrics.downPaymentTargetUF) : '—'}
            </p>
            <p className="bci-micro font-semibold text-[var(--gray-semidark)] mt-0.5">
              {formatCLP(metrics.currentSavings)} /{' '}
              {hasEstimate ? formatCLP(metrics.downPaymentTargetCLP) : '—'}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="relative h-4 w-full rounded-full bg-white border border-[var(--border-card)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--green-normal)] transition-all duration-500"
              style={{ width: `${Math.min(100, metrics.savingsProgress)}%` }}
            />
            <div
              aria-hidden="true"
              title={`Desbloqueo HomeMarket (${unlockThresholdPercent}%)`}
              className="absolute top-0 bottom-0 w-[3px] bg-[var(--orange-normal)] z-10"
              style={{ left: `${unlockThresholdPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between bci-micro font-bold text-[var(--gray-semidark)]">
            <span>0%</span>
            <span className="text-[var(--orange-dark)] flex items-center gap-1">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-[var(--orange-normal)] inline-block"
              />
              {unlockThresholdPercent}% HomeMarket
            </span>
            <span>100%</span>
          </div>
        </div>
      </div>

      {/* 2. Gráfico SVG de evolución y proyección */}
      <SavingsProjectionDetailChart
        currentSavingsCLP={metrics.currentSavings}
        targetCLP={metrics.downPaymentTargetCLP}
        monthlySavingCLP={metrics.monthlySavingCapacity}
        unlockThresholdPercent={unlockThresholdPercent}
        monthlyGroupsCount={monthlyGroups.length}
      />

      {/* 3. Tarjetas de métricas clave */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3 space-y-0.5">
          <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
            Ahorro mensual
          </span>
          <p className="bci-secondary font-extrabold text-[var(--gray-dark)]">
            {formatCLP(metrics.monthlySavingCapacity)}
          </p>
          <span className="bci-micro font-semibold text-[var(--blue-dark)] block">
            ≈ {formatUF(monthlyCapacityUF, 1)} / mes
          </span>
        </div>

        <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3 space-y-0.5">
          <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
            Plazo restante
          </span>
          <p className="bci-secondary font-extrabold text-[var(--gray-dark)]">
            {!hasEstimate
              ? 'Define hogar'
              : metrics.isGoalReached
              ? '¡Pie listo!'
              : formatDurationYearsMonths(metrics.estimatedMonthsRemaining)}
          </p>
          <span className="bci-micro font-semibold text-[var(--gray-semidark)] block truncate">
            {metrics.estimatedCompletionDate || 'Sin meta activa'}
          </span>
        </div>

        <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3 space-y-0.5">
          <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
            Total depósitos ({deposits.length})
          </span>
          <p className="bci-secondary font-extrabold text-[var(--green-dark)]">
            +{formatCLP(totalDepositsCLP)}
          </p>
          <span className="bci-micro font-semibold text-[var(--gray-semidark)] block">
            ≈ {formatUF(totalDepositsCLP / Math.max(1, ufValueCLP), 1)}
          </span>
        </div>

        <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3 space-y-0.5">
          <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
            Balance imprevistos
          </span>
          <p
            className={`bci-secondary font-extrabold ${
              netEventsCLP < 0
                ? 'text-[#ED0C19]'
                : netEventsCLP > 0
                ? 'text-[var(--green-dark)]'
                : 'text-[var(--gray-dark)]'
            }`}
          >
            {netEventsCLP > 0 ? '+' : netEventsCLP < 0 ? '-' : ''}
            {formatCLP(Math.abs(netEventsCLP))}
          </p>
          <span className="bci-micro font-semibold text-[var(--gray-semidark)] block">
            {events.length}{' '}
            {events.length === 1 ? 'movimiento' : 'movimientos'}
          </span>
        </div>
      </div>

      {/* Evolución mensual registrada si hay depósitos o ajustes */}
      {monthlyGroups.length > 0 && (
        <div className="space-y-1.5">
          <span className="bci-micro font-extrabold uppercase tracking-wide text-[var(--gray-semidark)] block">
            Detalle por mes
          </span>
          <ul role="list" className="space-y-1.5 m-0 p-0 list-none">
            {monthlyGroups.slice(0, 3).map((group) => (
              <li
                key={group.monthKey}
                className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 py-2 flex items-center justify-between gap-2 bci-footnote"
              >
                <span className="font-bold text-[var(--gray-dark)]">
                  {group.monthLabel} ({group.items.length})
                </span>
                <span
                  className={`font-extrabold ${
                    group.subtotalCLP >= 0
                      ? 'text-[var(--green-dark)]'
                      : 'text-[#ED0C19]'
                  }`}
                >
                  {group.subtotalCLP >= 0 ? '+' : '-'}
                  {formatCLP(Math.abs(group.subtotalCLP))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );

  const homeMarketSection = (
    <section
      aria-labelledby="detalle-homemarket-heading"
      className="bci-card rounded-3xl p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#ED0C19] text-white flex items-center justify-center shrink-0">
            <Heart className="w-5 h-5 fill-white" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="detalle-homemarket-heading"
              className="bci-subtitle font-extrabold text-[var(--gray-dark)] truncate"
            >
              HomeMarket · Me Gusta
            </h2>
          </div>
        </div>

        <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[var(--surface-page)] border border-[var(--border-card)] bci-micro font-bold text-[var(--gray-dark)]">
          {likedProperties.length}
        </span>
      </div>

      {likedProperties.length === 0 ? (
        <div className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-4 text-center space-y-3">
          <p className="bci-footnote font-semibold text-[var(--gray-semidark)]">
            {metrics.isHomeMarketUnlocked
              ? 'Aún no marcas ninguna vivienda con Me Gusta en HomeMarket.'
              : `Cuando llegues al ${unlockThresholdPercent}% del pie o explores la vista previa de HomeMarket, las viviendas que marques con Me Gusta aparecerán aquí.`}
          </p>
          <button
            type="button"
            onClick={() =>
              setActiveTab(
                metrics.isHomeMarketUnlocked ? 'homemarket' : 'ahorro'
              )
            }
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full bg-white border border-[var(--blue-normal)] text-[var(--blue-dark)] hover:bg-[var(--blue-20)] bci-footnote font-bold transition-colors cursor-pointer"
          >
            {metrics.isHomeMarketUnlocked ? (
              <>
                <span>Explorar HomeMarket</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Avanzar en Mi ahorro</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <ul role="list" className="space-y-2.5 m-0 p-0 list-none">
          {likedProperties.map((item) => {
            const { property } = item;
            const hasFullPie = canRequestBciEvaluationForProperty(
              metrics.currentSavings,
              item.downPaymentCLP,
              metrics.ufValueCLP
            );
            const hasDiscarded = item.matchBreakdown.some(
              (b) => b.importance === 'descartar' && b.matched
            );
            const matchBadgeClass =
              hasDiscarded || item.matchScore < 45
                ? 'bg-[#ED0C19] text-white'
                : item.matchScore >= 75
                ? 'bg-[var(--green-normal)] text-white'
                : 'bg-[#FF8133] text-white';
            const missingUF = Math.ceil(
              item.remainingForPieCLP / Math.max(1, metrics.ufValueCLP)
            );

            return (
              <li
                key={property.id}
                className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded-full bci-micro font-bold ${matchBadgeClass}`}
                    >
                      {item.matchScore}% compatible
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full bci-micro font-bold ${
                        hasFullPie
                          ? 'bg-[var(--green-20)] text-[var(--green-dark)] border border-[var(--green-normal)]'
                          : 'bg-white text-[var(--gray-dark)] border border-[var(--border-card)]'
                      }`}
                    >
                      {hasFullPie
                        ? 'Pie 100% cubierto'
                        : `Falta ${formatUF(missingUF)}`}
                    </span>
                  </div>

                  <p className="bci-secondary font-extrabold text-[var(--gray-dark)] truncate">
                    {property.title}
                  </p>

                  <p className="bci-micro font-semibold text-[var(--gray-semidark)] flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[var(--blue-normal)] shrink-0" aria-hidden="true" />
                      {property.commune}
                    </span>
                    {property.propertyType !== 'terreno' && (
                      <span>
                        · {property.bedrooms}D/{property.bathrooms}B
                      </span>
                    )}
                    <span>· {property.surface} m²</span>
                  </p>

                  <p className="bci-footnote font-extrabold text-[var(--gray-dark)]">
                    {formatUF(property.priceUF)}{' '}
                    <span className="font-semibold text-[var(--gray-semidark)]">
                      · {formatCLP(item.priceCLP)}
                    </span>
                  </p>
                </div>

                {/* Botón atajo al lado derecho -> salta directo al post en HomeMarket */}
                <button
                  type="button"
                  onClick={() => openPropertyInHomeMarket(property.id)}
                  aria-label={`Ver vivienda ${property.title} en HomeMarket`}
                  className="shrink-0 min-h-[42px] px-3.5 rounded-full bg-[var(--blue-normal)] hover:bg-[var(--blue-dark)] text-white bci-footnote font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Ver vivienda</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {metrics.isGoalReached && (
        <div className="rounded-2xl bg-[var(--green-20)] border border-[var(--green-normal)] px-3.5 py-2.5 flex items-center gap-2 bci-footnote font-bold text-[var(--green-dark)]">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>¡Pie completo! Ya puedes solicitar evaluación en HomeMarket.</span>
        </div>
      )}
    </section>
  );

  if (isDesktopWeb) {
    return (
      <div className="w-full min-h-[calc(100dvh-95px)] bg-[var(--surface-page)] py-8 px-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div>
            <h1 className="bci-title-section text-[var(--gray-dark)]">
              Detalle
            </h1>
            <p className="bci-secondary text-[var(--gray-semidark)]">
              Todo el desglose de tu Hogar Ideal, tu avance de ahorro y tus
              viviendas favoritas de HomeMarket.
            </p>
          </div>

          <div className="grid grid-cols-12 gap-6 items-start">
            <div className="col-span-5 space-y-6">{hogarIdealSection}</div>
            <div className="col-span-7 space-y-6">
              {miAhorroSection}
              {homeMarketSection}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-4 pb-6 space-y-4 bg-[var(--surface-page)] min-h-full">
      <div>
        <h1 className="bci-title-section text-[var(--gray-dark)]">Detalle</h1>
        <p className="bci-footnote text-[var(--gray-semidark)]">
          Detalle completo de tus decisiones, ahorro y viviendas con Me Gusta.
        </p>
      </div>

      {hogarIdealSection}
      {miAhorroSection}
      {homeMarketSection}
    </div>
  );
};
