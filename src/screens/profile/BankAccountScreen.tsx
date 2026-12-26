import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View} from 'react-native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import {usePreventRemove} from '@react-navigation/native';
import Svg, {Path, type SvgProps} from 'react-native-svg';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {ScreenHeader} from '../../components/ScreenHeader';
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
  listBankAccounts,
  makePrimaryBankAccount,
  updateBankAccount,
  type AccountType,
  type BankAccount,
  type BankDetails,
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
// Same order as ACCOUNT_TYPES.
const API_TYPES: AccountType[] = ['Saving', 'Current'];
const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const MAX_ACCOUNTS = 2;
const MAX_PROOFS = 3;

type Notice = {text: string; failed?: boolean};

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const BANK_FAQS = [
  {
    q: 'मुख्य खाता क्या होता है?',
    a: 'Momkidcare से मिलने वाला हर भुगतान, यानी पहले महीने की सैलरी और रेफरल बोनस, आपके मुख्य खाते में आता है। आप कभी भी दूसरे खाते को मुख्य खाता बना सकती हैं।',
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
          text="हर नई जॉब के पहले महीने की सैलरी Momkidcare इसी खाते में भेजता है।"
        />
        <View style={[styles.divider, {backgroundColor: colors.border}]} />
        <AccountUse
          icon={<GiftIcon width={scaleFont(20)} height={scaleFont(32)} />}
          tint="#E3ECFC"
          title="रेफरल बोनस"
          text="सहेली की जॉब का 1 महीना पूरा होने पर ₹1000 तक का बोनस।"
        />
        <View style={[styles.divider, {backgroundColor: colors.border}]} />
        {/* The earnings screen isn't built yet. */}
        <TouchableOpacity accessibilityRole="button" disabled style={styles.earningsLink}>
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
  } catch (error) {
    console.warn('Could not download the bank proof:', error);
    return {text: 'फ़ाइल डाउनलोड नहीं हो पाई। दोबारा कोशिश करें।', failed: true};
  }
}

type CardProps = {
  account: BankAccount;
  busy: boolean;
  armed: boolean;
  onPrimary: () => void;
  onEdit: () => void;
  onDownload: () => void;
  onDelete: () => void;
};

