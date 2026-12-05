import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Maximize2, Minimize2, Shirt, User, ZoomIn } from 'lucide-react';
import type { GarmentProduct } from '../data/products';
import { prefersReducedMotion } from '../animations/gsapAnimations';

export type GalleryViewMode = 'isolated' | 'model';

interface ProductGalleryProps {
  product: GarmentProduct;
  viewMode: GalleryViewMode;
  onViewModeChange: (mode: GalleryViewMode) => void;
}

export const ProductGallery: React.FC<ProductGalleryProps> = ({
  product,
  viewMode,
  onViewModeChange,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const spotRef = useRef<HTMLDivElement | null>(null);

  const [isolatedSrc, setIsolatedSrc] = useState(product.isolatedImage);
  const [modelSrc, setModelSrc] = useState(product.modelImage);

  const [zoomActive, setZoomActive] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [pointerInsideStage, setPointerInsideStage] = useState(false);

  const motionRef = useRef({ rx: 0, ry: 0, lx: 50, ly: 45, light: 0 });
  const quickTiltRef = useRef<{
    rx: gsap.QuickToFunc;
    ry: gsap.QuickToFunc;
    lx: gsap.QuickToFunc;
    ly: gsap.QuickToFunc;
    light: gsap.QuickToFunc;
  } | null>(null);

  useEffect(() => {
    setIsolatedSrc(product.isolatedImage);
    setModelSrc(product.modelImage);
    setZoomActive(false);
    setZoomScale(1);
    setZoomOrigin({ x: 50, y: 50 });
  }, [product.id, product.isolatedImage, product.modelImage]);

  useEffect(() => {
    if (!zoomActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomActive(false);
        setZoomScale(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomActive]);

  // Subtle backlight strictly BEHIND garment and model (z-0), zero front light
  useEffect(() => {
    const tiltEl = tiltRef.current;
    const spotEl = spotRef.current;
    if (!tiltEl || !spotEl) return;

    const reduced = prefersReducedMotion();
    const dur = reduced ? 0.05 : 0.36;
    const state = motionRef.current;

    const sync = () => {
      tiltEl.style.transform = `perspective(1100px) rotateX(${state.rx.toFixed(
        2
      )}deg) rotateY(${state.ry.toFixed(2)}deg)`;

      const xPct = state.lx.toFixed(1);
      const yPct = state.ly.toFixed(1);
      spotEl.style.opacity = state.light.toFixed(3);
      spotEl.style.background = `radial-gradient(ellipse 78% 68% at ${xPct}% ${yPct}%, rgba(245, 245, 245, 0.085) 0%, rgba(245, 245, 245, 0.03) 42%, transparent 82%)`;
    };

    quickTiltRef.current = {
      rx: gsap.quickTo(state, 'rx', { duration: dur, ease: 'power3.out', onUpdate: sync }),
      ry: gsap.quickTo(state, 'ry', { duration: dur, ease: 'power3.out' }),
      lx: gsap.quickTo(state, 'lx', { duration: 0.42, ease: 'power3.out', onUpdate: sync }),
      ly: gsap.quickTo(state, 'ly', { duration: 0.42, ease: 'power3.out' }),
      light: gsap.quickTo(state, 'light', { duration: 0.45, ease: 'power2.out', onUpdate: sync }),
    };

    return () => {
      gsap.killTweensOf(state);
    };
  }, []);

  // Scroll-to-zoom inside photo frame ONLY when zoom mode is activated and cursor is inside
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !zoomActive || !pointerInsideStage) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const step = e.deltaY < 0 ? 0.18 : -0.18;
      setZoomScale((prev) =>
        Number(Math.max(1.0, Math.min(2.8, prev + step)).toFixed(2))
      );
    };

    stage.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      stage.removeEventListener('wheel', handleWheel);
    };
  }, [zoomActive, pointerInsideStage]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    const q = quickTiltRef.current;
    if (!stage || !q) return;

    setPointerInsideStage(true);

    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    q.lx(18 + u * 64);
    q.ly(16 + v * 68);
    q.light(1);

    if (zoomActive) {
      setZoomOrigin({ x: Number((u * 100).toFixed(1)), y: Number((v * 100).toFixed(1)) });
    }

    if (!zoomActive && !prefersReducedMotion()) {
      const nx = u * 2 - 1;
      const ny = -(v * 2 - 1);
      q.ry(nx * 3.8);
      q.rx(-ny * 2.8);
    } else if (zoomActive) {
      q.rx(0);
      q.ry(0);
    }
  };

  const handleStagePointerLeave = () => {
    setPointerInsideStage(false);
    const q = quickTiltRef.current;
    if (!q) return;
    q.rx(0);
    q.ry(0);
    q.light(0);
  };

  const toggleZoomMode = (clientX?: number, clientY?: number) => {
    if (zoomActive) {
      setZoomActive(false);
      setZoomScale(1);
      return;
    }

    const stage = stageRef.current;
    if (stage && clientX !== undefined && clientY !== undefined) {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const v = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
        setZoomOrigin({ x: Number((u * 100).toFixed(1)), y: Number((v * 100).toFixed(1)) });
      }
    }
    setZoomActive(true);
    setZoomScale(1.35);
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    toggleZoomMode(e.clientX, e.clientY);
  };

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col gap-3 lg:max-w-none">
      <div
        ref={stageRef}
        data-lenis-prevent={zoomActive && pointerInsideStage ? 'true' : undefined}
        onClick={handleStageClick}
        onPointerEnter={() => setPointerInsideStage(true)}
        onPointerMove={handleStagePointerMove}
        onPointerLeave={handleStagePointerLeave}
        className={`product-stage-surface relative aspect-[4/4.4] w-full overflow-hidden border bg-[#111111] transition-colors ${
          zoomActive
            ? 'cursor-zoom-out border-[#858585]'
            : 'cursor-zoom-in border-[#202020]'
        }`}
      >
        {/* Subtle studio light strictly BEHIND garment and model (z-0) */}
        <div
          ref={spotRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute inset-0 z-0"
        />

        <div
          ref={tiltRef}
          className="relative z-10 h-full w-full will-change-transform"
        >
          <div
            style={{
              transform: `scale(${zoomScale})`,
              transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
            }}
            className="relative flex h-full w-full items-center justify-center transition-transform duration-150 ease-out"
          >
            {/* Keep both isolated shirt and model mounted for instant switching */}
            <img
              src={isolatedSrc}
              alt={`${product.name} ${product.colorName} — Foto da peça isolada`}
              referrerPolicy="no-referrer"
              onError={() => {
                if (isolatedSrc !== product.isolatedFallback) {
                  setIsolatedSrc(product.isolatedFallback);
                }
              }}
              className={`h-full w-full object-contain p-4 sm:p-6 ${
                viewMode === 'isolated'
                  ? 'relative opacity-100'
                  : 'pointer-events-none invisible absolute inset-0 opacity-0'
              }`}
            />

            <img
              src={modelSrc}
              alt={`${product.name} ${product.colorName} vestida no modelo em estúdio`}
              referrerPolicy="no-referrer"
              onError={() => {
                if (modelSrc !== product.modelFallback) {
                  setModelSrc(product.modelFallback);
                }
              }}
              className={`h-full w-full object-contain p-4 sm:p-6 ${
                viewMode === 'model'
                  ? 'relative opacity-100'
                  : 'pointer-events-none invisible absolute inset-0 opacity-0'
              }`}
            />
          </div>
        </div>

        {/* Zoom Mode indicator */}
        <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-2">
          {zoomActive ? (
            <span className="inline-flex items-center gap-1.5 border border-[#858585] bg-[#080808]/95 px-2.5 py-1 text-[11px] font-medium text-[#F5F5F5]">
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-mono-tabular">{zoomScale.toFixed(1)}×</span>
              <span className="text-[#858585]">· Role para ajustar · Clique para sair</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 border border-[#202020] bg-[#080808]/85 px-2.5 py-1 text-[10px] text-[#858585]">
              <ZoomIn className="h-3 w-3" aria-hidden="true" />
              <span>Clique na foto para aproximar</span>
            </span>
          )}
        </div>

        {/* Zoom Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleZoomMode();
          }}
          aria-pressed={zoomActive}
          aria-label={zoomActive ? 'Sair do modo de aproximação' : 'Ativar modo de aproximação'}
          className="absolute top-3 right-3 z-20 inline-flex h-8 w-8 items-center justify-center border border-[#202020] bg-[#080808]/90 text-[#F5F5F5] transition-colors hover:border-[#858585] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5]"
        >
          {zoomActive ? (
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {/* Bottom-left View Mode Switcher */}
        <div className="absolute bottom-3 left-3 z-20 flex items-center border border-[#202020] bg-[#080808]/95 p-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewModeChange('isolated');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] ${
              viewMode === 'isolated'
                ? 'bg-[#F5F5F5] text-[#080808]'
                : 'text-[#858585] hover:text-[#F5F5F5]'
            }`}
          >
            <Shirt className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Peça</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewModeChange('model');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5F5F5] ${
              viewMode === 'model'
                ? 'bg-[#F5F5F5] text-[#080808]'
                : 'text-[#858585] hover:text-[#F5F5F5]'
            }`}
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Modelo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
