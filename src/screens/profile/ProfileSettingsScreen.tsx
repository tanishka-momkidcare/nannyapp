import React, {useState} from 'react';
import {
  Image,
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
import {useAuth, useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {BorderRadius, FontSizes, Spacing, Typography, scaleFont, scaleLineHeight} from '../../constants';
import type {AppStackParamList} from '../../navigation/types';
import ProfileIcon from '../../assets/icons/profileTab.svg';
import JobsIcon from '../../assets/icons/jobsTab.svg';
import CourseIcon from '../../assets/icons/courseTab.svg';
import IDCardIcon from '../../assets/icons/idCardTab.svg';
import ApplicationsIcon from '../../assets/icons/documents.svg';
import EarningsIcon from '../../assets/icons/earning.svg';
import BankIcon from '../../assets/icons/bank.svg';
import ChatIcon from '../../assets/icons/chat.svg';
import PhoneIcon from '../../assets/icons/phone.svg';
import GiftIcon from '../../assets/icons/giftBlue.svg';
import InfoIcon from '../../assets/icons/info.svg';
import LockIcon from '../../assets/icons/lock.svg';
import DocumentIcon from '../../assets/icons/document.svg';
import BellIcon from '../../assets/icons/bell.svg';
import LogoutIcon from '../../assets/icons/logout.svg';
import DeleteIcon from '../../assets/icons/delete.svg';
import menuSupport from '../../assets/menuSupport.png';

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
  const {vendorName, vendorMobile, isDevPreview} = useAuth();
  const name = vendorName?.trim();
  const initial = name?.charAt(0).toUpperCase();
  const phone = isDevPreview ? null : vendorMobile ? `+91 ${vendorMobile}` : 'मोबाइल नंबर उपलब्ध नहीं है';

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={['मेरी प्रोफाइल', name, phone].filter(Boolean).join(', ')}
      disabled
      style={[styles.card, styles.profile, isDark && {backgroundColor: colors.surface}]}>
      <View style={[styles.avatar, isDark && {backgroundColor: colors.avatarBackground}]}>
        <View style={[styles.initialCircle, isDark && {backgroundColor: colors.avatarOverlay}]}>
          {initial ? (
            <Text style={[styles.initial, {color: colors.text}]}>{initial}</Text>
          ) : (
            <ProfileIcon width={Spacing.lg} height={Spacing.lg} fill={colors.textSecondary} />
          )}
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

type SectionProps = {
  title: string;
  variant: 'services' | 'payments' | 'about' | 'account';
  items: MenuItem[];
};

function MenuSection({title, variant, items}: SectionProps) {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const plain = variant === 'services';
  return (
    <View style={[styles.section, variant === 'payments' && styles.afterServices]}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, {color: colors.text}]}>{title}</Text>
      <View style={[!plain && styles.card, !plain && isDark && {backgroundColor: colors.surface}, styles[variant]]}>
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
              <View style={[styles.divider, plain && styles.serviceDivider, isDark && {backgroundColor: colors.border}]} />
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

function SupportAndReferral() {
  const {colors, isDark} = useTheme();
  return (
    <>
      <View style={styles.support}>
        <Text accessibilityRole="header" style={[styles.helpTitle, {color: colors.textDark}]}>
          क्या आपको मदद चाहिए?
        </Text>
        <LinearGradient
          colors={isDark ? ['#704957', '#554075'] : ['#C89189', '#B28AA0', '#9B81BA']}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 0}}
          style={styles.helpCard}>
          <View style={styles.helpCopy}>
            <Text style={styles.helpText}>हमारे जॉब सलाहकार आपकी मदद करने के लिए तैयार हैं।</Text>
            <View style={styles.helpActions}>
              <TouchableOpacity
                accessibilityRole="button"
                disabled
                style={[styles.helpTarget, styles.disabled]}>
                <View style={[styles.helpButton, styles.chat]}>
                  <ChatIcon width={FontSizes.body} height={FontSizes.body} color="#FFFFFF" />
                  <Text style={styles.helpLabel}>चैट करें</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                disabled
                style={[styles.helpTarget, styles.disabled]}>
                <View style={[styles.helpButton, styles.call]}>
                  <PhoneIcon width={FontSizes.sm} height={FontSizes.sm} fill="#FFFFFF" />
                  <Text style={styles.helpLabel}>कॉल करें</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>
        <View pointerEvents="none" style={styles.agent}>
          <Image source={menuSupport} resizeMode="contain" accessible={false} style={styles.agentImage} />
        </View>
      </View>
      <TouchableOpacity accessibilityRole="button" disabled style={[styles.referralAction, styles.disabled]}>
        <LinearGradient
          colors={isDark ? [colors.iconCircleBackground, colors.surface] : ['#DAE4F9', '#F6F8FD']}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 0}}
          style={styles.referral}>
          <View style={[styles.bubble, styles.topBubble, {backgroundColor: colors.textBlue}]} />
          <View style={[styles.bubble, styles.bottomBubble, {backgroundColor: colors.textBlue}]} />
          <View style={styles.flex}>
            <Text style={[styles.referralTitle, {color: colors.text}]}>रेफर करें और बोनस कमाएं</Text>
            <Text style={[styles.referralText, isDark && {color: colors.textSecondary}]}>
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
  const {colors} = useTheme();
  const {signOut, vendorLocation} = useAuth();
  const reduceMotion = useReducedMotion();
  const [settingsOpen, setSettingsOpen] = useState(false);

  function toggleSettings() {
    if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSettingsOpen(open => !open);
  }

  const settings: MenuItem[] = [
    {label: 'Job Location', Icon: LocationIcon, detail: vendorLocation, onPress: () => navigation.navigate('EditLocation')},
    {label: 'KYC / डॉक्यूमेंट्स', Icon: DocumentIcon},
    {label: 'नोटिफिकेशन सेटिंग्स', Icon: BellIcon},
    {label: 'नई शिफ्ट बनाएं (Create Shift)', Icon: PlusCircleIcon, onPress: () => navigation.navigate('CreateShift')},
  ];
  if (__DEV__) {
    settings.push({label: 'Location Debug', Icon: LocationIcon, onPress: () => navigation.navigate('LocationDebug')});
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
        <MenuSection title="Your Services" variant="services" items={[
          {label: 'नौकरियां', Icon: JobsIcon},
          {label: 'कोर्स', Icon: CourseIcon},
          {label: 'आईडी कार्ड', Icon: IDCardIcon},
        ]} />
        <MenuSection title="Jobs & Payments" variant="payments" items={[
          {label: 'मेरे नौकरी आवेदन', Icon: ApplicationsIcon, size: 14},
          {label: 'मेरी कमाई', Icon: EarningsIcon},
          {label: 'बैंक खाता', Icon: BankIcon, onPress: () => navigation.navigate('BankAccount')},
        ]} />
        <SupportAndReferral />
        <MenuSection title="About" variant="about" items={[
          {label: 'My Settings', Icon: SettingsIcon, size: 21, expanded: settingsOpen, onPress: toggleSettings},
          ...(settingsOpen ? settings : []),
          {label: 'About Mkc', Icon: InfoIcon},
          {label: 'Privacy Policy', Icon: LockIcon, size: 22},
          {label: 'Terms and Condition', Icon: DocumentIcon, size: 20},
        ]} />
        <MenuSection title="My Account" variant="account" items={[
          {label: 'लॉग आउट', Icon: LogoutIcon, size: 16, onPress: signOut},
          {label: 'मेरा अकाउंट डिलीट करें', Icon: DeleteIcon, size: 20},
        ]} />
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  disabled: {opacity: 0.4},
  content: {paddingHorizontal: '7.69%', paddingTop: Spacing.md, paddingBottom: 48},
  tabContent: {paddingTop: Spacing.lg, paddingBottom: Spacing.tabBarSpace + Spacing.md},
  card: {backgroundColor: '#F9F9F9', borderRadius: BorderRadius.button},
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
  section: {marginTop: 36},
  afterServices: {marginTop: 21},
  sectionTitle: {...Typography.body, fontSize: FontSizes.subtitle, letterSpacing: 0.3},
  services: {backgroundColor: 'transparent'},
  payments: {marginTop: 12, paddingTop: 8, paddingBottom: 20},
  about: {marginTop: 12, paddingVertical: 5},
  account: {marginTop: 12, paddingTop: 10, paddingBottom: 11},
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
  serviceDivider: {backgroundColor: '#E7E7E7'},
  support: {marginTop: 41},
  helpTitle: {
    ...Typography.bodyBold,
    fontSize: scaleFont(15.5),
    lineHeight: scaleLineHeight(22),
    marginLeft: Spacing.md,
    maxWidth: '55%',
    marginBottom: scaleFont(5),
  },
  helpCard: {borderRadius: BorderRadius.button, minHeight: scaleFont(85), justifyContent: 'center'},
  helpCopy: {marginLeft: Spacing.md, width: '53%', paddingTop: scaleFont(11)},
  helpText: {...Typography.caption, lineHeight: scaleLineHeight(14), letterSpacing: -0.4, color: '#FFFFFF'},
  helpActions: {flexDirection: 'row', flexWrap: 'wrap', gap: scaleFont(8)},
  helpTarget: {minHeight: 44, justifyContent: 'center'},
  helpButton: {
    minHeight: scaleFont(34),
    minWidth: scaleFont(80),
    paddingHorizontal: scaleFont(8),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scaleFont(5),
    borderRadius: scaleFont(7),
  },
  chat: {backgroundColor: '#F7B500'},
  call: {backgroundColor: '#273041'},
  helpLabel: {...Typography.caption, fontSize: FontSizes.sm2, fontWeight: '600', color: '#FFFFFF'},
  agent: {position: 'absolute', right: Spacing.sm, bottom: 0, width: '34.55%', aspectRatio: 1},
  agentImage: {width: '100%', height: '100%'},
  referralAction: {marginTop: 48},
  referral: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.button,
    overflow: 'hidden',
    paddingLeft: scaleFont(18),
    paddingRight: scaleFont(12),
    paddingVertical: scaleFont(9),
  },
  referralTitle: {...Typography.bodyBold, fontSize: FontSizes.sm2, letterSpacing: -0.3},
  referralText: {...Typography.caption, lineHeight: scaleLineHeight(15), letterSpacing: -0.4, color: '#2D3142'},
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
