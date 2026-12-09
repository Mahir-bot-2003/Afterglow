import { useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { THEMES, themeStyle } from '../themes/themes';
import { useSettingsStore } from '../stores/settingsStore';
import { useDisplaysStore } from '../stores/displaysStore';
import { useSpotifyStore } from '../stores/spotifyStore';
import { useStageStore } from '../stores/stageStore';
import { WindowChrome } from '../components/WindowChrome';
import { Toasts } from '../components/Toasts';
import { DashboardPage } from '../pages/DashboardPage';
import { SettingsPage } from '../pages/SettingsPage';
import { StagePage } from '../stage/StagePage';
import { Intro } from '../components/Intro';

export function App() {
  const location = useLocation();
  const settings = useSettingsStore((state) => state.settings);
  const theme = THEMES[settings.themeId];
  const [, setReady] = useState(false);

  useEffect(() => {
    const settingsStore = useSettingsStore.getState();
    const displaysStore = useDisplaysStore.getState();
    const spotifyStore = useSpotifyStore.getState();
    const stageStore = useStageStore.getState();
    void Promise.all([
      settingsStore.initialize(),
      displaysStore.initialize(),
      spotifyStore.initialize(),
      stageStore.initialize()
    ]).then(() => setReady(true));
  }, []);

  const isStage = location.pathname.startsWith('/stage');

  return (
    <div className={`app-root ${isStage ? 'app-root--stage' : ''}`} style={themeStyle(theme)}>
      {isStage ? (
        <Routes>
          <Route path="/stage" element={<StagePage />} />
        </Routes>
      ) : (
        <div className="app-shell">
          <WindowChrome />
          <div className="app-content">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<DashboardPage />} />
            </Routes>
          </div>
        </div>
      )}
      {!isStage && location.pathname === '/' ? <Intro /> : null}
      <Toasts />
    </div>
  );
}
