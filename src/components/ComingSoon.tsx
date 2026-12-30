import React from 'react';
import {ScrollView, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import type {SvgProps} from 'react-native-svg';
import {ScreenWrapper} from './ScreenWrapper';
import {useTheme} from '../context';
import {Spacing, Typography, scaleLineHeight} from '../constants';

type Props = {
  heading: string;
  description: string;
  Icon: React.FC<SvgProps>;
};

export function ComingSoon({heading, description, Icon}: Props) {
  const {colors, isDark} = useTheme();
  const {width} = useWindowDimensions();
  const scale = width / 390;
  const decoration = {backgroundColor: colors.iconBlue, opacity: 0.2};

  return (
    <ScreenWrapper>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, {paddingTop: 146 * scale}]}>
        <View
          aria-hidden
          style={[styles.tile, {
            width: 126 * scale,
            height: 119 * scale,
            borderRadius: 14 * scale,
            backgroundColor: colors.iconCircleBackground,
            marginBottom: 70 * scale,
          }]}>
          <View style={[styles.corner, decoration]} />
          <View style={[styles.dot, styles.topDot, decoration]} />
          <View style={[styles.dot, styles.bottomDot, {backgroundColor: colors.primary}]} />
          <Icon width={58 * scale} height={58 * scale} fill={colors.iconBlue} />
        </View>
        <Text accessibilityRole="header" style={[styles.heading, {color: colors.text}]}>
          {heading}
        </Text>
        <Text style={[styles.description, {color: isDark ? colors.textSecondary : colors.textMuted}]}>
          {description}
        </Text>
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {alignItems: 'center', paddingHorizontal: Spacing.lg, paddingBottom: Spacing.tabBarSpace + Spacing.lg},
  tile: {alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  corner: {
    position: 'absolute',
    top: '-5%',
    left: '-4%',
    width: '23%',
    aspectRatio: 1,
    borderRadius: 9,
    transform: [{rotate: '12deg'}],
  },
  dot: {position: 'absolute', width: '6%', aspectRatio: 1, borderRadius: 10},
  topDot: {top: '8%', right: '9%'},
  bottomDot: {bottom: '6%', right: '9%'},
  heading: {...Typography.notoHeading1, fontWeight: '600', textAlign: 'center'},
  description: {
    ...Typography.notoSubheading4,
    maxWidth: '80%',
    fontFamily: 'NotoSansDevanagari-Regular',
    fontWeight: '400',
    lineHeight: scaleLineHeight(18),
    textAlign: 'center',
    marginTop: 6,
  },
});
