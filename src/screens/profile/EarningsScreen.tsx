import React, {useCallback, useState} from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Ionicons from 'react-native-vector-icons/Ionicons';
import BankIcon from '../../assets/icons/bank.svg';
import GiftIcon from '../../assets/icons/giftBlue.svg';
import WalletIcon from '../../assets/icons/wallet.svg';
import {FaqItem} from '../../components/FaqItem';
import {Glyph} from '../../components/Glyph';
import {BorderRadius, Layout, Spacing, Typography, scaleFont} from '../../constants';
import {useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import type {AppStackParamList} from '../../navigation/types';
import {listBankAccounts} from '../../services/bankApi';
import {Card, InfoScreen, SectionTitle, useMuted} from '../about/blocks';

const types = ['सभी', 'सैलरी', 'रेफरल बोनस'];
const steps = [
  {icon: 'shield-checkmark-outline', title: 'पहला महीना', note: 'Momkidcare से'},
  {icon: 'people-outline', title: 'दूसरे महीने से', note: 'परिवार से सीधे'},
  {icon: 'checkmark-circle-outline', title: 'पुष्टि करें', note: 'पैसे मिलते ही'},
];
const questions = [
  {q: 'मुझे सैलरी कैसे और कब मिलेगी?', a: 'पहले महीने की सैलरी Momkidcare के माध्यम से आपके बैंक खाते में आती है। दूसरे महीने से परिवार आपको सीधे भुगतान करता है।'},
  {q: 'परिवार से मिली सैलरी की पुष्टि क्यों करनी है?', a: 'आपकी पुष्टि से हमें पता चलता है कि आपको पूरी सैलरी समय पर मिल रही है।'},
  {q: 'छुट्टी लेने पर सैलरी कैसे कटती है?', a: 'छुट्टी के नियम जॉब शुरू होने से पहले परिवार के साथ तय होते हैं। तय छुट्टियों से ज़्यादा छुट्टी लेने पर उन दिनों की सैलरी कट सकती है।'},
  {q: 'रेफरल बोनस कब मिलता है?', a: 'आपकी सहेली के हमारे साथ कम से कम 1 महीने की जॉब पूरी करने के बाद बोनस आपके मुख्य बैंक खाते में आता है।'},
];

function recentMonths() {
  const today = new Intl.DateTimeFormat('en-IN', {timeZone: 'Asia/Kolkata', month: 'numeric', year: 'numeric'}).formatToParts(new Date());
  const year = Number(today.find(part => part.type === 'year')?.value);
  const month = Number(today.find(part => part.type === 'month')?.value);
  const formatter = new Intl.DateTimeFormat('hi-IN', {month: 'long'});
  return Array.from({length: 6}, (_, index) => {
    const date = new Date(year, month - 6 + index, 1);
    const name = formatter.format(date);
    return {name, label: `${name} ${date.getFullYear()}`};
  });
}

function PaymentAccount() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const {colors} = useTheme();
  const muted = useMuted();
  const [label, setLabel] = useState('');
  useFocusEffect(useCallback(() => {
    let active = true;
    setLabel('खाते की जानकारी लोड हो रही है…');
    listBankAccounts().then(accounts => {
      if (!active) return;
      const primary = accounts.find(item => item.isPrimary);
      if (primary) {
        setLabel([primary.bankName, primary.maskedAccountNumber].filter(Boolean).join(' · '));
      } else {
        setLabel(accounts.length ? 'मुख्य खाता चुनें' : 'बैंक खाता जोड़ें');
      }
    }).catch((error: Error) => {
      if (active) setLabel(error.message);
    });
    return () => { active = false; };
  }, []));

  return (
    <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate('BankAccount', undefined, {pop: true})}>
      <Card style={[styles.row, styles.block]}>
        <View style={styles.bankIcon}>
          <BankIcon width={scaleFont(20)} height={scaleFont(20)} fill="#FFFFFF" />
        </View>
        <View style={styles.flex}>
          <Text style={[Typography.notoSubheading5, {color: muted}]}>भुगतान खाता</Text>
          <Text style={[Typography.notoHeading5, {color: colors.text}]}>{label}</Text>
        </View>
        <Glyph name="next" size={16} color={muted} />
      </Card>
    </TouchableOpacity>
  );
}

