import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Landmark,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewport } from '../../context/ViewportContext';
import { formatCLP } from '../../utils/financialEngine';
import { OverlayScrollArea } from '../common/OverlayScrollArea';

interface DepositFlowModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type DepositFlowStep = 'form' | 'bcipass' | 'authorizing' | 'authorized';

function formatUFExact(ufValue: number): string {
  const safe = Number.isFinite(ufValue) ? Math.max(0, ufValue) : 0;
  return `${safe.toLocaleString('es-CL', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} UF`;
}

function formatThousandsInput(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export const DepositFlowModal: React.FC<DepositFlowModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { isDesktopWeb, mobileCanvasEl } = useViewport();
  const useMobilePortal = !isDesktopWeb && Boolean(mobileCanvasEl);
  const {
    metrics,
    unlockThresholdPercent,
    hasCompletedInitialArchetype,
    addDeposit,
  } = useApp();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const titleId = useId();

  const [step, setStep] = useState<DepositFlowStep>('form');
  const [amountInput, setAmountInput] = useState('');

  // Limpiar temporizadores pendientes
  const clearTimers = () => {
    for (const t of timersRef.current) {
      window.clearTimeout(t);
    }
    timersRef.current = [];
  };

  // Sincronizar apertura/cierre con `<dialog>` nativo o portal móvil
  useEffect(() => {
    if (isOpen) {
      setStep('form');
      setAmountInput('');
    } else {
      clearTimers();
    }

    if (useMobilePortal) {
      return () => {
        clearTimers();
      };
    }

    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }

    return () => {
      clearTimers();
    };
  }, [isOpen, useMobilePortal]);

  // Manejar eventos nativos `close` y `cancel` (impedir cierre accidental durante autorización)
  useEffect(() => {
    if (useMobilePortal) {
      if (!isOpen) return;
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          if (step === 'authorizing' || step === 'authorized') return;
          clearTimers();
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }

    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (e: Event) => {
      if (step === 'authorizing' || step === 'authorized') {
        e.preventDefault();
      }
    };

    const handleClose = () => {
      dialog.returnValue = '';
      clearTimers();
      onClose();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
    };
  }, [isOpen, onClose, step, useMobilePortal]);

  if (!isOpen) return null;

  const numericAmount = Number(amountInput.replace(/[^\d]/g, '')) || 0;
  const ufEquivalent =
    metrics.ufValueCLP > 0 ? numericAmount / metrics.ufValueCLP : 0;
  const currentSavingsUF =
    metrics.ufValueCLP > 0 ? metrics.currentSavings / metrics.ufValueCLP : 0;

  const recommendedAmount =
    metrics.monthlySavingCapacity > 0
      ? metrics.monthlySavingCapacity
      : 600000;

  const projectedSavingsCLP = metrics.currentSavings + numericAmount;
  const projectedProgress =
    metrics.downPaymentTargetCLP > 0
      ? Math.min(
          100,
          Math.round(
            (projectedSavingsCLP / metrics.downPaymentTargetCLP) * 1000
          ) / 10
        )
      : 0;

  const willUnlockHomeMarket =
    hasCompletedInitialArchetype &&
    !metrics.isHomeMarketUnlocked &&
    metrics.downPaymentTargetCLP > 0 &&
    projectedProgress >= unlockThresholdPercent;

  const handleAutofillRecommended = () => {
    setAmountInput(formatThousandsInput(String(recommendedAmount)));
  };

  const handleRequestClose = () => {
    if (step === 'authorizing' || step === 'authorized') return;
    if (useMobilePortal) {
      clearTimers();
      onClose();
    } else {
      dialogRef.current?.close();
    }
  };

  const handleGoToBciPass = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) return;
    setStep('bcipass');
  };

  const handleAuthorizeBciPass = () => {
    if (numericAmount <= 0 || step !== 'bcipass') return;
    setStep('authorizing');

    const t1 = window.setTimeout(() => {
      setStep('authorized');
    }, 550);

    const t2 = window.setTimeout(() => {
      const amountToDeposit = numericAmount;
      if (useMobilePortal) {
        clearTimers();
        onClose();
      } else {
        dialogRef.current?.close();
      }
      addDeposit(
        amountToDeposit,
        'Transferencia desde Cuenta Corriente Bci · Bci Pass'
      );
    }, 1050);

    timersRef.current.push(t1, t2);
  };

  const modalBody = (
      <div
        className={
          isDesktopWeb
            ? 'w-full max-w-[488px] mx-auto bg-[var(--surface-page)] rounded-2xl border border-[var(--border-card)] shadow-2xl flex flex-col overflow-hidden max-h-[84dvh]'
            : 'w-full h-full bg-[var(--surface-page)] flex flex-col overflow-hidden bci-sheet-enter'
        }
      >
        {/* ENCABEZADO */}
        <header className="shrink-0 bg-white border-b border-[var(--border-header)] px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (step === 'bcipass') {
                  setStep('form');
                } else {
                  handleRequestClose();
                }
              }}
              disabled={step === 'authorizing' || step === 'authorized'}
              aria-label={
                step === 'bcipass'
                  ? 'Volver al formulario de transferencia'
                  : 'Cerrar depósito'
              }
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[var(--gray-dark)] hover:bg-[var(--surface-page)] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <h1
              id={titleId}
              className="bci-subtitle text-[var(--gray-dark)] truncate"
            >
              {step === 'form' ? 'Depositar' : 'Bci Pass'}
            </h1>
          </div>

          <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[var(--surface-page)] border border-[var(--border-card)] bci-micro font-bold text-[var(--gray-dark)]">
            {step === 'form' ? 'Paso 1 de 2' : 'Paso 2 de 2'}
          </span>
        </header>

        {/* PASO A: FORMULARIO DE TRANSFERENCIA BCI */}
        {step === 'form' && (
          <form
            onSubmit={handleGoToBciPass}
            className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden"
          >
            <OverlayScrollArea
              className="flex-1 min-h-0"
              contentClassName="px-4 py-4 space-y-4"
            >
              <div className="space-y-2">
                <div className="bci-card rounded-2xl p-3.5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--blue-normal)] text-white flex items-center justify-center shrink-0">
                    <Landmark className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block bci-micro uppercase font-bold text-[var(--gray-semidark)]">
                      Desde
                    </span>
                    <p className="bci-secondary font-bold text-[var(--gray-dark)] truncate">
                      Cuenta Corriente Bci
                    </p>
                    <p className="bci-micro text-[var(--gray-semidark)] font-semibold">
                      N° •••• 4821
                    </p>
                  </div>
                </div>

                <div className="flex justify-center -my-1.5 relative z-10">
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full bg-white border border-[var(--border-card)] text-[var(--gray-dark)] flex items-center justify-center shadow-xs"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </span>
                </div>

                <div className="bci-card rounded-2xl border-2 border-[var(--green-normal)] p-3.5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--green-normal)] text-white flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block bci-micro uppercase font-bold text-[var(--green-dark)]">
                      Hacia
                    </span>
                    <p className="bci-secondary font-bold text-[var(--gray-dark)] truncate">
                      Cuenta Ahorro Vivienda UF
                    </p>
                    <p className="bci-footnote text-[var(--gray-semidark)] mt-0.5">
                      Saldo:{' '}
                      <strong className="text-[var(--gray-dark)]">
                        {formatCLP(metrics.currentSavings)}
                      </strong>{' '}
                      · {formatUFExact(currentSavingsUF)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bci-card rounded-3xl p-4 space-y-3">
                <label
                  htmlFor="bci-deposit-clp-input"
                  className="block bci-secondary font-bold text-[var(--gray-dark)]"
                >
                  ¿Cuánto quieres depositar?
                </label>

                <div className="relative flex items-center">
                  <span
                    aria-hidden="true"
                    className="absolute left-4 text-[24px] font-extrabold text-[var(--gray-dark)] select-none"
                  >
                    $
                  </span>
                  <input
                    id="bci-deposit-clp-input"
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    value={amountInput}
                    onChange={(e) =>
                      setAmountInput(formatThousandsInput(e.target.value))
                    }
                    placeholder="0"
                    className="w-full h-[58px] pl-10 pr-4 rounded-2xl border-2 border-[var(--blue-normal)] bg-white text-[24px] font-extrabold text-[var(--gray-dark)] placeholder:text-[var(--gray-neutral)] focus:outline-none focus:ring-2 focus:ring-[var(--yellow-normal)] transition-colors"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 bci-footnote px-1">
                  <span className="font-bold text-[var(--blue-dark)]">
                    ≈ {formatUFExact(ufEquivalent)}
                  </span>
                  <span className="text-[var(--gray-semidark)] font-semibold">
                    Pie:{' '}
                    <strong className="text-[var(--green-dark)]">
                      {projectedProgress}%
                    </strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleAutofillRecommended}
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-full bg-[var(--green-20)] border border-[var(--green-normal)] text-[var(--green-dark)] bci-footnote font-bold flex items-center justify-center gap-1.5 hover:bg-[var(--green-normal)] hover:text-white transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Usar recomendado ({formatCLP(recommendedAmount)})</span>
                </button>

                {willUnlockHomeMarket && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-xl bg-[var(--green-20)] border border-[var(--green-normal)] px-3 py-2 bci-footnote text-[var(--green-dark)] font-bold flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      Alcanzas el {unlockThresholdPercent}% y desbloqueas HomeMarket.
                    </span>
                  </div>
                )}
              </div>
            </OverlayScrollArea>

            <div
              className={`shrink-0 px-4 pt-3.5 bg-white border-t border-[var(--border-header)] ${
                isDesktopWeb
                  ? 'pb-7'
                  : 'pb-7'
              }`}
            >
              <button
                type="submit"
                disabled={numericAmount <= 0}
                className="bci-btn-primary w-full"
              >
                Continuar
              </button>
            </div>
          </form>
        )}

        {/* PASO B: AUTORIZACIÓN SIMULADA BCI PASS */}
        {step !== 'form' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden bci-step-forward">
            <OverlayScrollArea
              className="flex-1 min-h-0"
              contentClassName="px-4 py-5 space-y-5"
            >
              <div className="text-center space-y-2.5 pt-2">
                <div
                  className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center shadow-sm transition-colors ${
                    step === 'authorized'
                      ? 'bg-[var(--green-normal)] text-white'
                      : 'bg-[var(--blue-normal)] text-white'
                  }`}
                >
                  {step === 'authorizing' ? (
                    <Loader2 className="w-8 h-8 animate-spin" aria-hidden="true" />
                  ) : step === 'authorized' ? (
                    <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-8 h-8" aria-hidden="true" />
                  )}
                </div>

                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[var(--border-card)] bci-micro font-bold text-[var(--gray-dark)]">
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Simulación Bci Pass</span>
                  </span>
                  <h2 className="bci-subtitle font-bold text-[var(--gray-dark)]">
                    {step === 'authorizing'
                      ? 'Validando en Bci Pass...'
                      : step === 'authorized'
                      ? '¡Depósito autorizado!'
                      : 'Confirma en Bci Pass'}
                  </h2>
                  <p className="bci-footnote text-[var(--gray-semidark)] max-w-[300px] mx-auto">
                    {step === 'authorizing'
                      ? 'Verificando tu operación.'
                      : step === 'authorized'
                      ? 'Abonando a tu Cuenta Ahorro Vivienda UF.'
                      : 'Revisa los datos antes de autorizar.'}
                  </p>
                </div>
              </div>

              <div className="bci-card rounded-3xl divide-y divide-[var(--border-card)] overflow-hidden bci-footnote">
                <div className="px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-[var(--gray-semidark)] font-semibold">
                    Origen
                  </span>
                  <span className="font-bold text-[var(--gray-dark)]">
                    Cuenta Corriente Bci
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-[var(--gray-semidark)] font-semibold">
                    Destino
                  </span>
                  <span className="font-bold text-[var(--gray-dark)]">
                    Ahorro Vivienda UF
                  </span>
                </div>
                <div className="px-4 py-3.5 flex items-center justify-between gap-2 bg-[var(--surface-page)]">
                  <span className="text-[var(--gray-dark)] font-bold">
                    Monto
                  </span>
                  <div className="text-right">
                    <span className="block bci-body font-extrabold text-[var(--gray-dark)]">
                      {formatCLP(numericAmount)}
                    </span>
                    <span className="block bci-micro font-bold text-[var(--blue-dark)]">
                      {formatUFExact(ufEquivalent)}
                    </span>
                  </div>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-2 bg-[var(--green-20)]">
                  <span className="text-[var(--green-dark)] font-bold">
                    Nuevo saldo
                  </span>
                  <span className="font-extrabold text-[var(--green-dark)]">
                    {formatCLP(projectedSavingsCLP)} ({projectedProgress}%)
                  </span>
                </div>
              </div>
            </OverlayScrollArea>

            <div
              className={`shrink-0 px-4 pt-3.5 bg-white border-t border-[var(--border-header)] space-y-2 ${
                isDesktopWeb
                  ? 'pb-7'
                  : 'pb-7'
              }`}
            >
              <button
                type="button"
                onClick={handleAuthorizeBciPass}
                disabled={step !== 'bcipass'}
                autoFocus
                className="bci-btn-primary w-full"
              >
                {step === 'authorizing' ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    <span>Autorizando...</span>
                  </>
                ) : step === 'authorized' ? (
                  <>
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>¡Autorizado!</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                    <span>Autorizar en Bci Pass</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStep('form')}
                disabled={step !== 'bcipass'}
                className="w-full min-h-[44px] bci-secondary font-bold text-[var(--blue-dark)] hover:underline disabled:opacity-40 cursor-pointer"
              >
                Editar monto
              </button>
            </div>
          </div>
        )}
      </div>
  );

  if (useMobilePortal && mobileCanvasEl) {
    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-0 z-50 flex flex-col overflow-hidden"
      >
        {modalBody}
      </div>,
      mobileCanvasEl
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="bci-fullscreen-dialog"
    >
      {modalBody}
    </dialog>
  );
};
