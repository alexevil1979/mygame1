export type UpdateFn = (dt: number, realDt: number) => void;
export type RenderFn = (alpha: number) => void;

export class GameLoop {
  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private readonly fixedStep = 1 / 60;
  private running = false;
  private paused = false;
  timeScale = 1.0;
  fps = 60;
  private fpsFrames = 0;
  private fpsTimer = 0;

  private updateFn: UpdateFn;
  private renderFn: RenderFn;

  constructor(updateFn: UpdateFn, renderFn: RenderFn) {
    this.updateFn = updateFn;
    this.renderFn = renderFn;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.tick(this.lastTime);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.lastTime = performance.now();
    }
  }

  isPaused(): boolean {
    return this.paused;
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.tick);

    const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.fpsFrames++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    if (!this.paused) {
      const scaledDt = rawDt * this.timeScale;
      this.accumulator += scaledDt;
      let steps = 0;
      while (this.accumulator >= this.fixedStep && steps < 4) {
        this.updateFn(this.fixedStep, rawDt);
        this.accumulator -= this.fixedStep;
        steps++;
      }
      if (steps >= 4) this.accumulator = 0;
    }

    this.renderFn(this.accumulator / this.fixedStep);
  };
}
