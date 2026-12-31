import React from 'react';
import {AccessibilityInfo, Alert, Animated, Dimensions, FlatList, Image, Linking, PermissionsAndroid, Platform, StyleSheet, Text, TextInput, TouchableOpacity} from 'react-native';
import Svg, {Ellipse} from 'react-native-svg';
import ReactTestRenderer from 'react-test-renderer';
import {BlurEllipse} from '../src/components/BlurEllipse';
import {Collapse} from '../src/components/Collapse';
import {Breathe} from '../src/components/Motion';
import {JobApplicationSheet} from '../src/components/JobApplicationSheet';
import {HomeScreen} from '../src/screens/home/HomeScreen';
import {ApplicationLocation} from '../src/screens/home/ApplicationLocation';
import {fetchVendorHome} from '../src/services/authApi';
import Axios from '../src/services/Axios';
import {config1} from '../src/constants/config';

const mockShow = jest.fn();
const mockHide = jest.fn();
const mockNavigation = {addListener: jest.fn(() => jest.fn()), navigate: jest.fn(), isFocused: jest.fn(() => false)};
let mockProfile: {name: string; address: string; mobile?: string; profileImageUrl?: string} | undefined;
let mockLocationAccess = 'always';
let mockTrackingEligible = true;

jest.mock('@react-navigation/native', () => ({useNavigation: () => mockNavigation}));
jest.mock('../src/screens/home/ApplicationLocation', () => ({ApplicationLocation: () => null}));
jest.mock('react-native-config', () => ({}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));
jest.mock('react-native-linear-gradient', () => {
  const {View} = require('react-native');
  return View;
});
jest.mock('@react-native-community/blur', () => {
  const {View} = require('react-native');
  return {BlurView: View};
});
jest.mock('../src/context', () => ({
  useTheme: () => ({
    colors: require('../src/constants').Colors.light,
    isDark: false,
    themeMode: 'light',
    setThemeMode: jest.fn(),
  }),
  useAuth: () => ({
    locationAccess: mockLocationAccess,
    locationActivated: mockLocationAccess !== 'none',
    hasJobLocation: !!mockProfile?.address,
    trackingEligible: mockTrackingEligible,
    vendorName: mockProfile?.name ?? 'Tanishka Gupta',
    vendorMobile: mockProfile?.mobile ?? null,
    vendorLocation: mockProfile?.address ?? null,
    profileImageUrl: mockProfile?.profileImageUrl,
    loadVendorHome: require('../src/services/authApi').fetchVendorHome,
  }),
}));
jest.mock('../src/context/TabBarVisibilityContext', () => ({
  useTabBarVisibility: () => ({handleScroll: jest.fn(), hide: mockHide, show: mockShow}),
}));
jest.mock('../src/context/AuthContext', () => jest.requireMock('../src/context'));
jest.mock('../src/context/ThemeContext', () => jest.requireMock('../src/context'));
jest.mock('react-native-haptic-feedback', () => ({trigger: jest.fn()}));
jest.mock('../src/services/authApi', () => ({fetchVendorHome: jest.fn()}));
jest.mock('../src/services/Axios', () => ({post: jest.fn(), request: jest.fn()}));
jest.mock('../src/components', () => ({
  ...jest.requireActual('../src/components/BlurEllipse'),
  SoftCircle: () => null,
}));
jest.mock('../src/assets/images/MKCLogo', () => ({MKCLogo: () => null}));
jest.mock('../src/assets/images/MKCLogoIconBlue', () => ({MKCLogoIconBlue: () => null}));
jest.mock('../src/assets/images/LoginScreenBottomIcon', () => ({LoginScreenBottomIcon: () => null}));
jest.mock('../src/assets/icons/profileTab.svg', () => () => null);
jest.mock('../src/assets/waveLineIcon.svg', () => () => null);
jest.mock('../src/assets/walletIconRed.svg', () => () => null);
jest.mock('../src/assets/giftPop.svg', () => () => null);

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(Axios.request).mockReset().mockResolvedValue({
    data: {success: true, data: [], meta: {total: 0, page: 1, limit: 1, hasMore: false}},
  });
});

afterEach(() => {
  mockProfile = undefined;
  mockLocationAccess = 'always';
  mockTrackingEligible = true;
  jest.mocked(Axios.post).mockReset();
  jest.restoreAllMocks();
  jest.clearAllTimers();
  jest.useRealTimers();
});

function renderMotionAwareHome() {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(new Promise(() => {}));
  const addListener = jest.spyOn(AccessibilityInfo, 'addEventListener');
  addListener.mockClear();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
  });
  const calls: ReadonlyArray<readonly unknown[]> = addListener.mock.calls;
  const listener = calls.find(([event]) => event === 'reduceMotionChanged')?.[1];
  if (typeof listener !== 'function') throw new Error('Missing reduce-motion listener');
  return {renderer, listener};
}

