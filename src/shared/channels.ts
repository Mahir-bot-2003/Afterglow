export const IPC = {
  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  settingsReset: 'settings:reset',
  settingsChanged: 'settings:changed',

  displaysList: 'displays:list',
  displaysChanged: 'displays:changed',

  stageOpen: 'stage:open',
  stageClose: 'stage:close',
  stageIsOpen: 'stage:is-open',
  stageGetState: 'stage:get-state',
  stageState: 'stage:state',
  stageClosed: 'stage:closed',

  spotifyStatus: 'spotify:status',
  spotifyConnect: 'spotify:connect',
  spotifyConnectCancel: 'spotify:connect-cancel',
  spotifyDisconnect: 'spotify:disconnect',
  spotifyRefresh: 'spotify:refresh',
  spotifyControl: 'spotify:control',
  spotifyDevices: 'spotify:devices',
  spotifyStatusChanged: 'spotify:status-changed',
  spotifyTrackChanged: 'spotify:track-changed',

  textImport: 'text:import',

  appVersion: 'app:version',
  appOpenExternal: 'app:open-external',
  appClearData: 'app:clear-data',

  windowMinimize: 'window:minimize',
  windowToggleMaximize: 'window:toggle-maximize',
  windowClose: 'window:close',
  windowSetFullscreen: 'window:set-fullscreen',
  windowFullscreenChanged: 'window:fullscreen-changed'
} as const;
