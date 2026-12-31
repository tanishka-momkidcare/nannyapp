import React, {useEffect, useRef, useState} from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  type KeyboardEvent,
  Modal,
  Platform,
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
import {useReducedMotion} from '../../hooks/useReducedMotion';
import {BorderRadius, FontSizes, Spacing, Typography, scaleFont} from '../../constants';
import {submitReferral} from '../../services/referralApi';
import HolderIcon from '../../assets/icons/profileTab.svg';
import PhoneIcon from '../../assets/icons/phone.svg';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  handle?: boolean;
  header?: React.ReactNode;
  form?: boolean;
  scrollRef?: React.RefObject<ScrollView | null>;
  onResize?: () => void;
  children: React.ReactNode;
};

function Sheet({visible, onClose, handle, header, form, scrollRef, onResize, children}: SheetProps) {
  const {colors, isDark} = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [bottomInset] = useState(() => new Animated.Value(insets.bottom));
  const viewportHeight = useRef(0);
  const keyboardTop = useRef<number | undefined>(undefined);
  const onResizeRef = useRef(onResize);
  onResizeRef.current = onResize;

  useEffect(() => {
    if (!form || !visible) return;
    bottomInset.setValue(keyboardTop.current === undefined
      ? insets.bottom : Math.max(0, viewportHeight.current - keyboardTop.current));
    function resize(event: KeyboardEvent, top?: number) {
      if (keyboardTop.current === top) return;
      keyboardTop.current = top;
      const toValue = top === undefined ? insets.bottom : Math.max(0, viewportHeight.current - top);
      if (reduceMotion) {
        bottomInset.setValue(toValue);
        onResizeRef.current?.();
        return;
      }
      // A new keyboard frame interrupts the previous motion at its current height.
      Animated.timing(bottomInset, {
        toValue,
        duration: event.duration || (top === undefined ? 190 : 240),
        easing: top === undefined ? Easing.inOut(Easing.quad) : Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start(({finished}) => {
        if (finished) onResizeRef.current?.();
      });
    }
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillChangeFrame' : 'keyboardDidShow',
      event => resize(event, event.endCoordinates.height > 0 ? event.endCoordinates.screenY : undefined));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      event => resize(event));
    return () => {
      bottomInset.stopAnimation();
      show.remove();
      hide.remove();
    };
  }, [form, visible, reduceMotion, insets.bottom, bottomInset]);

  function measureViewport(height: number) {
    if (height === viewportHeight.current) return;
    viewportHeight.current = height;
    // Android may resize the dialog itself; don't count that space twice.
    if (keyboardTop.current !== undefined) {
      bottomInset.setValue(Math.max(0, height - keyboardTop.current));
      onResizeRef.current?.();
    }
  }

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent
      animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="बाहर टैप करके बंद करें" style={styles.backdrop} onPress={onClose} />
      <View pointerEvents="box-none" style={[styles.overlay, form && {paddingTop: insets.top}]}
        onLayout={form ? event => measureViewport(event.nativeEvent.layout.height) : undefined}>
        <Animated.View style={[styles.sheet, form && styles.compact,
          {backgroundColor: isDark ? colors.surface : '#F4F5F7', paddingBottom: form ? bottomInset : insets.bottom}]}>
          {!header && !isDark && <View pointerEvents="none" style={styles.blob} />}
          {handle && <View style={styles.handle} />}
          {header}
          {/* Scrolls, so the keyboard or a small screen never hides a field. */}
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            bounces={false}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="बंद करें"
            style={[styles.close, header ? styles.closeInHeader : null]}
            onPress={onClose}>
            <Glyph name="close" size={scaleFont(20)} color={colors.textSecondary} />
          </TouchableOpacity>
        </Animated.View>
      </View>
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

type ReferSheetProps = {onClose: () => void; onSent: () => void; onDashboard: () => void};

export function ReferSheet({onClose, onSent, onDashboard}: ReferSheetProps) {
  const {colors, isDark} = useTheme();
  const muted = isDark ? colors.textSecondary : colors.textMuted;
  const field = {backgroundColor: isDark ? colors.background : '#FFFFFF'};
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [allowed, setAllowed] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const phone = useRef<TextInput>(null);
  const phoneTop = useRef(0);
  const validMobile = /^[6-9]\d{9}$/.test(mobile);
  const canSend = !!name.trim() && validMobile && allowed && !sending;

  function close() {
    if (submitting.current) return;
    Keyboard.dismiss();
    onClose();
  }

  function revealPhone() {
    if (phone.current?.isFocused()) scroll.current?.scrollTo({y: phoneTop.current, animated: false});
  }

  async function submit() {
    if (!canSend || submitting.current) return;
    submitting.current = true;
    Keyboard.dismiss();
    setSending(true);
    setError('');
    try {
      await submitReferral(name.trim(), mobile);
      setSent(true);
      onSent();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'रेफरल नहीं भेज पाए। फिर कोशिश करें।');
    } finally {
      submitting.current = false;
      setSending(false);
    }
  }

  if (sent) {
    return (
      <Sheet visible onClose={close} handle>
        <ReferSuccess onDashboard={onDashboard} />
      </Sheet>
    );
  }

  return (
    <Sheet visible onClose={close} form scrollRef={scroll} onResize={revealPhone}
      header={
        <Text accessibilityRole="header" style={[styles.title, styles.formTitle, {color: colors.text}]}>सहेली को रेफर करें</Text>
      }>
      <Text style={[Typography.bodyBold, {color: colors.text}]}>सहेली का नाम</Text>
      <View style={[styles.field, field]}>
        <HolderIcon width={scaleFont(22)} height={scaleFont(22)} fill={colors.primary} />
        <View style={[styles.separator, {backgroundColor: colors.border}]} />
        <TextInput
          accessibilityLabel="सहेली का नाम"
          placeholder="जैसे: सुनीता शर्मा"
          placeholderTextColor={muted}
          autoCapitalize="words"
          editable={!sending}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => phone.current?.focus()}
          onFocus={() => scroll.current?.scrollTo({y: 0, animated: false})}
          maxLength={120}
          style={[styles.input, {color: colors.text}]}
          value={name}
          onChangeText={value => { setName(value); setAllowed(false); setError(''); }}
        />
      </View>

      <Text style={[styles.label, {color: colors.text}]}
        onLayout={event => { phoneTop.current = event.nativeEvent.layout.y; }}>सहेली का मोबाइल नंबर</Text>
      <View style={[styles.field, field]}>
        <PhoneIcon width={scaleFont(22)} height={scaleFont(22)} fill={colors.primary} />
        <View style={[styles.separator, {backgroundColor: colors.border}]} />
        <View style={styles.phoneRow}>
          <Text style={[styles.dialCode, {color: colors.textBlue}]}>🇮🇳 +91</Text>
          <TextInput
            ref={phone}
            accessibilityLabel="सहेली का मोबाइल नंबर"
            keyboardType="number-pad"
            returnKeyType="done"
            editable={!sending}
            onFocus={revealPhone}
            onSubmitEditing={Keyboard.dismiss}
            placeholder="10 अंक"
            placeholderTextColor={muted}
            style={[styles.input, {color: colors.text}]}
            value={mobile}
            onChangeText={text => {
              const value = text.replace(/[\s()-]/g, '').replace(/^\+?91(?=\d{10}$)/, '');
              setMobile(value);
              setAllowed(false);
              setError('');
            }}
          />
        </View>
      </View>
      {mobile.length >= 10 && !validMobile && (
        <Text accessibilityRole="alert" style={[styles.error, {color: colors.danger}]}>सही 10 अंकों का मोबाइल नंबर डालें।</Text>
      )}

      <TouchableOpacity
        accessibilityRole="checkbox"
        disabled={sending}
        accessibilityState={{checked: allowed}}
        style={styles.consent}
        onPress={() => { Keyboard.dismiss(); setAllowed(value => !value); }}>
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

function ReferSuccess({onDashboard}: {onDashboard: () => void}) {
  const {colors, isDark} = useTheme();
  return (
    <>
      <View style={[styles.successIcon, {backgroundColor: isDark ? colors.background : '#F0FBF5'}]}>
        <Glyph name="check" size={scaleFont(36)} color="#55B685" />
      </View>
      <Text accessibilityRole="header" style={[styles.successTitle, {color: colors.text}]}>रेफरल सफल!</Text>
      <Text style={[styles.message, {color: isDark ? colors.textSecondary : '#555555'}]}>
        आपकी सहेली की जानकारी हमें मिल गई है। रेफरल का स्टेटस आप हिस्ट्री में देख सकते हैं।
      </Text>
      <Button label="डैशबोर्ड पर लौटें" style={styles.done} onPress={onDashboard} />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {flex: 1, justifyContent: 'flex-end'},
  backdrop: {...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 0, 0, 0.54)'},
  sheet: {maxHeight: '86%', borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden'},
  compact: {maxHeight: '100%'},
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
  scroll: {flexGrow: 0, flexShrink: 1},
  body: {padding: Spacing.lg},
  header: {paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, paddingBottom: Spacing.md},
  close: {position: 'absolute', top: Spacing.md, right: Spacing.md, width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  closeInHeader: {top: Spacing.lg},
  title: {...Typography.h2},
  eyebrow: {...Typography.caption, fontWeight: '700'},
  formTitle: {paddingTop: Spacing.lg, paddingHorizontal: Spacing.lg, paddingRight: 64},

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
  phoneRow: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: scaleFont(10)},
  dialCode: {...Typography.body},
  input: {flex: 1, minWidth: 0, fontSize: FontSizes.input2, paddingHorizontal: 0, paddingVertical: Spacing.sm, outlineWidth: 0},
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
