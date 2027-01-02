import React, {useEffect, useRef, useState} from 'react';
import {
  Animated,
  Easing,
  LayoutAnimation,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Svg, {Circle, Path, type SvgProps} from 'react-native-svg';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {ScreenHeader} from '../../components/ScreenHeader';
import {ProfilePhoto} from '../../components/ProfilePhoto';
import {SupportBanner} from '../../components/SupportBanner';
import {useAuth, useTheme, useThemePreference} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {BorderRadius, FontSizes, Layout, Spacing, Typography, scaleFont, scaleLineHeight} from '../../constants';
import type {AppStackParamList} from '../../navigation/types';
import ProfileIcon from '../../assets/icons/profileTab.svg';
import ApplicationsIcon from '../../assets/icons/documents.svg';
import EarningsIcon from '../../assets/icons/earning.svg';
import BankIcon from '../../assets/icons/bank.svg';
import GiftIcon from '../../assets/icons/giftBlue.svg';
import InfoIcon from '../../assets/icons/info.svg';
import LockIcon from '../../assets/icons/lock.svg';
import DocumentIcon from '../../assets/icons/document.svg';
import BellIcon from '../../assets/icons/bell.svg';
import LogoutIcon from '../../assets/icons/logout.svg';
import DeleteIcon from '../../assets/icons/delete.svg';

type MenuProps = {withTabBar?: boolean};
// Items without onPress are not built yet and render disabled.
type MenuItem = {
  label: string;
  Icon: React.FC<SvgProps>;
  size?: number;
  detail?: string | null;
  expanded?: boolean;
  onPress?: () => void;
};

function Chevron({color, expanded}: {color: string; expanded?: boolean}) {
  return (
    <Svg width={14} height={16} viewBox="0 0 14 16" fill="none" pointerEvents="none">
      <Path
        d={expanded ? 'M2 5.5l5 5 5-5' : 'M4.5 3l5 5-5 5'}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SettingsIcon(props: SvgProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <Path
        fillRule="evenodd"
        d="M12 0l3.5 3.5h5v5L24 12l-3.5 3.5v5h-5L12 24l-3.5-3.5h-5v-5L0 12l3.5-3.5v-5h5ZM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"
      />
    </Svg>
  );
}

// Square, so it lines up with the other menu icons.
function GiftMenuIcon(props: SvgProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <Path
        fillRule="evenodd"
        d="M3 7h8v4.5H3zM13 7h8v4.5h-8zM4 13h7v9H5a1 1 0 0 1-1-1zM13 13h7v8a1 1 0 0 1-1 1h-6zM8 1.5C5.8 1.5 5 4.4 6.6 6h5C11.2 3.4 9.9 1.5 8 1.5Zm.1 1.8c.7 0 1.2.6 1.5 1.3H8.100a.65.65 0 0 1 0-1.3ZM16 1.5c2.2 0 3 2.9 1.4 4.5h-5c.4-2.6 1.7-4.5 3.6-4.5Zm-.1 1.8c-.7 0-1.2.6-1.5 1.3h1.5a.65.65 0 0 0 0-1.3Z"
      />
    </Svg>
  );
}

function PlusCircleIcon({fill, ...props}: SvgProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props} fill="none" stroke={fill} strokeWidth={2}>
      <Circle cx={12} cy={12} r={10} />
      <Path d="M12 8v8M8 12h8" strokeLinecap="round" />
    </Svg>
  );
}

function LocationIcon(props: SvgProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <Path fillRule="evenodd" d="M12 1a9 9 0 0 0-7 14.7L12 24l7-8.3A9 9 0 0 0 12 1Zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
    </Svg>
  );
}

