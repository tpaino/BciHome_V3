import React, { useMemo, useState } from 'react';
import { ArrowRight, PiggyBank } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewport } from '../../context/ViewportContext';
import {
  assessMonthlySavingsGoal,
  getRecommendedMonthlySavingsCLP,
} from '../../utils/financialEngine';
import { OverlayScrollArea } from '../common/OverlayScrollArea';
import { MonthlySavingsEditorForm } from '../savings/MonthlySavingsEditorForm';

export const MonthlySavingsSetupScreen: React.FC = () => {
  const { isDesktopWeb } = useViewport();
  const {
    baseMonthlyIncome,
    baseMonthlyExpenses,
    monthlySavingsGoalCLP,
    ufValueCLP,
    confirmMonthlySavingsSetup,
  } = useApp();

  const defaultSuggested = getRecommendedMonthlySavingsCLP(
    baseMonthlyIncome,
    baseMonthlyExpenses
  );

  const [draftAmountCLP, setDraftAmountCLP] = useState<number>(
    monthlySavingsGoalCLP > 0 ? monthlySavingsGoalCLP : defaultSuggested
  );

  const assessment = useMemo(
    () =>
      assessMonthlySavingsGoal(
        draftAmountCLP,
        baseMonthlyIncome,
        baseMonthlyExpenses
      ),
    [draftAmountCLP, baseMonthlyIncome, baseMonthlyExpenses]
  );

  const handleConfirm = () => {
    if (!assessment.canConfirm) return;
    confirmMonthlySavingsSetup(draftAmountCLP);
  };

  if (isDesktopWeb) {
    return (
      <div className="w-full min-h-[calc(100dvh-95px)] bg-[var(--surface-page)] py-10 px-6">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--green-normal)] text-white bci-micro font-bold">
              <PiggyBank className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Cuenta Bci conectada</span>
            </span>

            <h1 className="bci-title-lg text-[var(--gray-dark)]">
              Tu ahorro mensual
            </h1>

            <p className="bci-body text-[var(--gray-semidark)]">
              Define cuánto aportar cada mes para proyectar tu plazo hacia el
              pie de tu vivienda.
            </p>
          </div>

          <MonthlySavingsEditorForm
            amountCLP={draftAmountCLP}
            onChangeAmount={setDraftAmountCLP}
            monthlyIncomeCLP={baseMonthlyIncome}
            monthlyExpensesCLP={baseMonthlyExpenses}
            ufValueCLP={ufValueCLP}
            showAccountAnalysis
            layout="two-column"
            inputId="onboarding-monthly-savings-input"
            leftFooterAction={
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!assessment.canConfirm}
                className="bci-btn-primary w-full min-h-[54px]"
              >
                <span>Confirmar mi ahorro y diseñar mi hogar</span>
                <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
              </button>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[var(--surface-page)]">
      <OverlayScrollArea
        className="flex-1 min-h-0"
        contentClassName="px-4 pt-4 pb-6 space-y-4"
      >
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--green-normal)] text-white bci-micro font-bold">
            <PiggyBank className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Cuenta Bci conectada</span>
          </span>

          <h1 className="bci-title-section text-[var(--gray-dark)]">
            Tu ahorro mensual
          </h1>

          <p className="bci-secondary text-[var(--gray-semidark)]">
            Define cuánto aportar cada mes para proyectar tu plazo.
          </p>
        </div>

        <MonthlySavingsEditorForm
          amountCLP={draftAmountCLP}
          onChangeAmount={setDraftAmountCLP}
          monthlyIncomeCLP={baseMonthlyIncome}
          monthlyExpensesCLP={baseMonthlyExpenses}
          ufValueCLP={ufValueCLP}
          showAccountAnalysis
          inputId="onboarding-monthly-savings-input"
        />
      </OverlayScrollArea>

      <div className="shrink-0 bg-white border-t border-[var(--border-header)] px-4 py-3 pb-3">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={!assessment.canConfirm}
          className="bci-btn-primary w-full"
        >
          <span>Confirmar y diseñar mi hogar</span>
          <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
