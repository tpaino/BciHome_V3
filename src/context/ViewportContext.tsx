import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

export type ViewportMode = 'web' | 'iphone';

export const DESKTOP_BREAKPOINT_PX = 1024;
export const MOBILE_CANVAS_WIDTH = 393;
export const MOBILE_CANVAS_HEIGHT = 852;
const VIEWPORT_STORAGE_KEY = 'bci_home_viewport_mode';

interface ViewportContextValue {
  /** `true` cuando el navegador mide >= 1024px y puede alternar entre Web e iPhone */
  canUseDesktopMode: boolean;
  /** Preferencia explícita del usuario en pantallas de escritorio */
  preferredMode: ViewportMode;
  /** Modo efectivo activo (`web` solo si la pantalla es >= 1024px y el usuario eligió Web) */
  viewMode: ViewportMode;
  /** Atajo booleano para renderizado condicional nativo de Desktop Web */
  isDesktopWeb: boolean;
  /** Ancho visible actual del viewport (actualizado en resize y visualViewport) */
  viewportWidth: number;
  /** Alto visible actual del viewport (actualizado en resize y visualViewport) */
  viewportHeight: number;
  /** Nodo DOM del lienzo móvil 393×852 para portalar modales dentro de la misma escala */
  mobileCanvasEl: HTMLElement | null;
  setMobileCanvasEl: (el: HTMLElement | null) => void;
  setPreferredMode: (mode: ViewportMode) => void;
}

const DEFAULT_VALUE: ViewportContextValue = {
  canUseDesktopMode: false,
  preferredMode: 'web',
  viewMode: 'iphone',
  isDesktopWeb: false,
  viewportWidth: MOBILE_CANVAS_WIDTH,
  viewportHeight: MOBILE_CANVAS_HEIGHT,
  mobileCanvasEl: null,
  setMobileCanvasEl: () => {},
  setPreferredMode: () => {},
};

const ViewportContext = createContext<ViewportContextValue>(DEFAULT_VALUE);

function readViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: MOBILE_CANVAS_WIDTH, height: MOBILE_CANVAS_HEIGHT };
  }
  const vv = window.visualViewport;
  const width = Math.round(vv?.width || window.innerWidth || MOBILE_CANVAS_WIDTH);
  const height = Math.round(
    vv?.height || window.innerHeight || MOBILE_CANVAS_HEIGHT
  );
  return { width, height };
}

function loadPreferredMode(): ViewportMode {
  if (typeof window === 'undefined') return 'web';
  try {
    const saved = window.sessionStorage.getItem(VIEWPORT_STORAGE_KEY);
    if (saved === 'iphone' || saved === 'web') return saved;
  } catch {
    // ignorar si sessionStorage no está disponible
  }
  return 'web';
}

export const ViewportProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [viewportSize, setViewportSize] = useState<{
    width: number;
    height: number;
  }>(readViewportSize);
  const [preferredMode, setPreferredModeState] =
    useState<ViewportMode>(loadPreferredMode);
  const [mobileCanvasEl, setMobileCanvasElState] = useState<HTMLElement | null>(
    null
  );

  const setMobileCanvasEl = useCallback((el: HTMLElement | null) => {
    setMobileCanvasElState(el);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setViewportSize(readViewportSize());
    };
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, {
      passive: true,
    });
    const vv = window.visualViewport;
    vv?.addEventListener('resize', handleResize, { passive: true });
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      vv?.removeEventListener('resize', handleResize);
    };
  }, []);

  const canUseDesktopMode = viewportSize.width >= DESKTOP_BREAKPOINT_PX;
  const isDesktopWeb = canUseDesktopMode && preferredMode === 'web';
  const viewMode: ViewportMode = isDesktopWeb ? 'web' : 'iphone';

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.viewportMode = viewMode;
  }, [viewMode]);

  const setPreferredMode = (mode: ViewportMode) => {
    setPreferredModeState(mode);
    try {
      window.sessionStorage.setItem(VIEWPORT_STORAGE_KEY, mode);
    } catch {
      // ignorar
    }
  };

  return (
    <ViewportContext.Provider
      value={{
        canUseDesktopMode,
        preferredMode,
        viewMode,
        isDesktopWeb,
        viewportWidth: viewportSize.width,
        viewportHeight: viewportSize.height,
        mobileCanvasEl,
        setMobileCanvasEl,
        setPreferredMode,
      }}
    >
      {children}
    </ViewportContext.Provider>
  );
};

export function useViewport(): ViewportContextValue {
  return useContext(ViewportContext);
}
