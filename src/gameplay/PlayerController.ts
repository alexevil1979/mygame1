import { clamp } from './Physics';
import { saveSystem } from '../systems/SaveSystem';

export class PlayerController {
  targetX = 0;
  currentX = 0;
  velocityX = 0;
  splitActive = false;

  // Environmental forces reset every frame
  onIce = false;
  externalPushX = 0;
  minBound = -4.5;
  maxBound = 4.5;

  private keys = new Set<string>();
  private pointerDown = false;
  private lastPointerX = 0;
  private element: HTMLElement;
  private onSpecialCallback?: () => void;
  private onPauseCallback?: () => void;
  private onSplitToggleCallback?: () => void;
  private onFirstSteerCallback?: () => void;
  private hasSteered = false;
  private boundHandlers: Array<[string, EventListener, EventTarget]> = [];
  enabled = false;

  constructor(
    element: HTMLElement,
    callbacks: {
      onSpecial?: () => void;
      onPause?: () => void;
      onSplitToggle?: () => void;
      onFirstSteer?: () => void;
    } = {}
  ) {
    this.element = element;
    this.onSpecialCallback = callbacks.onSpecial;
    this.onPauseCallback = callbacks.onPause;
    this.onSplitToggleCallback = callbacks.onSplitToggle;
    this.onFirstSteerCallback = callbacks.onFirstSteer;
    this.bindEvents();
  }

  private addListener(target: EventTarget, event: string, fn: EventListener, options?: AddEventListenerOptions): void {
    target.addEventListener(event, fn, options);
    this.boundHandlers.push([event, fn, target]);
  }

  private bindEvents(): void {
    this.addListener(window, 'keydown', (e) => {
      const ke = e as KeyboardEvent;
      this.keys.add(ke.code);
      if (!this.enabled) return;
      if (ke.code === 'Space') {
        ke.preventDefault();
        this.onSpecialCallback?.();
      } else if (ke.code === 'KeyP' || ke.code === 'Escape') {
        this.onPauseCallback?.();
      } else if (ke.code === 'KeyQ' || ke.code === 'KeyE') {
        this.toggleSplit();
      }
    });

    this.addListener(window, 'keyup', (e) => {
      this.keys.delete((e as KeyboardEvent).code);
    });

    this.addListener(this.element, 'pointerdown', (e) => {
      if (!this.enabled) return;
      const pe = e as PointerEvent;
      this.pointerDown = true;
      this.lastPointerX = pe.clientX;
      try {
        this.element.setPointerCapture(pe.pointerId);
      } catch {
        // Ignore if unsupported
      }
    });

    this.addListener(window, 'pointermove', (e) => {
      if (!this.enabled || !this.pointerDown) return;
      const pe = e as PointerEvent;
      const dx = pe.clientX - this.lastPointerX;
      this.lastPointerX = pe.clientX;
      if (Math.abs(dx) > 1 && !this.hasSteered) {
        this.hasSteered = true;
        this.onFirstSteerCallback?.();
      }
      const width = Math.max(320, window.innerWidth);
      const sens = saveSystem.data.settings.sensitivity ?? 1.0;
      const worldSpan = this.maxBound - this.minBound;
      this.targetX = clamp(this.targetX + (dx / width) * worldSpan * 1.45 * sens, this.minBound, this.maxBound);
    });

    const releasePointer = () => {
      this.pointerDown = false;
    };
    this.addListener(window, 'pointerup', releasePointer);
    this.addListener(window, 'pointercancel', releasePointer);
  }

  toggleSplit(): void {
    this.splitActive = !this.splitActive;
    this.onSplitToggleCallback?.();
  }

  reset(halfTrackWidth: number): void {
    this.currentX = 0;
    this.targetX = 0;
    this.velocityX = 0;
    this.splitActive = false;
    this.onIce = false;
    this.externalPushX = 0;
    this.hasSteered = false;
    this.minBound = -halfTrackWidth;
    this.maxBound = halfTrackWidth;
  }

  setBounds(minX: number, maxX: number): void {
    this.minBound = minX;
    this.maxBound = maxX;
    this.targetX = clamp(this.targetX, minX, maxX);
  }

  update(dt: number, speedMult = 1): void {
    if (!this.enabled) return;
    const sens = saveSystem.data.settings.sensitivity ?? 1.0;
    const keyMoveSpeed = 13.5 * speedMult * sens;

    let dir = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) dir -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) dir += 1;

    if (dir !== 0) {
      if (!this.hasSteered) {
        this.hasSteered = true;
        this.onFirstSteerCallback?.();
      }
      this.targetX = clamp(this.targetX + dir * keyMoveSpeed * dt, this.minBound, this.maxBound);
    }

    if (Math.abs(this.externalPushX) > 0.001) {
      this.targetX = clamp(this.targetX + this.externalPushX * dt, this.minBound, this.maxBound);
    }

    // Smooth response; lower friction on ice patches
    const responsiveness = this.onIce ? 4.2 : 16.5;
    const desiredVel = (this.targetX - this.currentX) * responsiveness;
    const blend = 1 - Math.exp(-(this.onIce ? 4.8 : 22) * dt);
    this.velocityX += (desiredVel - this.velocityX) * blend;
    this.currentX = clamp(this.currentX + this.velocityX * dt, this.minBound, this.maxBound);

    this.externalPushX = 0;
    this.onIce = false;
  }

  dispose(): void {
    for (const [ev, fn, target] of this.boundHandlers) {
      target.removeEventListener(ev, fn);
    }
    this.boundHandlers = [];
  }
}