function textContent(node: ReactTestRenderer.ReactTestInstance): string {
  return node.children.map(child => typeof child === 'string' ? child : textContent(child)).join('');
}

function locationAction(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAllByType(FlatList)[0].findAllByType(TouchableOpacity)
    .find(button => button.props.accessibilityLabel === 'लोकेशन की अनुमति दें');
}

test('location is the last action card and respects reduced motion', () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  mockLocationAccess = 'approximate';
  const {renderer, listener} = renderMotionAwareHome();
  const carousel = renderer.root.findAllByType(FlatList)[0];
  const page = () => renderer.root.findByProps({accessibilityLabel: 'Action cards'}).props.accessibilityValue;
  expect(page().max).toBe(4);
  expect(carousel.props.data[3].id).toBe('location');
  expect(textContent(carousel)).toContain('आस-पास काम');
  expect(textContent(carousel)).toContain('Allow location for nearby jobs');
  expect(textContent(carousel)).not.toMatch(/हमेशा|शिफ्ट|ऐप बंद/);
  const pulse = carousel.findAllByType(Breathe).find(node => textContent(node).includes('अनुमति दें'))!;
  ReactTestRenderer.act(() => { listener(false); });
  expect(pulse.props.reduceMotion).toBe(false);
  ReactTestRenderer.act(() => { listener(true); });
  expect(pulse.props.reduceMotion).toBe(true);
  ReactTestRenderer.act(() => {
    carousel.props.onScroll({nativeEvent: {contentOffset: {x: 7 * carousel.props.snapToInterval}}});
  });
  expect(page().now).toBe(4);
  mockLocationAccess = 'always';
  ReactTestRenderer.act(() => renderer.update(<HomeScreen />));
  expect(page()).toMatchObject({now: 1, max: 3});
  ReactTestRenderer.act(() => renderer.unmount());
});

test('Home offers settings without blocking job location edits until background access is granted', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  mockLocationAccess = 'foreground';
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(33);
  const prompt = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const settings = jest.mocked(Linking.openSettings).mockClear().mockResolvedValue(undefined);
  const {renderer} = renderMotionAwareHome();
  const reminder = () => locationAction(renderer);
  expect(settings).not.toHaveBeenCalled();
  expect(renderer.root.findAllByType(TouchableOpacity).some(button =>
    button.props.accessibilityLabel === 'Job Location: Location not set')).toBe(true);
  await ReactTestRenderer.act(async () => { await reminder()!.props.onPress(); });
  expect(settings).not.toHaveBeenCalled();
  const [, message, actions] = prompt.mock.calls[0];
  expect(message).toContain('ऐप इस्तेमाल न करने पर भी');
  expect(message).not.toMatch(/शिफ्ट|shift/i);
  expect(message).toContain('अनुमतियाँ (Permissions)');
  expect(message).toContain('Allow all the time');
  expect(actions?.some(action => action.style === 'cancel')).toBe(true);
  actions?.find(action => action.text === 'सेटिंग्स खोलें')?.onPress?.();
  expect(settings).toHaveBeenCalledTimes(1);
  mockTrackingEligible = false;
  ReactTestRenderer.act(() => renderer.update(<HomeScreen />));
  expect(reminder()).toBeUndefined();
  mockTrackingEligible = true;
  mockLocationAccess = 'always';
  ReactTestRenderer.act(() => renderer.update(<HomeScreen />));
  expect(reminder()).toBeUndefined();
  ReactTestRenderer.act(() => renderer.unmount());
});

test('Android 10 explains background access before requesting it and respects denial', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  mockLocationAccess = 'foreground';
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(29);
  const prompt = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('denied');
  const settings = jest.mocked(Linking.openSettings).mockClear().mockResolvedValue(undefined);
  const {renderer} = renderMotionAwareHome();
  expect(request).not.toHaveBeenCalled();
  const reminder = locationAction(renderer);
  await ReactTestRenderer.act(async () => { await reminder!.props.onPress(); });
  expect(request).not.toHaveBeenCalled();
  const [, message, actions] = prompt.mock.calls[0];
  expect(message).toContain('ऐप इस्तेमाल न करने पर भी');
  expect(message).not.toMatch(/शिफ्ट|shift/i);
  expect(actions?.some(action => action.style === 'cancel')).toBe(true);
  await ReactTestRenderer.act(async () => {
    await actions?.find(action => action.text === 'आगे बढ़ें (Continue)')?.onPress?.();
  });
  expect(request).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION);
  expect(settings).not.toHaveBeenCalled();
  ReactTestRenderer.act(() => renderer.unmount());
});

