import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowUpRight, Layers } from 'lucide-react';
import { formatCurrencyBRL, type GarmentProduct } from '../data/products';
import { prefersReducedMotion } from '../animations/gsapAnimations';
import { useStore } from '../context/StoreContext';

interface ProductCardProps {
  product: GarmentProduct;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { requestCatalogColorSelection } = useStore();
  const hasAnyAvailableSize = Object.values(product.sizeAvailability).some(Boolean);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const tiltLayerRef = useRef<HTMLDivElement | null>(null);
  const backGlowRef = useRef<HTMLDivElement | null>(null);
  const frontSheenRef = useRef<HTMLDivElement | null>(null);
  const modelImgRef = useRef<HTMLImageElement | null>(null);
  const isolatedImgRef = useRef<HTMLImageElement | null>(null);

  const [modelSrc, setModelSrc] = useState(product.modelImage);
  const [isolatedSrc, setIsolatedSrc] = useState(product.isolatedImage);
  const [showingIsolated, setShowingIsolated] = useState(false);

  const motionRef = useRef<{
    rx: number;
    ry: number;
    tx: number;
    ty: number;
    lx: number;
    ly: number;
    light: number;
  }>({ rx: 0, ry: 0, tx: 0, ty: 0, lx: 50, ly: 45, light: 0 });

  const quickRef = useRef<{
    rx: gsap.QuickToFunc;
    ry: gsap.QuickToFunc;
    tx: gsap.QuickToFunc;
    ty: gsap.QuickToFunc;
    lx: gsap.QuickToFunc;
    ly: gsap.QuickToFunc;
    light: gsap.QuickToFunc;
  } | null>(null);

  useEffect(() => {
    setModelSrc(product.modelImage);
    setIsolatedSrc(product.isolatedImage);
  }, [product.modelImage, product.isolatedImage]);

  useEffect(() => {
    const tiltEl = tiltLayerRef.current;
    const backGlowEl = backGlowRef.current;
    const frontSheenEl = frontSheenRef.current;
    if (!tiltEl || !backGlowEl || !frontSheenEl) return;

    const reduced = prefersReducedMotion();
    const tiltDur = reduced ? 0.05 : 0.38;
    const lightDur = reduced ? 0.05 : 0.42;
    const state = motionRef.current;

    const syncStyles = () => {
      tiltEl.style.transform = `perspective(1050px) translate3d(${state.tx.toFixed(
        2
      )}px, ${state.ty.toFixed(2)}px, 0) rotateX(${state.rx.toFixed(
        2
      )}deg) rotateY(${state.ry.toFixed(2)}deg)`;

      const xPct = state.lx.toFixed(1);
      const yPct = state.ly.toFixed(1);

      backGlowEl.style.opacity = state.light.toFixed(3);
      backGlowEl.style.background = `radial-gradient(ellipse 84% 74% at ${xPct}% ${yPct}%, rgba(245, 245, 245, 0.17) 0%, rgba(245, 245, 245, 0.07) 42%, rgba(245, 245, 245, 0.02) 68%, transparent 90%)`;

      frontSheenEl.style.opacity = (state.light * 0.78).toFixed(3);
      frontSheenEl.style.background = `radial-gradient(ellipse 72% 64% at ${xPct}% ${yPct}%, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.065) 48%, transparent 82%)`;
    };

    quickRef.current = {
      rx: gsap.quickTo(state, 'rx', {
        duration: tiltDur,
        ease: 'power3.out',
        onUpdate: syncStyles,
      }),
      ry: gsap.quickTo(state, 'ry', {
        duration: tiltDur,
        ease: 'power3.out',
        onUpdate: syncStyles,
      }),
      tx: gsap.quickTo(state, 'tx', {
        duration: tiltDur,
        ease: 'power3.out',
      }),
      ty: gsap.quickTo(state, 'ty', {
        duration: tiltDur,
        ease: 'power3.out',
      }),
      lx: gsap.quickTo(state, 'lx', {
        duration: lightDur,
        ease: 'power3.out',
        onUpdate: syncStyles,
      }),
      ly: gsap.quickTo(state, 'ly', {
        duration: lightDur,
        ease: 'power3.out',
        onUpdate: syncStyles,
      }),
      light: gsap.quickTo(state, 'light', {
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: syncStyles,
      }),
    };

    return () => {
      gsap.killTweensOf(state);
    };
  }, []);

  const animateToIsolated = (showIsolated: boolean) => {
    setShowingIsolated(showIsolated);
    const modelEl = modelImgRef.current;
    const isolatedEl = isolatedImgRef.current;
    if (!modelEl || !isolatedEl) return;

    const reduced = prefersReducedMotion();
    const dur = reduced ? 0.08 : 0.46;

    gsap.killTweensOf([modelEl, isolatedEl]);

    if (showIsolated) {
      gsap.to(modelEl, {
        opacity: 0,
        scale: 0.96,
        y: 10,
        duration: dur,
        ease: 'power3.out',
      });
      gsap.fromTo(
        isolatedEl,
        { opacity: 0, scale: 1.045, y: -6 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: dur,
          ease: 'power3.out',
        }
      );
    } else {
      gsap.to(isolatedEl, {
        opacity: 0,
        scale: 1.03,
        y: -6,
        duration: dur,
        ease: 'power3.out',
      });
      gsap.to(modelEl, {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: dur,
        ease: 'power3.out',
      });
    }
  };

