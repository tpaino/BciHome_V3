import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Info,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  assessMonthlySavingsGoal,
  formatCLP,
  formatUF,
  getRecommendedMonthlySavingsCLP,
} from '../../utils/financialEngine';

interface MonthlySavingsEditorFormProps {
  amountCLP: number;
  onChangeAmount: (nextAmountCLP: number) => void;
  monthlyIncomeCLP: number;
  monthlyExpensesCLP: number;
  ufValueCLP: number;
  showAccountAnalysis?: boolean;
  inputId?: string;
  /** `two-column` organiza cuenta + meta a la izquierda y salud + impacto a la derecha (Desktop Web) */
  layout?: 'stacked' | 'two-column';
  /** Acción principal opcional debajo de "Tu meta mensual" en modo 2 columnas */
  leftFooterAction?: React.ReactNode;
}

function formatThousandsDigits(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export const MonthlySavingsEditorForm: React.FC<
  MonthlySavingsEditorFormProps
> = ({
  amountCLP,
  onChangeAmount,
  monthlyIncomeCLP,
  monthlyExpensesCLP,
  ufValueCLP,
  showAccountAnalysis = true,
  inputId = 'monthly-savings-goal-input',
  layout = 'stacked',
  leftFooterAction,
}) => {
  const availableMarginCLP = Math.max(0, monthlyIncomeCLP - monthlyExpensesCLP);
  const recommendedCLP = getRecommendedMonthlySavingsCLP(
    monthlyIncomeCLP,
    monthlyExpensesCLP
  );
  const currentUF = ufValueCLP > 0 ? amountCLP / ufValueCLP : 0;
  const activeLeftoverCLP = Math.max(0, availableMarginCLP - amountCLP);
  const displayGoalCLP = amountCLP > 0 ? amountCLP : recommendedCLP;
  const displayLeftoverCLP =
    amountCLP > 0
      ? activeLeftoverCLP
      : Math.max(0, availableMarginCLP - recommendedCLP);

  const assessment = useMemo(
    () =>
      assessMonthlySavingsGoal(
        amountCLP,
        monthlyIncomeCLP,
        monthlyExpensesCLP
      ),
    [amountCLP, monthlyIncomeCLP, monthlyExpensesCLP]
  );

  const sliderMax = Math.max(1200000, availableMarginCLP + 300000);
  const sliderValue = Math.min(sliderMax, Math.max(0, amountCLP));

  const handleTextChange = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    if (!digits) {
      onChangeAmount(0);
      return;
    }
    const parsed = Math.min(99000000, Number(digits));
    onChangeAmount(Number.isFinite(parsed) ? parsed : 0);
  };

  const alertStyles =
    assessment.tier === 'balanced'
      ? {
          container:
            'bg-[var(--green-20)] border-[var(--green-normal)] text-[var(--green-dark)]',
          icon: (
            <CheckCircle2
              className="w-5 h-5 text-[var(--green-dark)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ),
        }
      : assessment.tier === 'too_low'
      ? {
          container:
            'bg-[var(--blue-20)] border-[var(--blue-normal)] text-[var(--blue-dark)]',
          icon: (
            <Info
              className="w-5 h-5 text-[var(--blue-dark)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ),
        }
      : {
          container:
            'bg-[var(--red-20)] border-[var(--red-normal)] text-[var(--red-dark)]',
          icon: (
            <AlertTriangle
              className="w-5 h-5 text-[var(--red-dark)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ),
        };

  const isUsingSuggestion = amountCLP === recommendedCLP;

  const leftColumnBlocks = (
    <div className="space-y-4">
      {/* 1. Resumen compacto de ingresos / gastos / margen disponible */}
      {showAccountAnalysis && (
        <section
          aria-label="Resumen de tu cuenta Bci"
          className="bci-card rounded-2xl p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="bci-secondary font-bold text-[var(--gray-dark)] flex items-center gap-1.5">
              <Wallet
                className="w-4 h-4 text-[var(--blue-normal)] shrink-0"
                aria-hidden="true"
              />
              <span>Tu cuenta Bci</span>
            </span>
            <span className="bci-micro font-bold text-[var(--gray-semidark)]">
              Promedio mensual
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] px-1.5 py-2">
              <span className="bci-micro text-[var(--gray-semidark)] font-semibold block">
                Ingresos
              </span>
              <span className="bci-footnote font-extrabold text-[var(--gray-dark)] block mt-0.5">
                {formatCLP(monthlyIncomeCLP)}
              </span>
            </div>
            <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] px-1.5 py-2">
              <span className="bci-micro text-[var(--gray-semidark)] font-semibold block">
                Gastos
              </span>
              <span className="bci-footnote font-extrabold text-[var(--gray-dark)] block mt-0.5">
                {formatCLP(monthlyExpensesCLP)}
              </span>
            </div>
            <div className="rounded-xl bg-[var(--blue-20)] border border-[var(--blue-normal)] px-1.5 py-2">
              <span className="bci-micro text-[var(--blue-dark)] font-bold block">
                Margen
              </span>
              <span className="bci-footnote font-extrabold text-[var(--blue-dark)] block mt-0.5">
                {formatCLP(availableMarginCLP)}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* 2. Tarjeta "Tu meta mensual" (con botón "Sugerencia Bci" arriba a la derecha + UF debajo del input) */}
      <section
        aria-label="Tu meta mensual"
        className="bci-card rounded-2xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={inputId}
            className="bci-body font-extrabold text-[var(--gray-dark)]"
          >
            Tu meta mensual
          </label>

          <button
            type="button"
            onClick={() => onChangeAmount(recommendedCLP)}
            aria-pressed={isUsingSuggestion}
            aria-label={`Aplicar Sugerencia Bci de ${formatCLP(recommendedCLP)} al mes`}
            className={`shrink-0 min-h-[38px] px-3 py-1.5 rounded-full bci-footnote font-bold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              isUsingSuggestion
                ? 'bg-[var(--green-dark)] border-[var(--green-dark)] text-white shadow-2xs'
                : 'bg-[var(--green-normal)] border-[var(--green-normal)] text-white hover:bg-[var(--green-dark)]'
            }`}
          >
            {isUsingSuggestion ? (
              <Check className="w-3.5 h-3.5 stroke-[2.8] shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>Sugerencia Bci</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[21px] font-extrabold text-[var(--gray-dark)] pointer-events-none"
            >
              $
            </span>
            <input
              id={inputId}
              type="text"
              inputMode="numeric"
              value={formatThousandsDigits(amountCLP)}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder="600.000"
              className="bci-input !pl-9 !pr-14 !text-[21px] !font-extrabold !text-[var(--gray-dark)]"
            />
            <span
              aria-hidden="true"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 bci-footnote font-bold text-[var(--gray-semidark)] pointer-events-none"
            >
              CLP
            </span>
          </div>

          {/* Equivalencia aproximada en UF inmediatamente debajo de la caja de texto */}
          <p
            aria-live="polite"
            className="bci-secondary font-bold text-[var(--blue-dark)] px-1"
          >
            ≈ {formatUF(currentUF, 1)} / mes
          </p>
        </div>

        {/* Slider sincronizado */}
        <div className="space-y-1 pt-0.5">
          <input
            type="range"
            min={50000}
            max={sliderMax}
            step={50000}
            value={Math.max(50000, sliderValue)}
            onChange={(e) => onChangeAmount(Number(e.target.value))}
            aria-label="Ajustar meta de ahorro mensual"
            className="w-full accent-[var(--green-normal)] cursor-pointer"
          />
          <div className="flex items-center justify-between bci-micro text-[var(--gray-semidark)] font-bold">
            <span>$50.000</span>
            <span>Sug. {formatCLP(recommendedCLP)}</span>
            <span>{formatCLP(sliderMax)}</span>
          </div>
        </div>
      </section>

      {leftFooterAction}
    </div>
  );

  const rightColumnBlocks = (
    <div className="space-y-4">
      {/* 3. Tarjeta de salud de la decisión (bajo / equilibrado / alto / supera ingresos) */}
      <div
        role="status"
        aria-live="polite"
        className={`rounded-2xl border p-3.5 flex items-start gap-2.5 shadow-xs ${alertStyles.container}`}
      >
        {alertStyles.icon}
        <div className="min-w-0 space-y-0.5">
          <p className="bci-secondary font-bold">{assessment.headline}</p>
          <p className="bci-footnote text-[var(--gray-dark)]">
            {assessment.message}
          </p>
        </div>
      </div>

      {/* 4. Sección colapsable "Cómo impactará tu mes" debajo de la tarjeta de salud */}
      <details className="bci-disclosure bci-card rounded-2xl">
        <summary className="min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 bci-secondary font-bold text-[var(--gray-dark)] select-none">
          <span>Cómo impactará tu mes</span>
          <ChevronDown
            className="bci-disclosure-chevron w-5 h-5 text-[var(--gray-dark)] shrink-0"
            aria-hidden="true"
          />
        </summary>

        <div className="px-4 pb-4 pt-2.5 border-t border-[var(--border-card)] space-y-2.5 bci-footnote text-[var(--gray-dark)]">
          <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3">
            <p className="font-bold text-[var(--green-dark)]">Tu presupuesto</p>
            <p className="text-[var(--gray-dark)] mt-0.5">
              {displayGoalCLP > availableMarginCLP ? (
                <>
                  Con <strong>{formatCLP(displayGoalCLP)}</strong> al pie
                  superas tu margen Bci ({formatCLP(availableMarginCLP)});
                  requerirá apoyo o ingresos externos.
                </>
              ) : (
                <>
                  Con <strong>{formatCLP(displayGoalCLP)}</strong> al pie,
                  mantienes <strong>{formatCLP(displayLeftoverCLP)}</strong>{' '}
                  libres sobre tus gastos base.
                </>
              )}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3">
            <p className="font-bold text-[var(--blue-dark)]">Compromisos</p>
            <p className="text-[var(--gray-dark)] mt-0.5">
              Aporta los primeros 5 días del mes y mantén constancia en UF.
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3">
            <p className="font-bold text-[var(--orange-dark)]">
              Ajustes posibles
            </p>
            <p className="text-[var(--gray-dark)] mt-0.5">
              Reduce gastos impulsivos; ante imprevistos puedes reajustar sin
              penalizaciones.
            </p>
          </div>
        </div>
      </details>
    </div>
  );

  if (layout === 'two-column') {
    return (
      <div className="grid grid-cols-12 gap-8 items-start">
        <div className="col-span-6">{leftColumnBlocks}</div>
        <div className="col-span-6">{rightColumnBlocks}</div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {leftColumnBlocks}
      {rightColumnBlocks}
    </div>
  );
};
