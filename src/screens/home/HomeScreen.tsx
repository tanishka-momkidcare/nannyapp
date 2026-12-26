import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  FlatList,
  Image,
  LayoutChangeEvent,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewToken,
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
import { FontSizes, Spacing, BorderRadius, scaleFont, scaleLineHeight, Typography } from '../../constants';
import { fetchVendorHome } from '../../services/authApi';
import type { VendorHomeLocation } from '../../services/authApi';
import { MKCLogo } from '../../assets/images/MKCLogo';
import { MKCLogoIconBlue } from '../../assets/images/MKCLogoIconBlue';
import { BlurEllipse, SoftCircle } from '../../components';
import { JobApplicationSheet } from '../../components/JobApplicationSheet';
import { Breathe, Reveal } from '../../components/Motion';
import { FaqItem } from '../../components/FaqItem';
import type { JobCategoryInfo } from '../../components/JobApplicationSheet';
import { LoginScreenBottomIcon } from '../../assets/images/LoginScreenBottomIcon';
import ProfileIcon from '../../assets/icons/profileTab.svg';
import WaveLine from '../../assets/waveLineIcon.svg';
import WalletIcon from '../../assets/walletIconRed.svg';
import actionCaregiver from '../../assets/actionCaregiver.png';
import HelpWoman from '../../assets/helpCardWomen.png';
import insuranceMother from '../../assets/insuranceMother.png';
import japaIcon from '../../assets/JapaIcon.png';
import nannyIcon from '../../assets/nannyIcon.png';
import babySitterIcon from '../../assets/babySitterIcon.png';
import babyMaidIcon from '../../assets/babyMaidIcon.png';
import mbmIcon from '../../assets/mbmIcon.png';
import momWithBabyBg from '../../assets/joyful-mother-with-baby.png';
import pencilImage from '../../assets/pencilImage.png';

const { width: SW } = Dimensions.get('window');
const SECTION_GAP = scaleFont(61);
const SECTION_CONTENT_GAP = Spacing.hp;
const HP = Spacing.lg;
const HEADER_INSET = Math.round(SW * 25 / 390);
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
const WHY_INSET = scaleFont(38);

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

const JOB_CATEGORIES = [
  { title: 'जापा', subtitle: 'Japa', categoryKey: 'japa', icon: japaIcon, light: '#F3F4F9', dark: '#1B2838' },
  { title: 'नैनी', subtitle: 'Nanny', categoryKey: 'nanny', icon: nannyIcon, light: '#FEF5F6', dark: '#2A1B1E' },
  { title: 'बेबीसिटर', subtitle: 'Babysitter', categoryKey: 'babysitter', icon: babySitterIcon, light: '#FDF9F0', dark: '#2A2418' },
  { title: 'बेबी मेड', subtitle: 'BabyMaid', categoryKey: 'baby-maid', icon: babyMaidIcon, light: '#E7F0F4', dark: '#1A2830' },
] as const;

const MBM_CATEGORY: JobCategoryInfo = {
  title: 'माँ-शिशु मालिश',
  subtitle: 'MBM',
  categoryKey: null,
};

function ReferralIcon({ color }: { color: string }) {
  return (
    <Svg width={scaleFont(34)} height={scaleFont(34)} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <Circle cx={8.5} cy={7} r={4} />
      <Path d="M20 8v6M17 11h6" />
    </Svg>
  );
}

const BENEFIT_SLIDES = [
  {
    id: 'insurance',
    title: 'चिकित्सा बीमा सुविधा',
    subtitle: 'आपकी सुरक्षा हमारे लिए महत्वपूर्ण है',
    desc: 'बीमा से जुड़े सभी दस्तावेज़ यहाँ देखें और डाउनलोड करें',
    cta: 'डाउनलोड करें',
    image: insuranceMother,
  },
  {
    id: 'referral',
    title: '₹1000 तक बोनस कमाएं!',
    subtitle: 'अपनी सहेली को हमारे साथ काम दिलवाएं और बोनस पाएं।',
    desc: null,
    cta: 'रेफर करें',
    image: null,
  },
];

