import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {BorderRadius, FontSizes, Spacing} from '../../constants';
import {useTheme} from '../../context';

type Props = {
  agreed: boolean;
  onChange: (agreed: boolean) => void;
  onOpen: () => void;
};

export function TermsAgreement({agreed, onChange, onOpen}: Props) {
  const {colors} = useTheme();
  return (
    <View style={styles.row}>
      <TouchableOpacity
        accessibilityRole="checkbox"
        accessibilityLabel="मैं नियम और शर्तों से सहमत हूँ"
        aria-checked={agreed}
        hitSlop={8}
        onPress={() => onChange(!agreed)}
        style={[
          styles.checkbox,
          {borderColor: colors.checkboxBorder},
          agreed && {borderColor: colors.checkboxChecked, backgroundColor: colors.checkboxChecked},
        ]}>
        {agreed && <Text style={[styles.checkmark, {color: colors.textInverse}]}>✓</Text>}
      </TouchableOpacity>
      <Text style={[styles.text, {color: colors.textSecondary}]}>मैं </Text>
      <TouchableOpacity accessibilityRole="link" onPress={onOpen} hitSlop={8} style={styles.link}>
        <Text style={[styles.text, styles.linkText, {color: colors.textBlue}]}>नियम और शर्तों</Text>
      </TouchableOpacity>
      <Text style={[styles.text, {color: colors.textSecondary}]}> से सहमत हूँ</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', marginBottom: 28, paddingHorizontal: Spacing.lg},
  checkbox: {
    width: 20, height: 20, borderRadius: BorderRadius.xs, borderWidth: 1.5,
    marginRight: 10, alignItems: 'center', justifyContent: 'center',
  },
  checkmark: {fontSize: FontSizes.caption, fontWeight: '700'},
  text: {fontSize: FontSizes.caption},
  link: {flexShrink: 1},
  linkText: {fontWeight: '600', textDecorationLine: 'underline'},
});