function ProfileCard() {
  const {colors, isDark} = useTheme();
  const {vendorName, vendorMobile} = useAuth();
  const name = vendorName?.trim();
  const initial = name?.charAt(0).toUpperCase();
  const phone = vendorMobile ? `+91 ${vendorMobile}` : 'मोबाइल नंबर उपलब्ध नहीं है';

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={['मेरी प्रोफाइल', name, phone].filter(Boolean).join(', ')}
      disabled
      style={[styles.card, styles.profile, isDark && {backgroundColor: colors.surface}]}>
      <View style={[styles.avatar, isDark && {backgroundColor: colors.avatarBackground}]}>
        <View style={[styles.initialCircle, isDark && {backgroundColor: colors.avatarOverlay}]}>
          <ProfilePhoto>
            {initial ? (
              <Text style={[styles.initial, {color: colors.text}]}>{initial}</Text>
            ) : (
              <ProfileIcon width={Spacing.lg} height={Spacing.lg} fill={colors.textSecondary} />
            )}
          </ProfilePhoto>
        </View>
        <View style={[styles.statusDot, {borderColor: colors.background}, isDark && {backgroundColor: colors.success}]} />
      </View>
      <View style={styles.flex}>
        {!!name && <Text numberOfLines={1} style={[styles.name, {color: colors.text}]}>{name}</Text>}
        {!!phone && (
          <Text style={[styles.phone, {color: isDark ? colors.textSecondary : colors.textMuted}]}>
            {phone}
          </Text>
        )}
      </View>
      <Chevron color={colors.dotInactive} />
    </TouchableOpacity>
  );
}

const themeOptions = [
  {mode: 'light', label: 'Light'},
  {mode: 'dark', label: 'Dark'},
  {mode: 'system', label: 'System'},
] as const;
const THEME_OPTION_WIDTH = Math.max(48, scaleFont(72));

