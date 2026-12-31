import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Image,
  LayoutChangeEvent,
  Linking,
  PermissionsAndroid,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import { BlurView } from '@react-native-community/blur';
import Svg, { Path, Circle } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth, useTheme } from '../../context';
import { useTabBarVisibility } from '../../context/TabBarVisibilityContext';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { AppStackParamList } from '../../navigation/types';
import { FontSizes, Spacing, Layout, BorderRadius, scaleFont, scaleLineHeight, Typography } from '../../constants';
import { ProfilePhoto } from '../../components/ProfilePhoto';
import type { VendorHomeData } from '../../services/authApi';
import { fetchReferralHistory } from '../../services/referralApi';
import { MKCLogo } from '../../assets/images/MKCLogo';
import { MKCLogoIconBlue } from '../../assets/images/MKCLogoIconBlue';
import { BlurEllipse, SoftCircle } from '../../components';
import { JobApplicationSheet } from '../../components/JobApplicationSheet';
import { ApplicationLocation } from './ApplicationLocation';
import { Breathe, Reveal } from '../../components/Motion';
import { FaqItem } from '../../components/FaqItem';
import { Glyph } from '../../components/Glyph';
import type { JobCategoryInfo } from '../../components/JobApplicationSheet';
import { LoginScreenBottomIcon } from '../../assets/images/LoginScreenBottomIcon';
import ProfileIcon from '../../assets/icons/profileTab.svg';
import WaveLine from '../../assets/waveLineIcon.svg';
import WalletIcon from '../../assets/walletIconRed.svg';
import actionCaregiver from '../../assets/actionCaregiver.webp';
import { SupportBanner } from '../../components/SupportBanner';
import { LoopCarousel } from '../../components/LoopCarousel';
import insuranceMother from '../../assets/insuranceMother.webp';
import GiftPop from '../../assets/giftPop.svg';
import japaIcon from '../../assets/JapaIcon.webp';
import nannyIcon from '../../assets/nannyIcon.webp';
import babySitterIcon from '../../assets/babySitterIcon.webp';
import babyMaidIcon from '../../assets/babyMaidIcon.webp';
import mbmIcon from '../../assets/mbmIcon.webp';
import momWithBabyBg from '../../assets/joyful-mother-with-baby.webp';
import whyBlurred from '../../assets/whyBlurred.webp';
import pencilImage from '../../assets/pencilImage.webp';

const { width: SW } = Dimensions.get('window');
const SECTION_GAP = Layout.sectionGap;
const SECTION_CONTENT_GAP = Layout.contentGap;
const HP = Spacing.lg;
const LOCATION_ROW_MIN_HEIGHT = 44;
const ACTION_GLOW_OVERHANG = LOCATION_ROW_MIN_HEIGHT + Spacing.xl;
const CARD_WIDTH = Math.round(SW * 300 / 390);
// Action cards line up with the Job categories block.
const ACTION_INSET = HP;
const ACTION_CARD_WIDTH = SW - 2 * HP;
const ACTION_CARD_HEIGHT = scaleFont(176);
const ACTION_IMAGE_WIDTH = Math.round(ACTION_CARD_WIDTH * 0.46);
const ACTION_IMAGE_OVERHANG = Spacing.xxl;
const ACTION_IMAGE_HEIGHT = ACTION_CARD_HEIGHT + ACTION_IMAGE_OVERHANG;
const BENEFIT_GAP = scaleFont(12);
const CATEGORY_GAP = scaleFont(10);
const TAB_BAR_CLEARANCE = Spacing.tabBarSpace + SECTION_CONTENT_GAP;
// How far down the glass the blurred portrait reaches (XD: about 72pt).
const WHY_BLUR_DEPTH = scaleFont(72);

const FAQS = [
  {
    q: 'मुझे सैलरी कैसे और कब मिलेगी?',
    a: 'पहले महीने की सैलरी आपको हमारे माध्यम से आपके बैंक अकाउंट में ट्रांसफर की जाएगी। इसके बाद, दूसरे महीने से आपकी सैलरी सीधे क्लाइंट द्वारा दी जाएगी, जो बैंक ट्रांसफर या कैश के रूप में हो सकती है।',
  },
  {
    q: 'क्या मैं पार्ट-टाइम काम कर सकती हूँ?',
    a: 'हाँ, आप पार्ट-टाइम काम कर सकती हैं। हमारे पास 8 घंटे, 10 घंटे और 24 घंटे (फुल-टाइम/लाइव-इन) काम के विकल्प उपलब्ध हैं। इसके अलावा, मदर-बेबी मसाज के लिए 2 घंटे का काम भी उपलब्ध है। आप अपनी सुविधा और अनुभव के अनुसार इनमें से कोई भी विकल्प चुन सकती हैं।',
  },
  {
    q: 'क्या मुझे अपने आसपास काम मिलेगा?',
    a: 'हाँ, आपको अपने आसपास काम मिल सकता है। यदि आप 24 घंटे (लाइव-इन) काम चाहती हैं, तो 1–2 दिनों में काम मिल सकता है। यदि आप 10 घंटे का काम 5–6 किमी के अंदर करना चाहती हैं, तो 2–3 दिनों में काम दिलाने की कोशिश की जाती है। बेहतर रिजल्ट के लिए लोकेशन और उपलब्धता थोड़ी फ्लेक्सिबल रखें।',
  },
  {
    q: 'अगर मुझे जॉब पसंद न आए या कोई इमरजेंसी की स्थिति बन जाए तो मुझे क्या करना चाहिए?',
    a: 'अगर जॉब पसंद न आए या क्लाइंट के साथ कोई समस्या हो, तो चिंता न करें। जॉब शुरू होने से पहले इंटरव्यू कराया जाता है ताकि दोनों एक-दूसरे को समझ सकें। जॉब के दौरान कोई समस्या आने पर आप तुरंत Momkidcare टीम से संपर्क कर सकती हैं। किसी भी इमरजेंसी या पारिवारिक स्थिति में हम आपकी पूरी मदद करते हैं और सुरक्षित व सही काम दिलाने की कोशिश करते हैं।',
  },
];

type ActionCard = {
  id: string;
  title: string;
  description: string;
  cta: string;
};

const ACTION_CARDS: ActionCard[] = [
  {
    id: '1',
    title: 'अपनी KYC अपडेट करें',
    description: 'चुने हुए विशेषज्ञों के पैनल से सही\nऔर भरोसेमंद मार्गदर्शन पाएं',
    cta: 'शुरू करें',
  },
  {
    id: '2',
    title: 'प्रोफाइल पूरा करें',
    description: 'अपनी प्रोफाइल पूरी करें और\nज्यादा जॉब पाएं',
    cta: 'शुरू करें',
  },
  {
    id: '3',
    title: 'ट्रेनिंग शुरू करें',
    description: 'फ्री ट्रेनिंग लें और अपनी\nस्किल्स बढ़ाएं',
    cta: 'शुरू करें',
  },
];

