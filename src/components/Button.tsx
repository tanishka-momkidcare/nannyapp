import React from 'react';
import {ActivityIndicator, StyleSheet, Text, TouchableOpacity, type StyleProp, type ViewStyle} from 'react-native';
import {Glyph} from './Glyph';
import {useTheme} from '../context';
import {BorderRadius, Spacing, scaleFont, scaleLineHeight} from '../constants';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** `neutral` is the grey secondary button. */
  variant?: 'primary' | 'neutral';
  icon?: React.ReactNode;
  arrow?: boolean;
  /** Fill the row instead of sitting compact in the middle. */
  block?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** The app's one button: same size and same enabled / disabled colours everywhere (XD). */
export function Button({label, onPress, disabled, loading, variant = 'primary', icon, arrow, block, style}: Props) {
  const {colors, isDark} = useTheme();
  const off = !!disabled || !!loading;
  const neutral = variant === 'neutral';
  const background = disabled ? colors.buttonDisabled : neutral ? (isDark ? colors.surface : '#F5F5F5') : colors.primary;
  const color = disabled ? colors.buttonDisabledText : neutral ? colors.text : colors.textInverse;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{disabled: off, busy: !!loading}}
      activeOpacity={0.8}
      disabled={off}
      hitSlop={6}
      style={[styles.button, block ? styles.block : styles.compact, {backgroundColor: background}, style]}
      onPress={onPress}>
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <>
          {icon}
          <Text style={[styles.label, {color}]}>{label}</Text>
          {arrow && <Glyph name="next" size={scaleFont(15)} color={color} />}
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleFont(8),
    minHeight: scaleFont(48),
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.button,
  },
  compact: {alignSelf: 'center', minWidth: scaleFont(180)},
  block: {alignSelf: 'stretch'},
  label: {
    fontFamily: 'NotoSansDevanagari-SemiBold',
    fontSize: scaleFont(15),
    lineHeight: scaleLineHeight(22),
    textAlign: 'center',
    flexShrink: 1,
  },
});