test('the location heading, pencil and address share one edit action below the greeting', () => {
  const {renderer} = renderMotionAwareHome();
  const labels = renderer.root.findAllByType(Text).map(textContent);
  expect(labels).toEqual(expect.arrayContaining(['T', 'नमस्ते, Tanishka Gupta!']));
  const buttons = renderer.root.findAllByType(TouchableOpacity);
  const location = buttons.find(button => button.props.accessibilityLabel === 'Job Location: Location not set');
  expect(location!.findAllByType(Text).map(textContent)).toEqual(['Job Location', 'Location not set']);
  expect(location!.findAllByType(Svg)).toHaveLength(2);
  const menu = buttons.find(button => button.props.accessibilityLabel === 'प्रोफाइल और सेटिंग्स');
  ReactTestRenderer.act(() => { location!.props.onPress(); });
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('EditLocation');
  ReactTestRenderer.act(() => { menu!.props.onPress(); });
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ProfileSettings');
  expect(mockHide).not.toHaveBeenCalled();
  const payment = buttons.find(button => button.props.accessibilityLabel === 'सुरक्षित और समय पर भुगतान');
  ReactTestRenderer.act(() => { payment!.props.onPress(); });
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('BankAccount');
  const insurance = buttons.find(button => button.findAllByType(Text).some(node => textContent(node) === 'और देखें'));
  ReactTestRenderer.act(() => { insurance!.props.onPress(); });
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Insurance');
  const referral = buttons.find(button => button.findAllByType(Text).some(node => textContent(node) === 'रेफर करें'));
  ReactTestRenderer.act(() => { referral!.props.onPress(); });
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ReferEarn');
  ReactTestRenderer.act(() => renderer.unmount());
});

test('the status under the greeting is the category sent by the server', async () => {
  (fetchVendorHome as jest.Mock).mockResolvedValueOnce({
    vendor: {firstName: 'Meera', category: 'Qualified'},
    primaryLocation: null,
    secondaryLocations: [],
  });
  const {renderer} = renderMotionAwareHome();
  const status = () => renderer.root.findAllByType(Text).map(textContent).filter(text => text.startsWith('स्टेटस'));
  expect(status()).toEqual([]);

  const listeners = mockNavigation.addListener.mock.calls as unknown as [string, () => void][];
  await ReactTestRenderer.act(async () => listeners[listeners.length - 1][1]());
  expect(status()[0]).toBe('स्टेटस: Qualified');
  ReactTestRenderer.act(() => renderer.unmount());
});

test('Home requests only the newest referral and shows the server total on the referral card', async () => {
  mockNavigation.isFocused.mockReturnValueOnce(true);
  jest.mocked(fetchVendorHome).mockResolvedValueOnce({
    vendor: {id: 'one', firstName: 'Demo', lastName: '', mobile: '0000000000', category: null, stage: 'Qualified', profileImage: null},
    primaryLocation: null, secondaryLocations: [],
  });
  jest.mocked(Axios.request).mockResolvedValueOnce({data: {
    success: true, data: [{id: 'ref', name: 'Demo', status: 'qualified', referredAt: '2026-01-02T08:00:00Z'}],
    meta: {total: 17, page: 1, limit: 1, hasMore: true},
  }});
  const {renderer} = renderMotionAwareHome();
  await ReactTestRenderer.act(async () => {});
  expect(Axios.request).toHaveBeenCalledWith(expect.objectContaining({
    url: expect.stringMatching(/\/vendor\/referrals\/history$/), params: {page: 1, limit: 1},
  }));
  expect(renderer.root.findAllByType(Text).map(textContent)).toContain('कुल रेफरल: 17');
  ReactTestRenderer.act(() => renderer.unmount());
});

test('an already focused Home loads once and displays the shared vendor photo', async () => {
  const profileImageUrl = 'https://example.test/home.jpg';
  mockProfile = {name: 'Demo', address: '', profileImageUrl};
  mockNavigation.isFocused.mockReturnValueOnce(true);
  jest.mocked(fetchVendorHome).mockClear().mockResolvedValueOnce({
    vendor: {id: 'one', firstName: 'Demo', lastName: '', mobile: '0000000000', category: null, stage: 'Qualified', profileImage: profileImageUrl},
    primaryLocation: null, secondaryLocations: [],
  });
  const {renderer} = renderMotionAwareHome();
  await ReactTestRenderer.act(async () => {});
  expect(fetchVendorHome).toHaveBeenCalledTimes(1);
  expect(renderer.root.findByProps({accessibilityLabel: 'प्रोफाइल फोटो'}).props.source).toEqual({uri: profileImageUrl});
  ReactTestRenderer.act(() => renderer.unmount());
  mockProfile = undefined;
});

