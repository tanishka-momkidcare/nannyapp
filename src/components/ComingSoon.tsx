import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import type {SvgProps} from 'react-native-svg';
import {ScreenWrapper} from './ScreenWrapper';
import {useTheme} from '../context';
import {BorderRadius, Spacing, Typography, scaleFont} from '../constants';

/** Placeholder for a bottom tab that isn't built yet. */
export function ComingSoon({title, Icon}: {title: string; Icon: React.FC<SvgProps>}) {
  const {colors, isDark} = useTheme();
  return (
    <ScreenWrapper>
      <View style={styles.content}>
        <View style={[styles.circle, {backgroundColor: colors.iconCircleBackground}]}>
          <Icon width={scaleFont(36)} height={scaleFont(36)} fill={colors.primary} />
        </View>
        <Text accessibilityRole="header" style={[styles.title, {color: colors.text}]}>
          {title}
        </Text>
        <Text style={[styles.subtitle, {color: isDark ? colors.textSecondary : colors.textMuted}]}>
          जल्द आ रहा है
        </Text>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.lg},
  circle: {
    width: scaleFont(84),
    height: scaleFont(84),
    borderRadius: BorderRadius.pill * 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {...Typography.h2, textAlign: 'center'},
  subtitle: {...Typography.body, textAlign: 'center', marginTop: Spacing.sm},
});
