import React, {useState} from 'react';
import {Alert, Image, Linking, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Ionicons from 'react-native-vector-icons/Ionicons';
import doctor from '../../assets/insuranceDoctor.webp';
import {FaqItem} from '../../components/FaqItem';
import {Glyph} from '../../components/Glyph';
import {BorderRadius, Layout, Spacing, Typography, scaleFont} from '../../constants';
import {useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {TermsSheet} from '../profile/ReferSheets';
import {Bullet, Card, InfoScreen, RichText, SectionTitle, useMuted} from './blocks';

const support = [
  {icon: 'call-outline', title: 'Customer Helpline', text: '74004 22200 / (022) 4890 3009', url: 'tel:+917400422200'},
  {icon: 'logo-whatsapp', title: 'WhatsApp Support', text: '+91 74004 22200', url: 'https://wa.me/917400422200'},
  {icon: 'mail-outline', title: 'Email', text: 'healthcare@indusindinsurance.com', url: 'mailto:healthcare@indusindinsurance.com'},
];

const terms = [
  'यह चिकित्सा बीमा (Health Insurance) Momkidcare द्वारा नहीं, बल्कि हमारी थर्ड-पार्टी पार्टनर इंश्योरेंस कंपनी द्वारा प्रदान किया जाता है।',
  'Momkidcare केवल एक सुविधा प्रदाता (Facilitator) है। किसी भी क्लेम की मंज़ूरी, भुगतान या अस्वीकृति का पूरा अधिकार और ज़िम्मेदारी केवल इंश्योरेंस कंपनी के पास है।',
  'अस्पताल में भर्ती होने पर या क्लेम से जुड़ी किसी भी प्रक्रिया के लिए आपको सीधे इंश्योरेंस कंपनी के हेल्पलाइन नंबर पर संपर्क करना होगा, Momkidcare पर नहीं।',
  'बीमा कवर, कैशलेस नेटवर्क अस्पताल और अन्य लाभ इंश्योरेंस कंपनी की पॉलिसी के नियमों और शर्तों के अधीन हैं।',
  'इस बीमा सुविधा का लाभ उठाने के लिए आपका Momkidcare के साथ सक्रिय (Active) रूप से काम करते रहना आवश्यक है।',
  'दस्तावेज़ों में किसी भी तरह की गलत जानकारी पाए जाने पर इंश्योरेंस कंपनी क्लेम रद्द कर सकती है, जिसकी ज़िम्मेदारी Momkidcare की नहीं होगी।',
];

const questions = [
  {q: 'यह बीमा कौन प्रदान करता है?', a: 'यह बीमा हमारी थर्ड-पार्टी पार्टनर इंश्योरेंस कंपनी द्वारा प्रदान किया जाता है। Momkidcare केवल एक सुविधा प्रदाता है।'},
  {q: 'मेडिकल क्लेम कैसे करें?', a: 'ऊपर दिए गए हेल्पलाइन या व्हाट्सऐप नंबर पर इंश्योरेंस कंपनी से सीधे संपर्क करें और अपना हेल्थ कार्ड दिखाएं।'},
  {q: 'क्या मुझे क्लेम के लिए Momkidcare को कॉल करना चाहिए?', a: 'नहीं, क्लेम से जुड़ी किसी भी प्रक्रिया के लिए सीधे इंश्योरेंस कंपनी के हेल्पलाइन नंबर पर संपर्क करें।'},
  {q: 'बीमा ई-कार्ड कैसे मिलेगा?', a: 'बीमा ई-कार्ड डाउनलोड करने की सुविधा जल्द आ रही है। तब तक सहायता के लिए ऊपर दिए गए हेल्पलाइन नंबर पर इंश्योरेंस कंपनी से संपर्क करें।'},
];

export function InsuranceScreen() {
  const {colors, isDark} = useTheme();
  const muted = useMuted();
  const reduceMotion = useReducedMotion();
  const [showTerms, setShowTerms] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(questions.length - 1);
  const amber = isDark ? '#FFD483' : '#855306';
  const notice = {backgroundColor: isDark ? '#382D1B' : '#FEF5E1'};

  return (
    <InfoScreen title="चिकित्सा बीमा">
      <View style={styles.hero}>
        <View style={styles.intro}>
          <Text style={[Typography.notoHeading4, {color: colors.text}]}>स्वास्थ्य सुरक्षा <Text style={Typography.golosSubheading4}>(Health Cover)</Text></Text>
          <Text style={[Typography.notoSubheading5, {color: muted}]}>
            यह चिकित्सा बीमा आपको अप्रत्याशित मेडिकल खर्चों से सुरक्षित रखता है।
          </Text>
        </View>
        <Image accessible={false} source={doctor} resizeMode="contain" style={styles.doctor} />
      </View>
      <LinearGradient useAngle angle={130} colors={['#2B4596', '#3A5DBA', '#4471D7']} style={styles.cover}>
        <View style={styles.row}>
          <Text style={[styles.flex, styles.brand]}>Health Care</Text>
          <Ionicons name="shield-checkmark-outline" size={scaleFont(26)} color="#FFFFFF" />
        </View>
        <View>
          <Text style={styles.white}>बीमा कवरेज</Text>
          <Text style={styles.hint}>अपने कवर की जानकारी के लिए इंश्योरेंस कंपनी से संपर्क करें।</Text>
        </View>
      </LinearGradient>
      <TouchableOpacity accessibilityRole="button" style={styles.terms} onPress={() => setShowTerms(true)}>
        <Text style={[Typography.notoSubheading5, {color: colors.primary}]}>* बीमा नियम और शर्तें पढ़ें (T&amp;C Apply)</Text>
      </TouchableOpacity>
      <TermsSheet visible={showTerms} onClose={() => setShowTerms(false)} terms={terms} subtitle="Insurance T&C" />

      <SectionTitle>Health insurance card</SectionTitle>
      <Card style={styles.row}>
        <Ionicons name="medkit-outline" color={colors.primary} size={scaleFont(22)} />
        <Text style={[styles.flex, Typography.notoSubheading4, {color: colors.text}]}>अपना बीमा ई-कार्ड</Text>
        <View style={[styles.pill, notice]}>
          <Glyph name="clock" size={scaleFont(13)} color={amber} />
          <Text style={[Typography.notoSubheading5, {color: amber}]}>जल्द आ रहा है</Text>
        </View>
      </Card>

      <SectionTitle>संपर्क और सहायता (SUPPORT)</SectionTitle>
      <Card style={[styles.warning, notice]}>
        <Glyph name="warning" size={scaleFont(18)} color={amber} />
        <RichText style={[styles.flex, styles.noticeText, {color: amber}]}
          text="**ध्यान दें:** नीचे दिए गए नंबर हमारी पार्टनर **इंश्योरेंस कंपनी** के हैं। किसी भी क्लेम या सहायता के लिए उनसे सीधे संपर्क करें।" />
      </Card>
      <Card style={styles.contacts}>
        {support.map(({icon, title, text, url}, index) => (
          <TouchableOpacity key={title} accessibilityRole="link"
            onPress={() => Linking.openURL(url).catch(() => Alert.alert('संपर्क नहीं हो पाया।', text))}
            style={[styles.row, styles.contact, index > 0 && {borderTopWidth: 1, borderTopColor: colors.border}]}>
            <Ionicons name={icon} size={scaleFont(19)} color={colors.primary} />
            <View style={[styles.separator, {backgroundColor: colors.border}]} />
            <View style={styles.flex}>
              <Text style={[styles.contactTitle, {color: colors.text}]}>{title}</Text>
              <Text style={[styles.contactValue, {color: muted}]}>{text}</Text>
            </View>
            <Glyph name="next" size={scaleFont(14)} color={muted} />
          </TouchableOpacity>
        ))}
      </Card>

      <SectionTitle>महत्वपूर्ण जानकारी</SectionTitle>
      <Card>
        <Bullet text="अस्पताल में भर्ती होने पर तुरंत Health Care को सूचित करना अनिवार्य है।" />
        <Bullet text="नेटवर्क अस्पताल में कैशलेस सुविधा के लिए अपना हेल्थ कार्ड और फोटो आईडी (Photo ID) डेस्क पर दिखाएं।" />
      </Card>
      <SectionTitle>अक्सर पूछे जाने वाले प्रश्न</SectionTitle>
      {questions.map((item, index) => (
        <FaqItem key={item.q} item={item} isExpanded={openFaq === index} reduceMotion={reduceMotion}
          onToggle={() => setOpenFaq(current => current === index ? null : index)} />
      ))}
    </InfoScreen>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  row: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm},
  hero: {marginTop: Spacing.sm, minHeight: scaleFont(132), justifyContent: 'center', overflow: 'hidden'},
  intro: {paddingLeft: Spacing.sm, paddingRight: scaleFont(135), paddingBottom: Spacing.md, gap: Spacing.xs},
  doctor: {position: 'absolute', bottom: 0, right: -scaleFont(26), width: scaleFont(198), height: scaleFont(132)},
  cover: {borderRadius: BorderRadius.xl, minHeight: scaleFont(155), padding: Spacing.hp, justifyContent: 'space-between', gap: Layout.contentGap},
  brand: {...Typography.golosSubheading4, color: '#FFFFFF'},
  white: {...Typography.notoHeading4, color: '#FFFFFF'},
  hint: {...Typography.notoSubheading5, color: '#E5EDFF', marginTop: Spacing.xs},
  terms: {minHeight: 44, alignItems: 'center', justifyContent: 'center'},
  pill: {flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, borderRadius: BorderRadius.pill, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs},
  noticeText: {...Typography.caption, fontFamily: 'NotoSansDevanagari-Regular'},
  warning: {flexDirection: 'row', marginBottom: Layout.contentGap},
  contacts: {gap: 0, paddingVertical: Spacing.xs},
  contact: {paddingVertical: Layout.itemGap},
  contactTitle: {...Typography.bodyBold, fontFamily: 'GolosText-SemiBold'},
  contactValue: {...Typography.caption, fontFamily: 'GolosText-Regular', marginTop: Spacing.xs},
  separator: {width: 1, height: scaleFont(30)},
});
