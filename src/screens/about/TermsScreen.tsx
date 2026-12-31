import React, {useRef, useState} from 'react';
import {ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import training from '../../assets/about/action-training.png';
import Wallet from '../../assets/icons/wallet.svg';
import Briefcase from '../../assets/icons/briefcase-fill.svg';
import Pin from '../../assets/icons/pin.svg';
import Shield from '../../assets/icons/shield.svg';
import Users from '../../assets/icons/users.svg';
import Document from '../../assets/icons/document.svg';
import Chat from '../../assets/icons/chat.svg';
import Verified from '../../assets/icons/shield-check.svg';
import Bank from '../../assets/icons/bank.svg';
import {Glyph} from '../../components/Glyph';
import {BorderRadius, FontSizes, Layout, Spacing, Typography, scaleFont, scaleLineHeight} from '../../constants';
import {OFFICE} from '../../content/about';
import terms from '../../content/appTerms.json';
import {useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {InfoScreen, RichText, useMuted} from './blocks';
import {Banner, DetailPoint, Details, Heading, Help, openLink, s, usePanelColors} from './InfoPanels';

const icons = [Wallet, Briefcase, Pin, Shield, Users, Document, Chat, Verified, Bank];
const previewCount = 7;

export function TermsScreen() {
  const {colors} = useTheme();
  const {tint, line, ink} = usePanelColors();
  const muted = useMuted();
  const [more, setMore] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const restoreToggle = useRef(false);
  const reduceMotion = useReducedMotion();
  const paragraph = [s.paragraph, {color: ink}];

  return (
    <InfoScreen title="नियम और शर्तें" scrollRef={scroll}>
      <Banner title="ऐप इस्तेमाल करने की शर्तें" text="रजिस्टर या लॉगिन करके आप इनसे सहमत होती हैं।"
        image={training} updated={terms.updated} />
      <View style={[styles.highlight, {backgroundColor: tint}]}>
        <Wallet width={scaleFont(30)} height={scaleFont(30)} fill={colors.iconBlue} />
        <View style={s.flex}>
          <Text style={[s.headline, {color: colors.text}]}>नौकरी के लिए कोई पैसा नहीं</Text>
          <Text style={[s.small, {color: ink}]}>कोई पैसे मांगे, तो न दें और हमें बताएं।</Text>
        </View>
      </View>
      <Heading>मुख्य बातें</Heading>
      <View style={[styles.summary, {backgroundColor: tint}]}>
        {terms.summary.map((text, index) => {
          const Icon = icons[index];
          return (
            <View key={text} style={[styles.row, index > 0 && {borderTopWidth: 1, borderColor: line}]}>
              <Icon width={scaleFont(20)} height={scaleFont(20)} color={colors.iconBlue}
                fill={Icon === Chat ? 'none' : colors.iconBlue} style={styles.icon} />
              <Text style={[styles.summaryText, {color: ink}]}>{text}</Text>
            </View>
          );
        })}
      </View>
      <Heading>पूरी शर्तें</Heading>
      <View style={[s.list, {backgroundColor: tint}]}>
        <Details title="परिचय" first reduceMotion={reduceMotion}>
          {terms.intro.map(text => <RichText key={text} text={text} style={paragraph} />)}
        </Details>
        {terms.sections.slice(0, more ? undefined : previewCount).map(section => (
          <Details key={section.title} title={section.title} reduceMotion={reduceMotion}>
            {section.blocks.map((block, index) => (
              <React.Fragment key={index}>
                {!!block.t && <RichText text={block.t} style={paragraph} />}
                {block.ul?.map(item => (
                  <DetailPoint key={item}><RichText text={item} style={paragraph} /></DetailPoint>
                ))}
              </React.Fragment>
            ))}
          </Details>
        ))}
      </View>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded: more}} style={styles.more}
        onLayout={({nativeEvent: {layout}}) => {
          if (more || !restoreToggle.current) return;
          restoreToggle.current = false;
          scroll.current?.scrollTo({y: Math.max(0, layout.y - Spacing.xl), animated: !reduceMotion});
        }}
        onPress={() => {
          restoreToggle.current = more;
          setMore(!more);
        }}>
        <Text style={[Typography.notoSubheading5, {color: colors.textBlue}]}>{more ? 'View less' : 'View more'}</Text>
        <View style={more && s.flipped}><Glyph name="chevron" color={colors.iconBlue} size={12} /></View>
      </TouchableOpacity>
      <Text style={[s.note, {color: muted}]}>
        कोई सवाल हो तो <Text accessibilityRole="link" style={{color: colors.textBlue}}
          onPress={() => openLink(OFFICE.phone)}>{OFFICE.phoneText}</Text> पर कॉल करें या <Text accessibilityRole="link"
          style={{color: colors.textBlue}} onPress={() => openLink(`mailto:${OFFICE.email}`)}>{OFFICE.email}</Text> पर लिखें।{'\n'}
        Insurgics Health Solution Private Limited (MOMKIDCARE®), {OFFICE.address}
      </Text>
      <Help />
    </InfoScreen>
  );
}

const styles = StyleSheet.create({
  highlight: {flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md,
    marginTop: Layout.contentGap, borderRadius: BorderRadius.xl},
  summary: {borderRadius: BorderRadius.xl, paddingHorizontal: Spacing.md, paddingVertical: scaleFont(6)},
  row: {flexDirection: 'row', alignItems: 'flex-start', gap: scaleFont(12), marginLeft: scaleFont(32), paddingVertical: scaleFont(11)},
  icon: {marginLeft: -scaleFont(32), marginTop: 2},
  summaryText: {...Typography.body, fontSize: FontSizes.input2, lineHeight: scaleLineHeight(22), flex: 1},
  more: {alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 44},
});