test('signed-in Home shows the vendor initial, name, and address instead of preview labels', () => {
  mockProfile = {name: 'Meera', address: 'Sector 12'};
  const {renderer} = renderMotionAwareHome();
  const labels = renderer.root.findAllByType(Text).map(text => text.props.children);
  expect(labels).toEqual(expect.arrayContaining(['M', 'नमस्ते, Meera!', 'Sector 12']));
  const location = renderer.root.findByProps({accessibilityLabel: 'Job Location: Sector 12'});
  expect(location.findByProps({children: 'Sector 12'}).props.numberOfLines).toBe(1);
  expect(labels).not.toContain('नमस्ते, Tanishka Gupta!');
  expect(labels).not.toContain('Location not set');
  ReactTestRenderer.act(() => renderer.unmount());
});

test('the action glow stays below the greeting and clear of the right third of Home', () => {
  const {renderer} = renderMotionAwareHome();
  const glow = renderer.root.findByType(BlurEllipse);
  const location = renderer.root.findByProps({accessibilityLabel: 'Job Location: Location not set'});
  const locationHeight = StyleSheet.flatten(location.props.style).minHeight;
  const actionGap = StyleSheet.flatten(glow.parent!.props.style).marginTop;
  const glowTop = StyleSheet.flatten(glow.props.style).top;
  const {width, viewBox} = glow.findByType(Svg).props;
  const [startX, , viewportWidth] = viewBox.split(' ').map(Number);
  const {cx, rx} = glow.findByType(Ellipse).props;

  expect(locationHeight + actionGap + glowTop).toBeGreaterThanOrEqual(0);
  expect(width).toBeLessThanOrEqual(Dimensions.get('window').width * 2 / 3);
  expect(Math.abs(cx - startX)).toBeLessThan(rx * 0.1);
  expect(cx + rx - startX).toBe(viewportWidth);
  ReactTestRenderer.act(() => renderer.unmount());
});

test('action carousel displays artwork and updates its page indicator', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<HomeScreen />);
  });

  const carousel = renderer.root.findAllByType(FlatList)[0];
  // Three copies of the three cards, so it can keep sliding either way.
  expect(carousel.props.data).toHaveLength(9);
  let card!: ReactTestRenderer.ReactTestRenderer;
  ReactTestRenderer.act(() => {
    card = ReactTestRenderer.create(carousel.props.renderItem({item: carousel.props.data[0]}));
  });
  const slideWidth = StyleSheet.flatten(card.root.props.style).width;
  const gap = StyleSheet.flatten(carousel.props.contentContainerStyle).gap;
  expect(carousel.props.snapToInterval).toBe(slideWidth + gap);
  const image = card.root.findByType(Image);
  expect(image.props.source).toBeDefined();
  expect(image.props.resizeMode).toBe('cover');
  expect(image.parent?.props.pointerEvents).toBe('none');
  expect(card.root.findAllByType(Text).some(node => node.props.children === 'Image')).toBe(false);

  const scrollTo = (slide: number) =>
    ReactTestRenderer.act(() => {
      carousel.props.onScroll({nativeEvent: {contentOffset: {x: slide * carousel.props.snapToInterval}}});
    });
  const page = () => renderer.root.findByProps({accessibilityLabel: 'Action cards'}).props.accessibilityValue.now;
  scrollTo(4);
  expect(page()).toBe(2);
  // Past the last card comes the first one again.
  scrollTo(6);
  expect(page()).toBe(1);
  ReactTestRenderer.act(() => {
    card.unmount();
    renderer.unmount();
  });
});

test('Benefits reveals the same amount of the neighbouring card at both ends', () => {
  const {renderer} = renderMotionAwareHome();
  const benefits = renderer.root.findByProps({testID: 'home-benefits'});
  const {contentContainerStyle, data, renderItem} = benefits.findByType(FlatList).props;
  const {gap, paddingHorizontal, paddingLeft = paddingHorizontal, paddingRight = paddingHorizontal} =
    StyleSheet.flatten(contentContainerStyle);
  const visibleNeighbour = (index: number, inset: number) => {
    const card = renderItem({item: data[index], index});
    return Dimensions.get('window').width - inset - StyleSheet.flatten(card.props.style).width - gap;
  };

  const nextVisible = visibleNeighbour(0, paddingLeft);
  expect(nextVisible).toBeGreaterThan(0);
  expect(visibleNeighbour(data.length - 1, paddingRight)).toBe(nextVisible);
  ReactTestRenderer.act(() => renderer.unmount());
});

