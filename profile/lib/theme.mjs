// Colour themes. `sq` runs from an empty square to a full one, like the contribution graph.
export const BASE_THEMES = {
  light: {
    mode: 'light',
    bg: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    muted: '#7A5E5A',
    sq: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    hi: '#E1141A',
    shine: '#FFFFFF',
  },
  dark: {
    mode: 'dark',
    bg: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    muted: '#A98F8B',
    sq: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    hi: '#FF5A5E',
    shine: '#FFE1DF',
  },
};

export const themes = (overrides = {}) => {
  const out = {};
  for (const mode of ['light', 'dark']) out[mode] = { ...BASE_THEMES[mode], ...(overrides[mode] || {}) };
  return out;
};
