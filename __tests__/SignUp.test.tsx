import React from 'react';
import {Modal, Text, TextInput, TouchableOpacity} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Button} from '../src/components/Button';
import {SignUpScreen} from '../src/screens/auth/SignUpScreen';
import Axios from '../src/services/Axios';
import {ApiError} from '../src/services/apiRequest';
import {readSignupProgress, type SignupProgress, type SignupUpdate} from '../src/services/onboardingApi';
import {getCurrentJobLocation} from '../src/services/location/currentPosition';

const mockComplete = jest.fn();
let mockProgress: SignupProgress;
jest.mock('../src/services/Axios', () => ({request: jest.fn()}));
jest.mock('../src/context', () => ({
  useAuth: () => ({
    completeSignup: mockComplete, signupProgress: mockProgress,
    saveStep: require('../src/services/onboardingApi').saveSignupStep,
    restoreSignup: require('../src/services/onboardingApi').fetchSignupProgress,
  }),
  useTheme: () => ({colors: require('../src/constants').Colors.light, isDark: false}),
}));
jest.mock('react-native-config', () => ({}));
jest.mock('@react-navigation/native', () => ({useNavigation: () => ({isFocused: () => true})}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-vector-icons/Ionicons', () => () => null);
jest.mock('../src/services/location/currentPosition', () => ({getCurrentJobLocation: jest.fn(), getCurrentPosition: jest.fn()}));
jest.mock('../src/services/location/permissions', () => ({
  configureForegroundLocation: jest.fn(), requestAndroidForegroundLocation: async () => 'granted',
}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('react-native-keyboard-aware-scroll-view', () => ({KeyboardAwareScrollView: require('react-native').ScrollView}));
jest.mock('../src/hooks/useReducedMotion', () => ({useReducedMotion: () => true}));
jest.mock('../src/components/BottomRightDecoration', () => ({BottomRightDecoration: () => null}));
jest.mock('../src/assets/images/LoginScreenBottomIcon', () => ({LoginScreenBottomIcon: () => null}));
jest.mock('../src/assets/images/LoginScreenMomWithBaby', () => ({LoginScreenMomWithBaby: () => null}));
jest.mock('../src/assets/images/MKCLogo', () => ({MKCLogo: () => null}));
jest.mock('../src/assets/images/MKCLogoIconBlue', () => ({MKCLogoIconBlue: () => null}));
jest.mock('../src/assets/mkcLogoWhite.svg', () => () => null);

let renderer: ReactTestRenderer.ReactTestRenderer;
const find = (label: string) => renderer.root.findAllByType(TouchableOpacity)
  .find(item => item.props.accessibilityLabel === label);
const button = () => renderer.root.findByType(Button).props;
const next = () => act(async () => { await button().onPress(); });
const location = {address: 'Demo Area', latitude: 28.6, longitude: 77.2};
const useGPS = () => act(async () => { await find('वर्तमान लोकेशन उपयोग करें')!.props.onPress(); });
function press(label: string) {
  const item = find(label);
  if (!item) throw new Error(`Missing choice: ${label}`);
  act(() => { item.props.onPress(); });
}
function input(label: string, text: string) {
  const field = renderer.root.findAllByType(TextInput).find(item => item.props.accessibilityLabel === label);
  if (!field) throw new Error(`Missing field: ${label}`);
  act(() => field.props.onChangeText(text));
}

beforeEach(async () => {
  mockComplete.mockReset();
  jest.mocked(getCurrentJobLocation).mockReset().mockResolvedValue({label: location.address, lat: 28.6, lng: 77.2});
  mockProgress = {nextStep: 'personal', answers: {}};
  jest.mocked(Axios.request<unknown, unknown, SignupUpdate>).mockReset().mockImplementation(async ({data}) => {
    if (!data) throw new Error('Expected a step save');
    const answers = {...mockProgress.answers, ...data.answers};
    const nextSteps = {personal: 'experience', previous: 'jobs', jobs: 'hours', hours: 'residence', residence: 'workplace'} as const;
    const nextStep = data.step === 'experience' ? (data.answers.hasWorkExperience ? 'previous' : 'jobs') : nextSteps[data.step];
    if (answers.hasWorkExperience === false) answers.previousWork = [];
    mockProgress = {nextStep, answers};
    return {status: 200, data: {success: true, data: {isNewUser: true, onboardingProgress: mockProgress}}};
  });
  await act(async () => { renderer = ReactTestRenderer.create(<SignUpScreen />); });
});
afterEach(async () => { await act(async () => renderer.unmount()); });

function personal() {
  input('पूरा नाम', '  Demo Name ');
  input('उम्र', '18');
  press('धर्म चुनें');
  press('यहूदी (Judaism)');
  press('महिला');
}

test('religion choices overlay the form and dismiss without changing the selection', () => {
  personal();
  const gender = find('महिला');
  press('धर्म चुनें');
  const menu = renderer.root.findByType(Modal);
  expect(menu.findByProps({accessibilityLabel: 'यहूदी (Judaism)'}).props.accessibilityState.checked).toBe(true);
  act(() => menu.findByProps({accessibilityLabel: 'बंद करें'}).props.onPress());
  expect(find('हिंदू (Hindu)')).toBeUndefined();
  expect(find('महिला')).toBe(gender);
  expect(button().disabled).toBe(false);
  press('धर्म चुनें');
  act(() => renderer.root.findByType(Modal).props.onRequestClose());
  expect(find('धर्म चुनें')?.props.accessibilityState.expanded).toBe(false);
  expect(Axios.request).not.toHaveBeenCalled();
});

test('Next saves only the current step, rejects a mismatched response and allows retry', async () => {
  personal();
  const request = jest.mocked(Axios.request);
  expect(request).not.toHaveBeenCalled();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  request.mockResolvedValueOnce({status: 200, data: {success: true, data: {isNewUser: true, onboardingProgress: {nextStep: 'hours', answers: {}}}}});
  await next();
  expect(find('महिला')?.props.accessibilityState.checked).toBe(true);
  expect(request).toHaveBeenCalledWith(expect.objectContaining({
    method: 'PUT', url: expect.stringMatching(/onboarding\/progress$/),
    data: {step: 'personal', answers: {fullName: 'Demo Name', age: 18, religion: 'Judaism', gender: 'Female'}},
  }));
  await next();
  expect(find('नहीं, मैं फ्रेशर हूँ')).toBeDefined();
  jest.restoreAllMocks();
});

test('a lost step response is confirmed by GET before advancing and double taps send one PUT', async () => {
  personal();
  const request = jest.mocked(Axios.request);
  request.mockRejectedValueOnce({isAxiosError: true, message: 'timeout'})
    .mockResolvedValueOnce({status: 200, data: {success: true, data: {isNewUser: true, onboardingProgress: {
      nextStep: 'experience', answers: {fullName: 'Demo Name', age: 18, religion: 'Judaism', gender: 'Female'},
    }}}});
  const submit = button().onPress;
  await act(async () => { await Promise.all([submit(), submit()]); });
  expect(request.mock.calls.map(([config]) => config.method)).toEqual(['PUT', 'GET']);
  expect(find('नहीं, मैं फ्रेशर हूँ')).toBeDefined();
});

test('a conflicting step reloads the server draft before more edits, without replaying the write', async () => {
  personal();
  const request = jest.mocked(Axios.request);
  request.mockRejectedValueOnce({isAxiosError: true, response: {
    status: 409, data: {success: false, message: 'प्रोफाइल बदल गई है।'},
  }}).mockResolvedValueOnce({status: 200, data: {success: true, data: {isNewUser: true, onboardingProgress: {
    nextStep: 'experience', answers: {fullName: 'Updated', age: 29, religion: 'Sikhism', gender: 'Female'},
  }}}});
  await next();
  expect(request.mock.calls.map(([config]) => config.method)).toEqual(['PUT', 'GET']);
  expect(renderer.root.findAllByType(Text).map(node => node.props.children)).toContain('प्रोफाइल बदल गई है।');
  press('वापस');
  expect(renderer.root.findAllByType(TextInput).map(field => field.props.value)).toEqual(['Updated', '29']);
});

test('final submission conflicts replace stale workplace choices with the current server step', async () => {
  const details = {fullName: 'Demo', age: 23, religion: 'Jainism', gender: 'Female'} as const;
  mockProgress = {nextStep: 'workplace', answers: {
    ...details, hasWorkExperience: false, previousWork: [], preferredJobs: ['Nanny'], workingHours: ['6 hours'], livesInDelhi: true,
  }};
  await act(async () => renderer.update(<SignUpScreen key="final" />));
  press('भारत में कहीं भी');
  press('अपनी लोकेशन चुनें');
  await useGPS();
  mockComplete.mockRejectedValueOnce(new ApiError('Updated', 409));
  jest.mocked(Axios.request).mockResolvedValueOnce({status: 200, data: {success: true, data: {
    isNewUser: true, onboardingProgress: {nextStep: 'experience', answers: details},
  }}});
  await next();
  expect(find('नहीं, मैं फ्रेशर हूँ')).toBeDefined();
  expect(find('भारत में कहीं भी')).toBeUndefined();
  expect(mockComplete).toHaveBeenCalledTimes(1);
});

test('restored answers open the first unfinished question and are available on Back', async () => {
  mockProgress = {nextStep: 'jobs', answers: {
    fullName: 'Demo', age: 23, religion: 'Jainism', gender: 'Female', hasWorkExperience: false, previousWork: [],
  }};
  await act(async () => renderer.update(<SignUpScreen key="restored" />));
  expect(find('नैनी (Nanny)')).toBeDefined();
  press('वापस');
  expect(find('नहीं, मैं फ्रेशर हूँ')?.props.accessibilityState.checked).toBe(true);
  press('वापस');
  expect(renderer.root.findAllByType(TextInput).map(field => field.props.value)).toEqual(['Demo', '23']);
  expect(renderer.root.findAllByType(Text).map(node => node.props.children)).toContain('जैन (Jainism)');
  expect(Axios.request).not.toHaveBeenCalled();
});

test.each(['Sikh', 'Jain', 'Other'])('an old %s draft requires a new choice and retains the other answers', async religion => {
  const answers = {fullName: 'Demo', age: 23, gender: 'Female', hasWorkExperience: false, previousWork: []};
  const restored = readSignupProgress({isNewUser: true, onboardingProgress: {
    nextStep: 'personal', answers: {...answers, religion},
  }});
  if (!restored) throw new Error('Expected pending signup');
  mockProgress = restored;
  await act(async () => renderer.update(<SignUpScreen key="legacy" />));
  expect(button().disabled).toBe(true);
  press('धर्म चुनें');
  press('सिख (Sikhism)');
  jest.mocked(Axios.request).mockResolvedValueOnce({status: 200, data: {success: true, data: {
    isNewUser: true, onboardingProgress: {nextStep: 'jobs', answers: {...answers, religion: 'Sikhism'}},
  }}});
  await next();
  expect(Axios.request).toHaveBeenCalledWith(expect.objectContaining({
    data: {step: 'personal', answers: {fullName: 'Demo', age: 23, gender: 'Female', religion: 'Sikhism'}},
  }));
  expect(find('नैनी (Nanny)')).toBeDefined();
});

test.each([{}, {childcareExperience: 'unknown'}])('restored childcare needs a valid duration before continuing: %j', async duration => {
  const answers = {fullName: 'Demo', age: 23, religion: 'Hindu', gender: 'Female', hasWorkExperience: true, previousWork: ['Childcare'], ...duration};
  const restored = readSignupProgress({isNewUser: true, onboardingProgress: {nextStep: 'previous', answers}});
  if (!restored) throw new Error('Expected pending signup');
  mockProgress = restored;
  await act(async () => renderer.update(<SignUpScreen key="childcare" />));
  expect(button().disabled).toBe(true);
  press('1–3 साल');
  await next();
  expect(find('नैनी (Nanny)')).toBeDefined();
  expect(() => readSignupProgress({isNewUser: true, onboardingProgress: {nextStep: 'jobs', answers}})).toThrow(ApiError);
});

test('personal details require explicit religion, gender, a name and an adult age', () => {
  input('पूरा नाम', 'Demo');
  input('उम्र', '18');
  expect(button().disabled).toBe(true);
  press('महिला');
  expect(button().disabled).toBe(true);
  press('धर्म चुनें');
  press('सिख (Sikhism)');
  expect(button().disabled).toBe(false);
  input('उम्र', '17');
  expect(button().disabled).toBe(true);
  input('उम्र', '18');
  input('पूरा नाम', '  ');
  expect(button().disabled).toBe(true);
});

test('childcare requires duration, other work does not; fresher skips and clears both', async () => {
  personal();
  await next();
  expect(button().disabled).toBe(true);
  press('हाँ, मैंने पहले काम किया है');
  await next();
  press('कोई और काम');
  expect(button().disabled).toBe(false);
  press('बच्चों से जुड़ा काम');
  expect(button().disabled).toBe(true);
  press('1–3 साल');
  expect(button().disabled).toBe(false);
  press('बच्चों से जुड़ा काम');
  press('बच्चों से जुड़ा काम');
  expect(button().disabled).toBe(true);
  press('वापस');
  press('नहीं, मैं फ्रेशर हूँ');
  await next();
  expect(button().disabled).toBe(true);
  press('नैनी (Nanny)');
  await next();
  press('6 घंटे');
  await next();
  press('हाँ');
  await next();
  expect(find('मेरे अपने शहर में')).toBeUndefined();
  press('भारत में कहीं भी');
  press('वापस');
  press('नहीं');
  await next();
  expect(find('भारत में कहीं भी')).toBeUndefined();
  expect(button().disabled).toBe(true);
  press('मेरे अपने शहर में');
  expect(button().disabled).toBe(true);
  await next();
  expect(mockComplete).not.toHaveBeenCalled();
  press('अपनी लोकेशन चुनें');
  await useGPS();
  await next();
  expect(mockComplete).toHaveBeenCalledWith({
    fullName: 'Demo Name', age: 18, religion: 'Judaism', gender: 'Female', hasWorkExperience: false,
    previousWork: [], preferredJobs: ['Nanny'], workingHours: ['6 hours'], livesInDelhi: false, preferredWorkArea: 'Own city', location,
  });
});

test('multiple selections survive back, an in-flight double tap and a failed submission', async () => {
  personal();
  await next();
  press('हाँ, मैंने पहले काम किया है');
  await next();
  press('बच्चों से जुड़ा काम');
  press('3–5 साल');
  press('कोई और काम');
  await next();
  press('नैनी (Nanny)');
  press('जापा मेड (Japa Maid)');
  await next();
  expect(button().disabled).toBe(true);
  press('6 घंटे');
  press('10–12 घंटे');
  await next();
  press('वापस');
  expect(find('6 घंटे')?.props.accessibilityState.checked).toBe(true);
  await next();
  press('हाँ');
  await next();
  press('भारत में कहीं भी');
  expect(getCurrentJobLocation).not.toHaveBeenCalled();
  press('अपनी लोकेशन चुनें');
  jest.mocked(getCurrentJobLocation).mockRejectedValueOnce(new Error('GPS unavailable'));
  await useGPS();
  expect(renderer.root.findAllByType(Text).map(item => item.props.children)).toContain('लोकेशन नहीं मिली। फिर कोशिश करें या अपना एरिया खोजें।');
  expect(button().disabled).toBe(true);
  await useGPS();
  expect(mockComplete).not.toHaveBeenCalled();
  let fail!: () => void;
  mockComplete.mockImplementationOnce(() => new Promise((_, reject) => {
    fail = () => reject(new Error('Try again'));
  }));
  const submit = button().onPress;
  act(() => { submit(); submit(); });
  expect(button().loading).toBe(true);
  expect(mockComplete).toHaveBeenCalledTimes(1);
  await act(async () => fail());
  expect(renderer.root.findAllByType(Text).map(item => item.props.children)).toContain('जानकारी सेव नहीं हुई। फिर कोशिश करें।');
  await next();
  expect(mockComplete).toHaveBeenCalledTimes(2);
  expect(mockComplete).toHaveBeenLastCalledWith({
    fullName: 'Demo Name', age: 18, religion: 'Judaism', gender: 'Female', hasWorkExperience: true,
    previousWork: ['Childcare', 'Other'], childcareExperience: '3-5 years',
    preferredJobs: ['Nanny', 'Japa Maid'], workingHours: ['6 hours', '10-12 hours'],
    livesInDelhi: true, preferredWorkArea: 'Anywhere in India', location,
  });
});