test('MBM submits its six selected answers independently of the saved address and preserves them on validation failure', async () => {
  mockProfile = {name: 'Example Vendor', mobile: '9000000000', address: 'Noida, Uttar Pradesh'};
  mockNavigation.isFocused.mockReturnValueOnce(true);
  jest.mocked(fetchVendorHome).mockResolvedValueOnce({
    vendor: {id: 'one', firstName: ' Demo ', lastName: ' Vendor ', mobile: '9000000001', email: ' demo@example.test ', category: null, stage: 'Qualified', profileImage: null},
    primaryLocation: null, secondaryLocations: [],
  });
  const {renderer} = renderMotionAwareHome();
  await ReactTestRenderer.act(async () => {});
  const cards = renderer.root.findByProps({testID: 'job-categories'}).findAllByType(TouchableOpacity);
  expect(cards).toHaveLength(5);
  expect(cards[4].findAllByType(Text).map(textContent)).toEqual(expect.arrayContaining(['नया', '1–2 घंटे की विज़िट', 'घर पर काम']));

  ReactTestRenderer.act(() => { cards[4].props.onPress(); });
  const sheet = renderer.root.findByType(JobApplicationSheet);
  const labels = () => sheet.findAllByType(Text).map(node => node.props.children);
  const button = (label: string) => sheet.findAllByType(TouchableOpacity).find(
    item => item.findAllByType(Text).some(text => text.props.children === label),
  )!;
  expect(sheet.props.visible).toBe(true);
  expect(labels()).toContain('माँ-शिशु मालिश (MBM)');
  expect(labels()).toContain('भुगतान प्रति विज़िट होगा।');
  expect(labels()).not.toContain('10 घंटे');
  expect(labels()).not.toContain('24 घंटे');
  const checkedAnswers = () => sheet.findAllByType(TouchableOpacity)
    .filter(option => option.props.accessibilityState?.checked)
    .map(textContent);
  expect(checkedAnswers()).toEqual([]);
  await ReactTestRenderer.act(async () => button('आवेदन जमा करें').props.onPress());
  expect(Axios.post).not.toHaveBeenCalled();
  expect(labels()).toContain('कृपया काम शुरू करने का समय चुनें।');
  const alternatives = ['शिशु की मालिश', 'नई हूँ, सीखना है', 'शाम', '5 या ज़्यादा', 'तुरंत', 'दिल्ली NCR के बाहर'];
  ReactTestRenderer.act(() => {
    alternatives.forEach(label => button(label).props.onPress());
  });
  expect(checkedAnswers()).toEqual(alternatives);
  expect(sheet.findAllByType(TextInput)).toHaveLength(0);
  expect(textContent(sheet)).not.toMatch(/Demo Vendor|9000000001|demo@example.test/);
  jest.mocked(Axios.post).mockRejectedValueOnce({
    isAxiosError: true, response: {status: 400, data: {success: false, message: 'कृपया विज़िट का समय चुनें।'}},
  });
  await ReactTestRenderer.act(async () => button('आवेदन जमा करें').props.onPress());
  expect(Axios.post).toHaveBeenCalledTimes(1);
  expect(Axios.post).toHaveBeenCalledWith(`${config1.API_HOST}/api/v1/vendor/job-application/submit`, {
    name: 'Demo Vendor', phone: '9000000001', email: 'demo@example.test',
    jobConcern: 'Mother and Baby Massage (MBM)', workingHourType: 'प्रति विज़िट',
    massageType: 'शिशु की मालिश', massageExperience: 'नई हूँ, सीखना है',
    visitTime: 'शाम', dailyHomes: '5 या ज़्यादा', preferredWorkStartDate: 'तुरंत',
    workLocationType: 'दिल्ली NCR के बाहर', myCity: 'Noida, Uttar Pradesh',
  }, expect.any(Object));
  expect(labels()).toContain('कृपया विज़िट का समय चुनें।');
  expect(checkedAnswers()).toEqual(alternatives);

  ReactTestRenderer.act(() => { sheet.props.onClose(); });
  ReactTestRenderer.act(() => { cards[4].props.onPress(); });
  expect(checkedAnswers()).toEqual([]);
  ReactTestRenderer.act(() => { sheet.props.onClose(); });
  ReactTestRenderer.act(() => { cards[1].props.onPress(); });
  expect(sheet.props.jobCategory.categoryKey).toBe('nanny');
  expect(labels()).toEqual(expect.arrayContaining(['10 घंटे', '24 घंटे']));
  expect(checkedAnswers()).toEqual([]);
  expect(button('आवेदन जमा करें').props.disabled).toBe(false);
  ReactTestRenderer.act(() => renderer.unmount());
});

