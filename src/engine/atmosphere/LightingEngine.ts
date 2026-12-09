import type { Theme } from '../../themes/themes';

export type LightingConfig = {
  glowIntensity: number;
  backgroundIntensity: number;
  blur: number;
  speed: number;
  reducedMotion: boolean;
  lowPower: boolean;
};

export type LightOrb = {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
};

/**
 * Computes deterministic, slow-moving warm light sources for the cinematic background.
 */
export function computeLightOrbs(theme: Theme, timeSec: number, config: LightingConfig): LightOrb[] {
  const t = config.reducedMotion ? 0 : timeSec * 0.18 * config.speed;
  const glow = Math.max(0.1, config.glowIntensity);
  const bg = Math.max(0.1, config.backgroundIntensity);

  return [
    {
      x: 0.5 + Math.sin(t * 0.7) * 0.12,
      y: 0.34 + Math.cos(t * 0.5) * 0.08,
      radius: 0.56,
      color: theme.atmosphere?.[0] || theme.accent || '#ff8a3d',
      alpha: 0.52 * glow * bg
    },
    {
      x: 0.42 + Math.cos(t * 0.45) * 0.14,
      y: 0.48 + Math.sin(t * 0.6) * 0.1,
      radius: 0.48,
      color: theme.atmosphere?.[1] || theme.accent2 || '#d92b04',
      alpha: 0.38 * glow * bg
    },
    {
      x: 0.62 + Math.sin(t * 0.35 + 1.4) * 0.1,
      y: 0.28 + Math.cos(t * 0.4 + 0.8) * 0.07,
      radius: 0.36,
      color: theme.atmosphere?.[3] || theme.highlight || '#ff8c2a',
      alpha: 0.24 * glow * bg
    }
  ];
}
