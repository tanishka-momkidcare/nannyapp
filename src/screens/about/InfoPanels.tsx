import React, {useState} from 'react';
import {
  Alert, Image, Linking, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View,
  type ImageSourcePropType,
} from 'react-native';
import {useNavigation, type NavigationProp} from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import type {SvgProps} from 'react-native-svg';
import {Collapse} from '../../components/Collapse';
import {Glyph} from '../../components/Glyph';
import {SupportBanner} from '../../components/SupportBanner';
import {BorderRadius, FontSizes, Layout, Spacing, Typography, scaleFont, scaleLineHeight} from '../../constants';
import {OFFICE} from '../../content/about';
import {useTheme} from '../../context';
import type {AppStackParamList} from '../../navigation/types';
import {useMuted} from './blocks';

export function openLink(url: string) {
  Linking.openURL(url).catch(() => Alert.alert('लिंक नहीं खुला', 'कृपया फिर कोशिश करें।'));
}

export function usePanelColors() {
  const {colors, isDark} = useTheme();
  return {
    tint: isDark ? colors.surface : '#F2F7FF',
    line: isDark ? colors.border : '#DFE9F7',
    ink: isDark ? colors.textSecondary : '#555555',
  };
}

export function Banner({title, text, image, updated, about = false}: {
  title: string; text: string; image: ImageSourcePropType; updated?: string; about?: boolean;
}) {
  const {colors, isDark} = useTheme();
  const {ink} = usePanelColors();
  const compact = useWindowDimensions().width <= 380;
  const minHeight = scaleFont(about ? 134 : 128);
  const height = minHeight + Spacing.sm;
  const width = Math.round(height * (about ? 506 / 440 : 0.76));
  return (
    <LinearGradient
      colors={isDark ? [colors.primaryLight, colors.surface] : ['#EAF3FE', '#F2F7FF']}
      start={{x: 0, y: 0}} end={{x: 1, y: 1}}
      style={[s.banner, {minHeight, paddingRight: width + (compact ? 0 : Spacing.sm)}]}>
      <Text accessibilityRole="header" style={[s.headline, {color: colors.text}]}>{title}</Text>
      <Text style={[s.small, {color: ink}, about && s.aboutCopy]}>{text}</Text>
      {!!updated && <Text style={[s.updated, {color: colors.textSecondary}]}>Updated: {updated}</Text>}
      <Image accessible={false} source={image} resizeMode="contain"
        style={[s.photo, {height, width}]} />
    </LinearGradient>
  );
}

export function Heading({children}: {children: string}) {
  const {colors} = useTheme();
  return <Text accessibilityRole="header" style={[s.heading, {color: colors.text}]}>{children}</Text>;
}

export function Tiles({items}: {items: {Icon: React.ComponentType<SvgProps>; title: string; sub?: string}[]}) {
  const {colors, isDark} = useTheme();
  const {tint} = usePanelColors();
  const muted = useMuted();
  return (
    <View style={s.grid}>
      {items.map(({Icon, title, sub}) => (
        <View key={title} style={[s.tile, {backgroundColor: tint}]}>
          <View style={[s.icon, {backgroundColor: isDark ? colors.background : '#FFFFFF'}]}>
            <Icon width={scaleFont(18)} height={scaleFont(18)} fill={colors.iconBlue} />
          </View>
          <Text style={[s.tileTitle, {color: colors.text}]}>{title}</Text>
          {!!sub && <Text style={[s.small, {color: muted}]}>{sub}</Text>}
        </View>
      ))}
    </View>
  );
}

export function Details({title, first, reduceMotion, children}: {
  title: string; first?: boolean; reduceMotion: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const {colors} = useTheme();
  const {line} = usePanelColors();
  return (
    <View style={!first && {borderTopWidth: 1, borderTopColor: line}}>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded: open}}
        style={s.toggle} onPress={() => setOpen(value => !value)}>
        <Text style={[s.question, {color: colors.text}]}>{title}</Text>
        <View style={open && s.flipped}><Glyph name="chevron" color={colors.iconBlue} size={scaleFont(16)} /></View>
      </TouchableOpacity>
      <Collapse open={open} reduceMotion={reduceMotion}>
        <View style={s.answer}>{children}</View>
      </Collapse>
    </View>
  );
}

export function DetailPoint({children}: {children: React.ReactNode}) {
  return <View style={s.point}><View style={s.dot} /><View style={s.flex}>{children}</View></View>;
}

export function Help() {
  const navigation = useNavigation<NavigationProp<AppStackParamList>>();
  function chat() {
    if (navigation.getState().routeNames.includes('Chat')) navigation.navigate('Chat');
    else Alert.alert('जल्द आ रहा है');
  }
  return <SupportBanner style={s.help} onChat={chat} onCall={() => openLink(OFFICE.phone)} />;
}

export const s = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  small: {...Typography.body, fontSize: FontSizes.sm, lineHeight: scaleLineHeight(17)},
  banner: {marginTop: Spacing.sm, borderRadius: BorderRadius.xl, paddingVertical: Spacing.md, paddingLeft: Spacing.md, justifyContent: 'center', gap: Spacing.xs},
  headline: {...Typography.notoHeading4, fontSize: FontSizes.input2, lineHeight: scaleLineHeight(21)},
  aboutCopy: {maxWidth: scaleFont(128)},
  updated: {...Typography.caption, fontSize: FontSizes.xs2, marginTop: Spacing.xs},
  photo: {position: 'absolute', bottom: 0, right: 0},
  heading: {...Typography.body, fontSize: FontSizes.subtitle, lineHeight: scaleLineHeight(24), marginTop: Layout.sectionGap, marginBottom: Layout.contentGap},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: Layout.itemGap},
  tile: {flexBasis: '45%', flexGrow: 1, borderRadius: BorderRadius.container, padding: scaleFont(12), paddingTop: scaleFont(14), gap: 3},
  tileTitle: {...Typography.notoHeading5, fontSize: FontSizes.sm2, lineHeight: scaleLineHeight(18)},
  icon: {width: scaleFont(36), height: scaleFont(36), alignItems: 'center', justifyContent: 'center', borderRadius: BorderRadius.pill,
    marginBottom: Spacing.xs},
  list: {borderRadius: BorderRadius.xxl, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs},
  toggle: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: scaleFont(13), minHeight: 44},
  question: {...Typography.notoSubheading4, fontSize: FontSizes.input2, lineHeight: scaleLineHeight(22), flex: 1},
  flipped: {transform: [{rotate: '180deg'}]},
  answer: {gap: Spacing.sm, paddingBottom: scaleFont(14), paddingRight: Spacing.xs},
  paragraph: {...Typography.body, fontSize: FontSizes.sm2, lineHeight: scaleLineHeight(22)},
  point: {flexDirection: 'row', gap: Spacing.sm, paddingLeft: 2},
  dot: {width: 4, height: 4, borderRadius: 2, marginTop: scaleFont(9), backgroundColor: '#9BB8E0'},
  note: {...Typography.body, fontSize: FontSizes.sm, lineHeight: scaleLineHeight(19), marginTop: Layout.contentGap},
  help: {marginTop: Layout.sectionGap},
});
