import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Edit3,
  Info,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewport } from '../../context/ViewportContext';
import { EventCategory } from '../../types/app';
import {
  assessMonthlySavingsGoal,
  formatCLP,
  formatDurationYearsMonths,
  formatUF,
} from '../../utils/financialEngine';
import { ModalDialog } from '../common/ModalDialog';
import { DepositFlowModal } from './DepositFlowModal';
import {
  buildUnifiedSavingsMovements,
  DepositHistoryModal,
} from './DepositHistoryModal';
import { MonthlySavingsEditorForm } from './MonthlySavingsEditorForm';
import { PiggyBankProgress } from './PiggyBankProgress';

const ADDITIONAL_COST_ITEMS = [
  {
    name: 'Gastos operacionales',
    range: '1,5% – 2,0%',
    pctMid: 0.0175,
    description:
      'Estudio de títulos, redacción de escritura y trámites del crédito.',
  },
  {
    name: 'Tasación',
    range: '0,2% – 0,3%',
    pctMid: 0.0025,
    description:
      'Evaluación técnica independiente del valor comercial de la vivienda.',
  },
  {
    name: 'Notaría',
    range: '0,2% – 0,4%',
    pctMid: 0.003,
    description:
      'Legalización y firma de la escritura de compraventa e hipoteca.',
  },
  {
    name: 'Inscripción en el Conservador',
    range: '0,3% – 0,5%',
    pctMid: 0.004,
    description:
      'Registro oficial para que la propiedad quede inscrita a tu nombre.',
  },
  {
    name: 'Seguros asociados',
    range: 'En el dividendo',
    pctMid: 0,
    description:
      'Seguro de desgravamen e incendio/sismo incluidos en el dividendo mensual.',
  },
] as const;

