import React from 'react';
import {Image, Linking, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTheme} from '../../context';
import {BorderRadius, FontSizes, Spacing, Typography, scaleFont} from '../../constants';
import {MKCLogo} from '../../assets/images/MKCLogo';
import type {AppStackParamList} from '../../navigation/types';
import {
  AGGREGATOR_NOTE,
  BADGES,
  CONDUCT,
  HOW,
  INTRO,
  MISSION,
  OFFICE,
  SERVICES,
  STATS,
  VISION,
} from '../../content/about';
import aboutHero from '../../assets/aboutHero.webp';
import japaIcon from '../../assets/JapaIcon.webp';
import nannyIcon from '../../assets/nannyIcon.webp';
import babySitterIcon from '../../assets/babySitterIcon.webp';
import babyMaidIcon from '../../assets/babyMaidIcon.webp';
import {Bullet, Card, InfoScreen, LinkRow, SectionTitle, useMuted} from './blocks';

const SERVICE_ICONS = {japa: japaIcon, nanny: nannyIcon, babysitter: babySitterIcon, babymaid: babyMaidIcon};

export function AboutScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const {colors, isDark} = useTheme();
  const muted = useMuted();
  const tab = (screen: 'Jobs' | 'Course' | 'IDCard') => navigation.popTo('MainTabs', {screen});
  const open = (url: string) => () => {
    Linking.openURL(url).catch(error => console.warn('Could not open the link:', error));
  };

  return (
    <InfoScreen title="Momkidcare के बारे में">
      <View style={[styles.hero, {backgroundColor: isDark ? colors.surface : '#EFF5FD'}]}>
        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={[styles.heroTitle, {color: colors.text}]}>
            स्वस्थ मातृत्व में आपका साथी
          </Text>
          <Text style={[styles.body, {color: muted}]}>माँ और बच्चे की देखभाल का भरोसेमंद प्लेटफ़ॉर्म।</Text>
          <Text style={[styles.pill, {color: colors.primary, backgroundColor: colors.iconCircleBackground}]}>
            महिलाओं के लिए, महिलाओं द्वारा
          </Text>
        </View>
        <Image source={aboutHero} resizeMode="contain" accessible={false} style={styles.heroImage} />
      </View>

      <View style={styles.stats}>
        {STATS.map(stat => (
          <Card key={stat.label} style={styles.stat}>
            <Text style={[styles.statValue, {color: colors.primary}]}>{stat.value}</Text>
            <Text style={[styles.small, {color: muted}]}>{stat.label}</Text>
          </Card>
        ))}
      </View>

      <SectionTitle>हम कौन हैं</SectionTitle>
      <Card>
        <Text style={[styles.body, {color: colors.text}]}>{INTRO}</Text>
        <Bullet mark="do" title="हमारा विज़न" text={VISION} />
        <Bullet mark="do" title="हमारा मिशन" text={MISSION} />
      </Card>

      <SectionTitle>हमारी सेवाएं</SectionTitle>
      <View style={styles.list}>
        {SERVICES.map(service => (
          <Card key={service.key} style={styles.service}>
            <Image source={SERVICE_ICONS[service.key]} resizeMode="contain" accessible={false} style={styles.serviceIcon} />
            <View style={styles.flex}>
              <Text style={[styles.bold, {color: colors.text}]}>{service.name}</Text>
              <Text style={[styles.small, {color: colors.primary}]}>{service.age}</Text>
              <Text style={[styles.small, {color: muted}]}>{service.about}</Text>
            </View>
          </Card>
        ))}
      </View>

      <SectionTitle>Momkidcare के साथ काम क्यों करें?</SectionTitle>
      <Card>
        <LinkRow title="ट्रेनिंग और प्रमाणपत्र" sub="वीडियो कोर्स, स्टेज टेस्ट और प्रमाणपत्र" onPress={() => tab('Course')} />
        <LinkRow title="वेरिफाइड परिवारों की नौकरियां" sub="हर नौकरी की पूरी जानकारी और सैलरी पहले से" onPress={() => tab('Jobs')} />
        <LinkRow title="समय पर भुगतान" sub="पहले महीने की सैलरी सीधे बैंक खाते में" onPress={() => navigation.navigate('BankAccount')} />
        <LinkRow title="चिकित्सा बीमा" sub="अचानक आए मेडिकल खर्चों से सुरक्षा" onPress={() => navigation.navigate('Insurance')} />
        <LinkRow title="पहचान और सम्मान" sub="Momkidcare का आईडी कार्ड, आपके काम की पहचान" onPress={() => tab('IDCard')} />
        <LinkRow title="रेफरल बोनस" sub="सहेली को जोड़ें, ₹1000 तक बोनस पाएं" onPress={() => navigation.navigate('ReferEarn')} />
      </Card>

      <SectionTitle>Momkidcare कैसे काम करता है?</SectionTitle>
      <Card>
        {HOW.map(([title, text], index) => (
          <Bullet key={title} title={`${index + 1}. ${title}`} text={text} />
        ))}
        <Text style={[styles.small, {color: muted}]}>{AGGREGATOR_NOTE}</Text>
      </Card>

      <SectionTitle>पहचान और उपलब्धियां</SectionTitle>
      <Card>
        {BADGES.map(badge => (
          <Bullet key={badge.title} title={badge.title} text={badge.text} note={badge.when} />
        ))}
      </Card>

      <SectionTitle>सुरक्षा और आचार संहिता</SectionTitle>
      <View style={styles.list}>
        {CONDUCT.map(group => (
          <Card key={group.title}>
            <Text style={[styles.bold, {color: colors.text}]}>{group.title}</Text>
            {group.items.map(([allowed, text]) => (
              <Bullet key={text} mark={allowed ? 'do' : 'dont'} text={text} />
            ))}
          </Card>
        ))}
      </View>

      <SectionTitle>नीतियां और शर्तें</SectionTitle>
      <Card>
        <LinkRow title="नियम और शर्तें" sub="सेवा प्रदाता अनुबंध की सभी धाराएं" onPress={() => navigation.navigate('Terms')} />
        <LinkRow title="प्राइवेसी पॉलिसी" sub="आपकी जानकारी कैसे इस्तेमाल और सुरक्षित होती है" onPress={() => navigation.navigate('Privacy')} />
      </Card>

      <SectionTitle>संपर्क करें</SectionTitle>
      <Card>
        <LinkRow title="कस्टमर केयर" sub={OFFICE.phoneText} onPress={open(OFFICE.phone)} />
        <LinkRow title="व्हाट्सऐप" sub={OFFICE.whatsappText} onPress={open(OFFICE.whatsapp)} />
        <LinkRow title="वेबसाइट" sub={OFFICE.webText} onPress={open(OFFICE.web)} />
        <LinkRow title="ऑफ़िस" sub={OFFICE.address} onPress={open(OFFICE.map)} />
      </Card>

      <View style={styles.foot}>
        <MKCLogo width={98} height={41} />
        <Text style={[styles.small, {color: muted}]}>Momkidcare नैनी ऐप</Text>
        <Text style={[styles.small, {color: muted}]}>© {new Date().getFullYear()} Insurgics Health Solution Pvt. Ltd.</Text>
      </View>
    </InfoScreen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  body: {...Typography.body},
  bold: {...Typography.bodyBold},
  small: {...Typography.caption},
  hero: {flexDirection: 'row', alignItems: 'flex-end', borderRadius: BorderRadius.xl, overflow: 'hidden'},
  heroCopy: {flex: 1, padding: Spacing.md, gap: Spacing.sm},
  heroTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle2},
  pill: {...Typography.caption, fontWeight: '700', alignSelf: 'flex-start', paddingHorizontal: scaleFont(8), paddingVertical: scaleFont(3), borderRadius: 4},
  heroImage: {width: scaleFont(120), height: scaleFont(150)},
  stats: {flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md},
  stat: {flex: 1, alignItems: 'center', paddingHorizontal: scaleFont(6), gap: scaleFont(2)},
  statValue: {...Typography.h3},
  list: {gap: scaleFont(12)},
  service: {flexDirection: 'row', gap: Spacing.md},
  serviceIcon: {width: scaleFont(48), height: scaleFont(48)},
  foot: {alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.xl},
});
