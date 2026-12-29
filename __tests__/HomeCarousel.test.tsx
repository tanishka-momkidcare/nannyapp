import React from 'react';
import {AccessibilityInfo, Animated, Dimensions, FlatList, Image, StyleSheet, Text, TouchableOpacity} from 'react-native';
import Svg, {Ellipse} from 'react-native-svg';
import ReactTestRenderer from 'react-test-renderer';
import {BlurEllipse} from '../src/components/BlurEllipse';
import {Collapse} from '../src/components/Collapse';
import {JobApplicationSheet} from '../src/components/JobApplicationSheet';
import {HomeScreen} from '../src/screens/home/HomeScreen';
import {fetchVendorHome} from '../src/services/authApi';
import {submitJobApplication} from '../src/services/jobApplicationApi';

const mockShow = jest.fn();
const mockHide = jest.fn();
const mockNavigation = {addListener: jest.fn(() => jest.fn()), navigate: jest.fn(), isFocused: jest.fn(() => false)};
let mockProfile: {name: string; address: string; profileImageUrl?: string} | undefined;

jest.mock('@react-navigation/native', () => ({useNavigation: () => mockNavigation}));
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
    vendorName: mockProfile?.name ?? 'Tanishka Gupta',
    vendorMobile: null,
    vendorLocation: mockProfile?.address ?? null,
    profileImageUrl: mockProfile?.profileImageUrl,
    loadVendorHome: require('../src/services/authApi').fetchVendorHome,
    updateVendorLocation: jest.fn(),
    setHasJobLocation: jest.fn(),
  }),
}));
jest.mock('../src/context/TabBarVisibilityContext', () => ({
  useTabBarVisibility: () => ({handleScroll: jest.fn(), hide: mockHide, show: mockShow}),
}));
jest.mock('../src/context/AuthContext', () => jest.requireMock('../src/context'));
jest.mock('../src/context/ThemeContext', () => jest.requireMock('../src/context'));
jest.mock('react-native-haptic-feedback', () => ({trigger: jest.fn()}));
jest.mock('../src/services/authApi', () => ({fetchVendorHome: jest.fn()}));
jest.mock('../src/services/jobApplicationApi', () => ({submitJobApplication: jest.fn()}));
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

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  mockProfile = undefined;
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
  const insurance = buttons.find(button => button.findAllByType(Text).some(node => textContent(node) === 'बीमा देखें'));
  ReactTestRenderer.act(() => { insurance!.props.onPress(); });
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Insurance');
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

test('an already focused Home loads once and displays the shared vendor photo', async () => {
  const profileImageUrl = 'https://example.test/home.jpg';
  mockProfile = {name: 'Demo', address: '', profileImageUrl};
  mockNavigation.isFocused.mockReturnValueOnce(true);
  jest.mocked(fetchVendorHome).mockClear().mockResolvedValueOnce({
    vendor: {id: 'one', firstName: 'Demo', lastName: '', mobile: '0000000000', category: null, profileImage: profileImageUrl},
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

test('the fifth job card opens a form-only MBM sheet without disabling regular applications', async () => {
  const {renderer} = renderMotionAwareHome();
  const cards = renderer.root.findByProps({testID: 'job-categories'}).findAllByType(TouchableOpacity);
  expect(cards).toHaveLength(5);

  ReactTestRenderer.act(() => { cards[4].props.onPress(); });
  const sheet = renderer.root.findByType(JobApplicationSheet);
  const labels = () => sheet.findAllByType(Text).map(node => node.props.children);
  const button = (label: string) => sheet.findAllByType(TouchableOpacity).find(
    item => item.findAllByType(Text).some(text => text.props.children === label),
  )!;
  expect(sheet.props.visible).toBe(true);
  expect(labels()).toContain('माँ-शिशु मालिश (MBM)');
  expect(labels()).toContain('माँ-शिशु मालिश के लिए अभी आवेदन जमा नहीं किया जा सकता।');
  expect(labels()).not.toContain('10 घंटे');
  expect(labels()).not.toContain('24 घंटे');
  const checkedAnswers = () => sheet.findAllByType(TouchableOpacity)
    .filter(option => option.props.accessibilityState?.checked)
    .map(textContent);
  const defaults = ['माँ और शिशु दोनों की', '1–3 साल', 'सुबह', '1–2 घर', '1 हफ्ते में', 'दिल्ली NCR'];
  expect(checkedAnswers()).toEqual(defaults);
  const alternatives = ['शिशु की मालिश', 'नई हूँ, सीखना है', 'शाम', '5 या ज़्यादा', 'तुरंत', 'दिल्ली NCR के बाहर'];
  ReactTestRenderer.act(() => {
    alternatives.forEach(label => button(label).props.onPress());
  });
  expect(checkedAnswers()).toEqual(alternatives);
  expect(button('आवेदन जमा करें').props.disabled).toBe(true);
  await ReactTestRenderer.act(async () => { await button('आवेदन जमा करें').props.onPress(); });
  expect(submitJobApplication).not.toHaveBeenCalled();

  ReactTestRenderer.act(() => { sheet.props.onClose(); });
  ReactTestRenderer.act(() => { cards[4].props.onPress(); });
  expect(checkedAnswers()).toEqual(defaults);
  ReactTestRenderer.act(() => { sheet.props.onClose(); });
  ReactTestRenderer.act(() => { cards[1].props.onPress(); });
  expect(sheet.props.jobCategory.categoryKey).toBe('nanny');
  expect(labels()).toEqual(expect.arrayContaining(['10 घंटे', '24 घंटे']));
  expect(button('1 हफ्ते में').props.accessibilityState.checked).toBe(false);
  expect(button('आवेदन जमा करें').props.disabled).toBe(false);
  ReactTestRenderer.act(() => renderer.unmount());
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
