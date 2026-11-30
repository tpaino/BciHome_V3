import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useViewport } from '../../context/ViewportContext';
import { OverlayScrollArea } from './OverlayScrollArea';

interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Cuando es `true`, ajusta estrictamente la altura al contenido con espaciado compacto */
  compact?: boolean;
  /** Ancho opcional del diálogo en Modo Web Desktop */
  desktopSize?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}

/**
 * Componente de diálogo modal adaptativo:
 * - En Modo iPhone (`393 × 852`, tanto simulador Web como celular real escalado):
 *   Bottom Sheet portaleado dentro del lienzo móvil (`position: absolute; inset: 0;`)
 *   anclado en `bottom: 0` sin franjas oscuras externas.
 * - En Modo Web Desktop: diálogo `<dialog>` nativo centrado (`rounded-2xl`, sombra profunda).
 */
export const ModalDialog: React.FC<ModalDialogProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  compact = false,
  desktopSize = 'md',
  children,
}) => {
  const { isDesktopWeb, mobileCanvasEl } = useViewport();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  const useMobilePortal = !isDesktopWeb && Boolean(mobileCanvasEl);

  // Sincronización con `<dialog>` nativo cuando NO se usa el portal móvil
  useEffect(() => {
    if (useMobilePortal) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen, useMobilePortal]);

  // Listeners del `<dialog>` nativo
  useEffect(() => {
    if (useMobilePortal) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const card = dialog.querySelector('[data-dialog-card]');
      if (!card) return false;
      const r = card.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onClose, useMobilePortal]);

  // Cierre con Escape cuando se renderiza dentro del lienzo móvil escalado
  useEffect(() => {
    if (!useMobilePortal || !isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [useMobilePortal, isOpen, onClose]);

  if (!isOpen) return null;

  const desktopWidthClass =
    desktopSize === 'xl'
      ? 'w-[min(92vw,896px)]'
      : desktopSize === 'lg'
      ? 'w-[min(92vw,560px)]'
      : desktopSize === 'sm' || compact
      ? 'w-[min(92vw,420px)]'
      : 'w-[min(92vw,490px)]';

  const handleCloseClick = () => {
    if (useMobilePortal) {
      onClose();
    } else {
      dialogRef.current?.close();
    }
  };

  const card = (
    <div
      data-dialog-card
      className={
        isDesktopWeb
          ? `${desktopWidthClass} mx-auto bg-white rounded-2xl shadow-2xl border border-[var(--border-card)] flex flex-col overflow-hidden ${
              compact ? 'h-auto max-h-[80dvh]' : 'max-h-[86dvh]'
            }`
          : `w-full mx-auto bg-white rounded-t-3xl shadow-2xl border-t border-[var(--border-card)] flex flex-col overflow-hidden bci-sheet-enter ${
              compact ? 'h-auto max-h-[68%]' : 'max-h-[88%]'
            }`
      }
    >
      {/* Indicador superior tipo sheet móvil (solo en Modo iPhone) */}
      {!isDesktopWeb && (
        <div className={`${compact ? 'pt-2 pb-0.5' : 'pt-2.5 pb-1'} flex justify-center`}>
          <div
            aria-hidden="true"
            className="w-10 h-1.5 rounded-full bg-[var(--border-card)]"
          />
        </div>
      )}

      {/* Cabecera del modal */}
      <div
        className={`px-5 ${
          isDesktopWeb
            ? compact
              ? 'py-3.5'
              : 'py-4'
            : compact
            ? 'pt-1.5 pb-2.5'
            : 'pt-2 pb-3.5'
        } border-b border-[var(--border-card)] flex items-center justify-between gap-3`}
      >
        <div>
          <h2
            id={titleId}
            className="bci-subtitle text-[var(--gray-dark)]"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="bci-footnote text-[var(--gray-semidark)] mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleCloseClick}
          aria-label="Cerrar ventana"
          className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-[var(--gray-dark)] hover:bg-[var(--surface-page)] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Contenido con scrollbar vertical superpuesto (overlay real) */}
      <OverlayScrollArea
        className="flex-1 min-h-0"
        contentClassName={
          compact
            ? isDesktopWeb
              ? 'px-5 pt-4 pb-8'
              : 'px-4 pt-3.5 pb-8'
            : isDesktopWeb
            ? 'px-5 pt-5 pb-8 space-y-4'
            : 'px-4 pt-4 pb-8 space-y-4'
        }
      >
        {children}
      </OverlayScrollArea>
    </div>
  );

  // En móvil (real escalado o simulador 393×852), renderizar dentro del mismo lienzo con `position: absolute; inset: 0;`
  if (useMobilePortal && mobileCanvasEl) {
    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
        className="absolute inset-0 z-50 flex flex-col justify-end bg-slate-900/55 backdrop-blur-[2px]"
      >
        {card}
      </div>,
      mobileCanvasEl
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      closedby="any"
      className={isDesktopWeb ? undefined : 'bci-sheet-dialog'}
    >
      {isDesktopWeb ? (
        card
      ) : (
        <div className="fixed inset-0 w-screen h-dvh flex flex-col justify-end bg-slate-900/55 backdrop-blur-[2px]">
          {card}
        </div>
      )}
    </dialog>
  );
};
