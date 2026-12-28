import React from 'react';
import {Image, StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {useNavigation, type NavigationProp} from '@react-navigation/native';
import {useTheme} from '../context';
import {BorderRadius, FontSizes, Spacing, Typography, scaleFont, scaleLineHeight} from '../constants';
import type {AppStackParamList} from '../navigation/types';
import HelpWoman from '../assets/helpCardWomen.png';

/** The one "need help?" banner, the same on every screen that offers support. */
export function SupportBanner({style, onCall, inline = false}: {
  style?: StyleProp<ViewStyle>;
  onCall?: () => void;
  inline?: boolean;
}) {
  const navigation = useNavigation<NavigationProp<AppStackParamList>>();
  const {colors, isDark} = useTheme();
  const accent = isDark ? colors.primary : '#315BC6';
  const chatInk = inline ? (isDark ? colors.background : '#FFFFFF') : '#0F0202';
  const callInk = inline ? accent : '#FFFFFF';
  return (
    <View style={[!inline && styles.card, style]}>
      {!inline && <View pointerEvents="none" style={styles.ring} />}
      <View style={!inline && styles.content}>
        {inline ? (
          <View style={styles.divider}>
            <View style={[styles.line, {backgroundColor: colors.border}]} />
            <Text accessibilityRole="header" style={[Typography.notoSubheading4, {color: colors.textSecondary}]}>
              मदद चाहिए?
            </Text>
            <View style={[styles.line, {backgroundColor: colors.border}]} />
          </View>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.title}>क्या आपको मदद चाहिए?</Text>
            <Text style={styles.subtitle}>हमारे जॉब सलाहकार आपकी मदद करने के लिए तैयार हैं।</Text>
          </>
        )}
        <View style={styles.buttons}>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.button, inline ? [styles.inlineButton, {backgroundColor: accent}] : styles.chat]}
            onPress={() => navigation.navigate('Chat')}>
            <Svg width={scaleFont(15)} height={scaleFont(15)} viewBox="0 0 16 16" fill="none">
              <Path d="M2 2h10v8H8l-3.5 3V10H2zM14 4v8h-3" stroke={chatInk} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
            </Svg>
            <Text style={[inline ? Typography.notoHeading5 : styles.buttonText, {color: chatInk}]}>चैट करें</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" disabled={!onCall} onPress={onCall}
            style={[styles.button, inline ? [styles.inlineButton, {borderWidth: 1, borderColor: accent}] : styles.call]}>
            <Svg width={scaleFont(15)} height={scaleFont(15)} viewBox="0 0 16 16" fill={callInk}>
              <Path d="M3.8 1.1c.6-.2 1.2.1 1.5.7l1.4 3c.2.5.1 1-.3 1.4L5.1 7.4a10 10 0 0 0 3.5 3.5l1.2-1.3c.4-.4.9-.5 1.4-.3l3 1.4c.6.3.9.9.7 1.5l-.6 2.1c-.2.5-.6.7-1.1.7A13 13 0 0 1 1 2.8c0-.5.2-.9.7-1.1Z" />
            </Svg>
            <Text style={[inline ? Typography.notoHeading5 : styles.buttonText, {color: callInk}]}>कॉल करें</Text>
          </TouchableOpacity>
        </View>
      </View>
      {!inline && <Image source={HelpWoman} style={styles.image} resizeMode="contain" accessible={false} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0F182B',
    borderRadius: BorderRadius.lg,
    paddingLeft: scaleFont(21),
    paddingRight: scaleFont(13),
    paddingVertical: Spacing.hp,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    right: -scaleFont(45),
    bottom: -scaleFont(40),
    width: scaleFont(96),
    height: scaleFont(96),
    borderRadius: scaleFont(48),
    borderWidth: Spacing.md,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  content: {flex: 1},
  image: {width: scaleFont(98), height: scaleFont(123)},
  title: {
    ...Typography.h2,
    fontSize: FontSizes.subtitle,
    lineHeight: scaleLineHeight(24),
    marginBottom: scaleFont(12),
    color: '#FFF',
  },
  subtitle: {
    fontFamily: 'NotoSansDevanagari-Regular',
    fontSize: FontSizes.body,
    lineHeight: scaleLineHeight(18),
    marginBottom: Spacing.hp,
    color: 'rgba(255,255,255,0.65)',
  },
  buttons: {flexDirection: 'row', gap: scaleFont(14)},
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleFont(6),
    minHeight: scaleFont(40),
    paddingHorizontal: Spacing.xs,
    borderRadius: scaleFont(8),
  },
  chat: {backgroundColor: '#F7B500'},
  call: {backgroundColor: '#273041'},
  buttonText: {...Typography.body, fontWeight: '700', color: '#FFFFFF', flexShrink: 1},
  divider: {flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.lg},
  line: {flex: 1, height: 1},
  inlineButton: {minHeight: 46, borderRadius: BorderRadius.button, paddingVertical: Spacing.sm},
});
