import React from 'react';
import {Image, Text, TouchableOpacity} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ProfileScreen} from '../src/screens/profile/ProfileScreen';
import {ProfileSettingsScreen} from '../src/screens/profile/ProfileSettingsScreen';
import {CourseScreen} from '../src/screens/training/CourseScreen';
import {JobsScreen} from '../src/screens/jobs/JobsScreen';

const mockNavigation = {goBack: jest.fn(), navigate: jest.fn()};
const mockSignOut = jest.fn();
let mockVendor: {name: string; mobile: string; location: string; profileImageUrl?: string} | undefined;

jest.mock('@react-navigation/native', () => ({useNavigation: () => mockNavigation}));
jest.mock('react-native-config', () => ({}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
  useSafeAreaInsets: () => ({top: 24, bottom: 16, left: 0, right: 0}),
}));
jest.mock('react-native-linear-gradient', () => require('react-native').View);
jest.mock('../src/context', () => ({
  useTheme: () => ({colors: require('../src/constants').Colors.light, isDark: false}),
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
  press('नई शिफ्ट बनाएं (Create Shift)');
  press('Location Debug');
  expect(mockNavigation.navigate.mock.calls).toEqual([['EditLocation'], ['CreateShift'], ['LocationDebug']]);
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
