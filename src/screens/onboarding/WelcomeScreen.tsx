import React, {useState} from 'react';
import {
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Path} from 'react-native-svg';
import {useAuth, useTheme} from '../../context';
import {BorderRadius, Spacing, Typography} from '../../constants';
import welcomeNanny from '../../assets/welcomeNanny.webp';
import BlueShieldIcon from '../../assets/BlueShield.svg';
import {MKCLogoIconBlue} from '../../assets/images/MKCLogoIconBlue';
import {MKCLogo} from '../../assets/images/MKCLogo';

// The XD "Splash screen" frame. Everything is placed at its XD position and scaled to the phone.
const FRAME_WIDTH = 390;
const FRAME_HEIGHT = 844;
const NAVY = '#1A3B70';
// Large system fonts may grow the text a little, but not enough to collide.
const MAX_FONT_SCALE = 1.2;
// Where the photo is cut off in the artwork (843 of 1075 px), so the badge meets it with no gap.
const PHOTO_BOTTOM = 130 + (415 * 843) / 1075;

export function WelcomeScreen() {
  const {completeOnboarding} = useAuth();
  const {colors, isDark} = useTheme();
  const window = useWindowDimensions();
  const [size, setSize] = useState({width: window.width, height: window.height});
  const s = Math.min(size.width / FRAME_WIDTH, size.height / FRAME_HEIGHT);
  const text = {color: isDark ? colors.text : NAVY};

  function onLayout({nativeEvent: {layout}}: LayoutChangeEvent) {
    setSize({width: layout.width, height: layout.height});
  }

  return (
    <LinearGradient
      colors={isDark
        ? [colors.background, colors.surface]
        : [colors.background, colors.onboardingBackground, colors.cardTinted, colors.primaryLight, colors.cardInner]}
      locations={isDark ? [0, 1] : [0, 0.24, 0.5, 0.76, 1]}
      start={{x: 0.62, y: 0}}
      end={{x: 0.38, y: 1}}
      style={st.screen}
      onLayout={onLayout}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />
      <View style={{width: FRAME_WIDTH * s, height: FRAME_HEIGHT * s}}>
        <View pointerEvents="none" style={[st.absolute, {left: -22 * s, top: 36 * s, opacity: 0.45}]}>
          <MKCLogoIconBlue width={96 * s} height={96 * s} />
        </View>
        <View style={[st.absolute, st.centered, {top: 50 * s}]}>
          <MKCLogo width={80 * s} height={40 * s} />
        </View>
        <Image
          source={welcomeNanny}
          resizeMode="contain"
          resizeMethod="resize"
          accessible={false}
          style={[st.absolute, {left: -1 * s, top: 130 * s, width: 425 * s, height: 415 * s}]}
        />
        <View
          style={[
            st.absolute,
            st.badge,
            {left: 78 * s, top: (PHOTO_BOTTOM - 1) * s, width: 232 * s, height: 48 * s, borderRadius: 12 * s, gap: 9 * s},
            isDark && {backgroundColor: colors.card},
          ]}>
          <BlueShieldIcon width={16 * s} height={19 * s} />
          <Text maxFontSizeMultiplier={1} style={[Typography.notoHeading4, text]}>
            <Text style={st.number}>100%</Text> वेरिफाइड जॉब्स
          </Text>
        </View>
        <View style={[st.absolute, st.copy, {top: 518 * s}]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[Typography.notoHeading2, st.center, text]}>
            अपने क्षेत्र में काम ढूंढें !
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[Typography.notoSubheading3, st.center, text]}>
            {'मां और बच्चे की देखभाल के काम में\nअपना करियर बनाएं।'}
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={0.85}
          hitSlop={8}
          style={[
            st.absolute,
            st.button,
            {left: 96 * s, top: 690 * s, width: 198 * s, height: 44 * s, gap: 8 * s},
          ]}
          onPress={completeOnboarding}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[Typography.notoHeading4, {color: colors.textInverse}]}>
            आइए शुरू करें
          </Text>
          <Svg width={12 * s} height={12 * s} viewBox="0 0 24 24" fill="none">
            <Path d="M8 4l8 8-8 8" stroke={colors.textInverse} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

const st = StyleSheet.create({
  screen: {flex: 1, alignItems: 'center'},
  absolute: {position: 'absolute'},
  centered: {left: 0, right: 0, alignItems: 'center'},
  copy: {left: 0, right: 0, gap: Spacing.sm},
  center: {textAlign: 'center'},
  number: {fontFamily: 'GolosText-Medium'},
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 0 15px rgba(0, 0, 0, 0.1)',
  },
  button: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: BorderRadius.button, backgroundColor: '#FDC646'},
});
