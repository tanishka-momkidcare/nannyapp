// Browser versions of Motion.tsx. React Native's animations run on the JavaScript
// thread on web and stutter, so these hand the work to the browser instead.
import React, {useEffect, useLayoutEffect, useRef} from 'react';
import {View, type StyleProp, type ViewStyle} from 'react-native';

type Node = {
  style: {opacity: string};
  animate: (frames: object[], options: object) => {cancel: () => void};
};
declare const IntersectionObserver: new (
  callback: (entries: {isIntersecting: boolean}[]) => void,
) => {observe: (node: unknown) => void; disconnect: () => void};

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const rise = (distance: number) => [
  {opacity: 0, transform: `translateY(${distance}px)`},
  {opacity: 1, transform: 'translateY(0px)'},
];

export function Enter({reduceMotion, children}: {reduceMotion: boolean; children: React.ReactNode}) {
  const ref = useRef<View>(null);

  useLayoutEffect(() => {
    if (reduceMotion) return;
    const node = ref.current as unknown as Node;
    const animation = node.animate(rise(28), {duration: 420, easing: EASE, fill: 'backwards'});
    return () => animation.cancel();
  }, [reduceMotion]);

  return <View ref={ref}>{children}</View>;
}

export function Reveal({
  reduceMotion,
  children,
}: {
  scrollY?: unknown;
  viewportHeight?: number;
  reduceMotion: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<View>(null);

  useEffect(() => {
    if (reduceMotion) return;
    const node = ref.current as unknown as Node;
    let hidden = false;
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) {
        hidden = true;
        node.style.opacity = '0';
      } else {
        node.style.opacity = '';
        if (hidden) node.animate(rise(32), {duration: 500, easing: EASE});
        observer.disconnect();
      }
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      node.style.opacity = '';
    };
  }, [reduceMotion]);

  return <View ref={ref}>{children}</View>;
}

export function Breathe({
  reduceMotion,
  style,
  children,
}: {
  reduceMotion: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const ref = useRef<View>(null);

  useEffect(() => {
    if (reduceMotion) return;
    const node = ref.current as unknown as Node;
    const animation = node.animate(
      [{transform: 'scale(1)'}, {transform: 'scale(1.08)'}, {transform: 'scale(1)'}],
      {duration: 2200, iterations: Infinity, easing: 'ease-in-out'},
    );
    return () => animation.cancel();
  }, [reduceMotion]);

  return (
    <View ref={ref} style={style}>
      {children}
    </View>
  );
}
