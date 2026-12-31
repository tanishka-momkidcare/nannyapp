import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import Svg, {Path} from 'react-native-svg';
import {useTheme} from '../context';
import {Typography, scaleFont} from '../constants';

/** Shared detail-screen header. Bottom tabs have no navigation header. */
export function ScreenHeader({title, right, back = true, onBack}: {
  title: string; right?: React.ReactNode; back?: boolean; onBack?: () => void;
}) {
  const navigation = useNavigation();
  const {colors, isDark} = useTheme();

  return (
    <View style={[styles.header, {backgroundColor: colors.background}]}>
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, {color: colors.text}]}>
        {title}
      </Text>
      {back && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="वापस"
          activeOpacity={0.5}
          style={[styles.side, styles.left]}
          onPress={onBack ?? (() => navigation.goBack())}>
          <Svg width={14} height={16} viewBox="0 0 14 16" fill="none">
            <Path
              d="M9.5 3l-5 5 5 5"
              stroke={isDark ? colors.text : colors.textMuted}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </TouchableOpacity>
      )}
      {right ? <View style={[styles.side, styles.right]}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {height: 56, justifyContent: 'center'},
  title: {...Typography.h2, textAlign: 'center', marginHorizontal: 56},
  side: {position: 'absolute', top: 6, width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  left: {left: scaleFont(6)},
  right: {right: scaleFont(6)},
});
