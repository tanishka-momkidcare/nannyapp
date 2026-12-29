import React from 'react';
import {ScrollView, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import WalletIcon from '../../assets/icons/wallet.svg';
import {ScreenHeader} from '../../components/ScreenHeader';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {Spacing, Typography, scaleLineHeight} from '../../constants';
import {useTheme} from '../../context';

const MINT = '#6AD09D';

export function EarningsScreen() {
  const {colors, isDark} = useTheme();
  const {width} = useWindowDimensions();
  const scale = width / 390;

  return (
    <ScreenWrapper>
      <ScreenHeader title="मेरी कमाई" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, {paddingTop: 90 * scale}]}>
        <View
          accessible={false}
          style={[styles.tile, {
            width: 126 * scale,
            height: 129 * scale,
            borderRadius: 14 * scale,
            backgroundColor: isDark ? '#193D32' : '#EFFDF5',
            marginBottom: 60 * scale,
          }]}>
          <View style={[styles.corner, {backgroundColor: isDark ? '#285540' : '#D5F8DE'}]} />
          <View style={styles.dot} />
          <WalletIcon width={67 * scale} height={67 * scale} fill={MINT} />
        </View>
        <Text accessibilityRole="header" style={[styles.title, {color: colors.text}]}>
          अभी कोई डेटा उपलब्ध नहीं है
        </Text>
        <Text style={[styles.description, {maxWidth: 220 * scale, color: isDark ? colors.textSecondary : colors.textMuted}]}>
          जैसे ही आप नई जॉब ज्वाइन करेंगे, आप यहाँ अपनी कमाई का डेटा देख पाएंगे।
        </Text>
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {alignItems: 'center', paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl},
  tile: {alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingLeft: '2%'},
  corner: {
    position: 'absolute',
    top: '-3%',
    left: '-3%',
    width: '23%',
    aspectRatio: 1,
    borderRadius: 9,
    transform: [{rotate: '12deg'}],
  },
  dot: {position: 'absolute', top: '10%', right: '9%', width: '6%', aspectRatio: 1, borderRadius: 10, backgroundColor: MINT},
  title: {...Typography.notoHeading2, fontWeight: '600', lineHeight: scaleLineHeight(26), textAlign: 'center'},
  description: {
    ...Typography.notoSubheading4,
    fontFamily: 'NotoSansDevanagari-Regular',
    fontWeight: '400',
    lineHeight: scaleLineHeight(18),
    textAlign: 'center',
    marginTop: 10,
  },
});
