import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { BRAND_ASSETS } from '../data/products';
import { LogoCompositionController } from '../animations/cursorEffects';
import { prefersReducedMotion } from '../animations/gsapAnimations';

const TRAIL_COLS = 96;
const TRAIL_ROWS = 100;

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform sampler2D uRevealMask;
  uniform vec2 uSizeA;
  uniform vec2 uSizeB;
  uniform vec2 uResolution;
  uniform vec2 uCursorUv;
  uniform vec2 uParallax;
  uniform float uActiveAlpha;

  varying vec2 vUv;

  vec2 containUv(vec2 uv, vec2 imgSize, vec2 viewSize, float scaleFactor) {
    float viewAspect = viewSize.x / max(viewSize.y, 1.0);
    float imgAspect = imgSize.x / max(imgSize.y, 1.0);
    vec2 centered = (uv - 0.5) / scaleFactor;

    if (viewAspect > imgAspect) {
      centered.x *= viewAspect / imgAspect;
    } else {
      centered.y *= imgAspect / viewAspect;
    }
    return centered + 0.5;
  }

  vec4 sampleSafe(sampler2D tex, vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      return vec4(0.0);
    }
    return texture2D(tex, uv);
  }

  void main() {
    // Background Layer A (Image A) + Foreground Layer B (Image B)
    // Both preserve exact proportions and alignment with subtle depth parallax
    vec2 uvA = containUv(vUv - uParallax * 0.004, uSizeA, uResolution, 0.94);
    vec2 uvB = containUv(vUv - uParallax * 0.011, uSizeB, uResolution, 0.96);

    vec4 sampleA = sampleSafe(uTexA, uvA);
    vec4 sampleB = sampleSafe(uTexB, uvB);

    // Smooth organic cursor trail illumination without square cells
    float smoothEnergy = texture2D(uRevealMask, vUv).r;

    // Subtle localized micro-complement right at cursor center
    float minDim = min(uResolution.x, uResolution.y);
    vec2 aspectScale = vec2(uResolution.x / minDim, uResolution.y / minDim);
    float dist = length((vUv - uCursorUv) * aspectScale);
    float microHalo = (1.0 - smoothstep(0.03, 0.25, dist)) * 0.28 * uActiveAlpha;

    float revealAmount = clamp(
      smoothEnergy * 1.22 + microHalo * step(0.01, smoothEnergy + uActiveAlpha),
      0.0,
      1.0
    );

    // Layer A: 5% opacity in resting state, recovering full opacity and bright
    // illumination on active regions
    vec3 bgDeep = vec3(0.031, 0.031, 0.031); // #080808
    vec3 dimA = sampleA.rgb;
    vec3 litA = min(sampleA.rgb * 1.48 + (1.0 - sampleA.rgb) * 0.28, vec3(1.0));
    vec3 layerARgb = mix(dimA, litA, revealAmount);
    float alphaA = sampleA.a * mix(0.05, 1.0, revealAmount);

    // Layer B (Foreground models): exact original appearance as provided
    vec3 composed = mix(bgDeep, layerARgb, alphaA);
    composed = mix(composed, sampleB.rgb, sampleB.a);

    gl_FragColor = vec4(composed, 1.0);
  }
