import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Info,
  KeyRound,
  Loader2,
  Wallet,
} from 'lucide-react';
import {
  INITIAL_SIMULATED_MOVEMENTS,
  useApp,
} from '../../context/AppContext';
import { useViewport } from '../../context/ViewportContext';
import { formatCLP } from '../../utils/financialEngine';
import {
  HogarIdealIcon,
  HomeMarketIcon,
  MiAhorroIcon,
} from '../common/BciNavIcons';
import { ModalDialog } from '../common/ModalDialog';

type ConnectStep = 'idle' | 'permissions' | 'connecting' | 'summary';

export const WelcomeAndConnectScreen: React.FC = () => {
  const { isDesktopWeb } = useViewport();
  const {
    connectBciAccount,
    baseMonthlyIncome,
    baseMonthlyExpenses,
    baseMonthlySavingCapacity,
    initialSavings,
  } = useApp();

  const [step, setStep] = useState<ConnectStep>('idle');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [showGuestNotice, setShowGuestNotice] = useState(false);

  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const heroImageUrl = `${base}/images/hero-inicio.jpg`;

  const handleStartConnection = () => {
    setShowGuestNotice(false);
    setStep('permissions');
  };

  const handleGuestAttempt = () => {
    setShowGuestNotice(true);
  };

  const handleAuthorizeSimulatedConnection = () => {
    setStep('connecting');
    window.setTimeout(() => {
      setStep('summary');
    }, 950);
  };

  const handleFinishConnection = () => {
    setStep('idle');
    connectBciAccount();
  };

  return (
    <div
      className={
        isDesktopWeb
          ? 'min-h-[calc(100dvh-95px)] w-full bg-[var(--surface-page)] flex items-center py-10 px-6'
          : 'flex flex-col min-h-full bg-[var(--white-normal)]'
      }
    >
      {isDesktopWeb ? (
        <div className="max-w-6xl mx-auto w-full bci-card rounded-3xl p-10 grid grid-cols-12 gap-10 items-center">
          {/* Columna izquierda (6 cols): Titular + 3 beneficios + CTA */}
          <div className="col-span-6 space-y-7">
            <div className="space-y-3">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[var(--orange-20)] border border-[var(--orange-normal)] bci-micro font-extrabold text-[var(--orange-dark)]">
                BciHome · 100% digital
              </span>
              <h1 className="text-[40px] leading-[1.12] font-bold tracking-[-0.02em] text-[var(--gray-dark)]">
                El camino hacia tu{' '}
                <span className="font-extrabold text-[var(--orange-normal)]">
                  primera vivienda
                </span>{' '}
                comienza aquí.
              </h1>
              <p className="bci-body text-[var(--gray-semidark)]">
                Define tu hogar ideal, proyecta tu ahorro para el pie y explora
                propiedades reales cuando estés listo.
              </p>
            </div>

            <ul role="list" className="grid grid-cols-3 gap-3 m-0 p-0 list-none">
              <li className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3.5 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-white border border-[var(--border-card)] flex items-center justify-center text-[var(--gray-dark)]">
                  <HogarIdealIcon className="w-5 h-5" strokeWidth={2} />
                </div>
                <p className="bci-footnote text-[var(--gray-dark)] font-bold leading-snug">
                  Diseña tu hogar ideal
                </p>
              </li>

              <li className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3.5 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-white border border-[var(--border-card)] flex items-center justify-center text-[var(--gray-dark)]">
                  <MiAhorroIcon className="w-6 h-5" strokeWidth={2} />
                </div>
                <p className="bci-footnote text-[var(--gray-dark)] font-bold leading-snug">
                  Sigue tu ruta de ahorro
                </p>
              </li>

              <li className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] p-3.5 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-white border border-[var(--border-card)] flex items-center justify-center text-[var(--gray-dark)]">
                  <HomeMarketIcon className="w-5 h-5" strokeWidth={2} />
                </div>
                <p className="bci-footnote text-[var(--gray-dark)] font-bold leading-snug">
                  Explora casas para ti
                </p>
              </li>
            </ul>

            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={handleStartConnection}
                className="bci-btn-primary w-full min-h-[54px] uppercase tracking-wide"
              >
                Ingresa con tu cuenta Bci
              </button>

              <div className="flex flex-col items-start">
                <button
                  type="button"
                  onClick={handleGuestAttempt}
                  className="min-h-[40px] px-1 inline-flex items-center bci-secondary font-bold text-[var(--green-dark)] hover:text-[var(--green-normal)] underline underline-offset-4 transition-colors cursor-pointer bg-transparent border-0 uppercase"
                >
                  O continúa como invitado
                </button>

                {showGuestNotice && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mt-2 w-full rounded-2xl bg-[var(--orange-20)] border border-[var(--orange-normal)] px-3.5 py-2.5 flex items-start gap-2 text-left bci-footnote text-[var(--gray-dark)] font-semibold"
                  >
                    <Info
                      className="w-4 h-4 text-[var(--orange-dark)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p>
                      En este prototipo debes ingresar con tu cuenta Bci
                      simulada.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Columna derecha (6 cols): Fotografía hero con bordes redondeados y sombra */}
          <div className="col-span-6">
            <div className="relative w-full h-[460px] rounded-3xl overflow-hidden bg-[var(--surface-page)] border border-[var(--border-card)] shadow-lg">
              {!heroImgFailed ? (
                <img
                  src={heroImageUrl}
                  alt="Pareja sonriendo al recibir las llaves de su primera vivienda sobre cajas de mudanza"
                  width={3200}
                  height={1340}
                  decoding="async"
                  {...({ fetchpriority: 'high' } as Record<string, string>)}
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover object-[28%_20%] block"
                />
              ) : (
                <div
                  role="img"
                  aria-label="Ilustración de bienvenida a BciHome"
                  className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center bg-[var(--orange-20)]"
                >
                  <div className="w-16 h-16 rounded-full bg-white shadow-md flex items-center justify-center text-[var(--orange-normal)]">
                    <KeyRound className="w-8 h-8" aria-hidden="true" />
                  </div>
                  <p className="bci-body font-bold text-[var(--gray-dark)]">
                    Tu primera vivienda con BciHome
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Imagen hero superior — optimizada para 393 × 852 pt */}
          <div className="relative w-full h-[270px] shrink-0 overflow-hidden bg-[var(--surface-page)]">
            {!heroImgFailed ? (
              <img
                src={heroImageUrl}
                alt="Pareja sonriendo al recibir las llaves de su primera vivienda sobre cajas de mudanza"
                width={3200}
                height={1340}
                decoding="async"
                {...({ fetchpriority: 'high' } as Record<string, string>)}
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover object-[22%_18%] block"
              />
            ) : (
              <div
                role="img"
                aria-label="Ilustración de bienvenida a BciHome"
                className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center bg-[var(--orange-20)]"
              >
                <div className="w-16 h-16 rounded-full bg-white shadow-md flex items-center justify-center text-[var(--orange-normal)]">
                  <KeyRound className="w-8 h-8" aria-hidden="true" />
                </div>
                <p className="bci-body font-bold text-[var(--gray-dark)]">
                  Tu primera vivienda con BciHome
                </p>
              </div>
            )}

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 shadow-[inset_0px_9px_15px_-1px_rgba(0,0,0,0.18)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[92px] bg-gradient-to-b from-transparent via-white/60 to-white"
            />
          </div>

          {/* Contenido principal de bienvenida */}
          <div className="flex-1 flex flex-col justify-between px-4 pt-3 pb-6 bg-white">
            <div className="space-y-5">
              {/* TÍTULO GRANDE (34px) */}
              <h1 className="mx-auto max-w-[348px] bci-title-lg text-[var(--gray-dark)] text-center">
                El camino hacia tu{' '}
                <span className="font-extrabold text-[var(--orange-normal)]">
                  primera vivienda
                </span>{' '}
                comienza aquí.
              </h1>

              {/* 3 beneficios con íconos nítidos y texto mínimo 12px */}
              <ul
                role="list"
                className="grid grid-cols-3 gap-2 pt-1 m-0 p-0 list-none"
              >
                <li className="flex flex-col items-center text-center gap-1.5 px-1">
                  <div className="h-7 flex items-center justify-center text-[var(--gray-dark)]">
                    <HogarIdealIcon className="w-6 h-6" strokeWidth={1.9} />
                  </div>
                  <p className="bci-micro text-[var(--gray-dark)] font-semibold">
                    Diseña tu hogar ideal
                  </p>
                </li>

                <li className="flex flex-col items-center text-center gap-1.5 px-1">
                  <div className="h-7 flex items-center justify-center text-[var(--gray-dark)]">
                    <MiAhorroIcon className="w-[26px] h-[25px]" strokeWidth={1.9} />
                  </div>
                  <p className="bci-micro text-[var(--gray-dark)] font-semibold">
                    Sigue tu ruta de ahorro
                  </p>
                </li>

                <li className="flex flex-col items-center text-center gap-1.5 px-1">
                  <div className="h-7 flex items-center justify-center text-[var(--gray-dark)]">
                    <HomeMarketIcon className="w-6 h-6" strokeWidth={1.9} />
                  </div>
                  <p className="bci-micro text-[var(--gray-dark)] font-semibold">
                    Explora casas para ti
                  </p>
                </li>
              </ul>
            </div>

            {/* Acciones de ingreso */}
            <div className="pt-5 space-y-2">
              <button
                type="button"
                onClick={handleStartConnection}
                className="bci-btn-primary w-full"
              >
                Ingresa con tu cuenta Bci
              </button>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={handleGuestAttempt}
                  className="min-h-[44px] px-3 inline-flex items-center justify-center bci-secondary font-bold text-[var(--green-dark)] hover:text-[var(--green-normal)] underline underline-offset-4 transition-colors cursor-pointer bg-transparent border-0"
                >
                  O continúa como invitado
                </button>

                {showGuestNotice && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mt-1 w-full rounded-2xl bg-[var(--orange-20)] border border-[var(--orange-normal)] px-3.5 py-2.5 flex items-start gap-2 text-left bci-footnote text-[var(--gray-dark)] font-semibold"
                  >
                    <Info
                      className="w-4 h-4 text-[var(--orange-dark)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p>
                      En este prototipo debes ingresar con tu cuenta Bci simulada.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal de simulación de conexión bancaria (flujo existente preservado) */}
      <ModalDialog
        isOpen={step !== 'idle'}
        onClose={() => {
          if (step !== 'connecting') setStep('idle');
        }}
        title={
          step === 'permissions'
            ? 'Conexión financiera simulada Bci'
            : step === 'connecting'
            ? 'Sincronizando perfil demostrativo...'
            : '¡Conexión exitosa con Bci!'
        }
        subtitle="Demostración interactiva · Datos referenciales y ficticios"
      >
        {step === 'permissions' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-[var(--gray-light)] border border-[var(--gray-semilight)] space-y-2">
              <p className="text-sm font-semibold text-[var(--gray-dark)]">
                ¿Qué información simulada utilizará BciHome?
              </p>
              <ul className="space-y-2 text-xs text-[var(--gray-semidark)] pl-4 list-disc">
                <li>
                  <strong>Ingresos y gastos mensuales estimados</strong> para
                  calcular una capacidad de ahorro saludable.
                </li>
                <li>
                  <strong>Saldo de ahorro inicial destinado a vivienda</strong>{' '}
                  para mostrar tu punto de partida hacia el pie.
                </li>
                <li>
                  <strong>Movimientos demostrativos</strong> para proyectar tu
                  ruta en Mi ahorro.
                </li>
              </ul>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--yellow-20)] border border-[var(--yellow-60)] text-xs text-[var(--gray-dark)]">
              <Info
                className="w-4 h-4 text-[var(--orange-normal)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Esta operación es exclusivamente una demostración funcional. No
                conecta con cuentas reales ni requiere contraseñas.
              </span>
            </div>

            <div className="pt-1 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleAuthorizeSimulatedConnection}
                className="bci-btn-primary w-full"
                autoFocus
              >
                Autorizar conexión ficticia
              </button>
              <button
                type="button"
                onClick={() => setStep('idle')}
                className="bci-btn-secondary w-full"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {step === 'connecting' && (
          <div className="py-10 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[var(--green-20)] flex items-center justify-center text-[var(--green-normal)]">
              <Loader2 className="w-8 h-8 animate-spin" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold text-[var(--gray-dark)]">
                Cargando perfil financiero demostrativo Bci...
              </p>
              <p className="text-xs text-[var(--gray-semidark)]">
                Preparando tus indicadores de ahorro y capacidad mensual
              </p>
            </div>
          </div>
        )}

        {step === 'summary' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-[var(--green-20)] border border-[var(--green-60)] flex items-center gap-3">
              <CheckCircle2
                className="w-6 h-6 text-[var(--green-dark)] shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold text-[var(--gray-dark)]">
                  Perfil financiero simulado sincronizado
                </p>
                <p className="text-xs text-[var(--gray-semidark)]">
                  Última actualización simulada: 08 nov 2026 · 18:10 hrs
                </p>
              </div>
            </div>

            {/* Datos financieros simulados */}
            <div className="rounded-2xl border border-[var(--gray-semilight)] bg-white divide-y divide-[var(--gray-light)]">
              <div className="p-3.5 flex items-center justify-between">
                <span className="text-xs text-[var(--gray-semidark)]">
                  Ingreso mensual líquido
                </span>
                <span className="text-sm font-bold text-[var(--gray-dark)]">
                  {formatCLP(baseMonthlyIncome)}
                </span>
              </div>
              <div className="p-3.5 flex items-center justify-between">
                <span className="text-xs text-[var(--gray-semidark)]">
                  Gastos mensuales estimados
                </span>
                <span className="text-sm font-semibold text-[var(--gray-dark)]">
                  {formatCLP(baseMonthlyExpenses)}
                </span>
              </div>
              <div className="p-3.5 flex items-center justify-between bg-[var(--blue-20)]/45">
                <span className="text-xs font-medium text-[var(--blue-dark)]">
                  Capacidad de ahorro mensual estimada
                </span>
                <span className="text-sm font-bold text-[var(--blue-dark)]">
                  {formatCLP(baseMonthlySavingCapacity)} / mes
                </span>
              </div>
              <div className="p-3.5 flex items-center justify-between bg-[var(--green-20)]/60">
                <span className="text-xs font-semibold text-[var(--green-dark)]">
                  Ahorro inicial destinado a vivienda
                </span>
                <span className="text-base font-bold text-[var(--green-dark)]">
                  {formatCLP(initialSavings)}
                </span>
              </div>
            </div>

            {/* Movimientos y saldos ficticios */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--gray-dark)] flex items-center gap-1.5">
                  <Wallet
                    className="w-3.5 h-3.5 text-[var(--blue-normal)]"
                    aria-hidden="true"
                  />
                  Movimientos bancarios ficticios recientes
                </p>
                <span className="text-xs text-[var(--gray-neutral)]">
                  Datos referenciales
                </span>
              </div>
              <ul
                role="list"
                className="rounded-xl border border-[var(--gray-semilight)] bg-[var(--gray-light)] divide-y divide-[var(--gray-semilight)] m-0 p-0 list-none"
              >
                {INITIAL_SIMULATED_MOVEMENTS.map((mov) => (
                  <li
                    key={mov.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--gray-dark)] truncate">
                        {mov.description}
                      </p>
                      <p className="text-xs text-[var(--gray-semidark)]">
                        {mov.date} · {mov.category}
                      </p>
                    </div>
                    <span
                      className={`font-semibold shrink-0 ${
                        mov.type === 'credit'
                          ? 'text-[var(--green-dark)]'
                          : 'text-[var(--gray-dark)]'
                      }`}
                    >
                      {mov.type === 'credit' ? '+' : '-'}
                      {formatCLP(mov.amountCLP)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-xs text-[var(--gray-semidark)] text-center leading-relaxed">
              Prototipo demostrativo · datos ficticios · no es un sitio oficial
              de Bci. Puedes modificar los valores en cualquier momento con los
              controles de simulación.
            </p>

            <button
              type="button"
              onClick={handleFinishConnection}
              className="bci-btn-primary w-full"
              autoFocus
            >
              <span>Continuar a definir mi vivienda</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