// The last card snaps to the scroll limit so its right inset mirrors the first card's left inset.
const BENEFIT_SNAP_OFFSETS = BENEFIT_SLIDES.slice(0, -1).map(
  (_, index) => index * (CARD_WIDTH + BENEFIT_GAP),
);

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
  const { isDevPreview, vendorName, vendorMobile, vendorLocation, updateVendorLocation, setHasJobLocation, signIn } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { handleScroll, show } = useTabBarVisibility();
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);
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
  const [homeVendorName, setHomeVendorName] = useState<string | null>(null);
  const [primaryLocation, setPrimaryLocation] = useState<VendorHomeLocation | null>(null);
  const [secondaryLocations, setSecondaryLocations] = useState<VendorHomeLocation[]>([]);
  const [jobSheetVisible, setJobSheetVisible] = useState(false);
  const [jobSheetHours, setJobSheetHours] = useState<'24-hours' | '10-hours'>('24-hours');
  const [jobSheetCategory, setJobSheetCategory] = useState<JobCategoryInfo | undefined>(undefined);
  const mutedText = isDark ? colors.textSecondary : colors.textMuted;
  const offerText = isDark ? colors.text : '#2D3142';
  const displayName = homeVendorName || vendorName || vendorMobile;
  const avatarInitial = displayName?.charAt(0).toUpperCase();
  const address = primaryLocation?.address || vendorLocation;
  const locationLabel = address || 'Location not set';

  function openJobCategory(category: JobCategoryInfo) {
    setJobSheetCategory(category);
    setJobSheetVisible(true);
  }

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index != null) {
        setCurrentIndex(viewableItems[0].index);
      }
    },
  ).current;

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      show();
      setExpandedFaq(0);
      if (!(__DEV__ && isDevPreview)) {
        void loadHomeData();
      }
    });
    return unsubscribe;
  }, [navigation, show, isDevPreview]);

  async function loadHomeData() {
    try {
      const home = await fetchVendorHome();
      // const fullName = [home.vendor.firstName, home.vendor.lastName].filter(Boolean).join(' ');
      setHomeVendorName(home.vendor.firstName || null);
      setPrimaryLocation(home.primaryLocation);
      setSecondaryLocations(home.secondaryLocations);
      // Keep local auth context in sync
      if (home.primaryLocation) {
        await updateVendorLocation(home.primaryLocation.address);
        await setHasJobLocation(true);
      }
    } catch (err: any) {
      if (__DEV__) console.warn('[HomeScreen] fetchVendorHome error:', err?.message);
    }
  }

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
                {avatarInitial ? (
                  <Text style={[styles.avatarText, { color: isDark ? colors.text : mutedText }]}>
                    {avatarInitial}
                  </Text>
                ) : (
                  <ProfileIcon width={Spacing.lg} height={Spacing.lg} fill={mutedText} />
                )}
              </View>
              <View style={[styles.statusDot, { borderColor: colors.background }, isDark && { backgroundColor: colors.success }]} />
            </View>
            <View style={styles.userInfo}>
              <Text style={[styles.greeting, { color: colors.text }]}>
                {displayName ? `नमस्ते, ${displayName}!` : 'नमस्ते!'}
              </Text>
              <Text style={[styles.statusText, { color: mutedText }]}>
                स्टेटस: <Text style={styles.statusValue}>Onboarded</Text>
              </Text>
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
        <FlatList
          ref={flatListRef}
          data={ACTION_CARDS}
          horizontal
          snapToInterval={ACTION_CARD_WIDTH + ACTION_INSET}
          decelerationRate="fast"
          disableIntervalMomentum
          showsHorizontalScrollIndicator={false}
          keyExtractor={item => item.id}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
          style={styles.actionCarousel}
          contentContainerStyle={styles.actionSlides}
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
                  <Breathe reduceMotion={reduceMotion} style={styles.actionCtaPulse}>
                    <TouchableOpacity style={styles.actionCta} activeOpacity={0.7}>
                      <Text style={[styles.actionCtaText, { color: colors.textDark }]}>{item.cta}</Text>
                      <ChevronRight color={colors.textDark} />
                    </TouchableOpacity>
                  </Breathe>
                </View>
              </View>
            </View>
          )}
        />
        <View
          style={styles.carouselDots}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Action cards"
          accessibilityValue={{ min: 1, max: ACTION_CARDS.length, now: currentIndex + 1 }}>
          {ACTION_CARDS.map((item, index) => (
            <View
              key={item.id}
              style={[
                styles.carouselDot,
                { backgroundColor: index === currentIndex ? colors.textBlue : colors.dotInactive },
                index === currentIndex && styles.carouselDotActive,
              ]}
            />
          ))}
        </View>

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
            style={[styles.jobCategoryCard, styles.mbmCard, isDark && styles.mbmCardDark]}
            activeOpacity={0.8}
            onPress={() => openJobCategory(MBM_CATEGORY)}>
            <Image source={mbmIcon} style={styles.mbmIcon} resizeMode="contain" accessible={false} />
            <View style={styles.mbmContent}>
              <Text style={[styles.jobCategoryTitle, { color: mutedText }]}>
                {MBM_CATEGORY.title} <Text style={styles.jobCategorySubtitle}>({MBM_CATEGORY.subtitle})</Text>
              </Text>
              <Text style={[styles.mbmDescription, { color: mutedText }]}>
                डिलीवरी के बाद माँ और नवजात शिशु की मालिश
              </Text>
            </View>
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
        <View style={styles.helpCard}>
          <View pointerEvents="none" style={styles.helpRing} />
          <View style={styles.helpCardContent}>
            <Text style={styles.helpCardTitle}>
              क्या आपको मदद चाहिए?
            </Text>

            <Text style={styles.helpCardSubtitle}>
              हमारे जॉब सलाहकार आपकी मदद करने के लिए तैयार हैं।
            </Text>

            <View style={styles.helpButtonsContainer}>
              <TouchableOpacity style={[styles.helpButton, styles.chatButton]}>
                <Svg width={scaleFont(15)} height={scaleFont(15)} viewBox="0 0 16 16" fill="none">
                  <Path d="M2 2h10v8H8l-3.5 3V10H2zM14 4v8h-3" stroke="#0F0202" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
                </Svg>
                <Text style={[styles.helpButtonText, styles.chatButtonText]}>
                  चैट करें
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.helpButton, styles.callButton]}>
                <Svg width={scaleFont(15)} height={scaleFont(15)} viewBox="0 0 16 16" fill="#FFF">
                  <Path d="M3.8 1.1c.6-.2 1.2.1 1.5.7l1.4 3c.2.5.1 1-.3 1.4L5.1 7.4a10 10 0 0 0 3.5 3.5l1.2-1.3c.4-.4.9-.5 1.4-.3l3 1.4c.6.3.9.9.7 1.5l-.6 2.1c-.2.5-.6.7-1.1.7A13 13 0 0 1 1 2.8c0-.5.2-.9.7-1.1Z" />
                </Svg>
                <Text style={styles.helpButtonText}>
                  कॉल करें
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <Image source={HelpWoman} style={styles.helpImage} resizeMode="contain" accessible={false} />
        </View>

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

          <FlatList
            data={BENEFIT_SLIDES}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={item => item.id}
            snapToOffsets={BENEFIT_SNAP_OFFSETS}
            snapToEnd
            decelerationRate="fast"
            contentContainerStyle={styles.benefitSlides}
            style={styles.benefitSlider}
            renderItem={({ item }) => {
              const isReferral = item.id === 'referral';
              const content = (
                <>
                  {!isReferral && !isDark && (
                    <SoftCircle size={scaleFont(320)} ringWidth={scaleFont(17)} style={styles.benefitOfferCircle} />
                  )}
                  <View style={[styles.benefitOfferLeft, !isReferral && styles.insuranceContent]}>
                    <Text style={[styles.benefitOfferTitle, { color: offerText }]}>{item.title}</Text>
                    <Text style={[
                      styles.benefitOfferSubtitle,
                      isReferral && styles.referralSubtitle,
                      { color: isReferral ? offerText : mutedText },
                    ]}>
                      {item.subtitle}
                    </Text>
                    {item.desc ? (
                      <Text style={[styles.benefitOfferSubtitle, styles.benefitOfferDesc, { color: mutedText }]}>{item.desc}</Text>
                    ) : null}
                    <TouchableOpacity style={[styles.benefitOfferBtn, { backgroundColor: colors.textBlue }]} activeOpacity={0.8}>
                      <Text numberOfLines={1} style={[styles.benefitOfferBtnText, { color: colors.textInverse }]}>{item.cta}</Text>
                    </TouchableOpacity>
                  </View>
                  {item.image ? (
                    <View pointerEvents="none" style={styles.benefitOfferImage}>
                      <Image source={item.image} style={styles.fillImage} resizeMode="contain" accessible={false} />
                    </View>
                  ) : (
                    <View pointerEvents="none" style={[styles.benefitOfferIconWrap, { backgroundColor: colors.iconCircleBackground }]}>
                      <ReferralIcon color={colors.textBlue} />
                    </View>
                  )}
                </>
              );

              if (isReferral) {
                return (
                  <LinearGradient colors={isDark ? [colors.surface, colors.cardInner] : ['#DAE4F9', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.benefitOfferCard}>
                    {content}
                  </LinearGradient>
                );
              }

              return (
                <View style={[styles.benefitOfferCard, styles.insuranceCard, isDark && { backgroundColor: colors.surface }]}>
                  {content}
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
              <Image source={momWithBabyBg} style={styles.fillImage} resizeMode="contain" accessible={false} />
            </View>
          </Animated.View>
          {/* Keep the blur outside the animated layer so it can sample the portrait. */}
          <View style={styles.jobsGivenStage}>
            <View pointerEvents="none" style={[styles.jobsGivenBase, { backgroundColor: colors.background }]} />
            <View testID="why-glass" style={[styles.jobsGivenStats, styles.glassClip]}>
              {/* Android's live blur redraws the window every frame, which makes every tab's scrolling lag. */}
              {Platform.OS !== 'android' && (
                <BlurView
                  blurType={isDark ? 'dark' : 'light'}
                  blurAmount={18}
                  overlayColor="transparent"
                  reducedTransparencyFallbackColor="#554B43"
                  style={[StyleSheet.absoluteFill, styles.glassClip]}
                />
              )}
              <LinearGradient
                pointerEvents="none"
                colors={isDark
                  ? ['rgba(55,65,80,0.68)', 'rgba(39,53,72,0.86)']
                  : ['rgba(91,74,58,0.42)', 'rgba(26,26,26,0.39)']}
                style={StyleSheet.absoluteFill}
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

      <JobApplicationSheet
        visible={jobSheetVisible}
        hoursType={jobSheetHours}
        jobCategory={jobSheetCategory}
        vendorAddress={address || ''}
        onClose={() => { setJobSheetVisible(false); setJobSheetCategory(undefined); }}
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
    paddingHorizontal: HEADER_INSET,
    paddingTop: Spacing.xs,
    marginBottom: Spacing.xl + Spacing.xs,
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
    paddingHorizontal: HEADER_INSET,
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
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: SECTION_CONTENT_GAP,
  },
  carouselDot: {
    width: scaleFont(6),
    height: scaleFont(6),
    borderRadius: BorderRadius.xs,
  },
  carouselDotActive: {
    width: scaleFont(9),
    height: scaleFont(9),
    borderRadius: BorderRadius.sm,
  },
  sectionDescription: {
    fontFamily: 'NotoSansDevanagari-Regular',
    fontSize: FontSizes.body,
    lineHeight: scaleLineHeight(20),
  },
  jobCategoriesContainer: {
    gap: CATEGORY_GAP,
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
    backgroundColor: '#F0F6F0',
    paddingHorizontal: CATEGORY_GAP,
    gap: scaleFont(12),
  },
  mbmCardDark: {
    backgroundColor: '#192D24',
  },
  mbmIcon: {
    width: scaleFont(55),
    height: scaleFont(53),
  },
  mbmContent: {
    flex: 1,
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  mbmDescription: {
    fontSize: FontSizes.sm,
    fontFamily: 'NotoSansDevanagari-Medium',
    lineHeight: scaleLineHeight(16),
  },
  jobTypeList: {
    paddingHorizontal: HP + Spacing.sm,
    marginTop: Spacing.xl + Spacing.sm,
    gap: scaleFont(14),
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
    borderRadius: BorderRadius.button,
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
  helpCard: {
    backgroundColor: '#0F182B',
    marginTop: SECTION_GAP,
    marginHorizontal: HP,
    borderRadius: BorderRadius.lg,
    paddingLeft: scaleFont(21),
    paddingRight: scaleFont(13),
    paddingVertical: Spacing.hp,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  helpRing: {
    position: 'absolute',
    right: -scaleFont(45),
    bottom: -scaleFont(40),
    width: scaleFont(96),
    height: scaleFont(96),
    borderRadius: scaleFont(48),
    borderWidth: Spacing.md,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  helpCardContent: {
    flex: 1,
  },
  helpImage: {
    width: scaleFont(98),
    height: scaleFont(123),
  },
  helpCardTitle: {
    ...SECTION_HEADING,
    marginBottom: scaleFont(12),
    color: '#FFF',
  },
  helpCardSubtitle: {
    fontFamily: 'NotoSansDevanagari-Regular',
    fontSize: FontSizes.body,
    lineHeight: scaleLineHeight(18),
    marginBottom: SECTION_CONTENT_GAP,
    color: 'rgba(255,255,255,0.65)',
  },
  helpButtonsContainer: {
    flexDirection: 'row',
    gap: scaleFont(14),
  },
  helpButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleFont(6),
    minHeight: scaleFont(40),
    paddingHorizontal: Spacing.xs,
    borderRadius: scaleFont(8),
  },
  chatButton: {
    backgroundColor: '#F7B500',
  },
  callButton: {
    backgroundColor: '#273041',
  },
  helpButtonText: {
    ...BOLD_BODY,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  chatButtonText: {
    color: '#0F0202',
  },
  benefitsBlock: {
    marginTop: SECTION_GAP,
    paddingTop: Spacing.xxl + Spacing.md,
    paddingBottom: SECTION_GAP,
    paddingHorizontal: HP,
  },
  sectionHeaderMini: {
    marginBottom: Spacing.xl,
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
    paddingHorizontal: scaleFont(22),
    gap: BENEFIT_GAP,
  },
  benefitOfferCard: {
    borderRadius: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: Spacing.lg,
    minHeight: Math.round(CARD_WIDTH / 2),
    width: CARD_WIDTH,
    overflow: 'hidden',
  },
  insuranceCard: {
    paddingLeft: scaleFont(22),
    backgroundColor: '#E3EDFC',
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
  insuranceContent: {
    paddingTop: scaleFont(22),
  },
  benefitOfferIconWrap: {
    width: scaleFont(60),
    aspectRatio: 1,
    borderRadius: BorderRadius.pill,
    marginRight: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  referralSubtitle: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
    letterSpacing: 0.17,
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
    borderRadius: scaleFont(8),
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
    marginTop: scaleFont(26),
    alignSelf: 'center',
    width: Math.round(SW * 345 / 390),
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
    marginHorizontal: scaleFont(39),
    lineHeight: scaleLineHeight(21),
  },
  jobsGivenNumber: {
    marginLeft: scaleFont(33),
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
    paddingHorizontal: WHY_INSET,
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
  },
  jobsStatDivider: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.14)',
  },
  jobsStatText: {
    ...BOLD_BODY,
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
    paddingHorizontal: HP / 2,
  },
  faqDecorIcon: {
    position: 'absolute',
    left: -Spacing.lg,
    bottom: '100%',
    marginBottom: Spacing.sm,
  },
  faqCard: {
    backgroundColor: '#ECF4FB80',
    borderRadius: BorderRadius.button,
    overflow: 'hidden',
    paddingHorizontal: HP / 2,
    paddingTop: Spacing.hp,
    paddingBottom: Spacing.xl + Spacing.sm,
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
    marginBottom: Spacing.sm,
  },
  actionCtaPulse: {
    alignSelf: 'flex-start',
  },
});