`;

function loadImg(primary: string, fallback: string): Promise<HTMLImageElement> {
  const attempt = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(src));
      img.src = src;
    });
  return attempt(primary).catch(() => attempt(fallback));
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-8) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

export const CursorReveal: React.FC = () => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tiltFrameRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const [fallbackCursor, setFallbackCursor] = useState({ x: 50, y: 50, active: false });

  useEffect(() => {
    const stage = stageRef.current;
    const tiltFrame = tiltFrameRef.current;
    const canvasMount = canvasMountRef.current;
    if (!stage || !tiltFrame || !canvasMount) return;

    const reduced = prefersReducedMotion();
    const controller = new LogoCompositionController(stage, reduced);

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.OrthographicCamera | null = null;
    let material: THREE.ShaderMaterial | null = null;
    let geometry: THREE.PlaneGeometry | null = null;
    let texA: THREE.Texture | null = null;
    let texB: THREE.Texture | null = null;
    let revealTex: THREE.DataTexture | null = null;
    let frameId = 0;
    let disposed = false;

    const texelCount = TRAIL_COLS * TRAIL_ROWS;
    const trailEnergy = new Float32Array(texelCount);
    const trailData = new Uint8Array(texelCount * 4);

    const initWebGL = async () => {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        });
      } catch {
        setUseFallback(true);
        setIsReady(true);
        return;
      }

      if (!renderer.getContext()) {
        renderer.dispose();
        setUseFallback(true);
        setIsReady(true);
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x080808, 1);

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvasMount.appendChild(canvas);

      try {
        const [imgA, imgB] = await Promise.all([
          loadImg(BRAND_ASSETS.logoA.primarySrc, BRAND_ASSETS.logoA.fallbackSrc),
          loadImg(BRAND_ASSETS.logoB.primarySrc, BRAND_ASSETS.logoB.fallbackSrc),
        ]);
        if (disposed) return;

        // Keep raw sRGB values so ShaderMaterial outputs exact 1:1 original luminosity
        // of Image B without sRGB-to-Linear darkening
        texA = new THREE.Texture(imgA);
        texA.colorSpace = THREE.NoColorSpace;
        texA.minFilter = THREE.LinearFilter;
        texA.magFilter = THREE.LinearFilter;
        texA.needsUpdate = true;

        texB = new THREE.Texture(imgB);
        texB.colorSpace = THREE.NoColorSpace;
        texB.minFilter = THREE.LinearFilter;
        texB.magFilter = THREE.LinearFilter;
        texB.needsUpdate = true;

        revealTex = new THREE.DataTexture(
          trailData,
          TRAIL_COLS,
          TRAIL_ROWS,
          THREE.RGBAFormat
        );
        revealTex.minFilter = THREE.LinearFilter;
        revealTex.magFilter = THREE.LinearFilter;
        revealTex.wrapS = THREE.ClampToEdgeWrapping;
        revealTex.wrapT = THREE.ClampToEdgeWrapping;
        revealTex.needsUpdate = true;

        scene = new THREE.Scene();
        camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        geometry = new THREE.PlaneGeometry(2, 2);

        const width = Math.max(stage.clientWidth, 1);
        const height = Math.max(stage.clientHeight, 1);
        renderer.setSize(width, height, false);

        material = new THREE.ShaderMaterial({
          uniforms: {
            uTexA: { value: texA },
            uTexB: { value: texB },
            uRevealMask: { value: revealTex },
            uSizeA: { value: new THREE.Vector2(imgA.naturalWidth, imgA.naturalHeight) },
            uSizeB: { value: new THREE.Vector2(imgB.naturalWidth, imgB.naturalHeight) },
            uResolution: { value: new THREE.Vector2(width, height) },
            uCursorUv: { value: new THREE.Vector2(0.5, 0.5) },
            uParallax: { value: new THREE.Vector2(0, 0) },
            uActiveAlpha: { value: 0 },
          },
          vertexShader: VERTEX_SHADER,
          fragmentShader: FRAGMENT_SHADER,
          depthWrite: false,
          depthTest: false,
        });

        const mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);
        setIsReady(true);

        const resizeObserver = new ResizeObserver((entries) => {
          for (const entry of entries) {
            const w = Math.max(entry.contentRect.width, 1);
            const h = Math.max(entry.contentRect.height, 1);
            renderer?.setSize(w, h, false);
            material?.uniforms.uResolution.value.set(w, h);
          }
        });
        resizeObserver.observe(stage);

        let lastTime = performance.now();
        let prevU = controller.values.uvX;
        let prevV = controller.values.uvY;
        let wasInside = false;

        // Broad organic radius for wider cursor illumination
        const activationRadius = 0.185;

        const renderTick = (now: number) => {
          if (disposed) return;

          const dt = Math.min((now - lastTime) / 1000, 0.05);
          lastTime = now;

          const v = controller.values;
          const inside = controller.isInside;

          if (!wasInside && inside) {
            prevU = v.uvX;
            prevV = v.uvY;
          }

          const riseLerp = Math.min(1, dt * (reduced ? 30 : 15.0));
          const decayLerp = Math.min(1, dt * (reduced ? 12 : 2.75));

          // Update smooth continuous trail field with soft falloff & fade-out
          for (let r = 0; r < TRAIL_ROWS; r++) {
            const cy = (r + 0.5) / TRAIL_ROWS;
            for (let c = 0; c < TRAIL_COLS; c++) {
              const idx = r * TRAIL_COLS + c;
              const cx = (c + 0.5) / TRAIL_COLS;

              let target = 0;
              if (inside) {
                const dist = pointToSegmentDist(cx, cy, prevU, prevV, v.uvX, v.uvY);
                if (dist < activationRadius) {
                  const t = 1 - dist / activationRadius;
                  target = t * t * (3 - 2 * t);
                }
              }

              const current = trailEnergy[idx];
              if (target > current) {
                trailEnergy[idx] = current + (target - current) * riseLerp;
              } else {
                trailEnergy[idx] = current + (target - current) * decayLerp;
              }

              const byteVal = Math.round(Math.max(0, Math.min(1, trailEnergy[idx])) * 255);
              const gIdx = idx * 4;
              trailData[gIdx] = byteVal;
              trailData[gIdx + 1] = byteVal;
              trailData[gIdx + 2] = byteVal;
              trailData[gIdx + 3] = 255;
            }
          }

          prevU = v.uvX;
          prevV = v.uvY;
          wasInside = inside;

          if (revealTex && material && renderer && scene && camera) {
            revealTex.needsUpdate = true;
            material.uniforms.uCursorUv.value.set(v.uvX, v.uvY);
            material.uniforms.uActiveAlpha.value = v.activeAlpha;
            material.uniforms.uParallax.value.set(v.normX, v.normY);

            // Integrated 3D perspective tilt on both layers together
            gsap.set(tiltFrame, {
              transformPerspective: 1150,
              rotateX: v.rotX,
              rotateY: v.rotY,
              x: v.shiftX * 0.35,
              y: v.shiftY * 0.35,
            });

            renderer.render(scene, camera);
          }

          frameId = requestAnimationFrame(renderTick);
        };

        frameId = requestAnimationFrame(renderTick);

        return () => {
          resizeObserver.disconnect();
        };
      } catch {
        setUseFallback(true);
        setIsReady(true);
      }
    };

    const cleanupPromise = initWebGL();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      cleanupPromise.then((fn) => fn?.());
      controller.dispose();
      geometry?.dispose();
      material?.dispose();
      texA?.dispose();
      texB?.dispose();
      revealTex?.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === canvasMount) {
          canvasMount.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  const handleFallbackMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!useFallback || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    setFallbackCursor({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  return (
    <div className="flex w-full items-center justify-center">
      <div
        ref={stageRef}
        onPointerMove={handleFallbackMove}
        onPointerLeave={() =>
          useFallback && setFallbackCursor((p) => ({ ...p, active: false }))
        }
        className="relative aspect-[770/800] w-full max-w-[590px] select-none touch-none"
      >
        <div
          ref={tiltFrameRef}
          className="cursor-reveal-frame relative h-full w-full overflow-hidden"
        >
          {/* WebGL Artefakt-inspired Grid Cursor Reveal */}
          {!useFallback && <div ref={canvasMountRef} className="h-full w-full" />}

          {/* Graceful CSS Fallback preserving Background A (5%) + original Foreground B */}
          {useFallback && (
            <div className="relative h-full w-full bg-[#080808]">
              <img
                src={BRAND_ASSETS.logoA.primarySrc}
                alt={BRAND_ASSETS.logoA.alt}
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 m-auto h-[94%] w-[94%] object-contain opacity-[0.05]"
              />
              <img
                src={BRAND_ASSETS.logoA.primarySrc}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                style={{
                  opacity: fallbackCursor.active ? 1 : 0,
                  WebkitMaskImage: `radial-gradient(circle 26% at ${fallbackCursor.x}% ${fallbackCursor.y}%, #000 22%, transparent 100%)`,
                  maskImage: `radial-gradient(circle 26% at ${fallbackCursor.x}% ${fallbackCursor.y}%, #000 22%, transparent 100%)`,
                  transition: 'opacity 220ms ease-out',
                }}
                className="pointer-events-none absolute inset-0 m-auto h-[94%] w-[94%] object-contain brightness-150"
              />
              <img
                src={BRAND_ASSETS.logoB.primarySrc}
                alt={BRAND_ASSETS.logoB.alt}
                referrerPolicy="no-referrer"
                className="relative z-10 m-auto h-[96%] w-[96%] object-contain"
              />
            </div>
          )}

          {!isReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#080808]">
              <div className="h-6 w-6 animate-spin rounded-full border border-[#202020] border-t-[#F5F5F5]" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
