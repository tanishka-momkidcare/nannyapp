import React, {useEffect, useRef, useState} from 'react';
import {Dimensions, Keyboard, Platform, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {LoginScreenMomWithBaby} from '../../assets/images/LoginScreenMomWithBaby';
import {MKCLogo} from '../../assets/images/MKCLogo';
import {MKCLogoIconBlue} from '../../assets/images/MKCLogoIconBlue';
import {FontSizes, Spacing} from '../../constants';
import {useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';

const {width} = Dimensions.get('window');

export const AuthHeading = React.memo(function AuthHeading({title}: {title: string}) {
  const {colors} = useTheme();
  return (
    <>
      <View style={styles.hero}>
        <LoginScreenMomWithBaby width={width * 0.8} height={width * 0.62} />
      </View>
      <View style={styles.logo}>
        <MKCLogoIconBlue width={150} height={150} style={styles.logoIcon} />
        <MKCLogo width={98} height={41} style={styles.logoMain} />
      </View>
      <Text style={[styles.title, {color: colors.text}]}>{title}</Text>
    </>
  );
});

export function AuthFormScrollView({children}: {children: React.ReactNode}) {
  const scroll = useRef<ScrollView>(null);
  const {top} = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [keyboardTop, setKeyboardTop] = useState(() => Keyboard.metrics?.()?.screenY);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const lastTarget = useRef(0);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      event => setKeyboardTop(event.endCoordinates.screenY));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardTop(undefined));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const keyboardOpen = keyboardTop !== undefined;
  const target = keyboardOpen && viewportHeight > 0 ? Math.max(0, contentHeight - viewportHeight) : 0;

  useEffect(() => {
    if (target === lastTarget.current) return;
    // Coalesce keyboard, viewport and content changes before starting one native scroll.
    const frame = requestAnimationFrame(() => {
      scroll.current?.scrollTo({y: target, animated: !reduceMotion});
      lastTarget.current = target;
    });
    return () => cancelAnimationFrame(frame);
  }, [target, reduceMotion]);

  return (
    <ScrollView
      ref={scroll}
      // Cap the viewport rather than adding keyboard height twice on Android with adjustResize.
      style={keyboardOpen && {maxHeight: Math.max(0, keyboardTop - top)}}
      contentContainerStyle={[styles.content, keyboardOpen && styles.compact]}
      onLayout={event => setViewportHeight(event.nativeEvent.layout.height)}
      onContentSizeChange={(_, height) => setContentHeight(height)}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      bounces={false}
      alwaysBounceVertical={false}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: {alignItems: 'center', justifyContent: 'center', height: width * 0.75, marginTop: 20},
  logo: {marginBottom: 14, gap: 2},
  logoIcon: {marginLeft: -88, marginTop: -100},
  logoMain: {paddingHorizontal: 24, marginTop: -50},
  title: {fontSize: FontSizes.title, fontWeight: '800', paddingHorizontal: Spacing.lg, marginBottom: 4, lineHeight: 28},
  content: {flexGrow: 1, paddingBottom: 40},
  compact: {paddingBottom: Spacing.md},
});
