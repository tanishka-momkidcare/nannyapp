import React from 'react';
import {AccessibilityInfo, ActivityIndicator, DeviceEventEmitter, Keyboard, Platform, ScrollView, Text, TextInput, TouchableOpacity} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Button} from '../src/components/Button';
import {OTPScreen} from '../src/screens/auth/OTPScreen';
import {SignInScreen} from '../src/screens/auth/SignInScreen';
import {TermsAgreement} from '../src/screens/auth/TermsAgreement';
import Axios from '../src/services/Axios';

const mockSignIn = jest.fn();
jest.mock('../src/context', () => ({
  useAuth: () => ({signIn: mockSignIn}),
  useTheme: () => ({colors: {}, isDark: false}),
}));
jest.mock('../src/services/Axios', () => ({post: jest.fn()}));
jest.mock('../src/components/CountryCodePicker', () => ({CountryCodePicker: () => null, DEFAULT_COUNTRY: {}}));
jest.mock('react-native-config', () => ({}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({top: 24, bottom: 0, left: 0, right: 0}),
}));
jest.mock('../src/components/Button', () => ({Button: () => null}));
jest.mock('../src/components/BottomRightDecoration', () => ({BottomRightDecoration: () => null}));
jest.mock('../src/assets/images/LoginScreenMomWithBaby', () => ({LoginScreenMomWithBaby: () => null}));
jest.mock('../src/assets/images/MKCLogo', () => ({MKCLogo: () => null}));
jest.mock('../src/assets/images/MKCLogoIconBlue', () => ({MKCLogoIconBlue: () => null}));

let renderer: ReactTestRenderer.ReactTestRenderer;
const inputs = () => renderer.root.findAllByType(TextInput);
const values = () => inputs().map(input => input.props.value);
const change = (index: number, text: string) => act(async () => inputs()[index].props.onChangeText(text));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.mocked(Axios.post).mockResolvedValue({status: 200, data: {success: true}});
});

async function openOtp() {
  type Props = React.ComponentProps<typeof OTPScreen>;
  const navigation: Pick<Props['navigation'], 'goBack'> = {goBack: jest.fn()};
  const props: Props = {
    route: {key: 'otp', name: 'OTPVerification', params: {phone: '0000000000', termsAccepted: true}},
    navigation: navigation as Props['navigation'],
  };
  await act(async () => { renderer = ReactTestRenderer.create(<OTPScreen {...props} />); });
}

afterEach(async () => {
  await act(async () => renderer.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('login and verification scroll once to the final button position when the keyboard resizes the screen', async () => {
  const metrics = {screenX: 0, screenY: 420, width: 360, height: 320};
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const keyboard = jest.spyOn(Keyboard, 'metrics').mockReturnValue(undefined);
  const scroll = () => renderer.root.findByType(ScrollView);
  function layout(viewport: number, content: number) {
    act(() => {
      scroll().props.onLayout({nativeEvent: {layout: {height: viewport}}});
      scroll().props.onContentSizeChange(360, content);
    });
  }
  const nextFrame = () => act(() => { jest.advanceTimersByTime(16); });
  type Props = React.ComponentProps<typeof SignInScreen>;
  const navigation: Pick<Props['navigation'], 'addListener'> = {addListener: jest.fn(() => jest.fn())};
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SignInScreen navigation={navigation as Props['navigation']} route={{key: 'login', name: 'SignIn'}} />,
    );
  });
  const show = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
  const hide = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
  layout(716, 780);
  act(() => DeviceEventEmitter.emit(show, {endCoordinates: metrics}));
  expect(scroll().props.style.maxHeight).toBe(396);
  layout(396, 780);
  layout(396, 756);
  nextFrame();
  layout(396, 756);
  nextFrame();
  expect(scroll().instance.scrollTo).toHaveBeenCalledTimes(1);
  expect(scroll().instance.scrollTo).toHaveBeenCalledWith({y: 360, animated: true});
  expect(scroll().findByType(Button).props.label).toBe('OTP भेजें');

  act(() => renderer.unmount());
  keyboard.mockReturnValue(metrics);
  jest.clearAllMocks();
  await openOtp();
  expect(scroll().props.style.maxHeight).toBe(396);
  layout(396, 700);
  nextFrame();
  expect(scroll().instance.scrollTo).toHaveBeenCalledTimes(1);
  expect(scroll().instance.scrollTo).toHaveBeenCalledWith({y: 304, animated: true});
  expect(scroll().findByType(Button).props.label).toBe('OTP वेरिफाई करें');
  layout(396, 740);
  act(() => DeviceEventEmitter.emit(hide, {endCoordinates: {...metrics, height: 0}}));
  nextFrame();
  expect(scroll().instance.scrollTo).toHaveBeenCalledTimes(2);
  expect(scroll().instance.scrollTo).toHaveBeenLastCalledWith({y: 0, animated: true});
});

