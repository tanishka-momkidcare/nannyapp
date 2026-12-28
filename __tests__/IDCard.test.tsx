import React from 'react';
import {Text, TouchableOpacity} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {IDCardScreen} from '../src/screens/idcard/IDCardScreen';
import {fetchVendorHome} from '../src/services/authApi';

let mockProfileImageUrl: string | null = null;

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({goBack: jest.fn()}),
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-config', () => ({}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: require('react-native').View}));
jest.mock('../src/context', () => ({
  useTheme: () => ({colors: {}, isDark: false}),
  useAuth: () => ({loadVendorHome: require('../src/services/authApi').fetchVendorHome, profileImageUrl: mockProfileImageUrl}),
}));
jest.mock('../src/services/authApi', () => ({fetchVendorHome: jest.fn()}));
jest.mock('../src/assets/mkcLogoWhite.svg', () => () => null);
jest.mock('../src/assets/icons/idCardTab.svg', () => () => null);
jest.mock('../src/assets/icons/phone.svg', () => () => null);
jest.mock('react-native-linear-gradient', () => require('react-native').View);
jest.mock('../src/assets/images/MKCLogoIconBlue', () => ({MKCLogoIconBlue: () => null}));
jest.mock('../src/assets/images/LoginScreenBottomIcon', () => ({LoginScreenBottomIcon: () => null}));

const home = {
  vendor: {id: '6b16', firstName: 'Pratima', lastName: 'devi', mobile: '9310634789', category: 'Qualified'},
  primaryLocation: {locationType: 'HOME', address: 'Anand Vihar'},
  secondaryLocations: [],
};
let renderer: ReactTestRenderer.ReactTestRenderer;
const texts = () => renderer.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));
const render = async (data: unknown) => {
  (fetchVendorHome as jest.Mock).mockResolvedValue(data);
  await ReactTestRenderer.act(async () => void (renderer = ReactTestRenderer.create(<IDCardScreen />)));
};

afterEach(async () => {
  mockProfileImageUrl = null;
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('the ID card uses the resolved photo rather than treating a storage key as a URL', async () => {
  mockProfileImageUrl = 'https://example.test/signed-image';
  await render({...home, vendor: {...home.vendor, profileImage: 'private/photo.jpg'}});
  expect(renderer.root.findByProps({accessibilityLabel: 'प्रोफाइल फोटो'}).props.source)
    .toEqual({uri: mockProfileImageUrl});
});

test('the card prints what the server sends and leaves the rest blank', async () => {
  jest.mocked(fetchVendorHome).mockClear();
  await render(home);

  expect(fetchVendorHome).toHaveBeenCalledTimes(1);
  expect(texts()).toEqual(expect.arrayContaining(['Pratima devi', '9310634789', 'Anand Vihar', 'Vendor Id : —']));
  expect(texts()).not.toContain('Vendor Id : 6b16');
  expect(texts()).toContain('क्लाइंट की जानकारी अभी उपलब्ध नहीं है');
});

test('the current client opens to show the duty details', async () => {
  await render({
    ...home,
    currentClient: {
      name: 'नेहा शर्मा',
      address: 'Saket',
      mobile: '9818848581',
      service: 'नवजात शिशु की देखभाल',
      periodStart: '2026-04-01',
      periodEnd: '2026-06-30',
      sessions: 60,
      dutyStart: '09:00',
      dutyEnd: '11:00',
    },
  });
  expect(texts()).not.toContain('09:00 AM - 11:00 AM');

  const more = renderer.root.findAllByType(TouchableOpacity).find(node => node.props.accessibilityState?.expanded === false)!;
  await ReactTestRenderer.act(async () => more.props.onPress());
  expect(texts()).toEqual(expect.arrayContaining(['01 Apr 2026 - 30 Jun 2026', '09:00 AM - 11:00 AM']));
});
