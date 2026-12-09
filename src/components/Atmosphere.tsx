import { useEffect, useRef } from 'react';
import type { VisualSettings } from '../shared/schema';
import type { Theme } from '../themes/themes';
import { AtmosphereRenderer } from '../engine/atmosphere/AtmosphereRenderer';
import { useReducedMotionPreference } from '../hooks/useReducedMotionPreference';

type Props = {
  theme: Theme;
  settings: VisualSettings;
  className?: string;
};

export function Atmosphere({ theme, settings, className }: Props) {
  const blobRef = useRef<HTMLCanvasElement>(null);
  const particleRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<AtmosphereRenderer | null>(null);
  const reducedPreference = useReducedMotionPreference();
  const reduced = reducedPreference || settings.reducedMotion === 'on';

  useEffect(() => {
    if (!blobRef.current || !particleRef.current) return;
    const renderer = new AtmosphereRenderer(blobRef.current, particleRef.current, theme, {
      intensity: settings.backgroundIntensity,
      glow: settings.glowIntensity,
      blur: settings.blur,
      darkness: settings.backgroundDarkness,
      motion: settings.motion,
      speed: settings.animationSpeed,
      reduced,
      lowPower: settings.lowPower
    });
    rendererRef.current = renderer;
    renderer.start();

    const observer = new ResizeObserver(() => renderer.resize());
    observer.observe(blobRef.current);

    const onVisibility = () => {
      if (document.hidden) renderer.stop();
      else renderer.start();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.stop();
      rendererRef.current = null;
    };
    // The renderer is rebuilt only when the theme changes; live settings are
    // pushed through setSettings to avoid restarting the animation loop.
  }, [theme.id]);

  useEffect(() => {
    rendererRef.current?.setSettings({
      intensity: settings.backgroundIntensity,
      glow: settings.glowIntensity,
      blur: settings.blur,
      darkness: settings.backgroundDarkness,
      motion: settings.motion,
      speed: settings.animationSpeed,
      reduced,
      lowPower: settings.lowPower
    });
  }, [
    settings.backgroundIntensity,
    settings.glowIntensity,
    settings.blur,
    settings.backgroundDarkness,
    settings.motion,
    settings.animationSpeed,
    reduced,
    settings.lowPower
  ]);

  const blur = 10 + settings.blur * 46;
  const grainOpacity = 0.025 + settings.grain * 0.11;

  return (
    <div className={`atmosphere ${className ?? ''}`} aria-hidden="true">
      <div className="atmosphere__base" />
      <canvas
        ref={blobRef}
        className="atmosphere__blobs"
        style={{ filter: `blur(${blur}px) saturate(1.06) brightness(${0.92 + settings.backgroundIntensity * 0.2})` }}
      />
      <canvas ref={particleRef} className="atmosphere__particles" />
      <div className="atmosphere__horizon" />
      <div
        className="atmosphere__grain"
        style={{ opacity: grainOpacity }}
        data-static={reduced || settings.lowPower ? 'true' : 'false'}
      />
      <div className="atmosphere__scan" />
      <div className="atmosphere__vignette" />
    </div>
  );
}