test('Send OTP navigates immediately and a slow request does not block code entry or start the countdown', async () => {
  let finish!: () => void;
  jest.mocked(Axios.post).mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve({status: 200, data: {success: true}});
  }));
  type Props = React.ComponentProps<typeof SignInScreen>;
  const navigate = jest.fn();
  const addListener = jest.fn(() => jest.fn());
  const navigation: Pick<Props['navigation'], 'navigate' | 'isFocused' | 'addListener'> = {
    navigate, isFocused: () => true, addListener,
  };
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SignInScreen navigation={navigation as Props['navigation']} route={{key: 'login', name: 'SignIn'}} />,
    );
  });
  const loginText = renderer.root.findAllByType(Text).map(item => item.props.children);
  expect(loginText).toContain('लॉगिन करें या नया खाता बनाएं');
  expect(loginText).not.toContain('नया खाता बनाएं (Sign Up)');
  await change(0, '0000000000');
  expect(renderer.root.findByType(Button).props.disabled).toBe(true);
  act(() => renderer.root.findByType(TermsAgreement).props.onChange(true));
  act(() => renderer.root.findByType(Button).props.onPress());
  expect(renderer.root.findByType(Button).props.loading).toBe(true);
  expect(navigate).toHaveBeenCalledWith('OTPVerification', {phone: '0000000000', termsAccepted: true});
  expect(Axios.post).not.toHaveBeenCalled();
  act(() => renderer.unmount());
  await openOtp();
  expect(inputs()).toHaveLength(6);
  expect(renderer.root.findAllByType(ActivityIndicator)).toHaveLength(1);
  const labels = () => renderer.root.findAllByType(Text).map(text => text.props.children);
  expect(labels()).not.toContain('49 सेकंड में दोबारा भेजें');
  expect(Axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/send-otp$/), {mobile: '0000000000'},
    expect.objectContaining({timeout: 15_000}));
  await act(async () => renderer.unmount());
  await openOtp();
  expect(Axios.post).toHaveBeenCalledTimes(1);
  await change(0, '123456');
  expect(renderer.root.findByType(Button).props.disabled).toBe(true);
  expect(renderer.root.findAllByType(Text).some(text => String(text.props.children).includes('OTP भेज रहे हैं'))).toBe(true);
  await act(async () => finish());
  expect(renderer.root.findByType(Button).props.disabled).toBe(false);
  expect(renderer.root.findAllByType(ActivityIndicator)).toHaveLength(0);
  expect(renderer.root.findAllByType(Text).some(text => String(text.props.children).includes('OTP भेज दिया गया है'))).toBe(true);
  expect(renderer.root.findAllByProps({accessibilityRole: 'progressbar'})).toHaveLength(0);
  expect(labels()).toContain('49 सेकंड में दोबारा भेजें');
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(labels()).toContain('48 सेकंड में दोबारा भेजें');
  await act(async () => { jest.advanceTimersByTime(48_000); });
  expect(labels()).toContain('दोबारा भेजें');
  expect(Axios.post).toHaveBeenCalledTimes(1);
});

