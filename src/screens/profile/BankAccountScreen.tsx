import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Alert, Animated, AppState, Easing, LayoutAnimation, StyleSheet, Switch, Text, TextInput, TextInputProps, TouchableOpacity, View} from 'react-native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useFocusEffect, useNavigation, usePreventRemove} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {AppStackParamList} from '../../navigation/types';
import Svg, {Circle, Defs, Path, RadialGradient, Stop, type SvgProps} from 'react-native-svg';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {ScreenHeader} from '../../components/ScreenHeader';
import {Glyph, type GlyphName} from '../../components/Glyph';
import {FaqItem} from '../../components/FaqItem';
import {Enter} from '../../components/Motion';
import {useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {BorderRadius, FontSizes, Layout, Spacing, Typography, scaleFont, scaleLineHeight} from '../../constants';
import {pickProofFile, type ProofFile} from '../../services/pickProofFile';
import {savePassbook} from '../../services/savePassbook';
import {
  addPassbook,
  createBankAccount,
  deleteBankAccount,
  deletePassbook,
  downloadPassbook,
  HOLDER_RELATIONS,
  listBankAccounts,
  toggleBankPrimary,
  updateBankAccount,
  type AccountType,
  type BankAccount,
  type BankDetails,
  type HolderRelation,
  type PassbookFile,
} from '../../services/bankApi';
import HolderIcon from '../../assets/icons/profileTab.svg';
import CardIcon from '../../assets/icons/card.svg';
import IfscIcon from '../../assets/icons/calculator.svg';
import UploadIcon from '../../assets/icons/upload.svg';
import BankIcon from '../../assets/icons/bank.svg';
import WalletIcon from '../../assets/icons/wallet.svg';
import GiftIcon from '../../assets/icons/giftBlue.svg';
import ShieldIcon from '../../assets/icons/shield.svg';
import TrashIcon from '../../assets/icons/delete.svg';
import LinearGradient from 'react-native-linear-gradient';
import {Button} from '../../components/Button';

const ACCOUNT_TYPES = ['बचत (Saving)', 'चालू (Current)'];
const ACCOUNT_ROLES = ['मुख्य (Primary)', 'दूसरा (Secondary)'];
const RELATION_LABELS: Record<HolderRelation, string> = {
  Self: 'स्वयं', Mother: 'माँ', Father: 'पिता', Brother: 'भाई', Sister: 'बहन', Spouse: 'जीवनसाथी', Other: 'अन्य',
};
// Same order as ACCOUNT_TYPES.
const API_TYPES: AccountType[] = ['Saving', 'Current'];
const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const MAX_ACCOUNTS = 2;
const MAX_PROOFS = 3;

type Notice = {text: string; failed?: boolean};

function confirmPriority(message: string) {
  return new Promise<boolean>(resolve => {
    Alert.alert('भुगतान की प्राथमिकता', message, [
      {text: 'रद्द करें', style: 'cancel', onPress: () => resolve(false)},
      {text: 'पुष्टि करें', onPress: () => resolve(true)},
    ], {cancelable: true, onDismiss: () => resolve(false)});
  });
}

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const BANK_FAQS = [
  {
    q: 'मुख्य खाता क्या होता है?',
    a: 'मुख्य खाता वह है जिसे आपने भुगतान के लिए चुना है। खाता चुनने और बैंक की जानकारी वेरिफाई होने के चरण अलग हैं।',
  },
  {
    q: 'मैं कितने बैंक खाते जोड़ सकती हूँ?',
    a: 'आप ज़्यादा से ज़्यादा 2 बैंक खाते जोड़ सकती हैं। इनमें से एक आपका मुख्य खाता होगा।',
  },
  {
    q: 'चेक या पासबुक की फोटो क्यों ज़रूरी है?',
    a: 'कैंसल्ड चेक या पासबुक के पहले पेज से हमारी टीम आपके खाते की जांच करती है, ताकि आपका पैसा सही खाते में जाए। जांच पूरी होने पर खाते पर "वेरिफाइड" दिखेगा।',
  },
  {
    q: 'IFSC कोड कहाँ मिलेगा?',
    a: 'IFSC कोड आपकी पासबुक के पहले पेज या चेक पर छपा होता है। यह 11 अक्षरों का होता है, जैसे SBIN0001234।',
  },
];

function AccountUse({icon, tint, title, text}: {icon: React.ReactNode; tint: string; title: string; text: string}) {
  const {colors, isDark} = useTheme();
  return (
    <View style={styles.useRow}>
      <View style={[styles.useIcon, {backgroundColor: isDark ? colors.iconCircleBackground : tint}]}>{icon}</View>
      <View style={styles.flex}>
        <Text style={[styles.useTitle, {color: colors.text}]}>{title}</Text>
        <Text style={[styles.useText, {color: isDark ? colors.textSecondary : colors.textMuted}]}>{text}</Text>
      </View>
    </View>
  );
}

/** What the account is used for, how it's protected, and common questions. */
function AccountInfo({reduceMotion}: {reduceMotion: boolean}) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const {colors, isDark} = useTheme();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const green = isDark ? colors.success : '#1E8A55';

  return (
    <>
      <Text accessibilityRole="header" style={[styles.sectionTitle, styles.infoSection, {color: colors.text}]}>
        इस खाते में क्या आता है?
      </Text>
      <View style={[styles.uses, {backgroundColor: colors.inputBackground}]}>
        <AccountUse
          icon={<WalletIcon width={scaleFont(20)} height={scaleFont(20)} fill={green} />}
          tint="#EAF8F0"
          title="पहले महीने की सैलरी"
          text="पहले महीने की सैलरी के भुगतान के लिए मुख्य खाते का वेरिफिकेशन ज़रूरी है।"
        />
        <View style={[styles.divider, {backgroundColor: colors.border}]} />
        <AccountUse
          icon={<GiftIcon width={scaleFont(20)} height={scaleFont(32)} />}
          tint="#E3ECFC"
          title="रेफरल बोनस"
          text="सहेली की जॉब का 1 महीना पूरा होने पर ₹1000 तक का बोनस।"
        />
        <View style={[styles.divider, {backgroundColor: colors.border}]} />
        <TouchableOpacity accessibilityRole="button" onPress={() => navigation.navigate('Earnings', undefined, {pop: true})} style={styles.earningsLink}>
          <Text style={[styles.earningsText, {color: colors.primary}]}>मेरी कमाई देखें  ›</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.safe, {backgroundColor: isDark ? colors.surface : '#F3FBF7'}]}>
        <ShieldIcon width={scaleFont(18)} height={scaleFont(18)} fill={green} />
        <Text style={[styles.safeText, {color: green}]}>
          आपकी बैंक जानकारी सुरक्षित रखी जाती है और सिर्फ़ आपके भुगतान के लिए इस्तेमाल होती है। खाता संख्या स्क्रीन पर छिपी
          रहती है।
        </Text>
      </View>

      <Text accessibilityRole="header" style={[styles.sectionTitle, styles.infoSection, {color: colors.text}]}>
        अक्सर पूछे जाने वाले प्रश्न
      </Text>
      {BANK_FAQS.map((item, index) => (
        <FaqItem
          key={item.q}
          item={item}
          isExpanded={openFaq === index}
          reduceMotion={reduceMotion}
          onToggle={() => setOpenFaq(open => (open === index ? null : index))}
        />
      ))}
    </>
  );
}

