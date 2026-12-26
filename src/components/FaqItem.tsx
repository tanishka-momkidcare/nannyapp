import React, {useEffect, useRef} from 'react';
import {Animated, Easing, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {useTheme} from '../context';
import {Spacing, Typography, scaleFont, scaleLineHeight} from '../constants';
import {Collapse} from './Collapse';

export function FaqItem({
  item,
  isExpanded,
  reduceMotion,
  onToggle,
}: {
  item: {q: string; a: string};
  isExpanded: boolean;
  reduceMotion: boolean;
  onToggle: () => void;
}) {
  const {colors, isDark} = useTheme();
  const rotation = useRef(new Animated.Value(isExpanded ? 1 : 0)).current;

  useEffect(() => {
    const toValue = isExpanded ? 1 : 0;
    if (reduceMotion) {
      rotation.setValue(toValue);
      return;
    }
    const animation = Animated.timing(rotation, {
      toValue,
      duration: 260,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [isExpanded, reduceMotion, rotation]);

  const rotate = rotation.interpolate({inputRange: [0, 1], outputRange: ['0deg', '180deg']});

  return (
    <View style={styles.item}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{expanded: isExpanded}}
        style={styles.toggle}
        activeOpacity={0.7}
        onPress={onToggle}>
        <Text style={[styles.question, {color: isDark ? colors.text : colors.textMuted}]}>{item.q}</Text>
        <Animated.View style={[styles.chevron, {transform: [{rotate}]}]}>
          <Svg width={scaleFont(14)} height={scaleFont(12)} viewBox="0 0 14 12" fill="none">
            <Path d="M3 4l4 4 4-4" stroke={colors.textBlue} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      </TouchableOpacity>
      <Collapse open={isExpanded} reduceMotion={reduceMotion}>
        <Text style={[styles.answer, {color: isDark ? colors.textSecondary : colors.textMuted}]}>{item.a}</Text>
      </Collapse>
    </View>
  );
}

const TEXT_INSET = Spacing.xxl + Spacing.md;

const styles = StyleSheet.create({
  item: {overflow: 'hidden'},
  toggle: {minHeight: 44, paddingTop: Spacing.md, paddingBottom: Spacing.sm},
  chevron: {
    position: 'absolute',
    right: scaleFont(12),
    top: Spacing.md,
    height: scaleLineHeight(20),
    justifyContent: 'center',
  },
  question: {...Typography.body, fontWeight: '700', paddingRight: TEXT_INSET},
  answer: {...Typography.notoSubheading5, paddingRight: TEXT_INSET, paddingBottom: Spacing.sm},
});