test('a failed send shows a Hindi network error and lets the user retry without waiting or sending twice', async () => {
  jest.mocked(Axios.post).mockRejectedValueOnce({isAxiosError: true, message: 'Network Error'});
  await openOtp();
  expect(renderer.root.findAllByType(Text).map(text => text.props.children)).toContain('नेटवर्क एरर। इंटरनेट चेक करके फिर कोशिश करें।');
  const resend = renderer.root.findAllByType(TouchableOpacity).find(item =>
    item.findAllByType(Text).some(text => text.props.children === 'दोबारा भेजें'),
  )!;
  expect(resend.props.disabled).toBe(false);
  await act(async () => { resend.props.onPress(); resend.props.onPress(); });
  expect(Axios.post).toHaveBeenCalledTimes(2);
  expect(renderer.root.findAllByType(Text).map(text => text.props.children)).not.toContain('नेटवर्क एरर। इंटरनेट चेक करके फिर कोशिश करें।');
  expect(inputs()[0].props.editable).toBe(true);
});

test('pasting a full code into a later box replaces the whole OTP and preserves leading zeroes', async () => {
  await openOtp();
  await change(0, '9');
  expect(inputs()[3].props.maxLength ?? Infinity).toBeGreaterThanOrEqual(6);
  await change(3, '012 345');
  expect(values()).toEqual(['0', '1', '2', '3', '4', '5']);
  const verify = renderer.root.findByType(Button);
  expect(verify.props.disabled).toBe(false);
  jest.mocked(Axios.post).mockRejectedValueOnce({isAxiosError: true, response: {
    status: 400, data: {success: false, code: 'INVALID_OTP', message: 'गलत OTP। फिर कोशिश करें।'},
  }});
  await act(async () => verify.props.onPress());
  expect(mockSignIn).not.toHaveBeenCalled();
  expect(renderer.root.findAllByType(Text).map(text => text.props.children)).toContain('गलत OTP। फिर कोशिश करें।');
  expect(Axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/verify-otp$/),
    {mobile: '0000000000', otp: '012345'}, expect.any(Object));
  await change(5, '5654321');
  expect(values()).toEqual(['6', '5', '4', '3', '2', '1']);
});

const verified = {
  accessToken: 'access', refreshToken: 'refresh', expiresIn: 900,
  vendor: {id: 'one', mobile: '0000000000', firstName: 'Asha', lastName: 'Devi'},
};

test('two fast verify taps submit one OTP and open one session', async () => {
  await openOtp();
  await change(0, '012345');
  const post = jest.mocked(Axios.post).mockClear();
  post.mockResolvedValue({status: 200, data: {success: true, data: {...verified, isNewUser: false, onboardingProgress: null}}});
  const verify = renderer.root.findByType(Button).props.onPress;
  await act(async () => { await Promise.all([verify(), verify()]); });
  expect(post).toHaveBeenCalledTimes(1);
  expect(mockSignIn).toHaveBeenCalledTimes(1);
});

test('expired OTP requires a fresh send before verification', async () => {
  await openOtp();
  await change(0, '012345');
  jest.mocked(Axios.post).mockRejectedValueOnce({isAxiosError: true, response: {
    status: 400, data: {success: false, code: 'OTP_EXPIRED', message: 'नया OTP मंगाएँ।'},
  }});
  await act(async () => renderer.root.findByType(Button).props.onPress());
  expect(values().join('')).toBe('');
  expect(inputs()[0].props.editable).toBe(false);
  expect(renderer.root.findByType(Button).props.disabled).toBe(true);
  const resend = renderer.root.findAllByType(TouchableOpacity).find(item =>
    item.findAllByType(Text).some(text => text.props.children === 'दोबारा भेजें'),
  )!;
  await act(async () => resend.props.onPress());
  expect(Axios.post).toHaveBeenLastCalledWith(expect.stringMatching(/send-otp$/), {mobile: '0000000000'}, expect.any(Object));
  expect(inputs()[0].props.editable).toBe(true);
});