function openApplication(cardTitle: string, profile = {name: 'Example Vendor', mobile: '9000000000', address: 'Rohini, Delhi'}) {
  mockProfile = profile;
  const {renderer} = renderMotionAwareHome();
  const sheet = renderer.root.findByType(JobApplicationSheet);
  const button = (label: string) => (sheet.props.visible ? sheet : renderer.root).findAllByType(TouchableOpacity).find(
    node => node.findAllByType(Text).some(text => textContent(text) === label),
  )!;
  const press = (label: string) => ReactTestRenderer.act(() => { button(label).props.onPress(); });
  press(cardTitle);
  return {sheet, button, press, close: () => ReactTestRenderer.act(() => renderer.unmount())};
}

test('an application waits for both permission and a saved area, then opens the selected category', () => {
  mockLocationAccess = 'none';
  const {renderer} = renderMotionAwareHome();
  expect(renderer.root.findAllByType(ApplicationLocation)).toHaveLength(0);
  const cards = renderer.root.findByProps({testID: 'job-categories'}).findAllByType(TouchableOpacity);
  ReactTestRenderer.act(() => cards[4].props.onPress());
  expect(renderer.root.findAllByType(ApplicationLocation)).toHaveLength(1);
  mockLocationAccess = 'approximate';
  ReactTestRenderer.act(() => renderer.update(<HomeScreen />));
  expect(renderer.root.findByType(JobApplicationSheet).props.visible).toBe(false);
  mockProfile = {name: 'Demo', address: 'Delhi'};
  ReactTestRenderer.act(() => renderer.update(<HomeScreen />));
  expect(renderer.root.findAllByType(ApplicationLocation)).toHaveLength(0);
  expect(renderer.root.findByType(JobApplicationSheet).props).toMatchObject({
    visible: true, jobCategory: {categoryKey: 'mbm'}, vendorAddress: 'Delhi',
  });
  ReactTestRenderer.act(() => renderer.unmount());
});

test('cancelling job area setup does not open an hours form when permission arrives later', () => {
  mockLocationAccess = 'none';
  const {renderer} = renderMotionAwareHome();
  const card = renderer.root.findAllByType(TouchableOpacity).find(node =>
    textContent(node).includes('पार्ट-टाइम (10 घंटे) के काम'));
  ReactTestRenderer.act(() => card!.props.onPress());
  ReactTestRenderer.act(() => renderer.root.findByType(ApplicationLocation).props.onClose());
  mockLocationAccess = 'always';
  mockProfile = {name: 'Demo', address: 'Delhi'};
  ReactTestRenderer.act(() => renderer.update(<HomeScreen />));
  expect(renderer.root.findByType(JobApplicationSheet).props.visible).toBe(false);
  expect(Axios.post).not.toHaveBeenCalled();
  ReactTestRenderer.act(() => renderer.unmount());
});

test('MBM starts clean after a shift form, submits the displayed labels once and shows the server confirmation', async () => {
  const {sheet, button, press, close} = openApplication('पार्ट-टाइम (10 घंटे) के काम');
  expect(textContent(sheet)).not.toContain('माँ-शिशु मालिश');
  press('जापा');
  press('तुरंत');
  ReactTestRenderer.act(() => sheet.props.onClose());
  press('माँ-शिशु मालिश (MBM)');
  for (const label of ['माँ और शिशु दोनों की', '1–3 साल', 'सुबह', '1–2 घर', '1 हफ्ते में', 'दिल्ली NCR']) {
    press(label);
  }
  jest.mocked(Axios.post).mockResolvedValueOnce({status: 201, data: {
    success: true, message: 'Application submitted successfully.',
    data: {message: {hi: 'मालिश का आवेदन मिला।', en: 'Massage application received.'}},
  }});
  const submit = button('आवेदन जमा करें').props.onPress;
  await ReactTestRenderer.act(async () => { await Promise.all([submit(), submit()]); });
  expect(Axios.post).toHaveBeenCalledTimes(1);
  expect(Axios.post).toHaveBeenCalledWith(`${config1.API_HOST}/api/v1/vendor/job-application/submit`, {
    name: 'Example Vendor', phone: '9000000000', jobConcern: 'Mother and Baby Massage (MBM)', workingHourType: 'प्रति विज़िट',
    massageType: 'माँ और शिशु दोनों की', massageExperience: '1–3 साल', visitTime: 'सुबह', dailyHomes: '1–2 घर',
    preferredWorkStartDate: '1 हफ्ते में', workLocationType: 'दिल्ली NCR', myCity: 'Rohini, Delhi',
  }, expect.any(Object));
  expect(textContent(sheet)).toContain('मालिश का आवेदन मिला।');
  close();
});

