import { scaleFont } from './fontSizes';

export const Spacing = {
  xs: scaleFont(4),
  sm: scaleFont(8),
  md: scaleFont(16),
  hp: scaleFont(20),
  lg: scaleFont(24),
  xl: scaleFont(32),
  xxl: scaleFont(48),
  tabBarSpace: scaleFont(83),
} as const;

/** The same gaps on every screen. */
export const Layout = {
  /** Between one section and the next. */
  sectionGap: Spacing.xl,
  /** Between a section's title and its content, and between its blocks. */
  contentGap: Spacing.md,
  /** Between cards in a list. */
  itemGap: scaleFont(12),
} as const;

export const BorderRadius = {
  xs: 4,
  sm: 8,
  md: 10,
  lg: 12,
  container: 14,
  button: scaleFont(8),
  xl: 16,
  xxl: 20,
  pill: 36,
} as const;