test('rate limited OTP sends wait for Retry-After before enabling resend', async () => {
  jest.mocked(Axios.post).mockRejectedValueOnce({isAxiosError: true, response: {
    status: 429, headers: {'retry-after': '8'}, data: {success: false, message: 'Please wait 8 seconds.'},
  }});
  await openOtp();
  const resend = renderer.root.findAllByType(TouchableOpacity).find(item =>
    item.findAllByType(Text).some(text => text.props.children === 'दोबारा भेजें'),
  )!;
  expect(renderer.root.findAllByType(Text).map(text => text.props.children)).toContain('Please wait 8 seconds.');
  act(() => { jest.advanceTimersByTime(7999); });
  expect(resend.props.disabled).toBe(true);
  act(() => { jest.advanceTimersByTime(1); });
  expect(resend.props.disabled).toBe(false);
  expect(Axios.post).toHaveBeenCalledTimes(1);
});

test.each([true, false])('verified login carries isNewUser=%s, profile and consent into the session', async isNewUser => {
  await openOtp();
  const onboardingProgress = isNewUser ? {nextStep: 'personal', answers: {}} : null;
  jest.mocked(Axios.post).mockResolvedValueOnce({status: 200, data: {success: true, data: {...verified, isNewUser, onboardingProgress}}});
  await change(0, '123456');
  await act(async () => renderer.root.findByType(Button).props.onPress());
  expect(mockSignIn).toHaveBeenCalledWith('access', 'refresh', 'one', '0000000000', {
    name: 'Asha Devi', termsAccepted: true, onboardingProgress,
  });
});

test.each([undefined, 'false', 1])('invalid signup flag %s stops login without exposing field names', async isNewUser => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await openOtp();
  jest.mocked(Axios.post).mockResolvedValueOnce({status: 200, data: {success: true, data: {...verified, isNewUser}}});
  await change(0, '123456');
  await act(async () => renderer.root.findByType(Button).props.onPress());
  expect(mockSignIn).not.toHaveBeenCalled();
  expect(warn).toHaveBeenCalledWith('[Signup]', expect.stringContaining('data.isNewUser'));
  expect(renderer.root.findAllByType(Text).map(node => node.props.children)).toContain('सर्वर से सही जानकारी नहीं मिली। फिर कोशिश करें।');
});

test('a user-not-found response without verified credentials is not a new signup', async () => {
  await openOtp();
  jest.mocked(Axios.post).mockRejectedValueOnce({isAxiosError: true, response: {
    status: 404, data: {success: false, message: 'User not found'},
  }});
  await change(0, '123456');
  await act(async () => renderer.root.findByType(Button).props.onPress());
  expect(mockSignIn).not.toHaveBeenCalled();
  expect(renderer.root.findAllByType(Text).map(node => node.props.children)).toContain('User not found');
});

test('OTP on a fresh install restores saved answers instead of restarting signup', async () => {
  await openOtp();
  const onboardingProgress = {nextStep: 'jobs', answers: {
    fullName: 'Demo', age: 22, religion: 'Christian', gender: 'Female', hasWorkExperience: false, previousWork: [],
  }};
  jest.mocked(Axios.post).mockResolvedValueOnce({status: 200, data: {success: true, data: {...verified, isNewUser: true, onboardingProgress}}});
  await change(0, '123456');
  await act(async () => renderer.root.findByType(Button).props.onPress());
  expect(mockSignIn).toHaveBeenCalledWith('access', 'refresh', 'one', '0000000000', expect.objectContaining({onboardingProgress}));
});

test('partial paste starts in the selected box and backspace still removes one digit', async () => {
  await openOtp();
  await change(0, '1');
  await change(1, '23');
  expect(values()).toEqual(['1', '2', '3', '', '', '']);
  await act(async () => inputs()[3].props.onKeyPress({nativeEvent: {key: 'Backspace'}}));
  expect(values()).toEqual(['1', '2', '', '', '', '']);
  expect(renderer.root.findByType(Button).props.disabled).toBe(true);
});
