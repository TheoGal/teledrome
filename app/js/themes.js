/* Built-in themes. Keys map to CSS variables in css/app.css */
var THEMES = [
  // Default, Light, Dark first, the rest alphabetical (Ted)
  { id: 'default', name: 'Default', accent: '#fabd2f', c: { bg: '#282828', side: '#1d2021', surface: '#3c3836', surface2: '#504945', border: '#3c3836', text: '#ffffff', text2: 'rgba(255, 255, 255, .7)', text3: 'rgba(255, 255, 255, .45)' } },
  { id: 'light', name: 'Light', light: true, accent: '#5e81ac', c: { bg: '#c8d0dc', side: '#bcc5d2', surface: '#b2bbc9', surface2: '#a4aebe', border: '#adb7c5', text: '#252b36', text2: '#3f4859', text3: '#646e82' } },
  { id: 'dark', name: 'Dark', accent: '#3574fc', c: { bg: '#111113', side: '#070708', surface: '#1b1b1e', surface2: '#252529', border: '#26262a', text: '#ececee', text2: '#a1a1aa', text3: '#6b6b73' } },
  // Catppuccin Latte: Navidrome's / the official palette, toned down one step (crust / surface0 instead of base / mantle)
  // like our Light, which was too bright on the TV
  { id: 'latte', name: 'Catppuccin Latte', light: true, accent: '#8839ef', c: { bg: '#dce0e8', side: '#d0d4de', surface: '#ccd0da', surface2: '#bcc0cc', border: '#c4c8d3', text: '#4c4f69', text2: '#5c5f77', text3: '#7c7f93' } },
  { id: 'blue', name: 'Catppuccin Mocha', accent: '#cba6f7', c: { bg: '#1e1e2e', side: '#181825', surface: '#313244', surface2: '#45475a', border: '#313244', text: '#cdd6f4', text2: '#a6adc8', text3: '#7f849c' } },
  { id: 'greyblue', name: 'Dracula', accent: '#bd93f9', c: { bg: '#282a36', side: '#21222c', surface: '#343746', surface2: '#44475a', border: '#343746', text: '#f8f8f2', text2: '#b9bbd0', text3: '#6272a4' } },
  { id: 'green', name: 'Green', accent: '#a3be8c', c: { bg: '#26332d', side: '#1f2a25', surface: '#2f3e37', surface2: '#3a4b43', border: '#2f3e37', text: '#e5eee8', text2: '#b0c1b6', text3: '#74867b' } },
  // from Navidrome's own Nord / Tokyo Night / Rose Pine themes (and the official palettes where Navidrome sets no value);
  // Nord's accent is Nord frost #88c0d0 instead of Navidrome's #5e81ac, which is too faint as a focus ring on a TV
  { id: 'nord', name: 'Nord', accent: '#88c0d0', c: { bg: '#3b4252', side: '#2e3440', surface: '#434c5e', surface2: '#4c566a', border: '#434c5e', text: '#e5e9f0', text2: '#b8c1d1', text3: '#8590a6' } },
  { id: 'rosepine', name: 'Rosé Pine', accent: '#ebbcba', c: { bg: '#191724', side: '#15131e', surface: '#1f1d2e', surface2: '#26233a', border: '#26233a', text: '#e0def4', text2: '#908caa', text3: '#6e6a86' } },
  // Solarized Dark: Navidrome's (base03 / base02 / its hover colour), main text one step brighter than base1 for the TV
  { id: 'solarized', name: 'Solarized Dark', accent: '#268bd2', c: { bg: '#002b36', side: '#00252f', surface: '#073642', surface2: '#0d4251', border: '#0d4251', text: '#b3c0c0', text2: '#93a1a1', text3: '#657b83' } },
  // Spotify: Navidrome's Spotify-ish theme (#121212 page, black sidebar, Spotify green)
  { id: 'spotify', name: 'Spotify-ish', accent: '#1db954', c: { bg: '#121212', side: '#000000', surface: '#181818', surface2: '#282828', border: '#282828', text: '#ffffff', text2: '#b3b3b3', text3: '#7a7a7a' } },
  { id: 'tokyonight', name: 'Tokyo Night', accent: '#7aa2f7', c: { bg: '#1a1b26', side: '#16161e', surface: '#24283b', surface2: '#292e42', border: '#292e42', text: '#c0caf5', text2: '#a9b1d6', text3: '#6b7394' } }
];

function themeById(id) { var f = function (x) { return THEMES.filter(function (t) { return t.id === x; })[0]; }; return f(id) || f('default'); }

function luminance(hex) {
  var n = parseInt(hex.replace('#', ''), 16), rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
    v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function applyTheme(themeId, accent) {
  var t = themeById(themeId), c = t.c, st = document.documentElement.style;
  var primary = accent || t.accent;
  st.setProperty('--bg', c.bg); st.setProperty('--bg-side', c.side); st.setProperty('--bg-bar', c.side);
  st.setProperty('--surface', c.surface); st.setProperty('--surface-2', c.surface2); st.setProperty('--border', c.border);
  st.setProperty('--text', c.text); st.setProperty('--text-2', c.text2); st.setProperty('--text-3', c.text3);
  st.setProperty('--on-text', c.bg);
  var fill = primary; // filled buttons (Play...), selected chips: the accent, in every theme
  st.setProperty('--fill', fill);
  st.setProperty('--on-fill', luminance(fill) > 0.45 ? c.bg : '#ffffff');
  st.setProperty('--primary', primary);
  st.setProperty('--on-primary', luminance(primary) > 0.45 ? '#111113' : '#ffffff');
  st.setProperty('--head', t.light ? c.text : '#ffffff');
  st.setProperty('--head-2', t.light ? c.text2 : 'rgba(255, 255, 255, .8)');
  st.setProperty('--head-blur', t.light ? 'brightness(1.1) opacity(.45)' : 'brightness(.55)');
  document.documentElement.classList.toggle('light', !!t.light);
  return t;
}
