import React, {useEffect, useRef, useState} from 'react';
import {Keyboard, Platform, ScrollView, StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Spacing} from '../../constants';
import {useReducedMotion} from '../../hooks/useReducedMotion';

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
  content: {flexGrow: 1, paddingBottom: 40},
  compact: {paddingBottom: Spacing.md},
});
