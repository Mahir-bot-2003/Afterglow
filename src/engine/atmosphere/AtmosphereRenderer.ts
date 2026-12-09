import type { MotionLevel } from '../../shared/schema';
import type { Theme } from '../../themes/themes';

type AtmosphereSettings = {
  intensity: number;
  glow: number;
  blur: number;
  darkness: number;
  motion: MotionLevel;
  speed: number;
  reduced: boolean;
  lowPower: boolean;
};

type Particle = {
  x: number;
  y: number;
  size: number;
  speed: number;
  phase: number;
  alpha: number;
};

const TAU = Math.PI * 2;

function rgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const value = clean.length === 3
    ? clean.split('').map((part) => part + part).join('')
    : clean;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Low-resolution procedural light field, upscaled with a CSS blur. This keeps
 * the cinematic atmosphere cheap enough for two synchronized display windows.
 */
export class AtmosphereRenderer {
  private blobContext: CanvasRenderingContext2D | null;
  private particleContext: CanvasRenderingContext2D | null;
  private frameHandle = 0;
  private lastFrame = 0;
  private particles: Particle[] = [];
  private width = 640;
  private height = 360;
  private particleWidth = 1280;
  private particleHeight = 720;
  private running = false;

  constructor(
    private readonly blobCanvas: HTMLCanvasElement,
    private readonly particleCanvas: HTMLCanvasElement,
    private readonly theme: Theme,
    private settings: AtmosphereSettings
  ) {
    this.blobContext = blobCanvas.getContext('2d');
    this.particleContext = particleCanvas.getContext('2d');
    this.seedParticles();
    this.resize();
  }

  setSettings(settings: AtmosphereSettings): void {
    this.settings = settings;
    if (this.particles.length === 0) this.seedParticles();
  }

  private seedParticles(): void {
    const random = mulberry32(1807);
    const count = this.settings.lowPower ? 18 : 46;
    this.particles = Array.from({ length: count }, () => ({
      x: random(),
      y: random(),
      size: 0.6 + random() * 1.8,
      speed: 0.004 + random() * 0.012,
      phase: random() * TAU,
      alpha: 0.05 + random() * 0.2
    }));
  }

  resize(): void {
    const rect = this.blobCanvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);

    const blobWidth = Math.round(Math.min(760, Math.max(360, width * 0.38)));
    const blobHeight = Math.round(Math.min(460, Math.max(220, height * 0.38)));
    this.width = blobWidth;
    this.height = blobHeight;
    this.blobCanvas.width = blobWidth;
    this.blobCanvas.height = blobHeight;

