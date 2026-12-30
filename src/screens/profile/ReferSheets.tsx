import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Glyph} from '../../components/Glyph';
import {Button} from '../../components/Button';
import {useTheme} from '../../context';
import {BorderRadius, FontSizes, Spacing, Typography, scaleFont} from '../../constants';
import {submitReferral} from '../../services/referralApi';
import HolderIcon from '../../assets/icons/profileTab.svg';
import PhoneIcon from '../../assets/icons/phone.svg';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  handle?: boolean;
  header?: React.ReactNode;
  children: React.ReactNode;
};

function Sheet({visible, onClose, handle, header, children}: SheetProps) {
  const {colors, isDark} = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.overlay}>
        <Pressable accessibilityLabel="बाहर टैप करके बंद करें" style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, {backgroundColor: isDark ? colors.surface : '#F4F5F7'}]}>
          {!header && !isDark && <View pointerEvents="none" style={styles.blob} />}
          {handle && <View style={styles.handle} />}
          {header}
          {/* Scrolls, so the keyboard or a small screen never hides a field. */}
          <ScrollView
            style={styles.scroll}
            bounces={false}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.body, {paddingBottom: insets.bottom + Spacing.lg}]}>
            {children}
          </ScrollView>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="बंद करें"
            style={[styles.close, header ? styles.closeInHeader : null]}
            onPress={onClose}>
            <Glyph name="close" size={scaleFont(20)} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function TermsSheet({visible, onClose, terms, subtitle = 'Refer & Earn Terms'}: {
  visible: boolean; onClose: () => void; terms: string[]; subtitle?: string;
}) {
  const {colors, isDark} = useTheme();
  const card = isDark ? colors.background : '#FFFFFF';
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      header={
        <View style={[styles.header, {backgroundColor: card}]}>
          <Text accessibilityRole="header" style={[styles.title, {color: colors.text}]}>नियम और शर्तें</Text>
          <Text style={[styles.eyebrow, {color: colors.textBlue}]}>{subtitle}</Text>
        </View>
      }>
      <View style={[styles.terms, {backgroundColor: card}]}>
        {terms.map(term => (
          <View key={term} style={styles.term}>
            <View style={[styles.tick, {backgroundColor: colors.iconCircleBackground}]}>
              <Glyph name="check" size={scaleFont(12)} color={colors.iconBlue} />
            </View>
            <Text style={[styles.termText, {color: colors.text}]}>{term}</Text>
          </View>
        ))}
      </View>
    </Sheet>
  );
}

type ReferSheetProps = {visible: boolean; onClose: () => void; onSent: () => void};

