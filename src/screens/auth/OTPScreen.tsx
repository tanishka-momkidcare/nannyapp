import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Modal,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AuthFormScrollView } from './AuthFormScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BottomRightDecoration } from '../../components/BottomRightDecoration';
import { Button } from '../../components/Button';
import { Glyph } from '../../components/Glyph';
import { Enter } from '../../components/Motion';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import Svg, { Path } from 'react-native-svg';
import { useAuth, useTheme } from '../../context';
import { FontSizes, BorderRadius, Spacing } from '../../constants';
import type { AuthStackParamList } from '../../navigation/types';
import { sendOtp, verifyOtp } from '../../services/authApi';
import { LoginScreenMomWithBaby } from '../../assets/images/LoginScreenMomWithBaby';
import { MKCLogo } from '../../assets/images/MKCLogo';
import { MKCLogoIconBlue } from '../../assets/images/MKCLogoIconBlue';
import { LoginScreenBottomIcon } from '../../assets/images/LoginScreenBottomIcon';
import { GreyLockIcon } from '../../assets/images/GreyLockIcon';

const { width } = Dimensions.get('window');
const OTP_LENGTH = 6;
const RESEND_SECONDS = 49;

type Props = NativeStackScreenProps<AuthStackParamList, 'OTPVerification'>;

