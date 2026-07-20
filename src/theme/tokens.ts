/**
 * TripFold design tokens — the single source of truth for color, type, and shape.
 * Spec: docs/design/ui_design.md §2 ("a travel magazine with a flight deck inside").
 *
 * Rules encoded here (do not violate downstream):
 * - Semantic colors (confirmed/action/now) are never decorative; status is always color + word.
 * - Serif display voice only at >= 17pt; ticket-like data is always mono; UI is sans.
 */
import { Platform } from 'react-native';

export const palette = {
  // Grounds
  ink: '#141B2D',
  cloud: '#FAFAF8',
  card: '#FFFFFF',
  line: '#EBE9E4',
  muted: '#6D7484',
  night: '#0B1220', // dark map ground + dark-mode ground
  nightCard: '#161E33',

  // Semantic — one job each
  now: '#FF5A3C', // "now" / today / primary & AI actions
  nowGradientEnd: '#FF8A5C',
  confirmed: '#17A08C',
  action: '#E59F35', // needs attention (check-in windows, coverage gaps)

  // Soft tints for pills/backgrounds
  nowSoft: '#FFECE7',
  confirmedSoft: '#E0F3EF',
  actionSoft: '#FAF0DA',
} as const;

/** Item/booking category hues — data colors, may repeat freely. */
export const categoryHues = {
  eat: '#E8823F',
  see: '#4A7FD4',
  trn: '#8A6FD1',
  sty: '#4AA860',
  evt: '#D45F9E',
  flt: '#3FA3C9',
  car: '#D8A13F',
} as const;

/** Three type voices: story (serif display), interface (sans), fact (mono). */
export const fonts = {
  display: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
  sans: Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui' }),
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
} as const;

/** Serif display is only legible enough at >= 17pt (ux_review C6). */
export const MIN_DISPLAY_FONT_SIZE = 17;

export const radii = {
  row: 12,
  card: 16,
  cover: 22,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;
