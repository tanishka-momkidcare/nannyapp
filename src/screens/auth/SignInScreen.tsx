import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AuthFormScrollView, AuthHeading } from './AuthFormScrollView';
import { ScreenWrapper } from '../../components/ScreenWrapper';
import Svg, { Path } from 'react-native-svg';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../navigation/types';
import { LoginScreenBottomIcon } from '../../assets/images/LoginScreenBottomIcon';
import {
  CountryCodePicker,
  DEFAULT_COUNTRY,
  type Country,
} from '../../components/CountryCodePicker';
import { BottomRightDecoration } from '../../components/BottomRightDecoration';
import { Button } from '../../components/Button';
import { useTheme } from '../../context';
import { FontSizes, BorderRadius, Spacing } from '../../constants';
import { GreyLockIcon } from '../../assets/images/GreyLockIcon';
import { TermsAgreement } from './TermsAgreement';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export function SignInScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const [phone, setPhone] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [openingOtp, setOpeningOtp] = useState(false);
  const canSubmit = /^\d{10}$/.test(phone.trim()) && agreed && !openingOtp;

  useEffect(() => navigation.addListener('focus', () => setOpeningOtp(false)), [navigation]);

  function handleSendOTP() {
    if (!canSubmit || !navigation.isFocused()) return;
    setOpeningOtp(true);
    navigation.navigate('OTPVerification', { phone: phone.trim(), termsAccepted: agreed });
  }

  return (
    <ScreenWrapper style={styles.container}>
      <AuthFormScrollView>
        <AuthHeading title="लॉगिन करें या नया खाता बनाएं" />
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          अपना मोबाइल नंबर दर्ज करके शुरू करें
        </Text>
        <View
          style={[
            styles.phoneRow,
            {
              backgroundColor: colors.inputBackground,
            },
          ]}
        >
          <View style={styles.phoneIconBox}>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path
                d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1.003 1.003 0 011.01-.24c1.12.37 2.33.57 3.57.57.55 0 1.01.46 1.01 1.01v3.49c0 .55-.46 1.01-1.01 1.01C10.07 21.02 2.98 13.93 2.98 4.98c0-.55.46-1.01 1.01-1.01H7.5c.55 0 1.01.46 1.01 1.01 0 1.25.2 2.45.57 3.57.11.35.03.74-.24 1.01l-2.22 2.23z"
                fill={colors.iconBlue}
              />
            </Svg>
          </View>
          <View
            style={[styles.verticalDivider, { backgroundColor: colors.border }]}
          />
          <CountryCodePicker selected={country} onSelect={setCountry} />
          <TextInput
            style={[styles.phoneInput, { color: colors.inputText }]}
            placeholder="मोबाइल नंबर"
            placeholderTextColor={colors.inputPlaceholder}
            keyboardType="phone-pad"
            maxLength={10}
            value={phone}
            onChangeText={setPhone}
          />
        </View>

        {/* ── OTP hint ── */}
        <Text style={[styles.otpHint, { color: colors.textMuted }]}>
          आपके मोबाइल नंबर की पुष्टि के लिए हम{'\n'}SMS के माध्यम से OTP भेजेंगे
        </Text>

        <TermsAgreement agreed={agreed} onChange={setAgreed} onOpen={() => navigation.navigate('Terms')} />

        <View style={styles.flex} />

        {/* ── Send OTP button ── */}
        <Button
          label="OTP भेजें"
          loading={openingOtp}
          arrow
          disabled={!canSubmit}
          icon={<GreyLockIcon width={15} height={15} color={canSubmit ? '#FFFFFF' : undefined} />}
          style={styles.button}
          onPress={handleSendOTP}
        />
      </AuthFormScrollView>

      {/* ── Bottom-right decorative icon ── */}
      <BottomRightDecoration
        icon={<LoginScreenBottomIcon width={280} height={280} />}
      />
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {overflow: 'hidden'},
  flex: {
    flex: 1,
  },
  subtitle: {
    fontSize: FontSizes.caption,
    paddingHorizontal: Spacing.lg,
    marginBottom: 20,
  },

  /* ── Phone input ── */
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.container,
    marginHorizontal: Spacing.lg,
    borderWidth: 0,
  },
  phoneIconBox: {
    paddingLeft: 10,
    paddingRight: 6,
  },
  verticalDivider: {
    width: 1,
    height: 24,
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 16,
    fontSize: FontSizes.input,
  },

  /* ── Hint ── */
  otpHint: {
    fontSize: FontSizes.sm,
    marginTop: 10,
    marginBottom: 22,
    lineHeight: 18,
    paddingHorizontal: Spacing.lg,
  },

  /* ── Button ── */
  button: {
    marginHorizontal: Spacing.lg,
  },
});