function PinIcon(props: SvgProps) {
  return (
    <Svg viewBox="0 0 24 24" {...props}>
      <Path fillRule="evenodd" d="M12 1a9 9 0 0 0-7 14.7L12 24l7-8.3A9 9 0 0 0 12 1Zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
    </Svg>
  );
}

type FieldProps = TextInputProps & {label: string; Icon: React.FC<SvgProps>; inputRef?: React.Ref<TextInput>};

// Filled fields without outlines; the focused one is tinted.
function Field({label, Icon, inputRef, ...input}: FieldProps) {
  const {colors} = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, {color: colors.text}]}>{label}</Text>
      <View style={[styles.control, {backgroundColor: focused ? colors.selectedRow : colors.inputBackground}]}>
        <Icon width={scaleFont(20)} height={scaleFont(20)} fill={focused ? colors.primary : colors.textSecondary} />
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor={colors.inputPlaceholder}
          underlineColorAndroid="transparent"
          returnKeyType="next"
          submitBehavior="submit"
          style={[styles.input, {color: colors.text}]}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...input}
        />
      </View>
    </View>
  );
}

async function downloadProof(accountId: string, file: PassbookFile): Promise<Notice | null> {
  try {
    const blob = await downloadPassbook(accountId, file.id);
    const result = await savePassbook(blob, file.fileName, file.fileType);
    return result === 'saved' ? {text: 'फ़ाइल Downloads में सेव हो गई'} : null;
  } catch {
    return {text: 'फ़ाइल डाउनलोड नहीं हो पाई। दोबारा कोशिश करें।', failed: true};
  }
}

