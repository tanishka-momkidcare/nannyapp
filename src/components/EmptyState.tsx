import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Glyph, type GlyphName} from './Glyph';
import {useTheme} from '../context';
import {BorderRadius, Spacing, Typography, scaleFont} from '../constants';

/** What a section shows when there's nothing to list yet. */
export function EmptyState({icon, badge, title, text}: {icon: GlyphName; badge: GlyphName; title: string; text: string}) {
  const {colors, isDark} = useTheme();
  return (
    <View style={styles.box}>
      <View style={[styles.halo, {backgroundColor: colors.iconCircleBackground}]}>
        <View style={[styles.circle, {backgroundColor: isDark ? colors.surface : '#FFFFFF'}]}>
          <Glyph name={icon} size={scaleFont(30)} color={colors.primary} />
        </View>
        <View style={[styles.badge, {backgroundColor: colors.primary, borderColor: isDark ? colors.surface : '#FFFFFF'}]}>
          <Glyph name={badge} size={scaleFont(13)} color="#FFFFFF" />
        </View>
        <View style={[styles.dot, styles.dotTop, {backgroundColor: '#F7B500'}]} />
        <View style={[styles.dot, styles.dotBottom, {backgroundColor: colors.success}]} />
      </View>
      <Text style={[styles.title, {color: colors.text}]}>{title}</Text>
      <Text style={[styles.text, {color: isDark ? colors.textSecondary : colors.textMuted}]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {alignItems: 'center', paddingVertical: Spacing.md},
  halo: {
    width: scaleFont(96),
    height: scaleFont(96),
    borderRadius: scaleFont(48),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  circle: {
    width: scaleFont(66),
    height: scaleFont(66),
    borderRadius: scaleFont(33),
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: scaleFont(8),
    bottom: scaleFont(8),
    width: scaleFont(28),
    height: scaleFont(28),
    borderRadius: scaleFont(14),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {position: 'absolute', borderRadius: BorderRadius.pill},
  dotTop: {top: scaleFont(8), right: -scaleFont(4), width: scaleFont(10), height: scaleFont(10)},
  dotBottom: {bottom: scaleFont(14), left: -scaleFont(8), width: scaleFont(7), height: scaleFont(7)},
  title: {...Typography.bodyBold, textAlign: 'center'},
  text: {...Typography.caption, textAlign: 'center', marginTop: Spacing.xs, paddingHorizontal: Spacing.md},
});