  const updateCursorInteraction = (
    clientX: number,
    clientY: number,
    snapLight = false
  ) => {
    const stage = stageRef.current;
    const q = quickRef.current;
    if (!stage || !q) return;

    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const nx = u * 2 - 1;
    const ny = -(v * 2 - 1);

    const clampedLx = 18 + u * 64;
    const clampedLy = 16 + v * 68;

    if (snapLight) {
      motionRef.current.lx = clampedLx;
      motionRef.current.ly = clampedLy;
    } else {
      q.lx(clampedLx);
      q.ly(clampedLy);
    }
    q.light(1);

    if (!prefersReducedMotion()) {
      q.ry(nx * 6.2);
      q.rx(-ny * 4.8);
      q.tx(nx * 7);
      q.ty(-ny * 6);
    }
  };

  const resetCursorInteraction = () => {
    const q = quickRef.current;
    if (!q) return;
    q.rx(0);
    q.ry(0);
    q.tx(0);
    q.ty(0);
    q.light(0);
  };

  const handleToggleMobileView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    animateToIsolated(!showingIsolated);
  };

  const handleSelectGarment = () => {
    void requestCatalogColorSelection(product.slug, false);
  };

  return (
    <article data-catalog-item className="group flex flex-col">
      <div
        ref={stageRef}
        data-catalog-frame
        onPointerEnter={(e) => {
          animateToIsolated(true);
          updateCursorInteraction(e.clientX, e.clientY, true);
        }}
        onPointerMove={(e) => updateCursorInteraction(e.clientX, e.clientY)}
        onPointerLeave={() => {
          animateToIsolated(false);
          resetCursorInteraction();
        }}
        className="editorial-image-stage relative block aspect-[4/4.5] w-full overflow-hidden border border-[#202020] bg-[#111111] text-left transition-colors duration-300 group-hover:border-[#858585]/70"
      >
        <div
          ref={backGlowRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute inset-0 z-0"
        />

        <div
          ref={tiltLayerRef}
          className="pointer-events-none relative z-10 flex h-full w-full items-center justify-center p-4 will-change-transform sm:p-5"
        >
          <div
            data-catalog-parallax
            className="relative flex h-full w-full items-center justify-center will-change-transform"
          >
            <div
              data-catalog-photo
              className="relative flex h-full w-full items-center justify-center will-change-transform"
            >
          <img
            ref={modelImgRef}
            src={modelSrc}
            alt={`${product.name} ${product.colorName} — Modelo`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => {
              if (modelSrc !== product.modelFallback) {
                setModelSrc(product.modelFallback);
              }
            }}
            className="h-full w-full object-contain object-bottom will-change-transform"
          />

          <img
            ref={isolatedImgRef}
            src={isolatedSrc}
            alt={`${product.name} ${product.colorName} — Peça isolada`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => {
              if (isolatedSrc !== product.isolatedFallback) {
                setIsolatedSrc(product.isolatedFallback);
              }
            }}
            style={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 m-auto h-[82%] w-[82%] object-contain object-center drop-shadow-[0_24px_30px_rgba(0,0,0,0.72)] will-change-transform"
          />
            </div>
          </div>
        </div>

        <div
          ref={frontSheenRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute inset-0 z-10 mix-blend-soft-light"
        />

        <button
          type="button"
          onClick={handleSelectGarment}
          onFocus={() => animateToIsolated(true)}
          onBlur={() => {
            animateToIsolated(false);
            resetCursorInteraction();
          }}
          aria-label={`Selecionar ${product.name} ${product.colorName} para personalizar`}
          className="absolute inset-0 z-10 cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F5F5]"
        />

        <div
          data-catalog-copy
          className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-20 flex items-center justify-between gap-2"
        >
          <span className="font-mono-tabular text-xs text-[#858585]">
            {product.indexLabel}
          </span>
          {!hasAnyAvailableSize && (
            <span className="inline-flex items-center border border-[#202020] bg-[#080808]/90 px-2 py-0.5 text-[10px] font-medium tracking-wider text-[#858585] uppercase">
              Indisponível
            </span>
          )}
        </div>

        <button
          type="button"
          data-catalog-copy
          onClick={handleToggleMobileView}
          aria-label={`Alternar vista da ${product.name} ${product.colorName}`}
          className="absolute right-3 bottom-3 z-20 inline-flex min-h-[34px] items-center gap-1.5 border border-[#202020] bg-[#080808]/90 px-2.5 py-1 text-[11px] font-medium text-[#F5F5F5] transition-colors hover:border-[#858585] lg:hidden"
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showingIsolated ? 'Ver modelo' : 'Ver peça'}</span>
        </button>
      </div>

      {/* Uniformly Aligned Editorial Product Meta */}
      <div className="mt-4 border-t border-[#202020] pt-3.5">
        <div
          data-catalog-copy
          className="flex items-center justify-between gap-3"
        >
          <div className="flex min-w-0 items-center gap-2 text-xs leading-4 text-[#858585]">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
              style={{ backgroundColor: product.colorSwatch }}
              aria-hidden="true"
            />
            <span className="truncate whitespace-nowrap">
              {product.colorName} · Malha PV Premium
            </span>
          </div>

          <span className="font-mono-tabular shrink-0 text-xs font-medium leading-4 text-[#F5F5F5]">
            {formatCurrencyBRL(product.price)}
          </span>
        </div>

        <div
          data-catalog-copy
          className="mt-2 flex items-baseline justify-between gap-3"
        >
          <h3 className="font-display min-w-0 truncate text-xl font-bold leading-none tracking-tight text-[#F5F5F5]">
            <button
              type="button"
              onClick={handleSelectGarment}
              className="whitespace-nowrap text-left transition-colors hover:text-[#858585]"
            >
              {product.name}
            </button>
          </h3>

          <button
            type="button"
            onClick={handleSelectGarment}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-[#858585] transition-colors hover:text-[#F5F5F5]"
          >
            <span>Configurar</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
};