// The XD's navy debit card, for every account.
function AccountCard({account, busy, armed, onPrimary, onEdit, onDownload, onDelete}: CardProps) {
  const {colors} = useTheme();
  const main = account.isPrimary;
  const muted = 'rgba(255,255,255,0.65)';
  const link = '#4D99F1';
  const green = '#4CC98A';
  const statuses: Record<string, {text: string; color: string}> = {
    Verified: {text: 'वेरिफाइड', color: green},
    'Pending Approval': {text: 'जांच जारी है', color: '#F7B500'},
    Rejected: {text: 'रिजेक्ट हुआ', color: '#FF7B7B'},
  };
  const status = statuses[account.status] ?? {text: account.status, color: muted};
  // The server only removes accounts that aren't the main one.
  const noDelete = busy || main;

  const body = (
    <>
      <View style={styles.cardTop}>
        <BankIcon width={scaleFont(20)} height={scaleFont(20)} fill="#FFFFFF" />
        <View style={styles.flex}>
          <Text style={[styles.holder, styles.onCard]}>{account.accountHolderName}</Text>
          <Text style={[styles.cardSmall, {color: muted}]}>{ACCOUNT_TYPES[API_TYPES.indexOf(account.accountType)]}</Text>
          <Text style={[styles.cardSmall, styles.cardStrong, {color: status.color}]}>{status.text}</Text>
        </View>
        <View style={styles.cardActions}>
          <View style={styles.cardRow}>
            {main ? (
              <Text style={[styles.cardSmall, styles.cardStrong, {color: green}]}>मुख्य खाता</Text>
            ) : (
              account.status === 'Verified' && (
                <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.cardLink} onPress={onPrimary}>
                  <Text style={[styles.cardSmall, styles.cardStrong, {color: link}]}>◎ इसे मुख्य खाता बनाएं</Text>
                </TouchableOpacity>
              )
            )}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="हटाएं"
              accessibilityState={{disabled: noDelete}}
              disabled={noDelete}
              hitSlop={8}
              style={[styles.cardLink, noDelete && styles.dim]}
              onPress={onDelete}>
              {armed ? (
                <Text style={[styles.cardSmall, styles.cardStrong, {color: colors.danger}]}>पक्का?</Text>
              ) : (
                <TrashIcon width={scaleFont(15)} height={scaleFont(15)} fill="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
          <TouchableOpacity accessibilityRole="button" disabled={busy} style={styles.cardLink} onPress={onEdit}>
            <Text style={[styles.cardSmall, {color: link}]}>✎ Edit (बदलें)</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.cardNumbers}>
        <View style={styles.flex}>
          <Text style={[styles.cardSmall, {color: muted}]}>खाता संख्या ( A/C No. )</Text>
          <Text style={[styles.cardNumber, styles.onCard]}>{account.maskedAccountNumber}</Text>
        </View>
        <View style={styles.cardRight}>
          <Text style={[styles.cardSmall, {color: muted}]}>IFSC CODE</Text>
          <Text style={[styles.cardIfsc, styles.onCard]}>{account.ifsc}</Text>
        </View>
      </View>
    </>
  );

  return (
    <View>
      <LinearGradient colors={['#1D2335', '#272D3F']} style={styles.debit}>
        {body}
      </LinearGradient>
      {account.passbook.length > 0 && (
        <TouchableOpacity
          accessibilityRole="button"
          disabled={busy}
          hitSlop={8}
          style={styles.download}
          onPress={onDownload}>
          <Text style={[styles.removeText, {color: colors.primary}]}>फ़ाइल डाउनलोड करें  ›</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

/** Title above a group of cards, with "new account" beside the first one. */
function CardsHeading({title, note, onAdd}: {title: string; note?: string; onAdd?: () => void}) {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  return (
    <View style={styles.cardsHead}>
      <View style={styles.flex}>
        <Text accessibilityRole="header" style={[styles.cardsTitle, {color: colors.text}]}>{title}</Text>
        {!!note && <Text style={[styles.cardSmall, {color: muted}]}>{note}</Text>}
      </View>
      {onAdd && (
        <TouchableOpacity
          accessibilityRole="button"
          hitSlop={6}
          style={[styles.addChip, {backgroundColor: isDark ? colors.surface : '#F5F5F5'}]}
          onPress={onAdd}>
          <Text style={[styles.addPlus, {color: colors.primary}]}>＋</Text>
          <Text style={[styles.cardStrong, styles.cardSmall, {color: colors.text}]}>नया खाता</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function BankAccountScreen() {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const reduceMotion = useReducedMotion();
  // null until the first successful load; a failed reload keeps the last list.
  const [accounts, setAccounts] = useState<BankAccount[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Delete buttons ask for a second tap.
  const [armed, setArmed] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // The account view only slides in when coming back from the form.
  const [returned, setReturned] = useState(false);
  const numberRef = useRef<TextInput>(null);
  const ifscRef = useRef<TextInput>(null);
  const addressRef = useRef<TextInput>(null);
  const [accountType, setAccountType] = useState(0);
  const [holder, setHolder] = useState('');
  const [number, setNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [address, setAddress] = useState('');
  // A new account sends its proof with the form; an existing one uploads it straight away.
  const [proof, setProof] = useState<ProofFile | null>(null);
  const [proofError, setProofError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setAccounts(await listBankAccounts());
    } catch (error) {
      setLoadError((error as Error).message);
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

  // Every write is followed by a reload, so a retry starts from what the server has.
  async function write(action: () => Promise<void>, done?: string) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      if (done) setNotice({text: done});
      return true;
    } catch (error) {
      setNotice({text: (error as Error).message, failed: true});
      return false;
    } finally {
      await load();
      setBusy(false);
    }
  }

  const editing = accounts?.find(account => account.id === editingId);
  const changes: Partial<BankDetails> = {};
  if (editing) {
    if (holder.trim() !== editing.accountHolderName) changes.accountHolderName = holder.trim();
    if (API_TYPES[accountType] !== editing.accountType) changes.accountType = API_TYPES[accountType];
    if (number) changes.accountNumber = number;
    if (ifsc !== editing.ifsc) changes.ifsc = ifsc;
    if (address.trim() !== (editing.branch ?? '')) changes.branch = address.trim();
  }
  const canSave =
    !busy && !!holder.trim() && !!ifsc && (editing ? Object.keys(changes).length > 0 : !!number && !!proof);

  function openForm(account?: BankAccount) {
    setNotice(null);
    setEditingId(account?.id ?? null);
    if (account) {
      setAccountType(API_TYPES.indexOf(account.accountType));
      setHolder(account.accountHolderName);
      setIfsc(account.ifsc);
      setAddress(account.branch ?? '');
    }
    setAdding(true);
  }

  async function save() {
    if (!canSave) return;
    if ((!editing || number) && (number.length < 6 || number.length > 20)) {
      setNotice({text: 'खाता संख्या 6 से 20 अंकों की होनी चाहिए।', failed: true});
      return;
    }
    if (!IFSC_PATTERN.test(ifsc)) {
      setNotice({text: 'कृपया सही IFSC कोड लिखें (जैसे SBIN0001234)।', failed: true});
      return;
    }
    const saved = await write(
      () =>
        editing
          ? updateBankAccount(editing.id, changes)
          : createBankAccount(
              {
                accountHolderName: holder.trim(),
                accountType: API_TYPES[accountType],
                accountNumber: number,
                ifsc,
                ...(address.trim() ? {branch: address.trim()} : null),
              },
              proof!,
            ),
      'बैंक डिटेल्स सेव हो गईं। जांच के बाद खाता वेरिफाइड होगा।',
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
    setAddress('');
    setProof(null);
    setProofError('');
  }

  // While adding, the header arrow, hardware back and swipe close the form instead of the screen.
  usePreventRemove(adding, () => closeForm());

  async function chooseProof() {
    setProofError('');
    try {
      const file = await pickProofFile();
      if (!file) return;
      if (!file.name || !file.size) {
        setProofError('यह फ़ाइल पढ़ी नहीं जा सकी। दूसरी फ़ाइल चुनें।');
      } else if (!file.type || !PROOF_TYPES.includes(file.type)) {
        setProofError('सिर्फ़ JPG, PNG, WebP या PDF फ़ाइल चुनें।');
      } else if (file.size > MAX_PROOF_BYTES) {
        setProofError('फ़ाइल 5MB से बड़ी है। छोटी फ़ाइल चुनें।');
      } else if (editing) {
        await write(() => addPassbook(editing.id, file), 'फ़ाइल अपलोड हो गई');
      } else {
        setProof(file);
      }
    } catch (error) {
      console.warn('Could not pick the bank proof:', error);
      setProofError('फ़ाइल नहीं खुली। दोबारा कोशिश करें।');
    }
  }

  return (
    <ScreenWrapper>
      <ScreenHeader title={!adding ? 'बैंक खाता' : editing ? 'बैंक खाता बदलें' : 'बैंक खाता जोड़ें'} />

      <KeyboardAwareScrollView
        // Start each view at the top.
        key={adding ? 'form' : 'account'}
        enableOnAndroid
        extraScrollHeight={Spacing.xxl}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}>
        {!adding ? (
          <Enter reduceMotion={reduceMotion || !returned}>
              {!!notice && (
                <Text accessibilityRole="alert" style={[styles.proofError, {color: notice.failed ? colors.danger : colors.success}]}>
                  {notice.text}
                </Text>
              )}
              {!!loadError && (
                <>
                  <Text accessibilityRole="alert" style={[styles.proofError, {color: colors.danger}]}>{loadError}</Text>
                  <TouchableOpacity accessibilityRole="button" style={styles.remove} onPress={load}>
                    <Text style={[styles.removeText, {color: colors.primary}]}>दोबारा कोशिश करें</Text>
                  </TouchableOpacity>
                </>
              )}

              {!accounts ? (
                !loadError && <ActivityIndicator style={styles.empty} size="large" color={colors.primary} />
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
                <View style={styles.accounts}>
                  {[...accounts]
                    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
                    .map((account, index, sorted) => (
                      <View key={account.id}>
                        {index === 0 && (
                          <CardsHeading
                            title={account.isPrimary ? 'मुख्य बैंक खाता (Primary Account)' : 'आपके बैंक खाते'}
                            note={
                              account.isPrimary
                                ? 'आपको हमारी हर पेमेंट इसी खाते में की जाएगी।'
                                : 'आपको हमारी हर पेमेंट आपके मुख्य खाते में की जाएगी।'
                            }
                            onAdd={accounts.length < MAX_ACCOUNTS ? () => openForm() : undefined}
                          />
                        )}
                        {index === 1 && sorted[0].isPrimary && <CardsHeading title="अन्य बैंक खाते (OTHER ACCOUNTS)" />}
                        <AccountCard
                          account={account}
                          busy={busy}
                          armed={armed === account.id}
                          onPrimary={() => write(() => makePrimaryBankAccount(account.id), 'मुख्य खाता बदल दिया गया')}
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
                <Button label="+ बैंक खाता जोड़ें" onPress={() => openForm()} />
              )}

              <AccountInfo reduceMotion={reduceMotion} />
          </Enter>
          ) : (
            <Enter reduceMotion={reduceMotion}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, {color: colors.text}]}>
                खाते की जानकारी
              </Text>
              {editing?.isPrimary && (
                <Text style={[styles.useText, styles.field, {color: muted}]}>
                  बदलाव के बाद यह खाता दोबारा जांच में जाएगा और मंज़ूरी तक मुख्य खाता नहीं रहेगा।
                </Text>
              )}

              <View style={styles.field}>
                <Text style={[styles.fieldLabel, {color: colors.text}]}>खाते का प्रकार</Text>
                <View accessibilityRole="radiogroup" style={styles.radioRow}>
                  {ACCOUNT_TYPES.map((type, index) => {
                    const selected = accountType === index;
                    return (
                      <TouchableOpacity
                        key={type}
                        accessibilityRole="radio"
                        accessibilityState={{checked: selected}}
                        activeOpacity={0.6}
                        style={[
                          styles.control,
                          styles.radio,
                          {backgroundColor: selected ? colors.selectedRow : colors.inputBackground},
                        ]}
                        onPress={() => setAccountType(index)}>
                        <View
                          style={[styles.radioCircle, {borderColor: selected ? colors.primary : colors.checkboxBorder}]}>
                          {selected && <View style={[styles.radioDot, {backgroundColor: colors.primary}]} />}
                        </View>
                        <Text style={[styles.radioLabel, {color: colors.text}]}>{type}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <Field
                label="खाताधारक का नाम"
                Icon={HolderIcon}
                placeholder="पूरा नाम"
                autoCapitalize="words"
                value={holder}
                onChangeText={setHolder}
                onSubmitEditing={() => numberRef.current?.focus()}
              />
              <Field
                inputRef={numberRef}
                label="खाता संख्या"
                Icon={CardIcon}
                // The saved number is masked, so it is only replaced when she types a new one.
                placeholder={editing ? editing.maskedAccountNumber : '1234 5678 9012'}
                keyboardType="number-pad"
                maxLength={20}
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
              {!!proofError && (
                <Text accessibilityRole="alert" style={[styles.proofError, {color: colors.danger}]}>
                  {proofError}
                </Text>
              )}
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
                  <Text numberOfLines={1} style={[styles.useText, styles.flex, {color: colors.text}]}>{file.fileName}</Text>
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
                      onPress={() => confirmTap(file.id, () => write(() => deletePassbook(editing.id, file.id)))}>
                      <Text style={[styles.removeText, {color: colors.danger}]}>{armed === file.id ? 'पक्का?' : 'हटाएं'}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
              {!!notice && (
                <Text accessibilityRole="alert" style={[styles.proofError, {color: notice.failed ? colors.danger : colors.success}]}>
                  {notice.text}
                </Text>
              )}

              <View style={styles.actions}>
                <Button
                  label="रद्द करें"
                  variant="neutral"
                  block
                  disabled={busy}
                  style={styles.cancel}
                  onPress={() => closeForm()}
                />
                <Button
                  label={busy ? 'सेव हो रहा है…' : editing ? 'बदलाव सेव करें' : 'बैंक डिटेल्स सेव करें'}
                  block
                  disabled={!canSave}
                  style={styles.save}
                  onPress={save}
                />
              </View>
            </Enter>
          )}
      </KeyboardAwareScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.xxl},

  empty: {alignItems: 'center', paddingTop: Spacing.xxl, paddingBottom: Spacing.xl},
  emptyTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle2, textAlign: 'center'},
  emptyText: {...Typography.body, textAlign: 'center', marginTop: Spacing.sm},

  sectionTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle2, marginTop: Spacing.sm, marginBottom: Layout.contentGap},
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
  proofError: {...Typography.caption, textAlign: 'center', marginTop: Spacing.sm},
  remove: {alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.md},
  removeText: {...Typography.bodyBold},

  button: {marginTop: Spacing.sm},
  actions: {flexDirection: 'row', gap: scaleFont(12), marginTop: Spacing.xl},
  cancel: {flex: 1},
  save: {flex: 2, paddingHorizontal: Spacing.sm},

  onCard: {color: '#FFFFFF'},
  cardsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    // With the page's own top padding (or the list gap) this comes to the section gap.
    marginTop: Layout.sectionGap - Spacing.sm,
    marginBottom: Layout.contentGap,
  },
  cardsTitle: {fontFamily: 'NotoSansDevanagari-SemiBold', fontSize: scaleFont(15), lineHeight: scaleLineHeight(22)},
  addChip: {flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, minHeight: 36, paddingHorizontal: scaleFont(12), borderRadius: 4},
  addPlus: {fontSize: scaleFont(16), fontWeight: '700'},
  debit: {borderRadius: scaleFont(14), paddingHorizontal: scaleFont(18), paddingTop: scaleFont(16), paddingBottom: scaleFont(18)},
  cardTop: {flexDirection: 'row', alignItems: 'flex-start', gap: scaleFont(8)},
  cardActions: {alignItems: 'flex-end'},
  cardRow: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(8)},
  cardLink: {minHeight: 28, justifyContent: 'center'},
  cardNumbers: {flexDirection: 'row', alignItems: 'flex-end', marginTop: scaleFont(18)},
  cardRight: {alignItems: 'flex-end'},
  holder: {fontFamily: 'NotoSansDevanagari-SemiBold', fontSize: scaleFont(15), lineHeight: scaleLineHeight(20)},
  cardSmall: {...Typography.caption},
  cardStrong: {fontWeight: '700'},
  cardNumber: {fontFamily: 'GolosText-Medium', fontSize: scaleFont(15), letterSpacing: 2, marginTop: scaleFont(4)},
  cardIfsc: {fontFamily: 'GolosText-Medium', fontSize: scaleFont(14), marginTop: scaleFont(4)},
  download: {alignSelf: 'flex-end', minHeight: 32, justifyContent: 'center', paddingHorizontal: Spacing.xs},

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
  earningsLink: {minHeight: scaleFont(48), alignItems: 'center', justifyContent: 'center', opacity: 0.4},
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
