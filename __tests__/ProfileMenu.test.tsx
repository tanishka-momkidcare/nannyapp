import React from 'react';
import {AccessibilityInfo, Animated, Image, StyleSheet, Text, TouchableOpacity, useColorScheme} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {ThemeProvider, useTheme} from '../src/context/ThemeContext';
import {Colors} from '../src/constants';
import {ProfileScreen} from '../src/screens/profile/ProfileScreen';
import {ProfileSettingsScreen} from '../src/screens/profile/ProfileSettingsScreen';
import {CourseScreen} from '../src/screens/training/CourseScreen';
import {JobsScreen} from '../src/screens/jobs/JobsScreen';

const mockNavigation = {goBack: jest.fn(), navigate: jest.fn()};
const mockSignOut = jest.fn();
let mockVendor: {name: string; mobile: string; location: string; profileImageUrl?: string} | undefined;

jest.mock('@react-navigation/native', () => ({useNavigation: () => mockNavigation}));
jest.mock('react-native-config', () => ({}));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({default: jest.fn(() => 'light')}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({top: 24, bottom: 16, left: 0, right: 0}),
}));
jest.mock('react-native-linear-gradient', () => require('react-native').View);
jest.mock('../src/context', () => ({
  useTheme: jest.requireActual('../src/context/ThemeContext').useTheme,
  useThemePreference: jest.requireActual('../src/context/ThemeContext').useThemePreference,
  useAuth: () => ({
    vendorName: mockVendor ? mockVendor.name : 'Tanishka Gupta',
    vendorMobile: mockVendor ? mockVendor.mobile : '9999999999',
    vendorLocation: mockVendor?.location,
    profileImageUrl: mockVendor?.profileImageUrl,
    signOut: mockSignOut,
  }),
}));
jest.mock('../src/assets/images/MKCLogo', () => ({MKCLogo: () => null}));
jest.mock('../src/assets/icons/profileTab.svg', () => () => null);
jest.mock('../src/assets/icons/jobsTab.svg', () => () => null);
jest.mock('../src/assets/icons/courseTab.svg', () => () => null);
jest.mock('../src/assets/icons/idCardTab.svg', () => () => null);
jest.mock('../src/assets/icons/documents.svg', () => () => null);
jest.mock('../src/assets/icons/earning.svg', () => () => null);
jest.mock('../src/assets/icons/bank.svg', () => () => null);
jest.mock('../src/assets/icons/chat.svg', () => () => null);
jest.mock('../src/assets/icons/phone.svg', () => () => null);
jest.mock('../src/assets/icons/giftBlue.svg', () => () => null);
jest.mock('../src/assets/icons/info.svg', () => () => null);
jest.mock('../src/assets/icons/lock.svg', () => () => null);
jest.mock('../src/assets/icons/document.svg', () => () => null);
jest.mock('../src/assets/icons/bell.svg', () => () => null);
jest.mock('../src/assets/icons/logout.svg', () => () => null);
jest.mock('../src/assets/icons/delete.svg', () => () => null);

let renderer: ReactTestRenderer.ReactTestRenderer;

async function renderMenu(screen: React.ReactElement) {
  await act(async () => {
    renderer = ReactTestRenderer.create(screen);
  });
}

function labels() {
  return renderer.root.findAllByType(Text).map(text => text.props.children);
}

function button(label: string) {
  const target = renderer.root.findAllByType(TouchableOpacity).find(item =>
    item.props.accessibilityLabel === label ||
    item.findAllByType(Text).some(text => text.props.children === label),
  );
  if (!target) throw new Error(`Missing menu action: ${label}`);
  return target;
}

function press(label: string) {
  const target = button(label);
  act(() => { target.props.onPress(); });
}

afterEach(() => {
  act(() => renderer.unmount());
  mockVendor = undefined;
  jest.clearAllMocks();
  jest.restoreAllMocks();
  Object.defineProperty(globalThis, '__DEV__', {value: true, configurable: true});
});

