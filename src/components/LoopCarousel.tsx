import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  FlatList,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {BorderRadius, Spacing, scaleFont} from '../constants';

const COPIES = 3;

type Props<T> = {
  data: readonly T[];
  keyOf: (item: T) => string;
  renderItem: (info: {item: T}) => React.ReactElement;
  /** Card width plus the gap to the next card. */
  interval: number;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  autoPlayMs?: number;
  /** Stops the turning, e.g. while another tab is showing. */
  paused?: boolean;
  dots?: {label: string; color: string; activeColor: string; style?: StyleProp<ViewStyle>};
  extraData?: unknown;
};

/**
 * A horizontal slider that never ends: the cards are repeated and the view quietly returns to the
 * middle copy. It keeps the current slide to itself, so swiping doesn't redraw the screen around it.
 */
export function LoopCarousel<T>({data, keyOf, renderItem, interval, style, contentContainerStyle, autoPlayMs, paused, dots, extraData}: Props<T>) {
  const count = data.length;
  const loops = count > 1;
  const items = useMemo(() => (loops ? Array.from({length: COPIES}, () => data).flat() : [...data]), [data, loops]);
  const listRef = useRef<FlatList<T>>(null);
  const position = useRef(loops ? count : 0);
  const placed = useRef(false);
  const [index, setIndex] = useState(0);
  const [touching, setTouching] = useState(false);

  function scrollTo(next: number, animated: boolean) {
    position.current = next;
    listRef.current?.scrollToOffset({offset: next * interval, animated});
  }

  // The copies look alike, so jumping back to the middle one can't be seen.
  function recentre() {
    const current = position.current;
    if (loops && (current < count || current >= 2 * count)) scrollTo(count + (current % count), false);
  }

  useEffect(() => {
    if (!autoPlayMs || !loops || touching || paused) return;
    const timer = setInterval(() => {
      recentre();
      scrollTo(position.current + 1, true);
    }, autoPlayMs);
    return () => clearInterval(timer);
  });

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = Math.round(event.nativeEvent.contentOffset.x / interval);
    position.current = next;
    setIndex(((next % count) + count) % count);
  }

  return (
    <>
      <FlatList
        ref={listRef}
        data={items}
        horizontal
        keyExtractor={(item, i) => `${i}-${keyOf(item)}`}
        renderItem={renderItem}
        extraData={extraData}
        style={style}
        contentContainerStyle={contentContainerStyle}
        showsHorizontalScrollIndicator={false}
        snapToInterval={interval}
        decelerationRate="fast"
        disableIntervalMomentum
        // Every card stays drawn, so a jump between copies never shows a blank.
        initialNumToRender={items.length}
        removeClippedSubviews={false}
        contentOffset={{x: (loops ? count : 0) * interval, y: 0}}
        onContentSizeChange={() => {
          if (placed.current) return;
          placed.current = true;
          scrollTo(loops ? count : 0, false);
        }}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={() => setTouching(true)}
        onScrollEndDrag={() => setTouching(false)}
        onMomentumScrollEnd={recentre}
      />
      {dots && (
        <View
          style={[styles.dots, dots.style]}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={dots.label}
          accessibilityValue={{min: 1, max: count, now: index + 1}}>
          {data.map((item, i) => (
            <View
              key={keyOf(item)}
              style={[styles.dot, i === index && styles.activeDot, {backgroundColor: i === index ? dots.activeColor : dots.color}]}
            />
          ))}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  dots: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm},
  dot: {width: scaleFont(6), height: scaleFont(6), borderRadius: BorderRadius.xs},
  activeDot: {width: scaleFont(9), height: scaleFont(9), borderRadius: BorderRadius.sm},
});
