import React from 'react';
import {TextInput} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Button} from '../src/components/Button';
import {OTPScreen} from '../src/screens/auth/OTPScreen';
import {verifyOtp} from '../src/services/authApi';

const mockSignIn = jest.fn();
jest.mock('../src/context', () => ({
  useAuth: () => ({signIn: mockSignIn}),
  useTheme: () => ({colors: {}, isDark: false}),
}));
jest.mock('../src/services/authApi', () => ({verifyOtp: jest.fn()}));
jest.mock('react-native-config', () => ({}));
jest.mock('react-native-otp-verify', () => ({}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('react-native-keyboard-aware-scroll-view', () => ({KeyboardAwareScrollView: require('react-native').View}));
jest.mock('../src/components/Button', () => ({Button: () => null}));
jest.mock('../src/components/BottomRightDecoration', () => ({BottomRightDecoration: () => null}));
jest.mock('../src/assets/images/LoginScreenMomWithBaby', () => ({LoginScreenMomWithBaby: () => null}));
jest.mock('../src/assets/images/MKCLogo', () => ({MKCLogo: () => null}));
jest.mock('../src/assets/images/MKCLogoIconBlue', () => ({MKCLogoIconBlue: () => null}));

let renderer: ReactTestRenderer.ReactTestRenderer;
const inputs = () => renderer.root.findAllByType(TextInput);
const values = () => inputs().map(input => input.props.value);
const change = (index: number, text: string) => act(async () => inputs()[index].props.onChangeText(text));

beforeEach(async () => {
  jest.useFakeTimers();
  type Props = React.ComponentProps<typeof OTPScreen>;
  const navigation: Pick<Props['navigation'], 'goBack'> = {goBack: jest.fn()};
  const props: Props = {
    route: {key: 'otp', name: 'OTPVerification', params: {phone: '0000000000', termsAccepted: true}},
    navigation: navigation as Props['navigation'],
  };
  await act(async () => { renderer = ReactTestRenderer.create(<OTPScreen {...props} />); });
});

afterEach(async () => {
  await act(async () => renderer.unmount());
  jest.useRealTimers();
});

test('pasting a full code into a later box replaces the whole OTP and preserves leading zeroes', async () => {
  await change(0, '9');
  expect(inputs()[3].props.maxLength ?? Infinity).toBeGreaterThanOrEqual(6);
  await change(3, '012 345');
  expect(values()).toEqual(['0', '1', '2', '3', '4', '5']);
  const verify = renderer.root.findByType(Button);
  expect(verify.props.disabled).toBe(false);
  jest.mocked(verifyOtp).mockRejectedValueOnce(new Error('Invalid code'));
  await act(async () => verify.props.onPress());
  expect(verifyOtp).toHaveBeenCalledWith('0000000000', '012345');
  await change(5, '5654321');
  expect(values()).toEqual(['6', '5', '4', '3', '2', '1']);
});

test('verified login carries the signed-in profile and the terms choice into the session', async () => {
  jest.mocked(verifyOtp).mockResolvedValueOnce({
    accessToken: 'access', refreshToken: 'refresh', expiresIn: 600,
    vendor: {id: 'one', mobile: '0000000000', firstName: 'Asha', lastName: 'Devi'},
  });
  await change(0, '123456');
  await act(async () => renderer.root.findByType(Button).props.onPress());
  expect(mockSignIn).toHaveBeenCalledWith('access', 'refresh', 'one', '0000000000', {
    name: 'Asha Devi', termsAccepted: true,
  });
});

test('partial paste starts in the selected box and backspace still removes one digit', async () => {
  await change(0, '1');
  await change(1, '23');
  expect(values()).toEqual(['1', '2', '3', '', '', '']);
  await act(async () => inputs()[3].props.onKeyPress({nativeEvent: {key: 'Backspace'}}));
  expect(values()).toEqual(['1', '2', '', '', '', '']);
  expect(renderer.root.findByType(Button).props.disabled).toBe(true);
});
