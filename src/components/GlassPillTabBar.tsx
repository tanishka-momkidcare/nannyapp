import React, {useEffect, useRef, useState} from 'react';
import {Animated, Platform, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {BlurView} from '@react-native-community/blur';
import type {SvgProps} from 'react-native-svg';
import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {BorderRadius, FontSizes, Spacing, scaleFont, scaleLineHeight} from '../constants';
import {useTheme} from '../context';
import {useTabBarVisibility} from '../context/TabBarVisibilityContext';
import HomeIcon from '../assets/icons/homeTab.svg';
import JobsIcon from '../assets/icons/jobsTab.svg';
import IDCardIcon from '../assets/icons/idCardTab.svg';
import CourseIcon from '../assets/icons/courseTab.svg';
import ProfileIcon from '../assets/icons/profileTab.svg';

const ICON_SIZE = scaleFont(24);
const PILL_INSET = 14;
const PILL_HEIGHT = Spacing.tabBarSpace - PILL_INSET;
const INDICATOR_INSET = 4;
const TABS: Record<string, {Icon: React.FC<SvgProps>; label: string; disabled?: boolean}> = {
  Home: {Icon: HomeIcon, label: 'होम'},
  Jobs: {Icon: JobsIcon, label: 'नौकरियां', disabled: true},
  IDCard: {Icon: IDCardIcon, label: 'आईडी कार्ड', disabled: true},
  Course: {Icon: CourseIcon, label: 'कोर्स', disabled: true},
  Profile: {Icon: ProfileIcon, label: 'प्रोफाइल'},
};

export function GlassPillTabBar({state, navigation}: BottomTabBarProps) {
  const {colors, isDark} = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = insets.bottom + PILL_INSET;
  const {translateAnim} = useTabBarVisibility();
  const inactiveColor = isDark ? colors.textSecondary : colors.textMuted;
  const [pillWidth, setPillWidth] = useState(0);
  const tabWidth = (pillWidth - 2 * INDICATOR_INSET) / state.routes.length;
  const indicatorOpacity = isDark ? 0.15 : 0.12;
  const animatedIndex = useRef(new Animated.Value(state.index)).current;
  const scaleAnims = useRef(state.routes.map(() => new Animated.Value(1))).current;

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.spring(animatedIndex, {
        toValue: state.index,
        useNativeDriver: true,
        damping: 18,
        stiffness: 200,
        mass: 0.8,
        overshootClamping: true,
      }),
      ...scaleAnims.map((scale, index) =>
        Animated.spring(scale, {
          toValue: state.index === index ? 1.04 : 1,
          useNativeDriver: true,
          damping: 14,
          stiffness: 180,
        }),
      ),
    ]);
    animation.start();
    return () => animation.stop();
  }, [state.index, animatedIndex, scaleAnims]);

  const translateY = translateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, bottomPadding + PILL_HEIGHT + Spacing.md],
  });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.wrapper, {paddingBottom: bottomPadding, transform: [{translateY}]}]}>
      <View
        style={styles.pillContainer}
        onLayout={event => setPillWidth(event.nativeEvent.layout.width)}>
        {/* Android re-blurs the screen behind on every frame, which makes tab switches stutter. */}
        {Platform.OS === 'ios' && (
          <BlurView
            blurType={isDark ? 'dark' : 'light'}
            blurAmount={35}
            overlayColor="transparent"
            reducedTransparencyFallbackColor={colors.background}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View pointerEvents="none" style={[styles.glassOverlay, isDark && styles.darkOverlay]} />
        {tabWidth > 0 && (
          <Animated.View
            testID="bottom-tab-indicator"
            pointerEvents="none"
            style={[
              styles.slidingPill,
              {
                width: tabWidth,
                backgroundColor: colors.primary,
                opacity: indicatorOpacity,
                transform: [{translateX: Animated.multiply(animatedIndex, tabWidth)}],
              },
            ]}
          />
        )}
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const Icon = TABS[route.name]?.Icon;
          const label = TABS[route.name]?.label ?? route.name;
          const color = isFocused ? colors.primary : inactiveColor;
          const disabled = TABS[route.name]?.disabled;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={{selected: isFocused}}
              accessibilityLabel={label}
              disabled={disabled}
              onPress={onPress}
              onLongPress={() => navigation.emit({type: 'tabLongPress', target: route.key})}
              activeOpacity={0.7}
              style={[styles.tabItem, disabled && styles.disabledTab]}>
              <Animated.View style={[styles.tabContent, {transform: [{scale: scaleAnims[index]}]}]}>
                {Icon && <Icon width={ICON_SIZE} height={ICON_SIZE} fill={color} />}
                <Text
                  style={[styles.tabLabel, isFocused && styles.activeLabel, {color}]}
                  numberOfLines={1}>
                  {label}
                </Text>
              </Animated.View>
            </TouchableOpacity>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: PILL_INSET,
  },
  pillContainer: {
    flexDirection: 'row',
    minHeight: PILL_HEIGHT,
    paddingHorizontal: INDICATOR_INSET,
    borderRadius: BorderRadius.pill,
    overflow: 'hidden',
  },
  glassOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BorderRadius.pill,
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderWidth: 1.5,
    borderColor: 'rgba(27,127,246,0.18)',
  },
  darkOverlay: {
    backgroundColor: 'rgba(13,27,42,0.9)',
    borderColor: 'rgba(255,255,255,0.14)',
  },
  slidingPill: {
    position: 'absolute',
    left: INDICATOR_INSET,
    top: INDICATOR_INSET,
    bottom: INDICATOR_INSET,
    borderRadius: BorderRadius.pill,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  tabContent: {
    alignItems: 'center',
    gap: 3,
  },
  disabledTab: {
    opacity: 0.4,
  },
  tabLabel: {
    fontSize: FontSizes.sm,
    fontFamily: 'NotoSansDevanagari-Regular',
    lineHeight: scaleLineHeight(16),
  },
  activeLabel: {
    fontFamily: 'NotoSansDevanagari-SemiBold',
    fontWeight: '600',
  },
});
