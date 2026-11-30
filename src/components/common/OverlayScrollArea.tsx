import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

interface OverlayScrollAreaProps {
  children: React.ReactNode;
  as?: 'div' | 'main';
  id?: string;
  /** Clases del contenedor envolvente (ej. `flex-1 min-h-0 w-full`) */
  className?: string;
  /** Clases del contenedor interno scrolleable (padding, grid, space-y, etc.) */
  contentClassName?: string;
  /** Estilos inline opcionales para el nodo scrolleable interno (ej. `overflowAnchor`) */
  contentStyle?: React.CSSProperties;
  /** Ref opcional hacia el nodo scrolleable interno */
  contentRef?: React.MutableRefObject<HTMLDivElement | null>;
  /** Identificador opcional (`data-bci-scroller`) en el nodo scrolleable interno */
  scrollerName?: string;
  /** Cuando es true, renderiza un contenedor plano sin overflow ni barra flotante (útil para alternar móvil/web) */
  disabled?: boolean;
  /** Tono de fondo para ajustar la opacidad del indicador flotante */
  tone?: 'light' | 'dark';
}

interface ThumbMetrics {
  hasOverflow: boolean;
  thumbHeight: number;
  thumbTop: number;
}

const TRACK_VERTICAL_INSET = 4;
const MIN_THUMB_HEIGHT = 28;

/**
 * Contenedor con scrollbar vertical 100% superpuesto (overlay real):
 * - Oculta el scrollbar nativo (cero reserva de ancho en Chrome/Edge/Firefox/Safari).
 * - Superpone una cápsula delgada (3.5px) sin riel de fondo ni flechas, `pointer-events: none`.
 * - Se actualiza con `scroll`, `ResizeObserver` y `MutationObserver` y solo aparece si hay desborde real.
 */
export const OverlayScrollArea: React.FC<OverlayScrollAreaProps> = ({
  children,
  as = 'div',
  id,
  className = '',
  contentClassName = '',
  contentStyle,
  contentRef,
  scrollerName,
  disabled = false,
  tone = 'light',
}) => {
  const internalRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

  const [isHovered, setIsHovered] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);
  const [metrics, setMetrics] = useState<ThumbMetrics>({
    hasOverflow: false,
    thumbHeight: 0,
    thumbTop: 0,
  });

  const setScrollerRef = useCallback(
    (node: HTMLDivElement | null) => {
      internalRef.current = node;
      if (contentRef) {
        contentRef.current = node;
      }
    },
    [contentRef]
  );

  const measure = useCallback(() => {
    const el = internalRef.current;
    if (!el) return;

    const { scrollTop, scrollHeight, clientHeight } = el;
    const maxScroll = scrollHeight - clientHeight;

    if (maxScroll <= 1 || clientHeight <= TRACK_VERTICAL_INSET * 2) {
      setMetrics((prev) =>
        prev.hasOverflow
          ? { hasOverflow: false, thumbHeight: 0, thumbTop: 0 }
          : prev
      );
      return;
    }

    const trackHeight = clientHeight - TRACK_VERTICAL_INSET * 2;
    const rawHeight = (clientHeight / scrollHeight) * trackHeight;
    const thumbHeight = Math.max(
      MIN_THUMB_HEIGHT,
      Math.min(trackHeight, Math.round(rawHeight))
    );
    const maxThumbTop = Math.max(0, trackHeight - thumbHeight);
    const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));
    const thumbTop = ratio * maxThumbTop;

    setMetrics((prev) => {
      if (
        prev.hasOverflow &&
        prev.thumbHeight === thumbHeight &&
        Math.abs(prev.thumbTop - thumbTop) < 0.5
      ) {
        return prev;
      }
      return { hasOverflow: true, thumbHeight, thumbTop };
    });
  }, []);

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      measure();
    });
  }, [measure]);

  useLayoutEffect(() => {
    if (disabled) return;
    measure();
  }, [disabled, measure, children]);

  useEffect(() => {
    if (disabled) return;
    const el = internalRef.current;
    if (!el) return;

    const handleScroll = () => {
      measure();
      setIsScrolling(true);
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
      scrollTimerRef.current = window.setTimeout(() => {
        setIsScrolling(false);
      }, 650);
    };

    el.addEventListener('scroll', handleScroll, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleMeasure);
      resizeObserver.observe(el);
      if (el.firstElementChild) {
        resizeObserver.observe(el.firstElementChild);
      }
    }

    let mutationObserver: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(scheduleMeasure);
      mutationObserver.observe(el, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['open', 'class', 'style'],
      });
    }

    window.addEventListener('resize', scheduleMeasure);

    return () => {
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', scheduleMeasure);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, [disabled, measure, scheduleMeasure]);

  const Component = as;

  if (disabled) {
    if (as === 'main') {
      return (
        <main id={id} style={contentStyle} className={className}>
          {children}
        </main>
      );
    }
    return (
      <div
        id={id}
        ref={setScrollerRef}
        style={contentStyle}
        className={className}
      >
        {children}
      </div>
    );
  }

  const isActive = isScrolling || isHovered;
  const thumbToneClass =
    tone === 'dark'
      ? isActive
        ? 'bci-overlay-thumb-dark-active'
        : 'bci-overlay-thumb-dark'
      : isActive
      ? 'bci-overlay-thumb-light-active'
      : 'bci-overlay-thumb-light';

  return (
    <Component
      id={id}
      className={`relative flex flex-col overflow-hidden ${className}`}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
    >
      <div
        ref={setScrollerRef}
        data-bci-scroller={scrollerName}
        style={contentStyle}
        className={`flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden no-scrollbar ${contentClassName}`}
      >
        {children}
      </div>

      {metrics.hasOverflow && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[4px] bottom-[4px] right-[2px] w-[4px] z-40"
        >
          <div
            className={`w-[3.5px] rounded-full transition-colors duration-150 will-change-transform ${thumbToneClass}`}
            style={{
              height: `${metrics.thumbHeight}px`,
              transform: `translate3d(0, ${metrics.thumbTop}px, 0)`,
            }}
          />
        </div>
      )}
    </Component>
  );
};