export function OTPScreen({ route, navigation }: Props) {
  const { phone } = route.params;
  const { signIn } = useAuth();
  const { colors, isDark } = useTheme();
  const reduceMotion = useReducedMotion();

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [timer, setTimer] = useState(0);
  const [sendState, setSendState] = useState<'sending' | 'sent' | 'failed'>('sending');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [focusedBox, setFocusedBox] = useState<number | null>(null);
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const sending = sendState === 'sending';
  const sendFailed = sendState === 'failed';

  useEffect(() => {
    if (!sending) return;
    inputRefs.current[0]?.focus();

    let active = true;
    sendOtp(phone).then(() => {
      if (!active) return;
      setTimer(RESEND_SECONDS);
      setSendState('sent');
    }).catch((error: unknown) => {
      if (!active) return;
      setSendState('failed');
      setErrorMsg(error instanceof Error && error.message
        ? error.message
        : 'OTP भेजने में समस्या हुई। कृपया पुनः प्रयास करें।');
    });
    return () => { active = false; };
  }, [phone, sending]);

  useEffect(() => {
    if (timer <= 0) {
      return;
    }
    const id = setInterval(() => setTimer(t => t - 1), 1000);
    return () => clearInterval(id);
  }, [timer]);

  function handleChange(text: string, index: number) {
    let digits = text.replace(/\D/g, '');
    if (text && !digits) return;
    // A platform may append the pasted code to an existing digit instead of replacing it.
    if (digits.length === OTP_LENGTH + 1 && otp[index] && digits.startsWith(otp[index])) {
      digits = digits.slice(1);
    }
    const start = digits.length >= OTP_LENGTH ? 0 : index;
    const next = [...otp];
    if (!digits) {
      next[index] = '';
    } else {
      const inserted = digits.slice(0, OTP_LENGTH - start);
      next.splice(start, inserted.length, ...inserted);
    }
    setOtp(next);
    if (errorMsg && sendState === 'sent') setErrorMsg('');
    if (digits) {
      inputRefs.current[Math.min(start + digits.length, OTP_LENGTH - 1)]?.focus();
    }
  }

  function handleKeyPress(key: string, index: number) {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      const next = [...otp];
      next[index - 1] = '';
      setOtp(next);
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function handleVerify() {
    const code = otp.join('');
    if (code.length < OTP_LENGTH || sendState !== 'sent' || verifying) {
      return;
    }
    setVerifying(true);
    try {
      const result = await verifyOtp(phone, code);
      const vendorName = [result.vendor.firstName, result.vendor.lastName]
        .filter(Boolean)
        .join(' ');

      // Login should happen right after OTP verification.
      // Preferred job location can be saved later via separate API flow.
      await signIn(
        result.accessToken,
        result.refreshToken,
        result.vendor.id,
        result.vendor.mobile,
        {name: vendorName, termsAccepted: route.params.termsAccepted},
      );
    } catch (e: any) {
      setErrorMsg(e.message || 'OTP सत्यापन में समस्या हुई।');
    } finally {
      setVerifying(false);
    }
  }

  function handleResend() {
    if (timer > 0 || sending || verifying) {
      return;
    }
    setSendState('sending');
    setOtp(Array(OTP_LENGTH).fill(''));
    setErrorMsg('');
  }

  const canVerify = otp.join('').length === OTP_LENGTH && sendState === 'sent' && !verifying;
  const statusText = sending
    ? `+91 ${phone} पर OTP भेज रहे हैं…`
    : sendFailed
      ? `+91 ${phone} पर OTP नहीं भेज पाए।`
      : `+91 ${phone} पर OTP भेज दिया गया है।`;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />

      <AuthFormScrollView>
        {/* ── Back button ── */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 6l-6 6 6 6"
              stroke={colors.text}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </TouchableOpacity>

        {/* ── Hero ── */}
        <View style={styles.heroSection}>
          <View style={styles.heroImageWrap}>
            <LoginScreenMomWithBaby width={width * 0.8} height={width * 0.62} />
          </View>
        </View>

        {/* ── Logo ── */}
        <View style={styles.logoContainer}>
          <MKCLogoIconBlue
            width={150}
            height={150}
            style={styles.logoIcon}
          />
          <MKCLogo
            width={98}
            height={41}
            style={styles.logoMain}
          />
        </View>

        {/* ── Title ── */}
        <Text style={[styles.title, { color: colors.text }]}>OTP सत्यापन</Text>
        <View style={styles.statusRow}>
          <View style={[styles.statusIcon, {backgroundColor: colors.selectedRow}]}>
            {sending ? (
              <ActivityIndicator size="small" color={colors.iconBlue} />
            ) : (
              <Enter key={sendState} reduceMotion={reduceMotion}>
                <Glyph name={sendFailed ? 'warning' : 'check'} size={20} color={sendFailed ? colors.danger : colors.success} />
              </Enter>
            )}
          </View>
          <Text accessibilityLiveRegion="polite" style={[styles.subtitle, {color: colors.text}]}>
            {statusText}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="मोबाइल नंबर बदलें"
            onPress={() => navigation.goBack()}
            hitSlop={8}>
            <Glyph name="edit" size={18} color={colors.iconBlue} />
          </TouchableOpacity>
        </View>

        {/* ── OTP input boxes ── */}
        <View style={styles.otpRow}>
          {otp.map((digit, i) => (
            <TextInput
              key={i}
              ref={ref => {
                inputRefs.current[i] = ref;
              }}
              style={[
                styles.otpBox,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: focusedBox === i ? colors.iconBlue : colors.inputBorder,
                  color: errorMsg && !sendFailed ? colors.danger : colors.textBlue,
                },
                digit
                  ? {
                      borderColor: colors.iconBlue,
                      backgroundColor: colors.otpFilledBackground,
                    }
                  : null,
                errorMsg && !sendFailed
                  ? {
                      borderColor: colors.danger,
                    }
                  : null,
              ]}
              value={digit}
              editable={!sendFailed && !verifying}
              onFocus={() => setFocusedBox(i)}
              onBlur={() => setFocusedBox(current => current === i ? null : current)}
              onChangeText={text => handleChange(text, i)}
              onKeyPress={({ nativeEvent }) =>
                handleKeyPress(nativeEvent.key, i)
              }
              keyboardType="number-pad"
              accessibilityLabel={`OTP ${i + 1}`}
              textAlign="center"
              selectTextOnFocus
              autoComplete="off"
            />
          ))}
        </View>

        {/* ── Error message ── */}
        {errorMsg ? (
          <Text accessibilityRole="alert" style={[styles.errorText, {color: colors.danger}]}>{errorMsg}</Text>
        ) : null}

        {/* ── Resend ── */}
        <View style={styles.resend}>
          {sending ? (
            <Text style={[styles.resendQuestion, {color: colors.textSecondary}]}>
              SMS मिलते ही 6 अंकों का OTP दर्ज करें।
            </Text>
          ) : (
            <View style={styles.resendRow}>
              {!sendFailed && (
                <Text style={[styles.resendQuestion, {color: colors.textSecondary}]}>OTP नहीं मिला?</Text>
              )}
              {timer > 0 ? (
                <Text style={[styles.resendText, {color: colors.textSecondary}]}>
                  {`${timer} सेकंड में पुनः भेजें`}
                </Text>
              ) : (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={handleResend}
                  disabled={verifying}
                  hitSlop={8}
                  style={styles.retry}
                  activeOpacity={0.7}>
                  <Glyph name="refresh" size={16} color={colors.iconBlue} />
                  <Text style={[styles.resendText, {color: colors.textBlue}]}>पुनः भेजें</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        <View style={styles.flex} />

        {/* ── Verify button ── */}
        <Button
          label="सत्यापित करें"
          arrow
          disabled={!canVerify}
          icon={<GreyLockIcon width={15} height={15} color={canVerify ? '#FFFFFF' : undefined} />}
          style={styles.button}
          onPress={handleVerify}
        />
      </AuthFormScrollView>

      {/* ── Bottom-right decorative icon ── */}
      <BottomRightDecoration
        icon={<LoginScreenBottomIcon width={280} height={280} />}
      />

      {/* ── Verifying popup ── */}
      <Modal
        visible={verifying}
        transparent
        animationType="fade"
        statusBarTranslucent
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalBox, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
            <ActivityIndicator size="large" color={colors.iconBlue} />
            <Text style={[styles.modalText, { color: colors.text }]}>
              आपका नंबर वेरिफाई किया जा रहा है…
            </Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  flex: {
    flex: 1,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    marginHorizontal: Spacing.lg,
    marginBottom: 8,
  },
  logoIcon: {
    marginLeft: -88,
    marginTop: -100,
  },
  logoMain: {
    paddingHorizontal: 24,
    marginTop: -50,
  },

  /* ── Hero ── */
  heroSection: {
    alignItems: 'center',
    justifyContent: 'center',
    height: width * 0.75,
    marginTop: 20,
  },
  heroImageWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* ── Logo ── */
  logoContainer: {
    paddingHorizontal: 0,
    marginBottom: 14,
    gap: 2,
  },

  /* ── Text ── */
  title: {
    fontSize: FontSizes.title,
    fontWeight: '800',
    paddingHorizontal: Spacing.lg,
    marginBottom: 4,
    lineHeight: 28,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  statusIcon: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  subtitle: {flex: 1, fontSize: FontSizes.caption},

  /* ── Back Button ── */
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
    marginTop: 8,
  },

  /* ── OTP ── */
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: Spacing.lg,
    marginBottom: 10,
  },
  otpBox: {
    width: (width - 2 * Spacing.lg - 30) / OTP_LENGTH,
    height: 54,
    borderWidth: 1,
    borderRadius: BorderRadius.container,
    fontSize: FontSizes.h2,
    fontWeight: '700',
  },

  /* ── Resend ── */
  resend: {marginHorizontal: Spacing.lg, marginBottom: 28, minHeight: 32},
  resendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  retry: {flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, minHeight: 32},
  resendQuestion: {
    fontSize: FontSizes.caption,
  },
  resendText: {
    fontSize: FontSizes.caption,
    fontWeight: '600',
  },

  /* ── Button ── */
  button: {
    marginHorizontal: Spacing.lg,
  },

  /* ── Modal ── */
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBox: {
    borderRadius: BorderRadius.xl,
    paddingVertical: 32,
    paddingHorizontal: 36,
    alignItems: 'center',
    gap: 16,
    elevation: 5,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalText: {
    fontSize: FontSizes.body,
    fontWeight: '600',
    textAlign: 'center',
  },
});