    const particleWidth = Math.round(Math.min(1600, Math.max(640, width * 0.75)));
    const particleHeight = Math.round(Math.min(1000, Math.max(400, height * 0.75)));
    this.particleWidth = particleWidth;
    this.particleHeight = particleHeight;
    this.particleCanvas.width = particleWidth;
    this.particleCanvas.height = particleHeight;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrame = 0;
    const loop = (timestamp: number) => {
      if (!this.running) return;
      const interval = this.settings.lowPower ? 50 : this.settings.motion === 'low' ? 50 : 33;
      if (timestamp - this.lastFrame >= interval) {
        this.lastFrame = timestamp;
        this.draw(timestamp / 1000);
      }
      this.frameHandle = requestAnimationFrame(loop);
    };
    this.frameHandle = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameHandle);
  }

  private draw(seconds: number): void {
    const context = this.blobContext;
    if (!context) return;
    const { width, height } = this;
    const settings = this.settings;
    const time = settings.reduced ? 18.5 : seconds * (0.06 + settings.speed * 0.055);
    const intensity = settings.intensity;
    const glow = settings.glow;
    const palette = this.theme.atmosphere;

    context.clearRect(0, 0, width, height);
    context.fillStyle = this.theme.background;
    context.fillRect(0, 0, width, height);

    // Deep base wash
    const base = context.createLinearGradient(0, 0, width, height);
    base.addColorStop(0, rgba(palette[2], 0.34 + settings.darkness * 0.16));
    base.addColorStop(0.55, rgba(this.theme.background, 0.4));
    base.addColorStop(1, rgba(palette[1], 0.14));
    context.fillStyle = base;
    context.fillRect(0, 0, width, height);

    context.globalCompositeOperation = 'screen';

    const blobs = [
      {
        x: 0.24 + Math.sin(time * 0.7 + 0.4) * 0.09,
        y: 0.3 + Math.cos(time * 0.52 + 2.1) * 0.08,
        r: 0.62,
        color: palette[0],
        alpha: 0.52
      },
      {
        x: 0.7 + Math.cos(time * 0.56 + 1.2) * 0.11,
        y: 0.62 + Math.sin(time * 0.47 + 0.8) * 0.09,
        r: 0.58,
        color: palette[1],
        alpha: 0.5
      },
      {
        x: 0.47 + Math.sin(time * 0.38 + 3.4) * 0.13,
        y: 0.78 + Math.cos(time * 0.63 + 1.7) * 0.06,
        r: 0.5,
        color: palette[3],
        alpha: 0.34
      },
      {
        x: 0.12 + Math.cos(time * 0.42 + 4.2) * 0.06,
        y: 0.9 + Math.sin(time * 0.35 + 2.2) * 0.04,
        r: 0.45,
        color: palette[4],
        alpha: 0.5
      },
      {
        x: 0.86 + Math.sin(time * 0.33 + 5.1) * 0.08,
        y: 0.18 + Math.cos(time * 0.44 + 0.3) * 0.08,
        r: 0.42,
        color: palette[2],
        alpha: 0.42
      }
    ];

    for (let index = 0; index < blobs.length; index += 1) {
      if (settings.lowPower && index > 2) break;
      const blob = blobs[index];
      const radius = Math.max(width, height) * blob.r;
      const gradient = context.createRadialGradient(
        blob.x * width,
        blob.y * height,
        0,
        blob.x * width,
        blob.y * height,
        radius
      );
      const alpha = blob.alpha * (0.35 + intensity * 0.85);
      gradient.addColorStop(0, rgba(blob.color, Math.min(0.85, alpha)));
      gradient.addColorStop(0.42, rgba(blob.color, alpha * 0.34));
      gradient.addColorStop(1, rgba(blob.color, 0));
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
    }

    // Central afterglow
    const centerX = width * (0.5 + Math.sin(time * 0.4) * 0.03);
    const centerY = height * (0.52 + Math.cos(time * 0.33) * 0.02);
    const core = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(width, height) * 0.5);
    core.addColorStop(0, rgba(this.theme.accent, glow * 0.32));
    core.addColorStop(0.35, rgba(this.theme.accent2, glow * 0.14));
    core.addColorStop(1, rgba(this.theme.accent2, 0));
    context.fillStyle = core;
    context.fillRect(0, 0, width, height);

    // Low horizon light
    const horizon = context.createLinearGradient(0, height * 0.52, 0, height);
    horizon.addColorStop(0, rgba(this.theme.accent2, 0));
    horizon.addColorStop(0.72, rgba(this.theme.accent2, 0.1 + intensity * 0.08));
    horizon.addColorStop(1, rgba(this.theme.accent, 0.2 + intensity * 0.12));
    context.fillStyle = horizon;
    context.fillRect(0, 0, width, height);

    // Moving warm streak
    context.save();
    const streakX = width * (0.5 + Math.sin(time * 0.24) * 0.34);
    const streakY = height * 0.74;
    context.translate(streakX, streakY);
    context.rotate(-0.22 + Math.sin(time * 0.18) * 0.03);
    const streak = context.createRadialGradient(0, 0, 0, 0, 0, width * 0.34);
    streak.addColorStop(0, rgba(this.theme.highlight, 0.08 + glow * 0.1));
    streak.addColorStop(0.4, rgba(this.theme.accent, 0.06));
    streak.addColorStop(1, rgba(this.theme.accent, 0));
    context.fillStyle = streak;
    context.scale(1, 0.18);
    context.beginPath();
    context.arc(0, 0, width * 0.34, 0, TAU);
    context.fill();
    context.restore();

    context.globalCompositeOperation = 'source-over';

    // Darkness floor and edge falloff
    const darkness = context.createRadialGradient(
      width * 0.5,
      height * 0.48,
      Math.min(width, height) * 0.12,
      width * 0.5,
      height * 0.48,
      Math.max(width, height) * 0.82
    );
    const floor = 0.18 + settings.darkness * 0.5;
    darkness.addColorStop(0, 'rgba(0,0,0,0)');
    darkness.addColorStop(0.65, `rgba(0,0,0,${floor * 0.35})`);
    darkness.addColorStop(1, `rgba(0,0,0,${floor})`);
    context.fillStyle = darkness;
    context.fillRect(0, 0, width, height);

    this.drawParticles(settings.reduced ? 0 : seconds, settings);
  }

  private drawParticles(seconds: number, settings: AtmosphereSettings): void {
    const context = this.particleContext;
    if (!context) return;
    context.clearRect(0, 0, this.particleWidth, this.particleHeight);
    if (settings.motion === 'low' || settings.lowPower) return;

    const count = settings.lowPower ? 14 : this.particles.length;
    for (let index = 0; index < count; index += 1) {
      const particle = this.particles[index];
      const drift = seconds * particle.speed;
      const y = ((particle.y - drift) % 1.2 + 1.2) % 1.2;
      const x = particle.x + Math.sin(seconds * 0.22 + particle.phase) * 0.022;
      const px = x * this.particleWidth;
      const py = (1.1 - y) * this.particleHeight;
      const radius = particle.size * (this.particleWidth / 900);
      const alpha = particle.alpha * (settings.motion === 'high' ? 1.2 : 1);
      const gradient = context.createRadialGradient(px, py, 0, px, py, Math.max(1.2, radius * 3));
      gradient.addColorStop(0, rgba(this.theme.highlight, alpha));
      gradient.addColorStop(0.3, rgba(this.theme.accent, alpha * 0.5));
      gradient.addColorStop(1, rgba(this.theme.accent, 0));
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(px, py, Math.max(1.2, radius * 3), 0, TAU);
      context.fill();
    }
  }
}