function AccountNumber({account, ink}: {account: BankAccount; ink: string}) {
  const {colors} = useTheme();
  const reduceMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(1)).current;
  const [visible, setVisible] = useState(false);
  const hide = useCallback(() => {
    progress.setValue(1);
    setVisible(false);
  }, [progress]);

  function toggleVisibility() {
    if (!reduceMotion) {
      LayoutAnimation.configureNext({
        duration: 300,
        update: {type: LayoutAnimation.Types.easeInEaseOut},
      });
    }
    setVisible(value => !value);
    if (reduceMotion) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 300,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }

  useFocusEffect(useCallback(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') hide();
    });
    return () => {
      sub.remove();
      hide();
    };
  }, [hide]));

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(hide, 30000);
    return () => clearTimeout(timer);
  }, [visible, hide]);

  return (
    <View style={styles.cardRow}>
      <Animated.View style={[styles.numberWidth, !reduceMotion && {
        opacity: progress.interpolate({inputRange: [0, 1], outputRange: [0.35, 1]}),
      }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit ellipsizeMode="head" style={[styles.cardNumber, {color: ink}]}>
          {visible && account.accountNumber ? account.accountNumber : (
            <>
              <Text style={styles.mask}>{account.maskedAccountNumber.slice(0, -4)}</Text>
              {account.maskedAccountNumber.slice(-4)}
            </>
          )}
        </Text>
      </Animated.View>
      {account.accountNumber && <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={visible ? 'खाता संख्या छिपाएं' : 'पूरी खाता संख्या दिखाएं'}
        hitSlop={7}
        style={[styles.eye, {backgroundColor: account.isPrimary ? 'rgba(255,255,255,0.1)' : colors.inputBackground}]}
        onPress={toggleVisibility}>
        <Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth={2}>
          <Path d="M2 12Q12 -2 22 12Q12 26 2 12Z" />
          <Circle cx={12} cy={12} r={3} />
          {visible && <Path d="M4 4L20 20" />}
        </Svg>
      </TouchableOpacity>}
    </View>
  );
}

type CardProps = {
  account: BankAccount;
  busy: boolean;
  armed: boolean;
  onTogglePrimary: () => void;
  onEdit: () => void;
  onDownload: () => void;
  onDelete: () => void;
};

function AccountCard({account, busy, armed, onTogglePrimary, onEdit, onDownload, onDelete}: CardProps) {
  const {colors, isDark} = useTheme();
  const main = account.isPrimary;
  const priorityLabel = 'मुख्य खाता (Primary)';
  const ink = main ? '#FFFFFF' : colors.text;
  const muted = main ? '#AEB5C6' : colors.textSecondary;
  const secondary = isDark ? colors.surface : '#F3F4F6';
  const glowId = `bank-glow-${account.id}`;
  const glowColor = main ? '#4D99F1' : '#55B685';
  const hasProof = account.passbook.length > 0;
  const statuses: Record<BankAccount['status'], {text: string; color: string; icon: GlyphName}> = {
    Verified: {text: 'बैंक खाता वेरिफाइड है', color: isDark ? colors.success : '#2E9E68', icon: 'check'},
    'Pending Approval': {text: 'बैंक खाते की जांच हो रही है', color: colors.primary, icon: 'clock'},
    Rejected: {text: 'बैंक खाता रिजेक्ट हुआ', color: colors.danger, icon: 'warning'},
  };
  const status = statuses[account.status];

  function action(icon: GlyphName, label: string, onPress: () => void) {
    return (
      <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.cardLink} onPress={onPress}>
        <Glyph name={icon} size={scaleFont(17)} color={colors.primary} />
        <Text style={[styles.cardStrong, {color: isDark ? colors.text : '#3D4A63'}]}>{label}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.account, {backgroundColor: colors.card}]}>
      <LinearGradient
        colors={main ? ['#191F31', '#222839', '#2D3550'] : [secondary, secondary]}
        locations={main ? [0, 0.55, 1] : [0, 1]}
        useAngle
        angle={120}
        style={styles.debit}>
        <Svg width={180} height={180} style={styles.glow} pointerEvents="none">
          <Defs>
            <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={glowColor} stopOpacity={main ? 0.32 : 0.2} />
              <Stop offset="100%" stopColor={glowColor} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={90} cy={90} r={90} fill={`url(#${glowId})`} />
        </Svg>
        <View style={styles.orb} />
        <View style={styles.cardTop}>
          <View style={[styles.bankLogo, {backgroundColor: main ? 'rgba(255,255,255,0.12)' : '#E3F5EC'}]}>
            <BankIcon width={scaleFont(19)} height={scaleFont(19)} fill={main ? '#FFFFFF' : '#55B685'} />
          </View>
          <View style={styles.flex}>
            {!!account.bankName && <Text numberOfLines={1} style={[styles.bankName, {color: ink}]}>{account.bankName}</Text>}
            <Text style={[styles.cardSmall, {color: muted}]}>
              {account.accountType === 'Saving' ? 'बचत खाता (Savings)' : 'चालू खाता (Current)'}
            </Text>
          </View>
          <View style={[styles.tag, !main && {backgroundColor: colors.inputBackground}]}>
            {main && <Glyph name="check" size={scaleFont(12)} color="#7BE0AA" />}
            <Text style={[styles.cardStrong, main ? styles.tagText : {color: ink}]}>
              {main ? 'मुख्य खाता' : 'दूसरा खाता'}
            </Text>
          </View>
        </View>
        <View style={styles.numberBlock}>
          <Text style={[styles.cardSmall, {color: muted}]}>खाता संख्या ( A/C No. )</Text>
          <AccountNumber account={account} ink={ink} />
        </View>
        <View style={styles.cardNumbers}>
          <View style={styles.flex}>
            <Text style={[styles.cardSmall, {color: muted}]}>खाताधारक का नाम</Text>
            <Text style={[styles.cardValue, {color: ink}]}>{account.accountHolderName}</Text>
          </View>
          <View style={styles.cardRight}>
            <Text style={[styles.cardSmall, {color: muted}]}>IFSC CODE</Text>
            <Text style={[styles.cardValue, {color: ink}]}>{account.ifsc}</Text>
          </View>
        </View>
      </LinearGradient>
      <View style={styles.panel}>
        <View style={styles.cardRow}>
          <Glyph name={status.icon} size={scaleFont(14)} color={status.color} />
          <Text style={[styles.cardStrong, {color: status.color}]}>{status.text}</Text>
        </View>
        {!!account.rejectionReason && (
          <Text style={[styles.useText, {color: colors.danger}]}>कारण: {account.rejectionReason}</Text>
        )}
        {!!account.branch && (
          <View style={[styles.cardRow, styles.branch]}>
            <Glyph name="pin" size={scaleFont(13)} color={colors.textSecondary} />
            <Text style={[styles.flex, styles.cardSmall, {color: colors.textSecondary}]}>{account.branch}</Text>
          </View>
        )}
        {account.status !== 'Rejected' && (
          <View style={styles.priorityRow}>
            <Text style={[styles.flex, styles.useText, {color: colors.text}]}>{priorityLabel}</Text>
            <Switch
              accessibilityLabel={`${priorityLabel} ${account.maskedAccountNumber}`}
              value={main}
              disabled={busy}
              onValueChange={onTogglePrimary}
              trackColor={{false: colors.switchTrackOff, true: colors.primary}}
              thumbColor={colors.switchThumb}
            />
          </View>
        )}
        <View style={[styles.cardActions, {borderTopColor: colors.border}]}>
          {action('edit', 'बदलें', onEdit)}
          {hasProof ? action('download', 'प्रूफ फ़ाइल', onDownload) : action('upload', 'प्रूफ जोड़ें', onEdit)}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={armed ? 'पक्का?' : 'हटाएं'}
            disabled={busy}
            style={[styles.cardLink, busy && styles.dim, armed && {backgroundColor: colors.danger}]}
            onPress={onDelete}>
            <TrashIcon width={scaleFont(17)} height={scaleFont(17)} fill={armed ? '#FFFFFF' : colors.danger} />
            <Text style={[styles.cardStrong, {color: armed ? '#FFFFFF' : colors.danger}]}>{armed ? 'पक्का?' : 'हटाएं'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

/** Title above a group of cards, with "new account" beside the first one. */
function CardsHeading({title, note, count, onAdd}: {title: string; note?: string; count?: number; onAdd?: () => void}) {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  return (
    <View style={styles.cardsHead}>
      <View style={styles.flex}>
        <Text accessibilityRole="header" style={[styles.cardsTitle, {color: colors.text}]}>{title}</Text>
        {!!note && <Text style={[styles.cardSmall, {color: muted}]}>{note}</Text>}
      </View>
      {count !== undefined && (
        <View style={styles.addSide}>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={!onAdd}
            hitSlop={6}
            style={[styles.addChip, {backgroundColor: isDark ? colors.surface : '#EAF3FE'}, !onAdd && styles.dim]}
            onPress={onAdd}>
            <Glyph name="plus" size={scaleFont(13)} color={colors.primary} />
            <Text style={[styles.cardStrong, {color: colors.primary}]}>नया खाता</Text>
          </TouchableOpacity>
          <Text style={[styles.cardSmall, {color: muted}]}>{count}/{MAX_ACCOUNTS} खाते जोड़े गए</Text>
        </View>
      )}
    </View>
  );
}

export function BankAccountScreen() {
  const {colors, isDark} = useTheme();
  const insets = useSafeAreaInsets();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const reduceMotion = useReducedMotion();
  // null until the first successful load; a failed reload keeps the last list.
  const [accounts, setAccounts] = useState<BankAccount[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(false);
  const writeInFlight = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const busy = saving || refreshing || loadFailed;
  const [editingId, setEditingId] = useState<string | null>(null);
  // Delete buttons ask for a second tap.
  const [armed, setArmed] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // The account view only slides in when coming back from the form.
  const [returned, setReturned] = useState(false);
  const numberRef = useRef<TextInput>(null);
  const ifscRef = useRef<TextInput>(null);
  const bankNameRef = useRef<TextInput>(null);
  const addressRef = useRef<TextInput>(null);
  const [accountType, setAccountType] = useState(0);
  const [primary, setPrimary] = useState(false);
  const [holder, setHolder] = useState('');
  const [relation, setRelation] = useState<HolderRelation>();
  const [number, setNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [bankName, setBankName] = useState('');
  const [address, setAddress] = useState('');
  // A new account sends its proof with the form; an existing one uploads it straight away.
  const [proof, setProof] = useState<ProofFile | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), notice.failed ? 5000 : 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setAccounts(await listBankAccounts());
      setLoadFailed(false);
    } catch (error) {
      setLoadFailed(true);
      setNotice({text: (error as Error).message, failed: true});
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(null), 3000);
    return () => clearTimeout(timer);
  }, [armed]);

  function confirmTap(key: string, action: () => void) {
    if (armed === key) {
      setArmed(null);
      action();
    } else {
      setArmed(key);
    }
  }

  // Preference writes return the refreshed list. Reconcile uncertain writes before retrying.
  async function write(action: () => Promise<void | BankAccount[]>, done: string) {
    // A second tap before React disables the button would reverse a toggle.
    if (busy || writeInFlight.current) return false;
    writeInFlight.current = true;
    setSaving(true);
    setNotice(null);
    setArmed(null);
    try {
      const updated = await action();
      setNotice({text: done});
      if (updated) setAccounts(updated);
      else await load();
      return true;
    } catch (error) {
      setNotice({text: (error as Error).message, failed: true});
      await load();
      return false;
    } finally {
      writeInFlight.current = false;
      setSaving(false);
    }
  }

  async function changePriority(account: BankAccount) {
    let message: string;
    if (account.isPrimary) {
      message = 'यह खाता दूसरा हो जाएगा। कोई भी खाता अपने आप मुख्य नहीं बनेगा और आपका कोई मुख्य खाता नहीं रहेगा।';
    } else {
      message = accounts?.some(item => item.isPrimary)
        ? 'इस खाते को मुख्य बनाएं? इसके मुख्य बनते ही मौजूदा मुख्य खाता दूसरा हो जाएगा।'
        : 'इस खाते को मुख्य बनाएं?';
    }
    if (!await confirmPriority(`${account.maskedAccountNumber}\n\n${message}`)) return false;
    return write(
      () => toggleBankPrimary(account),
      account.isPrimary ? 'खाता अब मुख्य नहीं है।' : 'यह खाता अब मुख्य है।',
    );
  }

  const editing = accounts?.find(account => account.id === editingId);
  const changes: Partial<BankDetails> = {};
  if (editing) {
    if (holder.trim() !== editing.accountHolderName) changes.accountHolderName = holder.trim();
    if (relation && relation !== editing.accountHolderRelation) changes.accountHolderRelation = relation;
    if (API_TYPES[accountType] !== editing.accountType) changes.accountType = API_TYPES[accountType];
    if (number && number !== editing.accountNumber) changes.accountNumber = number;
    if (ifsc !== editing.ifsc) changes.ifsc = ifsc;
    if (bankName.trim() !== (editing.bankName ?? '')) changes.bankName = bankName.trim();
    if (address.trim() !== (editing.branch ?? '')) changes.branch = address.trim();
  }
  const detailsChanged = Object.keys(changes).length > 0;
  const roleChanged = !!editing && primary !== editing.isPrimary;
  const canSave =
    !busy && !!holder.trim() && !!ifsc && (editing
      ? detailsChanged || (roleChanged && editing.status !== 'Rejected')
      : !editingId && !!number && !!proof);

  function openForm(account?: BankAccount) {
    setNotice(null);
    setEditingId(account?.id ?? null);
    setRelation(account ? account.accountHolderRelation : 'Self');
    setPrimary(account ? account.isPrimary : accounts?.length === 0);
    if (account) {
      setAccountType(API_TYPES.indexOf(account.accountType));
      setHolder(account.accountHolderName);
      setIfsc(account.ifsc);
      setBankName(account.bankName ?? '');
      setAddress(account.branch ?? '');
    }
    setAdding(true);
  }

  async function save() {
    if (!canSave) return;
    if (editing && !detailsChanged) {
      if (await changePriority(editing)) closeForm(true);
      return;
    }
    if ((!editing || number) && (number.length < 6 || number.length > 20)) {
      setNotice({text: 'खाता संख्या 6 से 20 अंकों की होनी चाहिए।', failed: true});
      return;
    }
    if (!IFSC_PATTERN.test(ifsc)) {
      setNotice({text: 'कृपया सही IFSC कोड लिखें (जैसे SBIN0001234)।', failed: true});
      return;
    }
    if (!editing || roleChanged || editing.isPrimary) {
      const review = editing
        ? 'बदलाव के बाद खाता दोबारा जांच के लिए भेजा जाएगा।'
        : 'बैंक खाता जोड़ने का अनुरोध भेजा जाएगा।';
      const preference = primary
        ? 'आपने इस खाते को मुख्य चुना है।'
        : 'यह खाता दूसरा रहेगा। कोई दूसरा खाता अपने आप मुख्य नहीं बनेगा।';
      if (!await confirmPriority(`${review} ${preference}`)) return;
    }
    const saved = await write(
      () =>
        editing
          ? updateBankAccount(editing.id, roleChanged ? {...changes, setAsPrimary: primary} : changes)
          : createBankAccount(
              {
                accountHolderName: holder.trim(),
                ...(relation ? {accountHolderRelation: relation} : null),
                accountType: API_TYPES[accountType],
                accountNumber: number,
                ifsc,
                ...(bankName.trim() ? {bankName: bankName.trim()} : null),
                ...(address.trim() ? {branch: address.trim()} : null),
              },
              proof!,
              primary,
            ),
      editing ? 'बैंक डिटेल्स जांच के लिए भेज दी गईं।' : 'बैंक खाता जोड़ने का अनुरोध भेज दिया गया है।',
    );
    if (saved) closeForm(true);
  }

  // Cancel and back both discard the form and return to the account view.
  function closeForm(keepNotice?: boolean) {
    if (!keepNotice) setNotice(null);
    setEditingId(null);
    setReturned(true);
    setAdding(false);
    setAccountType(0);
    setHolder('');
    setNumber('');
    setIfsc('');
    setBankName('');
    setAddress('');
    setProof(null);
  }

  // While adding, the header arrow, hardware back and swipe close the form instead of the screen.
  usePreventRemove(adding, () => closeForm());

  async function chooseProof() {
    setNotice(null);
    try {
      const file = await pickProofFile();
      if (!file) return;
      if (!file.name || !file.size) {
        setNotice({text: 'यह फ़ाइल पढ़ी नहीं जा सकी। दूसरी फ़ाइल चुनें।', failed: true});
      } else if (!file.type || !PROOF_TYPES.includes(file.type)) {
        setNotice({text: 'सिर्फ़ JPG, PNG, WebP या PDF फ़ाइल चुनें।', failed: true});
      } else if (file.size > MAX_PROOF_BYTES) {
        setNotice({text: 'फ़ाइल 5MB से बड़ी है। छोटी फ़ाइल चुनें।', failed: true});
      } else if (editing) {
        await write(() => addPassbook(editing.id, file), editing.status === 'Rejected'
          ? 'फ़ाइल अपलोड हो गई। खाता दोबारा जांच के लिए भेज दिया गया।'
          : 'फ़ाइल अपलोड हो गई');
      } else {
        setProof(file);
      }
    } catch (error) {
      console.warn('Could not pick the bank proof:', error);
      setNotice({text: 'फ़ाइल नहीं खुली। दोबारा कोशिश करें।', failed: true});
    }
  }

  return (
    <ScreenWrapper>
      <ScreenHeader
        title={!adding ? 'बैंक खाता' : editing ? 'बैंक खाता बदलें' : 'बैंक खाता जोड़ें'}
        right={!adding && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="बैंक खाते रीफ़्रेश करें"
            disabled={saving || refreshing}
            hitSlop={10}
            onPress={() => { setNotice(null); load(); }}>
            <Glyph name="refresh" size={scaleFont(20)} color={colors.primary} />
          </TouchableOpacity>
        )}
      />

      <KeyboardAwareScrollView
        // Start each view at the top.
        key={adding ? 'form' : 'account'}
        enableOnAndroid
        extraScrollHeight={Spacing.xxl}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}>
        {loadFailed && (
          <TouchableOpacity accessibilityRole="button" disabled={refreshing} style={styles.remove} onPress={() => { setNotice(null); load(); }}>
            <Text style={[styles.removeText, {color: colors.primary}]}>दोबारा कोशिश करें</Text>
          </TouchableOpacity>
        )}
        {!adding ? (
          <Enter reduceMotion={reduceMotion || !returned}>

              {!accounts ? (
                !loadFailed && <ActivityIndicator style={styles.empty} size="large" color={colors.primary} />
              ) : accounts.length === 0 ? (
                <View style={styles.empty}>
                  <View style={[styles.circle, {backgroundColor: colors.iconCircleBackground}]}>
                    <BankIcon width={scaleFont(32)} height={scaleFont(32)} fill={colors.primary} />
                  </View>
                  <Text accessibilityRole="header" style={[styles.emptyTitle, {color: colors.text}]}>
                    अभी कोई बैंक खाता नहीं है
                  </Text>
                  <Text style={[styles.emptyText, {color: muted}]}>पेमेंट पाने के लिए अपना बैंक खाता जोड़ें।</Text>
                </View>
              ) : (
                <View style={[styles.accounts, accounts[0].isPrimary && {gap: Layout.sectionGap}]}>
                  {accounts.map((account, index) => (
                      <View key={account.id}>
                        {index === 0 ? (
                          <CardsHeading
                            title={account.isPrimary ? 'मुख्य बैंक खाता (Primary Account)' : 'आपके बैंक खाते'}
                            note={!account.isPrimary
                              ? 'अभी कोई मुख्य खाता नहीं है।'
                              : account.status === 'Pending Approval'
                                ? 'मुख्य खाता चुना गया है। वेरिफिकेशन अभी बाकी है।'
                                : 'आपको हमारी हर पेमेंट इसी खाते में की जाएगी।'}
                            count={accounts.length}
                            onAdd={!busy && accounts.length < MAX_ACCOUNTS ? () => openForm() : undefined}
                          />
                        ) : accounts[0].isPrimary && (
                          <CardsHeading title="अन्य बैंक खाते (OTHER ACCOUNTS)" />
                        )}
                        <AccountCard
                          account={account}
                          busy={busy}
                          armed={armed === account.id}
                          onTogglePrimary={() => changePriority(account)}
                          onEdit={() => openForm(account)}
                          onDownload={async () =>
                            setNotice(await downloadProof(account.id, account.passbook[account.passbook.length - 1]))
                          }
                          onDelete={() =>
                            confirmTap(account.id, () => write(() => deleteBankAccount(account.id), 'बैंक खाता हटा दिया गया'))
                          }
                        />
                      </View>
                    ))}
                </View>
              )}

              {accounts?.length === 0 && (
                <Button label="+ बैंक खाता जोड़ें" disabled={busy} onPress={() => openForm()} />
              )}

              <AccountInfo reduceMotion={reduceMotion} />
          </Enter>
          ) : (
            <Enter reduceMotion={reduceMotion}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, {color: colors.text}]}>
                खाते की जानकारी
              </Text>
              {editing?.rejectionReason && (
                <Text style={[styles.useText, styles.field, {color: colors.danger}]}>
                  कारण: {editing.rejectionReason}। जानकारी सुधारें या नया प्रूफ अपलोड करें।
                </Text>
              )}
              {editing?.isPrimary && detailsChanged && (
                <Text style={[styles.useText, styles.field, {color: muted}]}>
                  बदलाव के बाद यह खाता दोबारा जांच के लिए भेजा जाएगा।
                </Text>
              )}

              {[
                {title: 'खाते का प्रकार', options: ACCOUNT_TYPES, value: accountType, select: setAccountType},
                {title: 'भुगतान की प्राथमिकता', options: ACCOUNT_ROLES, value: primary ? 0 : 1, select: (i: number) => setPrimary(i === 0)},
              ].map(({title, options, value, select}) => (
                <View key={title} style={styles.field}>
                  <Text style={[styles.fieldLabel, {color: colors.text}]}>{title}</Text>
                  <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.radioRow}>
                  {options.map((label, index) => {
                    const selected = value === index;
                    return (
                      <TouchableOpacity
                        key={label}
                        accessibilityRole="radio"
                        accessibilityState={{checked: selected}}
                        activeOpacity={0.6}
                        disabled={busy}
                        style={[styles.control, styles.radio, {backgroundColor: selected ? colors.selectedRow : colors.inputBackground}]}
                        onPress={() => select(index)}>
                        <View style={[styles.radioCircle, {borderColor: selected ? colors.primary : colors.checkboxBorder}]}>
                          {selected && <View style={[styles.radioDot, {backgroundColor: colors.primary}]} />}
                        </View>
                        <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.radioLabel, {color: colors.text}]}>
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  </View>
                </View>
              ))}
              <Field
                label="खाताधारक का नाम"
                maxLength={120}
                Icon={HolderIcon}
                placeholder="पूरा नाम"
                autoCapitalize="words"
                value={holder}
                onChangeText={setHolder}
                onSubmitEditing={() => numberRef.current?.focus()}
              />
              <View style={styles.field}>
                <Text style={[styles.fieldLabel, {color: colors.text}]}>खाताधारक से रिश्ता</Text>
                <View accessibilityRole="radiogroup" accessibilityLabel="खाताधारक से रिश्ता" style={styles.relations}>
                  {HOLDER_RELATIONS.map(item => (
                    <TouchableOpacity
                      key={item}
                      accessibilityRole="radio"
                      accessibilityState={{checked: relation === item}}
                      disabled={busy}
                      style={[styles.relation, {
                        backgroundColor: relation === item ? colors.selectedRow : colors.inputBackground,
                        borderColor: relation === item ? colors.primary : 'transparent',
                      }]}
                      onPress={() => setRelation(item)}>
                      <Text style={[styles.radioLabel, {color: colors.text}]}>{RELATION_LABELS[item]}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <Field
                inputRef={numberRef}
                label="खाता संख्या"
                Icon={CardIcon}
                placeholder={editing ? editing.maskedAccountNumber : '1234 5678 9012'}
                keyboardType="number-pad"
                value={number}
                onChangeText={text => setNumber(text.replace(/\D/g, ''))}
                onSubmitEditing={() => ifscRef.current?.focus()}
              />
              <Field
                inputRef={ifscRef}
                label="IFSC कोड"
                Icon={IfscIcon}
                placeholder="SBIN0001234"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={11}
                value={ifsc}
                onChangeText={text => setIfsc(text.toUpperCase())}
                onSubmitEditing={() => bankNameRef.current?.focus()}
              />
              <Field
                inputRef={bankNameRef}
                label="बैंक का नाम (Optional)"
                Icon={BankIcon}
                placeholder="बैंक का नाम लिखें"
                autoCapitalize="words"
                value={bankName}
                onChangeText={setBankName}
                onSubmitEditing={() => addressRef.current?.focus()}
              />
              <Field
                inputRef={addressRef}
                label="बैंक का पता (Optional)"
                Icon={PinIcon}
                placeholder="शाखा का पता"
                returnKeyType="done"
                submitBehavior="blurAndSubmit"
                value={address}
                onChangeText={setAddress}
              />

              <Text accessibilityRole="header" style={[styles.sectionTitle, styles.nextSection, {color: colors.text}]}>
                बैंक खाता प्रूफ
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.7}
                disabled={busy || (editing?.passbook.length ?? 0) >= MAX_PROOFS}
                style={[styles.upload, {backgroundColor: proof ? colors.selectedRow : colors.inputBackground}]}
                onPress={chooseProof}>
                <View style={[styles.circle, {backgroundColor: colors.iconCircleBackground}]}>
                  <UploadIcon width={scaleFont(30)} height={scaleFont(30)} fill={colors.primary} />
                </View>
                <Text numberOfLines={2} style={[styles.uploadTitle, {color: colors.text}]}>
                  {proof ? proof.name : 'चेक या पासबुक अपलोड करें'}
                </Text>
                <Text style={[styles.uploadText, {color: muted}]}>
                  {proof ? `${formatSize(proof.size!)} · बदलने के लिए टैप करें` : 'फोटो या PDF, अधिकतम 5MB'}
                </Text>
              </TouchableOpacity>
              {proof && (
                <TouchableOpacity
                  accessibilityRole="button"
                  activeOpacity={0.6}
                  style={styles.remove}
                  onPress={() => setProof(null)}>
                  <Text style={[styles.removeText, {color: colors.danger}]}>फ़ाइल हटाएं</Text>
                </TouchableOpacity>
              )}

              {editing?.passbook.map(file => (
                <View key={file.id} style={styles.proofRow}>
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={[styles.useText, {color: colors.text}]}>{file.fileName}</Text>
                    <Text style={[styles.cardSmall, {color: muted}]}>{formatSize(file.size)}</Text>
                  </View>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`${file.fileName} डाउनलोड`}
                    style={styles.link}
                    onPress={async () => setNotice(await downloadProof(editing.id, file))}>
                    <Text style={[styles.removeText, {color: colors.primary}]}>डाउनलोड</Text>
                  </TouchableOpacity>
                  {/* A verified proof stays, and every account keeps at least one. */}
                  {editing.status !== 'Verified' && editing.passbook.length > 1 && (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`${file.fileName} हटाएं`}
                      disabled={busy}
                      style={styles.link}
                      onPress={() => confirmTap(file.id, () => write(() => deletePassbook(editing.id, file.id), 'फ़ाइल हटा दी गई।'))}>
                      <Text style={[styles.removeText, {color: colors.danger}]}>{armed === file.id ? 'पक्का?' : 'हटाएं'}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}

              <View style={styles.actions}>
                <Button
                  label="रद्द करें"
                  variant="neutral"
                  block
                  disabled={saving}
                  style={styles.cancel}
                  onPress={() => closeForm()}
                />
                <Button
                  label={saving ? 'सेव हो रहा है…' : editing ? 'बदलाव सेव करें' : 'बैंक डिटेल्स सेव करें'}
                  block
                  disabled={!canSave}
                  style={styles.save}
                  onPress={save}
                />
              </View>
            </Enter>
          )}
      </KeyboardAwareScrollView>
      {notice && (
        <View pointerEvents="none" style={[styles.toastLayer, {bottom: insets.bottom + Spacing.md}]}>
          <Enter reduceMotion={reduceMotion}>
            <View style={[styles.toast, isDark && styles.darkToast]}>
              <Glyph name={notice.failed ? 'warning' : 'check'} size={scaleFont(18)} color={notice.failed ? '#FFB4A9' : '#7BE0AA'} />
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.toastText}>{notice.text}</Text>
            </View>
          </Enter>
        </View>
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {paddingHorizontal: Spacing.lg, paddingTop: Layout.contentGap, paddingBottom: Spacing.xxl},

  empty: {alignItems: 'center', paddingBottom: Spacing.xl},
  emptyTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle2, textAlign: 'center'},
  emptyText: {...Typography.body, textAlign: 'center', marginTop: Spacing.sm},

  sectionTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle2, marginBottom: Layout.contentGap},
  nextSection: {marginTop: Spacing.xl},
  field: {marginBottom: Spacing.hp},
  fieldLabel: {...Typography.bodyBold, marginBottom: Spacing.sm},
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleFont(12),
    minHeight: scaleFont(56),
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: FontSizes.input2,
    paddingVertical: Spacing.sm,
    paddingHorizontal: 0,
    outlineWidth: 0,
  },
  radioRow: {flexDirection: 'row', gap: scaleFont(12)},
  relations: {flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm},
  relation: {minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.md, borderRadius: BorderRadius.lg, borderWidth: 1},
  radio: {flex: 1},
  radioCircle: {
    width: scaleFont(20),
    height: scaleFont(20),
    borderRadius: BorderRadius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {width: scaleFont(10), height: scaleFont(10), borderRadius: BorderRadius.pill},
  radioLabel: {...Typography.body, flexShrink: 1},

  circle: {
    width: scaleFont(64),
    height: scaleFont(64),
    borderRadius: BorderRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  upload: {alignItems: 'center', padding: Spacing.lg, borderRadius: BorderRadius.xl},
  uploadTitle: {...Typography.bodyBold, textAlign: 'center'},
  uploadText: {...Typography.caption, textAlign: 'center', marginTop: Spacing.xs},
  toastLayer: {position: 'absolute', left: Spacing.md, right: Spacing.md, alignItems: 'center', zIndex: 10},
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: '#000000',
    paddingVertical: scaleFont(12), paddingHorizontal: Spacing.md, borderRadius: BorderRadius.lg,
  },
  darkToast: {borderWidth: 1, borderColor: '#505058'},
  toastText: {...Typography.body, flexShrink: 1, color: '#FFFFFF'},
  remove: {alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.md},
  removeText: {...Typography.bodyBold},

  button: {marginTop: Spacing.sm},
  actions: {flexDirection: 'row', gap: scaleFont(12), marginTop: Spacing.xl},
  cancel: {flex: 1},
  save: {flex: 2, paddingHorizontal: Spacing.sm},

  cardsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Layout.contentGap,
  },
  cardsTitle: {fontFamily: 'NotoSansDevanagari-SemiBold', fontSize: scaleFont(15), lineHeight: scaleLineHeight(22)},
  addSide: {alignItems: 'flex-end', gap: Spacing.xs},
  addChip: {flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, minHeight: 34, paddingHorizontal: scaleFont(12), borderRadius: BorderRadius.button},
  account: {borderRadius: scaleFont(16), overflow: 'hidden', boxShadow: '0 2px 8px rgba(25,31,49,0.06)'},
  debit: {overflow: 'hidden', paddingHorizontal: scaleFont(18), paddingVertical: scaleFont(16)},
  glow: {position: 'absolute', top: -64, right: -56},
  orb: {position: 'absolute', left: -46, bottom: -84, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.04)'},
  cardTop: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(10)},
  bankLogo: {width: scaleFont(36), height: scaleFont(36), borderRadius: scaleFont(10), alignItems: 'center', justifyContent: 'center'},
  bankName: {fontFamily: 'GolosText-SemiBold', fontSize: scaleFont(15)},
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingHorizontal: scaleFont(9),
    paddingVertical: scaleFont(3), borderRadius: BorderRadius.pill, backgroundColor: 'rgba(85,182,133,0.2)',
  },
  tagText: {color: '#7BE0AA'},
  numberBlock: {marginTop: scaleFont(18)},
  numberWidth: {flexShrink: 1, minWidth: 0},
  eye: {width: 30, height: 30, borderRadius: BorderRadius.button, alignItems: 'center', justifyContent: 'center'},
  cardNumber: {flexShrink: 1, fontFamily: 'GolosText-SemiBold', fontSize: scaleFont(18), letterSpacing: 2.5, marginTop: scaleFont(2)},
  mask: {fontSize: scaleFont(13), letterSpacing: 1.5},
  cardNumbers: {flexDirection: 'row', gap: scaleFont(12), marginTop: scaleFont(14)},
  cardRight: {alignItems: 'flex-end'},
  cardValue: {fontFamily: 'GolosText-SemiBold', fontSize: scaleFont(13), marginTop: 1},
  cardSmall: {...Typography.caption, fontSize: scaleFont(11), lineHeight: scaleLineHeight(16)},
  cardStrong: {fontFamily: 'NotoSansDevanagari-SemiBold', fontSize: scaleFont(11.5), textAlign: 'center', flexShrink: 1},
  panel: {paddingHorizontal: scaleFont(14), paddingVertical: scaleFont(10)},
  cardRow: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(6)},
  branch: {marginTop: scaleFont(6)},
  cardActions: {flexDirection: 'row', gap: Spacing.xs, borderTopWidth: 1, marginTop: scaleFont(10), paddingTop: Spacing.sm},
  priorityRow: {flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm, gap: Spacing.sm},
  cardLink: {flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', gap: scaleFont(3), borderRadius: BorderRadius.button},

  flex: {flex: 1},
  // Same section, title and card spacing as the Home screen.
  infoSection: {marginTop: Layout.sectionGap},
  uses: {borderRadius: BorderRadius.xl, paddingHorizontal: Spacing.md},
  useRow: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(12), paddingVertical: Spacing.md},
  useIcon: {
    width: scaleFont(44),
    height: scaleFont(44),
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  useTitle: {...Typography.bodyBold},
  useText: {...Typography.caption, marginTop: scaleFont(2)},
  divider: {height: 1},
  earningsLink: {minHeight: scaleFont(48), alignItems: 'center', justifyContent: 'center'},
  earningsText: {...Typography.bodyBold},
  safe: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginTop: Layout.itemGap,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  safeText: {...Typography.caption, flex: 1},

  dim: {opacity: 0.4},
  accounts: {gap: Layout.itemGap},
  link: {minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.xs},
  proofRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm},
});