test.each([
  ['hamburger', ProfileSettingsScreen],
  ['tab', ProfileScreen],
] as const)('%s menu shows the vendor and opens the bank screen', async (entry, Screen) => {
  await renderMenu(<Screen />);
  expect(labels()).toEqual(
    expect.arrayContaining(['T', 'Tanishka Gupta', '+91 9999999999', 'Jobs & Payments', 'My Account']),
  );
  expect(labels()).not.toContain('मेरे प्रमाणपत्र');
  // The bottom tabs already lead to jobs, courses and the ID card.
  expect(labels()).not.toContain('Your Services');
  expect(labels().slice(-4)).toEqual(['Theme', 'Light', 'Dark', 'System']);
  press('बैंक खाता');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('BankAccount');
  press('मेरी कमाई');
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Earnings');
  // Only the hamburger route has a header with a back button.
  if (entry === 'tab') {
    expect(labels()).not.toContain('प्रोफाइल');
    expect(renderer.root.findAllByProps({accessibilityLabel: 'वापस'})).toHaveLength(0);
  } else {
    press('वापस');
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  }
});

test.each([
  ['कोर्स', CourseScreen, 'नए कोर्स जल्द आ रहे हैं!'],
  ['नौकरियां', JobsScreen, 'नई नौकरियां जल्द आ रही हैं!'],
] as const)('%s tab shows its announcement without a navigation header', async (title, Screen, heading) => {
  await renderMenu(<Screen />);
  expect(labels()).toContain(heading);
  expect(labels()).not.toContain(title);
  expect(renderer.root.findAllByProps({accessibilityLabel: 'वापस'})).toHaveLength(0);
});

test('Profile defaults to Light, remembers Dark and follows device changes only in System', async () => {
  await AsyncStorage.clear();
  const device = jest.mocked(useColorScheme);
  device.mockReturnValue('dark');
  const selected = () => renderer.root.findAllByType(TouchableOpacity)
    .filter(item => item.props.accessibilityRole === 'radio' && item.props.accessibilityState.checked)
    .map(item => item.props.accessibilityLabel);
  const headingColor = () => StyleSheet.flatten(
    renderer.root.findAllByType(Text).find(item => item.props.children === 'Theme')!.props.style,
  ).color;
  await renderMenu(<ThemeProvider><ProfileScreen /></ThemeProvider>);
  expect(selected()).toEqual(['Light']);
  expect(headingColor()).toBe(Colors.light.text);
  press('Dark');
  expect(headingColor()).toBe(Colors.dark.text);
  act(() => renderer.unmount());
  device.mockReturnValue('light');
  await renderMenu(<ThemeProvider><ProfileSettingsScreen /></ThemeProvider>);
  expect(selected()).toEqual(['Dark']);
  expect(headingColor()).toBe(Colors.dark.text);
  press('System');
  expect(selected()).toEqual(['System']);
  expect(headingColor()).toBe(Colors.light.text);
  device.mockReturnValue('dark');
  act(() => renderer.update(<ThemeProvider><ProfileSettingsScreen /></ThemeProvider>));
  expect(headingColor()).toBe(Colors.dark.text);
  press('Light');
  expect(selected()).toEqual(['Light']);
  expect(headingColor()).toBe(Colors.light.text);
  device.mockReturnValue('light');
});

test('equivalent theme choices update only the selector and repeated taps skip storage', async () => {
  await AsyncStorage.clear();
  jest.mocked(useColorScheme).mockReturnValue('light');
  const renderPalette = jest.fn();
  function PaletteConsumer() {
    renderPalette(useTheme().colors);
    return null;
  }
  await renderMenu(<ThemeProvider><PaletteConsumer /><ProfileScreen /></ThemeProvider>);
  renderPalette.mockClear();
  press('System');
  expect(button('System').props.accessibilityState.checked).toBe(true);
  press('System');
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  expect(renderPalette).not.toHaveBeenCalled();
  press('Dark');
  expect(renderPalette).toHaveBeenCalledWith(Colors.dark);
});

