import React, {useEffect, useRef, useState} from 'react';
import {Animated, Easing, type StyleProp, type ViewStyle} from 'react-native';

/** Fades and lifts a section in as it scrolls into view. */
export function Reveal({
  scrollY,
  viewportHeight,
  reduceMotion,
  children,
}: {
  scrollY: Animated.Value;
  viewportHeight: number;
  reduceMotion: boolean;
  children: React.ReactNode;
}) {
  const [top, setTop] = useState<number | null>(null);
  const start = top === null ? 0 : top - viewportHeight * 0.98;
  // Sections already on screen at the top of the page are never dimmed.
  const animate = !reduceMotion && viewportHeight > 0 && start > 0;
  const range = [start, start + viewportHeight * 0.18];

  return (
    <Animated.View
      onLayout={event => setTop(event.nativeEvent.layout.y)}
      style={
        animate && {
          opacity: scrollY.interpolate({inputRange: range, outputRange: [0, 1], extrapolate: 'clamp'}),
          transform: [
            {translateY: scrollY.interpolate({inputRange: range, outputRange: [32, 0], extrapolate: 'clamp'})},
          ],
        }
      }>
      {children}
    </Animated.View>
  );
}

export type EnterProps = {
  reduceMotion: boolean;
  direction?: 'forward' | 'back';
  children: React.ReactNode;
};

/** Lifts a new section into place, or slides in a step from the navigation direction. */
export function Enter({reduceMotion, direction, children}: EnterProps) {
  const value = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  // Starting after mount means building the content can't eat the first frames.
  useEffect(() => {
    if (reduceMotion) {
      value.setValue(1);
      return;
    }
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: direction ? 240 : 420,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [direction, reduceMotion, value]);

  const offset = direction ? (direction === 'forward' ? 18 : -18) : 28;
  const translate = value.interpolate({inputRange: [0, 1], outputRange: [offset, 0]});
  const transform = direction ? [{translateX: translate}] : [{translateY: translate}];
  return <Animated.View style={{opacity: value, transform}}>{children}</Animated.View>;
}

/** A slow "breathing" pulse that draws the eye to an action. */
export function Breathe({
  reduceMotion,
  style,
  children,
}: {
  reduceMotion: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) return;
    const step = (toValue: number) =>
      Animated.timing(value, {toValue, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true});
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => {
      loop.stop();
      value.setValue(0);
    };
  }, [reduceMotion, value]);

  return (
    <Animated.View
      style={[style, {transform: [{scale: value.interpolate({inputRange: [0, 1], outputRange: [1, 1.08]})}]}]}>
      {children}
    </Animated.View>
  );
}