test('a category submits once with hidden contact details and the chosen start label instead of a calculated date', async () => {
  const {sheet, button, press, close} = openApplication('नैनी');
  press('10 घंटे');
  press('1 महीने में');
  expect(sheet.findAllByType(TextInput)).toHaveLength(0);
  expect(textContent(sheet)).not.toMatch(/Example Vendor|9000000000/);
  let finish!: () => void;
  jest.mocked(Axios.post).mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve({status: 201, data: {
      success: true, message: 'Submitted', data: {message: {hi: 'आवेदन मिला।', en: 'Received.'}},
    }});
  }));
  const submit = button('आवेदन जमा करें').props.onPress;
  ReactTestRenderer.act(() => { submit(); submit(); });
  expect(Axios.post).toHaveBeenCalledTimes(1);
  expect(Axios.post).toHaveBeenCalledWith(`${config1.API_HOST}/api/v1/vendor/job-application/submit`, {
    name: 'Example Vendor', phone: '9000000000', jobConcern: 'Nanny', workingHourType: '10 घंटे',
    workLocationType: 'दिल्ली NCR', workLocation: 'Rohini, Delhi', preferredWorkStartDate: '1 महीने में',
  }, expect.objectContaining({timeout: expect.any(Number)}));
  expect(sheet.findAllByType(TouchableOpacity).some(node => node.props.accessibilityState?.busy && node.props.disabled)).toBe(true);
  await ReactTestRenderer.act(async () => finish());
  expect(textContent(sheet)).toContain('आवेदन मिला।');
  close();
});

test('the hours form omits missing contacts, requires a preset and keeps selections after a backend rejection', async () => {
  const {sheet, button, press, close} = openApplication('फुल-टाइम (24 घंटे) के काम', {name: ' ', mobile: '', address: 'Delhi'});
  press('बेबी मेड');
  press('पूरे भारत में कहीं भी');
  expect(sheet.findAllByType(TextInput)).toHaveLength(0);
  press('आवेदन जमा करें');
  expect(Axios.post).not.toHaveBeenCalled();
  expect(textContent(sheet)).toContain('कृपया काम शुरू करने का समय चुनें।');
  press('15 दिनों में');
  jest.mocked(Axios.post).mockRejectedValueOnce({
    isAxiosError: true, response: {status: 400, data: {success: false, message: 'Valid phone required'}},
  });
  await ReactTestRenderer.act(async () => button('आवेदन जमा करें').props.onPress());
  expect(textContent(sheet)).toContain('Valid phone required');
  expect(button('बेबी मेड').props.accessibilityState.checked).toBe(true);
  expect(button('15 दिनों में').props.accessibilityState.checked).toBe(true);
  jest.mocked(Axios.post).mockRejectedValueOnce({isAxiosError: true, response: {status: 502}});
  await ReactTestRenderer.act(async () => button('आवेदन जमा करें').props.onPress());
  expect(Axios.post).toHaveBeenCalledTimes(2);
  expect(Axios.post).toHaveBeenLastCalledWith(expect.any(String), {
    jobConcern: 'Baby Maid', workingHourType: '24 घंटे', workLocationType: 'पूरे भारत में कहीं भी', preferredWorkStartDate: '15 दिनों में',
  }, expect.any(Object));
  expect(textContent(sheet)).toContain('Submission could not be confirmed');
  close();
});

test('a shift change requires a new location choice and uses only available profile data', async () => {
  const {sheet, button, press, close} = openApplication('बेबीसिटर', {name: '', mobile: '9000000000', address: 'Rohini, Delhi'});
  press('10 घंटे');
  press('तुरंत');
  press('24 घंटे');
  press('आवेदन जमा करें');
  expect(textContent(sheet)).toContain('कृपया काम की जगह चुनें।');
  expect(Axios.post).not.toHaveBeenCalled();
  press('दिल्ली NCR');
  jest.mocked(Axios.post).mockRejectedValueOnce({isAxiosError: true, code: 'ERR_NETWORK'});
  await ReactTestRenderer.act(async () => button('आवेदन जमा करें').props.onPress());
  expect(Axios.post).toHaveBeenCalledWith(expect.any(String), {
    phone: '9000000000', jobConcern: 'Babysitter', workingHourType: '24 घंटे',
    workLocationType: 'दिल्ली NCR', workLocation: 'Rohini, Delhi', preferredWorkStartDate: 'तुरंत',
  }, expect.any(Object));
  close();
});

test('outside NCR the same local work choice sends the label shown for the selected hours', async () => {
  const {button, press, close} = openApplication('जापा', {name: 'Example Vendor', mobile: '', address: 'Jaipur'});
  press('10 घंटे');
  press('1 हफ्ते में');
  press('अपने शहर में');
  jest.mocked(Axios.post).mockRejectedValueOnce({isAxiosError: true, response: {status: 502}});
  await ReactTestRenderer.act(async () => button('आवेदन जमा करें').props.onPress());
  expect(Axios.post).toHaveBeenCalledWith(expect.any(String), {
    name: 'Example Vendor', jobConcern: 'Japa', workingHourType: '10 घंटे',
    workLocationType: 'अपने शहर में', workLocation: 'Jaipur', preferredWorkStartDate: '1 हफ्ते में',
  }, expect.any(Object));
  close();
});