export function ReferSheet({visible, onClose, onSent}: ReferSheetProps) {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const field = {backgroundColor: isDark ? colors.background : '#FFFFFF'};
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [allowed, setAllowed] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const canSend = !!name.trim() && mobile.length === 10 && allowed && !sending;

  async function submit() {
    if (!canSend) return;
    setSending(true);
    setError('');
    try {
      await submitReferral(name.trim(), mobile);
      setName('');
      setMobile('');
      setAllowed(false);
      onSent();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text accessibilityRole="header" style={[styles.title, {color: colors.text}]}>सहेली को रेफर करें</Text>
      <Text style={[styles.note, {color: muted}]}>( अपनी सहेली की जानकारी नीचे भरें )</Text>

      <Text style={[styles.label, {color: colors.text}]}>सहेली का नाम</Text>
      <View style={[styles.field, field]}>
        <HolderIcon width={scaleFont(22)} height={scaleFont(22)} fill={colors.primary} />
        <View style={[styles.separator, {backgroundColor: colors.border}]} />
        <TextInput
          accessibilityLabel="सहेली का नाम"
          autoCapitalize="words"
          maxLength={120}
          style={[styles.input, {color: colors.text}]}
          value={name}
          onChangeText={setName}
        />
      </View>

      <Text style={[styles.label, {color: colors.text}]}>सहेली का मोबाइल नंबर</Text>
      <View style={[styles.field, field]}>
        <PhoneIcon width={scaleFont(22)} height={scaleFont(22)} fill={colors.primary} />
        <View style={[styles.separator, {backgroundColor: colors.border}]} />
        <View style={styles.flex}>
          <Text style={[styles.hint, {color: muted}]}>Enter Mobile number</Text>
          <View style={styles.phoneRow}>
            <Text style={[styles.dialCode, {color: colors.primary}]}>🇮🇳 +91</Text>
            <TextInput
              accessibilityLabel="सहेली का मोबाइल नंबर"
              keyboardType="number-pad"
              maxLength={10}
              style={[styles.input, styles.phoneInput, {color: colors.primary}]}
              value={mobile}
              onChangeText={text => setMobile(text.replace(/\D/g, ''))}
            />
          </View>
        </View>
      </View>

      <TouchableOpacity
        accessibilityRole="checkbox"
        accessibilityState={{checked: allowed}}
        style={styles.consent}
        onPress={() => setAllowed(value => !value)}>
        <View
          style={[styles.box, {borderColor: allowed ? colors.primary : colors.checkboxBorder}, allowed && {backgroundColor: colors.primary}]}>
          {allowed && <Glyph name="check" size={scaleFont(13)} color="#FFFFFF" />}
        </View>
        <Text style={[styles.consentText, {color: muted}]}>मैंने अपनी सहेली से उनका नंबर देने की अनुमति ली है।</Text>
      </TouchableOpacity>

      {!!error && <Text accessibilityRole="alert" style={[styles.error, {color: colors.danger}]}>{error}</Text>}
      <Button
        label={sending ? 'भेजा जा रहा है…' : 'सबमिट करें'}
        arrow
        disabled={!canSend}
        style={styles.button}
        onPress={submit}
      />
    </Sheet>
  );
}

type SuccessProps = {visible: boolean; onClose: () => void; onDashboard: () => void};

export function ReferSuccessSheet({visible, onClose, onDashboard}: SuccessProps) {
  const {colors, isDark} = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} handle>
      <View style={[styles.successIcon, {backgroundColor: isDark ? colors.background : '#F0FBF5'}]}>
        <Glyph name="check" size={scaleFont(36)} color="#55B685" />
      </View>
      <Text accessibilityRole="header" style={[styles.successTitle, {color: colors.text}]}>रेफरल सफल!</Text>
      <Text style={[styles.message, {color: isDark ? colors.textSecondary : '#555555'}]}>
        आपकी सहेली की जानकारी हमें मिल गई है। हमारी टीम उनसे संपर्क करेगी।
      </Text>
      <Button label="डैशबोर्ड पर लौटें" style={styles.done} onPress={onDashboard} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  overlay: {flex: 1, justifyContent: 'flex-end'},
  backdrop: {...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.54)'},
  sheet: {maxHeight: '86%', borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden'},
  blob: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: scaleFont(86),
    height: scaleFont(64),
    borderBottomRightRadius: scaleFont(48),
    backgroundColor: '#E3ECF8',
  },
  handle: {alignSelf: 'center', width: 44, height: 5, marginTop: Spacing.md, borderRadius: 99, backgroundColor: '#C6CDD8'},
  scroll: {flexGrow: 0},
  body: {paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg},
  header: {paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, paddingBottom: Spacing.md},
  close: {position: 'absolute', top: Spacing.md, right: Spacing.md, width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  closeInHeader: {top: Spacing.lg},
  flex: {flex: 1, minWidth: 0},
  title: {...Typography.h2},
  eyebrow: {...Typography.caption, fontWeight: '700'},
  note: {...Typography.caption, marginTop: Spacing.xs, maxWidth: scaleFont(180)},

  terms: {padding: Spacing.lg, gap: Spacing.lg, borderRadius: 24},
  term: {flexDirection: 'row', gap: scaleFont(12)},
  tick: {
    width: scaleFont(20),
    height: scaleFont(20),
    borderRadius: BorderRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  termText: {...Typography.body, fontWeight: '500', flex: 1},

  label: {...Typography.bodyBold, marginTop: Spacing.lg},
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleFont(16),
    minHeight: scaleFont(56),
    marginTop: Spacing.sm,
    paddingLeft: scaleFont(20),
    paddingRight: Spacing.md,
    borderRadius: 10,
  },
  separator: {width: 1, height: scaleFont(28)},
  hint: {...Typography.caption, marginTop: Spacing.xs},
  phoneRow: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(10)},
  dialCode: {...Typography.body},
  input: {flex: 1, minWidth: 0, fontSize: FontSizes.input2, paddingHorizontal: 0, paddingVertical: Spacing.sm, outlineWidth: 0},
  phoneInput: {paddingVertical: Spacing.xs},
  consent: {flexDirection: 'row', alignItems: 'center', gap: scaleFont(10), minHeight: 44, marginTop: Spacing.sm},
  box: {
    width: scaleFont(20),
    height: scaleFont(20),
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  consentText: {...Typography.caption, flex: 1},
  error: {...Typography.caption, marginTop: Spacing.sm},
  button: {marginTop: Spacing.lg},
  done: {marginTop: Spacing.xl},

  successIcon: {
    alignSelf: 'center',
    width: scaleFont(76),
    height: scaleFont(76),
    borderRadius: BorderRadius.pill,
    borderWidth: 2,
    borderColor: '#55B685',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {...Typography.h2, textAlign: 'center', marginTop: Spacing.md},
  message: {...Typography.body, fontWeight: '500', textAlign: 'center', marginTop: Spacing.sm, paddingHorizontal: Spacing.sm},
});
