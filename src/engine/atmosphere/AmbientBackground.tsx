import { useEffect, useRef } from 'react';
import type { VisualSettings } from '../../shared/schema';
import type { Theme } from '../../themes/themes';
import { computeLightOrbs } from './LightingEngine';

type Props = {
  theme: Theme;
  settings: VisualSettings;
  reducedMotion: boolean;
};

/**
 * 5-layer cinematic background engine:
 * 1. Deep black base
 * 2. Ambient fiery orange/red radial glow
 * 3. Slowly moving warm light sources
 * 4. Subtle film grain & soft particles
 * 5. Dark vignette for high-contrast typography
 */
export function AmbientBackground({ theme, settings, reducedMotion }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startMs = performance.now();

    const resize = () => {
      const dpr = settings.lowPower ? 0.5 : Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const timeSec = (now - startMs) / 1000;

      // Layer 1 — Deep theme base
      ctx.fillStyle = theme.background || '#030202';
      ctx.fillRect(0, 0, w, h);

      // Layer 2 & 3 — Ambient glow & slowly moving warm light sources
      const orbs = computeLightOrbs(theme, timeSec, {
        glowIntensity: settings.glowIntensity,
        backgroundIntensity: settings.backgroundIntensity,
        blur: settings.blur,
        speed: settings.animationSpeed,
        reducedMotion,
        lowPower: settings.lowPower
      });

      const dim = Math.max(w, h);
      for (const orb of orbs) {
        const cx = orb.x * w;
        const cy = orb.y * h;
        const r = orb.radius * dim;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, orb.color);
        grad.addColorStop(0.45, `${orb.color}66`);
        grad.addColorStop(1, 'rgba(3, 2, 2, 0)');

        ctx.save();
        ctx.globalAlpha = Math.min(1, orb.alpha);
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      if (!reducedMotion && !settings.lowPower) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [theme, settings.glowIntensity, settings.backgroundIntensity, settings.blur, settings.animationSpeed, settings.lowPower, reducedMotion]);

  const blurPx = 28 + settings.blur * 52;
  const grainOpacity = 0.03 + settings.grain * 0.09;

  return (
    <div className="ambient-bg" style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: theme.background || '#030202' }} aria-hidden="true">
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          inset: '-8%',
          width: '116%',
          height: '116%',
          filter: `blur(${blurPx}px) saturate(1.15)`
        }}
      />
      {/* Layer 4 — Atmospheric texture (subtle film grain) */}
      <div
        className="atmosphere__grain"
        style={{
          position: 'absolute',
          inset: 0,
          opacity: grainOpacity,
          pointerEvents: 'none'
        }}
      />
      {/* Layer 5 — Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at 50% 45%, transparent 30%, rgba(2, 1, 1, 0.72) 78%, rgba(0, 0, 0, 0.94) 100%)',
          pointerEvents: 'none'
        }}
      />
    </div>
  );
}
