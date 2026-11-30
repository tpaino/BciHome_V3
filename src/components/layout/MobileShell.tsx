import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Lock,
  Monitor,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  MOBILE_CANVAS_WIDTH,
  useViewport,
} from '../../context/ViewportContext';
import { MainTab } from '../../types/app';
import { determineUserFlowStep } from '../../utils/userFlowEngine';
import { BciLogo } from '../common/BciLogo';
import {
  BciMenuIcon,
  BciWavesHeaderBand,
  HogarIdealIcon,
  HomeMarketIcon,
  MiAhorroIcon,
  ResumenIcon,
} from '../common/BciNavIcons';
import { ModalDialog } from '../common/ModalDialog';
import { OverlayScrollArea } from '../common/OverlayScrollArea';
import { UnlockCelebrationModal } from '../common/UnlockCelebrationModal';

interface MobileShellProps {
  children: React.ReactNode;
}

export const MobileShell: React.FC<MobileShellProps> = ({ children }) => {
  const {
    isDesktopWeb,
    canUseDesktopMode,
    viewMode,
    viewportWidth,
    setMobileCanvasEl,
    setPreferredMode,
  } = useViewport();
  const {
    isBciConnected,
    hasConfiguredMonthlySavings,
    activeTab,
    setActiveTab,
    triggerHomeMarketReset,
    metrics,
    archetype,
    resetDemo,
    baseMonthlyIncome,
    baseMonthlyExpenses,
    baseMonthlySavingCapacity,
    ufValueCLP,
    downPaymentPercentage,
    unlockThresholdPercent,
    updateSimulationParameters,
    hasVisitedExplore,
  } = useApp();

  // Menú de opciones de la demostración (hamburguesa)
  const [isOptionsMenuOpen, setIsOptionsMenuOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isSimConfigOpen, setIsSimConfigOpen] = useState(false);

  // Parámetros de simulación
  const [incomeInput, setIncomeInput] = useState(String(baseMonthlyIncome));
  const [expensesInput, setExpensesInput] = useState(String(baseMonthlyExpenses));
  const [capacityInput, setCapacityInput] = useState(
    String(baseMonthlySavingCapacity)
  );
  const [ufInput, setUfInput] = useState(String(ufValueCLP));
  const [piePctInput, setPiePctInput] = useState(String(downPaymentPercentage));
  const [thresholdInput, setThresholdInput] = useState(
    String(unlockThresholdPercent)
  );

  // Cierre del menú desplegable con Escape
  useEffect(() => {
    if (!isOptionsMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOptionsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOptionsMenuOpen]);

  const openSimConfig = () => {
    setIncomeInput(String(baseMonthlyIncome));
    setExpensesInput(String(baseMonthlyExpenses));
    setCapacityInput(String(baseMonthlySavingCapacity));
    setUfInput(String(ufValueCLP));
    setPiePctInput(String(downPaymentPercentage));
    setThresholdInput(String(unlockThresholdPercent));
    setIsOptionsMenuOpen(false);
    setIsSimConfigOpen(true);
  };

  const handleSaveSimConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const nextIncome = Math.max(0, Number(incomeInput) || 2500000);
    const nextExpenses = Math.max(0, Number(expensesInput) || 1600000);
    const nextCapacity = Math.max(0, Number(capacityInput) || 600000);
    const nextUf = Math.max(1000, Number(ufInput) || 40000);
    const nextPiePct = Math.min(50, Math.max(5, Number(piePctInput) || 20));
    const nextThreshold = Math.min(
      100,
      Math.max(10, Number(thresholdInput) || 85)
    );

    updateSimulationParameters({
      baseMonthlyIncome: nextIncome,
      baseMonthlyExpenses: nextExpenses,
      baseMonthlySavingCapacity: nextCapacity,
      ufValueCLP: nextUf,
      downPaymentPercentage: nextPiePct,
      unlockThresholdPercent: nextThreshold,
    });
    setIsSimConfigOpen(false);
  };

  const handleConfirmReset = () => {
    setIsResetConfirmOpen(false);
    setIsOptionsMenuOpen(false);
    resetDemo();
  };

  // Determinar la pestaña donde se encuentra la siguiente acción sugerida (Next Step)
  const nextStep = determineUserFlowStep({
    archetype,
    savingsProgress: metrics.savingsProgress,
    isHomeMarketUnlocked: metrics.isHomeMarketUnlocked,
    hasVisitedExplore,
  });

  // Orden exacto del Bottom Nav en Figma Kit (Group 42):
  // 1. Hogar ideal -> MyHomeTab ('mi-casa')
  // 2. Mi ahorro   -> RoadHomeTab ('ahorro')
  // 3. HomeMarket  -> HomeMarketTab ('homemarket')
  // 4. Detalle     -> HomeOverviewTab ('inicio')
  const navItems: {
    id: MainTab;
    label: string;
    icon: (isActive: boolean) => React.ReactNode;
    isLocked?: boolean;
    isPendingAction?: boolean;
    isNew?: boolean;
    accessibleLabel?: string;
  }[] = [
      {
        id: 'mi-casa',
        label: 'Hogar ideal',
        icon: (isActive) => (
          <HogarIdealIcon
            className="w-6 h-6"
            strokeWidth={isActive ? 2.1 : 1.65}
          />
        ),
        isPendingAction: nextStep.targetTab === 'mi-casa' && activeTab !== 'mi-casa',
      },
      {
        id: 'ahorro',
        label: 'Mi ahorro',
        icon: (isActive) => (
          <MiAhorroIcon
            className="w-[26px] h-[25px]"
            strokeWidth={isActive ? 2.1 : 1.65}
          />
        ),
        isPendingAction: nextStep.targetTab === 'ahorro' && activeTab !== 'ahorro',
      },
      {
        id: 'homemarket',
        label: 'HomeMarket',
        icon: (isActive) => (
          <HomeMarketIcon
            className="w-6 h-6"
            strokeWidth={isActive ? 2.1 : 1.65}
          />
        ),
        isLocked: !metrics.isHomeMarketUnlocked,
        isNew: metrics.isHomeMarketUnlocked && !hasVisitedExplore,
        isPendingAction:
          nextStep.targetTab === 'homemarket' && activeTab !== 'homemarket',
        accessibleLabel: !metrics.isHomeMarketUnlocked
          ? `HomeMarket, bloqueado, se activa al ${unlockThresholdPercent}% del pie`
          : 'HomeMarket, propiedades compatibles',
      },
      {
        id: 'inicio',
        label: 'Detalle',
        icon: (isActive) => (
          <ResumenIcon
            className="w-7 h-6"
            strokeWidth={isActive ? 1.85 : 1.45}
          />
        ),
        isPendingAction: nextStep.targetTab === 'inicio' && activeTab !== 'inicio',
      },
    ];

  const renderViewportSwitcher = () => {
    if (!canUseDesktopMode) return null;
    return (
      <div
        role="group"
        aria-label="Cambiar modo de visualización"
        className="inline-flex items-center p-1 rounded-full bg-[var(--surface-page)] border border-[var(--border-card)] shadow-2xs shrink-0"
      >
        <button
          type="button"
          onClick={() => setPreferredMode('web')}
          aria-pressed={viewMode === 'web'}
          className={`min-h-[34px] px-3 rounded-full inline-flex items-center gap-1.5 bci-micro font-bold transition-colors cursor-pointer ${viewMode === 'web'
              ? 'bg-[var(--gray-dark)] text-white shadow-2xs'
              : 'text-[var(--gray-semidark)] hover:text-[var(--gray-dark)]'
            }`}
        >
          <Monitor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Web</span>
        </button>
        <button
          type="button"
          onClick={() => setPreferredMode('iphone')}
          aria-pressed={viewMode === 'iphone'}
          className={`min-h-[34px] px-3 rounded-full inline-flex items-center gap-1.5 bci-micro font-bold transition-colors cursor-pointer ${viewMode === 'iphone'
              ? 'bg-[var(--gray-dark)] text-white shadow-2xs'
              : 'text-[var(--gray-semidark)] hover:text-[var(--gray-dark)]'
            }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>iPhone 393×852</span>
        </button>
      </div>
    );
  };

  const renderOptionsMenuButton = () => (
    <div className="relative flex items-center justify-end">
      <button
        type="button"
        onClick={() => setIsOptionsMenuOpen((prev) => !prev)}
        aria-label="Menú de opciones"
        aria-expanded={isOptionsMenuOpen}
        aria-controls="bci-demo-options-menu"
        className="w-11 h-11 rounded-xl flex items-center justify-center text-[var(--gray-dark)] hover:bg-[var(--surface-page)] active:bg-[var(--border-card)] transition-colors cursor-pointer"
      >
        <BciMenuIcon className="w-[21px] h-[18px]" />
      </button>

      {/* Menú desplegable de opciones y reinicio */}
      {isOptionsMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOptionsMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            id="bci-demo-options-menu"
            role="menu"
            className="absolute right-0 top-12 z-50 w-64 rounded-2xl bg-white shadow-xl border border-[var(--border-card)] p-2 space-y-1 text-[15px] bci-sheet-enter"
          >
            <div className="px-3 py-2 border-b border-[var(--border-card)]">
              <p className="font-bold text-[var(--gray-dark)] text-[15px]">
                Opciones
              </p>
              <p className="text-[12px] text-[var(--gray-semidark)] mt-0.5 leading-snug">
                Prototipo BciHome · Datos simulados
              </p>
            </div>

            <button
              type="button"
              role="menuitem"
              onClick={openSimConfig}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-left flex items-center gap-2.5 text-[var(--gray-dark)] font-semibold hover:bg-[var(--surface-page)] transition-colors cursor-pointer"
            >
              <SlidersHorizontal
                className="w-4 h-4 text-[var(--blue-normal)] shrink-0"
                aria-hidden="true"
              />
              <span>Parámetros de simulación</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOptionsMenuOpen(false);
                setIsResetConfirmOpen(true);
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-left flex items-center gap-2.5 text-[var(--red-normal)] font-semibold hover:bg-[var(--red-20)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Reiniciar demostración</span>
            </button>
          </div>
        </>
      )}
    </div>
  );

  const isRealMobile = !isDesktopWeb && !canUseDesktopMode;
  const mobileSlotRef = useRef<HTMLDivElement | null>(null);
  const [mobileSlotSize, setMobileSlotSize] = useState<{
    width: number;
    height: number;
  }>({ width: viewportWidth || MOBILE_CANVAS_WIDTH, height: 844 });

  // Medir exactamente el área útil real (entre safe-area-inset-top y bottom: 0 físico)
  useEffect(() => {
    if (!isRealMobile) return;
    const el = mobileSlotRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setMobileSlotSize({ width: rect.width, height: rect.height });
      }
    };

    update();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener('resize', update, { passive: true });
    window.visualViewport?.addEventListener('resize', update, { passive: true });

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [isRealMobile]);

  const effectiveMobileWidth =
    mobileSlotSize.width > 0
      ? mobileSlotSize.width
      : viewportWidth || MOBILE_CANVAS_WIDTH;
  const mobileScale = effectiveMobileWidth / MOBILE_CANVAS_WIDTH;
  const scaledCanvasHeight =
    mobileSlotSize.height > 0
      ? mobileSlotSize.height / mobileScale
      : 852;

  // Limpiar referencia del lienzo móvil cuando se cambia a Web Desktop
  useEffect(() => {
    if (isDesktopWeb) {
      setMobileCanvasEl(null);
    }
  }, [isDesktopWeb, setMobileCanvasEl]);

  // Al salir de HomeMarket hacia otra pestaña en Web Desktop, iniciar esa pestaña desde arriba
  // (HomeMarketTab restaura su propio scrollTop exacto al volver).
  useEffect(() => {
    if (!isDesktopWeb || activeTab === 'homemarket') return;
    const scroller = document.querySelector<HTMLElement>(
      '[data-bci-scroller="desktop-shell"]'
    );
    if (scroller) {
      scroller.scrollTop = 0;
    }
  }, [isDesktopWeb, activeTab]);

  // Caso B de reinicio: si el usuario ya está en HomeMarket y vuelve a presionar el botón, vuelve suavemente a la casa #1
  const handleTabNavClick = (tabId: MainTab) => {
    if (tabId === 'homemarket' && activeTab === 'homemarket') {
      triggerHomeMarketReset();
      return;
    }
    setActiveTab(tabId);
  };

  const wrapInCanvas = (content: React.ReactNode) => {
    if (isDesktopWeb) {
      return (
        <OverlayScrollArea
          disabled={false}
          scrollerName="desktop-shell"
          className="w-full h-dvh bg-[var(--surface-page)]"
          contentClassName="flex flex-col"
        >
          {content}
        </OverlayScrollArea>
      );
    }

    if (isRealMobile) {
      return (
        <>
          {/* Franja fija blanca sólida en top: 0 (sin backdrop-blur) para desactivar el blur progresivo de la barra de estado en iOS */}
          <div
            aria-hidden="true"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              height: 'env(safe-area-inset-top, 0px)',
              backgroundColor: '#FFFFFF',
              zIndex: 40,
              pointerEvents: 'none',
            }}
          />

          {/* Área útil bajo env(safe-area-inset-top) pegada exactamente hasta bottom: 0 físico */}
          <div
            ref={mobileSlotRef}
            className="fixed inset-x-0 bottom-0 overflow-hidden bg-white m-0 p-0"
            style={{
              top: 'env(safe-area-inset-top, 0px)',
              bottom: 0,
            }}
          >
            <div
              id="bci-mobile-canvas"
              ref={setMobileCanvasEl}
              className="bg-[var(--surface-page)] flex flex-col overflow-hidden"
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                margin: 0,
                padding: 0,
                width: `${MOBILE_CANVAS_WIDTH}px`,
                height: `${scaledCanvasHeight}px`,
                transform: `scale(${mobileScale})`,
                transformOrigin: 'bottom left',
              }}
            >
              {content}
            </div>
          </div>
        </>
      );
    }

    return (
      <div
        id="bci-mobile-canvas"
        ref={setMobileCanvasEl}
        className="w-[393px] max-w-[393px] bg-[var(--surface-page)] rounded-[40px] shadow-2xl border border-[#B8C4CE] flex flex-col h-[852px] relative overflow-hidden"
      >
        {content}
      </div>
    );
  };

  return (
    <div
      className={
        isDesktopWeb
          ? 'h-dvh w-full flex flex-col bg-[var(--surface-page)] overflow-hidden'
          : canUseDesktopMode
            ? 'min-h-dvh w-full flex flex-col items-center justify-center bg-[#D8E1E8] py-3 gap-2.5 select-none'
            : 'fixed inset-0 w-full h-full overflow-hidden bg-white m-0 p-0 select-none'
      }
    >
      {/* En pantallas de escritorio en Modo iPhone, mostrar selector flotante arriba del marco */}
      {!isDesktopWeb && canUseDesktopMode && (
        <div className="bg-white/95 backdrop-blur-xs px-2.5 py-1.5 rounded-full border border-[#B8C4CE] shadow-sm flex items-center gap-2.5">
          <span className="bci-micro font-bold text-[var(--gray-semidark)] pl-1">
            Vista:
          </span>
          {renderViewportSwitcher()}
        </div>
      )}

      {/* Contenedor principal: Web Desktop, marco 393×852 en escritorio O lienzo escalado 393×852 anclado a bottom: 0 con top crop en celular real */}
      {wrapInCanvas(
        <>
          {/* ==================== HEADER: WEB DESKTOP VS IPHONE ==================== */}
          {isDesktopWeb ? (
            <header className="sticky top-0 shrink-0 bg-white border-b border-[var(--border-header)] z-30 shadow-2xs">
              <BciWavesHeaderBand className="h-[26px]" />

              <div className="max-w-[1280px] mx-auto px-6 h-[68px] flex items-center justify-between gap-6">
                {/* Izquierda: Logo BciHome */}
                <button
                  type="button"
                  onClick={() => {
                    if (isBciConnected && hasConfiguredMonthlySavings) {
                      setActiveTab('inicio');
                    }
                  }}
                  aria-label="BciHome Inicio"
                  className="flex items-center shrink-0 cursor-pointer bg-transparent border-0 p-0"
                >
                  <BciLogo size="md" />
                </button>

                {/* Centro: 4 pestañas horizontales nativas de Web Desktop */}
                {isBciConnected && hasConfiguredMonthlySavings ? (
                  <nav
                    aria-label="Navegación principal"
                    className="flex items-center gap-1.5"
                  >
                    {navItems.map((item) => {
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleTabNavClick(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          aria-label={item.accessibleLabel || item.label}
                          className={`relative min-h-[44px] px-4 py-2 rounded-full inline-flex items-center gap-2 bci-secondary transition-all cursor-pointer ${isActive
                              ? 'bg-[var(--green-20)] text-[var(--green-dark)] font-extrabold border border-[var(--green-normal)]'
                              : 'text-[var(--gray-semidark)] hover:text-[var(--gray-dark)] hover:bg-[var(--surface-page)] font-semibold border border-transparent'
                            }`}
                        >
                          <span className="w-5 h-5 flex items-center justify-center shrink-0">
                            {item.icon(isActive)}
                          </span>
                          <span className="whitespace-nowrap">{item.label}</span>

                          {item.isLocked && (
                            <span
                              aria-hidden="true"
                              className="w-5 h-5 rounded-full bg-[var(--orange-normal)] text-white inline-flex items-center justify-center shrink-0"
                            >
                              <Lock className="w-3 h-3" />
                            </span>
                          )}

                          {!item.isLocked && item.isNew && (
                            <span className="px-2 py-0.5 rounded-full bg-[var(--green-normal)] text-white bci-micro font-bold leading-none">
                              ¡Nuevo!
                            </span>
                          )}

                          {!isActive && item.isPendingAction && !item.isNew && !item.isLocked && (
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-2.5 rounded-full bg-[var(--orange-normal)] shrink-0"
                            />
                          )}
                        </button>
                      );
                    })}
                  </nav>
                ) : (
                  <span className="bci-footnote font-semibold text-[var(--gray-semidark)]">
                    Tu camino digital hacia la primera vivienda
                  </span>
                )}

                {/* Derecha: Selector Web / iPhone + Menú de opciones */}
                <div className="flex items-center gap-3 shrink-0">
                  {renderViewportSwitcher()}
                  {renderOptionsMenuButton()}
                </div>
              </div>
            </header>
          ) : (
            <header
              className="sticky top-0 shrink-0 bg-white border-b border-[var(--border-header)] z-30"
              style={{ backgroundColor: '#FFFFFF', backdropFilter: 'none' }}
            >
              {/* Franja superior con ondas multicolores BciHome */}
              <BciWavesHeaderBand className={isRealMobile ? 'h-[38px]' : 'h-[52px]'} />

              {/* Fila de logotipo centrado y botón menú hamburguesa a la derecha */}
              <div className="h-[50px] px-4 grid grid-cols-[44px_1fr_44px] items-center bg-white">
                <div aria-hidden="true" />

                <div className="flex items-center justify-center">
                  <BciLogo size="md" />
                </div>

                {renderOptionsMenuButton()}
              </div>
            </header>
          )}

          {/* Contenido principal */}
          {isDesktopWeb ? (
            <main
              id="main-content"
              className="flex-1 w-full bg-[var(--surface-page)]"
            >
              {children}
            </main>
          ) : (
            <OverlayScrollArea
              as="main"
              id="main-content"
              className="flex-1 min-h-0 w-full bg-[var(--surface-page)]"
            >
              {children}
            </OverlayScrollArea>
          )}

          {/* Barra de navegación inferior fija (SOLO en Modo iPhone, con margen inferior de 10 pt) */}
          {!isDesktopWeb && isBciConnected && hasConfiguredMonthlySavings && (
            <nav
              aria-label="Navegación principal"
              className="sticky bottom-0 shrink-0 bg-[var(--white-normal)] border-t border-[var(--border-header)] px-2 pt-1 pb-[10px] m-0 z-30"
            >
              <ul role="list" className="grid grid-cols-4 gap-1 m-0 p-0 list-none">
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <li key={item.id} className="relative">
                      <button
                        type="button"
                        onClick={() => handleTabNavClick(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        aria-label={item.accessibleLabel || item.label}
                        className={`w-full min-h-[66px] pb-0.5 rounded-xl flex flex-col items-center justify-center gap-0.5 relative transition-colors cursor-pointer ${isActive
                            ? 'text-[var(--green-dark)] font-bold'
                            : 'text-[var(--gray-semidark)] hover:bg-[var(--surface-page)] font-medium'
                          }`}
                      >
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="bci-nav-active-bar absolute -top-1 inset-x-3 h-[3px] bg-[var(--green-normal)] rounded-full"
                          />
                        )}

                        <div className="relative w-7 h-7 flex items-center justify-center">
                          {item.icon(isActive)}

                          {item.isLocked && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-1 -right-2.5 w-4 h-4 rounded-full bg-[var(--orange-normal)] text-white flex items-center justify-center shadow-xs"
                            >
                              <Lock className="w-2.5 h-2.5" />
                            </span>
                          )}

                          {!item.isLocked && item.isNew && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-2.5 -right-5 px-1.5 py-0.5 rounded-full bg-[var(--green-normal)] text-white text-[12px] font-bold leading-none shadow-xs"
                            >
                              ¡Nuevo!
                            </span>
                          )}

                          {!isActive && item.isPendingAction && !item.isNew && (
                            <span
                              aria-hidden="true"
                              className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[var(--orange-normal)] border-2 border-white"
                            />
                          )}
                        </div>

                        <span className="text-[12px] leading-[1.2] tracking-[-0.01em] whitespace-nowrap">
                          {item.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}

          {/* Modal de confirmación para reiniciar demostración */}
          <ModalDialog
            isOpen={isResetConfirmOpen}
            onClose={() => setIsResetConfirmOpen(false)}
            title="¿Reiniciar la demostración?"
            subtitle="Se restablecerán el ahorro acumulado en $0 y tus preferencias de Hogar ideal."
          >
            <div className="space-y-4 pt-1">
              <div className="rounded-2xl bg-[var(--yellow-20)] border border-[var(--yellow-60)] p-3.5 flex items-start gap-3 text-xs text-[var(--gray-dark)]">
                <AlertTriangle
                  className="w-5 h-5 text-[var(--orange-normal)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">
                  Esta acción borrará tus depósitos simulados y cambios de
                  preferencias para volver al estado inicial del prototipo.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="w-full min-h-[48px] rounded-full bg-[var(--red-normal)] text-white font-semibold text-sm hover:bg-[#b82419] transition-colors cursor-pointer"
                >
                  Sí, reiniciar demostración
                </button>
                <button
                  type="button"
                  onClick={() => setIsResetConfirmOpen(false)}
                  className="bci-btn-secondary w-full"
                  autoFocus
                >
                  Cancelar
                </button>
              </div>
            </div>
          </ModalDialog>

          {/* Modal de supuestos de simulación */}
          <ModalDialog
            isOpen={isSimConfigOpen}
            onClose={() => setIsSimConfigOpen(false)}
            title="Supuestos de simulación"
            subtitle="Datos referenciales y configurables para pruebas de estrés"
          >
            <form onSubmit={handleSaveSimConfig} className="space-y-3.5">
              <div className="bg-[var(--blue-20)] border border-[var(--blue-40)] rounded-xl p-3 text-xs text-[var(--gray-dark)]">
                Estos valores son demostrativos y permiten verificar cómo la app
                recalcula el pie, la proyección y los desbloqueos en vivo.
              </div>

              <div>
                <label
                  htmlFor="sim-income"
                  className="block text-xs font-semibold text-[var(--gray-dark)] mb-1"
                >
                  Ingreso mensual líquido base (CLP)
                </label>
                <input
                  id="sim-income"
                  name="baseMonthlyIncome"
                  type="text"
                  inputMode="numeric"
                  value={incomeInput}
                  onChange={(e) =>
                    setIncomeInput(e.target.value.replace(/[^\d]/g, ''))
                  }
                  className="bci-input"
                />
              </div>

              <div>
                <label
                  htmlFor="sim-expenses"
                  className="block text-xs font-semibold text-[var(--gray-dark)] mb-1"
                >
                  Gastos mensuales estimados (CLP)
                </label>
                <input
                  id="sim-expenses"
                  name="baseMonthlyExpenses"
                  type="text"
                  inputMode="numeric"
                  value={expensesInput}
                  onChange={(e) =>
                    setExpensesInput(e.target.value.replace(/[^\d]/g, ''))
                  }
                  className="bci-input"
                />
              </div>

              <div>
                <label
                  htmlFor="sim-capacity"
                  className="block text-xs font-semibold text-[var(--gray-dark)] mb-1"
                >
                  Capacidad de ahorro mensual inicial (CLP)
                </label>
                <input
                  id="sim-capacity"
                  name="baseMonthlySavingCapacity"
                  type="text"
                  inputMode="numeric"
                  value={capacityInput}
                  onChange={(e) =>
                    setCapacityInput(e.target.value.replace(/[^\d]/g, ''))
                  }
                  className="bci-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sim-uf"
                    className="block text-xs font-semibold text-[var(--gray-dark)] mb-1"
                  >
                    Valor UF simulada ($)
                  </label>
                  <input
                    id="sim-uf"
                    name="ufValueCLP"
                    type="text"
                    inputMode="numeric"
                    value={ufInput}
                    onChange={(e) =>
                      setUfInput(e.target.value.replace(/[^\d]/g, ''))
                    }
                    className="bci-input"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sim-pie-pct"
                    className="block text-xs font-semibold text-[var(--gray-dark)] mb-1"
                  >
                    Porcentaje de pie (%)
                  </label>
                  <input
                    id="sim-pie-pct"
                    name="downPaymentPercentage"
                    type="text"
                    inputMode="numeric"
                    value={piePctInput}
                    onChange={(e) =>
                      setPiePctInput(e.target.value.replace(/[^\d]/g, ''))
                    }
                    className="bci-input"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sim-threshold"
                  className="block text-xs font-semibold text-[var(--gray-dark)] mb-1"
                >
                  Umbral de desbloqueo (% del pie)
                </label>
                <input
                  id="sim-threshold"
                  name="unlockThresholdPercent"
                  type="text"
                  inputMode="numeric"
                  value={thresholdInput}
                  onChange={(e) =>
                    setThresholdInput(e.target.value.replace(/[^\d]/g, ''))
                  }
                  className="bci-input"
                />
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <button type="submit" className="bci-btn-primary w-full">
                  Guardar supuestos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetDemo();
                    setIsSimConfigOpen(false);
                  }}
                  className="bci-btn-secondary w-full"
                >
                  Restaurar valores de fábrica
                </button>
              </div>
            </form>
          </ModalDialog>

          {/* Modal de celebración de desbloqueo memorable */}
          <UnlockCelebrationModal />
        </>
      )}
    </div>
  );
};
