import React from 'react';
import {Alert, Linking, Modal, Text, TouchableOpacity} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {AboutScreen, AgreementScreen, PrivacyScreen, TermsScreen} from '../src/screens/about';
import {OFFICE} from '../src/content/about';
import terms from '../src/content/appTerms.json';

const mockNavigation = {navigate: jest.fn(), goBack: jest.fn(), getState: () => ({routeNames: ['Chat']})};
jest.mock('react-native-config', () => ({}));
jest.mock('@react-navigation/native', () => ({useNavigation: () => mockNavigation}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({top: 0, bottom: 0}),
}));
jest.mock('react-native-webview', () => ({WebView: require('react-native').View}));
jest.mock('react-native-linear-gradient', () => require('react-native').View);
jest.mock('react-native-vector-icons/Ionicons', () => () => null);
jest.mock('../src/assets/icons/wallet.svg', () => () => null);
jest.mock('../src/assets/icons/bank.svg', () => () => null);
jest.mock('../src/assets/icons/health-card.svg', () => () => null);
jest.mock('../src/assets/icons/giftBlue.svg', () => () => null);
jest.mock('../src/assets/icons/pin.svg', () => () => null);
jest.mock('../src/assets/icons/heart.svg', () => () => null);
jest.mock('../src/assets/icons/user-outline.svg', () => () => null);
jest.mock('../src/assets/icons/users.svg', () => () => null);
jest.mock('../src/assets/icons/shield-check.svg', () => () => null);
jest.mock('../src/assets/icons/shield.svg', () => () => null);
jest.mock('../src/assets/icons/briefcase-fill.svg', () => () => null);
jest.mock('../src/assets/icons/document.svg', () => () => null);
jest.mock('../src/assets/icons/chat.svg', () => () => null);
jest.mock('../src/context', () => ({useTheme: () => ({colors: {}, isDark: false})}));
jest.mock('../src/assets/images/MKCLogo', () => ({MKCLogo: () => null}));

const texts = (renderer: ReactTestRenderer.ReactTestRenderer) =>
  renderer.root.findAllByType(Text).map(node => [node.props.children].flat(3).filter(c => typeof c === 'string').join(''));

test.each([
  [AboutScreen, 'Momkidcare के बारे में', 'हमारी नैनियां क्या कहती हैं'],
  [PrivacyScreen, 'प्राइवेसी पॉलिसी', 'कौन-सी जानकारी ली जाती है'],
  [TermsScreen, 'नियम और शर्तें', 'ऐप इस्तेमाल करने की शर्तें'],
])('%p opens with its title and content', async (Screen, title, section) => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => void (renderer = ReactTestRenderer.create(<Screen />)));
  expect(texts(renderer)).toEqual(expect.arrayContaining([title, section]));
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('support opens chat when available and keeps calling available on logged-out Terms', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const call = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const state = jest.spyOn(mockNavigation, 'getState');
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => void (renderer = ReactTestRenderer.create(<TermsScreen />)));
  const press = (label: string) => renderer.root.findAllByType(TouchableOpacity)
    .find(node => node.findAllByType(Text).some(text => text.props.children === label))!.props.onPress();
  try {
    state.mockReturnValueOnce({routeNames: ['SignIn', 'Terms']});
    press('चैट करें');
    expect(alert).toHaveBeenCalledWith('जल्द आ रहा है');
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    press('कॉल करें');
    expect(call).toHaveBeenCalledWith(OFFICE.phone);
    press('चैट करें');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Chat');
  } finally {
    jest.restoreAllMocks();
    await ReactTestRenderer.act(async () => renderer.unmount());
  }
});

test('app terms initially show seven sections and keep expanded sections independent', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => void (renderer = ReactTestRenderer.create(<TermsScreen />)));
  const button = (label: string) => renderer.root.findAllByType(TouchableOpacity).find(node =>
    node.findAllByType(Text).some(text => text.props.children === label));
  expect(button(terms.sections[6].title)).toBeDefined();
  expect(button(terms.sections[7].title)).toBeUndefined();
  await ReactTestRenderer.act(async () => button('परिचय')!.props.onPress());
  await ReactTestRenderer.act(async () => button('View more')!.props.onPress());
  expect(texts(renderer)).toEqual(expect.arrayContaining(terms.sections.map(section => section.title)));
  await ReactTestRenderer.act(async () => button(terms.sections[16].title)!.props.onPress());
  expect(button('परिचय')!.props.accessibilityState.expanded).toBe(true);
  expect(button(terms.sections[16].title)!.props.accessibilityState.expanded).toBe(true);
  await ReactTestRenderer.act(async () => button('View less')!.props.onPress());
  expect(button(terms.sections[7].title)).toBeUndefined();
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('an Academy thumbnail opens its video and closing the sheet removes the player', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => void (renderer = ReactTestRenderer.create(<AboutScreen />)));
  const video = renderer.root.findByProps({accessibilityLabel: '4 तरह के बच्चों की देखभाल'});
  await ReactTestRenderer.act(async () => video.props.onPress());
  expect(renderer.root.findAll(node => node.props.source?.uri?.includes('/embed/VIUeP1TCMak'))).not.toHaveLength(0);
  await ReactTestRenderer.act(async () => renderer.root.findByType(Modal).props.onRequestClose());
  expect(renderer.root.findAllByType(Modal)).toHaveLength(0);
  await ReactTestRenderer.act(async () => renderer.unmount());
});

test('the separate agreement opens part by part and all at once', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => void (renderer = ReactTestRenderer.create(<AgreementScreen />)));
  const button = (label: string) =>
    renderer.root.findAllByType(TouchableOpacity).find(node =>
      node.findAllByType(Text).some(text => [text.props.children].flat().join('') === label),
    )!;
  const purpose = () => texts(renderer).filter(text => text.startsWith('Momkidcare® एक ऑनलाइन सेवा एग्रीगेटर प्लेटफ़ॉर्म है'));
  expect(purpose()).toHaveLength(0);

  await ReactTestRenderer.act(async () => button('उद्देश्य, सेवा की प्रकृति एवं संलग्नता मॉडल').props.onPress());
  expect(purpose()).toHaveLength(1);

  await ReactTestRenderer.act(async () => button('सब खोलें').props.onPress());
  expect(button('सब बंद करें')).toBeDefined();
  await ReactTestRenderer.act(async () => renderer.unmount());
});