const ACTION_CARDS_WITH_LOCATION: ActionCard[] = [
  ...ACTION_CARDS,
  {
    id: 'location',
    title: 'लोकेशन की अनुमति दें',
    description: 'आस-पास काम ढूँढने के लिए\nAllow location for nearby jobs',
    cta: 'अनुमति दें',
  },
];

const JOB_CATEGORIES = [
  { title: 'जापा', subtitle: 'Japa', categoryKey: 'japa', icon: japaIcon, light: '#F3F4F9', dark: '#1B2838' },
  { title: 'नैनी', subtitle: 'Nanny', categoryKey: 'nanny', icon: nannyIcon, light: '#FEF5F6', dark: '#2A1B1E' },
  { title: 'बेबीसिटर', subtitle: 'Babysitter', categoryKey: 'babysitter', icon: babySitterIcon, light: '#FDF9F0', dark: '#2A2418' },
  { title: 'बेबी मेड', subtitle: 'BabyMaid', categoryKey: 'baby-maid', icon: babyMaidIcon, light: '#E7F0F4', dark: '#1A2830' },
] as const;

const MBM_CATEGORY: JobCategoryInfo = {
  title: 'माँ-शिशु मालिश',
  subtitle: 'MBM',
  categoryKey: 'mbm',
};

const BENEFIT_SLIDES = [
  {
    id: 'insurance',
    title: 'चिकित्सा बीमा सुविधा',
    subtitle: 'आपकी सुरक्षा हमारे लिए महत्वपूर्ण है',
    desc: 'बीमा की पूरी जानकारी और क्लेम का तरीका यहाँ देखें',
    cta: 'और देखें',
    image: insuranceMother,
  },
  {
    id: 'referral',
    title: '₹1000 तक बोनस',
    subtitle: 'अपनी सहेली को काम दिलवाएं',
    desc: 'काम के प्रकार और जाँच के बाद बोनस मिल सकता है।',
    cta: 'रेफर करें',
    image: null,
  },
];

// Sliders move on by themselves, as in the reference.
const SLIDE_EVERY_MS = 3000;

