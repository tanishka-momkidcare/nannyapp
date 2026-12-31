import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {Spacing, Typography} from '../constants';
import {useTheme} from '../context';

type Props = {
  label: string;
  checked: boolean;
  onPress: () => void;
  checkedIcon?: React.ReactNode;
  inline?: boolean;
};

export function RadioOption({label, checked, onPress, checkedIcon, inline}: Props) {
  const {colors, isDark} = useTheme();
  return (
    <TouchableOpacity
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{checked}}
      style={[s.row, !inline && s.gridItem]}
      activeOpacity={0.75}
      onPress={onPress}>
      <View style={[
        s.circle,
        isDark && {borderColor: colors.textSecondary},
        checked && {borderColor: colors.primary},
        checked && !!checkedIcon && {backgroundColor: colors.primary},
      ]}>
        {checked && (checkedIcon ?? <View style={[s.dot, {backgroundColor: colors.primary}]} />)}
      </View>
      <Text style={[s.label, isDark && {color: colors.text}]}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', maxWidth: '100%',
    minHeight: 44, paddingVertical: Spacing.xs, gap: Spacing.sm,
  },
  gridItem: {flexGrow: 1, minWidth: '50%', paddingEnd: Spacing.sm},
  circle: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: '#7E7E7E',
    alignItems: 'center', justifyContent: 'center',
  },
  dot: {width: 12, height: 12, borderRadius: 6},
  label: {...Typography.h3, color: '#374151', flexShrink: 1},
});
