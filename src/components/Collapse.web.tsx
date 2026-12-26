// Browser version of Collapse.tsx: a CSS height transition.
import React, {useState} from 'react';
import {StyleSheet, View, type ViewStyle} from 'react-native';
import type {CollapseProps} from './Collapse';

export function Collapse({open, reduceMotion, children}: CollapseProps) {
  const [height, setHeight] = useState(0);
  const transition = {
    // Hidden once closed, so the text can't be reached by keyboard or screen reader.
    visibility: open ? 'visible' : 'hidden',
    transitionProperty: 'height, visibility',
    transitionDuration: reduceMotion ? '0ms' : '280ms',
    transitionTimingFunction: 'ease',
  } as unknown as ViewStyle;

  return (
    <View style={[styles.clip, {height: open ? height : 0}, transition]}>
      <View style={styles.content} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {overflow: 'hidden'},
  content: {position: 'absolute', top: 0, left: 0, right: 0},
});
