const STORAGE_KEY = 'crossline_settings_v1';

export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints || 0) > 0
  );
}

export const DEFAULT_SETTINGS = {
  playerName: '',
  sensitivity: 1.0,
  fov: 78,
  volume: 0.7,
  lowGraphics: isTouchDevice(),
  showFps: true,
  crosshairColor: '#4dffb8',
  crosshairSize: 8,
  invertY: false,
  botCount: 5,
  autoShoot: false,
  autoScope: false,
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getRandomCallsign() {
  const adj = ['APEX', 'KESTREL', 'VECTOR', 'SPECTRE', 'CIPHER', 'NOMAD', 'VORTEX', 'SOLAR', 'PULSE', 'DELTA'];
  const num = Math.floor(10 + Math.random() * 89);
  return `${adj[Math.floor(Math.random() * adj.length)]}-${num}`;
}