test.each([false, true])('theme fade follows palette changes and reduced motion (%s)', async reduceMotion => {
  await AsyncStorage.clear();
  const device = jest.mocked(useColorScheme).mockReturnValue('light');
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduceMotion);
  const timing = jest.spyOn(Animated, 'timing');
  const fades = () => timing.mock.calls.filter(([, config]) => config.toValue === 0);
  await renderMenu(<ThemeProvider><ProfileScreen /></ThemeProvider>);
  timing.mockClear();
  press('System');
  expect(fades()).toHaveLength(0);
  press('Dark');
  expect(fades()).toHaveLength(reduceMotion ? 0 : 1);
  device.mockReturnValue('dark');
  press('System');
  expect(fades()).toHaveLength(reduceMotion ? 0 : 1);
  device.mockReturnValue('light');
  act(() => renderer.update(<ThemeProvider><ProfileScreen /></ThemeProvider>));
  expect(fades()).toHaveLength(reduceMotion ? 0 : 2);
});

test('a vendor photo replaces the initial and a failed image does not leave a blank avatar', async () => {
  const profileImageUrl = 'https://example.test/photo.jpg';
  mockVendor = {name: 'Meera', mobile: '0000000000', location: '', profileImageUrl};
  await renderMenu(<ProfileScreen />);
  const image = renderer.root.findAllByType(Image).find(item => item.props.accessibilityLabel === 'प्रोफाइल फोटो');
  expect(image?.props.source).toEqual({uri: profileImageUrl});
  expect(labels()).not.toContain('M');
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  act(() => image?.props.onError());
  expect(labels()).toContain('M');
  expect(warn).toHaveBeenCalledWith('[Profile] Could not display the profile photo');
});

test('signed-in details and the existing shortcuts stay accessible under My Settings', async () => {
  mockVendor = {name: 'Meera', mobile: '0123456789', location: 'Sector 12'};
  await renderMenu(<ProfileScreen />);
  expect(labels()).toEqual(expect.arrayContaining(['M', 'Meera', '+91 0123456789']));
  expect(labels()).not.toContain('Tanishka Gupta');
  expect(labels()).not.toContain('Location Debug');
  press('My Settings');
  expect(labels()).toContain('Sector 12');
  press('Job Location');
  press('सेवा प्रदाता अनुबंध');
  press('नई शिफ्ट बनाएं (Create Shift)');
  press('Location Debug');
  expect(mockNavigation.navigate.mock.calls).toEqual([['EditLocation'], ['Agreement'], ['CreateShift'], ['LocationDebug']]);
  press('My Settings');
  expect(labels()).not.toContain('Location Debug');
});

test('release settings do not expose the development location tool', async () => {
  mockVendor = {name: 'Meera', mobile: '0123456789', location: 'Sector 12'};
  Object.defineProperty(globalThis, '__DEV__', {value: false, configurable: true});
  await renderMenu(<ProfileSettingsScreen />);
  press('My Settings');
  expect(labels()).toContain('नई शिफ्ट बनाएं (Create Shift)');
  expect(labels()).not.toContain('Location Debug');
});

test('options that are not built are disabled; logout still signs out', async () => {
  await renderMenu(<ProfileSettingsScreen />);
  press('My Settings');
  for (const label of [
    'मेरी प्रोफाइल, Tanishka Gupta, +91 9999999999', 'मेरे नौकरी आवेदन',
    'कॉल करें', 'KYC / डॉक्यूमेंट्स', 'नोटिफिकेशन सेटिंग्स',
    'मेरा अकाउंट डिलीट करें',
  ]) {
    expect([label, button(label).props.disabled]).toEqual([label, true]);
  }
  mockNavigation.navigate.mockClear();
  press('चैट करें');
  press('रेफर करें और कमाएं');
  press('About Momkidcare');
  press('Privacy Policy');
  press('Terms and Condition');
  expect(mockNavigation.navigate.mock.calls).toEqual([['Chat'], ['ReferEarn'], ['About'], ['Privacy'], ['Terms']]);
  press('लॉग आउट');
  expect(mockSignOut).toHaveBeenCalledTimes(1);
});