function ThemeSelector({reduceMotion}: {reduceMotion: boolean}) {
  const {colors} = useTheme();
  const {themeMode, setThemeMode} = useThemePreference();
  const offset = themeOptions.findIndex(option => option.mode === themeMode) * THEME_OPTION_WIDTH;
  const translateX = useRef(new Animated.Value(offset)).current;

  useEffect(() => {
    if (reduceMotion) {
      translateX.setValue(offset);
      return;
    }
    const slide = Animated.timing(translateX, {
      toValue: offset,
      duration: 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    slide.start();
    return () => slide.stop();
  }, [offset, reduceMotion, translateX]);

  return (
    <View style={styles.themeRow}>
      <Text style={[Typography.body, {color: colors.text}]}>Theme</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Theme"
        style={styles.themeOptions}>
        <View pointerEvents="none" style={[styles.themeTrack, {backgroundColor: colors.surface}]}>
          <Animated.View style={[styles.themeIndicator, {backgroundColor: colors.primaryLight, transform: [{translateX}]}]} />
        </View>
        {themeOptions.map(({mode, label}) => {
          const checked = themeMode === mode;
          return (
            <TouchableOpacity
              key={mode}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{checked}}
              activeOpacity={0.75}
              onPress={() => setThemeMode(mode)}
              style={styles.themeOption}>
              <Text style={[styles.themeLabel, {color: checked ? colors.text : colors.textSecondary}]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

type SectionProps = {
  title: string;
  variant: 'payments' | 'about' | 'account';
  items: MenuItem[];
};

function MenuSection({title, variant, items}: SectionProps) {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, {color: colors.text}]}>{title}</Text>
      <View style={[styles.card, isDark && {backgroundColor: colors.surface}, styles[variant]]}>
        {items.map(({label, Icon, size = 18, detail, expanded, onPress}, index) => (
          <TouchableOpacity
            key={label}
            accessibilityRole="button"
            aria-expanded={expanded}
            accessibilityLabel={detail ? `${label}: ${detail}` : label}
            activeOpacity={0.5}
            disabled={!onPress}
            style={[styles.row, !onPress && styles.disabled]}
            onPress={onPress}>
            {index > 0 && (
              <View style={[styles.divider, isDark && {backgroundColor: colors.border}]} />
            )}
            <View pointerEvents="none" style={styles.icon}>
              <Icon width={scaleFont(size)} height={scaleFont(size)} fill={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={[variant === 'about' ? Typography.body : styles.rowTitle, {color: muted}]}>
                {label}
              </Text>
              {!!detail && <Text numberOfLines={1} style={[Typography.caption, {color: muted}]}>{detail}</Text>}
            </View>
            <Chevron color={muted} expanded={expanded} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function SupportAndReferral({onRefer}: {onRefer: () => void}) {
  const {colors, isDark} = useTheme();
  return (
    <>
      <SupportBanner style={styles.support} />
      <TouchableOpacity accessibilityRole="button" style={styles.referralAction} onPress={onRefer}>
        <LinearGradient
          colors={[colors.primaryLight, colors.surface]}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 0}}
          style={styles.referral}>
          <View style={[styles.bubble, styles.topBubble, {backgroundColor: colors.textBlue}]} />
          <View style={[styles.bubble, styles.bottomBubble, {backgroundColor: colors.textBlue}]} />
          <View style={styles.flex}>
            <Text style={[styles.referralTitle, {color: colors.text}]}>रेफर करें और बोनस कमाएं</Text>
            <Text style={[styles.referralText, {color: isDark ? colors.textSecondary : colors.text}]}>
              अपनी सहेली को हमारे साथ काम दिलवाएं और बोनस पाएं।
            </Text>
          </View>
          <GiftIcon width={scaleFont(33)} height={scaleFont(52)} style={styles.gift} />
          <Chevron color={colors.textBlue} />
        </LinearGradient>
      </TouchableOpacity>
    </>
  );
}

export function ProfileSettingsScreen() {
  return <ProfileMenu />;
}

export function ProfileMenu({withTabBar}: MenuProps) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const {signOut, vendorLocation} = useAuth();
  const reduceMotion = useReducedMotion();
  const [settingsOpen, setSettingsOpen] = useState(false);

  function toggleSettings() {
    if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSettingsOpen(open => !open);
  }

  const settings: MenuItem[] = [];
  if (__DEV__) {
    settings.push({label: 'My Settings', Icon: SettingsIcon, size: 21, expanded: settingsOpen, onPress: toggleSettings});
    if (settingsOpen) {
      settings.push(
        {label: 'Job Location', Icon: LocationIcon, detail: vendorLocation, onPress: () => navigation.navigate('EditLocation')},
        {label: 'KYC / डॉक्यूमेंट्स', Icon: DocumentIcon},
        {label: 'सेवा प्रदाता अनुबंध', Icon: DocumentIcon, onPress: () => navigation.navigate('Agreement')},
        {label: 'नोटिफिकेशन सेटिंग्स', Icon: BellIcon},
        {label: 'नई शिफ्ट बनाएं (Create Shift)', Icon: PlusCircleIcon, onPress: () => navigation.navigate('CreateShift')},
        {label: 'Location Debug', Icon: LocationIcon, onPress: () => navigation.navigate('LocationDebug')},
      );
    }
  }

  return (
    <ScreenWrapper>
      {/* The bottom tab has nothing to go back to, so only the hamburger route gets a header. */}
      {!withTabBar && <ScreenHeader title="प्रोफाइल" />}
      <ScrollView
        testID="profile-menu"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, withTabBar && styles.tabContent]}>
        <ProfileCard />
        <MenuSection title="Jobs & Payments" variant="payments" items={[
          {label: 'मेरे नौकरी आवेदन', Icon: ApplicationsIcon, size: 14},
          {label: 'मेरी कमाई', Icon: EarningsIcon, onPress: () => navigation.navigate('Earnings')},
          {label: 'बैंक खाता', Icon: BankIcon, onPress: () => navigation.navigate('BankAccount')},
          {label: 'रेफर करें और कमाएं', Icon: GiftMenuIcon, onPress: () => navigation.navigate('ReferEarn')},
        ]} />
        <SupportAndReferral onRefer={() => navigation.navigate('ReferEarn')} />
        <MenuSection title="About" variant="about" items={[
          ...settings,
          {label: 'About Momkidcare', Icon: InfoIcon, onPress: () => navigation.navigate('About')},
          {label: 'Privacy Policy', Icon: LockIcon, size: 22, onPress: () => navigation.navigate('Privacy')},
          {label: 'Terms and Condition', Icon: DocumentIcon, size: 20, onPress: () => navigation.navigate('Terms')},
        ]} />
        <MenuSection title="My Account" variant="account" items={[
          {label: 'लॉग आउट', Icon: LogoutIcon, size: 16, onPress: signOut},
          {label: 'मेरा अकाउंट डिलीट करें', Icon: DeleteIcon, size: 20},
        ]} />
        <ThemeSelector reduceMotion={reduceMotion} />
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  disabled: {opacity: 0.4},
  content: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: 48},
  tabContent: {paddingTop: Spacing.lg, paddingBottom: Spacing.tabBarSpace + Spacing.md},
  card: {backgroundColor: '#F9F9F9', borderRadius: BorderRadius.container},
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: scaleFont(31),
    paddingRight: scaleFont(12),
    paddingVertical: 15,
    gap: Spacing.md,
  },
  avatar: {
    width: scaleFont(49),
    aspectRatio: 1,
    backgroundColor: '#CCE2F8',
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialCircle: {
    width: scaleFont(39),
    aspectRatio: 1,
    borderRadius: BorderRadius.pill,
    backgroundColor: '#E5F0FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {...Typography.h2, fontWeight: '600'},
  statusDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: scaleFont(12),
    aspectRatio: 1,
    borderRadius: BorderRadius.pill,
    borderWidth: 2,
    backgroundColor: '#6DD400',
  },
  name: {...Typography.h2, lineHeight: scaleLineHeight(25)},
  phone: {...Typography.caption, lineHeight: scaleLineHeight(16)},
  section: {marginTop: Layout.sectionGap},
  sectionTitle: {...Typography.body, fontSize: FontSizes.subtitle, letterSpacing: 0.3},
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Layout.contentGap,
  },
  themeOptions: {flexDirection: 'row'},
  themeTrack: {
    ...StyleSheet.absoluteFillObject,
    top: 5,
    bottom: 5,
    borderRadius: BorderRadius.button,
  },
  themeIndicator: {flex: 1, width: THEME_OPTION_WIDTH, borderRadius: BorderRadius.button},
  themeOption: {
    width: THEME_OPTION_WIDTH,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
  },
  themeLabel: {...Typography.bodyBold, fontSize: FontSizes.sm2, textAlign: 'center'},
  payments: {marginTop: Layout.itemGap, paddingVertical: Spacing.sm},
  about: {marginTop: Layout.itemGap, paddingVertical: Spacing.sm},
  account: {marginTop: Layout.itemGap, paddingVertical: Spacing.sm},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingLeft: scaleFont(18),
    paddingRight: scaleFont(12),
    paddingVertical: Spacing.sm,
    gap: scaleFont(12),
  },
  icon: {width: scaleFont(18), alignItems: 'center'},
  rowTitle: {...Typography.bodyBold, letterSpacing: -0.2},
  divider: {
    position: 'absolute',
    top: 0,
    left: scaleFont(18) * 2 + scaleFont(12),
    right: scaleFont(12),
    height: 1,
    backgroundColor: '#EBEBEB',
  },
  support: {marginTop: Layout.sectionGap},
  referralAction: {marginTop: Layout.sectionGap},
  referral: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.container,
    overflow: 'hidden',
    paddingLeft: scaleFont(18),
    paddingRight: scaleFont(12),
    paddingVertical: Spacing.md,
  },
  referralTitle: {...Typography.bodyBold, fontSize: FontSizes.sm2, letterSpacing: -0.3},
  referralText: {...Typography.caption, lineHeight: scaleLineHeight(15), letterSpacing: -0.4},
  gift: {marginLeft: Spacing.md, marginRight: scaleFont(28)},
  bubble: {
    position: 'absolute',
    width: scaleFont(34),
    aspectRatio: 1,
    opacity: 0.2,
    borderRadius: BorderRadius.xl,
    transform: [{rotate: '24deg'}],
  },
  topBubble: {top: -scaleFont(14), left: -2},
  bottomBubble: {bottom: -scaleFont(12), right: -1},
});
