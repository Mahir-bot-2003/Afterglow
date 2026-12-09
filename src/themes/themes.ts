import type { ThemeId } from '../shared/schema';

export type Theme = {
  id: ThemeId;
  name: string;
  description: string;
  background: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  deep: string;
  highlight: string;
  atmosphere: [string, string, string, string, string];
  swatch: [string, string, string];
};

export const THEMES: Record<ThemeId, Theme> = {
  ember: {
    id: 'ember',
    name: 'Ember',
    description: 'Warm amber, burnt copper, low fire.',
    background: '#060403',
    ink: '#fff3e6',
    muted: '#b99a82',
    accent: '#ff9b52',
    accent2: '#ff5a1f',
    deep: '#2a0b03',
    highlight: '#ffe2c0',
    atmosphere: ['#ff8a3d', '#d13b12', '#6e1a08', '#ffb46b', '#3a1108'],
    swatch: ['#ffb46b', '#d13b12', '#1a0703']
  },
  inferno: {
    id: 'inferno',
    name: 'Inferno',
    description: 'Deep red, open flame, heat.',
    background: '#080302',
    ink: '#ffefe4',
    muted: '#c39684',
    accent: '#ff6a2a',
    accent2: '#e51f0e',
    deep: '#3a0703',
    highlight: '#ffc9a3',
    atmosphere: ['#ff5a22', '#b8140a', '#4d0804', '#ff8f4d', '#2b0502'],
    swatch: ['#ff8f4d', '#b8140a', '#1a0302']
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    description: 'Cold blue, distant light, quiet.',
    background: '#03050a',
    ink: '#eef3ff',
    muted: '#8e9cb5',
    accent: '#7fa7e8',
    accent2: '#315a9e',
    deep: '#0a1224',
    highlight: '#d8e6ff',
    atmosphere: ['#4f7fc4', '#1b3560', '#0a1628', '#93b9ff', '#0a0f1c'],
    swatch: ['#93b9ff', '#1b3560', '#03050a']
  },
  violet: {
    id: 'violet',
    name: 'Violet',
    description: 'Muted plum, soft rose, dusk.',
    background: '#060309',
    ink: '#f7edff',
    muted: '#b09abf',
    accent: '#c48bff',
    accent2: '#7b3fa8',
    deep: '#1d0d2a',
    highlight: '#efd9ff',
    atmosphere: ['#a45de0', '#5c2a86', '#24102f', '#d9a8ff', '#160818'],
    swatch: ['#d9a8ff', '#5c2a86', '#060309']
  },
  monochrome: {
    id: 'monochrome',
    name: 'Monochrome',
    description: 'Black, bone, silver.',
    background: '#050505',
    ink: '#f6f4f0',
    muted: '#a3a09a',
    accent: '#e9e4dc',
    accent2: '#8f8a82',
    deep: '#1a1918',
    highlight: '#ffffff',
    atmosphere: ['#c9c3b9', '#6e6a64', '#242220', '#f1ece3', '#101010'],
    swatch: ['#f1ece3', '#6e6a64', '#050505']
  },
  aurora: {
    id: 'aurora',
    name: 'Aurora',
    description: 'Emerald mist, deep teal, northern light.',
    background: '#020807',
    ink: '#e8fff9',
    muted: '#7eb8aa',
    accent: '#3be8b0',
    accent2: '#0f8a6c',
    deep: '#04241c',
    highlight: '#b8ffea',
    atmosphere: ['#2bd9a6', '#0c6b58', '#052620', '#8ef7d8', '#041411'],
    swatch: ['#8ef7d8', '#0c6b58', '#020807']
  },
  rosewood: {
    id: 'rosewood',
    name: 'Rosewood',
    description: 'Deep crimson, velvet rose, warm gold.',
    background: '#0b0204',
    ink: '#fff0f2',
    muted: '#c28a94',
    accent: '#ff4d6d',
    accent2: '#9e112b',
    deep: '#33040d',
    highlight: '#ffd1d9',
    atmosphere: ['#d92647', '#7a091e', '#38030d', '#ff859b', '#1c0207'],
    swatch: ['#ff859b', '#7a091e', '#0b0204']
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset',
    description: 'Peach horizon, magenta dusk, indigo.',
    background: '#09030b',
    ink: '#fff2ec',
    muted: '#c496a8',
    accent: '#ff7b54',
    accent2: '#c92a76',
    deep: '#290924',
    highlight: '#ffd6ba',
    atmosphere: ['#ff6e4a', '#a81f62', '#330b2e', '#ffb085', '#17051a'],
    swatch: ['#ffb085', '#a81f62', '#09030b']
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian',
    description: 'Carbon black, electric cyan, silver ice.',
    background: '#020408',
    ink: '#f0f8ff',
    muted: '#7f95ad',
    accent: '#38bdf8',
    accent2: '#0284c7',
    deep: '#061829',
    highlight: '#bae6fd',
    atmosphere: ['#22a8e8', '#0b4f7a', '#051c2e', '#7dd3fc', '#030d17'],
    swatch: ['#7dd3fc', '#0b4f7a', '#020408']
  }
};

export const THEME_LIST: Theme[] = Object.values(THEMES);

export function themeStyle(theme: Theme): Record<string, string> {
  return {
    '--bg': theme.background,
    '--ink': theme.ink,
    '--muted': theme.muted,
    '--accent': theme.accent,
    '--accent-2': theme.accent2,
    '--deep': theme.deep,
    '--highlight': theme.highlight,
    '--atmo-1': theme.atmosphere[0],
    '--atmo-2': theme.atmosphere[1],
    '--atmo-3': theme.atmosphere[2],
    '--atmo-4': theme.atmosphere[3],
    '--atmo-5': theme.atmosphere[4]
  };
}
