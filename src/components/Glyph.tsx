import React from 'react';
import Svg, {Path} from 'react-native-svg';

const GLYPHS = {
  idCard: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 16a3.5 3.5 0 0 1 7 0m3-6h4m-4 4h3',
  refresh: 'M20 5v6h-6M20 11a8 8 0 1 0-1 5',
  download: 'M12 3v12m0 0 5-5m-5 5-5-5M4 17v3h16v-3',
  upload: 'M12 16V4m0 0L7 9m5-5 5 5M4 17v3h16v-3',
  edit: 'M4 20h4L19 9l-4-4L4 16v4Zm10-14 4 4',
  check: 'M5 12.5l4.5 4.5L19 7',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2',
  home: 'M3 10l9-8 9 8v11h-6v-7H9v7H3Z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  monitor: 'M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM12 17v4m-4 0h8',
  warning: 'M12 3 2 20h20L12 3Zm0 7v4m0 3h.01',
  chevron: 'M6 9l6 6 6-6',
  next: 'M9 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  close: 'M18 6 6 18M6 6l12 12',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.6 10.6l6.8-4.2m-6.8 7 6.8 4.2',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M18 14a7 7 0 0 1 4 7',
  pin: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
};

export type GlyphName = keyof typeof GLYPHS;

/** Small outline icons that have no SVG asset. */
export function Glyph({name, size, color}: {name: GlyphName; size: number; color: string}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={GLYPHS[name]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
