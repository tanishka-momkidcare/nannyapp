import React, {useEffect, useRef, useState} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';

export type CollapseProps = {open: boolean; reduceMotion: boolean; children: React.ReactNode};

/** Expands and collapses by height only. */
export function Collapse({open, reduceMotion, children}: CollapseProps) {
  const [height, setHeight] = useState(0);
  const progress = useRef(new Animated.Value(open ? 1 : 0)).current;

  useEffect(() => {
    const toValue = open ? 1 : 0;
    if (reduceMotion) {
      progress.setValue(toValue);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue,
      duration: 260,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [open, reduceMotion, progress]);

  return (
    <Animated.View
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={[styles.clip, {height: progress.interpolate({inputRange: [0, 1], outputRange: [0, height]})}]}>
      {/* Absolute, so it measures at full height even while the clip is closed. */}
      <View style={styles.content} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: {overflow: 'hidden'},
  content: {position: 'absolute', top: 0, left: 0, right: 0},
});
