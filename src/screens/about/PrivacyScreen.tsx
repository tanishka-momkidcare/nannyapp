import React from 'react';
import {Linking, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTheme} from '../../context';
import {FontSizes, Spacing, Typography} from '../../constants';
import {OFFICE} from '../../content/about';
import {PRIVACY_INTRO, PRIVACY_SECTIONS} from '../../content/privacy';
import type {AppStackParamList} from '../../navigation/types';
import {Bullet, Card, InfoScreen, LinkRow, SectionTitle, useMuted} from './blocks';

export function PrivacyScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const {colors} = useTheme();
  const muted = useMuted();

  return (
    <InfoScreen title="प्राइवेसी पॉलिसी">
      <Card>
        <Text accessibilityRole="header" style={[styles.title, {color: colors.text}]}>{PRIVACY_INTRO.title}</Text>
        <Text style={[styles.body, {color: muted}]}>{PRIVACY_INTRO.text}</Text>
        <Text style={[styles.note, {color: colors.primary}]}>{PRIVACY_INTRO.note}</Text>
      </Card>

      {PRIVACY_SECTIONS.map(section => (
        <View key={section.title}>
          <SectionTitle>{section.title}</SectionTitle>
          <Card>
            {section.points.map(point => (
              <Bullet key={point.text} title={point.title} text={point.text} note={point.ref} />
            ))}
          </Card>
        </View>
      ))}

      <SectionTitle>आपके विकल्प</SectionTitle>
      <Card>
        <LinkRow
          title="ऐप अनुमतियां"
          sub="लोकेशन, कैमरा और नोटिफिकेशन फ़ोन की सेटिंग्स में"
          onPress={() => Linking.openSettings()}
        />
        <LinkRow title="पूरा अनुबंध पढ़ें" sub="नियम और शर्तें" onPress={() => navigation.navigate('Terms')} />
      </Card>

      <SectionTitle>संपर्क करें</SectionTitle>
      <Card style={styles.contact}>
        <LinkRow title="कस्टमर केयर" sub={OFFICE.phoneText} onPress={() => Linking.openURL(OFFICE.phone)} />
        <LinkRow title="वेबसाइट" sub={OFFICE.webText} onPress={() => Linking.openURL(OFFICE.web)} />
        <LinkRow title="Insurgics Health Solution Pvt. Ltd." sub={OFFICE.address} />
      </Card>
    </InfoScreen>
  );
}

const styles = StyleSheet.create({
  title: {...Typography.bodyBold, fontSize: FontSizes.subtitle2},
  body: {...Typography.body},
  note: {...Typography.caption},
  contact: {gap: Spacing.xs},
});
