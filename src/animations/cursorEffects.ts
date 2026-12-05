import gsap from 'gsap';

export interface PointerTiltValues {
  normX: number;
  normY: number;
  uvX: number;
  uvY: number;
  activeAlpha: number;
  rotX: number;
  rotY: number;
  shiftX: number;
  shiftY: number;
}

/**
 * Coordinates agile, GSAP-smoothed pointer tracking and controlled 3D perspective
 * tilt for the integrated background + foreground logo composition.
 */
export class LogoCompositionController {
  public values: PointerTiltValues = {
    normX: 0,
    normY: 0,
    uvX: 0.5,
    uvY: 0.5,
    activeAlpha: 0,
    rotX: 0,
    rotY: 0,
    shiftX: 0,
    shiftY: 0,
  };

  public isInside = false;

  private element: HTMLElement;
  private reducedMotion: boolean;
  private onActiveChange?: (active: boolean) => void;

  private qUvX!: gsap.QuickToFunc;
  private qUvY!: gsap.QuickToFunc;
  private qAlpha!: gsap.QuickToFunc;
  private qRotX!: gsap.QuickToFunc;
  private qRotY!: gsap.QuickToFunc;
  private qShiftX!: gsap.QuickToFunc;
  private qShiftY!: gsap.QuickToFunc;

  constructor(
    element: HTMLElement,
    reducedMotion: boolean,
    onActiveChange?: (active: boolean) => void
  ) {
    this.element = element;
    this.reducedMotion = reducedMotion;
    this.onActiveChange = onActiveChange;

    this.buildQuickTweens();
    this.bindEvents();
  }

  private buildQuickTweens(): void {
    const cursorDur = this.reducedMotion ? 0.04 : 0.11;
    const tiltDur = this.reducedMotion ? 0.04 : 0.24;

    this.qUvX = gsap.quickTo(this.values, 'uvX', {
      duration: cursorDur,
      ease: 'power3.out',
    });
    this.qUvY = gsap.quickTo(this.values, 'uvY', {
      duration: cursorDur,
      ease: 'power3.out',
    });
    this.qAlpha = gsap.quickTo(this.values, 'activeAlpha', {
      duration: 0.22,
      ease: 'power2.out',
    });

    this.qRotX = gsap.quickTo(this.values, 'rotX', {
      duration: tiltDur,
      ease: 'power3.out',
    });
    this.qRotY = gsap.quickTo(this.values, 'rotY', {
      duration: tiltDur,
      ease: 'power3.out',
    });
    this.qShiftX = gsap.quickTo(this.values, 'shiftX', {
      duration: tiltDur,
      ease: 'power3.out',
    });
    this.qShiftY = gsap.quickTo(this.values, 'shiftY', {
      duration: tiltDur,
      ease: 'power3.out',
    });
  }

  private setInside(inside: boolean): void {
    if (this.isInside !== inside) {
      this.isInside = inside;
      this.onActiveChange?.(inside);
    }
  }

  private updateFromClientXY(clientX: number, clientY: number, snapUv = false): void {
    const rect = this.element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const u = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const vTopDown = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const vWebGL = 1 - vTopDown;

    const nx = u * 2 - 1;
    const ny = -(vTopDown * 2 - 1);

    this.values.normX = nx;
    this.values.normY = ny;

    if (snapUv) {
      this.values.uvX = u;
      this.values.uvY = vWebGL;
    } else {
      this.qUvX(u);
      this.qUvY(vWebGL);
    }
    this.qAlpha(1);

    const tiltMult = this.reducedMotion ? 0 : 1;
    // Controlled precision 3D perspective tilt (subtle & agile)
    this.qRotY(nx * 5.5 * tiltMult);
    this.qRotX(-ny * 4.2 * tiltMult);
    this.qShiftX(nx * 8 * tiltMult);
    this.qShiftY(-ny * 6 * tiltMult);

    this.setInside(true);
  }

  private handlePointerEnter = (e: PointerEvent): void => {
    this.updateFromClientXY(e.clientX, e.clientY, true);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    this.updateFromClientXY(e.clientX, e.clientY, !this.isInside);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.updateFromClientXY(e.clientX, e.clientY, true);
  };

  private handlePointerLeave = (): void => {
    this.qAlpha(0);
    this.qRotX(0);
    this.qRotY(0);
    this.qShiftX(0);
    this.qShiftY(0);
    this.setInside(false);
  };

  private handlePointerUpOrCancel = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.handlePointerLeave();
    }
  };

  private bindEvents(): void {
    this.element.addEventListener('pointerenter', this.handlePointerEnter, {
      passive: true,
    });
    this.element.addEventListener('pointermove', this.handlePointerMove, {
      passive: true,
    });
    this.element.addEventListener('pointerdown', this.handlePointerDown, {
      passive: true,
    });
    this.element.addEventListener('pointerleave', this.handlePointerLeave, {
      passive: true,
    });
    window.addEventListener('pointerup', this.handlePointerUpOrCancel, {
      passive: true,
    });
    window.addEventListener('pointercancel', this.handlePointerUpOrCancel, {
      passive: true,
    });
  }

  public dispose(): void {
    this.element.removeEventListener('pointerenter', this.handlePointerEnter);
    this.element.removeEventListener('pointermove', this.handlePointerMove);
    this.element.removeEventListener('pointerdown', this.handlePointerDown);
    this.element.removeEventListener('pointerleave', this.handlePointerLeave);
    window.removeEventListener('pointerup', this.handlePointerUpOrCancel);
    window.removeEventListener('pointercancel', this.handlePointerUpOrCancel);
    gsap.killTweensOf(this.values);
  }
}
