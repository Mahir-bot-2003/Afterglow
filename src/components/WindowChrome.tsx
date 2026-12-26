import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { getBridge, isDesktop } from '../services/bridge';
import logo from '../assets/icon.png';

export function WindowChrome() {
  const bridge = getBridge();
  const desktop = isDesktop();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!bridge) return;
    return bridge.window.onFullscreenChanged(() => setMaximized(false));
  }, [bridge]);

  const toggleMaximize = async () => {
    const value = await bridge?.window.toggleMaximize();
    setMaximized(Boolean(value));
  };

  return (
    <header className="window-chrome drag-region">
      <div className="window-chrome__brand">
        <img src={logo} alt="" className="window-chrome__mark" draggable={false} />
        <span className="window-chrome__name">AFTERGLOW</span>
      </div>
      <div className="window-chrome__center">
        <span>FEEL THE MUSIC</span>
        <span className="window-chrome__dot" />
        <span>SEE THE MOMENT</span>
      </div>
      <div className="window-chrome__controls no-drag">
        {desktop ? (
          <>
            <button type="button" className="window-chrome__button" onClick={() => void bridge?.window.minimize()} aria-label="Minimize window">
              <Icon name="minimize" size={14} />
            </button>
            <button type="button" className="window-chrome__button" onClick={() => void toggleMaximize()} aria-label={maximized ? 'Restore window' : 'Maximize window'}>
              <Icon name={maximized ? 'restore' : 'maximize'} size={12} />
            </button>
            <button type="button" className="window-chrome__button window-chrome__button--close" onClick={() => void bridge?.window.close()} aria-label="Close window">
              <Icon name="close" size={14} />
            </button>
          </>
        ) : (
          <button
            type="button"
            className="window-chrome__button"
            onClick={() => void toggleMaximize()}
            aria-label={maximized ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={maximized ? 'Exit fullscreen' : 'Fullscreen'}
          >
            <Icon name={maximized ? 'restore' : 'expand'} size={13} />
          </button>
        )}
      </div>
    </header>
  );
}