/* ── Icons ── */
function MenuIcon({ color }: { color: string }) {
  return (
    <Svg pointerEvents="none" width={scaleFont(16)} height={scaleFont(14)} viewBox="0 0 16 14">
      <Path d="M1 2h14M1 7h14M1 12h14" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

function EditLocationIcon({ color }: { color: string }) {
  return (
    <Svg pointerEvents="none" width={Spacing.md} height={Spacing.md} viewBox="0 0 24 24" fill="none"
      stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <Path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z" />
    </Svg>
  );
}

function LocationIcon({ color, strokeColor }: { color: string; strokeColor: string }) {
  return (
    <Svg width={scaleFont(17)} height={scaleFont(21)} viewBox="0 0 18 22" fill={color}>
      <Path d="M9 0a9 9 0 0 0-9 9c0 4.5 3.2 7.4 7.5 12.3a2 2 0 0 0 3 0C14.8 16.4 18 13.5 18 9a9 9 0 0 0-9-9Z" />
      <Circle cx={9} cy={9} r={4.4} stroke={strokeColor} strokeWidth={1.7} />
    </Svg>
  );
}

const WHY_STATS = [
  {
    label: 'महिलाओं के लिए, महिलाओं द्वारा',
    icon: (
      <Svg width={scaleFont(21)} height={scaleFont(18)} viewBox="0 0 21 18" fill="#FFF">
        <Circle cx={7} cy={8} r={4.8} />
        <Path d="M0 18a7.5 5 0 0 1 14 0H0ZM8 2.2a5.3 5.3 0 1 1 4.6 8A6 6 0 0 0 8 2.2ZM11 13a6.4 6.4 0 0 1 10 2h-6.7A8 8 0 0 0 11 13Z" />
      </Svg>
    ),
  },
  {
    label: '100% सुरक्षित व वेरीफाइड जॉब्स',
    icon: (
      <Svg width={scaleFont(20)} height={scaleFont(20)} viewBox="0 0 20 20">
        <Path d="m10 1 2.5 6.2 6.5.5-5 4.3 1.6 6.5-5.6-3.6-5.6 3.6L6 12 1 7.7l6.5-.5Z" fill="#FFF" stroke="#FFF" strokeWidth={1.4} strokeLinejoin="round" />
      </Svg>
    ),
  },
  {
    label: '10000+ Client Served in NCR',
    icon: (
      <Svg width={scaleFont(19)} height={scaleFont(23)} viewBox="0 0 19 23" fill="#FFF">
        <Circle cx={9.5} cy={9} r={8} fill="none" stroke="#FFF" strokeWidth={1.6} />
        <Path d="M9.5 3.6 11 7.4l4 .3-3 2.6.9 4-3.4-2.2-3.4 2.2.9-4-3-2.6 4-.3ZM4.5 15 3 22l3-1.5L8 23l1.5-6ZM14.5 15 16 22l-3-1.5-2 2.5-1.5-6Z" />
      </Svg>
    ),
  },
];

function ChevronRight({ color }: { color: string }) {
  return (
    <Svg width={scaleFont(12)} height={scaleFont(16)} viewBox="0 0 12 16" fill="none">
      <Path
        d="M4 4l4 4-4 4"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function JobTypeCard({
  badgeText,
  title,
  onPress,
}: {
  badgeText: string;
  title: string;
  onPress: () => void;
}) {
  const { colors, isDark } = useTheme();
  const textColor = isDark ? colors.text : '#504D4D';
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[styles.jobTypeCard, isDark && { borderColor: colors.textBlue }]}
      activeOpacity={0.8}
      onPress={onPress}>
      <View style={[styles.jobTypeInner, isDark && { backgroundColor: colors.cardInner }]}>
        <View style={[styles.jobTypeBadge, { backgroundColor: colors.card }]}>
          <Text style={[styles.jobTypeBadgeText, { color: textColor }]}>{badgeText}{'\n'}Hrs</Text>
        </View>
        <View style={styles.jobTypeText}>
          <Text style={[styles.jobTypeTitle, { color: textColor }]}>{title}</Text>
          <Text style={[styles.jobTypeSubtitle, { color: isDark ? colors.textSecondary : textColor }]}>
            जापा / नैनी / बेबीसिटर
          </Text>
        </View>
        <View style={styles.jobTypeWaveContainer} pointerEvents="none">
          <WaveLine width={scaleFont(31)} height={scaleFont(18)} />
          <WaveLine width={scaleFont(31)} height={scaleFont(18)} style={styles.jobTypeSecondWave} />
        </View>
        <ChevronRight color={colors.textBlue} />
      </View>
    </TouchableOpacity>
  );
}

export function HomeScreen() {
  const { colors, isDark } = useTheme();
  const {
    vendorName, vendorMobile, vendorLocation: address, loadVendorHome,
    locationAccess, locationActivated, hasJobLocation, refreshLocationAccess, trackingEligible,
  } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { handleScroll, show } = useTabBarVisibility();
  const insets = useSafeAreaInsets();
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
  const [slidesPaused, setSlidesPaused] = useState(false);
  const [referralCount, setReferralCount] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();
  const [viewportHeight, setViewportHeight] = useState(0);
  const [whyTop, setWhyTop] = useState<number | null>(null);
  const scrollY = useRef(new Animated.Value(0)).current;

  const onHomeScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: true, listener: handleScroll },
  );
  const benefitsEnd = isDark ? '#1B1B1B' : '#FCF2F0';
  const whyMotion = !reduceMotion && whyTop !== null && viewportHeight > 0
    ? {
        opacity: scrollY.interpolate({
          inputRange: [whyTop - viewportHeight * 0.9, whyTop - viewportHeight * 0.55],
          outputRange: [0.85, 1],
          extrapolate: 'clamp',
        }),
        transform: [{
          translateY: scrollY.interpolate({
            inputRange: [whyTop - viewportHeight * 0.9, whyTop - viewportHeight * 0.55],
            outputRange: [12, 0],
            extrapolate: 'clamp',
          }),
        }],
      }
    : undefined;

  function onViewportLayout(event: LayoutChangeEvent) {
    setViewportHeight(event.nativeEvent.layout.height);
  }

  const toggleFaq = useCallback((index: number) => {
    setExpandedFaq(prev => (prev === index ? null : index));
  }, []);
  const reveal = { scrollY, viewportHeight, reduceMotion };
  const [homeVendor, setHomeVendor] = useState<VendorHomeData['vendor'] | null>(null);
  const [jobSheetVisible, setJobSheetVisible] = useState(false);
  const [jobSheetHours, setJobSheetHours] = useState<'24-hours' | '10-hours'>('24-hours');
  const [jobSheetCategory, setJobSheetCategory] = useState<JobCategoryInfo | undefined>(undefined);
  const mutedText = isDark ? colors.textSecondary : colors.textMuted;
  const displayName = homeVendor?.firstName || vendorName || vendorMobile;
  const vendorCategory = homeVendor?.category;
  const name = [homeVendor?.firstName?.trim(), homeVendor?.lastName?.trim()].filter(Boolean).join(' ') || vendorName?.trim();
  const phone = homeVendor?.mobile?.trim() || vendorMobile?.trim();
  const email = homeVendor?.email?.trim();
  const mbmGreen = isDark ? '#A6D9AE' : '#4F7A57';
  const avatarInitial = displayName?.charAt(0).toUpperCase();
  const canApply = locationActivated && locationAccess !== null && locationAccess !== 'none' && hasJobLocation;
  function closeApplication() {
    setJobSheetVisible(false);
    setJobSheetCategory(undefined);
  }
  const locationLabel = address || 'Location not set';
  const showLocationReminder = Platform.OS === 'android' && locationActivated && trackingEligible &&
    (locationAccess === 'foreground' || locationAccess === 'approximate');
  const actionCards = showLocationReminder ? ACTION_CARDS_WITH_LOCATION : ACTION_CARDS;
  const warningColor = isDark ? '#FFD483' : '#855306';

  const backgroundLocationNotice = 'लॉग इन रहने पर Momkidcare को आपकी लोकेशन मिलती रहती है, ऐप इस्तेमाल न करने पर भी।';

  function offerBackgroundLocation() {
    if (Number(Platform.Version) === 29) {
      Alert.alert('लोकेशन की अनुमति', backgroundLocationNotice, [
        { text: 'अभी नहीं', style: 'cancel' },
        { text: 'आगे बढ़ें (Continue)', onPress: requestBackgroundLocation },
      ]);
      return;
    }
    showLocationSettings();
  }

  async function requestBackgroundLocation() {
    try {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION);
      if (result === PermissionsAndroid.RESULTS.GRANTED) await refreshLocationAccess();
      if (result !== PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return;
    } catch {
      console.warn('[Location] Background permission request failed');
    }
    showLocationSettings();
  }

  function showLocationSettings() {
    Alert.alert(
      'हमेशा लोकेशन कैसे चालू करें?',
      `${backgroundLocationNotice}\n\n“सेटिंग्स खोलें” दबाएँ। फिर:\n\n1. अनुमतियाँ (Permissions) दबाएँ।\n2. लोकेशन (Location) दबाएँ।\n3. “हमेशा अनुमति दें” (Allow all the time) चुनें।\n4. वापस का बटन दबाकर ऐप में लौटें।`,
      [
        { text: 'अभी नहीं', style: 'cancel' },
        { text: 'सेटिंग्स खोलें', onPress: () => Linking.openSettings().catch(() => {
          Alert.alert('सेटिंग्स नहीं खुलीं', 'फ़ोन में Momkidcare के आइकन को दबाकर रखें और ऐप की जानकारी (ⓘ) खोलें।');
        }) },
      ],
    );
  }

  function openJobCategory(category: JobCategoryInfo) {
    setJobSheetCategory(category);
    setJobSheetVisible(true);
  }

  const loadHomeData = useCallback(async () => {
    try {
      const home = await loadVendorHome();
      setHomeVendor(home.vendor);
      if (__DEV__ && home.vendor.category !== null && typeof home.vendor.category !== 'string') {
        console.warn('[HomeScreen] vendor.category is missing from the home response');
      }
    } catch (error) {
      console.warn('[HomeScreen] Could not load vendor data', error instanceof Error ? error.message : 'Request failed');
    }
  }, [loadVendorHome]);

  const focused = useRef(false);
  useEffect(() => {
    let referralRequest = 0;
    const unsubscribeBlur = navigation.addListener('blur', () => {
      referralRequest++;
      focused.current = false;
      setSlidesPaused(true);
    });
    const onFocus = () => {
      if (focused.current) return;
      focused.current = true;
      setSlidesPaused(false);
      show();
      setExpandedFaq(0);
      void loadHomeData();
      const request = ++referralRequest;
      fetchReferralHistory(1, 1).then(({total}) => {
        if (request === referralRequest) setReferralCount(total);
      }).catch(() => {
        if (request !== referralRequest) return;
        setReferralCount(null);
        console.warn('[HomeScreen] Could not load referral count');
      });
    };
    const unsubscribe = navigation.addListener('focus', onFocus);
    if (navigation.isFocused()) onFocus();
    return () => {
      referralRequest++;
      unsubscribeBlur();
      unsubscribe();
    };
  }, [navigation, show, loadHomeData]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />

      <Animated.ScrollView
        testID="home-scroll"
        showsVerticalScrollIndicator={false}
        onLayout={onViewportLayout}
        onScroll={onHomeScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }}>

        <View style={styles.header}>
          <View pointerEvents="none" style={styles.logoIconOverlap}>
            <MKCLogoIconBlue width={scaleFont(120)} height={scaleFont(120)} />
          </View>
          <MKCLogo
            width={scaleFont(78)}
            height={scaleFont(34)}
            style={isDark ? styles.darkHeaderLogo : styles.headerLogo}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="प्रोफाइल और सेटिंग्स"
            style={styles.iconButton}
            activeOpacity={0.5}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            onPress={() => navigation.navigate('ProfileSettings')}>
            <MenuIcon color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* ── User Card ── */}
        <View style={styles.userCard}>
          <View style={styles.userCardTop}>
            <View style={[styles.avatar, isDark && { backgroundColor: colors.avatarBackground }]}>
              <View style={[styles.avatarCircle, { backgroundColor: colors.avatarOverlay }]}>
                <ProfilePhoto>
                  {avatarInitial ? (
                    <Text style={[styles.avatarText, { color: isDark ? colors.text : mutedText }]}>
                      {avatarInitial}
                    </Text>
                  ) : (
                    <ProfileIcon width={Spacing.lg} height={Spacing.lg} fill={mutedText} />
                  )}
                </ProfilePhoto>
              </View>
              <View style={[styles.statusDot, { borderColor: colors.background }, isDark && { backgroundColor: colors.success }]} />
            </View>
            <View style={styles.userInfo}>
              <Text style={[styles.greeting, { color: colors.text }]}>
                {displayName ? `नमस्ते, ${displayName}!` : 'नमस्ते!'}
              </Text>
              {!!vendorCategory && (
                <Text style={[styles.statusText, { color: mutedText }]}>
                  स्टेटस: <Text style={styles.statusValue}>{vendorCategory}</Text>
                </Text>
              )}
            </View>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Job Location: ${locationLabel}`}
            accessibilityHint="काम की जगह बदलें"
            style={styles.locationBlock}
            activeOpacity={0.5}
            onPress={() => navigation.navigate('EditLocation')}>
            <View style={styles.locationHeading}>
              <Text style={[styles.locationLabel, { color: colors.textSecondary }]}>Job Location</Text>
              <EditLocationIcon color={colors.primary} />
            </View>
            <View style={styles.locationRow}>
              <LocationIcon color={colors.textBlue} strokeColor={colors.background} />
              <Text style={[styles.locationText, { color: mutedText }]} numberOfLines={1} ellipsizeMode="tail">
                {locationLabel}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* ── Action Section ── */}
        <View style={[styles.sectionHeader, styles.actionHeader]}>
          <BlurEllipse
            width={scaleFont(404)}
            height={ACTION_GLOW_OVERHANG + scaleFont(122)}
            cropLeft={scaleFont(244)}
            opacity={isDark ? 0.08 : 0.36}
            style={styles.actionGlow}
          />
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>
            आपके लिए जरूरी कार्य
          </Text>
          <Text style={[styles.sectionSubtitle, { color: mutedText }]}>
            (Action for you)
          </Text>
        </View>

        {/* ── Action Cards Carousel ── */}
        <LoopCarousel
          key={actionCards.length}
          data={actionCards}
          keyOf={item => item.id}
          interval={ACTION_CARD_WIDTH + ACTION_INSET}
          autoPlayMs={reduceMotion ? undefined : SLIDE_EVERY_MS}
          paused={slidesPaused}
          style={styles.actionCarousel}
          contentContainerStyle={styles.actionSlides}
          dots={{label: 'Action cards', color: colors.dotInactive, activeColor: colors.textBlue, style: styles.carouselDots}}
          extraData={reduceMotion}
          renderItem={({ item }) => (
            <View style={styles.actionCardSlide}>
              <View style={styles.actionCard}>
                <LinearGradient
                  colors={isDark ? ['#3A3035', '#282E37'] : ['#E1CCCB', '#E8D9D2', '#E6E3D6', '#F4F1F0']}
                  start={{ x: 0, y: 1 }}
                  end={{ x: 1, y: 0 }}
                  style={[StyleSheet.absoluteFill, styles.actionCardBackground]}
                />
                <View pointerEvents="none" style={styles.actionImage}>
                  <Image
                    source={actionCaregiver}
                    style={styles.actionPortrait}
                    resizeMode="cover"
                    accessible={false}
                  />
                </View>
                <View style={styles.actionCardContent}>
                  <Text style={[styles.actionTitle, { color: colors.text }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.actionDesc, { color: mutedText }]}>
                    {item.description}
                  </Text>
                  <Breathe reduceMotion={reduceMotion || slidesPaused} style={styles.actionCtaPulse}>
                    <TouchableOpacity
                      style={styles.actionCta}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={item.id === 'location' ? item.title : undefined}
                      onPress={item.id === 'location' ? offerBackgroundLocation : undefined}>
                      {item.id === 'location' && (
                        <Glyph name="warning" size={scaleFont(18)} color={warningColor} />
                      )}
                      <Text style={[styles.actionCtaText, { color: colors.textDark }]}>{item.cta}</Text>
                      <ChevronRight color={colors.textDark} />
                    </TouchableOpacity>
                  </Breathe>
                </View>
              </View>
            </View>
          )}
        />

        {/* ── Job Categories ── */}
        <Reveal {...reveal}>
        <View style={styles.sectionHeader}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>काम के प्रकार (Job categories)</Text>
          <Text style={[styles.sectionDescription, { color: mutedText }]}>
            अपनी सुविधा के अनुसार काम चुनें, अप्लाई करें
          </Text>
        </View>

        <View testID="job-categories" style={styles.jobCategoriesContainer}>
          <View style={styles.jobCategoryRow}>
            {JOB_CATEGORIES.map(({ icon, light, dark, ...category }) => (
              <TouchableOpacity
                key={category.categoryKey}
                accessibilityRole="button"
                style={[styles.jobCategoryCard, styles.jobCategoryTile, { backgroundColor: isDark ? dark : light }]}
                activeOpacity={0.8}
                onPress={() => openJobCategory(category)}>
                <Image source={icon} style={styles.jobCategoryIcon} resizeMode="contain" accessible={false} />
                <Text style={[styles.jobCategoryTitle, { color: mutedText }]}>{category.title}</Text>
                <Text style={[styles.jobCategorySubtitle, { color: mutedText }]}>({category.subtitle})</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.mbmCard, isDark && styles.mbmCardDark]}
            activeOpacity={0.8}
            onPress={() => openJobCategory(MBM_CATEGORY)}>
            <Image source={mbmIcon} style={styles.mbmIcon} resizeMode="contain" accessible={false} />
            <View style={styles.mbmContent}>
              <View style={styles.mbmTitleRow}>
                <Text style={[Typography.notoHeading5, {color: colors.text}]}>
                  {MBM_CATEGORY.title} <Text style={[styles.jobCategorySubtitle, {color: mutedText}]}>({MBM_CATEGORY.subtitle})</Text>
                </Text>
                <Text style={styles.mbmNew}>नया</Text>
              </View>
              <Text style={[styles.mbmDescription, { color: mutedText }]}>
                डिलीवरी के बाद माँ और नवजात शिशु की मालिश
              </Text>
              <View style={styles.mbmTags}>
                <View style={[styles.mbmTag, {backgroundColor: colors.card}]}>
                  <Glyph name="clock" size={scaleFont(12)} color={mbmGreen} />
                  <Text style={[styles.mbmTagText, {color: mbmGreen}]}>1–2 घंटे की विज़िट</Text>
                </View>
                <View style={[styles.mbmTag, {backgroundColor: colors.card}]}>
                  <Glyph name="home" size={scaleFont(12)} color={mbmGreen} />
                  <Text style={[styles.mbmTagText, {color: mbmGreen}]}>घर पर काम</Text>
                </View>
              </View>
            </View>
            <ChevronRight color={mbmGreen} />
          </TouchableOpacity>
        </View>

        </Reveal>

        {/* ── Job Type Cards ── */}
        <Reveal {...reveal}>
        <View style={styles.jobTypeList}>
          <View style={styles.jobTypeDecoration} pointerEvents="none">
            <LoginScreenBottomIcon width={scaleFont(214)} height={scaleFont(221)} />
          </View>
          <JobTypeCard
            badgeText="24"
            title="फुल-टाइम (24 घंटे) के काम"
            onPress={() => { setJobSheetCategory(undefined); setJobSheetHours('24-hours'); setJobSheetVisible(true); }}
          />
          <JobTypeCard
            badgeText="10"
            title="पार्ट-टाइम (10 घंटे) के काम"
            onPress={() => { setJobSheetCategory(undefined); setJobSheetHours('10-hours'); setJobSheetVisible(true); }}
          />
        </View>

        </Reveal>

        {/* ── Help Card ── */}
        <Reveal {...reveal}>
        <SupportBanner style={styles.supportBanner} />
        </Reveal>

        {/* ── Benefits & Services Block (as provided design) ── */}
        <Reveal {...reveal}>
        <LinearGradient
          testID="home-benefits"
          colors={[isDark ? '#222' : '#F2F7FF', benefitsEnd]}
          style={styles.benefitsBlock}>
          <View style={styles.sectionHeaderMini}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>आपके लिए खास फायदे और सुविधाएं</Text>
            <Text style={[styles.benefitHeadingSubtitle, { color: colors.text }]}>(Benefits & Services, Just for You)</Text>
          </View>

          <LoopCarousel
            data={BENEFIT_SLIDES}
            keyOf={item => item.id}
            interval={CARD_WIDTH + BENEFIT_GAP}
            autoPlayMs={reduceMotion ? undefined : SLIDE_EVERY_MS}
            paused={slidesPaused}
            contentContainerStyle={styles.benefitSlides}
            style={styles.benefitSlider}
            renderItem={({ item }) => {
              const isReferral = item.id === 'referral';
              return (
                <View style={[styles.benefitOfferCard, isDark && {backgroundColor: colors.surface}]}>
                  {!isDark && (
                    <SoftCircle size={scaleFont(320)} ringWidth={scaleFont(17)} style={styles.benefitOfferCircle} />
                  )}
                  <View style={styles.benefitOfferLeft}>
                    <Text style={[styles.benefitOfferTitle, { color: colors.text }]}>{item.title}</Text>
                    <Text style={[styles.benefitOfferSubtitle, {color: mutedText}]}>
                      {isReferral && referralCount !== null ? `कुल रेफरल: ${referralCount}` : item.subtitle}
                    </Text>
                    <Text style={[styles.benefitOfferSubtitle, styles.benefitOfferDesc, {color: mutedText}]}>{item.desc}</Text>
                    <TouchableOpacity
                      style={[styles.benefitOfferBtn, { backgroundColor: colors.primary }]}
                      activeOpacity={0.8}
                      onPress={() => isReferral ? navigation.navigate('ReferEarn') : navigation.navigate('Insurance')}>
                      <Text numberOfLines={1} style={[styles.benefitOfferBtnText, { color: colors.textInverse }]}>{item.cta}</Text>
                    </TouchableOpacity>
                  </View>
                  {item.image ? (
                    <View pointerEvents="none" style={styles.benefitOfferImage}>
                      <Image source={item.image} style={styles.fillImage} resizeMode="contain" accessible={false} />
                    </View>
                  ) : (
                    <View pointerEvents="none" style={styles.benefitGift}>
                      <GiftPop width={scaleFont(112)} height={scaleFont(55)} />
                    </View>
                  )}
                </View>
              );
            }}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="सुरक्षित और समय पर भुगतान"
            activeOpacity={0.7}
            style={[styles.noticeCard, isDark && { backgroundColor: colors.surface }]}
            onPress={() => navigation.navigate('BankAccount')}>
            {/* Android sizes a percentage-height SVG without the card's padding, so a View fills the card. */}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 345 73"
                preserveAspectRatio="none"
                fill={isDark ? '#FFFFFF' : '#000000'}
                fillOpacity={0.05}>
                <Path d="M33 0H70C75 15 65 22 51 21S20 15 33 0Z" />
                <Circle cx={138} cy={65} r={25} />
                <Path d="M278 73C275 57 286 47 297 47S321 57 317 73H304C310 61 302 50 296 53C293 55 293 57 288 60S282 68 282 73Z" />
              </Svg>
            </View>
            <View style={styles.noticeIconCircle}>
              <WalletIcon width={scaleFont(17)} height={scaleFont(13)} />
            </View>
            <View style={styles.noticeContent}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.noticeTitle, { color: colors.text }]}>सुरक्षित और समय पर भुगतान</Text>
              <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.noticeText, { color: mutedText }]}>
                {'हर महीने बिना किसी देरी के सीधे आपके बैंक खाते में आपकी\nमेहनत की कमाई सुरक्षित रूप से प्राप्त करें।'}
              </Text>
            </View>
            <ChevronRight color={mutedText} />
          </TouchableOpacity>
        </LinearGradient>
        </Reveal>

        <LinearGradient
          testID="why-momkidcare"
          onLayout={event => setWhyTop(event.nativeEvent.layout.y)}
          colors={isDark ? [benefitsEnd, '#151A24', colors.background] : [benefitsEnd, '#FCF4EA', '#FBEDDA']}
          locations={[0, 0.45, 0.75]}>
          <Animated.View style={whyMotion}>
            <Text accessibilityRole="header" style={[styles.jobsGivenPrefix, { color: colors.text }]}>
              Momkidcare क्यों चुनें?
            </Text>
            <Text style={styles.jobsGivenNumber} numberOfLines={1} adjustsFontSizeToFit>5000+</Text>
            <View testID="why-photo" style={styles.jobsGivenPhoto}>
              <Text style={styles.jobsGivenSuffix} numberOfLines={1} adjustsFontSizeToFit>Jobs given</Text>
              <Image source={momWithBabyBg} style={styles.fillImage} resizeMode="contain" resizeMethod="resize" accessible={false} />
            </View>
          </Animated.View>
          {/* Keep the blur outside the animated layer so it can sample the portrait. */}
          <View style={styles.jobsGivenStage}>
            <View pointerEvents="none" style={[styles.jobsGivenBase, { backgroundColor: colors.background }]} />
            <View testID="why-glass" style={[styles.jobsGivenStats, styles.glassClip]}>
              {/* Solid, in the XD's colours, so the page behind never shows through. */}
              <LinearGradient
                colors={isDark ? ['#2C3542', '#243145'] : ['#AF9F8C', '#AFA191', '#AEA8A0', '#AAAAA9', '#A1A4AE']}
                locations={isDark ? [0, 1] : [0, 0.26, 0.5, 0.78, 1]}
                style={StyleSheet.absoluteFill}
              />
              {/* The frosted look is a ready-blurred copy of the portrait: nothing is computed on the phone. */}
              <Image source={whyBlurred} style={styles.glassPhoto} resizeMode="contain" accessible={false} />
              {/* Fades the copy into the card, hiding the edge where it ends. */}
              <LinearGradient
                colors={isDark ? ['#2A344400', '#2A3444', '#2A344400'] : ['#AFA19100', '#AFA191', '#AFA19100']}
                style={styles.glassFade}
              />
              {WHY_STATS.map(({ label, icon }, index) => (
                <View key={label} style={styles.jobsStatRow}>
                  <View style={[styles.jobsStatIcon, isDark && { backgroundColor: colors.surface }]}>{icon}</View>
                  <View style={[styles.jobsStatLabel, index < WHY_STATS.length - 1 && styles.jobsStatDivider]}>
                    <Text style={styles.jobsStatText}>{label}</Text>
                  </View>
                </View>
              ))}
              <Text style={styles.jobsStatDescription}>
                हमारा अत्याधुनिक प्लेटफॉर्म बेहद सुरक्षित और प्रमाणित केयरगिविंग सेवाएं प्रदान करता है। यह बेहतरीन पेशेवर मानकों के साथ काम करता है, जिससे एक ऐसा संतुलित और सुरक्षित माहौल बनता है जहाँ हर परिवार बेफिक्र रह सके।
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* ── FAQ Section ── */}
        <View style={styles.faqSection}>
          <View pointerEvents="none" style={styles.faqDecorIcon}>
            <MKCLogoIconBlue width={scaleFont(104)} height={scaleFont(104)} />
          </View>
          <View style={[styles.faqCard, isDark && { backgroundColor: colors.surface }]}>
            <View pointerEvents="none" style={styles.faqIllustration}>
              <Image source={pencilImage} style={styles.fillImage} resizeMode="contain" accessible={false} />
            </View>
            <Text accessibilityRole="header" style={[styles.faqTitle, isDark && { color: colors.primary }]}>
              अक्सर पूछे जाने वाले प्रश्न
            </Text>
            {FAQS.map((item, index) => (
              <FaqItem
                key={item.q}
                item={item}
                isExpanded={expandedFaq === index}
                reduceMotion={reduceMotion}
                onToggle={() => toggleFaq(index)}
              />
            ))}
          </View>
        </View>
      </Animated.ScrollView>

      {Platform.OS === 'ios' && (
        <View style={[styles.statusBarOverlay, { height: insets.top }]}>
          <BlurView
            blurType={isDark ? 'dark' : 'light'}
            blurAmount={Platform.OS === 'ios' ? 35 : 16}
            reducedTransparencyFallbackColor={
              isDark ? 'rgba(13, 27, 42, 0.10)' : 'rgba(255, 255, 255, 0.10)'
            }
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.02)'
                  : 'rgba(255, 255, 255, 0.08)',
              },
            ]}
          />
        </View>
      )}

      {jobSheetVisible && !canApply && <ApplicationLocation onClose={closeApplication} />}
      <JobApplicationSheet
        visible={jobSheetVisible && canApply}
        hoursType={jobSheetHours}
        jobCategory={jobSheetCategory}
        applicant={{...(name && {name}), ...(phone && {phone}), ...(email && {email})}}
        vendorAddress={address || ''}
        onClose={closeApplication}
      />

    </View>
  );
}

const SECTION_HEADING = {
  ...Typography.h2,
  fontSize: FontSizes.subtitle,
  lineHeight: scaleLineHeight(24),
};
const BOLD_BODY = { ...Typography.body, fontWeight: '700' } as const;
const BOLD_CAPTION = { ...Typography.caption, fontWeight: '700' } as const;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  statusBarOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
  /* ── Header ── */
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: HP,
    paddingTop: Spacing.xs,
    marginBottom: SECTION_GAP,
  },
  headerLogo: {
    marginTop: scaleFont(12),
  },
  darkHeaderLogo: {
    marginTop: Spacing.xs,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    backgroundColor: '#F2F7FF',
    borderRadius: BorderRadius.sm,
  },
  logoIconOverlap: {
    position: 'absolute',
    left: -scaleFont(64),
    top: Spacing.lg,
  },
  iconButton: {
    width: 44,
    height: 44,
    marginRight: -scaleFont(14),
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── User Card ── */
  userCard: {
    paddingHorizontal: HP,
    zIndex: 1,
  },
  userCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleFont(10),
  },
  avatar: {
    width: Math.round(SW * 52 / 390),
    aspectRatio: 1,
    borderRadius: BorderRadius.md,
    backgroundColor: '#CDE3F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCircle: {
    width: scaleFont(38),
    aspectRatio: 1,
    borderRadius: BorderRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...Typography.h3,
    fontWeight: '700',
  },
  statusDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: scaleFont(14),
    aspectRatio: 1,
    borderRadius: BorderRadius.pill,
    borderWidth: 2,
    backgroundColor: '#6DD400',
  },
  userInfo: {
    flex: 1,
    paddingTop: scaleFont(5),
  },
  greeting: {
    ...Typography.h2,
    fontWeight: '600',
    lineHeight: scaleLineHeight(27),
  },
  statusText: {
    ...Typography.body,
    lineHeight: scaleLineHeight(21),
  },
  statusValue: {
    fontSize: FontSizes.sm,
  },
  locationBlock: {
    minHeight: LOCATION_ROW_MIN_HEIGHT,
    paddingTop: scaleFont(12),
    gap: Spacing.xs,
  },
  locationHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  locationLabel: {
    ...BOLD_BODY,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: scaleFont(3),
    gap: scaleFont(6),
  },
  locationText: {
    ...Typography.body,
    flex: 1,
  },
  /* ── Section ── */
  sectionHeader: {
    paddingHorizontal: HP,
    marginTop: SECTION_GAP,
    marginBottom: SECTION_CONTENT_GAP,
    gap: Spacing.xs,
  },
  sectionTitle: SECTION_HEADING,
  sectionSubtitle: {
    ...BOLD_BODY,
    lineHeight: scaleLineHeight(18),
  },

  /* ── Action Cards ── */
  actionHeader: {
    paddingLeft: ACTION_INSET,
    paddingRight: ACTION_INSET + ACTION_IMAGE_WIDTH - Spacing.sm,
    marginTop: SECTION_GAP,
    marginBottom: SECTION_CONTENT_GAP,
    gap: 0,
  },
  actionGlow: {
    position: 'absolute',
    left: 0,
    top: -ACTION_GLOW_OVERHANG,
    overflow: 'hidden',
    zIndex: -1,
  },
  actionCarousel: {
    // Reserve the photo overhang inside the list without adding a gap above the card.
    marginTop: -ACTION_IMAGE_OVERHANG,
  },
  actionSlides: {
    paddingHorizontal: ACTION_INSET,
    gap: ACTION_INSET,
  },
  actionCardSlide: {
    width: ACTION_CARD_WIDTH,
    paddingTop: ACTION_IMAGE_OVERHANG,
  },
  actionCard: {
    minHeight: ACTION_CARD_HEIGHT,
    justifyContent: 'center',
    paddingVertical: scaleFont(18),
    paddingLeft: scaleFont(14),
  },
  actionCardBackground: {
    borderRadius: Spacing.lg,
  },
  actionCardContent: {
    width: ACTION_CARD_WIDTH - ACTION_IMAGE_WIDTH,
  },
  actionTitle: {
    ...SECTION_HEADING,
    letterSpacing: -0.4,
    marginBottom: Spacing.xs,
  },
  actionDesc: {
    ...Typography.caption,
    fontWeight: '500',
    letterSpacing: -0.25,
    marginBottom: Spacing.lg,
  },
  actionCta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    minHeight: scaleFont(38),
    paddingRight: Spacing.sm,
  },
  actionCtaText: {...BOLD_BODY, fontSize: FontSizes.subtitle},
  actionImage: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: ACTION_IMAGE_WIDTH,
    height: ACTION_IMAGE_HEIGHT,
    overflow: 'hidden',
    borderBottomRightRadius: Spacing.lg,
  },
  actionPortrait: {
    // Anchor the transparent left edge so the caregiver's arm isn't cropped against the copy.
    width: ACTION_IMAGE_HEIGHT * 444 / 552,
    height: '100%',
    alignSelf: 'flex-start',
  },
  fillImage: {
    width: '100%',
    height: '100%',
  },
  carouselDots: {
    marginTop: SECTION_CONTENT_GAP,
  },
  sectionDescription: {
    fontFamily: 'NotoSansDevanagari-Regular',
    fontSize: FontSizes.body,
    lineHeight: scaleLineHeight(20),
  },
  jobCategoriesContainer: {
    gap: Layout.itemGap,
    paddingHorizontal: HP,
  },
  jobCategoryRow: {
    flexDirection: 'row',
    gap: CATEGORY_GAP,
  },
  jobCategoryCard: {
    minHeight: scaleFont(95),
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
  },
  jobCategoryTile: {
    flex: 1,
    justifyContent: 'center',
  },
  jobCategoryIcon: {
    width: scaleFont(40),
    height: scaleFont(40),
    marginBottom: Spacing.sm,
  },
  jobCategoryTitle: {
    ...BOLD_CAPTION,
    textAlign: 'center',
    lineHeight: scaleLineHeight(16),
  },
  jobCategorySubtitle: {
    fontSize: FontSizes.sm,
    fontFamily: 'GolosText-Medium',
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: scaleLineHeight(16),
  },
  mbmCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    backgroundColor: '#EEF6EF',
    padding: Layout.itemGap,
    paddingRight: scaleFont(14),
    gap: Layout.itemGap,
  },
  mbmCardDark: {
    backgroundColor: '#192D24',
  },
  mbmIcon: {width: scaleFont(54), height: scaleFont(54)},
  mbmContent: {
    flex: 1,
    alignItems: 'flex-start',
    gap: scaleFont(3),
  },
  mbmTitleRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.sm},
  mbmNew: {
    backgroundColor: '#F36E36',
    color: '#FFFFFF',
    borderRadius: BorderRadius.md,
    paddingHorizontal: scaleFont(7),
    fontFamily: 'NotoSansDevanagari-SemiBold',
    fontSize: FontSizes.xs,
    lineHeight: scaleLineHeight(15),
  },
  mbmDescription: {
    fontSize: FontSizes.sm,
    fontFamily: 'NotoSansDevanagari-Medium',
    lineHeight: scaleLineHeight(16),
  },
  mbmTags: {flexDirection: 'row', flexWrap: 'wrap', gap: scaleFont(6), marginTop: scaleFont(3)},
  mbmTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: scaleFont(3),
    borderRadius: BorderRadius.lg,
  },
  mbmTagText: {fontFamily: 'NotoSansDevanagari-Medium', fontSize: scaleFont(10.5), lineHeight: scaleLineHeight(14)},
  jobTypeList: {
    paddingHorizontal: HP,
    // Part of the job categories section.
    marginTop: SECTION_CONTENT_GAP,
    gap: Layout.itemGap,
  },
  jobTypeDecoration: {
    position: 'absolute',
    right: 0,
    top: Spacing.xl,
    width: scaleFont(184),
    overflow: 'hidden',
  },
  jobTypeCard: {
    padding: Spacing.xs,
    borderRadius: BorderRadius.container,
    borderWidth: 1,
    borderColor: '#A0CAFA',
  },
  jobTypeInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: scaleFont(12),
    paddingLeft: Spacing.md,
    paddingRight: Spacing.xl,
    borderRadius: BorderRadius.lg,
    backgroundColor: 'rgba(160,202,250,0.7)',
  },
  jobTypeWaveContainer: {
    width: scaleFont(37),
    height: scaleFont(23),
    transform: [{ translateX: -Spacing.md }],
  },
  jobTypeSecondWave: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
  jobTypeText: {
    flex: 1,
    gap: scaleFont(2),
  },
  jobTypeBadge: {
    width: scaleFont(38),
    minHeight: scaleFont(38),
    borderRadius: scaleFont(5),
    marginRight: scaleFont(18),
    justifyContent: 'center',
    alignItems: 'center',
  },
  jobTypeBadgeText: {
    ...BOLD_CAPTION,
    lineHeight: scaleLineHeight(14),
    textAlign: 'center',
  },
  jobTypeTitle: BOLD_BODY,
  jobTypeSubtitle: {
    ...Typography.notoSubheading5,
    lineHeight: scaleLineHeight(16),
  },
  supportBanner: {
    marginTop: SECTION_GAP,
    marginHorizontal: HP,
  },
  benefitsBlock: {
    marginTop: SECTION_GAP,
    paddingTop: SECTION_GAP,
    paddingBottom: SECTION_GAP,
    paddingHorizontal: HP,
  },
  sectionHeaderMini: {
    marginBottom: SECTION_CONTENT_GAP,
    gap: Spacing.xs,
    alignItems: 'center',
  },
  benefitHeadingSubtitle: {
    ...BOLD_CAPTION,
    lineHeight: scaleLineHeight(16),
    textAlign: 'center',
  },
  benefitSlider: {
    marginHorizontal: -HP,
  },
  benefitSlides: {
    paddingHorizontal: HP,
    gap: BENEFIT_GAP,
  },
  benefitOfferCard: {
    borderRadius: BorderRadius.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: scaleFont(22),
    backgroundColor: '#E3EDFC',
    minHeight: Math.round(CARD_WIDTH / 2),
    width: CARD_WIDTH,
    overflow: 'hidden',
  },
  benefitOfferCircle: {
    position: 'absolute',
    right: -scaleFont(182),
    top: -scaleFont(125),
  },
  benefitOfferLeft: {
    flex: 1,
    paddingVertical: scaleFont(14),
  },
  benefitGift: {alignSelf: 'flex-end', marginRight: Layout.itemGap, marginBottom: Spacing.hp},
  benefitOfferTitle: {
    ...SECTION_HEADING,
    lineHeight: scaleLineHeight(21),
    letterSpacing: -0.5,
  },
  benefitOfferSubtitle: {
    ...Typography.caption,
    lineHeight: scaleLineHeight(17),
    letterSpacing: -0.6,
  },
  benefitOfferDesc: {
    marginTop: scaleFont(10),
  },
  benefitOfferBtn: {
    marginTop: scaleFont(6),
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: Math.round(CARD_WIDTH * 96 / 300),
    minHeight: scaleFont(36),
    paddingVertical: Spacing.xs,
    paddingHorizontal: scaleFont(14),
    borderRadius: BorderRadius.button,
  },
  // No negative letterSpacing here: Android under-measures it and wraps the label.
  benefitOfferBtnText: {
    ...BOLD_CAPTION,
    fontSize: FontSizes.sm,
    lineHeight: scaleLineHeight(17),
  },
  benefitOfferImage: {
    width: CARD_WIDTH * 122 / 300,
    aspectRatio: 305 / 310,
    alignSelf: 'flex-end',
    overflow: 'hidden',
  },
  // Spacing and sizes follow the reference's .pay-strip.
  noticeCard: {
    marginTop: SECTION_CONTENT_GAP,
    alignSelf: 'stretch',
    backgroundColor: '#FFEAEA',
    borderRadius: BorderRadius.md,
    paddingVertical: scaleFont(13),
    paddingLeft: scaleFont(10),
    paddingRight: scaleFont(12),
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleFont(12),
    overflow: 'hidden',
  },
  noticeIconCircle: {
    width: scaleFont(34),
    height: scaleFont(34),
    borderRadius: scaleFont(17),
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeContent: {
    flex: 1,
    gap: scaleFont(2),
  },
  // No negative letterSpacing: Android mis-measures it and it cramps Devanagari.
  noticeTitle: BOLD_BODY,
  noticeText: {
    ...Typography.caption,
    lineHeight: scaleLineHeight(17),
  },
  jobsGivenPrefix: {
    ...SECTION_HEADING,
    marginHorizontal: HP,
    lineHeight: scaleLineHeight(21),
  },
  jobsGivenNumber: {
    marginLeft: HP,
    marginTop: -Spacing.sm,
    marginBottom: -scaleFont(10),
    fontSize: scaleFont(78),
    lineHeight: scaleLineHeight(80),
    fontWeight: '700',
    includeFontPadding: false,
    letterSpacing: -scaleFont(2),
    color: '#D6D6D6',
  },
  jobsGivenPhoto: {
    width: '99%',
    aspectRatio: 2000 / 1333,
    overflow: 'hidden',
  },
  jobsGivenSuffix: {
    // Anchor the final "n" behind the hairline regardless of the system font's width.
    position: 'absolute',
    left: 0,
    top: 0,
    width: '57.5%',
    paddingBottom: Spacing.xs,
    textAlign: 'right',
    fontSize: scaleFont(38),
    lineHeight: scaleLineHeight(44),
    letterSpacing: 0.5,
    fontWeight: '700',
    includeFontPadding: false,
    color: '#D6D6D6',
  },
  jobsGivenStage: {
    // Only the glass overlaps the bottom of the photo, never the preceding section.
    marginTop: -Spacing.xl,
    paddingHorizontal: HP,
  },
  jobsGivenBase: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    bottom: 0,
  },
  glassClip: {
    borderRadius: Spacing.lg,
    overflow: 'hidden',
    // XD drop shadow: y 8, blur 30.
    boxShadow: '0 8px 30px rgba(0, 0, 0, 0.3)',
  },
  // Solid exactly where the blurred copy ends.
  glassFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: scaleFont(8),
    height: (WHY_BLUR_DEPTH - scaleFont(8)) * 2,
  },
  glassPhoto: {
    // The portrait's size, moved down so its blur reaches as far into the glass as in the XD.
    position: 'absolute',
    width: SW * 0.99,
    height: (SW * 0.99 * 1333) / 2000,
    left: -HP,
    top: WHY_BLUR_DEPTH - (SW * 0.99 * 1333) / 2000,
  },
  jobsGivenStats: {
    paddingHorizontal: scaleFont(30),
    paddingVertical: Spacing.xl,
  },
  jobsStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleFont(14),
  },
  jobsStatIcon: {
    width: scaleFont(35),
    height: scaleFont(35),
    borderRadius: BorderRadius.sm,
    backgroundColor: '#8F7D6F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  jobsStatLabel: {
    flex: 1,
    paddingVertical: scaleFont(10),
    // The XD's lines stop short of the card's right padding.
    marginRight: scaleFont(22),
  },
  jobsStatDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.15)',
  },
  jobsStatText: {
    ...Typography.body,
    fontFamily: 'NotoSansDevanagari-SemiBold',
    fontWeight: '600',
    color: '#FFFFFF',
  },
  jobsStatDescription: {
    marginTop: Spacing.lg,
    color: '#FFFFFF',
    fontSize: FontSizes.body,
    fontFamily: 'NotoSansDevanagari-Medium',
    lineHeight: scaleLineHeight(22),
    textAlign: 'center',
  },

  /* ── FAQ Section ── */
  faqSection: {
    marginTop: SECTION_GAP,
    paddingHorizontal: HP,
  },
  faqDecorIcon: {
    position: 'absolute',
    left: -Spacing.lg,
    bottom: '100%',
    marginBottom: Spacing.sm,
  },
  faqCard: {
    backgroundColor: '#ECF4FB80',
    borderRadius: BorderRadius.container,
    overflow: 'hidden',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  faqIllustration: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.xl,
    width: '66%',
    aspectRatio: 963 / 520,
    opacity: 0.6,
  },
  faqTitle: {
    ...SECTION_HEADING,
    color: '#0091FF',
    letterSpacing: scaleFont(2),
  },
  actionCtaPulse: {
    alignSelf: 'flex-start',
  },
});