export function EarningsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const {colors, isDark} = useTheme();
  const muted = useMuted();
  const reduceMotion = useReducedMotion();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [type, setType] = useState(types[0]);
  const [month, setMonth] = useState<string | null>(null);
  const months = recentMonths();
  const green = isDark ? '#78DBA7' : '#19764C';
  const mint = isDark ? '#193D32' : '#EAF8F0';
  const filtered = month !== null || type !== types[0];

  return (
    <InfoScreen title="मेरी कमाई">
      <LinearGradient useAngle angle={130} colors={['#1F8A5B', '#2EA56F', '#45BE86']} locations={[0, 0.55, 1]} style={styles.hero}>
        <View style={styles.glow} />
        <View style={styles.row}>
          <Text style={[styles.flex, styles.white]}>कुल कमाई</Text>
          <WalletIcon width={Spacing.lg} height={Spacing.lg} fill="#FFFFFF" />
        </View>
        <Text style={styles.amount}>—</Text>
        <Text style={styles.hint}>कमाई की जानकारी अभी उपलब्ध नहीं है।</Text>
        <View style={[styles.row, styles.block]}>
          {[`पिछला महीना (${months[4].name})`, 'अगला भुगतान'].map(title => (
            <View key={title} style={[styles.flex, styles.stat]}>
              <Text style={styles.hint}>{title}</Text>
              <Text style={styles.statAmount}>—</Text>
            </View>
          ))}
        </View>
      </LinearGradient>
      <PaymentAccount />
      <View style={[styles.row, styles.block]}>
        {steps.map(({icon, title, note}, index) => (
          <React.Fragment key={title}>
            {index > 0 && <Glyph name="next" size={12} color={muted} />}
            <View style={[styles.flex, styles.center]}>
              <View style={[styles.circle, {backgroundColor: mint}]}>
                <Ionicons name={icon} size={20} color={green} />
              </View>
              <Text style={[Typography.notoHeading6, styles.centerText, {color: colors.text}]}>{title}</Text>
              <Text style={[Typography.notoSubheading5, styles.centerText, {color: muted}]}>{note}</Text>
            </View>
          </React.Fragment>
        ))}
      </View>

      <SectionTitle>पिछले 6 महीने</SectionTitle>
      <Card>
        <Text style={[Typography.notoHeading5, {color: colors.text}]}>महीने के हिसाब से कमाई</Text>
        <View style={styles.chart}>
          {months.map(({name, label}) => (
            <TouchableOpacity key={label} accessibilityRole="button" accessibilityLabel={label}
              accessibilityState={{selected: month === label}} onPress={() => setMonth(month === label ? null : label)}
              style={[styles.flex, styles.center, styles.column, month === label && {backgroundColor: mint}]}>
              <Text style={[Typography.caption, {color: muted}]}>—</Text>
              <View style={[styles.track, {backgroundColor: isDark ? colors.background : '#E4EAF0'}]} />
              <Text numberOfLines={1} style={[Typography.notoSubheading5, {color: month === label ? green : muted}]}>{name}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[Typography.notoSubheading5, {color: muted}]}>हिस्ट्री देखने के लिए कोई महीना चुनें।</Text>
      </Card>

      <SectionTitle>भुगतान की हिस्ट्री</SectionTitle>
      <View style={[styles.row, styles.filters]}>
        {types.map(item => (
          <TouchableOpacity key={item} accessibilityRole="button" accessibilityState={{selected: type === item}}
            onPress={() => setType(item)} style={[styles.chip, {backgroundColor: type === item ? mint : colors.inputBackground}]}>
            <Text style={[type === item ? Typography.notoHeading5 : Typography.notoSubheading4, {color: type === item ? green : muted}]}>{item}</Text>
          </TouchableOpacity>
        ))}
        {month && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="महीने का फ़िल्टर हटाएं"
            onPress={() => setMonth(null)} style={[styles.chip, styles.row, {backgroundColor: mint}]}>
            <Text style={[Typography.notoSubheading4, {color: green}]}>{month}</Text>
            <Glyph name="close" size={14} color={green} />
          </TouchableOpacity>
        )}
      </View>
      <Card style={[styles.center, styles.block]}>
        <View style={[styles.circle, {backgroundColor: mint}]}>
          <WalletIcon width={22} height={22} fill={green} />
        </View>
        <Text style={[Typography.notoHeading4, styles.centerText, {color: colors.text}]}>अभी कोई डेटा उपलब्ध नहीं है</Text>
        <Text style={[Typography.notoSubheading4, styles.centerText, {color: muted}]}>
          {type === types[0] ? 'सैलरी और रेफरल बोनस' : type} की जानकारी यहाँ दिखेगी।
        </Text>
        {filtered && (
          <TouchableOpacity accessibilityRole="button" style={styles.reset} onPress={() => { setMonth(null); setType(types[0]); }}>
            <Text style={[Typography.notoHeading5, {color: green}]}>पूरा हिसाब देखें</Text>
          </TouchableOpacity>
        )}
      </Card>

      <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate('ReferEarn')}>
        <Card style={[styles.block, styles.row, {backgroundColor: isDark ? colors.surface : '#E9F1FF'}]}>
          <View style={styles.flex}>
            <Text style={[Typography.notoHeading5, {color: colors.text}]}>रेफर करें और बोनस कमाएं</Text>
            <Text style={[Typography.notoSubheading5, {color: muted}]}>सहेली की जॉब का एक महीना पूरा होने पर बोनस पाएं।</Text>
          </View>
          <GiftIcon width={38} height={52} />
          <Glyph name="next" size={16} color={muted} />
        </Card>
      </TouchableOpacity>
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
  block: {marginTop: Layout.contentGap},
  center: {alignItems: 'center', gap: Spacing.xs},
  centerText: {textAlign: 'center'},
  hero: {padding: Spacing.hp, marginTop: Spacing.sm, borderRadius: BorderRadius.xl, overflow: 'hidden'},
  glow: {position: 'absolute', right: -44, top: -56, width: 164, height: 164, borderRadius: 82, backgroundColor: 'rgba(255,255,255,0.1)'},
  white: {...Typography.notoHeading4, color: '#FFFFFF'},
  hint: {...Typography.notoSubheading5, color: '#FFFFFF'},
  amount: {...Typography.golosHeading1, color: '#FFFFFF'},
  statAmount: {...Typography.golosSubheading4, color: '#FFFFFF'},
  stat: {backgroundColor: 'rgba(255,255,255,0.16)', padding: Spacing.sm, borderRadius: BorderRadius.md},
  bankIcon: {width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#202638'},
  circle: {width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center'},
  chart: {flexDirection: 'row', marginVertical: Spacing.sm, marginHorizontal: -Spacing.sm},
  column: {borderRadius: BorderRadius.sm, paddingVertical: Spacing.sm},
  track: {width: scaleFont(22), height: scaleFont(96), borderRadius: 6},
  filters: {flexWrap: 'wrap'},
  chip: {borderRadius: BorderRadius.pill, paddingHorizontal: Layout.itemGap, paddingVertical: Spacing.sm},
  reset: {minHeight: 44, justifyContent: 'center'},
});
