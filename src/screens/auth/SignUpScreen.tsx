import React, {useState} from 'react';
import {StyleSheet, Text, TextInput, TouchableOpacity, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {KeyboardAwareScrollView} from 'react-native-keyboard-aware-scroll-view';
import {CountryCodePicker, DEFAULT_COUNTRY} from '../../components/CountryCodePicker';
import {ScreenHeader} from '../../components/ScreenHeader';
import {ScreenWrapper} from '../../components/ScreenWrapper';
import {BorderRadius, FontSizes, Spacing} from '../../constants';
import {useTheme} from '../../context';
import type {AuthStackParamList} from '../../navigation/types';
import {TermsAgreement} from './TermsAgreement';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

export function SignUpScreen({navigation}: Props) {
  const {colors} = useTheme();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [agreed, setAgreed] = useState(false);

  return (
    <ScreenWrapper>
      <ScreenHeader title="नया खाता बनाएं" />
      <KeyboardAwareScrollView enableOnAndroid keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Text style={[styles.title, {color: colors.text}]}>Momkidcare से जुड़ें</Text>
        <Text style={[styles.notice, {color: colors.textMuted}]}>
          नया रजिस्ट्रेशन जल्द शुरू होगा। अभी आपकी जानकारी सेव नहीं होगी।
        </Text>
        <View style={[styles.field, {backgroundColor: colors.inputBackground}]}>
          <TextInput
            accessibilityLabel="पूरा नाम"
            placeholder="पूरा नाम"
            placeholderTextColor={colors.inputPlaceholder}
            style={[styles.input, {color: colors.inputText}]}
            autoCapitalize="words"
            autoComplete="name"
            value={name}
            onChangeText={setName}
          />
        </View>
        <View style={[styles.field, {backgroundColor: colors.inputBackground}]}>
          <CountryCodePicker selected={country} onSelect={setCountry} />
          <TextInput
            accessibilityLabel="मोबाइल नंबर"
            placeholder="मोबाइल नंबर"
            placeholderTextColor={colors.inputPlaceholder}
            style={[styles.input, {color: colors.inputText}]}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={text => setPhone(text.replace(/\D/g, '').slice(0, 10))}
          />
        </View>
        <TermsAgreement agreed={agreed} onChange={setAgreed} onOpen={() => navigation.navigate('Terms')} />
        <TouchableOpacity disabled accessibilityRole="button" aria-disabled
          style={[styles.submit, {backgroundColor: colors.buttonDisabled}]}>
          <Text style={[styles.action, {color: colors.buttonDisabledText}]}>खाता बनाएं</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="link" onPress={() => navigation.goBack()} style={styles.login}>
          <Text style={[styles.action, {color: colors.textBlue}]}>पहले से खाता है? लॉगिन करें</Text>
        </TouchableOpacity>
      </KeyboardAwareScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: {paddingVertical: Spacing.lg},
  title: {fontSize: FontSizes.title, fontWeight: '800', marginHorizontal: Spacing.lg},
  notice: {fontSize: FontSizes.caption, marginHorizontal: Spacing.lg, marginTop: 6, marginBottom: 24},
  field: {
    flexDirection: 'row', alignItems: 'center', borderRadius: BorderRadius.container,
    marginHorizontal: Spacing.lg, paddingHorizontal: 12, marginBottom: 18,
  },
  input: {flex: 1, fontSize: FontSizes.input, paddingVertical: 16},
  submit: {
    minHeight: 48, marginHorizontal: Spacing.lg, borderRadius: BorderRadius.button,
    alignItems: 'center', justifyContent: 'center',
  },
  action: {fontSize: FontSizes.caption, fontWeight: '600'},
  login: {minHeight: 48, alignSelf: 'center', justifyContent: 'center'},
});
