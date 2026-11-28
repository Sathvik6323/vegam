import { getSetting, setSetting } from './db';

/* Selectable background themes. All are dark, accessible palettes.
   The CSS lives in globals.css (html[data-theme="…"]); this module only
   selects, applies, and persists the choice through existing settings helpers. */
export const THEMES = [
  { id: 'midnight', label: 'Midnight', accent: '#34d399', bg: '#070b12' },
  { id: 'ember', label: 'Ember', accent: '#fbbf24', bg: '#100b06' },
  { id: 'abyss', label: 'Abyss', accent: '#38bdf8', bg: '#050b14' },
  { id: 'orchid', label: 'Orchid', accent: '#c084fc', bg: '#0c0714' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

const KEY = 'theme';
const MIRROR = 'vyuha:theme';

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === 'string' && THEMES.some((t) => t.id === v);
}

export function applyTheme(id: ThemeId) {
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = id;
}

function mirror(id: ThemeId) {
  try { localStorage.setItem(MIRROR, id); } catch {}
}

export async function loadTheme(): Promise<ThemeId> {
  const stored = await getSetting<string>(KEY);
  return isThemeId(stored) ? stored : 'midnight';
}

export async function saveTheme(id: ThemeId) {
  applyTheme(id);
  mirror(id);
  await setSetting(KEY, id);
}

/* Earliest practical application: this is bundled code (CSP-safe, no inline
   script), so applying the mirrored choice at module evaluation avoids a
   theme flash before hydration. IndexedDB remains the source of truth and
   is reconciled by the switcher on mount. */
if (typeof window !== 'undefined') {
  try {
    const m = localStorage.getItem(MIRROR);
    if (isThemeId(m)) applyTheme(m);
  } catch {}
}