import React from 'react';
import {ScrollView, StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle} from 'react-native';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {ScreenHeader} from '../../components/ScreenHeader';
import {Glyph} from '../../components/Glyph';
import {useTheme} from '../../context';
import {BorderRadius, FontSizes, Layout, Spacing, Typography, scaleFont} from '../../constants';

/** The shared layout of About, Privacy Policy and Terms. */
export function InfoScreen({
  title,
  scrollRef,
  children,
}: {
  title: string;
  scrollRef?: React.Ref<ScrollView>;
  children: React.ReactNode;
}) {
  return (
    <ScreenWrapper>
      <ScreenHeader title={title} />
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
    </ScreenWrapper>
  );
}

export function useMuted() {
  const {colors, isDark} = useTheme();
  return isDark ? colors.textSecondary : colors.textMuted;
}

export function SectionTitle({children}: {children: string}) {
  const {colors} = useTheme();
  return (
    <Text accessibilityRole="header" style={[styles.section, {color: colors.text}]}>
      {children}
    </Text>
  );
}

export function Card({children, style}: {children: React.ReactNode; style?: StyleProp<ViewStyle>}) {
  const {colors} = useTheme();
  return <View style={[styles.card, {backgroundColor: colors.inputBackground}, style]}>{children}</View>;
}

/** Renders the **bold** parts of agreement text. */
export function RichText({text, style}: {text: string; style?: React.ComponentProps<typeof Text>['style']}) {
  return (
    <Text style={style}>
      {text.split('**').map((part, index) =>
        index % 2 ? (
          <Text key={index} style={styles.bold}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}

export function Bullet({
  text,
  title,
  note,
  mark = 'dot',
}: {
  text: string;
  title?: string;
  note?: string;
  mark?: 'dot' | 'do' | 'dont';
}) {
  const {colors} = useTheme();
  const muted = useMuted();
  return (
    <View style={styles.bullet}>
      <View style={styles.mark}>
        {mark === 'dot' ? (
          <View style={[styles.dot, {backgroundColor: colors.primary}]} />
        ) : (
          <Glyph
            name={mark === 'do' ? 'check' : 'close'}
            size={scaleFont(15)}
            color={mark === 'do' ? colors.success : colors.danger}
          />
        )}
      </View>
      <View style={styles.flex}>
        {!!title && <Text style={[styles.bulletTitle, {color: colors.text}]}>{title}</Text>}
        <RichText text={text} style={[styles.body, {color: title ? muted : colors.text}]} />
        {!!note && <Text style={[styles.note, {color: colors.primary}]}>{note}</Text>}
      </View>
    </View>
  );
}

export function LinkRow({title, sub, onPress}: {title: string; sub?: string; onPress?: () => void}) {
  const {colors} = useTheme();
  const muted = useMuted();
  return (
    <TouchableOpacity accessibilityRole="button" disabled={!onPress} style={styles.link} onPress={onPress}>
      <View style={styles.flex}>
        <Text style={[styles.bulletTitle, {color: colors.text}]}>{title}</Text>
        {!!sub && <Text style={[styles.note, {color: muted}]}>{sub}</Text>}
      </View>
      {!!onPress && <Glyph name="next" size={scaleFont(16)} color={muted} />}
    </TouchableOpacity>
  );
}

export const styles = StyleSheet.create({
  content: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.xxl},
  flex: {flex: 1, minWidth: 0},
  section: {...Typography.bodyBold, fontSize: FontSizes.subtitle2, marginTop: Layout.sectionGap, marginBottom: Layout.contentGap},
  card: {borderRadius: BorderRadius.xl, padding: Spacing.md, gap: Spacing.sm},
  body: {...Typography.body},
  bold: {fontWeight: '700'},
  note: {...Typography.caption, marginTop: scaleFont(2)},
  bullet: {flexDirection: 'row', gap: scaleFont(10)},
  mark: {width: scaleFont(16), height: Typography.body.lineHeight, alignItems: 'center', justifyContent: 'center'},
  dot: {width: scaleFont(6), height: scaleFont(6), borderRadius: BorderRadius.pill},
  bulletTitle: {...Typography.bodyBold},
  link: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 48},
});
