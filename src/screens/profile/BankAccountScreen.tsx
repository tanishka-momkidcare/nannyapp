import React, {useRef, useState} from 'react';
import {Image, StyleSheet, Text, TextInput, TextInputProps, TouchableOpacity, View} from 'react-native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import {usePreventRemove} from '@react-navigation/native';
import Svg, {Path, type SvgProps} from 'react-native-svg';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {ScreenHeader} from '../../components/ScreenHeader';
import {FaqItem} from '../../components/FaqItem';
import {Enter} from '../../components/Motion';
import {useTheme} from '../../context';
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {BorderRadius, FontSizes, Spacing, Typography, scaleFont, scaleLineHeight} from '../../constants';
import {pickProofFile, type ProofFile} from '../../services/pickProofFile';
import HolderIcon from '../../assets/icons/profileTab.svg';
import CardIcon from '../../assets/icons/card.svg';
import IfscIcon from '../../assets/icons/calculator.svg';
import UploadIcon from '../../assets/icons/upload.svg';
import BankIcon from '../../assets/icons/bank.svg';
import WalletIcon from '../../assets/icons/wallet.svg';
import GiftIcon from '../../assets/icons/giftBlue.svg';
import ShieldIcon from '../../assets/icons/shield.svg';
import bankWoman from '../../assets/bankWoman.png';

const ACCOUNT_TYPES = ['बचत (Saving)', 'चालू (Current)'];
const MAX_PROOF_BYTES = 5 * 1024 * 1024;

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

export function BankAccountScreen() {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const reduceMotion = useReducedMotion();
  // Until the backend has a bank API there is never a saved account to list.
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
  // Kept on the device only; there is no API to upload it to yet.
  const [proof, setProof] = useState<ProofFile | null>(null);
  const [proofError, setProofError] = useState('');

  // Cancel and back both discard the form and return to the account view.
  function closeForm() {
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
  usePreventRemove(adding, closeForm);

  async function chooseProof() {
    setProofError('');
    try {
      const file = await pickProofFile();
      if (!file) return;
      if (!file.name || !file.size) {
        setProofError('यह फ़ाइल पढ़ी नहीं जा सकी। दूसरी फ़ाइल चुनें।');
      } else if (file.size > MAX_PROOF_BYTES) {
        setProofError('फ़ाइल 5MB से बड़ी है। छोटी फ़ाइल चुनें।');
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
      <ScreenHeader title={adding ? 'बैंक खाता जोड़ें' : 'बैंक खाता'} />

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
            <View style={styles.bannerWrap}>
                <View style={[styles.banner, isDark ? {backgroundColor: colors.surface} : styles.bannerLight]}>
                  <View style={styles.bannerCopy}>
                    <Text style={[styles.bannerTitle, {color: colors.text}]}>सुरक्षित भुगतान</Text>
                    <Text style={[styles.bannerText, {color: muted}]}>
                      आपको हमारी तरफ से जो भी पेमेंट की जाएगी, वह इसी अकाउंट में की जाएगी।*
                    </Text>
                  </View>
                </View>
                <Image source={bankWoman} resizeMode="contain" accessible={false} style={styles.bannerImage} />
              </View>

              <View style={styles.empty}>
                <View style={[styles.circle, {backgroundColor: colors.iconCircleBackground}]}>
                  <BankIcon width={scaleFont(32)} height={scaleFont(32)} fill={colors.primary} />
                </View>
                <Text accessibilityRole="header" style={[styles.emptyTitle, {color: colors.text}]}>
                  अभी कोई बैंक खाता नहीं है
                </Text>
                <Text style={[styles.emptyText, {color: muted}]}>पेमेंट पाने के लिए अपना बैंक खाता जोड़ें।</Text>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.7}
                style={[styles.button, {backgroundColor: colors.primary}]}
                onPress={() => setAdding(true)}>
                <Text style={[styles.buttonText, {color: colors.textInverse}]}>+ बैंक खाता जोड़ें</Text>
              </TouchableOpacity>

              <AccountInfo reduceMotion={reduceMotion} />
          </Enter>
          ) : (
            <Enter reduceMotion={reduceMotion}>
              <Text accessibilityRole="header" style={[styles.sectionTitle, {color: colors.text}]}>
                खाते की जानकारी
              </Text>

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
                placeholder="1234 5678 9012"
                keyboardType="number-pad"
                maxLength={18}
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

              <View style={styles.actions}>
                <TouchableOpacity
                  accessibilityRole="button"
                  activeOpacity={0.7}
                  style={[styles.button, styles.cancel, {backgroundColor: colors.inputBackground}]}
                  onPress={closeForm}>
                  <Text style={[styles.buttonText, {color: colors.text}]}>रद्द करें</Text>
                </TouchableOpacity>
                {/* Disabled until the backend provides a bank account API. */}
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled
                  style={[styles.button, styles.save, {backgroundColor: colors.buttonDisabled}]}>
                  <Text style={[styles.buttonText, {color: colors.buttonDisabledText}]}>बैंक डिटेल्स सेव करें</Text>
                </TouchableOpacity>
              </View>
            </Enter>
          )}
      </KeyboardAwareScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.xxl},

  // The photo stands on the banner and rises above it.
  bannerWrap: {paddingTop: scaleFont(67)},
  banner: {borderRadius: BorderRadius.xl, minHeight: scaleFont(96), justifyContent: 'center'},
  bannerLight: {backgroundColor: '#EFF2FD'},
  bannerCopy: {width: '63%', paddingLeft: Spacing.md, paddingVertical: Spacing.md, gap: Spacing.xs},
  bannerTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle},
  bannerText: {...Typography.caption, lineHeight: scaleLineHeight(17)},
  bannerImage: {position: 'absolute', right: 0, bottom: 0, width: scaleFont(144), height: scaleFont(160)},

  empty: {alignItems: 'center', paddingTop: Spacing.xxl, paddingBottom: Spacing.xl},
  emptyTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle2, textAlign: 'center'},
  emptyText: {...Typography.body, textAlign: 'center', marginTop: Spacing.sm},

  sectionTitle: {...Typography.bodyBold, fontSize: FontSizes.subtitle2, marginTop: Spacing.sm, marginBottom: Spacing.md},
  nextSection: {marginTop: Spacing.lg},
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

  button: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: scaleFont(58),
    borderRadius: BorderRadius.button,
  },
  actions: {flexDirection: 'row', gap: scaleFont(12), marginTop: Spacing.xl},
  cancel: {flex: 1},
  save: {flex: 2, paddingHorizontal: Spacing.sm},
  buttonText: {...Typography.button},

  flex: {flex: 1},
  infoSection: {marginTop: Spacing.xl},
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
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  safeText: {...Typography.caption, flex: 1},
});
