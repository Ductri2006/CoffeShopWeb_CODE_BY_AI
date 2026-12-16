import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getCopy } from '../i18n/copy.ts';
import type { BrandKey, Locale } from '../types/content.ts';
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from './Icons.tsx';
import type { LightboxAsset } from './MenuSection.tsx';
import { ResponsiveImage } from './ResponsiveImage.tsx';

type ModalPhase = 'closed' | 'entering' | 'open' | 'exiting';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function PosterLightbox({
  locale,
  items,
  activeIndex,
  onClose,
  onSelectIndex,
  onJumpToCategory,
}: {
  locale: Locale;
  items: readonly LightboxAsset[];
  activeIndex: number | null;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
  onJumpToCategory?: (brandId: BrandKey, categoryId: string) => void;
}) {
  const copy = getCopy(locale);
  const titleId = useId();

  const [renderedIndex, setRenderedIndex] = useState<number | null>(activeIndex);
  const [phase, setPhase] = useState<ModalPhase>(
    activeIndex !== null ? 'open' : 'closed',
  );
  const [isZoomed, setIsZoomed] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const zoomScrollRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Emil Kowalski pointer-capture swipe-down state
  const activePointerIdRef = useRef<number | null>(null);
  const startYRef = useRef(0);
  const startTimeRef = useRef(0);
  const isOpenRef = useRef(activeIndex !== null);

  const resetDragVisuals = useCallback((animateSnapBack: boolean) => {
    activePointerIdRef.current = null;
    const stage = stageRef.current;
    const backdrop = backdropRef.current;
    if (stage) {
      if (animateSnapBack && !prefersReducedMotion()) {
        stage.style.transition = 'transform 200ms var(--ease-tactile)';
      } else {
        stage.style.transition = '';
      }
      stage.style.transform = '';
    }
    if (backdrop) {
      backdrop.style.opacity = '';
    }
  }, []);

  // Lifecycle: enter / exit / instant frame switch
  useEffect(() => {
    if (activeIndex !== null && items[activeIndex]) {
      const wasClosed = !isOpenRef.current;
      isOpenRef.current = true;
      setRenderedIndex(activeIndex);
      setIsZoomed(false);

      if (wasClosed) {
        if (document.activeElement instanceof HTMLElement) {
          previousFocusRef.current = document.activeElement;
        }
        if (prefersReducedMotion()) {
          setPhase('open');
        } else {
          setPhase('entering');
          const raf = requestAnimationFrame(() => {
            setPhase('open');
          });
          return () => cancelAnimationFrame(raf);
        }
      } else {
        // 0ms instant frame swap when cycling while already open
        setPhase('open');
      }
      return undefined;
    }

    if (isOpenRef.current) {
      isOpenRef.current = false;
      if (prefersReducedMotion()) {
        setPhase('closed');
        setRenderedIndex(null);
        setIsZoomed(false);
        return undefined;
      }
      setPhase('exiting');
      const timer = window.setTimeout(() => {
        setPhase('closed');
        setRenderedIndex(null);
        setIsZoomed(false);
      }, 160);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [activeIndex, items]);

  // Reset scroll offset when switching slides or toggling zoom
  useEffect(() => {
    if (zoomScrollRef.current) {
      zoomScrollRef.current.scrollTop = 0;
      zoomScrollRef.current.scrollLeft = 0;
    }
  }, [renderedIndex, isZoomed]);

  // Lock body scroll, mark #root inert, focus close button, restore focus on close
  const isMounted = renderedIndex !== null && phase !== 'closed';

  useEffect(() => {
    if (!isMounted) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rootEl = document.getElementById('root');
    const prevAriaHidden = rootEl?.getAttribute('aria-hidden') ?? null;
    if (rootEl) {
      rootEl.setAttribute('inert', '');
      rootEl.setAttribute('aria-hidden', 'true');
    }

    const focusTimer = requestAnimationFrame(() => {
      const closeBtn = closeBtnRef.current;
      if (closeBtn) {
        closeBtn.focus();
      }
      if (!closeBtn || document.activeElement !== closeBtn) {
        dialogRef.current?.focus();
      }
    });

    return () => {
      cancelAnimationFrame(focusTimer);
      document.body.style.overflow = previousOverflow;
      if (rootEl) {
        rootEl.removeAttribute('inert');
        if (prevAriaHidden === null) {
          rootEl.removeAttribute('aria-hidden');
        } else {
          rootEl.setAttribute('aria-hidden', prevAriaHidden);
        }
      }
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && typeof prev.focus === 'function' && prev.isConnected) {
        prev.focus();
      }
    };
  }, [isMounted]);

  // Window blur cleanup for active drag
  useEffect(() => {
    if (!isMounted) {
      return undefined;
    }
    const handleBlur = () => resetDragVisuals(false);
    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, [isMounted, resetDragVisuals]);

  // Keyboard navigation: Escape, ArrowLeft, ArrowRight, Tab trap
  useEffect(() => {
    if (!isMounted || renderedIndex === null) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'ArrowLeft' && items.length > 1) {
        event.preventDefault();
        const prevIndex = (renderedIndex - 1 + items.length) % items.length;
        onSelectIndex(prevIndex);
        return;
      }

      if (event.key === 'ArrowRight' && items.length > 1) {
        event.preventDefault();
        const nextIndex = (renderedIndex + 1) % items.length;
        onSelectIndex(nextIndex);
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const current = document.activeElement;
        const isInside =
          current instanceof Node && dialogRef.current.contains(current);

        if (!isInside) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }

        if (event.shiftKey) {
          if (current === first || current === dialogRef.current) {
            event.preventDefault();
            last.focus();
          }
        } else if (current === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (!dialogRef.current) return;
      const target = event.target;
      if (target instanceof Node && !dialogRef.current.contains(target)) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);
        (focusables[0] ?? dialogRef.current).focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, [isMounted, renderedIndex, items.length, onClose, onSelectIndex]);

  if (!isMounted || renderedIndex === null) {
    return null;
  }

  const asset = items[renderedIndex];
  if (!asset) {
    return null;
  }

  const canNavigate = items.length > 1;
  const isPoster = asset.kind === 'poster';
  const jumpCategoryLabel =
    locale === 'vi' ? 'Xem bảng chữ mục này' : 'View dishes in menu';

  const handlePrev = () => {
    if (!canNavigate) return;
    onSelectIndex((renderedIndex - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    if (!canNavigate) return;
    onSelectIndex((renderedIndex + 1) % items.length);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isZoomed) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (activePointerIdRef.current !== null) return;
    if ((event.target as HTMLElement).closest('button, a')) return;

    activePointerIdRef.current = event.pointerId;
    startYRef.current = event.clientY;
    startTimeRef.current = performance.now();

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }

    if (stageRef.current) {
      stageRef.current.style.transition = 'none';
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return;
    const rawDeltaY = event.clientY - startYRef.current;
    const dampedY = rawDeltaY < 0 ? rawDeltaY * 0.22 : rawDeltaY;

    if (stageRef.current) {
      stageRef.current.style.transform = `translate3d(0, ${dampedY}px, 0)`;
    }
    if (backdropRef.current) {
      const nextOpacity = Math.max(0.42, 0.9 - Math.max(0, dampedY) / 460);
      backdropRef.current.style.opacity = String(nextOpacity);
    }
  };

  const finishPointerDrag = (
    event: React.PointerEvent<HTMLDivElement>,
    allowDismiss: boolean,
  ) => {
    if (activePointerIdRef.current !== event.pointerId) return;

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    const deltaY = event.clientY - startYRef.current;
    const elapsedMs = Math.max(performance.now() - startTimeRef.current, 1);
    const velocity = deltaY / elapsedMs;

    if (allowDismiss && (deltaY >= 100 || (deltaY > 24 && velocity > 0.11))) {
      resetDragVisuals(false);
      onClose();
      return;
    }

    resetDragVisuals(true);
  };

  const stageMotionStyle: React.CSSProperties =
    phase === 'entering'
      ? {
          opacity: 0,
          transform: 'scale(0.95)',
          transition:
            'transform 240ms var(--ease-tactile), opacity 240ms var(--ease-tactile)',
        }
      : phase === 'exiting'
        ? {
            opacity: 0,
            transform: 'scale(0.95)',
            transition:
              'transform 160ms var(--ease-tactile), opacity 160ms var(--ease-tactile)',
          }
        : {
            opacity: 1,
            transform: 'scale(1)',
            transition:
              'transform 240ms var(--ease-tactile), opacity 240ms var(--ease-tactile)',
          };

  const backdropStyle: React.CSSProperties = {
    opacity: phase === 'open' ? 1 : 0,
    transition:
      phase === 'exiting'
        ? 'opacity 160ms ease'
        : 'opacity 220ms var(--ease-tactile)',
  };

  const content = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      data-surface="deep"
      className="menu-viewer fixed inset-0 z-50 flex flex-col justify-between p-3 sm:p-5 outline-none"
    >
      {/* Backdrop */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        onClick={onClose}
        style={backdropStyle}
        className="absolute inset-0 bg-[#101d18]/95"
      />

      {/* Top toolbar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[var(--ink-on-deep)]">
        <div className="min-w-0 pr-2">
          <p
            id={titleId}
            className="font-display text-base sm:text-lg font-semibold text-[var(--ink-on-deep)] truncate"
          >
            {asset.title}
          </p>
          {(asset.subtitle || asset.priceLabel || canNavigate) ? (
            <p className="text-xs sm:text-sm text-[var(--ink-on-deep-muted)] flex flex-wrap items-center gap-x-3 gap-y-0.5">
              {asset.subtitle ? <span>{asset.subtitle}</span> : null}
              {asset.priceLabel ? (
                <span className="tabular font-semibold text-[var(--accent-luminous)]">
                  {asset.priceLabel}
                </span>
              ) : null}
              {canNavigate ? (
                <span className="tabular">
                  {renderedIndex + 1} / {items.length}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {isPoster ? (
            <button
              type="button"
              onClick={() => setIsZoomed((prev) => !prev)}
              aria-pressed={isZoomed}
              className="btn-tactile btn-tactile-compact btn-secondary-deep min-h-[44px] text-xs sm:text-sm"
            >
              {isZoomed ? <ZoomOutIcon size={16} /> : <ZoomInIcon size={16} />}
              <span>
                {isZoomed ? copy.menu.zoomOutLabel : copy.menu.zoomInLabel}
              </span>
            </button>
          ) : null}

          {asset.targetBrandId && asset.targetCategoryId && onJumpToCategory ? (
            <button
              type="button"
              onClick={() => {
                onJumpToCategory(asset.targetBrandId!, asset.targetCategoryId!);
                onClose();
              }}
              className="btn-tactile btn-tactile-compact btn-primary-deep btn-arrow min-h-[44px] text-xs sm:text-sm"
            >
              <span>{jumpCategoryLabel}</span>
              <ArrowRightIcon size={16} className="btn-arrow__icon" />
            </button>
          ) : null}

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={copy.menu.closePosterLabel}
            className="btn-tactile btn-tactile-compact btn-secondary-deep min-w-[44px] min-h-[44px]"
          >
            <CloseIcon size={18} />
          </button>
        </div>
      </div>

      {/* Main swipe-down stage */}
      <div
        ref={stageRef}
        style={stageMotionStyle}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointerDrag(e, true)}
        onPointerCancel={(e) => finishPointerDrag(e, false)}
        onLostPointerCapture={(e) => finishPointerDrag(e, false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
        className="relative z-10 my-auto flex items-center justify-center py-3 select-none"
      >
        {canNavigate ? (
          <button
            type="button"
            onClick={handlePrev}
            aria-label={copy.menu.previousPosterLabel}
            className="btn-tactile btn-tactile-compact btn-secondary-deep hidden sm:inline-flex mr-3 min-w-[44px] min-h-[44px] shrink-0"
          >
            <ChevronLeftIcon size={20} />
          </button>
        ) : null}

        <div
          ref={zoomScrollRef}
          className={
            isZoomed
              ? 'max-h-[72vh] max-w-[92vw] overflow-auto rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)]'
              : 'max-h-[72vh] max-w-[92vw] overflow-hidden rounded-[3px] border border-[var(--border-deep-hairline)] bg-[var(--surface-deep)]'
          }
        >
          <ResponsiveImage
            src={asset.src}
            sizes={
              isPoster
                ? isZoomed
                  ? '1600px'
                  : 'min(92vw, 900px)'
                : 'min(100vw, 800px)'
            }
            alt={asset.title}
            loading="eager"
            decoding="async"
            draggable={false}
            pictureClassName="contents"
            className={
              isPoster
                ? isZoomed
                  ? 'block w-[180%] max-w-none h-auto'
                  : 'block max-h-[72vh] w-auto max-w-[92vw] object-contain'
                : 'block max-h-[72vh] w-full max-w-[min(92vw,640px)] object-contain'
            }
          />
        </div>

        {canNavigate ? (
          <button
            type="button"
            onClick={handleNext}
            aria-label={copy.menu.nextPosterLabel}
            className="btn-tactile btn-tactile-compact btn-secondary-deep hidden sm:inline-flex ml-3 min-w-[44px] min-h-[44px] shrink-0"
          >
            <ChevronRightIcon size={20} />
          </button>
        ) : null}
      </div>

      {/* Bottom mobile prev/next bar (when multiple items) */}
      <div className="relative z-10 flex items-center justify-center gap-3 sm:hidden">
        {canNavigate ? (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label={copy.menu.previousPosterLabel}
              className="btn-tactile btn-tactile-compact btn-secondary-deep min-w-[44px] min-h-[44px]"
            >
              <ChevronLeftIcon size={18} />
              <span className="text-xs">{copy.menu.previousPosterLabel}</span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={copy.menu.nextPosterLabel}
              className="btn-tactile btn-tactile-compact btn-secondary-deep min-w-[44px] min-h-[44px]"
            >
              <span className="text-xs">{copy.menu.nextPosterLabel}</span>
              <ChevronRightIcon size={18} />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(content, document.body);
}