export const RoadHomeTab: React.FC = () => {
  const { isDesktopWeb } = useViewport();
  const {
    metrics,
    deposits,
    events,
    baseMonthlyIncome,
    baseMonthlyExpenses,
    monthlySavingsGoalCLP,
    ufValueCLP,
    unlockThresholdPercent,
    updateMonthlySavingsGoal,
    addFinancialEvent,
    removeFinancialEvent,
    setActiveTab,
  } = useApp();

  // Modal de depósito Bci + Bci Pass
  const [isDepositOpen, setIsDepositOpen] = useState(false);

  // Modal de historial agrupado por mes
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Bottom sheet de edición de ahorro mensual
  const [isEditSavingsOpen, setIsEditSavingsOpen] = useState(false);
  const [draftMonthlyGoalCLP, setDraftMonthlyGoalCLP] = useState<number>(
    monthlySavingsGoalCLP
  );

  const draftSavingsAssessment = useMemo(
    () =>
      assessMonthlySavingsGoal(
        draftMonthlyGoalCLP,
        baseMonthlyIncome,
        baseMonthlyExpenses
      ),
    [draftMonthlyGoalCLP, baseMonthlyIncome, baseMonthlyExpenses]
  );

  const handleOpenEditSavings = () => {
    setDraftMonthlyGoalCLP(monthlySavingsGoalCLP);
    setIsEditSavingsOpen(true);
  };

  const handleSaveMonthlyGoal = () => {
    if (!draftSavingsAssessment.canConfirm) return;
    updateMonthlySavingsGoal(draftMonthlyGoalCLP);
    setIsEditSavingsOpen(false);
  };

  // Modal compacto de Imprevistos del mes (Gasto inesperado (-) / Ingreso sorpresa (+))
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [eventMode, setEventMode] = useState<EventCategory>('negative');
  const [eventAmountInput, setEventAmountInput] = useState('');
  const [eventError, setEventError] = useState('');

  // Costos adicionales desplegables estilo Instagram ("... Ver más" / "Ver menos")
  const [isCostsExpanded, setIsCostsExpanded] = useState(false);

  const currentSavingsUF =
    metrics.ufValueCLP > 0 ? metrics.currentSavings / metrics.ufValueCLP : 0;

  const recentMovements = useMemo(
    () => buildUnifiedSavingsMovements(deposits, events, ufValueCLP),
    [deposits, events, ufValueCLP]
  );

  const parsedEventAmount = useMemo(
    () => Number(eventAmountInput.replace(/[^\d]/g, '')) || 0,
    [eventAmountInput]
  );

  const parsedEventUF =
    ufValueCLP > 0 ? parsedEventAmount / ufValueCLP : 0;

  const handleOpenEventModal = () => {
    setEventMode('negative');
    setEventAmountInput('');
    setEventError('');
    setIsEventModalOpen(true);
  };

  const handleSwitchEventMode = (mode: EventCategory) => {
    setEventMode(mode);
    setEventError('');
  };

  const handleConfirmEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedEventAmount) || parsedEventAmount <= 0) {
      setEventError('Ingresa un monto mayor a $0.');
      return;
    }

    const isExpense = eventMode === 'negative';
    // Si es gasto inesperado y hay saldo acumulado, descuenta protegiendo >= $0.
    // Si el saldo es $0, se registra en el mes (offset 1) para recalcular el plazo inmediatamente.
    const appliesToCurrentBalance = !isExpense || metrics.currentSavings > 0;
    const effectiveAmount =
      isExpense && metrics.currentSavings > 0
        ? Math.min(parsedEventAmount, metrics.currentSavings)
        : parsedEventAmount;

    addFinancialEvent({
      title: isExpense ? 'Gasto inesperado' : 'Ingreso sorpresa',
      category: eventMode,
      type: isExpense ? 'expense' : 'income',
      frequency: 'once',
      amountCLP: effectiveAmount,
      effectiveMonthOffset: appliesToCurrentBalance ? 0 : 1,
      dateLabel: 'Hoy · Simulación',
    });

    setEventAmountInput('');
    setEventError('');
    setIsEventModalOpen(false);
  };

  const formattedRemainingTime =
    metrics.downPaymentTargetCLP <= 0
      ? 'Define tu hogar'
      : metrics.isGoalReached
      ? '¡Pie listo!'
      : formatDurationYearsMonths(metrics.estimatedMonthsRemaining);

  const isExpenseMode = eventMode === 'negative';

  const piggyBlock = (
    <section
      aria-label="Progreso del pie en alcancía digital"
      className="pt-1 pb-1.5 flex flex-col items-center text-center"
    >
      <PiggyBankProgress
        progress={metrics.savingsProgress}
        unlockThresholdPercent={unlockThresholdPercent}
      />

      {/* Porcentaje grande (34px bold verde #28A745) + equivalencia UF / CLP debajo de las patas */}
      <div className="mt-1.5 space-y-0.5 w-full">
        <p className="bci-title-lg text-[var(--green-normal)] leading-none tracking-tight">
          {metrics.savingsProgress}%
        </p>

        <p className="bci-body leading-snug">
          <strong className="font-bold text-[var(--gray-dark)]">
            {formatUF(currentSavingsUF, 0)}
          </strong>{' '}
          <span className="font-normal text-[var(--gray-semidark)]">
            / {formatCLP(metrics.currentSavings)} CLP
          </span>
        </p>

        {metrics.downPaymentTargetUF > 0 && (
          <p className="bci-footnote font-semibold text-[var(--gray-semidark)]">
            Meta pie ({metrics.downPaymentPercentage}%):{' '}
            {formatUF(metrics.downPaymentTargetUF)} ·{' '}
            {formatCLP(metrics.downPaymentTargetCLP)}
          </p>
        )}
      </div>

      {metrics.isHomeMarketUnlocked && (
        <button
          type="button"
          onClick={() => setActiveTab('homemarket')}
          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--green-20)] border border-[var(--green-normal)] bci-micro font-bold text-[var(--green-dark)] hover:bg-[var(--green-normal)] hover:text-white transition-colors cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>HomeMarket desbloqueado · Explorar</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      )}
    </section>
  );

  const depositButton = (
    <button
      type="button"
      onClick={() => setIsDepositOpen(true)}
      className="bci-btn-primary w-full min-h-[50px] shadow-xs"
    >
      <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
      <span>Depositar a mi ahorro</span>
    </button>
  );

  const unexpectedEventsButton = (
    <button
      type="button"
      onClick={handleOpenEventModal}
      className="w-full min-h-[50px] rounded-full px-[18px] py-3 bg-[#FF8133] hover:bg-[#E06B22] active:bg-[#C8500A] text-white bci-body font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
    >
      <span aria-hidden="true">±</span>
      <span>Imprevistos del mes</span>
    </button>
  );

  const twoColumnStatsRow = (
    <section
      aria-label="Resumen de plazo y últimos movimientos"
      className={`grid grid-cols-2 ${isDesktopWeb ? 'gap-4' : 'gap-3'} items-stretch`}
    >
      {/* Mitad izquierda (50%): Tiempo estimado restante */}
      <div className="bci-card rounded-3xl p-4 flex flex-col justify-between gap-2 min-w-0">
        <div className="space-y-1">
          <h2 className="bci-footnote font-bold text-[var(--gray-semidark)]">
            Tiempo estimado
          </h2>
          <p className="bci-body font-extrabold text-[var(--gray-dark)] leading-tight">
            {formattedRemainingTime}
          </p>
          <p className="bci-micro font-bold text-[var(--gray-semidark)] leading-snug">
            {formatCLP(metrics.monthlySavingCapacity)}/mes
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenEditSavings}
          aria-label={`Cambiar ahorro mensual actual de ${formatCLP(metrics.monthlySavingCapacity)}`}
          className="inline-flex items-center gap-1 self-start bci-footnote font-bold text-[var(--blue-dark)] hover:underline min-h-[32px] cursor-pointer bg-transparent border-0 p-0"
        >
          <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Cambiar</span>
        </button>
      </div>

      {/* Mitad derecha (50%): Últimos depósitos (abre DepositHistoryModal) */}
      <button
        type="button"
        onClick={() => setIsHistoryOpen(true)}
        aria-label="Ver historial de depósitos y movimientos agrupado por mes"
        className="bci-card rounded-3xl p-4 flex flex-col justify-between gap-2 text-left hover:border-[var(--blue-normal)] active:scale-[0.99] transition-all cursor-pointer min-w-0"
      >
        <div className="space-y-1.5 w-full min-w-0">
          <h2 className="bci-footnote font-bold text-[var(--gray-semidark)]">
            Últimos depósitos
          </h2>

          {recentMovements.length === 0 ? (
            <p className="bci-footnote font-semibold text-[var(--gray-semidark)] leading-snug">
              Sin depósitos aún
            </p>
          ) : (
            <ul role="list" className="space-y-1 m-0 p-0 list-none">
              {recentMovements.slice(0, 2).map((mov) => {
                const isNeg = mov.kind === 'unexpected_expense';
                return (
                  <li
                    key={mov.id}
                    className="flex flex-col leading-tight min-w-0"
                  >
                    <span
                      className={`bci-footnote font-extrabold truncate ${
                        isNeg
                          ? 'text-[var(--red-normal)]'
                          : 'text-[var(--green-dark)]'
                      }`}
                    >
                      {isNeg ? '-' : '+'}
                      {formatCLP(Math.abs(mov.signedAmountCLP))}
                    </span>
                    <span className="bci-micro font-semibold text-[var(--gray-semidark)] truncate">
                      {mov.typeLabel} · {formatUF(mov.amountUF, 1)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <span className="inline-flex items-center gap-1 bci-footnote font-bold text-[var(--blue-dark)] min-h-[32px]">
          <span>Ver historial</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </span>
      </button>
    </section>
  );

  const additionalCostsSection = (
    <section
      aria-labelledby="extra-costs-heading"
      className="rounded-2xl bg-[var(--gray-light)]/75 border border-[var(--border-header)] p-3.5 space-y-2.5"
    >
      <div className="flex items-center gap-2">
        <Info
          className="w-4 h-4 text-[var(--blue-dark)] shrink-0"
          aria-hidden="true"
        />
        <h2
          id="extra-costs-heading"
          className="bci-secondary font-bold text-[var(--gray-dark)]"
        >
          Costos adicionales al pie
        </h2>
      </div>

      <p className="bci-footnote text-[var(--gray-semidark)] leading-relaxed">
        Además del pie, comprar una vivienda contempla costos operacionales
        referenciales cercanos al 2,5% – 3,5% del valor de la propiedad
        {!isCostsExpanded ? (
          <>
            {' '}
            <button
              type="button"
              onClick={() => setIsCostsExpanded(true)}
              aria-expanded={false}
              className="inline bci-footnote font-bold text-[var(--blue-dark)] hover:underline cursor-pointer bg-transparent border-0 p-0"
            >
              ... Ver más
            </button>
          </>
        ) : (
          '. Aquí tienes el detalle simple para planificar:'
        )}
      </p>

      {isCostsExpanded && (
        <div className="space-y-2 pt-1">
          <ul role="list" className="space-y-2 m-0 p-0 list-none">
            {ADDITIONAL_COST_ITEMS.map((item) => {
              const estCLP =
                item.pctMid > 0
                  ? Math.round(metrics.propertyEstimatedPriceCLP * item.pctMid)
                  : 0;
              return (
                <li
                  key={item.name}
                  className="rounded-xl bg-white border border-[var(--border-header)] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="bci-footnote font-bold text-[var(--gray-dark)]">
                      {item.name}
                    </span>
                    <span className="bci-footnote font-bold text-[var(--blue-dark)] shrink-0">
                      {item.range}
                    </span>
                  </div>
                  <p className="bci-footnote text-[var(--gray-semidark)]">
                    {item.description}
                  </p>
                  {estCLP > 0 && (
                    <p className="bci-micro font-bold text-[var(--gray-dark)]">
                      Ref.: {formatCLP(estCLP)} (
                      {formatUF(estCLP / Math.max(1, metrics.ufValueCLP), 0)})
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            onClick={() => setIsCostsExpanded(false)}
            aria-expanded={true}
            className="bci-footnote font-bold text-[var(--blue-dark)] hover:underline cursor-pointer bg-transparent border-0 p-0"
          >
            Ver menos
          </button>
        </div>
      )}
    </section>
  );

  return (
    <div
      className={
        isDesktopWeb
          ? 'w-full min-h-[calc(100dvh-95px)] bg-[var(--surface-page)] py-8 px-6'
          : 'px-4 py-3.5 space-y-3.5 pb-6 bg-[var(--surface-page)] min-h-full'
      }
    >
      {isDesktopWeb ? (
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="bci-title-section text-[var(--gray-dark)]">
                Mi ahorro
              </h1>
              <p className="bci-secondary text-[var(--gray-semidark)]">
                Sigue el llenado de tu pie y ajusta tu ritmo cuando lo
                necesites.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-white border border-[var(--border-card)] bci-micro font-bold text-[var(--gray-semidark)]">
              Simulación
            </span>
          </div>

          <div className="grid grid-cols-12 gap-8 items-start">
            {/* Columna izquierda (5 cols): Chanchito sin tarjeta blanca + botones principales */}
            <div className="col-span-5 space-y-4">
              {piggyBlock}
              <div className="space-y-3 pt-1">
                {depositButton}
                {unexpectedEventsButton}
              </div>
            </div>

            {/* Columna derecha (7 cols): Fila 50/50 + Costos adicionales */}
            <div className="col-span-7 space-y-5">
              {twoColumnStatsRow}
              {additionalCostsSection}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Cabecera compacta */}
          <div className="flex items-center justify-between gap-2">
            <h1 className="bci-title-section text-[var(--gray-dark)]">
              Mi ahorro
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-[var(--border-card)] bci-micro font-bold text-[var(--gray-semidark)]">
              Simulación
            </span>
          </div>

          {piggyBlock}
          {depositButton}
          {twoColumnStatsRow}
          {unexpectedEventsButton}
          {additionalCostsSection}
        </>
      )}

      {/* ==================== FLUJO DE DEPÓSITO BCI + BCI PASS ==================== */}
      <DepositFlowModal
        isOpen={isDepositOpen}
        onClose={() => setIsDepositOpen(false)}
      />

      {/* ==================== MODAL: HISTORIAL DE DEPÓSITOS POR MES ==================== */}
      <DepositHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        deposits={deposits}
        events={events}
        ufValueCLP={ufValueCLP}
        onRemoveEvent={removeFinancialEvent}
        onStartFirstDeposit={() => setIsDepositOpen(true)}
      />

      {/* ==================== BOTTOM SHEET: EDITAR AHORRO MENSUAL ==================== */}
      <ModalDialog
        isOpen={isEditSavingsOpen}
        onClose={() => setIsEditSavingsOpen(false)}
        title="Cambiar ahorro mensual"
        subtitle="Recalcula al instante tu plazo estimado"
      >
        <div className="space-y-4">
          <MonthlySavingsEditorForm
            amountCLP={draftMonthlyGoalCLP}
            onChangeAmount={setDraftMonthlyGoalCLP}
            monthlyIncomeCLP={baseMonthlyIncome}
            monthlyExpensesCLP={baseMonthlyExpenses}
            ufValueCLP={ufValueCLP}
            showAccountAnalysis
            inputId="roadhome-edit-monthly-savings"
          />

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={handleSaveMonthlyGoal}
              disabled={!draftSavingsAssessment.canConfirm}
              className="bci-btn-primary w-full min-h-[48px] font-bold"
            >
              Guardar nuevo ahorro mensual
            </button>
            <button
              type="button"
              onClick={() => setIsEditSavingsOpen(false)}
              className="bci-btn-secondary w-full"
            >
              Cancelar
            </button>
          </div>
        </div>
      </ModalDialog>

      {/* ==================== MODAL COMPACTO: IMPREVISTOS DEL MES ==================== */}
      <ModalDialog
        isOpen={isEventModalOpen}
        onClose={() => setIsEventModalOpen(false)}
        title="Imprevistos del mes"
        compact
      >
        <form onSubmit={handleConfirmEvent} className="space-y-3.5">
          {/* Selector de 2 pestañas exactas SIN subtítulo */}
          <div
            role="tablist"
            aria-label="Tipo de imprevisto del mes"
            className="grid grid-cols-2 gap-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isExpenseMode}
              onClick={() => handleSwitchEventMode('negative')}
              className={`min-h-[46px] px-2.5 py-2 rounded-2xl border-2 bci-footnote font-extrabold text-center transition-colors cursor-pointer ${
                isExpenseMode
                  ? 'bg-[#ED0C19] border-[#B50914] text-white shadow-xs'
                  : 'bg-white border-[var(--border-card)] text-[var(--gray-dark)] hover:bg-[var(--surface-page)]'
              }`}
            >
              Gasto inesperado (-)
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={!isExpenseMode}
              onClick={() => handleSwitchEventMode('positive')}
              className={`min-h-[46px] px-2.5 py-2 rounded-2xl border-2 bci-footnote font-extrabold text-center transition-colors cursor-pointer ${
                !isExpenseMode
                  ? 'bg-[#28A745] border-[#1E7E34] text-white shadow-xs'
                  : 'bg-white border-[var(--border-card)] text-[var(--gray-dark)] hover:bg-[var(--surface-page)]'
              }`}
            >
              Ingreso sorpresa (+)
            </button>
          </div>

          {/* Campo numérico del monto en CLP + equivalencia simple en UF */}
          <div>
            <label
              htmlFor="event-amount-input"
              className="block bci-footnote font-bold text-[var(--gray-dark)] mb-1"
            >
              Monto (CLP)
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 bci-body font-bold text-[var(--gray-semidark)]"
              >
                $
              </span>
              <input
                id="event-amount-input"
                type="text"
                inputMode="numeric"
                value={
                  parsedEventAmount > 0
                    ? parsedEventAmount.toLocaleString('es-CL')
                    : ''
                }
                onChange={(e) => {
                  setEventAmountInput(e.target.value.replace(/[^\d]/g, ''));
                  setEventError('');
                }}
                placeholder="Ej: 350.000"
                className={`w-full h-[48px] pl-8 pr-3.5 rounded-2xl border-2 border-[var(--border-card)] focus:outline-none bg-white bci-body font-bold text-[var(--gray-dark)] transition-colors ${
                  isExpenseMode
                    ? 'focus:border-[#ED0C19]'
                    : 'focus:border-[#28A745]'
                }`}
              />
            </div>

            <p className="bci-micro font-semibold text-[var(--gray-semidark)] mt-1">
              ≈ {formatUF(parsedEventUF, 1)}
            </p>

            {eventError && (
              <p className="bci-footnote font-bold text-[#ED0C19] mt-1">
                {eventError}
              </p>
            )}
          </div>

          {/* Botón único de acción (rojo #ED0C19 en Gasto inesperado, verde #28A745 en Ingreso sorpresa) */}
          <button
            type="submit"
            disabled={parsedEventAmount <= 0}
            className={`w-full min-h-[50px] rounded-[14px] px-[18px] py-3 bci-body font-bold text-white transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              isExpenseMode
                ? 'bg-[#ED0C19] hover:bg-[#B50914] active:bg-[#990710]'
                : 'bg-[#28A745] hover:bg-[#28652B] active:bg-[#1E5221]'
            }`}
          >
            {isExpenseMode
              ? 'Aplicar gasto y recalcular'
              : 'Aplicar ingreso y recalcular'}
          </button>
        </form>
      </ModalDialog>
    </div>
  );
};