test.each(['timeout', 'network', '200', 'malformed', 'rejected'])('an uncertain submission (%s) never auto-resends or shows success', async kind => {
  const {sheet, button, press, close} = openApplication('जापा');
  press('10 घंटे');
  press('तुरंत');
  if (kind === 'timeout' || kind === 'network') {
    jest.mocked(Axios.post).mockRejectedValueOnce({isAxiosError: true, code: kind === 'timeout' ? 'ECONNABORTED' : 'ERR_NETWORK'});
  } else {
    jest.mocked(Axios.post).mockResolvedValueOnce({
      status: kind === '200' ? 200 : 201,
      data: {success: kind !== 'rejected', data: {message: {hi: kind === 'malformed' ? ' ' : 'Done', en: 'Done'}}},
    });
  }
  await ReactTestRenderer.act(async () => button('आवेदन जमा करें').props.onPress());
  expect(Axios.post).toHaveBeenCalledTimes(1);
  expect(textContent(sheet)).toContain('Submission could not be confirmed');
  expect(textContent(sheet)).not.toContain('आवेदन सफल!');
  expect(button('10 घंटे').props.accessibilityState.checked).toBe(true);
  close();
});

test('Why Momkidcare keeps its photo outside Benefits and animates from its own scroll position', () => {
  const {renderer, listener} = renderMotionAwareHome();
  const scroll = renderer.root.findAllByProps({testID: 'home-scroll'})
    .find(node => typeof node.props.onLayout === 'function')!;
  const benefits = renderer.root.findByProps({testID: 'home-benefits'});
  const section = renderer.root.findByProps({testID: 'why-momkidcare'});
  const content = section.findByType(Animated.View);
  expect(benefits.findAllByProps({testID: 'why-photo'})).toHaveLength(0);
  const photo = content.findByProps({testID: 'why-photo'});
  expect(content.findAllByProps({testID: 'why-glass'})).toHaveLength(0);
  const glass = section.findByProps({testID: 'why-glass'});
  expect(StyleSheet.flatten(photo.props.style).overflow).toBe('hidden');
  expect(StyleSheet.flatten(glass.props.style).overflow).toBe('hidden');
  expect(photo.findByType(Image).props.source).toBeDefined();

  ReactTestRenderer.act(() => {
    scroll.props.onLayout({nativeEvent: {layout: {height: 800}}});
    section.props.onLayout({nativeEvent: {layout: {y: 1500}}});
    listener(false);
  });
  expect(content.props.style.opacity).toBeDefined();
  expect(section.findAllByType(Text).some(node => node.props.children === 'Momkidcare क्यों चुनें?')).toBe(true);

  ReactTestRenderer.act(() => {
    listener(true);
  });
  expect(content.props.style).toBeUndefined();
  ReactTestRenderer.act(() => renderer.unmount());
});

test('FAQ opens one answer at a time and skips transitions with reduced motion', () => {
  const {renderer, listener} = renderMotionAwareHome();
  const transition = jest.spyOn(Animated, 'timing');
  const questions = renderer.root.findAllByType(TouchableOpacity).filter(
    node => node.props.accessibilityRole === 'button' && typeof node.props.accessibilityState?.expanded === 'boolean',
  );
  const expanded = () => questions.map(node => node.props.accessibilityState.expanded);
  const openAnswers = () =>
    renderer.root.findAllByType(Collapse).filter(node => node.props.open).map(textContent).join('\n');

  expect(expanded()).toEqual([true, false, false, false]);
  expect(openAnswers()).toContain('पहले महीने की सैलरी');
  expect(openAnswers()).not.toContain('Momkidcare टीम से संपर्क');

  ReactTestRenderer.act(() => { listener(true); });
  transition.mockClear();
  ReactTestRenderer.act(() => { questions[3].props.onPress(); });
  expect(expanded()).toEqual([false, false, false, true]);
  expect(openAnswers()).not.toContain('पहले महीने की सैलरी');
  expect(openAnswers()).toContain('Momkidcare टीम से संपर्क');
  expect(transition).not.toHaveBeenCalled();

  ReactTestRenderer.act(() => { listener(false); });
  transition.mockClear();
  ReactTestRenderer.act(() => { questions[3].props.onPress(); });
  expect(expanded()).toEqual([false, false, false, false]);
  expect(openAnswers()).toBe('');
  expect(transition).toHaveBeenCalled();
  ReactTestRenderer.act(() => renderer.unmount());
});
