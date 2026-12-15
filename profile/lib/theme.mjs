// Colour themes, built from one blue palette:
// 03045E 023E8A 0077B6 0096C7 00B4D8 48CAE4 90E0EF ADE8F4 CAF0F8
// `sq` runs from an empty square to a full one, like the contribution graph.
export const BASE_THEMES = {
  light: {
    mode: 'light',
    bg: '#F6FBFD',
    border: '#CDE9F2',
    text: '#03045E',
    muted: '#4F6F8F',
    sq: ['#E4F3F8', '#90E0EF', '#00B4D8', '#0077B6', '#03045E'],
    hi: '#0077B6',
    shine: '#FFFFFF',
    ring: '#03045E',
    // the portrait, from the lightest part of the face to the darkest
    face: ['#CAF0F8', '#ADE8F4', '#90E0EF', '#48CAE4', '#00B4D8', '#0096C7', '#0077B6', '#023E8A', '#03045E'],
    langs: ['#03045E', '#0077B6', '#00B4D8', '#90E0EF', '#5D7FA3', '#CFE6EE'],
  },
  dark: {
    mode: 'dark',
    bg: '#050B1F',
    border: '#16264D',
    text: '#E6F8FC',
    muted: '#8AA9C6',
    sq: ['#0C1A3A', '#023E8A', '#0077B6', '#00B4D8', '#90E0EF'],
    hi: '#48CAE4',
    shine: '#CAF0F8',
    ring: '#FFFFFF',
    // the portrait, from the darkest part of the face to the lightest
    face: ['#0A2350', '#023E8A', '#0077B6', '#0096C7', '#00B4D8', '#48CAE4', '#90E0EF', '#ADE8F4', '#CAF0F8'],
    langs: ['#CAF0F8', '#48CAE4', '#0096C7', '#023E8A', '#8AA9C6', '#1F3360'],
  },
};

export const themes = (overrides = {}) => {
  const out = {};
  for (const mode of ['light', 'dark']) out[mode] = { ...BASE_THEMES[mode], ...(overrides[mode] || {}) };
  return out;
};
